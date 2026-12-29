from pathlib import Path

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles

from app.db import get_connection
from app.auth import router as auth_router
from app.documents import router as documents_router
from app.chat import router as chat_router
from app.users import router as users_router

app = FastAPI(title="Secure Knowledge Assistant")
app.include_router(auth_router)
app.include_router(documents_router)
app.include_router(chat_router)
app.include_router(users_router)


@app.get("/health")
def health():
    with get_connection() as conn:
        conn.execute("SELECT 1")
    return {"status": "ok", "database": "connected"}


# Online, the built front end is in the static folder. On your laptop that
# folder doesn't exist, and Vite serves the front end instead.
STATIC = Path(__file__).parent.parent / "static"
if STATIC.is_dir():
    app.mount("/", StaticFiles(directory=STATIC, html=True))
