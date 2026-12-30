import { pedir } from './apiClient';

export const ETAPAS_DESPACHO = [
  'En Preparación',
  'Despachado',
  'En reparto',
  'Entregado',
];

export const ETIQUETA_ESTADO = {
  'En Preparación': 'En preparación',
  Despachado: 'Despachado',
  'En reparto': 'En reparto',
  Entregado: 'Entregado',
};

const adaptarDespacho = (d) => ({
  idVenta: d.id_venta,
  idDespacho: d.id_despacho,
  estado: d.estado ?? 'En Preparación',
  cliente: d.cliente ?? '',
  direccion: {
    calle: d.direccion_entrega?.calle ?? '',
    numero: d.direccion_entrega?.numero ?? '',
    comuna: d.direccion_entrega?.comuna ?? '',
  },
  transportista: d.empresa_despacho ?? null,
  seguimiento: d.numero_seguimiento ?? null,
  paquete: d.paquete
    ? {
        ancho: d.paquete.ancho_cm,
        alto: d.paquete.alto_cm,
        fondo: d.paquete.fondo_cm,
      }
    : null,
  costoEnvio: d.costo_envio != null ? Number(d.costo_envio) : null,
  fechaEstimada: d.fecha_estimada ?? null,
  productos: (d.productos ?? []).map((p) => ({
    nombre: p.nombre ?? 'Producto',
    cantidad: Number(p.cantidad ?? 1),
  })),
  eventos: (d.eventos ?? []).map((e) => ({
    estado: e.estado ?? '',
    fecha: e.fecha ?? null,
    detalle: e.detalle ?? '',
  })),
});

export async function obtenerDespacho(idVenta) {
  if (idVenta == null || idVenta === '') {
    throw new Error('No se recibió el identificador de la compra.');
  }

  // GET /api/despachos/venta/{idVenta}: consulta de solo lectura para el comprador.
  const datos = await pedir(`/despachos/venta/${encodeURIComponent(idVenta)}`);
  if (!datos || typeof datos !== 'object') {
    throw new Error('No encontramos información de despacho para esta compra.');
  }

  return adaptarDespacho(datos);
}
