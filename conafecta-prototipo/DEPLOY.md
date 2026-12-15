# Cómo desplegar CONAFECTA sin cambiar la arquitectura

La arquitectura se mantiene: **PWA React → (proxy) → FastAPI modular → PostgreSQL/PostGIS**.
En la nube cada capa se aloja en un servicio distinto, pero es el mismo código.

| Capa | Local (Docker Compose) | Nube (recomendado) |
|---|---|---|
| Presentación React + PWA | `frontend` + nginx | **Vercel** |
| Proxy inverso | Caddy | **Rewrites de Vercel** (`frontend/vercel.json`) |
| Backend FastAPI | `backend` | **Render** (Docker, `render.yaml`) |
| PostgreSQL + PostGIS | `db` | **Neon** (PostGIS con `CREATE EXTENSION`) |
| Respaldos | servicio `respaldos` | Respaldos del proveedor de base de datos |

> **Streamlit no aplica**: es un framework para apps escritas en Python y obligaría a reescribir el frontend
> (cambiaría la tecnología). **GitHub** no es un hosting para este proyecto: se usa para guardar el código,
> correr CI (`.github/workflows/ci.yml`) y como origen del despliegue automático de Vercel y Render.
> GitHub Pages solo serviría el frontend estático, sin el backend.

## Paso 0 · Subir el código a GitHub
```bash
cd conafecta-prototipo
git init && git add . && git commit -m "CONAFECTA prototipo"
git branch -M main
git remote add origin https://github.com/TU_USUARIO/conafecta.git
git push -u origin main
```

## Paso 1 · Base de datos (Neon)
1. Crea un proyecto en neon.com y copia la cadena de conexión **directa** (sin "pooler").
2. Conviértela al formato que usa el backend: `postgresql+psycopg://USUARIO:CLAVE@HOST/DB?sslmode=require`
3. Aplica el esquema una sola vez (crea PostGIS, tablas y datos de ejemplo):
   ```bash
   psql "postgresql://USUARIO:CLAVE@HOST/DB?sslmode=require" -f db/init.sql
   ```

## Paso 2 · Backend (Render)
1. En render.com: **New → Blueprint** y elige tu repositorio (lee `render.yaml`).
2. Cuando lo pida, pega `DATABASE_URL` del paso anterior. `SECRET_KEY` se genera sola.
3. Al terminar, prueba `https://TU-SERVICIO.onrender.com/api/health` → `{"status":"ok"}`.
   Los usuarios de demostración se crean solos al primer arranque.

## Paso 3 · Frontend (Vercel)
1. Edita `frontend/vercel.json` y reemplaza `REEMPLAZA-CON-TU-BACKEND.onrender.com` por el host de Render. Haz commit y push.
2. En vercel.com: **Add New → Project**, importa el repositorio y fija **Root Directory = `frontend`**
   (Vercel detecta Vite: `npm run build`, salida `dist`).
3. Deploy. Abre la URL; ingresa con un rol de demostración.

El frontend sigue llamando a `/api/...` en su mismo dominio, y Vercel lo reenvía al backend; por eso no hay CORS
ni cambios de código.

## Alternativas sin cambiar tecnología
- **Todo en una sola máquina**: un VPS (o Fly.io / Railway) con `docker compose up -d`. Para HTTPS, cambia `:80` en
  `caddy/Caddyfile` por tu dominio y Caddy obtiene el certificado solo. Es el camino más fiel al diagrama original.
- **Base en Supabase** en vez de Neon: habilita la extensión PostGIS desde el panel y ejecuta `db/init.sql`.
  Si `geometry` no se encuentra, incluye el esquema `extensions` en el `search_path`.

## Avisos importantes
- **Render gratuito se duerme** tras ~15 min sin tráfico (la primera carga tarda ~1 min) y, mientras duerme, no corre
  el worker de notificaciones. Para una demo sirve; para el piloto usa un plan de pago.
- Cambia `SECRET_KEY` (ya se genera aleatoria en Render) y las contraseñas demo antes de abrirlo al público.
- Las limitaciones del README (sin MFA, correo simulado, sin límite de tasa) siguen vigentes en la nube.
