"""Tài khoản: đăng ký, đăng nhập, đăng xuất, đổi mật khẩu, danh mục."""
from threading import BoundedSemaphore
from typing import Literal

from fastapi import Depends, HTTPException, Response
from pydantic import Field

from moneybot.money_chat.models import CATEGORIES
from moneybot.routes import StrictModel


class Credentials(StrictModel):
    email: str = Field(max_length=254)
    password: str = Field(min_length=1, max_length=128)


class PasswordChange(StrictModel):
    old_password: str = Field(max_length=128)
    new_password: str = Field(max_length=128)


class Appearance(StrictModel):
    theme: Literal["android", "green"]


def register(app, d):
    credential_slots = BoundedSemaphore(2)

    def authenticate(operation, body):
        if not d.hosted:
            return operation(body.email, body.password)
        if not credential_slots.acquire(blocking=False):
            raise HTTPException(429, "Hệ thống đang xử lý yêu cầu tài khoản. Hãy thử lại.")
        try:
            return operation(body.email, body.password)
        finally:
            credential_slots.release()

    @app.post("/api/auth/register")
    def register_account(body: Credentials):
        if not d.registration_enabled:
            raise HTTPException(403, "Tài khoản do người quản lý demo cấp.")
        return authenticate(d.auth.register, body)

    @app.post("/api/auth/login")
    def login(body: Credentials):
        return authenticate(d.auth.login, body)

    @app.post("/api/auth/logout")
    def logout(t: str = Depends(d.token), uid: str = Depends(d.user)):
        d.auth.logout(t)
        return {"ok": True}

    @app.post("/api/auth/change-password")
    def change_password(body: PasswordChange, uid: str = Depends(d.user)):
        d.auth.change(uid, body.old_password, body.new_password)
        return {"ok": True, "message": "Đã đổi mật khẩu. Đăng nhập lại trên các thiết bị."}

    @app.get("/api/auth/appearance")
    def appearance(response: Response, uid: str = Depends(d.user)):
        response.headers["Cache-Control"] = "no-store"
        return {"theme": d.auth.theme(uid)}

    @app.put("/api/auth/appearance")
    def update_appearance(body: Appearance, response: Response, uid: str = Depends(d.user)):
        d.auth.set_theme(uid, body.theme)
        response.headers["Cache-Control"] = "no-store"
        return body

    @app.get("/api/categories")
    def categories(uid: str = Depends(d.user)):
        return CATEGORIES
