import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type {
  ActionResult,
  CartItem,
  CatalogItem,
  NotificationItem,
  ToastState,
  ToastType,
  User,
} from '../types';
import { setOnUnauthorized } from '../services/apiClient';
import {
  cargarSesionGuardada,
  cerrarSesion,
  iniciarSesion,
  limpiarSesionLocal,
} from '../services/authService';
import {
  agregarAlCarrito,
  obtenerCarrito,
} from '../services/cartService';
import {
  agregarAWishlist,
  eliminarDeWishlist,
  obtenerMiWishlist,
} from '../services/wishlistService';
import {
  guardarLeidas,
  listarNotificaciones,
  obtenerLeidas,
} from '../services/notificationService';

interface StoreContextValue {
  user: User | null;
  token: string | null;
  authReady: boolean;
  cartItems: CartItem[];
  cartCount: number;
  favoriteKeys: string[];
  notifications: NotificationItem[];
  unreadNotificationsCount: number;
  toast: ToastState | null;
  login: (rut: string, clave: string) => Promise<User>;
  logout: () => Promise<void>;
  addToCart: (item: CatalogItem) => Promise<ActionResult>;
  toggleFavorite: (item: CatalogItem) => Promise<ActionResult>;
  isFavorite: (clave: string) => boolean;
  markAllNotificationsRead: () => Promise<void>;
  refreshUserData: () => Promise<void>;
  showToast: (message: string, type?: ToastType) => void;
  hideToast: () => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);

  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [favoriteKeys, setFavoriteKeys] = useState<string[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [readNotifIds, setReadNotifIds] = useState<Set<string>>(() => new Set());
  const [toast, setToast] = useState<ToastState | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((message: string, type: ToastType = 'success') => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setToast({ message, type, id: Date.now() });
    timerRef.current = setTimeout(() => setToast(null), 2800);
  }, []);

  const hideToast = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setToast(null);
  }, []);

  const limpiarEstadoUsuario = useCallback(() => {
    setUser(null);
    setToken(null);
    setCartItems([]);
    setFavoriteKeys([]);
    setNotifications([]);
    setReadNotifIds(new Set());
  }, []);

  // BACKEND: sincroniza carrito (GET /api/carrito), favoritos (GET /api/wishlist)
  // y notificaciones (GET /api/notificaciones) usando el JWT guardado en apiClient
  const syncUserData = useCallback(async (rut: string) => {
    const [carritoRes, wishlistRes, notifsRes, leidasSet] = await Promise.allSettled([
      obtenerCarrito(),
      obtenerMiWishlist(),
      listarNotificaciones(),
      obtenerLeidas(rut),
    ]);

    if (carritoRes.status === 'fulfilled') {
      setCartItems(carritoRes.value);
    }
    if (wishlistRes.status === 'fulfilled') {
      const { productos, servicios } = wishlistRes.value;
      const keys = [
        ...productos.map((p) => `producto-${p.id}`),
        ...servicios.map((s) => `servicio-${s.id}`),
      ];
      setFavoriteKeys([...new Set(keys)]);
    }
    if (notifsRes.status === 'fulfilled') {
      setNotifications(notifsRes.value);
    }
    if (leidasSet.status === 'fulfilled') {
      setReadNotifIds(leidasSet.value);
    }
  }, []);

  // Restaurar sesión guardada y manejar expiración 401
  useEffect(() => {
    let mounted = true;

    setOnUnauthorized(() => {
      limpiarSesionLocal().catch(() => null);
      if (mounted) {
        limpiarEstadoUsuario();
        showToast('Tu sesión expiró. Inicia sesión nuevamente.', 'error');
      }
    });

    (async () => {
      const sesion = await cargarSesionGuardada();
      if (!mounted) return;
      if (sesion.token && sesion.user) {
        setToken(sesion.token);
        setUser(sesion.user);
        await syncUserData(sesion.user.rut);
      }
      if (mounted) setAuthReady(true);
    })();

    return () => {
      mounted = false;
      setOnUnauthorized(null);
    };
  }, [limpiarEstadoUsuario, showToast, syncUserData]);

  // BACKEND: llama a POST /api/usuarios/login y luego sincroniza datos del usuario
  const login = useCallback(
    async (rut: string, clave: string): Promise<User> => {
      const res = await iniciarSesion(rut, clave);
      setToken(res.token);
      setUser(res.user);
      await syncUserData(res.user.rut);
      showToast(`Bienvenido, ${res.user.name}`);
      return res.user;
    },
    [showToast, syncUserData]
  );

  // BACKEND: llama a POST /api/usuarios/logout y limpia el estado local
  const logout = useCallback(async () => {
    const tokenActual = token;
    await cerrarSesion(tokenActual);
    limpiarEstadoUsuario();
    showToast('Sesión cerrada', 'info');
  }, [limpiarEstadoUsuario, showToast, token]);

  // BACKEND: agrega al carrito con POST /api/carrito/agregar y vuelve a leer GET /api/carrito
  const addToCart = useCallback(
    async (item: CatalogItem): Promise<ActionResult> => {
      if (!user || !token) {
        showToast('Inicia sesión para agregar productos al carrito', 'info');
        return { requiresAuth: true };
      }

      try {
        await agregarAlCarrito(item.tipo, item.id, 1);
        const actualizado = await obtenerCarrito();
        setCartItems(actualizado);
        showToast(`${item.nombre} se agregó al carro`);
        return { ok: true };
      } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : 'No se pudo agregar al carro.';
        showToast(msg, 'error');
        return { ok: false, error: msg };
      }
    },
    [showToast, token, user]
  );

  // BACKEND: alterna favorito en POST /api/wishlist/agregar o DELETE /api/wishlist/eliminar/{tipo}/{id}
  const toggleFavorite = useCallback(
    async (item: CatalogItem): Promise<ActionResult> => {
      if (!user || !token) {
        showToast('Inicia sesión para guardar favoritos', 'info');
        return { requiresAuth: true };
      }

      const yaEsFav = favoriteKeys.includes(item.clave);
      try {
        if (yaEsFav) {
          await eliminarDeWishlist(item.tipo, item.id);
          setFavoriteKeys((prev) => prev.filter((k) => k !== item.clave));
          showToast(`${item.nombre} se quitó de favoritos`, 'info');
        } else {
          await agregarAWishlist(item.tipo, item.id);
          setFavoriteKeys((prev) =>
            prev.includes(item.clave) ? prev : [...prev, item.clave]
          );
          showToast(`${item.nombre} se guardó en favoritos`);
        }
        return { ok: true };
      } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : 'No se pudo actualizar favoritos.';
        showToast(msg, 'error');
        return { ok: false, error: msg };
      }
    },
    [favoriteKeys, showToast, token, user]
  );

  const markAllNotificationsRead = useCallback(async () => {
    if (!user) return;
    const ids = new Set(notifications.map((n) => n.id));
    setReadNotifIds(ids);
    await guardarLeidas(user.rut, ids);
  }, [notifications, user]);

  const isFavorite = useCallback(
    (clave: string) => favoriteKeys.includes(clave),
    [favoriteKeys]
  );

  const cartCount = useMemo(
    () => cartItems.reduce((sum, item) => sum + (item.cantidad ?? 1), 0),
    [cartItems]
  );

  const unreadNotificationsCount = useMemo(
    () => notifications.filter((n) => !readNotifIds.has(n.id)).length,
    [notifications, readNotifIds]
  );

  const refreshUserData = useCallback(async () => {
    if (user?.rut && token) {
      await syncUserData(user.rut);
    }
  }, [syncUserData, token, user]);

  const value = useMemo<StoreContextValue>(
    () => ({
      user,
      token,
      authReady,
      cartItems,
      cartCount,
      favoriteKeys,
      notifications,
      unreadNotificationsCount,
      toast,
      login,
      logout,
      addToCart,
      toggleFavorite,
      isFavorite,
      markAllNotificationsRead,
      refreshUserData,
      showToast,
      hideToast,
    }),
    [
      user,
      token,
      authReady,
      cartItems,
      cartCount,
      favoriteKeys,
      notifications,
      unreadNotificationsCount,
      toast,
      login,
      logout,
      addToCart,
      toggleFavorite,
      isFavorite,
      markAllNotificationsRead,
      refreshUserData,
      showToast,
      hideToast,
    ]
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore debe usarse dentro de StoreProvider');
  return ctx;
}
