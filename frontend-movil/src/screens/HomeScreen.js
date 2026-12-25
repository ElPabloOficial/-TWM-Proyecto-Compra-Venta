import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import HomeHeader from '../components/HomeHeader';
import OfferBanner from '../components/OfferBanner';
import QuickActions from '../components/QuickActions';
import ProductCard from '../components/ProductCard';
import ProductGridSkeleton from '../components/ProductGridSkeleton';
import { useStore } from '../context/StoreContext';
import { API_URL } from '../services/apiClient';
import { listarCatalogo } from '../services/catalogService';
import { COLORS } from '../theme/colors';

const CANTIDAD_DESTACADOS = 4;
const PADDING_H = 14;
const CARD_GAP = 10;

// Mismo criterio que HomeScreen.jsx en la web: primero ofertas con mayor descuento
const destacados = (items, tipo) =>
  items
    .filter((i) => i.tipo === tipo)
    .sort((a, b) => b.descuentoPct - a.descuentoPct)
    .slice(0, CANTIDAD_DESTACADOS);

export default function HomeScreen({ onNavigateTab, onOpenSection, onOpenCatalog }) {
  const { width } = useWindowDimensions();
  const {
    user,
    notifications,
    unreadNotificationsCount,
    addToCart,
    toggleFavorite,
    isFavorite,
    markAllNotificationsRead,
    refreshUserData,
    showToast,
  } = useStore();

  const [catalogo, setCatalogo] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [refrescando, setRefrescando] = useState(false);
  const [errorApi, setErrorApi] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [filtroActivo, setFiltroActivo] = useState(null); // null | 'oferta' | 'producto' | 'servicio' | 'busqueda'

  const cardWidth = Math.floor((width - PADDING_H * 2 - CARD_GAP) / 2);

  // BACKEND: carga GET /api/catalogo al abrir Home (y al hacer pull-to-refresh
  // también sincroniza carrito, favoritos y notificaciones si hay sesión)
  const cargarCatalogo = useCallback(
    async (esRefresh = false) => {
      if (esRefresh) {
        setRefrescando(true);
      } else {
        setCargando(true);
      }

      try {
        const items = await listarCatalogo();
        setCatalogo(items);
        setErrorApi('');
        if (esRefresh) {
          await refreshUserData();
        }
      } catch (e) {
        setErrorApi(
          e?.message || `No se pudo conectar con la API (${API_URL}).`
        );
      } finally {
        if (esRefresh) {
          setRefrescando(false);
        } else {
          setCargando(false);
        }
      }
    },
    [refreshUserData]
  );

  useEffect(() => {
    cargarCatalogo(false);
  }, [cargarCatalogo]);

  const ofertaDelDia = useMemo(
    () =>
      [...catalogo]
        .filter(
          (i) =>
            i.descuentoPct > 0 &&
            i.precio !== null &&
            i.precioAnterior !== null
        )
        .sort((a, b) => b.descuentoPct - a.descuentoPct)[0] ?? null,
    [catalogo]
  );

  const productosDestacados = useMemo(
    () => destacados(catalogo, 'producto'),
    [catalogo]
  );

  const serviciosDestacados = useMemo(
    () => destacados(catalogo, 'servicio'),
    [catalogo]
  );

  const itemsFiltrados = useMemo(() => {
    if (!filtroActivo) return [];
    let base = catalogo;
    if (filtroActivo === 'oferta') {
      base = catalogo.filter((i) => i.descuentoPct > 0);
    } else if (filtroActivo === 'producto') {
      base = catalogo.filter((i) => i.tipo === 'producto');
    } else if (filtroActivo === 'servicio') {
      base = catalogo.filter((i) => i.tipo === 'servicio');
    } else {
      const q = busqueda.trim().toLowerCase();
      if (q) {
        base = catalogo.filter(
          (i) =>
            i.nombre.toLowerCase().includes(q) ||
            i.categoria.toLowerCase().includes(q) ||
            i.sku.toLowerCase().includes(q) ||
            i.codigo.toLowerCase().includes(q)
        );
      }
    }
    return base.slice(0, 30);
  }, [catalogo, filtroActivo, busqueda]);

  const handleSearchChange = (text) => {
    setBusqueda(text);
    if (!text.trim() && filtroActivo === 'busqueda') {
      setFiltroActivo(null);
    }
  };

  const handleSearchSubmit = () => {
    const q = busqueda.trim();
    if (onOpenCatalog) {
      onOpenCatalog(q ? { q } : {});
      return;
    }
    setFiltroActivo(q ? 'busqueda' : null);
  };

  const handleQuickAction = (key) => {
    if (key === 'categorias') {
      onNavigateTab?.('categorias');
      return;
    }
    if (onOpenCatalog) {
      if (key === 'ofertas') onOpenCatalog({ oferta: true });
      else if (key === 'productos') onOpenCatalog({ estado: 'producto' });
      else if (key === 'servicios') onOpenCatalog({ estado: 'servicio' });
      return;
    }
    if (key === 'ofertas') setFiltroActivo('oferta');
    else if (key === 'productos') setFiltroActivo('producto');
    else if (key === 'servicios') setFiltroActivo('servicio');
  };

  // BACKEND: POST /api/carrito/agregar (redirige al login si no hay JWT)
  const handleAddToCart = async (item) => {
    const res = await addToCart(item);
    if (res?.requiresAuth) {
      onNavigateTab?.('mas', { openAuth: true });
    }
  };

  // BACKEND: POST /api/wishlist/agregar o DELETE /api/wishlist/eliminar/{tipo}/{id}
  const handleToggleFavorite = async (item) => {
    const res = await toggleFavorite(item);
    if (res?.requiresAuth) {
      onNavigateTab?.('mas', { openAuth: true });
    }
  };

  // BACKEND: lee notificaciones ya cargadas desde GET /api/notificaciones
  const handleNotificationsPress = async () => {
    if (!user) {
      showToast('Inicia sesión para ver tus notificaciones', 'info');
      onNavigateTab?.('mas', { openAuth: true });
      return;
    }
    if (notifications.length === 0) {
      showToast('No tienes notificaciones', 'info');
      return;
    }
    const primera = notifications[0];
    await markAllNotificationsRead();
    showToast(`${primera.titulo}: ${primera.descripcion}`, 'info');
  };

  const handlePressItem = (item) => {
    onOpenSection?.(item);
  };

  const etiquetaFiltro =
    filtroActivo === 'oferta'
      ? 'Ofertas'
      : filtroActivo === 'producto'
        ? 'Productos'
        : filtroActivo === 'servicio'
          ? 'Servicios'
          : `Resultados: "${busqueda.trim()}"`;

  const renderGrid = (items, textoVacio) => {
    if (cargando) {
      return <ProductGridSkeleton count={CANTIDAD_DESTACADOS} cardWidth={cardWidth} />;
    }

    if (errorApi) {
      return (
        <View style={styles.stateBox}>
          <Ionicons name="cloud-offline-outline" size={26} color={COLORS.accent} />
          <Text style={styles.errorTitle}>No se pudo conectar con la API</Text>
          <Text style={styles.stateText}>{errorApi}</Text>
          <TouchableOpacity
            activeOpacity={0.8}
            style={styles.retryButton}
            onPress={() => cargarCatalogo(false)}
          >
            <Text style={styles.retryText}>Reintentar</Text>
          </TouchableOpacity>
        </View>
      );
    }

    if (items.length === 0) {
      return (
        <View style={styles.stateBox}>
          <Text style={styles.stateText}>{textoVacio}</Text>
        </View>
      );
    }

    return (
      <View style={styles.grid}>
        {items.map((item) => (
          <ProductCard
            key={item.clave}
            item={item}
            cardWidth={cardWidth}
            isFavorite={isFavorite(item.clave)}
            onToggleFavorite={handleToggleFavorite}
            onAddToCart={handleAddToCart}
            onPressItem={handlePressItem}
          />
        ))}
      </View>
    );
  };

  return (
    <View style={styles.screen}>
      <HomeHeader
        searchValue={busqueda}
        onSearchChange={handleSearchChange}
        onSearchSubmit={handleSearchSubmit}
        onNotificationsPress={handleNotificationsPress}
        unreadCount={unreadNotificationsCount}
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refrescando}
            onRefresh={() => cargarCatalogo(true)}
            colors={[COLORS.primary]}
            tintColor={COLORS.primary}
          />
        }
      >
        {!filtroActivo ? (
          <>
            <OfferBanner
              oferta={ofertaDelDia}
              onPressOffer={handlePressItem}
              onPressSeeOffers={() =>
                onOpenCatalog
                  ? onOpenCatalog({ oferta: Boolean(ofertaDelDia) })
                  : setFiltroActivo('oferta')
              }
            />

            <QuickActions onPressAction={handleQuickAction} />

            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>Productos destacados</Text>
                <TouchableOpacity
                  activeOpacity={0.7}
                  style={styles.seeAllButton}
                  onPress={() =>
                    onOpenCatalog
                      ? onOpenCatalog({ estado: 'producto' })
                      : setFiltroActivo('producto')
                  }
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 4 }}
                >
                  <Text style={styles.seeAllText}>Ver todo</Text>
                  <Ionicons name="chevron-forward" size={15} color={COLORS.primary} />
                </TouchableOpacity>
              </View>

              {renderGrid(
                productosDestacados,
                'No hay productos publicados.'
              )}
            </View>

            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>Servicios destacados</Text>
                <TouchableOpacity
                  activeOpacity={0.7}
                  style={styles.seeAllButton}
                  onPress={() =>
                    onOpenCatalog
                      ? onOpenCatalog({ estado: 'servicio' })
                      : setFiltroActivo('servicio')
                  }
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 4 }}
                >
                  <Text style={styles.seeAllText}>Ver todo</Text>
                  <Ionicons name="chevron-forward" size={15} color={COLORS.primary} />
                </TouchableOpacity>
              </View>

              {renderGrid(
                serviciosDestacados,
                'No hay servicios publicados.'
              )}
            </View>
          </>
        ) : (
          <View style={styles.filteredContainer}>
            <View style={styles.filterHeader}>
              <Text style={styles.sectionTitle} numberOfLines={1}>
                {etiquetaFiltro}
              </Text>
              <TouchableOpacity
                activeOpacity={0.75}
                style={styles.clearFilterButton}
                onPress={() => {
                  setFiltroActivo(null);
                  setBusqueda('');
                }}
              >
                <Text style={styles.clearFilterText}>Limpiar</Text>
              </TouchableOpacity>
            </View>

            {renderGrid(
              itemsFiltrados,
              'Sin resultados para tu búsqueda.'
            )}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 20,
  },
  section: {
    marginBottom: 20,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: PADDING_H,
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.textPrimary,
    flexShrink: 1,
  },
  seeAllButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  seeAllText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.primary,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: CARD_GAP,
    paddingHorizontal: PADDING_H,
  },
  stateBox: {
    marginHorizontal: PADDING_H,
    paddingVertical: 22,
    paddingHorizontal: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    gap: 6,
  },
  errorTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  stateText: {
    fontSize: 13,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  retryButton: {
    marginTop: 6,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 6,
  },
  retryText: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: '600',
  },
  filteredContainer: {
    paddingTop: 14,
  },
  filterHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: PADDING_H,
    marginBottom: 12,
    gap: 10,
  },
  clearFilterButton: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  clearFilterText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
});
