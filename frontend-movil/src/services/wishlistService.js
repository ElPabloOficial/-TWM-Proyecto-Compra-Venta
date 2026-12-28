import { pedir } from './apiClient';

// BACKEND: GET /api/wishlist
export async function obtenerMiWishlist() {
  const datos = await pedir('/wishlist');
  return {
    productos: datos?.productos ?? [],
    servicios: datos?.servicios ?? [],
  };
}

// BACKEND: GET /api/wishlist/listas
export async function listarListasDeseos() {
  const datos = await pedir('/wishlist/listas');
  return Array.isArray(datos) ? datos : [];
}

// BACKEND: POST /api/wishlist/listas. Una lista se crea con su primer ítem.
export async function crearListaDeseos({ nombre, descripcion = '', publica = false, tipo, id }) {
  return pedir('/wishlist/listas', {
    method: 'POST',
    body: { nombre, descripcion, publica, tipo, id_item: id },
  });
}

// BACKEND: PUT /api/wishlist/listas/{id}
export async function actualizarListaDeseos(id, { nombre, descripcion = '', publica = false }) {
  return pedir(`/wishlist/listas/${id}`, {
    method: 'PUT',
    body: { nombre, descripcion, publica },
  });
}

// BACKEND: DELETE /api/wishlist/listas/{id}
export async function eliminarListaDeseos(id) {
  return pedir(`/wishlist/listas/${id}`, { method: 'DELETE' });
}

// BACKEND: POST /api/wishlist/agregar
export async function agregarAWishlist(tipo, id, idLista) {
  return pedir('/wishlist/agregar', {
    method: 'POST',
    body: { tipo, id_item: id, ...(idLista != null ? { id_lista: idLista } : {}) },
  });
}

// BACKEND: DELETE /api/wishlist/eliminar/{tipo}/{id}?idLista=...
export async function eliminarDeWishlist(tipo, id, idLista) {
  const consulta = idLista != null ? `?idLista=${encodeURIComponent(idLista)}` : '';
  return pedir(`/wishlist/eliminar/${tipo}/${id}${consulta}`, { method: 'DELETE' });
}
