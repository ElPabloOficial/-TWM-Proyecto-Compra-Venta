import { pedir } from "./apiClient";

export const ventaService = {
  // Obtener el historial de compras del usuario autenticado
  getMisCompras: async () => pedir("/ventas/mis-compras"),

  // Detalle de una venta (para la boleta): artículos, neto, IVA, total y medio de pago.
  // Solo lo puede pedir el cliente o el vendedor de esa venta.
  getDetalle: async (idVenta) => pedir(`/ventas/${idVenta}`),
};
