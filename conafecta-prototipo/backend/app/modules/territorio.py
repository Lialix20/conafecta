"""Territorio: sectores, geometría (PostGIS) y cobertura."""
import json
from typing import Literal
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import text
from ..db import engine
from ..security import require
from .auditoria import registrar

router = APIRouter(prefix="/api/sectores", tags=["territorio"])


@router.get("")
def sectores():
    """GeoJSON público con el estado de cobertura por sector (RF1)."""
    with engine.begin() as conn:
        rows = conn.execute(text(
            "SELECT id, nombre, cobertura, critico, ST_AsGeoJSON(geom) AS g FROM sector ORDER BY id"
        )).mappings().all()
    return {"type": "FeatureCollection", "features": [
        {"type": "Feature", "geometry": json.loads(r["g"]),
         "properties": {"id": r["id"], "nombre": r["nombre"],
                        "cobertura": r["cobertura"], "critico": r["critico"]}} for r in rows]}


class SectorUpdate(BaseModel):
    cobertura: Literal["alta", "media", "baja"]
    critico: bool


@router.put("/{sector_id}")
def actualizar(sector_id: int, data: SectorUpdate, user=Depends(require("funcionario"))):
    with engine.begin() as conn:
        r = conn.execute(text("UPDATE sector SET cobertura = :c, critico = :k WHERE id = :i"),
                         {"c": data.cobertura, "k": data.critico, "i": sector_id})
        if r.rowcount == 0:
            raise HTTPException(404, "Sector no existe")
        registrar(conn, "sector", sector_id, user["id"],
                  f"cobertura={data.cobertura}, crítico={data.critico}")
    return {"ok": True}
