// Piezas visuales reutilizables del diseño (cabecera, chips, campos, estado de conexión).

export function Cabecera({ titulo, sub, derecha }) {
  return (
    <header className="cab">
      <div>
        <h1>{titulo}</h1>
        {sub && <p>{sub}</p>}
      </div>
      {derecha && <div className="cab-der">{derecha}</div>}
    </header>
  );
}

export const Conexion = ({ online }) => (
  <span className={online ? 'pill ok' : 'pill off'}>{online ? 'en línea' : 'sin conexión'}</span>
);

export function Chips({ opciones, valor, onChange, etiqueta }) {
  return (
    <div className="chips" role="radiogroup" aria-label={etiqueta}>
      {opciones.map((o) => (
        <button key={o} type="button" role="radio" aria-checked={valor === o}
          className={'chip' + (valor === o ? ' on' : '')} onClick={() => onChange(o)}>{o}</button>
      ))}
    </div>
  );
}

// Campo con etiqueta (<label>) para inputs; Grupo para controles compuestos (chips, pasos).
export const Campo = ({ etiqueta, children }) => (
  <label className="campo"><span className="etq">{etiqueta}</span>{children}</label>
);
export const Grupo = ({ etiqueta, children }) => (
  <div className="campo" role="group" aria-label={etiqueta}><span className="etq">{etiqueta}</span>{children}</div>
);

export function Pendientes({ n, onSync }) {
  if (!n) return null;
  return (
    <p className="aviso-offline">
      {n} envío(s) pendiente(s) de enviar. <button type="button" className="link" onClick={onSync}>Sincronizar ahora</button>
    </p>
  );
}

const ICONOS = {
  mapa: <><path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z" /><path d="M9 4v14M15 6v14" /></>,
  avisos: <><path d="M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8" /><path d="M10 20a2 2 0 0 0 4 0" /></>,
  solicitar: <><circle cx="12" cy="12" r="9" /><path d="M12 8v8M8 12h8" /></>,
  reportar: <><path d="M12 3l10 18H2z" /><path d="M12 10v5M12 18v.5" /></>,
  priorizar: <><path d="M8 6h13M8 12h13M8 18h13" /><path d="M3 6h.01M3 12h.01M3 18h.01" /></>,
};
export const Icono = ({ nombre }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
       strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ICONOS[nombre]}</svg>
);
