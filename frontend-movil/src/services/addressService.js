import { pedir } from './apiClient';

// Normaliza la respuesta de GET /api/direcciones al mismo formato que la web
const adaptar = (d) => ({
  id: d.id,
  calle: d.calle ?? '',
  numero: d.numero != null ? String(d.numero) : '',
  pasaje: d.pasaje ?? '',
  sector: d.sector ?? '',
  descripcion: d.descripcion ?? '',
  idComuna: d.id_comuna,
  comuna: d.nombre_comuna ?? '',
  region: d.nombre_region ?? '',
});

const aCuerpo = (f) => ({
  calle: f.calle.trim(),
  numero: Number(f.numero),
  pasaje: f.pasaje.trim(),
  descripcion: f.descripcion.trim(),
  sector: f.sector.trim(),
  id_comuna: Number(f.idComuna),
});

// BACKEND: GET /api/direcciones (DireccionesController [Authorize])
export async function obtenerDirecciones() {
  const datos = await pedir('/direcciones');
  return (datos ?? []).map(adaptar);
}

// BACKEND: POST /api/direcciones (DireccionesController [Authorize])
export async function crearDireccion(form) {
  return pedir('/direcciones', { method: 'POST', body: aCuerpo(form) });
}

// BACKEND: PUT /api/direcciones/{id} (DireccionesController [Authorize])
export async function actualizarDireccion(id, form) {
  return pedir(`/direcciones/${id}`, { method: 'PUT', body: aCuerpo(form) });
}

// BACKEND: DELETE /api/direcciones/{id} (DireccionesController [Authorize])
export async function eliminarDireccion(id) {
  return pedir(`/direcciones/${id}`, { method: 'DELETE' });
}

// BACKEND: GET /api/comunas (ComunasController - público)
export async function obtenerComunas() {
  const datos = await pedir('/comunas');
  return Array.isArray(datos) ? datos : [];
}
