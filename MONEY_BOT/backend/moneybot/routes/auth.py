"""Tài khoản: đăng ký, đăng nhập, đăng xuất, đổi mật khẩu, danh mục."""
from threading import BoundedSemaphore

from fastapi import Depends, HTTPException
from pydantic import Field

from moneybot.money_chat.models import CATEGORIES
from moneybot.routes import StrictModel


class Credentials(StrictModel):
    email: str = Field(max_length=254)
    password: str = Field(min_length=1, max_length=128)


class PasswordChange(StrictModel):
    old_password: str = Field(max_length=128)
    new_password: str = Field(max_length=128)


def register(app, d):
    login_slots = BoundedSemaphore(2)

    @app.post("/api/auth/register")
    def register_account(body: Credentials):
        if d.sign_in_only:
            raise HTTPException(403, "Tài khoản do người quản lý demo cấp.")
        return d.auth.register(body.email, body.password)

    @app.post("/api/auth/login")
    def login(body: Credentials):
        if not d.sign_in_only:
            return d.auth.login(body.email, body.password)
        if not login_slots.acquire(blocking=False):
            raise HTTPException(429, "Đăng nhập đang bận. Hãy thử lại.")
        try:
            return d.auth.login(body.email, body.password)
        finally:
            login_slots.release()

    @app.post("/api/auth/logout")
    def logout(t: str = Depends(d.token), uid: str = Depends(d.user)):
        d.auth.logout(t)
        return {"ok": True}

    @app.post("/api/auth/change-password")
    def change_password(body: PasswordChange, uid: str = Depends(d.user)):
        d.auth.change(uid, body.old_password, body.new_password)
        return {"ok": True, "message": "Đã đổi mật khẩu. Đăng nhập lại trên các thiết bị."}

    @app.get("/api/categories")
    def categories(uid: str = Depends(d.user)):
        return CATEGORIES
