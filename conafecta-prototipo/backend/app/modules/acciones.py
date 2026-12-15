"""Acciones preventivas de CONAF (RF2)."""
from datetime import date
from typing import Literal, Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import text
from ..db import engine
from ..security import require
from .auditoria import registrar

router = APIRouter(prefix="/api/acciones", tags=["acciones"])
Estado = Literal["planificada", "en_curso", "completada"]


class AccionIn(BaseModel):
    sector_id: int
    tipo: str
    estado: Estado = "planificada"
    fecha_inicio: Optional[date] = None
    fecha_fin: Optional[date] = None


@router.get("")
def listar(sector_id: Optional[int] = None):
    q = ("SELECT a.*, s.nombre AS sector FROM accion a JOIN sector s ON s.id = a.sector_id "
         "WHERE (:s IS NULL OR a.sector_id = :s) ORDER BY a.id DESC")
    with engine.begin() as conn:
        rows = conn.execute(text(q), {"s": sector_id}).mappings().all()
    return [dict(r) for r in rows]


@router.post("", status_code=201)
def crear(data: AccionIn, user=Depends(require("funcionario"))):
    with engine.begin() as conn:
        new_id = conn.execute(text(
            "INSERT INTO accion (sector_id, tipo, estado, fecha_inicio, fecha_fin, registrada_por) "
            "VALUES (:s, :t, :e, :fi, :ff, :u) RETURNING id"),
            {"s": data.sector_id, "t": data.tipo, "e": data.estado,
             "fi": data.fecha_inicio, "ff": data.fecha_fin, "u": user["id"]}).scalar()
        registrar(conn, "accion", new_id, user["id"], f"creada: {data.tipo} ({data.estado})")
    return {"id": new_id}


class EstadoIn(BaseModel):
    estado: Estado


@router.patch("/{accion_id}")
def cambiar_estado(accion_id: int, data: EstadoIn, user=Depends(require("funcionario"))):
    with engine.begin() as conn:
        r = conn.execute(text("UPDATE accion SET estado = :e WHERE id = :i"),
                         {"e": data.estado, "i": accion_id})
        if r.rowcount == 0:
            raise HTTPException(404, "Acción no existe")
        registrar(conn, "accion", accion_id, user["id"], f"estado={data.estado}")
    return {"ok": True}
