"""API chung cho ứng dụng Java. Chạy một hoặc nhiều worker: SQLite khóa transaction.
Mỗi người dùng có DB riêng, server lấy đường dẫn từ token chứ không nhận từ client.

File này chỉ giữ khung: phụ thuộc chung (xác thực, kho, khóa chống lặp), xử lý lỗi, health.
Route theo miền nằm trong routes/{auth,chat,transactions,budget,bills}.py.
"""
import os
import re
from pathlib import Path
from dataclasses import dataclass
from typing import Callable
from typing import Annotated

from fastapi import FastAPI, Depends, Header, HTTPException, Request
from fastapi.responses import JSONResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles
from fastapi.exceptions import RequestValidationError
from starlette.concurrency import run_in_threadpool
from starlette.exceptions import HTTPException as StarletteHTTPException
from moneybot.auth import Auth
from moneybot import demo_access
from moneybot.finance import FinanceStore
from moneybot.classification import TeamClassifier
from moneybot.money_chat.engine import ChatEngine
from moneybot.money_chat.models import local_today
from moneybot.routes import auth as auth_routes, chat, transactions, budget, bills


@dataclass(frozen=True)
class RouteDependencies:
    auth: Auth
    today: Callable
    token: Callable
    user: Callable
    store: Callable
    key: Callable
    engine: Callable
    snapshot: Callable
    hosted: bool
    registration_enabled: bool


class HostedCredentialsBodyLimit:
    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if (scope["type"] != "http" or scope["path"] not in {"/api/auth/login", "/api/auth/register"}
                or scope["method"] != "POST"):
            await self.app(scope, receive, send)
            return

        body = bytearray()
        while True:
            message = await receive()
            if message["type"] == "http.disconnect":
                return
            chunk = message.get("body", b"")
            if len(body) + len(chunk) > 4096:
                response = JSONResponse(status_code=413, content={"message": "Yêu cầu xác thực quá lớn."},
                                        headers={"Cache-Control": "private, no-store"})
                await response(scope, receive, send)
                return
            body.extend(chunk)
            if not message.get("more_body"):
                break

        async def replay():
            nonlocal body
            if body is None:
                return await receive()
            message = {"type": "http.request", "body": bytes(body), "more_body": False}
            body = None
            return message

        await self.app(scope, replay, send)


