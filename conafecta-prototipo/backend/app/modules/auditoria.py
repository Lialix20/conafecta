"""Auditoría: quién cambió qué."""
from fastapi import APIRouter, Depends
from sqlalchemy import text
from ..db import engine
from ..security import require

router = APIRouter(prefix="/api/auditoria", tags=["auditoria"])


def registrar(conn, entidad: str, entidad_id, usuario_id, cambio: str):
    conn.execute(
        text("INSERT INTO auditoria (entidad, entidad_id, usuario_id, cambio) "
             "VALUES (:e, :i, :u, :c)"),
        {"e": entidad, "i": str(entidad_id), "u": usuario_id, "c": cambio},
    )


@router.get("")
def listar(user=Depends(require("funcionario", "administrador"))):
    with engine.begin() as conn:
        rows = conn.execute(text("SELECT * FROM auditoria ORDER BY id DESC LIMIT 100")).mappings().all()
    return [dict(r) for r in rows]
