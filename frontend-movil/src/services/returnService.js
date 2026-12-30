import { Platform } from 'react-native';
import { pedir } from './apiClient';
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
