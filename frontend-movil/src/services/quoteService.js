import { pedir } from './apiClient';

// Cotizaciones (API /api/cotizaciones). Todas requieren sesión JWT (CotizacionesController [Authorize]).
// Al solicitar, la API crea una cotización por cada vendedor involucrado y devuelve { ids }.

const adaptar = (c) => ({
  id: String(c.id),
  issueDate: c.fechaEmision,
  expirationDate: c.fechaExpiracion,
  status: c.estado,
  client: { name: c.cliente?.nombre ?? '—', rut: c.cliente?.rut ?? '—' },
  seller: c.vendedor
    ? { name: c.vendedor.nombre, rut: c.vendedor.rut }
    : { name: 'Por asignar', rut: '—' },
  items: (Array.isArray(c.items) ? c.items : []).map((i) => ({
    tipo: i.tipo,
    id: i.id,
    name: i.nombre,
    unitPrice: i.precio,
    quantity: i.cantidad,
    stock: i.stock ?? null,
  })),
});

// BACKEND: GET /api/cotizaciones/mias
export async function listarMisCotizaciones() {
  const datos = await pedir('/cotizaciones/mias');
  return (Array.isArray(datos) ? datos : []).map(adaptar);
}

// BACKEND: GET /api/cotizaciones/recibidas (Vendedor)
export async function listarCotizacionesRecibidas() {
  const datos = await pedir('/cotizaciones/recibidas');
  return (Array.isArray(datos) ? datos : []).map(adaptar);
}

// BACKEND: GET /api/cotizaciones/{id}
export async function obtenerCotizacion(id) {
  return adaptar(await pedir(`/cotizaciones/${id}`));
}

// BACKEND: POST /api/cotizaciones
// items: [{ id, tipo: 'producto' | 'servicio' | 'unidad', precio, cantidad }]
export async function crearCotizaciones(items) {
  const datos = await pedir('/cotizaciones', {
    method: 'POST',
    body: {
      items: items.map((i) => ({
        tipo: i.tipo === 'servicio' ? 'servicio' : 'producto',
        id_item: Number(i.id),
        precio: Math.max(0, Math.round(Number(i.precio) || 0)),
        cantidad: Math.max(1, Math.round(Number(i.cantidad) || 1)),
      })),
    },
  });
  return { ids: Array.isArray(datos?.ids) ? datos.ids : [] };
}

// BACKEND: PUT /api/cotizaciones/{id}/responder
export async function responderCotizacion(cotizacion, precios) {
  await pedir(`/cotizaciones/${cotizacion.id}/responder`, {
    method: 'PUT',
    body: {
      precios: cotizacion.items.map((item, i) => ({
        tipo: item.tipo,
        id_item: item.id,
        precio: precios[i],
      })),
    },
  });
}

// BACKEND: PUT /api/cotizaciones/{id}/aceptar
export async function aceptarCotizacion(id) {
  await pedir(`/cotizaciones/${id}/aceptar`, { method: 'PUT' });
}
