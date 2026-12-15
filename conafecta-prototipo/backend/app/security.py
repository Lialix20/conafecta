"""Sesiones y RBAC. Token firmado con HMAC (suficiente para un prototipo).
En producción: JWT/sesiones server-side + MFA para administración."""
import base64, hashlib, hmac, json, os, time
from fastapi import Depends, Header, HTTPException

SECRET = os.getenv("SECRET_KEY", "cambiar-en-produccion").encode()
TTL = 8 * 3600


def hash_password(password: str) -> str:
    salt = os.urandom(8).hex()
    h = hashlib.pbkdf2_hmac("sha256", password.encode(), salt.encode(), 100_000).hex()
    return f"{salt}${h}"


def verify_password(password: str, stored: str) -> bool:
    salt, h = stored.split("$")
    test = hashlib.pbkdf2_hmac("sha256", password.encode(), salt.encode(), 100_000).hex()
    return hmac.compare_digest(h, test)


def make_token(user: dict) -> str:
    payload = {"id": user["id"], "rol": user["rol"], "sector_id": user["sector_id"],
               "exp": int(time.time()) + TTL}
    body = base64.urlsafe_b64encode(json.dumps(payload).encode()).decode()
    sig = hmac.new(SECRET, body.encode(), hashlib.sha256).hexdigest()
    return f"{body}.{sig}"


def current_user(authorization: str = Header(default="")) -> dict:
    try:
        body, sig = authorization.removeprefix("Bearer ").split(".")
        ok = hmac.compare_digest(sig, hmac.new(SECRET, body.encode(), hashlib.sha256).hexdigest())
        payload = json.loads(base64.urlsafe_b64decode(body))
        if not ok or payload["exp"] < time.time():
            raise ValueError
        return payload
    except Exception:
        raise HTTPException(401, "Sesión inválida o expirada")


def require(*roles: str):
    def dep(user: dict = Depends(current_user)) -> dict:
        if user["rol"] not in roles:
            raise HTTPException(403, "Sin permiso para esta operación")
        return user
    return dep
