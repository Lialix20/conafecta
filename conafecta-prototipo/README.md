# CONAFECTA · prototipo de arquitectura

Prototipo sencillo que materializa la arquitectura propuesta: **un solo backend modular entre la PWA y la base de datos**.
Es una maqueta funcional para validar la estructura, no un producto terminado.

## Cómo correrlo

Requisitos: Docker y Docker Compose.

```bash
docker compose up --build
```

Abre http://localhost:8080

Para publicarlo en la nube (Vercel + Render + Neon) sigue **[DEPLOY.md](DEPLOY.md)**.

Usuarios de demostración (contraseña `demo1234`, se entran con los botones de la pantalla inicial):

| Rol | Correo |
|---|---|
| Vecino | vecino@demo.cl |
| Representante comunitario | rep@demo.cl |
| Funcionario CONAF | conaf@demo.cl |
| Administrador técnico | admin@demo.cl |

## Mapa de la arquitectura a carpetas

| Capa del diagrama | Carpeta / archivo |
|---|---|
| Presentación · React + PWA (Vercel) | `frontend/` (`Portal.jsx` + `Formularios.jsx` = portal móvil: mapa, avisos, solicitar, reportar; `Panel.jsx` = panel CONAF; `datos.js` = traducción API → diseño; `public/sw.js` = modo sin conexión) |
| Proxy inverso (Caddy) | `caddy/Caddyfile` + servicio `proxy` |
| Lógica de negocio · FastAPI monolito modular | `backend/app/modules/` |
| ↳ Usuarios y roles (RBAC, sesiones) | `usuarios.py`, `security.py` |
| ↳ Territorio | `territorio.py` |
| ↳ Acciones | `acciones.py` |
| ↳ Solicitudes | `solicitudes.py` |
| ↳ Priorización | `priorizacion.py` |
| ↳ Notificaciones (cola con reintentos) | `notificaciones.py` |
| ↳ Indicadores (vistas SQL) | `indicadores.py` + vista `v_indicadores_sector` en `db/init.sql` |
| ↳ Auditoría | `auditoria.py` |
| PostgreSQL + PostGIS | `db/init.sql` + servicio `db` |
| Archivos y respaldos (copias cifradas) | servicio `respaldos` → carpeta `respaldos/` |

## Qué demuestra

- **RF1** mapa de cobertura por sector (Leaflet + OpenStreetMap, geometrías en PostGIS).
- **RF2** CONAF registra acciones, actualiza cobertura y sectores críticos.
- **RF3** el vecino crea solicitudes; CONAF responde y cambia el estado; se marca "vencida" tras 10 días (supuesto por validar).
- **RF4** el representante ordena sectores en una ronda; el resultado se suma por puntos.
- **RF5** avisos a CONAF mediante cola en BD con reintentos y retroceso exponencial (correo **simulado** en el log).
- **RNF1** sin conexión: la solicitud se guarda local con UUID y se sincroniza al volver la señal; el backend es idempotente por ese UUID (probar: DevTools → Network → Offline).
- **RNF4** sin direcciones ni coordenadas de viviendas; la solicitud se asocia solo a un sector; auditoría de cambios.

## Diseño de la interfaz

La interfaz sigue el mockup (4 pantallas móviles + panel de escritorio). Solo cambió la capa de presentación; el backend,
la base de datos y los endpoints son los mismos. Lo que el mockup muestra y la API no guarda se resuelve en el cliente:

- **Categorías** (Capacitación, Humo…) y **respaldo vecinal / referencia del lugar**: viajan dentro de `descripcion` como
  `[Categoría] texto · extra` (`empaquetar`/`desempaquetar` en `datos.js`).
- **Prioridad alta/media/baja** del panel: heurística en `prioridad()` (vencida, sector crítico o reporte de humo/fuego → alta).
- **Avisos**: se arman con las acciones del sector y el estado de las solicitudes propias.
- **Foto**: se elige y previsualiza, pero aún no se envía (requiere almacenamiento de archivos en el backend).
- **Barras de cobertura**: ilustrativas por nivel (alta/media/baja).

## Limitaciones del prototipo (a resolver antes de producción)

- Datos de ejemplo **sintéticos**: los polígonos de sector son rectángulos ilustrativos, no los sectores reales de El Mauco.
- Sin **MFA** para administración; el token es un HMAC simple (usar JWT/sesiones y secretos reales).
- Sin **límite de tasa** en Caddy (requiere módulo `caddy-ratelimit`) ni TLS (en producción Caddy lo obtiene con un dominio real).
- Correo simulado; SMS no incluido (fase posterior).
- Respaldos diarios cifrados con una clave de ejemplo y guardados en disco; falta subirlos a almacenamiento compatible con S3.
- Sin CI/CD ni observabilidad (bloque "Transversales").
- No se probó con datos reales ni se ejecutó en este entorno: si algo falla al levantar, revisa `docker compose logs`.

## Desarrollo local sin Docker (opcional)

```bash
# Backend (necesita un PostgreSQL con PostGIS y db/init.sql aplicado)
cd backend && pip install -r requirements.txt
DATABASE_URL=postgresql+psycopg://conafecta:conafecta@localhost:5432/conafecta uvicorn app.main:app --reload

# Frontend
cd frontend && npm install && npm run dev
```
