"""Solicitudes: reportes, consultas y pedidos (RF3). Idempotentes por UUID del cliente (RNF1)."""
from datetime import datetime
from typing import Literal, Optional
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import text
from ..db import engine
from ..security import current_user, require
from .auditoria import registrar
from . import notificaciones

router = APIRouter(prefix="/api/solicitudes", tags=["solicitudes"])
PLAZO_DIAS = 10  # supuesto del documento: por validar con CONAF


class SolicitudIn(BaseModel):
    id: UUID                                   # generado en la PWA: clave de idempotencia
    sector_id: int
    tipo: Literal["consulta", "reporte", "pedido"]
    descripcion: str = Field(min_length=3, max_length=1000)
    creada_en: Optional[datetime] = None


@router.post("", status_code=201)
def crear(data: SolicitudIn, user=Depends(current_user)):
    with engine.begin() as conn:
        nueva = conn.execute(text(
            "INSERT INTO solicitud (id, sector_id, tipo, descripcion, creada_por, creada_en) "
            "VALUES (:id, :s, :t, :d, :u, COALESCE(:c, now())) ON CONFLICT (id) DO NOTHING RETURNING id"),
            {"id": data.id, "s": data.sector_id, "t": data.tipo, "d": data.descripcion,
             "u": user["id"], "c": data.creada_en}).first()
        if nueva:  # solo si es nueva: auditoría + aviso a CONAF (asíncrono)
            registrar(conn, "solicitud", data.id, user["id"], f"creada ({data.tipo})")
            notificaciones.encolar_a_funcionarios(
                conn, "Nueva solicitud en CONAFECTA", f"{data.tipo} en el sector {data.sector_id}")
        fila = conn.execute(text("SELECT * FROM solicitud WHERE id = :id"), {"id": data.id}).mappings().one()
    return {**dict(fila), "duplicada": nueva is None}


@router.get("")
def listar(user=Depends(current_user)):
    base = ("SELECT q.*, s.nombre AS sector, "
            "(q.estado <> 'cerrada' AND q.creada_en < now() - make_interval(days => :p)) AS vencida, "
            "(SELECT texto FROM respuesta r WHERE r.solicitud_id = q.id ORDER BY r.id DESC LIMIT 1) AS ultima_respuesta "
            "FROM solicitud q JOIN sector s ON s.id = q.sector_id ")
    params = {"p": PLAZO_DIAS}
    if user["rol"] in ("funcionario", "administrador"):
        sql = base + "ORDER BY q.creada_en DESC LIMIT 200"
    else:
        sql = base + "WHERE q.creada_por = :u ORDER BY q.creada_en DESC LIMIT 100"
        params["u"] = user["id"]
    with engine.begin() as conn:
        return [dict(r) for r in conn.execute(text(sql), params).mappings().all()]


class RespuestaIn(BaseModel):
    texto: str = Field(min_length=2, max_length=1000)
    estado: Literal["en_revision", "aceptada", "programada", "cerrada"]


@router.post("/{solicitud_id}/respuestas", status_code=201)
def responder(solicitud_id: UUID, data: RespuestaIn, user=Depends(require("funcionario"))):
    with engine.begin() as conn:
        r = conn.execute(text("UPDATE solicitud SET estado = :e WHERE id = :i"),
                         {"e": data.estado, "i": solicitud_id})
        if r.rowcount == 0:
            raise HTTPException(404, "Solicitud no existe")
        conn.execute(text(
            "INSERT INTO respuesta (solicitud_id, funcionario_id, texto, estado_resultante) "
            "VALUES (:s, :f, :t, :e)"),
            {"s": solicitud_id, "f": user["id"], "t": data.texto, "e": data.estado})
        registrar(conn, "solicitud", solicitud_id, user["id"], f"estado={data.estado}")
    return {"ok": True}
