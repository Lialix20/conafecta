import { useEffect, useState } from 'react';
import { api } from './api';
import { encolar, leerCola, sincronizar } from './offline';
import MapaCobertura from './MapaCobertura.jsx';
import { Solicitar, Reportar } from './Formularios.jsx';
import { ESTADO_MAPA, construirAvisos, estadoTexto } from './datos.js';
import { Cabecera, Conexion, Icono } from './ui.jsx';

const PANTALLAS = [
  { id: 'mapa', nombre: 'Mapa', titulo: 'Mapa de cobertura', sub: 'El Mauco · acciones registradas' },
  { id: 'avisos', nombre: 'Avisos', titulo: 'Avisos' },
  { id: 'solicitar', nombre: 'Solicitar', titulo: 'Solicitar recursos', sub: 'Pide apoyo para tu sector' },
  { id: 'reportar', nombre: 'Reportar', titulo: 'Reportar situación', sub: 'Avisa un riesgo a CONAF' },
  { id: 'priorizar', nombre: 'Priorizar', titulo: 'Priorizar sectores', sub: 'Ordena según urgencia', soloRep: true },
];

export default function Portal({ user, online, onSalir }) {
  const [pantalla, setPantalla] = useState('mapa');
  const [sectores, setSectores] = useState(null);
  const [acciones, setAcciones] = useState([]);
  const [mis, setMis] = useState([]);
  const [pendientes, setPendientes] = useState(leerCola().length);
  const [sectorId, setSectorId] = useState(user.sector_id || null);

  const cargar = async () => {
    try { setSectores(await api('/sectores')); setAcciones(await api('/acciones')); } catch {}
    try { setMis(await api('/solicitudes')); } catch {}
    setPendientes(leerCola().length);
  };
  useEffect(() => { cargar(); }, [online]);

  const lista = sectores?.features.map((f) => f.properties) || [];
  const sectorActivo = sectorId ?? lista[0]?.id ?? 1;
  const nombreSector = (id) => lista.find((s) => s.id === id)?.nombre;

  // Envío con soporte sin conexión (RNF1): UUID del cliente + cola local + reintento idempotente.
  async function enviar({ tipo, sector_id, descripcion }) {
    const s = { id: crypto.randomUUID(), tipo, sector_id: Number(sector_id), descripcion,
                creada_en: new Date().toISOString() };
    let res;
    try {
      if (!navigator.onLine) throw new TypeError('offline');
      await api('/solicitudes', { method: 'POST', body: s });
      res = { ok: true, texto: 'Enviado. CONAF recibirá tu aviso.' };
    } catch (err) {
      if (err instanceof TypeError) {           // sin red: guardar localmente
        encolar(s);
        res = { ok: true, texto: 'Guardado en tu teléfono. Se enviará al volver la señal.' };
      } else { return { ok: false, texto: 'Error: ' + err.message }; }
    }
    await cargar();
    return res;
  }
  const sync = async () => { await sincronizar(api); cargar(); };

  const visibles = PANTALLAS.filter((p) => !p.soloRep || user.rol === 'representante');
  const actual = visibles.find((p) => p.id === pantalla) || visibles[0];
  const sub = actual.id === 'avisos'
    ? `Tu sector · ${nombreSector(user.sector_id) || 'todos los sectores'}` : actual.sub;

  return (
    <div className="phone-wrap">
      <div className="phone">
        <Cabecera titulo={actual.titulo} sub={sub}
          derecha={<><Conexion online={online} /><button className="btn-cab" onClick={onSalir}>Salir</button></>} />

        <main className="contenido">
          {actual.id === 'mapa' && (
            <PantallaMapa sectores={sectores} lista={lista} acciones={acciones}
              seleccionado={sectorId} onSelect={setSectorId} irA={setPantalla} />)}
          {actual.id === 'avisos' && <PantallaAvisos acciones={acciones} solicitudes={mis} sectorId={user.sector_id} />}
          {actual.id === 'solicitar' && lista.length > 0 && (
            <Solicitar sectores={lista} sectorId={sectorActivo} setSectorId={setSectorId} enviar={enviar}
              pendientes={pendientes} sincronizar={sync} />)}
          {actual.id === 'reportar' && lista.length > 0 && (
            <Reportar sectores={lista} sectorId={sectorActivo} setSectorId={setSectorId} enviar={enviar}
              ultimo={mis.find((s) => s.tipo === 'reporte')} pendientes={pendientes} sincronizar={sync} />)}
          {actual.id === 'priorizar' && <Priorizacion sectores={sectores} nombreSector={nombreSector} />}
          {!sectores && actual.id !== 'avisos' && <p className="nota">Cargando…</p>}
        </main>

        <nav className="nav" aria-label="Secciones">
          {visibles.map((p) => (
            <button key={p.id} className={p.id === actual.id ? 'on' : ''} onClick={() => setPantalla(p.id)}
              aria-current={p.id === actual.id ? 'page' : undefined}>
              <Icono nombre={p.id} />{p.nombre}
            </button>))}
        </nav>
      </div>
    </div>
  );
}

