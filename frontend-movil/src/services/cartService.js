import { pedir } from './apiClient';

// Todos estos endpoints requieren sesión JWT (CarritoController [Authorize]).

// BACKEND: GET /api/carrito
export async function obtenerCarrito() {
  const datos = await pedir('/carrito');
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
export async function agregarAlCarrito(tipo, id, cantidad = 1) {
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
export async function actualizarCantidadCarrito(tipo, id, cantidad) {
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
export async function quitarDelCarrito(tipo, id) {
  return pedir(`/carrito/eliminar/${tipo}/${id}`, {
    method: 'DELETE',
  });
}
