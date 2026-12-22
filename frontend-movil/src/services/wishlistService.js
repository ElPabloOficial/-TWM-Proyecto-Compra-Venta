import { pedir } from './apiClient';

// Todos estos endpoints requieren sesión JWT (WishlistController [Authorize]).

// BACKEND: GET /api/wishlist
export async function obtenerMiWishlist() {
  const datos = await pedir('/wishlist');
  return {
    productos: datos?.productos ?? [],
    servicios: datos?.servicios ?? [],
  };
}

// BACKEND: POST /api/wishlist/agregar
export async function agregarAWishlist(tipo, id, idLista) {
  return pedir('/wishlist/agregar', {
    method: 'POST',
    body: {
      tipo,
      id_item: id,
      ...(idLista != null ? { id_lista: idLista } : {}),
    },
  });
}

// BACKEND: DELETE /api/wishlist/eliminar/{tipo}/{id}?idLista=...
export async function eliminarDeWishlist(tipo, id, idLista) {
  const consulta = idLista != null ? `?idLista=${idLista}` : '';
  return pedir(`/wishlist/eliminar/${tipo}/${id}${consulta}`, {
    method: 'DELETE',
  });
}
