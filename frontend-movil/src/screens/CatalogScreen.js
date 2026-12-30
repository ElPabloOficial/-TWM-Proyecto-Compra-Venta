import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Image,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import HomeHeader from '../components/HomeHeader';
import ProductGridSkeleton from '../components/ProductGridSkeleton';
import SelectPicker from '../components/SelectPicker';
import { useStore } from '../context/StoreContext';
import { listarCatalogo, listarCategorias } from '../services/catalogService';
import { formatoCLP } from '../services/format';
import { soloDigitos } from '../services/validaciones';
import { COLORS } from '../theme/colors';

const POR_PAGINA = 12;
const PADDING_H = 14;
const CARD_GAP = 10;

const RANGOS_PRECIO = [
  { id: 'bajo', label: 'Menos de $20.000', min: '', max: '19999' },
  { id: 'medio', label: '$20.000 a $50.000', min: '20000', max: '50000' },
  { id: 'alto', label: '$50.000 o más', min: '50000', max: '' },
];

const ORDENES = [
  { value: 'nuevos', label: 'Más nuevos' },
  { value: 'precioAsc', label: 'Precio: menor a mayor' },
  { value: 'precioDesc', label: 'Precio: mayor a menor' },
  { value: 'descuento', label: 'Mayor descuento' },
  { value: 'nombre', label: 'Nombre (A-Z)' },
  { value: 'nombreDesc', label: 'Nombre (Z-A)' },
];

const TIPOS = [
  { value: '', label: 'Todos' },
  { value: 'producto', label: 'Productos' },
  { value: 'servicio', label: 'Servicios' },
];

const COMPARADORES = {
  precioAsc: (a, b) => (a.precio ?? Infinity) - (b.precio ?? Infinity),
  precioDesc: (a, b) => (b.precio ?? -Infinity) - (a.precio ?? -Infinity),
  descuento: (a, b) =>
    b.descuentoPct - a.descuentoPct || a.nombre.localeCompare(b.nombre),
  nuevos: (a, b) => b.id - a.id,
  nombre: (a, b) => a.nombre.localeCompare(b.nombre),
  nombreDesc: (a, b) => b.nombre.localeCompare(a.nombre),
};

