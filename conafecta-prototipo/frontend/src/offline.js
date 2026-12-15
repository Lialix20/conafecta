const KEY = 'conafecta_cola';

export const leerCola = () => JSON.parse(localStorage.getItem(KEY) || '[]');
const guardar = (c) => localStorage.setItem(KEY, JSON.stringify(c));
export const encolar = (s) => guardar([...leerCola(), s]);

// Reenvía lo pendiente. Si la conexión se corta a mitad, se reenvía con el mismo UUID y el
// backend devuelve la solicitud existente (sin duplicar).
export async function sincronizar(api) {
  const cola = leerCola();
  const pendientes = [];
  for (const s of cola) {
    try {
      await api('/solicitudes', { method: 'POST', body: s });
    } catch (e) {
      if (e.status === 422) continue;      // inválida: se descarta
      pendientes.push(s);                  // sin red / sesión: se reintenta después
    }
  }
  guardar(pendientes);
  return cola.length - pendientes.length;
}
