"""Notificaciones: cola en base de datos con reintentos y retroceso exponencial.
El envío de correo está simulado (log). Reemplazar `enviar_correo` por SMTP/servicio real."""
import asyncio, logging, os, random
from sqlalchemy import text
from ..db import engine

log = logging.getLogger("notificaciones")
SIMULAR_FALLO = os.getenv("SIMULAR_FALLO_CORREO", "0") == "1"


def encolar(conn, destinatario: str, asunto: str, texto_: str):
    conn.execute(text("INSERT INTO notificacion (destinatario, asunto, texto) VALUES (:d, :a, :t)"),
                 {"d": destinatario, "a": asunto, "t": texto_})


def encolar_a_funcionarios(conn, asunto: str, texto_: str):
    for (email,) in conn.execute(text("SELECT email FROM usuario WHERE rol = 'funcionario'")).all():
        encolar(conn, email, asunto, texto_)


def enviar_correo(destinatario: str, asunto: str, cuerpo: str):
    if SIMULAR_FALLO and random.random() < 0.5:
        raise RuntimeError("fallo simulado de correo")
    log.warning("📧 [correo simulado] a=%s asunto=%s", destinatario, asunto)


def procesar_pendientes():
    with engine.begin() as conn:
        rows = conn.execute(text(
            "SELECT * FROM notificacion WHERE estado = 'pendiente' AND proximo_intento <= now() "
            "ORDER BY id LIMIT 10 FOR UPDATE SKIP LOCKED")).mappings().all()
        for n in rows:
            try:
                enviar_correo(n["destinatario"], n["asunto"], n["texto"])
                conn.execute(text("UPDATE notificacion SET estado='enviada', enviada_en=now(), "
                                  "intentos=intentos+1 WHERE id=:i"), {"i": n["id"]})
            except Exception:
                intentos = n["intentos"] + 1
                estado = "fallida" if intentos >= 5 else "pendiente"
                conn.execute(text(
                    "UPDATE notificacion SET intentos=:n, estado=:e, "
                    "proximo_intento = now() + (:s || ' seconds')::interval WHERE id=:i"),
                    {"n": intentos, "e": estado, "s": str(10 * 2 ** intentos), "i": n["id"]})


async def worker():
    while True:
        try:
            await asyncio.to_thread(procesar_pendientes)
        except Exception as e:  # la cola nunca debe tumbar la API
            log.error("worker de notificaciones: %s", e)
        await asyncio.sleep(5)
