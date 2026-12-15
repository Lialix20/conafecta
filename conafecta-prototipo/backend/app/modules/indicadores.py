"""Indicadores: reportes y vistas SQL agregadas por sector."""
from fastapi import APIRouter
from sqlalchemy import text
from ..db import engine

router = APIRouter(prefix="/api/indicadores", tags=["indicadores"])


@router.get("")
def indicadores():
    with engine.begin() as conn:
        rows = conn.execute(text("SELECT * FROM v_indicadores_sector ORDER BY sector_id")).mappings().all()
    return [dict(r) for r in rows]
