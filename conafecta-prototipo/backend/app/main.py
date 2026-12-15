"""CONAFECTA · backend modular (monolito modular FastAPI)."""
import asyncio
from contextlib import asynccontextmanager
from fastapi import FastAPI
from .modules import (usuarios, territorio, acciones, solicitudes, priorizacion,
                      notificaciones, indicadores, auditoria)


@asynccontextmanager
async def lifespan(app: FastAPI):
    await asyncio.to_thread(usuarios.seed_demo_users)
    tarea = asyncio.create_task(notificaciones.worker())
    yield
    tarea.cancel()


app = FastAPI(title="CONAFECTA API (prototipo)", lifespan=lifespan)

for m in (usuarios, territorio, acciones, solicitudes, priorizacion, indicadores, auditoria):
    app.include_router(m.router)


@app.get("/api/health")
def health():
    return {"status": "ok"}
