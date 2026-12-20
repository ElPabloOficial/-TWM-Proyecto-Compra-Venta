import type { CatalogItem, CategoriaRef, ItemTipo } from '../types';
import { pedir, urlImagen } from './apiClient';

interface ApiCatalogoItem {
  tipo: ItemTipo;
  id: number;
  nombre?: string | null;
  sku?: string | null;
  codigo?: string | null;
  descripcion?: string | null;
  precio?: number | null;
  precio_anterior?: number | null;
  descuento?: number | null;
  imagen?: string | null;
  categorias?: CategoriaRef[] | null;
  ubicacion?: string | null;
  vendedor?: { rut?: string; nombre?: string } | null;
  restriccionedad?: boolean | null;
}

// Normaliza la respuesta de /api/catalogo al formato que usan Home y ProductCard
const adaptar = (i: ApiCatalogoItem): CatalogItem => {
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
export async function listarCatalogo(): Promise<CatalogItem[]> {
  const datos = await pedir<ApiCatalogoItem[]>('/catalogo');
  return (datos ?? []).map(adaptar);
}
