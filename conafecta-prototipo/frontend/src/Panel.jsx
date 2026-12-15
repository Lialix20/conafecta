import { useEffect, useState } from 'react';
import { api } from './api';
import { ORDEN_PRIORIDAD, TIPO_TEXTO, desempaquetar, estadoTexto, prioridad } from './datos.js';
import { Cabecera, Conexion } from './ui.jsx';

const ESTADOS = ['en_revision', 'aceptada', 'programada', 'cerrada'];
const ANCHO_COBERTURA = { alta: 85, media: 45, baja: 15 };   // barra ilustrativa por nivel de cobertura
const COLOR_COBERTURA = { alta: '#6b9b7a', media: '#f0b878', baja: '#b84a14' };
const VISTAS = [
  ['acciones', 'Registrar acción'],
  ['mapa', 'Actualizar mapa'],
  ['solicitudes', 'Avisar al vecino'],
];

export default function Panel({ user, online, onSalir }) {
  const [sectores, setSectores] = useState([]);
  const [ind, setInd] = useState([]);
  const [sol, setSol] = useState([]);
  const [acc, setAcc] = useState([]);
  const [auditoria, setAud] = useState([]);
  const [usuarios, setUsuarios] = useState([]);
  const [nueva, setNueva] = useState({ sector_id: 1, tipo: '', estado: 'planificada' });
  const [resp, setResp] = useState({});
  const [vista, setVista] = useState('solicitudes');

  const cargar = async () => {
    const [sec, i, s, a, au] = await Promise.all([
      api('/sectores'), api('/indicadores'), api('/solicitudes'), api('/acciones'), api('/auditoria')]);
    setSectores(sec.features.map((f) => f.properties));
    setInd(i); setSol(s); setAcc(a); setAud(au);
    if (user.rol === 'administrador') setUsuarios(await api('/usuarios'));
  };
  useEffect(() => { cargar(); }, []);
  const esConaf = user.rol === 'funcionario';

  const critico = Object.fromEntries(sectores.map((s) => [s.id, s.critico]));
  const conPrioridad = sol.map((s) => ({ ...s, prio: prioridad(s, critico[s.sector_id]) }));
  const casos = conPrioridad.filter((s) => s.estado !== 'cerrada')
    .sort((a, b) => ORDEN_PRIORIDAD[a.prio] - ORDEN_PRIORIDAD[b.prio]).slice(0, 6);

  const kpis = [
    [sol.filter((s) => s.estado === 'recibida').length, 'Casos nuevos'],
    [sol.filter((s) => s.estado === 'en_revision').length, 'En revisión'],
    [acc.length, 'Acciones registradas'],
    [sectores.filter((s) => s.cobertura === 'baja').length, 'Sectores sin cobertura'],
  ];

  const setResp1 = (id, campo, v) => setResp({ ...resp, [id]: { ...resp[id], [campo]: v } });

  return (
    <div className="panel-wrap">
      <Cabecera titulo="CONAFECTA · Panel CONAF"
        derecha={<>
          <span className="piloto">Piloto El Mauco</span>
          <Conexion online={online} />
          <span className="quien">{user.nombre}</span>
          <button className="btn-cab" onClick={onSalir}>Salir</button></>} />

      <div className="cuerpo">
        <div className="kpis">
          {kpis.map(([n, etiqueta]) => (
            <div className="kpi" key={etiqueta}><b>{n}</b><span>{etiqueta}</span></div>))}
        </div>

        <div className="dos-col">
          <section className="caja">
            <h2>Casos por prioridad</h2>
            {casos.length === 0 && <p className="nota">No hay casos abiertos.</p>}
            <ul className="casos">
              {casos.map((s) => {
                const d = desempaquetar(s.descripcion);
                return (
                  <li key={s.id}>
                    <span className={'etiqueta ' + s.prio}>{s.prio}</span>
                    <span className="caso-t" title={d.texto}>
                      {d.categoria || d.texto.slice(0, 40)} · {s.sector}
                      {s.vencida && <em> · vencida</em>}
                    </span>
                    <span className="caso-tipo">{(TIPO_TEXTO[s.tipo] || {}).etiqueta}</span>
                  </li>);
              })}
            </ul>
          </section>

          <section className="caja">
            <h2>Cobertura por sector</h2>
            <ul className="barras">
              {sectores.map((s) => (
                <li key={s.id}>
                  <span>{s.nombre}{s.critico ? ' ⚠' : ''}</span>
                  <div className="barra" role="img" aria-label={`Cobertura ${s.cobertura}`}>
                    <div style={{ width: ANCHO_COBERTURA[s.cobertura] + '%', background: COLOR_COBERTURA[s.cobertura] }} />
                  </div>
                </li>))}
            </ul>
          </section>
        </div>

        <div className="responder">
          <strong>Responder:</strong>
          {VISTAS.map(([id, texto]) => (
            <button key={id} className={'link' + (vista === id ? ' on' : '')} onClick={() => setVista(id)}>{texto}</button>))}
        </div>

        {!esConaf && <p className="nota">Tu rol es de solo lectura: las acciones las realiza el funcionario CONAF.</p>}

        {vista === 'acciones' && (
          <section className="caja">
            <h2>Acciones preventivas</h2>
            {esConaf && (
              <form className="fila-form" onSubmit={async (e) => {
                e.preventDefault();
                await api('/acciones', { method: 'POST', body: { ...nueva, sector_id: Number(nueva.sector_id) } });
                setNueva({ ...nueva, tipo: '' }); cargar();
              }}>
                <select value={nueva.sector_id} onChange={(e) => setNueva({ ...nueva, sector_id: e.target.value })}>
                  {sectores.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}</select>
                <input required placeholder="Tipo (faja cortafuego, poda, charla…)" value={nueva.tipo}
                  onChange={(e) => setNueva({ ...nueva, tipo: e.target.value })} />
                <select value={nueva.estado} onChange={(e) => setNueva({ ...nueva, estado: e.target.value })}>
                  <option value="planificada">planificada</option><option value="en_curso">en curso</option>
                  <option value="completada">completada</option></select>
                <button className="btn">Registrar</button>
              </form>)}
            <ul className="simple">{acc.map((a) => <li key={a.id}>{a.sector}: {a.tipo} ({estadoTexto(a.estado)})</li>)}</ul>
          </section>)}

        {vista === 'mapa' && (
          <section className="caja">
            <h2>Cobertura y sectores críticos</h2>
            {sectores.map((s) => (
              <div className="fila-form" key={s.id}>
                <span className="caso-t">{s.nombre}</span>
                <select disabled={!esConaf} value={s.cobertura} onChange={async (e) => {
                  await api(`/sectores/${s.id}`, { method: 'PUT', body: { cobertura: e.target.value, critico: s.critico } }); cargar(); }}>
                  <option value="alta">alta · con acciones</option><option value="media">media · parcial</option>
                  <option value="baja">baja · sin registro</option></select>
                <label className="check"><input type="checkbox" disabled={!esConaf} checked={s.critico} onChange={async (e) => {
                  await api(`/sectores/${s.id}`, { method: 'PUT', body: { cobertura: s.cobertura, critico: e.target.checked } }); cargar(); }} /> crítico</label>
              </div>))}
          </section>)}

        {vista === 'solicitudes' && (
          <section className="caja">
            <h2>Bandeja de solicitudes</h2>
            {conPrioridad.length === 0 && <p className="nota">Sin solicitudes todavía.</p>}
            {conPrioridad.map((s) => {
              const d = desempaquetar(s.descripcion);
              return (
                <div className="solicitud" key={s.id}>
                  <div className="fila">
                    <span className={'etiqueta ' + s.prio}>{s.prio}</span>
                    <span className="etiqueta">{estadoTexto(s.estado)}{s.vencida ? ' · vencida' : ''}</span>
                    <strong>{(TIPO_TEXTO[s.tipo] || {}).etiqueta}{d.categoria ? ` · ${d.categoria}` : ''} · {s.sector}</strong>
                  </div>
                  <p>{d.texto}</p>
                  {s.ultima_respuesta && <p className="nota">Última respuesta: {s.ultima_respuesta}</p>}
                  {esConaf && (
                    <div className="fila-form">
                      <input placeholder="Respuesta para el vecino" value={resp[s.id]?.texto || ''}
                        onChange={(e) => setResp1(s.id, 'texto', e.target.value)} />
                      <select value={resp[s.id]?.estado || 'en_revision'} onChange={(e) => setResp1(s.id, 'estado', e.target.value)}>
                        {ESTADOS.map((e) => <option key={e} value={e}>{estadoTexto(e)}</option>)}</select>
                      <button className="btn" onClick={async () => {
                        const r = resp[s.id] || {};
                        await api(`/solicitudes/${s.id}/respuestas`, { method: 'POST',
                          body: { texto: r.texto || 'Recibido', estado: r.estado || 'en_revision' } });
                        setResp({ ...resp, [s.id]: {} }); cargar();
                      }}>Responder</button>
                    </div>)}
                </div>);
            })}
          </section>)}

        <div className="dos-col">
          <section className="caja">
            <h2>Indicadores por sector</h2>
            <div className="tabla-scroll">
              <table><thead><tr><th>Sector</th><th>Cobertura</th><th>Acciones</th><th>Solicitudes</th><th>Cerradas</th><th>Particip.</th></tr></thead>
                <tbody>{ind.map((i) => (<tr key={i.sector_id}><td>{i.nombre}{i.critico ? ' ⚠' : ''}</td><td>{i.cobertura}</td>
                  <td>{i.acciones}</td><td>{i.solicitudes}</td><td>{i.solicitudes_cerradas}</td><td>{i.participantes_ronda_activa}</td></tr>))}</tbody></table>
            </div>
          </section>
          <section className="caja">
            <h2>Auditoría · últimos cambios</h2>
            <ul className="simple">{auditoria.slice(0, 8).map((a) => (
              <li key={a.id}>{a.fecha.slice(0, 19).replace('T', ' ')} · {a.entidad} {a.entidad_id.slice(0, 8)} · {a.cambio}</li>))}</ul>
          </section>
        </div>

        {user.rol === 'administrador' && (
          <section className="caja"><h2>Usuarios y permisos</h2>
            <ul className="simple">{usuarios.map((u) => <li key={u.id}>{u.email} · {u.rol}</li>)}</ul></section>)}
      </div>
    </div>
  );
}
