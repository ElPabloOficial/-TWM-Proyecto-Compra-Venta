import type { ItemTipo, WishlistResponse } from '../types';
import { pedir } from './apiClient';

// Todos estos endpoints requieren sesión JWT (WishlistController [Authorize]).

// BACKEND: GET /api/wishlist
export async function obtenerMiWishlist(): Promise<WishlistResponse> {
  const datos = await pedir<Partial<WishlistResponse>>('/wishlist');
  return {
    productos: datos?.productos ?? [],
    servicios: datos?.servicios ?? [],
  };
}

// BACKEND: POST /api/wishlist/agregar
export async function agregarAWishlist(
  tipo: ItemTipo,
  id: number,
  idLista?: number
): Promise<unknown> {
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
export async function eliminarDeWishlist(
  tipo: ItemTipo,
  id: number,
  idLista?: number
): Promise<unknown> {
  const consulta = idLista != null ? `?idLista=${idLista}` : '';
  return pedir(`/wishlist/eliminar/${tipo}/${id}${consulta}`, {
    method: 'DELETE',
  });
}
