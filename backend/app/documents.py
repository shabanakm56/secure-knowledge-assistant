from io import BytesIO

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from pypdf import PdfReader

from app.access import CAN_READ, DEPARTMENTS, access_values
from app.auth import get_current_user, require_admin
from app.db import get_connection
from app.embeddings import embed_document

router = APIRouter(prefix="/documents", tags=["documents"])
MAX_BYTES = 2 * 1024 * 1024
MAX_CHUNKS = 30


def read_text(filename: str, data: bytes) -> str:
    try:
        if filename.lower().endswith(".pdf"):
            pages = PdfReader(BytesIO(data)).pages
            text = "\n".join(page.extract_text() or "" for page in pages)
        elif filename.lower().endswith(".txt"):
            text = data.decode("utf-8-sig")
        else:
            raise HTTPException(400, "Only .pdf and .txt files are allowed")
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(400, "Could not read this file")
    return text.replace("\x00", "")


def split_text(text: str, size: int = 200, overlap: int = 40) -> list[str]:
    words = text.split()
    starts = range(0, max(len(words) - overlap, 1), size - overlap)
    return [" ".join(words[i : i + size]) for i in starts] if words else []


@router.post("", status_code=201)
def upload_document(
    title: str = Form(min_length=1, max_length=200),
    students_can_read: bool = Form(False),
    staff_can_read: bool = Form(False),
    department: str = Form(""),  # empty means all departments
    file: UploadFile = File(),
    user: dict = Depends(require_admin),
):
    if department and department not in DEPARTMENTS:
        raise HTTPException(400, "Unknown department")
    data = file.file.read(MAX_BYTES + 1)
    if len(data) > MAX_BYTES:
        raise HTTPException(413, "File is larger than 2 MB")

    chunks = split_text(read_text(file.filename or "", data))
    if not chunks:
        raise HTTPException(400, "No text found in this file")
    if len(chunks) > MAX_CHUNKS:
        raise HTTPException(400, "Document is too long, use a shorter one")

    with get_connection() as conn:
        if conn.execute("SELECT 1 FROM documents WHERE title = %s", (title,)).fetchone():
            raise HTTPException(409, "A document with this title already exists")

    embeddings = [embed_document(title, chunk) for chunk in chunks]

    roles = ["admin"]
    if students_can_read:
        roles.append("student")
    if staff_can_read:
        roles.append("staff")

    with get_connection() as conn:
        document_id = conn.execute(
            "INSERT INTO documents (title, allowed_roles, department, uploaded_by) "
            "VALUES (%s, %s, %s, %s) RETURNING id",
            (title, roles, department or None, user["id"]),
        ).fetchone()[0]
        for chunk, embedding in zip(chunks, embeddings):
            conn.execute(
                "INSERT INTO chunks (document_id, content, embedding) "
                "VALUES (%s, %s, %s::vector)",
                (document_id, chunk, embedding),
            )
    return {
        "id": document_id,
        "title": title,
        "roles": roles,
        "department": department or None,
        "chunks": len(chunks),
    }


@router.get("")
def list_documents(user: dict = Depends(get_current_user)):
    with get_connection() as conn:
        rows = conn.execute(
            f"SELECT d.id, d.title, d.department FROM documents d WHERE {CAN_READ} ORDER BY d.id",
            access_values(user),
        ).fetchall()
    return [{"id": row[0], "title": row[1], "department": row[2]} for row in rows]


def join_chunks(chunks: list[str], overlap: int = 40) -> str:
    """Rebuilds the text. Each chunk after the first repeats some words."""
    words = chunks[0].split()
    for chunk in chunks[1:]:
        words += chunk.split()[overlap:]
    return " ".join(words)


@router.get("/{document_id}")
def read_document(document_id: int, user: dict = Depends(get_current_user)):
    with get_connection() as conn:
        rows = conn.execute(
            "SELECT d.title, c.content FROM documents d "
            "JOIN chunks c ON c.document_id = d.id "
            f"WHERE d.id = %(id)s AND {CAN_READ} ORDER BY c.id",
            {"id": document_id, **access_values(user)},
        ).fetchall()
    # The same reply for "missing" and "not allowed", so nothing is given away.
    if not rows:
        raise HTTPException(404, "Document not found")
    return {"title": rows[0][0], "text": join_chunks([row[1] for row in rows])}


@router.delete("/{document_id}", status_code=204)
def delete_document(document_id: int, user: dict = Depends(require_admin)):
    # The database deletes the document's chunks with it (ON DELETE CASCADE).
    with get_connection() as conn:
        deleted = conn.execute(
            "DELETE FROM documents WHERE id = %s", (document_id,)
        ).rowcount
    if not deleted:
        raise HTTPException(404, "Document not found")
