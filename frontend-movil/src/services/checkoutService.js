// Confirmación de compra: opciones de despacho y creación de la venta (igual que en la web).
import { pedir } from './apiClient';

export const IVA = 0.19;

export const calcularTotales = (items) => {
  const neto = items.reduce((suma, i) => suma + (Number(i.precio) || 0) * i.cantidad, 0);
  const iva = Math.round(neto * IVA);
  return { neto, iva, total: neto + iva };
};

// GET /api/despachos/opciones: sin parámetro usa el carrito; con cotización, sus productos.
export async function obtenerOpcionesEnvio(idCotizacion) {
  const datos = await pedir(
    idCotizacion ? `/despachos/opciones?cotizacion=${idCotizacion}` : '/despachos/opciones'
  );
  return {
    cantidadEnvios: Number(datos?.cantidad_envios ?? 1),
    opciones: (datos?.opciones ?? []).map((o) => ({
      id: o.id,
      nombre: o.nombre,
      costo: Number(o.costo) || 0,
      dias: o.dias_entrega,
      detalleVendedores: Array.isArray(o.detalle_vendedores) ? o.detalle_vendedores : [],
    })),
  };
}

// POST /api/ventas
export const crearVenta = (datos) => pedir('/ventas', { method: 'POST', body: datos });
