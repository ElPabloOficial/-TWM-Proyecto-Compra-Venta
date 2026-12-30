import { Platform } from 'react-native';
import { pedir, urlImagen } from './apiClient';
import { listarHistorialCompras } from './purchaseHistoryService';

export async function productosDevolvibles() {
  const orders = await listarHistorialCompras();
  return orders.filter((o) => !/^anulad/i.test(o.estado)).flatMap((order) =>
    order.productos.map((p) => ({
      id: order.id + '-' + p.id,
      nombre: '#' + order.id + ' · ' + p.nombre,
      venta: order.id,
      fecha: order.fecha,
      producto: p,
      disponibles: p.cantidad - p.cantidadDevuelta,
    })).filter((p) => p.disponibles > 0)
  );
}

export async function solicitarDevolucion(line, cantidad, tipo, razon, detalle, imagen) {
  if (!line || !Number.isInteger(cantidad) || cantidad < 1 || cantidad > line.disponibles) {
    throw new Error('Revisa el producto y la cantidad disponible.');
  }
  if (!razon || !['Reembolso', 'Cambio'].includes(tipo)) {
    throw new Error('Selecciona el motivo y el tipo de devolución.');
  }
  const motivo = [razon, detalle.trim()].filter(Boolean).join(' · ');
  if (motivo.length > 200) throw new Error('El motivo y el detalle admiten hasta 200 caracteres.');

  const body = new FormData();
  body.append('id_venta', String(line.venta));
  body.append('id_producto', String(line.producto.id));
  body.append('cantidad', String(cantidad));
  body.append('motivo', motivo);
  body.append('tipodevolucion', tipo);
  if (imagen) {
    if (Platform.OS === 'web') {
      const file = imagen.file ?? await (await fetch(imagen.uri)).blob();
      body.append('imagen', file, imagen.fileName);
    } else {
      body.append('imagen', { uri: imagen.uri, type: imagen.mimeType, name: imagen.fileName });
    }
  }
  return pedir('/devoluciones', { method: 'POST', body, timeoutMs: 30000 });
}

export const PENDIENTE = 'En revisión';
export const APROBADA = 'Aprobada';
export const RECHAZADA = 'Rechazada';

function adaptarSolicitud(row) {
  return {
    ...row,
    estado: [APROBADA, RECHAZADA].includes(row.estado) ? row.estado : PENDIENTE,
    cambio: /^cambio/i.test(row.tipo),
    imagenEvidencia: urlImagen(row.imagenEvidencia),
  };
}

export async function listarSolicitudesVentas() {
  const data = await pedir('/devoluciones/vendedor');
  if (!Array.isArray(data?.items)) throw new Error('No se pudo leer la lista de solicitudes.');
  const items = data.items.map(adaptarSolicitud);
  return {
    tasa: Number(data.tasa_devolucion) || 0,
    items: items.sort((a, b) => Number(b.estado === PENDIENTE) - Number(a.estado === PENDIENTE)),
  };
}

export async function resolverSolicitud(item, estado) {
  if (item.estado !== PENDIENTE || ![APROBADA, RECHAZADA].includes(estado)) {
    throw new Error('Solo se puede aprobar o rechazar una solicitud pendiente.');
  }
  // El servidor valida la venta y calcula el importe con el IVA original.
  return pedir('/devoluciones/' + item.id + '/estado', { method: 'PUT', body: { estado } });
}

export async function listarMisDevoluciones() {
  const rows = await pedir('/devoluciones/mias');
  if (!Array.isArray(rows)) throw new Error('No se pudo leer el seguimiento de devoluciones.');
  return rows.map((row) => ({ ...adaptarSolicitud(row), imagenProducto: urlImagen(row.imagenProducto) }));
}
