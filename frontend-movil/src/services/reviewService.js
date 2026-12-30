import { pedir } from './apiClient';

async function listar(ruta) {
  const rows = await pedir(ruta);
  if (!Array.isArray(rows)) throw new Error('No se pudo leer la lista de reseñas.');
  return rows.map((r) => ({
    ...r, calificacion: Number(r.calificacion) || 0, fecha: String(r.fecha ?? ''),
    comentario: r.comentario?.trim() || '',
  }));
}

export const listarEscritas = () => listar('/resenias/mias');
export const listarRecibidas = () => listar('/resenias/vendedor');

export function filtrarResenas(rows, stars, order) {
  const result = rows.filter((r) => !stars || r.calificacion === stars);
  return result.sort((a, b) => {
    const difference = b.calificacion - a.calificacion;
    if (difference && order !== 'recientes') return order === 'mejor' ? difference : -difference;
    return b.fecha.localeCompare(a.fecha);
  });
}

export function promedio(rows) {
  if (!rows.length) return '—';
  return (rows.reduce((sum, r) => sum + r.calificacion, 0) / rows.length).toFixed(1).replace('.', ',');
}
