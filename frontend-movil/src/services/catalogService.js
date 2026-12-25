import { pedir, urlImagen } from './apiClient';

// Normaliza la respuesta de /api/catalogo al formato que usan Home y Catálogo
const adaptar = (i) => {
  const clave = `${i.tipo}-${i.id}`;
  const descuentoPct = i.descuento ? Math.round(i.descuento * 100) : 0;
  return {
    clave,
    tipo: i.tipo,
    id: i.id,
    nombre: i.nombre ?? '',
    sku: i.sku ?? '',
    codigo: i.codigo ?? '',
    descripcion: i.descripcion ?? '',
    precio: i.precio ?? null,
    precioAnterior: i.precio_anterior ?? null,
    descuentoPct,
    imagenUrl: urlImagen(i.imagen),
    categorias: (i.categorias ?? []).map((c) => ({ id: c.id, nombre: c.nombre })),
    categoria: i.categorias?.[0]?.nombre ?? '',
    ubicacion: i.ubicacion ?? '',
    vendedor: i.vendedor?.nombre ?? '',
    restriccionEdad: Boolean(i.restriccionedad),
    etiqueta: descuentoPct > 0 ? 'Oferta' : i.tipo === 'servicio' ? 'Servicio' : '',
  };
};

// BACKEND: GET /api/catalogo (CatalogoController.GetCatalogo - público)
export async function listarCatalogo() {
  const datos = await pedir('/catalogo');
  return (datos ?? []).map(adaptar);
}

// BACKEND: GET /api/categorias (CategoriasController - público)
// Devuelve [{ id, nombre, padreId, cantidadProductos, cantidadServicios }]
export async function listarCategorias() {
  const lista = await pedir('/categorias');
  return (lista ?? []).map((c) => ({
    id: c.id,
    nombre: c.nombre,
    padreId: c.id_categoria_padre ?? null,
    cantidadProductos: c.cantidad_productos ?? 0,
    cantidadServicios: c.cantidad_servicios ?? 0,
  }));
}
