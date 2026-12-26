from fastapi import FastAPI

from app.db import get_connection
from app.auth import router as auth_router
from app.documents import router as documents_router
from app.chat import router as chat_router

app = FastAPI(title="Secure Knowledge Assistant")
app.include_router(auth_router)
app.include_router(documents_router)
app.include_router(chat_router)

@app.get("/health")
def health():
    with get_connection() as conn:
        users = conn.execute("SELECT count(*) FROM users").fetchone()[0]
    return {"status": "ok", "database": "connected", "users": users}