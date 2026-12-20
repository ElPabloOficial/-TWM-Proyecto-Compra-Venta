export type ItemTipo = 'producto' | 'servicio';

export type TabKey = 'inicio' | 'categorias' | 'favoritos' | 'carrito' | 'mas';

export interface NavigateTabOptions {
  openAuth?: boolean;
}

export interface CategoriaRef {
  id: number;
  nombre: string;
}

export interface CatalogItem {
  clave: string;
  tipo: ItemTipo;
  id: number;
  nombre: string;
  sku: string;
  codigo: string;
  descripcion: string;
  precio: number | null;
  precioAnterior: number | null;
  descuentoPct: number;
  imagenUrl: string | null;
  categorias: CategoriaRef[];
  categoria: string;
  ubicacion: string;
  vendedor: string;
  restriccionEdad: boolean;
  etiqueta: string;
}

export interface User {
  id: string;
  name: string;
  rut: string;
  role: string;
  tipousuario: string;
  fechanacimiento?: string | null;
}

export interface CartItem {
  clave: string;
  tipo: ItemTipo;
  id: number;
  nombre: string;
  cantidad: number;
  total: number | null;
}

export interface WishlistItem {
  id: number;
  nombre: string;
  tipo: ItemTipo;
  idLista?: number;
}

export interface WishlistResponse {
  productos: WishlistItem[];
  servicios: WishlistItem[];
}

export interface NotificationItem {
  id: string;
  tipo: 'mensaje' | 'oferta' | 'sistema' | string;
  titulo: string;
  descripcion: string;
  fecha?: string;
  soloFecha?: boolean;
  ruta?: string;
}

export type ToastType = 'success' | 'info' | 'error';

export interface ToastState {
  id: number;
  message: string;
  type: ToastType;
}

export interface ActionResult {
  ok?: boolean;
  requiresAuth?: boolean;
  error?: string;
}
