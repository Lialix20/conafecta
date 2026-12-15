import { useEffect, useState } from 'react';
import { api, setToken } from './api';
import { sincronizar } from './offline';
import Portal from './Portal.jsx';
import Panel from './Panel.jsx';
import { Cabecera, Conexion } from './ui.jsx';

const DEMO = [
  ['vecino@demo.cl', 'Vecino', 'Mapa, avisos, solicitudes y reportes'],
  ['rep@demo.cl', 'Representante comunitario', 'Además prioriza sectores'],
  ['conaf@demo.cl', 'Funcionario CONAF', 'Panel: responde y registra acciones'],
  ['admin@demo.cl', 'Administrador técnico', 'Panel de solo lectura + usuarios'],
];

export default function App() {
  const [user, setUser] = useState(() => JSON.parse(sessionStorage.getItem('user') || 'null'));
  const [online, setOnline] = useState(navigator.onLine);
  const [error, setError] = useState('');

  useEffect(() => {
    const on = () => { setOnline(true); sincronizar(api); };
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); };
  }, []);

  async function login(email) {
    try {
      const r = await api('/auth/login', { method: 'POST', body: { email, password: 'demo1234' } });
      setToken(r.token);
      sessionStorage.setItem('user', JSON.stringify(r.usuario));
      setUser(r.usuario);
      setError('');
      sincronizar(api);
    } catch (e) { setError(e.message); }
  }

  function salir() { setToken(null); sessionStorage.removeItem('user'); setUser(null); }

  if (!user) {
    return (
      <div className="phone-wrap">
        <div className="phone">
          <Cabecera titulo="CONAFECTA" sub="Piloto El Mauco · ingreso de demostración" derecha={<Conexion online={online} />} />
          <main className="contenido">
            <p>Elige un rol de prueba para recorrer el prototipo:</p>
            {DEMO.map(([email, nombre, detalle]) => (
              <button key={email} className="tarjeta rol" onClick={() => login(email)}>
                <strong>{nombre}</strong><span>{detalle}</span>
              </button>))}
            {error && <p className="error" role="alert">{error}</p>}
          </main>
        </div>
      </div>
    );
  }

  const institucional = ['funcionario', 'administrador'].includes(user.rol);
  return institucional
    ? <Panel user={user} online={online} onSalir={salir} />
    : <Portal user={user} online={online} onSalir={salir} />;
}
