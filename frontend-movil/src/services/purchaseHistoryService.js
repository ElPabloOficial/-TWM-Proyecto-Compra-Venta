import { pedir, urlImagen } from './apiClient';

// Mantiene la estructura que consume la pantalla móvil y adapta el DTO
// utilizado por el historial web (ventas/mis-compras).
const adaptarProducto = (producto) => ({
  id: producto.id,
  tipo: 'producto',
  nombre: producto.nombre,
  cantidad: Number(producto.cantidad ?? 0),
  // El backend entrega el total de la línea, no el precio unitario.
  precio: producto.total != null ? Number(producto.total) : null,
  imagen: urlImagen(producto.imagen),
  cantidadDevuelta: Number(producto.cantidad_devuelta ?? 0),
  devolucionRechazada: Boolean(producto.devolucion_rechazada),
  eliminado: Boolean(producto.eliminado),
});

const adaptarServicio = (servicio) => ({
  id: servicio.id,
  tipo: 'servicio',
  nombre: servicio.nombre,
  cantidad: Number(servicio.cantidad ?? 0),
  // El backend entrega el total de la línea, no el precio unitario.
  precio: servicio.total != null ? Number(servicio.total) : null,
  imagen: urlImagen(servicio.imagen),
  eliminado: Boolean(servicio.eliminado),
});

const adaptarVenta = (venta) => ({
  id: venta.id_venta,
  fecha: venta.fecha ?? null,
  estado: venta.estado ?? 'Sin estado',
  total: venta.total != null ? Number(venta.total) : null,
  productos: (venta.productos ?? []).map(adaptarProducto),
  servicios: (venta.servicios ?? []).map(adaptarServicio),
});

export async function listarHistorialCompras() {
  // GET /api/ventas/mis-compras: historial del usuario autenticado.
  const ventas = await pedir('/ventas/mis-compras');
  if (!Array.isArray(ventas)) {
    throw new Error('La API devolvió un formato inesperado para el historial de compras.');
  }

  return ventas
    .map(adaptarVenta)
    .sort((a, b) => String(b.fecha ?? '').localeCompare(String(a.fecha ?? '')));
}
