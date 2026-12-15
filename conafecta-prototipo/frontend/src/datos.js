// Lógica de presentación: traduce lo que ya entrega la API (sectores, acciones, solicitudes)
// a los conceptos del diseño (estados de mapa, avisos, prioridad). No toca el backend.

// Cobertura del backend → etiqueta y color del mapa del diseño.
export const ESTADO_MAPA = {
  alta:  { etiqueta: 'Con acciones registradas', color: '#7aa98b' },
  media: { etiqueta: 'Cobertura parcial',        color: '#f2c48a' },
  baja:  { etiqueta: 'Sin registro',             color: '#d6d8d0' },
};

export const CATEGORIAS_PEDIDO = ['Capacitación', 'Limpieza', 'Cortafuego', 'Charla'];
export const CATEGORIAS_REPORTE = ['Basura', 'Cortafuego dañado', 'Humo'];

export const TIPO_TEXTO = {
  reporte:  { nombre: 'reporte',   etiqueta: 'Reporte',   recibido: 'fue recibido' },
  pedido:   { nombre: 'solicitud', etiqueta: 'Solicitud', recibido: 'fue recibida' },
  consulta: { nombre: 'consulta',  etiqueta: 'Consulta',  recibido: 'fue recibida' },
};

// La API guarda solo "descripcion". La categoría elegida en los chips y los datos extra
// (respaldo vecinal, referencia) viajan dentro de ese texto:  "[Categoría] texto · extra"
export function empaquetar(categoria, texto, extra) {
  return `[${categoria}] ${texto.trim()}`.trim() + (extra ? ` · ${extra}` : '');
}

export function desempaquetar(descripcion = '') {
  const m = descripcion.match(/^\[([^\]]+)\]\s*([\s\S]*)$/);
  return m ? { categoria: m[1], texto: m[2] } : { categoria: null, texto: descripcion };
}

// Prioridad sugerida (heurística de presentación; el backend aún no guarda prioridad).
const URGENTE = /humo|incendio|fuego|quema/i;
export function prioridad(s, sectorCritico) {
  const { categoria, texto } = desempaquetar(s.descripcion);
  if (s.vencida || sectorCritico) return 'alta';
  if (s.tipo === 'reporte' && URGENTE.test(`${categoria || ''} ${texto}`)) return 'alta';
  if (s.tipo === 'consulta') return 'baja';
  return 'media';
}
export const ORDEN_PRIORIDAD = { alta: 0, media: 1, baja: 2 };

const fechaLarga = (iso) =>
  new Date(iso + 'T12:00:00').toLocaleDateString('es-CL', { day: 'numeric', month: 'long' });

// Arma el feed de "Avisos" con lo que ya existe: acciones del sector + estado de mis solicitudes.
export function construirAvisos({ acciones, solicitudes, sectorId }) {
  const hoy = new Date().toISOString().slice(0, 10);
  const nuevas = [], resto = [];

  acciones.filter((a) => !sectorId || a.sector_id === sectorId).forEach((a) => {
    const dias = a.fecha_inicio ? Math.round((new Date(hoy) - new Date(a.fecha_inicio)) / 864e5) : null;
    const esHoy = dias === 0;
    const reciente = a.estado !== 'planificada' && dias !== null && dias >= 0 && dias <= 7;
    const cuerpo = a.estado === 'planificada'
      ? `Se realizará con tu junta vecinal.${a.fecha_inicio ? ` Fecha: ${fechaLarga(a.fecha_inicio)}.` : ' Revisa fecha y lugar.'}`
      : a.estado === 'en_curso'
        ? `CONAF está trabajando en ${a.tipo.toLowerCase()} en tu sector.`
        : `CONAF registró ${a.tipo.toLowerCase()} en tu sector. Ya aparece en el mapa.`;
    const item = {
      clave: `a${a.id}`, titulo: a.tipo, cuerpo,
      etiqueta: reciente ? (esHoy ? 'Nuevo · hoy' : 'Nuevo') : 'Aviso', nuevo: reciente,
    };
    (reciente ? nuevas : resto).push(item);
  });

  const deSolicitudes = solicitudes.map((s) => {
    const t = TIPO_TEXTO[s.tipo] || TIPO_TEXTO.pedido;
    if (s.ultima_respuesta) {
      const o = s.tipo === 'reporte' ? 'o' : 'a';   // concordancia: reporte (m) / solicitud, consulta (f)
      const titulos = {
        aceptada: `Tu ${t.nombre} fue aceptad${o}`,
        programada: `Tu ${t.nombre} fue programad${o}`,
        cerrada: `Tu ${t.nombre} fue cerrad${o}`,
        en_revision: `Tu ${t.nombre} está en revisión`,
      };
      return { clave: `s${s.id}`, etiqueta: s.estado === 'cerrada' ? 'Estado' : 'Respuesta',
               titulo: titulos[s.estado] || `CONAF respondió a tu ${t.nombre}`, cuerpo: s.ultima_respuesta };
    }
    return { clave: `s${s.id}`, etiqueta: 'Estado',
             titulo: `Tu ${t.nombre} ${s.estado === 'recibida' ? t.recibido : 'está en revisión'}`,
             cuerpo: 'CONAF ya lo recibió.' };
  });

  return [...nuevas, ...deSolicitudes, ...resto];
}

// Texto legible de los estados de la API (con tildes).
const ESTADO_TXT = { en_revision: 'en revisión', en_curso: 'en curso' };
export const estadoTexto = (e) => ESTADO_TXT[e] || e;
