import { useEffect, useState } from 'react';
import { CATEGORIAS_PEDIDO, CATEGORIAS_REPORTE, empaquetar } from './datos.js';
import { Campo, Chips, Grupo, Pendientes } from './ui.jsx';

const SelectorSector = ({ sectores, valor, onChange }) => (
  <select value={valor} onChange={(e) => onChange(Number(e.target.value))}>
    {sectores.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}
  </select>
);

const Mensaje = ({ r }) => r && <p className={r.ok ? 'msg' : 'error'} role="status">{r.texto}</p>;

// Pantalla "Solicitar recursos"  → POST /api/solicitudes (tipo = pedido)
export function Solicitar({ sectores, sectorId, setSectorId, enviar, pendientes, sincronizar }) {
  const [cat, setCat] = useState(CATEGORIAS_PEDIDO[0]);
  const [texto, setTexto] = useState('');
  const [apoyo, setApoyo] = useState({ activo: false, n: '' });
  const [r, setR] = useState(null);
  const [enviando, setEnviando] = useState(false);

  async function onSubmit(e) {
    e.preventDefault();
    setEnviando(true);
    const extra = apoyo.activo && Number(apoyo.n) > 0 ? `Respaldo de la junta vecinal: ${apoyo.n} vecinos` : null;
    const res = await enviar({ tipo: 'pedido', sector_id: sectorId, descripcion: empaquetar(cat, texto, extra) });
    setR(res);
    if (res.ok) { setTexto(''); }
    setEnviando(false);
  }

  return (
    <form onSubmit={onSubmit} className="pantalla-form">
      <Grupo etiqueta="¿Qué necesita tu sector?">
        <Chips etiqueta="Tipo de recurso" opciones={CATEGORIAS_PEDIDO} valor={cat} onChange={setCat} />
      </Grupo>
      <Campo etiqueta="Sector">
        <SelectorSector sectores={sectores} valor={sectorId} onChange={setSectorId} />
      </Campo>
      <Campo etiqueta="Cuéntanos más">
        <textarea required minLength={5} maxLength={800} value={texto} onChange={(e) => setTexto(e.target.value)}
          placeholder="Queremos una capacitación para 30 familias de la junta vecinal… (sin datos personales ni dirección exacta)" />
      </Campo>
      <Grupo etiqueta="Respaldo de tu junta vecinal">
        <div className="respaldo">
          <input type="checkbox" id="apoyo" checked={apoyo.activo}
            onChange={(e) => setApoyo({ ...apoyo, activo: e.target.checked })} />
          <label htmlFor="apoyo">Apoyada por</label>
          <input type="number" min="1" max="9999" inputMode="numeric" aria-label="Cantidad de vecinos" value={apoyo.n}
            disabled={!apoyo.activo} onChange={(e) => setApoyo({ ...apoyo, n: e.target.value })} />
          <span>vecinos</span>
        </div>
      </Grupo>
      <button className="btn" disabled={enviando}>Enviar solicitud</button>
      <Mensaje r={r} />
      <Pendientes n={pendientes} onSync={sincronizar} />
    </form>
  );
}

// Pantalla "Reportar situación"  → POST /api/solicitudes (tipo = reporte)
export function Reportar({ sectores, sectorId, setSectorId, enviar, ultimo, pendientes, sincronizar }) {
  const [cat, setCat] = useState('Cortafuego dañado');
  const [referencia, setReferencia] = useState('');
  const [detalle, setDetalle] = useState('');
  const [foto, setFoto] = useState(null);
  const [r, setR] = useState(null);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => () => { if (foto) URL.revokeObjectURL(foto); }, [foto]);

  async function onSubmit(e) {
    e.preventDefault();
    setEnviando(true);
    const extra = [referencia.trim() && `Ref.: ${referencia.trim()}`].filter(Boolean).join(' · ');
    const res = await enviar({
      tipo: 'reporte', sector_id: sectorId,
      descripcion: empaquetar(cat, detalle || 'Sin detalle adicional.', extra),
    });
    setR(res);
    if (res.ok) { setDetalle(''); setReferencia(''); setFoto(null); }
    setEnviando(false);
  }

  return (
    <form onSubmit={onSubmit} className="pantalla-form">
      <Grupo etiqueta="Tipo de situación">
        <Chips etiqueta="Tipo de situación" opciones={CATEGORIAS_REPORTE} valor={cat} onChange={setCat} />
      </Grupo>

      <Grupo etiqueta="Foto">
        <label className={'foto' + (foto ? ' con-foto' : '')}>
          {foto && <img src={foto} alt="Foto seleccionada" />}
          <span>{foto ? '📷 Foto adjunta' : '📷 Toca para agregar una foto'}</span>
          <input type="file" accept="image/*" capture="environment" hidden
            onChange={(e) => { const f = e.target.files?.[0]; setFoto(f ? URL.createObjectURL(f) : null); }} />
        </label>
        <small className="nota">La foto te ayuda a describir lo que ves, pero por ahora no se envía a CONAF.</small>
      </Grupo>

      <Grupo etiqueta="Ubicación">
        <div className="ubicacion">
          <span aria-hidden="true">📍</span>
          <SelectorSector sectores={sectores} valor={sectorId} onChange={setSectorId} />
        </div>
        <input value={referencia} onChange={(e) => setReferencia(e.target.value)} maxLength={120}
          placeholder="Referencia: camino o calle (sin número de casa)" aria-label="Referencia del lugar" />
      </Grupo>

      <Campo etiqueta="Detalle (opcional)">
        <input value={detalle} onChange={(e) => setDetalle(e.target.value)} maxLength={600}
          placeholder="¿Qué viste?" />
      </Campo>

      <Seguimiento ultimo={ultimo} pendientes={pendientes} />
      <button className="btn" disabled={enviando}>Enviar reporte</button>
      <Mensaje r={r} />
      <Pendientes n={pendientes} onSync={sincronizar} />
    </form>
  );
}

// Seguimiento del último reporte: Enviado › Recibido › Respondido (derivado del estado en la API)
function Seguimiento({ ultimo, pendientes }) {
  const pasos = ['Enviado', 'Recibido', 'Respondido'];
  const activo = ultimo ? (ultimo.ultima_respuesta ? 2 : 1) : -1;
  return (
    <Grupo etiqueta="Seguimiento">
      <ol className="seguimiento">
        {pasos.map((p, i) => (
          <li key={p} className={(i <= activo ? 'hecho' : '') + (i === activo ? ' actual' : '')}>
            <i aria-hidden="true">{i <= activo ? '●' : '○'}</i> {p}
          </li>
        ))}
      </ol>
      {!ultimo && <small className="nota">
        {pendientes ? 'Tienes un envío guardado en tu teléfono; saldrá al volver la señal.' : 'Aquí verás cómo avanza tu último reporte.'}
      </small>}
    </Grupo>
  );
}
