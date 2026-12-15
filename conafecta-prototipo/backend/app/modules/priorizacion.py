"""Priorización: el representante ordena sectores por ronda (RF4). Conteo tipo Borda."""
from typing import List
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import text
from ..db import engine
from ..security import current_user, require
from .auditoria import registrar

router = APIRouter(prefix="/api/rondas", tags=["priorizacion"])


@router.get("/activa")
def activa(user=Depends(current_user)):
    with engine.begin() as conn:
        ronda = conn.execute(text(
            "SELECT * FROM ronda WHERE estado = 'abierta' ORDER BY id DESC LIMIT 1")).mappings().first()
        if not ronda:
            return None
        resultados = conn.execute(text(
            "SELECT s.id AS sector_id, s.nombre, "
            "COALESCE(SUM((SELECT count(*) FROM sector) - v.posicion + 1), 0) AS puntos "
            "FROM sector s LEFT JOIN voto v ON v.sector_id = s.id AND v.ronda_id = :r "
            "GROUP BY s.id, s.nombre ORDER BY puntos DESC, s.id"), {"r": ronda["id"]}).mappings().all()
        mi_voto = conn.execute(text(
            "SELECT sector_id FROM voto WHERE ronda_id = :r AND emitido_por = :u ORDER BY posicion"),
            {"r": ronda["id"], "u": user["id"]}).scalars().all()
    return {"ronda": dict(ronda), "resultados": [dict(r) for r in resultados], "mi_voto": mi_voto}


class VotoIn(BaseModel):
    orden: List[int]  # ids de sector, de mayor a menor prioridad


@router.post("/{ronda_id}/votos")
def votar(ronda_id: int, data: VotoIn, user=Depends(require("representante"))):
    if len(set(data.orden)) != len(data.orden) or not data.orden:
        raise HTTPException(422, "Orden inválido")
    with engine.begin() as conn:
        est = conn.execute(text("SELECT estado FROM ronda WHERE id = :r"), {"r": ronda_id}).scalar()
        if est != "abierta":
            raise HTTPException(409, "La ronda no está abierta")
        conn.execute(text("DELETE FROM voto WHERE ronda_id = :r AND emitido_por = :u"),
                     {"r": ronda_id, "u": user["id"]})
        for pos, sid in enumerate(data.orden, start=1):
            conn.execute(text("INSERT INTO voto (ronda_id, sector_id, posicion, emitido_por) "
                              "VALUES (:r, :s, :p, :u)"),
                         {"r": ronda_id, "s": sid, "p": pos, "u": user["id"]})
        registrar(conn, "voto", ronda_id, user["id"], f"orden={data.orden}")
    return {"ok": True}