function PantallaMapa({ sectores, lista, acciones, seleccionado, onSelect, irA }) {
  const sel = lista.find((s) => s.id === seleccionado);
  const deSector = acciones.filter((a) => a.sector_id === seleccionado);
  return (
    <>
      <MapaCobertura sectores={sectores} seleccionado={seleccionado} onSelect={onSelect} />
      <ul className="leyenda">
        {Object.values(ESTADO_MAPA).map((e) => (
          <li key={e.etiqueta}><i style={{ background: e.color }} />{e.etiqueta}</li>))}
      </ul>
      {sel ? (
        <section className="tarjeta">
          <h2>{sel.nombre}</h2>
          <div className="fila">
            <span className="etiqueta">{ESTADO_MAPA[sel.cobertura].etiqueta}</span>
            {sel.critico && <span className="etiqueta nuevo">Sector crítico</span>}
          </div>
          {deSector.length > 0
            ? <ul className="simple">{deSector.map((a) => <li key={a.id}>{a.tipo} · {estadoTexto(a.estado)}</li>)}</ul>
            : <p className="nota">Todavía no hay acciones registradas en este sector.</p>}
          <div className="fila">
            <button className="btn btn-sec" onClick={() => irA('solicitar')}>Pedir recursos</button>
            <button className="btn btn-sec" onClick={() => irA('reportar')}>Reportar</button>
          </div>
        </section>
      ) : <p className="nota">Toca un sector del mapa para ver sus acciones.</p>}
    </>
  );
}

function PantallaAvisos({ acciones, solicitudes, sectorId }) {
  const avisos = construirAvisos({ acciones, solicitudes, sectorId });
  if (!avisos.length) return <p className="nota">Aún no tienes avisos.</p>;
  return avisos.map((a) => (
    <article key={a.clave} className={'tarjeta' + (a.nuevo ? ' nuevo' : '')}>
      <span className={'etiqueta' + (a.nuevo ? ' nuevo' : '')}>{a.etiqueta}</span>
      <h2>{a.titulo}</h2>
      <p>{a.cuerpo}</p>
    </article>));
}

// RF4 · el representante ordena los sectores de la ronda abierta (misma lógica de antes, nuevo aspecto)
function Priorizacion({ sectores, nombreSector }) {
  const [datos, setDatos] = useState(null);
  const [orden, setOrden] = useState([]);
  const [msg, setMsg] = useState('');

  useEffect(() => { (async () => {
    const d = await api('/rondas/activa'); setDatos(d);
    if (d) setOrden(d.mi_voto.length ? d.mi_voto : d.resultados.map((r) => r.sector_id));
  })(); }, [sectores]);

  const mover = (i, d) => {
    const o = [...orden]; const j = i + d;
    if (j < 0 || j >= o.length) return;
    [o[i], o[j]] = [o[j], o[i]]; setOrden(o);
  };

  async function votar() {
    await api(`/rondas/${datos.ronda.id}/votos`, { method: 'POST', body: { orden } });
    setMsg('Priorización guardada.');
    setDatos(await api('/rondas/activa'));
  }

  if (!datos) return <p className="nota">No hay ronda de priorización abierta.</p>;
  return (
    <>
      <section className="tarjeta">
        <h2>{datos.ronda.nombre}</h2>
        <p>Ordena los sectores de mayor a menor prioridad:</p>
        <ol className="orden">{orden.map((id, i) => (
          <li key={id}><b>{i + 1}</b><span>{nombreSector(id)}</span>
            <button type="button" className="mini" aria-label="Subir" onClick={() => mover(i, -1)}>↑</button>
            <button type="button" className="mini" aria-label="Bajar" onClick={() => mover(i, 1)}>↓</button></li>))}</ol>
        <button className="btn" onClick={votar}>Guardar priorización</button>
        {msg && <p className="msg" role="status">{msg}</p>}
      </section>
      <section className="tarjeta">
        <h2>Resultado parcial</h2>
        <ul className="simple">{datos.resultados.map((r) => <li key={r.sector_id}>{r.nombre}: {r.puntos} pts</li>)}</ul>
      </section>
    </>
  );
}