def create_app(data_dir=None, today_provider=None):
    root = Path(data_dir or os.getenv("MONEYBOT_DATA", Path(__file__).resolve().parents[1] / "data")).resolve()
    root.mkdir(parents=True, exist_ok=True)
    auth = Auth(root / "accounts.sqlite3")
    today = today_provider or local_today
    hosted = os.environ.get("MONEYBOT_SIGN_IN_ONLY") == "1"
    registration_enabled = not hosted or os.environ.get("MONEYBOT_ALLOW_REGISTRATION") == "1"
    require_demo_key = os.environ.get("MONEYBOT_REQUIRE_DEMO_KEY") == "1"
    if hosted and (require_demo_key or os.environ.get(demo_access.HASH_FILE_ENV)):
        raise RuntimeError("The hosted server must not require a shared demo key.")
    app = FastAPI(title="Money Bot", version="2.0.0", description="Python API + Android Java. Mọi thao tác ghi cần xác nhận và khóa chống lặp.",
                  openapi_url=None if hosted else "/openapi.json")

    if require_demo_key:
        try:
            demo_hash_path = os.environ[demo_access.HASH_FILE_ENV]
            demo_access.read_hash(demo_hash_path)
        except (KeyError, OSError, ValueError):
            raise RuntimeError("The demo API requires a valid SHA-256 access key file.") from None

        @app.middleware("http")
        async def require_demo_key(request: Request, call_next):
            key = request.headers.get(demo_access.HEADER, "")
            try:
                demo_hash = await run_in_threadpool(demo_access.read_hash, demo_hash_path)
            except (OSError, ValueError):
                response = JSONResponse(status_code=503, content={"message": "Máy chủ chưa tải được mã demo."})
            else:
                if not demo_access.matches(key, demo_hash):
                    response = JSONResponse(status_code=403, content={"message": demo_access.DENIED})
                else:
                    response = await call_next(request)
            response.headers["Cache-Control"] = "private, no-store"
            response.headers["X-Robots-Tag"] = "noindex"
            return response

    if hosted:
        @app.middleware("http")
        async def hosted_access(request: Request, call_next):
            response = await check_hosted_access(request)
            if response is None:
                response = await call_next(request)
            response.headers["Cache-Control"] = "private, no-store"
            return response

        async def check_hosted_access(request):
            path = request.url.path
            if path == "/api/auth/register" and not registration_enabled:
                return JSONResponse(status_code=403, content={"message": "Tài khoản do người quản lý demo cấp."})
            if path in {"/api/auth/login", "/api/auth/register"} and request.method == "POST":
                return None
            if path.startswith("/api/") and path != "/api/health":
                authorization = request.headers.get("authorization", "")
                if authorization.startswith("Bearer ") and len(authorization) <= 128:
                    request.state.account_id = await run_in_threadpool(auth.user, authorization[7:])
                    if request.state.account_id:
                        return None
                return JSONResponse(status_code=401, content={"message": "Vui lòng đăng nhập."})
            return None

        app.add_middleware(HostedCredentialsBodyLimit)

    @app.exception_handler(ValueError)
    async def bad_value(request, exc):
        return JSONResponse(status_code=400, content={"message": str(exc)})

    @app.exception_handler(RequestValidationError)
    async def bad_schema(request, exc):
        return JSONResponse(status_code=422, content={"message": "Dữ liệu không đúng cấu trúc hoặc kiểu. Kiểm tra các trường bắt buộc."})

    # Lớp gốc của Starlette: gồm cả 404/405 do router sinh ra, không chỉ HTTPException của FastAPI.
    @app.exception_handler(StarletteHTTPException)
    async def http_error(request, exc):
        return JSONResponse(status_code=exc.status_code, content={"message": str(exc.detail)}, headers=getattr(exc, "headers", None))

    def token(authorization: Annotated[str | None, Header()] = None):
        if not authorization or not authorization.startswith("Bearer "):
            raise HTTPException(401, "Vui lòng đăng nhập.")
        return authorization[7:]

    def user(request: Request, t: str = Depends(token)):
        uid = getattr(request.state, "account_id", None) or auth.user(t)
        if not uid:
            raise HTTPException(401, "Phiên đã hết hạn; đăng nhập lại.")
        return uid

    def store(uid: str = Depends(user)):
        return FinanceStore(root / f"{uid}.sqlite3")

    def key(idempotency_key: Annotated[str, Header()]):
        return idempotency_key

    def session(sid):
        if not re.fullmatch(r"[A-Za-z0-9_-]{1,80}", sid):
            raise ValueError("Mã phiên không hợp lệ.")
        return sid

    def engine(s, sid):
        return ChatEngine(s, session(sid), today=today(), classifier=TeamClassifier())

    def snapshot(e, message=None):
        return {**e.snapshot(), "message": message, "overview": e.store.overview(today().strftime("%Y-%m"))}

    @app.get("/api/health")
    def health():
        return {"status": "ok", "version": "2.0.0", "today": today().isoformat()}

    deps = RouteDependencies(auth=auth, today=today, token=token, user=user, store=store, key=key,
                           engine=engine, snapshot=snapshot, hosted=hosted,
                           registration_enabled=registration_enabled)
    for module in (auth_routes, chat, transactions, budget, bills):
        module.register(app, deps)
    mount_web(app, registration_enabled=registration_enabled and not require_demo_key)
    return app


WEB_DIR = Path(__file__).resolve().parents[2] / "web"


class WebFiles(StaticFiles):
    async def get_response(self, path, scope):
        response = await super().get_response(path, scope)
        response.headers["Content-Security-Policy"] = (
            "default-src 'self'; object-src 'none'; base-uri 'none'; "
            "frame-ancestors 'none'; form-action 'self'"
        )
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["Cache-Control"] = "no-cache"
        return response


def mount_web(app, web_dir=WEB_DIR, *, registration_enabled=True):
    if not Path(web_dir).is_dir():
        return

    @app.get("/", include_in_schema=False)
    @app.get("/web", include_in_schema=False)
    def web_root():
        return RedirectResponse("/web/")

    @app.get("/web/config.json", include_in_schema=False)
    def web_config():
        return JSONResponse({"registration": registration_enabled}, headers={"Cache-Control": "no-store"})

    app.mount("/web", WebFiles(directory=web_dir, html=True), name="web")


app = create_app()
