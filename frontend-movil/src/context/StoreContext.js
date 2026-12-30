import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { getAuthToken, setAuthToken, setOnUnauthorized } from '../services/apiClient';
import {
  actualizarSesionGuardada,
  cargarSesionGuardada,
  cerrarSesion,
  iniciarSesion,
  limpiarSesionLocal,
} from '../services/authService';
import {
  agregarAlCarrito,
  actualizarCantidadCarrito,
  quitarDelCarrito,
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

const StoreContext = createContext(null);

export function StoreProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [authReady, setAuthReady] = useState(false);

  const [cartItems, setCartItems] = useState([]);
  const [favoriteKeys, setFavoriteKeys] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [readNotifIds, setReadNotifIds] = useState(new Set());
  const [toast, setToast] = useState(null);
  const timerRef = useRef(null);
  const openNotificationsRef = useRef(null);

  const setOpenNotificationsHandler = useCallback((fn) => {
    openNotificationsRef.current = typeof fn === 'function' ? fn : null;
  }, []);

  const openNotifications = useCallback(() => {
    openNotificationsRef.current?.();
  }, []);

  const showToast = useCallback((message, type = 'success') => {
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
  const syncUserData = useCallback(async (rut) => {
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
    async (rut, clave, remember = true) => {
      const res = await iniciarSesion(rut, clave, remember);
      setToken(res.token);
      setUser(res.user);
      await syncUserData(res.user.rut);
      showToast(`Bienvenido, ${res.user.name}`);
      return res.user;
    },
    [showToast, syncUserData]
  );

  // PUT /perfil/vendedor también renueva el JWT. No restaurar una sesión cerrada.
  const actualizarSesionPerfil = useCallback(async (perfil, nuevoToken = token) => {
    if (!token || getAuthToken() !== token || user?.rut !== perfil.rut) return;
    const actualizado = {
      ...user,
      name: perfil.nombre,
      fechanacimiento: perfil.fechanacimiento,
      tipousuario: perfil.tipousuario,
      role: perfil.tipousuario === 'ambos' ? 'vendedor' : perfil.tipousuario,
    };
    setAuthToken(nuevoToken);
    setToken(nuevoToken);
    setUser(actualizado);
    await actualizarSesionGuardada(token, nuevoToken, actualizado);
  }, [token, user]);

  // BACKEND: llama a POST /api/usuarios/logout y limpia el estado local
  const logout = useCallback(async () => {
    const tokenActual = token;
    await cerrarSesion(tokenActual);
    limpiarEstadoUsuario();
    showToast('Sesión cerrada', 'info');
  }, [limpiarEstadoUsuario, showToast, token]);

  // BACKEND: agrega al carrito con POST /api/carrito/agregar y vuelve a leer GET /api/carrito
  const addToCart = useCallback(
    async (item, cantidad = 1) => {
      if (!user || !token) {
        showToast('Inicia sesión para agregar productos al carrito', 'info');
        return { requiresAuth: true };
      }

      try {
        await agregarAlCarrito(item.tipo, item.id, cantidad);
        const actualizado = await obtenerCarrito();
        setCartItems(actualizado);
        showToast(`${item.nombre} se agregó al carro`);
        return { ok: true };
      } catch (e) {
        showToast(e.message ?? 'No se pudo agregar al carro.', 'error');
        return { ok: false, error: e.message };
      }
    },
    [showToast, token, user]
  );

  // BACKEND: PUT /api/carrito/actualizar. Se actualiza la UI de inmediato y se revierte si falla.
  const updateCartQuantity = useCallback(async (item, cantidad) => {
    if (!user || !token || !Number.isInteger(cantidad) || cantidad < 1) return;
    const anterior = cartItems;
    setCartItems((actual) => actual.map((i) => i.clave === item.clave ? { ...i, cantidad } : i));
    try {
      await actualizarCantidadCarrito(item.tipo, item.id, cantidad);
    } catch (e) {
      setCartItems(anterior);
      throw e;
    }
  }, [cartItems, token, user]);

  // BACKEND: DELETE /api/carrito/eliminar/{tipo}/{id}.
  const removeFromCart = useCallback(async (item) => {
    if (!user || !token) return;
    const anterior = cartItems;
    setCartItems((actual) => actual.filter((i) => i.clave !== item.clave));
    try {
      await quitarDelCarrito(item.tipo, item.id);
    } catch (e) {
      setCartItems(anterior);
      throw e;
    }
  }, [cartItems, token, user]);

  // BACKEND: alterna favorito en POST /api/wishlist/agregar o DELETE /api/wishlist/eliminar/{tipo}/{id}
  const toggleFavorite = useCallback(
    async (item) => {
      if (!user || !token) {
        showToast('Inicia sesión para guardar favoritos', 'info');
        return { requiresAuth: true };
      }

      const yaEsFav = favoriteKeys.includes(item.clave);
      try {
        if (yaEsFav) {
          await eliminarDeWishlist(item.tipo, item.id);
          setFavoriteKeys((prev) => prev.filter((k) => k !== item.clave));
          showToast(`${item.nombre} se quitó de favoritos`, 'delete');
        } else {
          await agregarAWishlist(item.tipo, item.id);
          setFavoriteKeys((prev) =>
            prev.includes(item.clave) ? prev : [...prev, item.clave]
          );
          showToast(`${item.nombre} se guardó en favoritos`, 'success');
        }
        return { ok: true };
      } catch (e) {
        showToast(e.message ?? 'No se pudo actualizar favoritos.', 'error');
        return { ok: false, error: e.message };
      }
    },
    [favoriteKeys, showToast, token, user]
  );

  const markNotificationRead = useCallback(
    async (id) => {
      if (!user || !id || readNotifIds.has(id)) return;
      const next = new Set(readNotifIds);
      next.add(id);
      setReadNotifIds(next);
      await guardarLeidas(user.rut, next);
    },
    [readNotifIds, user]
  );

  const markAllNotificationsRead = useCallback(async () => {
    if (!user) return;
    const ids = new Set(readNotifIds);
    notifications.forEach((n) => ids.add(n.id));
    setReadNotifIds(ids);
    await guardarLeidas(user.rut, ids);
  }, [notifications, readNotifIds, user]);

  const refreshNotifications = useCallback(async () => {
    if (!user?.rut || !token) return;
    const [lista, leidas] = await Promise.all([
      listarNotificaciones(),
      obtenerLeidas(user.rut),
    ]);
    setNotifications(lista);
    setReadNotifIds(leidas);
  }, [token, user]);

  const isFavorite = useCallback(
    (clave) => favoriteKeys.includes(clave),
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

  const value = useMemo(
    () => ({
      user,
      token,
      authReady,
      cartItems,
      cartCount,
      favoriteKeys,
      notifications,
      readNotifIds,
      unreadNotificationsCount,
      toast,
      login,
      actualizarSesionPerfil,
      logout,
      addToCart,
      updateCartQuantity,
      removeFromCart,
      toggleFavorite,
      isFavorite,
      markNotificationRead,
      markAllNotificationsRead,
      refreshNotifications,
      refreshUserData,
      openNotifications,
      setOpenNotificationsHandler,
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
      readNotifIds,
      unreadNotificationsCount,
      toast,
      login,
      actualizarSesionPerfil,
      logout,
      addToCart,
      updateCartQuantity,
      removeFromCart,
      toggleFavorite,
      isFavorite,
      markNotificationRead,
      markAllNotificationsRead,
      refreshNotifications,
      refreshUserData,
      openNotifications,
      setOpenNotificationsHandler,
      showToast,
      hideToast,
    ]
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore debe usarse dentro de StoreProvider');
  return ctx;
}
