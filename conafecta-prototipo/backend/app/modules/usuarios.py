"""Usuarios y roles: RBAC y sesiones. (MFA para administración: pendiente en el prototipo.)"""
import time
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import text
from ..db import engine
from ..security import hash_password, verify_password, make_token, require

router = APIRouter(prefix="/api", tags=["usuarios"])


class Login(BaseModel):
    email: str
    password: str


@router.post("/auth/login")
def login(data: Login):
    with engine.begin() as conn:
        u = conn.execute(text("SELECT * FROM usuario WHERE email = :e"), {"e": data.email}).mappings().first()
        if not u or not verify_password(data.password, u["password_hash"]):
            raise HTTPException(401, "Credenciales inválidas")
        conn.execute(text("UPDATE usuario SET ultimo_acceso = now() WHERE id = :i"), {"i": u["id"]})
    u = dict(u)
    return {"token": make_token(u),
            "usuario": {k: u[k] for k in ("id", "nombre", "email", "rol", "sector_id")}}


@router.get("/usuarios")
def listar(user=Depends(require("administrador"))):
    with engine.begin() as conn:
        rows = conn.execute(text(
            "SELECT id, email, nombre, rol, sector_id, ultimo_acceso FROM usuario ORDER BY id")).mappings().all()
    return [dict(r) for r in rows]


def seed_demo_users():
    """Crea usuarios de demostración si la tabla está vacía (contraseña: demo1234)."""
    for _ in range(20):
        try:
            with engine.begin() as conn:
                if conn.execute(text("SELECT count(*) FROM usuario")).scalar() > 0:
                    return
                demo = [("vecino@demo.cl", "Vecina Demo", "vecino", 1),
                        ("rep@demo.cl", "Representante Demo", "representante", 1),
                        ("conaf@demo.cl", "Funcionario CONAF Demo", "funcionario", None),
                        ("admin@demo.cl", "Administrador Demo", "administrador", None)]
                for email, nombre, rol, sector in demo:
                    conn.execute(text(
                        "INSERT INTO usuario (email, nombre, rol, sector_id, password_hash) "
                        "VALUES (:e, :n, :r, :s, :p)"),
                        {"e": email, "n": nombre, "r": rol, "s": sector, "p": hash_password("demo1234")})
                conn.execute(text("UPDATE sector SET representante_id = "
                                  "(SELECT id FROM usuario WHERE rol = 'representante') WHERE id = 1"))
            return
        except Exception:
            time.sleep(2)
