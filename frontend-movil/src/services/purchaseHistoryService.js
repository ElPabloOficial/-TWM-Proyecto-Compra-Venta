import { pedir } from './apiClient';

// BACKEND: GET /api/ventas/mias (compras del cliente autenticado).
// Se normalizan nombres alternativos para tolerar las variantes del DTO de venta.
const adaptarItem = (item, tipoForzado) => ({
  id: item.id_item ?? item.id ?? item.id_producto ?? item.id_servicio ?? null,
  tipo: item.tipo ?? tipoForzado ?? 'producto',
  nombre: item.nombre ?? item.item?.nombre ?? item.producto?.nombre ?? item.servicio?.nombre ?? 'Artículo',
  cantidad: Number(item.cantidad ?? 1),
  precio: Number(item.precio ?? item.precio_unitario ?? item.subtotal ?? 0),
});

const adaptarPedido = (venta) => {
  const productos = Array.isArray(venta.productos) ? venta.productos.map((i) => adaptarItem(i, 'producto')) : [];
  const servicios = Array.isArray(venta.servicios) ? venta.servicios.map((i) => adaptarItem(i, 'servicio')) : [];
  const items = Array.isArray(venta.items)
    ? venta.items.map((i) => adaptarItem(i))
    : [...productos, ...servicios];

  return {
    id: venta.id ?? venta.id_venta ?? venta.id_pedido,
    fecha: venta.fecha ?? venta.fecha_venta ?? venta.fecha_compra ?? null,
    estado: venta.estado ?? venta.estado_venta ?? 'Sin estado',
    total: Number(venta.total ?? venta.total_venta ?? venta.monto_total ?? 0),
    productos: items.filter((i) => i.tipo !== 'servicio'),
    servicios: items.filter((i) => i.tipo === 'servicio'),
    boletaUrl: venta.boletaUrl ?? venta.boleta_url ?? venta.boleta ?? null,
  };
};

export async function listarHistorialCompras() {
  const datos = await pedir('/ventas/mis-compras');
  const lista = Array.isArray(datos) ? datos : (datos?.ventas ?? datos?.pedidos ?? datos?.compras ?? []);
  return lista.map(adaptarPedido).sort((a, b) => String(b.fecha ?? '').localeCompare(String(a.fecha ?? '')));
}
