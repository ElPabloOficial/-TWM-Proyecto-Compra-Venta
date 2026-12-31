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

// Transportistas registrados en la tabla EmpresaDespacho (GET /despachos/empresas)
export async function listarTransportistas() {
  const datos = await pedir('/despachos/empresas');
  return (datos ?? [])
    .map((e) => (typeof e === 'string' ? e : e?.nombre))
    .filter(Boolean);
}

// GET /api/despachos/mis-despachos: lista los despachos de las ventas del vendedor.
export async function listarDespachosVendedor() {
  const datos = await pedir('/despachos/mis-despachos');
  return (datos ?? []).map(adaptarDespacho);
}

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

// PUT /api/despachos/venta/{idVenta}/avanzar: pasa el despacho a la etapa siguiente.
// Para pasar a "Despachado" pide seguimiento y medidas del paquete (y transportista si no viene en la compra).
export async function avanzarDespacho(
  idVenta,
  { transportista, seguimiento, ancho, alto, fondo } = {}
) {
  const body = {};
  if (transportista) body.transportista = transportista;
  if (String(seguimiento ?? '').trim()) body.seguimiento = String(seguimiento).trim();
  if (Number(ancho) > 0) body.ancho = Number(ancho);
  if (Number(alto) > 0) body.alto = Number(alto);
  if (Number(fondo) > 0) body.fondo = Number(fondo);

  const datos = await pedir(
    `/despachos/venta/${encodeURIComponent(idVenta)}/avanzar`,
    { method: 'PUT', body }
  );
  return adaptarDespacho(datos);
}