const normalizar = (texto) =>
  String(texto ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

const FILTROS_VACIOS = {
  categoria: '',
  estado: '',
  oferta: false,
  precioMin: '',
  precioMax: '',
  orden: 'nuevos',
};

const rutaCategoria = (id, categorias) => {
  const camino = [];
  let actual = categorias.find((c) => c.id === Number(id));
  while (actual) {
    camino.unshift(actual.nombre);
    actual = categorias.find((c) => c.id === actual.padreId);
  }
  return (camino.length > 1 ? camino.slice(1) : camino).join(' › ');
};

// Elegir una categoría incluye también sus subcategorías (igual que CatalogScreen.jsx web)
const idsConSubcategorias = (id, categorias) => {
  const resultado = new Set([Number(id)]);
  let hayNuevas = true;
  while (hayNuevas) {
    hayNuevas = false;
    categorias.forEach((c) => {
      if (c.padreId !== null && resultado.has(c.padreId) && !resultado.has(c.id)) {
        resultado.add(c.id);
        hayNuevas = true;
      }
    });
  }
  return resultado;
};

export default function CatalogScreen({
  initialFilters = null,
  onBack,
  onOpenItem,
  onNavigateTab,
}) {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const scrollRef = useRef(null);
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

  const [items, setItems] = useState([]);
  const [categorias, setCategorias] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [refrescando, setRefrescando] = useState(false);
  const [error, setError] = useState('');

  const [busqueda, setBusqueda] = useState(initialFilters?.q ?? '');
  const [filtros, setFiltros] = useState({
    ...FILTROS_VACIOS,
    estado: initialFilters?.estado ?? '',
    oferta: Boolean(initialFilters?.oferta),
    categoria: initialFilters?.categoria ? String(initialFilters.categoria) : '',
    orden: initialFilters?.orden ?? 'nuevos',
  });
  const [vista, setVista] = useState('cuadricula'); // 'cuadricula' | 'lista'
  const [pagina, setPagina] = useState(1);
  const [modalFiltros, setModalFiltros] = useState(false);

  const cardWidth = Math.floor((width - PADDING_H * 2 - CARD_GAP) / 2);

  // Sincronizar cuando se navega desde Home con un filtro nuevo
  useEffect(() => {
    if (!initialFilters) return;
    setBusqueda(initialFilters.q ?? '');
    setFiltros({
      ...FILTROS_VACIOS,
      estado: initialFilters.estado ?? '',
      oferta: Boolean(initialFilters.oferta),
      categoria: initialFilters.categoria ? String(initialFilters.categoria) : '',
      orden: initialFilters.orden ?? (initialFilters.q ? '' : 'nuevos'),
    });
    setPagina(1);
  }, [initialFilters]);

  // BACKEND: GET /api/catalogo y GET /api/categorias
  const cargar = useCallback(
    async (esRefresh = false) => {
      if (esRefresh) setRefrescando(true);
      else setCargando(true);

      try {
        const [lista, listaCategorias] = await Promise.all([
          listarCatalogo(),
          listarCategorias().catch(() => []),
        ]);
        setItems(lista);
        setCategorias(listaCategorias);
        setError('');
        if (esRefresh) {
          await refreshUserData();
        }
      } catch (e) {
        setError(e?.message || 'No pudimos cargar el catálogo.');
      } finally {
        if (esRefresh) setRefrescando(false);
        else setCargando(false);
      }
    },
    [refreshUserData]
  );

  useEffect(() => {
    cargar(false);
  }, [cargar]);

  const cambiarFiltros = (cambios) => {
    setFiltros((prev) => ({ ...prev, ...cambios }));
    setPagina(1);
  };

  const limpiarFiltros = () => {
    setFiltros({ ...FILTROS_VACIOS, orden: '' });
    setBusqueda('');
    setPagina(1);
  };

  const opcionesCategorias = useMemo(
    () =>
      categorias
        .filter((c) => c.padreId !== null)
        .map((c) => ({
          id: String(c.id),
          nombre: rutaCategoria(c.id, categorias) || c.nombre,
        }))
        .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')),
    [categorias]
  );

  // ---------- Filtrado, puntaje de búsqueda y ordenamiento (portado de la web) ----------
  const precioMin = filtros.precioMin === '' ? null : Number(filtros.precioMin);
  const precioMax = filtros.precioMax === '' ? null : Number(filtros.precioMax);
  const hayFiltroPrecio = precioMin !== null || precioMax !== null;
  const errorRango =
    precioMin !== null && precioMax !== null && precioMin > precioMax;

  const categoriasPermitidas = useMemo(
    () =>
      filtros.categoria
        ? idsConSubcategorias(filtros.categoria, categorias)
        : null,
    [filtros.categoria, categorias]
  );

  const palabras = useMemo(
    () => normalizar(busqueda).split(/\s+/).filter(Boolean),
    [busqueda]
  );

  const { ordenados, sinPrecioOcultos } = useMemo(() => {
    const coincideBusqueda = (i) => {
      if (palabras.length === 0) return true;
      const texto = normalizar(
        [
          i.nombre,
          i.sku,
          i.codigo,
          i.descripcion,
          i.vendedor,
          ...i.categorias.map((c) => c.nombre),
        ].join(' ')
      );
      return palabras.every((p) => texto.includes(p));
    };

    const cumpleSinPrecio = (i) =>
      coincideBusqueda(i) &&
      (!categoriasPermitidas ||
        i.categorias.some((c) => categoriasPermitidas.has(c.id))) &&
      (filtros.estado === '' || i.tipo === filtros.estado) &&
      (!filtros.oferta || i.descuentoPct > 0);

    const enRangoPrecio = (i) =>
      !hayFiltroPrecio ||
      (i.precio !== null &&
        (precioMin === null || i.precio >= precioMin) &&
        (precioMax === null || i.precio <= precioMax));

    const filtrados = items.filter((i) => cumpleSinPrecio(i) && enRangoPrecio(i));
    const ocultos = hayFiltroPrecio
      ? items.filter((i) => i.precio === null && cumpleSinPrecio(i)).length
      : 0;

    const puntaje = (i) => {
      const codigo = normalizar(`${i.sku ?? ''} ${i.codigo ?? ''}`);
      const nombre = normalizar(i.nombre);
      const catsTexto = normalizar(i.categorias.map((c) => c.nombre).join(' '));
      const resto = normalizar(`${i.descripcion} ${i.vendedor}`);
      return palabras.reduce(
        (total, p) =>
          total +
          (codigo.includes(p) ? 4 : 0) +
          (nombre.includes(p) ? 3 : 0) +
          (catsTexto.includes(p) ? 2 : 0) +
          (resto.includes(p) ? 1 : 0),
        0
      );
    };

    let listaOrdenada = filtrados;
    if (filtros.orden && COMPARADORES[filtros.orden]) {
      listaOrdenada = [...filtrados].sort(COMPARADORES[filtros.orden]);
    } else if (palabras.length > 0) {
      listaOrdenada = filtrados
        .map((i) => ({ i, puntos: puntaje(i) }))
        .sort((a, b) => b.puntos - a.puntos)
        .map(({ i }) => i);
    }

    return { ordenados: listaOrdenada, sinPrecioOcultos: ocultos };
  }, [
    items,
    palabras,
    categoriasPermitidas,
    filtros.estado,
    filtros.oferta,
    filtros.orden,
    hayFiltroPrecio,
    precioMin,
    precioMax,
  ]);

  const totalPaginas = Math.max(1, Math.ceil(ordenados.length / POR_PAGINA));
  const paginaActual = Math.min(pagina, totalPaginas);
  const inicio = (paginaActual - 1) * POR_PAGINA;
  const visibles = ordenados.slice(inicio, inicio + POR_PAGINA);
  const desde = ordenados.length === 0 ? 0 : inicio + 1;
  const hasta = inicio + visibles.length;

  const irAPagina = (nueva) => {
    const valida = Math.max(1, Math.min(totalPaginas, nueva));
    setPagina(valida);
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  };

  // Chips de filtros activos
  const etiquetaOrden =
    ORDENES.find((o) => o.value === filtros.orden)?.label ?? '';
  const etiquetaTipo =
    TIPOS.find((t) => t.value === filtros.estado)?.label ?? '';
  const etiquetaPrecio =
    precioMin !== null && precioMax !== null
      ? `${formatoCLP(precioMin)} – ${formatoCLP(precioMax)}`
      : precioMin !== null
        ? `Desde ${formatoCLP(precioMin)}`
        : precioMax !== null
          ? `Hasta ${formatoCLP(precioMax)}`
          : '';

  const chips = [
    filtros.orden && {
      clave: 'orden',
      etiqueta: etiquetaOrden,
      quitar: () => cambiarFiltros({ orden: '' }),
    },
    busqueda.trim() && {
      clave: 'q',
      etiqueta: `"${busqueda.trim()}"`,
      quitar: () => {
        setBusqueda('');
        setPagina(1);
      },
    },
    filtros.categoria && {
      clave: 'categoria',
      etiqueta: rutaCategoria(filtros.categoria, categorias) || 'Categoría',
      quitar: () => cambiarFiltros({ categoria: '' }),
    },
    filtros.estado && {
      clave: 'estado',
      etiqueta: etiquetaTipo,
      quitar: () => cambiarFiltros({ estado: '' }),
    },
    filtros.oferta && {
      clave: 'oferta',
      etiqueta: 'Solo en oferta',
      quitar: () => cambiarFiltros({ oferta: false }),
    },
    hayFiltroPrecio && {
      clave: 'precio',
      etiqueta: etiquetaPrecio,
      quitar: () => cambiarFiltros({ precioMin: '', precioMax: '' }),
    },
  ].filter(Boolean);

  const handleAddToCart = async (item) => {
    const res = await addToCart(item, 1);
    if (res?.requiresAuth) {
      onNavigateTab?.('mas', { openAuth: true });
    }
  };

  const handleToggleFavorite = async (item) => {
    const res = await toggleFavorite(item);
    if (res?.requiresAuth) {
      onNavigateTab?.('mas', { openAuth: true });
    }
  };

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

  const renderCardGrid = (item) => {
    const fav = isFavorite(item.clave);
    const hasPrice = item.precio !== null && item.precio !== undefined;
    const hasOffer = hasPrice && item.precioAnterior !== null && item.descuentoPct > 0;

    return (
      <View key={item.clave} style={[styles.gridCard, { width: cardWidth }]}>
        <View style={styles.gridImgContainer}>
          <TouchableOpacity
            activeOpacity={0.9}
            style={styles.flex}
            onPress={() => onOpenItem?.(item)}
            accessibilityRole="button"
          >
            {item.imagenUrl ? (
              <Image
                source={{ uri: item.imagenUrl }}
                style={styles.imgFull}
                resizeMode="cover"
              />
            ) : (
              <View style={styles.imgFallback}>
                <Ionicons
                  name={item.tipo === 'servicio' ? 'construct-outline' : 'image-outline'}
                  size={30}
                  color="#B0B0B0"
                />
              </View>
            )}
          </TouchableOpacity>

          {hasOffer && (
            <View style={styles.discountBadge}>
              <Text style={styles.discountBadgeText}>-{item.descuentoPct}%</Text>
            </View>
          )}

          {/* BACKEND: /api/wishlist */}
          <TouchableOpacity
            activeOpacity={0.75}
            style={styles.favBtn}
            onPress={() => handleToggleFavorite(item)}
            accessibilityRole="button"
            accessibilityLabel="Favorito"
          >
            <Ionicons
              name={fav ? 'heart' : 'heart-outline'}
              size={18}
              color={fav ? COLORS.primary : COLORS.primaryDark}
            />
          </TouchableOpacity>
        </View>

        <View style={styles.gridContent}>
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => onOpenItem?.(item)}
            accessibilityRole="button"
          >
            <Text style={styles.categoryText} numberOfLines={1}>
              {item.categoria || (item.tipo === 'servicio' ? 'Servicio' : 'Producto')}
            </Text>
            <Text style={styles.titleText} numberOfLines={2}>
              {item.nombre}
            </Text>
            <View style={styles.priceRow}>
              <Text
                style={[styles.priceText, !hasPrice && styles.consultText]}
                numberOfLines={1}
              >
                {hasPrice ? formatoCLP(item.precio) : 'Consultar'}
              </Text>
              {hasOffer && (
                <Text style={styles.oldPriceText} numberOfLines={1}>
                  {formatoCLP(item.precioAnterior)}
                </Text>
              )}
            </View>
          </TouchableOpacity>

          {/* BACKEND: POST /api/carrito/agregar */}
          <TouchableOpacity
            activeOpacity={0.8}
            style={styles.addBtn}
            onPress={() => (hasPrice ? handleAddToCart(item) : onOpenItem?.(item))}
            accessibilityRole="button"
          >
            <Text style={styles.addBtnText}>
              {hasPrice ? 'Agregar' : 'Ver detalle'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  const renderCardList = (item) => {
    const fav = isFavorite(item.clave);
    const hasPrice = item.precio !== null && item.precio !== undefined;
    const hasOffer = hasPrice && item.precioAnterior !== null && item.descuentoPct > 0;

    return (
      <View key={item.clave} style={styles.listCard}>
        <TouchableOpacity
          activeOpacity={0.9}
          style={styles.listImgBox}
          onPress={() => onOpenItem?.(item)}
          accessibilityRole="button"
        >
          {item.imagenUrl ? (
            <Image
              source={{ uri: item.imagenUrl }}
              style={styles.imgFull}
              resizeMode="cover"
            />
          ) : (
            <Ionicons
              name={item.tipo === 'servicio' ? 'construct-outline' : 'image-outline'}
              size={28}
              color="#B0B0B0"
            />
          )}
          {hasOffer && (
            <View style={styles.listDiscountBadge}>
              <Text style={styles.discountBadgeText}>-{item.descuentoPct}%</Text>
            </View>
          )}
        </TouchableOpacity>

        <View style={styles.listContent}>
          <View style={styles.listTopRow}>
            <TouchableOpacity
              activeOpacity={0.75}
              style={styles.flex}
              onPress={() => onOpenItem?.(item)}
            >
              <Text style={styles.categoryText} numberOfLines={1}>
                {item.categoria || (item.tipo === 'servicio' ? 'Servicio' : 'Producto')}
              </Text>
              <Text style={styles.listTitleText} numberOfLines={2}>
                {item.nombre}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.75}
              style={styles.listFavBtn}
              onPress={() => handleToggleFavorite(item)}
            >
              <Ionicons
                name={fav ? 'heart' : 'heart-outline'}
                size={19}
                color={fav ? COLORS.primary : COLORS.primaryDark}
              />
            </TouchableOpacity>
          </View>

          <View style={styles.listBottomRow}>
            <View style={styles.priceRow}>
              <Text
                style={[styles.priceText, !hasPrice && styles.consultText]}
              >
                {hasPrice ? formatoCLP(item.precio) : 'Consultar'}
              </Text>
              {hasOffer && (
                <Text style={styles.oldPriceText}>
                  {formatoCLP(item.precioAnterior)}
                </Text>
              )}
            </View>

            <TouchableOpacity
              activeOpacity={0.8}
              style={styles.listAddBtn}
              onPress={() => (hasPrice ? handleAddToCart(item) : onOpenItem?.(item))}
            >
              <Text style={styles.addBtnText}>
                {hasPrice ? 'Agregar' : 'Ver'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.screen}>
      <HomeHeader
        searchValue={busqueda}
        onSearchChange={(t) => {
          setBusqueda(t);
          setPagina(1);
        }}
        onSearchSubmit={() => setPagina(1)}
        unreadCount={unreadNotificationsCount}
      />

      <ScrollView
        ref={scrollRef}
        style={styles.flex}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refrescando}
            onRefresh={() => cargar(true)}
            colors={[COLORS.primary]}
            tintColor={COLORS.primary}
          />
        }
      >
        <View style={styles.headingWrap}>
          <View style={styles.headingRow}>
            {onBack && (
              <TouchableOpacity
                activeOpacity={0.75}
                style={styles.backSquare}
                onPress={onBack}
                accessibilityRole="button"
                accessibilityLabel="Volver"
              >
                <Ionicons name="arrow-back" size={20} color={COLORS.textPrimary} />
              </TouchableOpacity>
            )}
            <View style={styles.flex}>
              <Text style={styles.headingTitle}>
                Catálogo de productos y servicios
              </Text>
              <Text style={styles.headingSub}>
                Explora ofertas, compara precios y encuentra lo mejor para tu negocio
              </Text>
            </View>
          </View>
        </View>

        {/* Botón Filtros (N) + selector cuadrícula/lista (la búsqueda está en el header superior) */}
        <View style={styles.toolbarRow}>
          <TouchableOpacity
            activeOpacity={0.8}
            style={[
              styles.filtersBtn,
              chips.length > 0 && styles.filtersBtnActive,
            ]}
            onPress={() => setModalFiltros(true)}
            accessibilityRole="button"
          >
            <Ionicons name="options-outline" size={17} color={COLORS.primaryDark} />
            <Text style={styles.filtersBtnText}>
              Filtros{chips.length > 0 ? ` (${chips.length})` : ''}
            </Text>
          </TouchableOpacity>

          <View style={styles.viewToggleRow}>
            <TouchableOpacity
              activeOpacity={0.75}
              style={[
                styles.viewToggleBtn,
                vista === 'cuadricula' && styles.viewToggleActive,
              ]}
              onPress={() => setVista('cuadricula')}
              accessibilityRole="button"
              accessibilityLabel="Vista cuadrícula"
            >
              <Ionicons
                name="grid-outline"
                size={18}
                color={vista === 'cuadricula' ? COLORS.primaryDark : COLORS.textPrimary}
              />
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.75}
              style={[
                styles.viewToggleBtn,
                vista === 'lista' && styles.viewToggleActive,
              ]}
              onPress={() => setVista('lista')}
              accessibilityRole="button"
              accessibilityLabel="Vista lista"
            >
              <Ionicons
                name="list-outline"
                size={19}
                color={vista === 'lista' ? COLORS.primaryDark : COLORS.textPrimary}
              />
            </TouchableOpacity>
          </View>
        </View>

        {/* Chips de filtros activos */}
        {chips.length > 0 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsRow}
          >
            {chips.map((chip) => (
              <TouchableOpacity
                key={chip.clave}
                activeOpacity={0.75}
                style={styles.chip}
                onPress={chip.quitar}
                accessibilityRole="button"
              >
                <Text style={styles.chipText}>{chip.etiqueta}</Text>
                <Ionicons name="close" size={14} color={COLORS.primaryDark} />
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}

        {errorRango && (
          <Text style={styles.rangeAlert}>
            El precio mínimo es mayor que el máximo.
          </Text>
        )}

        {sinPrecioOcultos > 0 && (
          <View style={styles.hiddenNotice}>
            <Text style={styles.hiddenNoticeText}>
              {sinPrecioOcultos}{' '}
              {sinPrecioOcultos === 1
                ? 'resultado sin precio se ocultó'
                : 'resultados sin precio se ocultaron'}{' '}
              por el filtro de precio.{' '}
            </Text>
            <TouchableOpacity
              onPress={() => cambiarFiltros({ precioMin: '', precioMax: '' })}
            >
              <Text style={styles.hiddenNoticeLink}>Quitar</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Contador de resultados */}
        <View style={styles.resultsBar}>
          <Text style={styles.resultsText}>
            Mostrando {desde}–{hasta} de {ordenados.length} resultados
          </Text>
        </View>

        {cargando ? (
          <ProductGridSkeleton count={6} cardWidth={cardWidth} />
        ) : error ? (
          <View style={styles.stateBox}>
            <Ionicons name="cloud-offline-outline" size={28} color={COLORS.accent} />
            <Text style={styles.stateTitle}>No pudimos cargar el catálogo</Text>
            <Text style={styles.stateSub}>{error}</Text>
            <TouchableOpacity style={styles.primarySmallBtn} onPress={() => cargar(false)}>
              <Text style={styles.primarySmallBtnText}>Reintentar</Text>
            </TouchableOpacity>
          </View>
        ) : visibles.length === 0 ? (
          <View style={styles.stateBox}>
            <Ionicons name="search-outline" size={28} color={COLORS.textTertiary} />
            <Text style={styles.stateTitle}>
              {items.length === 0
                ? 'Todavía no hay publicaciones.'
                : 'No se encontraron resultados con esos filtros.'}
            </Text>
            {chips.length > 0 && (
              <TouchableOpacity style={styles.primarySmallBtn} onPress={limpiarFiltros}>
                <Text style={styles.primarySmallBtnText}>Limpiar filtros</Text>
              </TouchableOpacity>
            )}
          </View>
        ) : vista === 'cuadricula' ? (
          <View style={styles.grid}>
            {visibles.map((item) => renderCardGrid(item))}
          </View>
        ) : (
          <View style={styles.listWrap}>
            {visibles.map((item) => renderCardList(item))}
          </View>
        )}

        {/* Paginación */}
        {!cargando && !error && ordenados.length > 0 && (
          <View style={styles.paginationBar}>
            <Text style={styles.paginationInfo}>
              Página {paginaActual} de {totalPaginas}
            </Text>

            <View style={styles.paginationBtns}>
              <TouchableOpacity
                activeOpacity={0.75}
                style={[
                  styles.pageBtn,
                  paginaActual <= 1 && styles.pageBtnDisabled,
                ]}
                onPress={() => irAPagina(paginaActual - 1)}
                disabled={paginaActual <= 1}
              >
                <Ionicons
                  name="chevron-back"
                  size={16}
                  color={paginaActual <= 1 ? COLORS.textTertiary : COLORS.textPrimary}
                />
                <Text
                  style={[
                    styles.pageBtnText,
                    paginaActual <= 1 && styles.pageBtnTextDisabled,
                  ]}
                >
                  Anterior
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.75}
                style={[
                  styles.pageBtn,
                  paginaActual >= totalPaginas && styles.pageBtnDisabled,
                ]}
                onPress={() => irAPagina(paginaActual + 1)}
                disabled={paginaActual >= totalPaginas}
              >
                <Text
                  style={[
                    styles.pageBtnText,
                    paginaActual >= totalPaginas && styles.pageBtnTextDisabled,
                  ]}
                >
                  Siguiente
                </Text>
                <Ionicons
                  name="chevron-forward"
                  size={16}
                  color={
                    paginaActual >= totalPaginas
                      ? COLORS.textTertiary
                      : COLORS.textPrimary
                  }
                />
              </TouchableOpacity>
            </View>
          </View>
        )}
      </ScrollView>

      {/* Modal de filtros (mismos filtros que CatalogToolbar.jsx en la web) */}
      <Modal
        visible={modalFiltros}
        animationType="slide"
        transparent
        onRequestClose={() => setModalFiltros(false)}
      >
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalSheet,
              { paddingBottom: Math.max(Math.min(insets.bottom, 48), 14) },
            ]}
          >
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Filtros y orden</Text>
              <TouchableOpacity
                onPress={() => setModalFiltros(false)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Ionicons name="close" size={22} color={COLORS.textPrimary} />
              </TouchableOpacity>
            </View>

            <ScrollView
              style={styles.modalScroll}
              showsVerticalScrollIndicator={false}
            >
              {/* Tipo */}
              <Text style={styles.filterLabel}>Tipo</Text>
              <View style={styles.segmentRow}>
                {TIPOS.map((t) => {
                  const active = filtros.estado === t.value;
                  return (
                    <TouchableOpacity
                      key={t.value || 'todos'}
                      style={[styles.segmentBtn, active && styles.segmentBtnActive]}
                      onPress={() => cambiarFiltros({ estado: t.value })}
                    >
                      <Text
                        style={[
                          styles.segmentText,
                          active && styles.segmentTextActive,
                        ]}
                      >
                        {t.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Solo en oferta */}
              <View style={styles.switchRow}>
                <Text style={styles.filterLabelNoMargin}>Solo en oferta</Text>
                <Switch
                  value={filtros.oferta}
                  onValueChange={(val) => cambiarFiltros({ oferta: val })}
                  trackColor={{ false: '#D1D5DB', true: COLORS.primaryDark }}
                  thumbColor={COLORS.white}
                />
              </View>

              {/* Categoría */}
              <Text style={styles.filterLabel}>Categoría</Text>
              <SelectPicker
                placeholder="Todas las categorías"
                title="Seleccionar categoría"
                value={filtros.categoria}
                options={opcionesCategorias}
                onSelect={(val) => cambiarFiltros({ categoria: String(val) })}
              />

              {/* Rango de precio */}
              <Text style={[styles.filterLabel, { marginTop: 14 }]}>
                Rango de precio
              </Text>
              <View style={styles.priceQuickWrap}>
                {RANGOS_PRECIO.map((r) => {
                  const active =
                    filtros.precioMin === r.min && filtros.precioMax === r.max;
                  return (
                    <TouchableOpacity
                      key={r.id}
                      style={[
                        styles.priceQuickChip,
                        active && styles.segmentBtnActive,
                      ]}
                      onPress={() =>
                        cambiarFiltros({
                          precioMin: active ? '' : r.min,
                          precioMax: active ? '' : r.max,
                        })
                      }
                    >
                      <Text
                        style={[
                          styles.segmentText,
                          active && styles.segmentTextActive,
                        ]}
                      >
                        {r.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <View style={styles.priceInputsRow}>
                <View style={styles.flex}>
                  <Text style={styles.smallLabel}>Mínimo ($)</Text>
                  <TextInput
                    style={[styles.priceInput, errorRango && styles.inputError]}
                    value={filtros.precioMin}
                    onChangeText={(t) =>
                      cambiarFiltros({ precioMin: soloDigitos(t, 9) })
                    }
                    placeholder="0"
                    placeholderTextColor={COLORS.textTertiary}
                    keyboardType="numeric"
                  />
                </View>
                <View style={styles.flex}>
                  <Text style={styles.smallLabel}>Máximo ($)</Text>
                  <TextInput
                    style={[styles.priceInput, errorRango && styles.inputError]}
                    value={filtros.precioMax}
                    onChangeText={(t) =>
                      cambiarFiltros({ precioMax: soloDigitos(t, 9) })
                    }
                    placeholder="Sin límite"
                    placeholderTextColor={COLORS.textTertiary}
                    keyboardType="numeric"
                  />
                </View>
              </View>

              {/* Ordenar por */}
              <Text style={[styles.filterLabel, { marginTop: 14 }]}>
                Ordenar por
              </Text>
              <View style={styles.sortList}>
                {[{ value: '', label: busqueda.trim() ? 'Relevancia' : 'Predeterminado' }, ...ORDENES].map(
                  (o) => {
                    const active = filtros.orden === o.value;
                    return (
                      <TouchableOpacity
                        key={o.value || 'base'}
                        style={[styles.sortRow, active && styles.sortRowActive]}
                        onPress={() => cambiarFiltros({ orden: o.value })}
                      >
                        <Text
                          style={[
                            styles.sortText,
                            active && styles.sortTextActive,
                          ]}
                        >
                          {o.label}
                        </Text>
                        {active && (
                          <Ionicons
                            name="checkmark"
                            size={18}
                            color={COLORS.primaryDark}
                          />
                        )}
                      </TouchableOpacity>
                    );
                  }
                )}
              </View>
            </ScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={styles.clearBtn}
                onPress={limpiarFiltros}
              >
                <Text style={styles.clearBtnText}>Limpiar</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.applyBtn}
                onPress={() => setModalFiltros(false)}
              >
                <Text style={styles.applyBtnText}>
                  Ver {ordenados.length} resultados
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 24,
  },
  headingWrap: {
    paddingHorizontal: PADDING_H,
    paddingTop: 14,
    paddingBottom: 10,
  },
  headingRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  backSquare: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  headingTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 3,
  },
  headingSub: {
    fontSize: 13,
    color: COLORS.textSecondary,
    lineHeight: 18,
  },
  toolbarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: PADDING_H,
    marginBottom: 10,
  },
  filtersBtn: {
    height: 40,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  filtersBtnActive: {
    borderColor: '#F2C6C4',
    backgroundColor: COLORS.accentSoft,
  },
  filtersBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  chipsRow: {
    paddingHorizontal: PADDING_H,
    gap: 8,
    paddingBottom: 8,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.accentSoft,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.primaryDark,
  },
  rangeAlert: {
    paddingHorizontal: PADDING_H,
    fontSize: 12,
    color: COLORS.primaryDark,
    marginBottom: 6,
  },
  hiddenNotice: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: PADDING_H,
    marginBottom: 6,
  },
  hiddenNoticeText: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  hiddenNoticeLink: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primary,
    textDecorationLine: 'underline',
  },
  resultsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: PADDING_H,
    paddingVertical: 8,
  },
  resultsText: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
  },
  viewToggleRow: {
    flexDirection: 'row',
    gap: 6,
  },
  viewToggleBtn: {
    width: 34,
    height: 34,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewToggleActive: {
    backgroundColor: COLORS.accentSoft,
    borderColor: '#F2C6C4',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: CARD_GAP,
    paddingHorizontal: PADDING_H,
  },
  gridCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
  },
  gridImgContainer: {
    height: 128,
    backgroundColor: COLORS.imagePlaceholder,
    position: 'relative',
  },
  imgFull: {
    width: '100%',
    height: '100%',
  },
  imgFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  discountBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    backgroundColor: COLORS.accentSoft,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
  },
  listDiscountBadge: {
    position: 'absolute',
    top: 5,
    left: 5,
    backgroundColor: COLORS.accentSoft,
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 5,
  },
  discountBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  favBtn: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: COLORS.white,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gridContent: {
    padding: 9,
  },
  categoryText: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginBottom: 2,
  },
  titleText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: COLORS.textPrimary,
    lineHeight: 17,
    minHeight: 34,
    marginBottom: 5,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 8,
  },
  priceText: {
    fontSize: 15.5,
    fontWeight: '700',
    color: COLORS.success,
  },
  consultText: {
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  oldPriceText: {
    fontSize: 11,
    color: COLORS.textTertiary,
    textDecorationLine: 'line-through',
  },
  addBtn: {
    backgroundColor: COLORS.accentSoft,
    borderRadius: 8,
    height: 35,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  listWrap: {
    paddingHorizontal: PADDING_H,
    gap: 10,
  },
  listCard: {
    flexDirection: 'row',
    backgroundColor: COLORS.white,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 8,
    gap: 10,
  },
  listImgBox: {
    width: 92,
    height: 92,
    borderRadius: 8,
    backgroundColor: COLORS.imagePlaceholder,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    position: 'relative',
  },
  listContent: {
    flex: 1,
    justifyContent: 'space-between',
  },
  listTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
  },
  listTitleText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
    lineHeight: 18,
  },
  listFavBtn: {
    padding: 3,
  },
  listBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 6,
  },
  listAddBtn: {
    backgroundColor: COLORS.accentSoft,
    paddingHorizontal: 14,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stateBox: {
    marginHorizontal: PADDING_H,
    marginTop: 8,
    paddingVertical: 28,
    paddingHorizontal: 16,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    gap: 8,
  },
  stateTitle: {
    fontSize: 14.5,
    fontWeight: '600',
    color: COLORS.textPrimary,
    textAlign: 'center',
  },
  stateSub: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  primarySmallBtn: {
    marginTop: 4,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 8,
  },
  primarySmallBtnText: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: '700',
  },
  paginationBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: PADDING_H,
    marginTop: 18,
  },
  paginationInfo: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
  },
  paginationBtns: {
    flexDirection: 'row',
    gap: 8,
  },
  pageBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
  },
  pageBtnDisabled: {
    backgroundColor: '#F3F4F6',
  },
  pageBtnText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  pageBtnTextDisabled: {
    color: COLORS.textTertiary,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: COLORS.white,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    maxHeight: '86%',
    paddingTop: 14,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.border,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  modalScroll: {
    paddingHorizontal: 16,
    paddingTop: 14,
  },
  filterLabel: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 8,
  },
  filterLabelNoMargin: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  segmentRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  segmentBtn: {
    flex: 1,
    height: 38,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentBtnActive: {
    backgroundColor: COLORS.accentSoft,
    borderColor: COLORS.primaryDark,
  },
  segmentText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  segmentTextActive: {
    color: COLORS.primaryDark,
    fontWeight: '700',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
    paddingVertical: 4,
  },
  priceQuickWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 10,
  },
  priceQuickChip: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
  },
  priceInputsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  smallLabel: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginBottom: 4,
  },
  priceInput: {
    height: 40,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    backgroundColor: COLORS.white,
    paddingHorizontal: 10,
    fontSize: 14,
    color: COLORS.textPrimary,
  },
  inputError: {
    borderColor: COLORS.primaryDark,
  },
  sortList: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    overflow: 'hidden',
    marginBottom: 18,
  },
  sortRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.border,
  },
  sortRowActive: {
    backgroundColor: COLORS.accentSoft,
  },
  sortText: {
    fontSize: 13.5,
    color: COLORS.textPrimary,
  },
  sortTextActive: {
    color: COLORS.primaryDark,
    fontWeight: '700',
  },
  modalFooter: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.border,
  },
  clearBtn: {
    height: 44,
    paddingHorizontal: 18,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  applyBtn: {
    flex: 1,
    height: 44,
    borderRadius: 8,
    backgroundColor: COLORS.primaryDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  applyBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.white,
  },
});
