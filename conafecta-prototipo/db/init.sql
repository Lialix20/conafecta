-- PostgreSQL + PostGIS: datos operativos y geográficos
CREATE EXTENSION IF NOT EXISTS postgis;

CREATE TABLE sector (
  id SERIAL PRIMARY KEY,
  nombre TEXT NOT NULL,
  geom geometry(Polygon, 4326) NOT NULL,
  cobertura TEXT NOT NULL DEFAULT 'media' CHECK (cobertura IN ('alta','media','baja')),
  critico BOOLEAN NOT NULL DEFAULT false,
  representante_id INT
);

CREATE TABLE usuario (
  id SERIAL PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  nombre TEXT NOT NULL,
  rol TEXT NOT NULL CHECK (rol IN ('vecino','representante','funcionario','administrador')),
  sector_id INT REFERENCES sector(id),
  password_hash TEXT NOT NULL,
  ultimo_acceso TIMESTAMPTZ
);

CREATE TABLE accion (
  id SERIAL PRIMARY KEY,
  sector_id INT NOT NULL REFERENCES sector(id),
  tipo TEXT NOT NULL,                      -- faja cortafuego, poda, charla...
  estado TEXT NOT NULL DEFAULT 'planificada' CHECK (estado IN ('planificada','en_curso','completada')),
  fecha_inicio DATE,
  fecha_fin DATE,
  fuente TEXT DEFAULT 'CONAF',
  registrada_por INT REFERENCES usuario(id)
);

-- id = UUID generado en la PWA (clave de idempotencia)
CREATE TABLE solicitud (
  id UUID PRIMARY KEY,
  sector_id INT NOT NULL REFERENCES sector(id),
  tipo TEXT NOT NULL CHECK (tipo IN ('consulta','reporte','pedido')),
  descripcion TEXT NOT NULL,
  estado TEXT NOT NULL DEFAULT 'recibida'
    CHECK (estado IN ('recibida','en_revision','aceptada','programada','cerrada')),
  canal TEXT NOT NULL DEFAULT 'pwa',
  creada_por INT REFERENCES usuario(id),
  creada_en TIMESTAMPTZ NOT NULL DEFAULT now(),
  sincronizada_en TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE respuesta (
  id SERIAL PRIMARY KEY,
  solicitud_id UUID NOT NULL REFERENCES solicitud(id),
  funcionario_id INT REFERENCES usuario(id),
  texto TEXT NOT NULL,
  estado_resultante TEXT NOT NULL,
  fecha TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE ronda (
  id SERIAL PRIMARY KEY,
  nombre TEXT NOT NULL,
  fecha_apertura TIMESTAMPTZ NOT NULL DEFAULT now(),
  fecha_cierre TIMESTAMPTZ,
  estado TEXT NOT NULL DEFAULT 'abierta' CHECK (estado IN ('abierta','cerrada'))
);

CREATE TABLE voto (
  id SERIAL PRIMARY KEY,
  ronda_id INT NOT NULL REFERENCES ronda(id),
  sector_id INT NOT NULL REFERENCES sector(id),
  posicion INT NOT NULL,
  emitido_por INT NOT NULL REFERENCES usuario(id),
  UNIQUE (ronda_id, sector_id, emitido_por)
);

-- Cola de notificaciones con reintentos (correo; SMS en fase posterior)
CREATE TABLE notificacion (
  id SERIAL PRIMARY KEY,
  destinatario TEXT NOT NULL,
  asunto TEXT NOT NULL,
  texto TEXT NOT NULL,
  canal TEXT NOT NULL DEFAULT 'correo',
  estado TEXT NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente','enviada','fallida')),
  intentos INT NOT NULL DEFAULT 0,
  proximo_intento TIMESTAMPTZ NOT NULL DEFAULT now(),
  enviada_en TIMESTAMPTZ
);

-- Auditoría: quién cambió qué
CREATE TABLE auditoria (
  id BIGSERIAL PRIMARY KEY,
  entidad TEXT NOT NULL,
  entidad_id TEXT NOT NULL,
  usuario_id INT,
  cambio TEXT NOT NULL,
  fecha TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Indicadores agregados por sector (no exponen viviendas ni personas)
CREATE VIEW v_indicadores_sector AS
SELECT s.id AS sector_id, s.nombre, s.cobertura, s.critico,
  (SELECT count(*) FROM accion a WHERE a.sector_id = s.id) AS acciones,
  (SELECT count(*) FROM solicitud q WHERE q.sector_id = s.id) AS solicitudes,
  (SELECT count(*) FROM solicitud q WHERE q.sector_id = s.id AND q.estado = 'cerrada') AS solicitudes_cerradas,
  (SELECT count(DISTINCT v.emitido_por) FROM voto v JOIN ronda r ON r.id = v.ronda_id
     WHERE v.sector_id = s.id AND r.estado = 'abierta') AS participantes_ronda_activa
FROM sector s;

-- Datos de ejemplo (SINTÉTICOS: polígonos ilustrativos, no son los sectores reales de El Mauco)
INSERT INTO sector (nombre, geom, cobertura, critico) VALUES
 ('El Mauco Norte',  ST_MakeEnvelope(-71.150, -33.380, -71.130, -33.365, 4326), 'media', false),
 ('El Mauco Centro', ST_MakeEnvelope(-71.130, -33.380, -71.110, -33.365, 4326), 'alta',  false),
 ('El Mauco Sur',    ST_MakeEnvelope(-71.150, -33.395, -71.130, -33.380, 4326), 'baja',  true),
 ('Camino al Cerro', ST_MakeEnvelope(-71.130, -33.395, -71.110, -33.380, 4326), 'baja',  false);

INSERT INTO ronda (nombre) VALUES ('Ronda de priorización 1');
INSERT INTO accion (sector_id, tipo, estado, fecha_inicio) VALUES
 (2, 'Faja cortafuego', 'completada', CURRENT_DATE - 30),
 (1, 'Charla comunitaria', 'planificada', CURRENT_DATE + 14);
