import type { CartItem, ItemTipo } from '../types';
import { pedir } from './apiClient';

interface ApiCarritoFila {
  id_carrito?: number;
  tipo: ItemTipo;
  id_item: number;
  nombre?: string | null;
  cantidad?: number | null;
  total?: number | null;
}

interface ApiCarritoResponse {
  productos?: ApiCarritoFila[];
  servicios?: ApiCarritoFila[];
}

// Todos estos endpoints requieren sesión JWT (CarritoController [Authorize]).

// BACKEND: GET /api/carrito
export async function obtenerCarrito(): Promise<CartItem[]> {
  const datos = await pedir<ApiCarritoResponse>('/carrito');
  return [
    ...(datos?.productos ?? []),
    ...(datos?.servicios ?? []),
  ].map((fila) => ({
    clave: `${fila.tipo}-${fila.id_item}`,
    tipo: fila.tipo,
    id: fila.id_item,
    nombre: fila.nombre ?? '',
    cantidad: fila.cantidad ?? 1,
    total: fila.total ?? null,
  }));
}

// BACKEND: POST /api/carrito/agregar
export async function agregarAlCarrito(
  tipo: ItemTipo,
  id: number,
  cantidad = 1
): Promise<unknown> {
  return pedir('/carrito/agregar', {
    method: 'POST',
    body: {
      tipo,
      id_item: id,
      cantidad,
    },
  });
}

// BACKEND: PUT /api/carrito/actualizar
export async function actualizarCantidadCarrito(
  tipo: ItemTipo,
  id: number,
  cantidad: number
): Promise<unknown> {
  return pedir('/carrito/actualizar', {
    method: 'PUT',
    body: {
      tipo,
      id_item: id,
      cantidad,
    },
  });
}

// BACKEND: DELETE /api/carrito/eliminar/{tipo}/{id}
export async function quitarDelCarrito(tipo: ItemTipo, id: number): Promise<unknown> {
  return pedir(`/carrito/eliminar/${tipo}/${id}`, {
    method: 'DELETE',
  });
}
