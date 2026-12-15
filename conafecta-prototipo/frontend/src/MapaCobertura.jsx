import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { ESTADO_MAPA } from './datos.js';

const BOSQUE = '#1e3b2c';
const BRASA = '#b84a14';

const estilo = (f, seleccionado) => ({
  color: seleccionado ? BRASA : BOSQUE,
  weight: seleccionado ? 3.5 : f.properties.critico ? 2.5 : 1.5,
  dashArray: f.properties.critico ? '6 5' : null,
  fillColor: ESTADO_MAPA[f.properties.cobertura].color,
  fillOpacity: 0.85,
});

// Marca del mockup: círculo con ✓ (hay acciones / cobertura parcial) o ! (sector crítico) + nombre.
function iconoSector(p) {
  const el = document.createElement('div');
  el.className = 'marca';
  if (p.critico || p.cobertura !== 'baja') {
    const b = document.createElement('b');
    b.textContent = p.critico ? '!' : '✓';
    if (p.critico) b.className = 'alerta';
    el.appendChild(b);
  }
  const nombre = document.createElement('span');
  nombre.textContent = p.nombre;
  el.appendChild(nombre);
  return L.divIcon({ html: el, className: 'marca-icono', iconSize: [100, 54], iconAnchor: [50, 27] });
}

export default function MapaCobertura({ sectores, seleccionado, onSelect }) {
  const el = useRef(null);
  const map = useRef(null);
  const poligonos = useRef(null);
  const marcas = useRef(null);

  useEffect(() => {
    map.current = L.map(el.current).setView([-33.3875, -71.13], 12);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap',
    }).addTo(map.current);
    return () => { map.current.remove(); map.current = null; poligonos.current = null; marcas.current = null; };
  }, []);

  useEffect(() => {
    if (!sectores || !map.current) return;
    poligonos.current?.remove();
    marcas.current?.remove();
    marcas.current = L.layerGroup();
    poligonos.current = L.geoJSON(sectores, {
      style: (f) => estilo(f, f.properties.id === seleccionado),
      onEachFeature: (f, layer) => {
        layer.on('click', () => onSelect?.(f.properties.id));
        marcas.current.addLayer(L.marker(layer.getBounds().getCenter(),
          { icon: iconoSector(f.properties), interactive: false, keyboard: false }));
      },
    }).addTo(map.current);
    marcas.current.addTo(map.current);
    map.current.fitBounds(poligonos.current.getBounds(), { padding: [8, 8] });
  }, [sectores]);

  useEffect(() => {
    poligonos.current?.eachLayer((l) => l.setStyle(estilo(l.feature, l.feature.properties.id === seleccionado)));
  }, [seleccionado]);

  return <div ref={el} className="mapa" />;
}
