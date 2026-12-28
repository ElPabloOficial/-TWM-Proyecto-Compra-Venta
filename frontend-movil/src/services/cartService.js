import { pedir } from './apiClient';
import { listarCatalogo } from './catalogService';

// Normaliza el carrito y completa sus datos con el catálogo público, igual que la web.
export async function obtenerCarrito() {
  const [datos, catalogo] = await Promise.all([
    pedir('/carrito'),
    listarCatalogo().catch(() => []),
  ]);
  const porClave = new Map(catalogo.map((item) => [item.clave, item]));
  return [ ...(datos?.productos ?? []), ...(datos?.servicios ?? []) ].map((fila) => {
    const tipo = fila.tipo;
    const id = fila.id_item;
    const info = porClave.get(`${tipo}-${id}`);
    return {
      clave: `${tipo}-${id}`, tipo, id,
      nombre: info?.nombre ?? fila.nombre ?? '',
      descripcion: info?.descripcion ?? '',
      precio: info?.precio ?? null,
      precioAnterior: info?.precioAnterior ?? null,
      descuentoPct: info?.descuentoPct ?? 0,
      imagenUrl: info?.imagenUrl ?? null,
      vendedor: info?.vendedor ?? '',
      cantidad: Number(fila.cantidad ?? 1),
      restriccionEdad: info?.restriccionEdad ?? false,
    };
  });
}

export async function agregarAlCarrito(tipo, id, cantidad = 1) {
  return pedir('/carrito/agregar', { method: 'POST', body: { tipo, id_item: id, cantidad } });
}

export async function actualizarCantidadCarrito(tipo, id, cantidad) {
  return pedir('/carrito/actualizar', { method: 'PUT', body: { tipo, id_item: id, cantidad } });
}

export async function quitarDelCarrito(tipo, id) {
  return pedir(`/carrito/eliminar/${tipo}/${id}`, { method: 'DELETE' });
}

export const calcularSubtotal = (items) => items.reduce(
  (suma, item) => suma + (item.precio == null ? 0 : Number(item.precio) * item.cantidad), 0
);
