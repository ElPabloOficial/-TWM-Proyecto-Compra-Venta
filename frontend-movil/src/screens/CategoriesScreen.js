import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import HomeHeader from '../components/HomeHeader';
import { useStore } from '../context/StoreContext';
import { listarCategorias } from '../services/catalogService';
import { COLORS } from '../theme/colors';

const normalizar = (texto) =>
  String(texto ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

// Asigna un ícono de Ionicons según palabras clave de la categoría real
const iconoCategoria = (nombre, esServicio) => {
  const n = normalizar(nombre);
  if (n.includes('comput') || n.includes('tecnolog') || n.includes('electr') || n.includes('celular')) {
    return 'laptop-outline';
  }
  if (n.includes('audio') || n.includes('music') || n.includes('sonido')) {
    return 'headset-outline';
  }
  if (n.includes('hogar') || n.includes('mueble') || n.includes('cocina') || n.includes('deco')) {
    return 'home-outline';
  }
  if (n.includes('moda') || n.includes('ropa') || n.includes('vestuario') || n.includes('calzado')) {
    return 'shirt-outline';
  }
  if (n.includes('deport') || n.includes('fitness')) {
    return 'football-outline';
  }
  if (n.includes('belleza') || n.includes('salud') || n.includes('cuidado')) {
    return 'medkit-outline';
  }
  if (n.includes('jardin') || n.includes('planta') || n.includes('agro')) {
    return 'leaf-outline';
  }
  if (n.includes('aseo') || n.includes('limpieza')) {
    return 'sparkles-outline';
  }
  if (n.includes('auto') || n.includes('vehic') || n.includes('transporte')) {
    return 'car-outline';
  }
  if (n.includes('herramient') || n.includes('constru') || n.includes('reparac') || n.includes('instalac')) {
    return 'hammer-outline';
  }
  if (n.includes('profesi') || n.includes('abogad') || n.includes('contad') || n.includes('asesor')) {
    return 'briefcase-outline';
  }
  if (n.includes('educa') || n.includes('clase') || n.includes('libro') || n.includes('curso')) {
    return 'book-outline';
  }
  if (n.includes('aliment') || n.includes('comida') || n.includes('catering') || n.includes('gastro')) {
    return 'restaurant-outline';
  }
  if (n.includes('juguete') || n.includes('nino') || n.includes('infantil')) {
    return 'happy-outline';
  }
  if (n.includes('mascot')) {
    return 'paw-outline';
  }
  if (n.includes('event') || n.includes('fiesta')) {
    return 'calendar-outline';
  }
  return esServicio ? 'construct-outline' : 'pricetag-outline';
};

// Suma recursivamente la cantidad de productos/servicios de una categoría y todas sus subcategorías
const calcularTotalRama = (id, hijosMap, porId, visitados = new Set()) => {
  if (visitados.has(id)) return 0;
  visitados.add(id);
  const actual = porId.get(id);
  if (!actual) return 0;
  let total = (actual.cantidadProductos ?? 0) + (actual.cantidadServicios ?? 0);
  const hijos = hijosMap.get(id) ?? [];
  for (const h of hijos) {
    total += calcularTotalRama(h.id, hijosMap, porId, visitados);
  }
  return total;
};

export default function CategoriesScreen({ onOpenCatalog, onNavigateTab }) {
  const {
    user,
    notifications,
    unreadNotificationsCount,
    markAllNotificationsRead,
    showToast,
  } = useStore();

  const [busqueda, setBusqueda] = useState('');
  const [categorias, setCategorias] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [refrescando, setRefrescando] = useState(false);
  const [error, setError] = useState('');

  // 'producto' | 'servicio' (se adapta a las raíces reales de la BD: Productos / Servicios)
  const [tipoActivo, setTipoActivo] = useState('producto');
  const [expandidaId, setExpandidaId] = useState(null);

  // BACKEND: GET /api/categorias (público)
  const cargar = useCallback(async (esRefresh = false) => {
    if (esRefresh) setRefrescando(true);
    else setCargando(true);

    try {
      const lista = await listarCategorias();
      setCategorias(lista);
      setError('');
    } catch (e) {
      setError(e?.message || 'No pudimos cargar las categorías.');
    } finally {
      if (esRefresh) setRefrescando(false);
      else setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargar(false);
  }, [cargar]);

  const { porId, hijosMap, raizProductos, raizServicios, otrasRaices } = useMemo(() => {
    const mapa = new Map();
    const hijos = new Map();
    categorias.forEach((c) => mapa.set(c.id, c));
    categorias.forEach((c) => {
      const p = c.padreId;
      if (p !== null && p !== undefined) {
        if (!hijos.has(p)) hijos.set(p, []);
        hijos.get(p).push(c);
      }
    });
    hijos.forEach((arr) => arr.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')));

    const raices = categorias
      .filter((c) => c.padreId === null || c.padreId === undefined)
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));

    const prod = raices.find((r) => normalizar(r.nombre).includes('producto')) ?? null;
    const serv = raices.find((r) => normalizar(r.nombre).includes('servicio')) ?? null;
    const otras = raices.filter((r) => r.id !== prod?.id && r.id !== serv?.id);

    return {
      porId: mapa,
      hijosMap: hijos,
      raizProductos: prod,
      raizServicios: serv,
      otrasRaices: otras,
    };
  }, [categorias]);

  const esServicio = tipoActivo === 'servicio';
  const raizActual = esServicio ? raizServicios : raizProductos;

  const categoriasNivel1 = useMemo(() => {
    if (raizActual) {
      return hijosMap.get(raizActual.id) ?? [];
    }
    return otrasRaices;
  }, [raizActual, hijosMap, otrasRaices]);

  const totalRaiz = useMemo(() => {
    if (raizActual) {
      return calcularTotalRama(raizActual.id, hijosMap, porId);
    }
    return categoriasNivel1.reduce(
      (acc, c) => acc + calcularTotalRama(c.id, hijosMap, porId),
      0
    );
  }, [raizActual, categoriasNivel1, hijosMap, porId]);

  const handleToggleExpandir = (cat) => {
    const subs = hijosMap.get(cat.id) ?? [];
    if (subs.length === 0) {
      onOpenCatalog?.({
        categoria: String(cat.id),
        estado: esServicio ? 'servicio' : 'producto',
      });
      return;
    }
    setExpandidaId((actual) => (actual === cat.id ? null : cat.id));
  };

  const handleCambiarTipo = (nuevo) => {
    setTipoActivo(nuevo);
    setExpandidaId(null);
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

  return (
    <View style={styles.screen}>
      <HomeHeader
        searchValue={busqueda}
        onSearchChange={setBusqueda}
        onSearchSubmit={() => {
          const q = busqueda.trim();
          onOpenCatalog?.(q ? { q } : {});
        }}
        onNotificationsPress={handleNotificationsPress}
        unreadCount={unreadNotificationsCount}
      />

      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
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
          <Text style={styles.title}>Categorías</Text>
          <Text style={styles.subtitle}>
            Explora productos y servicios por categoría
          </Text>
        </View>

        {/* Selector Productos | Servicios (según raíces reales de la BD) */}
        <View style={styles.tabsRow}>
          <TouchableOpacity
            activeOpacity={0.8}
            style={[
              styles.tabBtn,
              !esServicio && styles.tabBtnActive,
            ]}
            onPress={() => handleCambiarTipo('producto')}
            accessibilityRole="button"
          >
            <Ionicons
              name="cube-outline"
              size={16}
              color={!esServicio ? COLORS.primaryDark : COLORS.textSecondary}
            />
            <Text
              style={[
                styles.tabText,
                !esServicio && styles.tabTextActive,
              ]}
            >
              Productos
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.8}
            style={[
              styles.tabBtn,
              esServicio && styles.tabBtnActive,
            ]}
            onPress={() => handleCambiarTipo('servicio')}
            accessibilityRole="button"
          >
            <Ionicons
              name="construct-outline"
              size={16}
              color={esServicio ? COLORS.primaryDark : COLORS.textSecondary}
            />
            <Text
              style={[
                styles.tabText,
                esServicio && styles.tabTextActive,
              ]}
            >
              Servicios
            </Text>
          </TouchableOpacity>
        </View>

        {/* Accesos rápidos */}
        <View style={styles.quickRow}>
          <TouchableOpacity
            activeOpacity={0.8}
            style={styles.quickCard}
            onPress={() =>
              onOpenCatalog?.({
                estado: esServicio ? 'servicio' : 'producto',
              })
            }
            accessibilityRole="button"
          >
            <View style={styles.quickIcon}>
              <Ionicons
                name={esServicio ? 'construct-outline' : 'grid-outline'}
                size={18}
                color={COLORS.primaryDark}
              />
            </View>
            <View style={styles.flex}>
              <Text style={styles.quickTitle}>
                Ver todo {esServicio ? 'servicios' : 'productos'}
              </Text>
              {totalRaiz > 0 ? (
                <Text style={styles.quickSub}>{totalRaiz} publicaciones</Text>
              ) : null}
            </View>
            <Ionicons name="chevron-forward" size={16} color="#BBBBBB" />
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.8}
            style={styles.offerChip}
            onPress={() =>
              onOpenCatalog?.({
                oferta: true,
                estado: esServicio ? 'servicio' : 'producto',
              })
            }
            accessibilityRole="button"
          >
            <Ionicons name="pricetag-outline" size={16} color={COLORS.primaryDark} />
            <Text style={styles.offerChipText}>Ofertas</Text>
          </TouchableOpacity>
        </View>

        {cargando ? (
          <View style={styles.stateBox}>
            <ActivityIndicator color={COLORS.primary} />
            <Text style={styles.stateText}>Cargando categorías...</Text>
          </View>
        ) : error ? (
          <View style={styles.stateBox}>
            <Ionicons
              name="cloud-offline-outline"
              size={28}
              color={COLORS.accent}
            />
            <Text style={styles.stateTitle}>
              No pudimos cargar las categorías
            </Text>
            <Text style={styles.stateText}>{error}</Text>
            <TouchableOpacity
              style={styles.retryBtn}
              onPress={() => cargar(false)}
            >
              <Text style={styles.retryBtnText}>Reintentar</Text>
            </TouchableOpacity>
          </View>
        ) : categoriasNivel1.length === 0 ? (
          <View style={styles.stateBox}>
            <Ionicons
              name="albums-outline"
              size={28}
              color={COLORS.textTertiary}
            />
            <Text style={styles.stateTitle}>
              No hay categorías disponibles
            </Text>
            <Text style={styles.stateText}>
              Todavía no se han registrado categorías de{' '}
              {esServicio ? 'servicios' : 'productos'}.
            </Text>
          </View>
        ) : (
          <View style={styles.listCard}>
            {categoriasNivel1.map((cat, idx) => {
              const subs = hijosMap.get(cat.id) ?? [];
              const tieneSubs = subs.length > 0;
              const abierta = expandidaId === cat.id;
              const total = calcularTotalRama(cat.id, hijosMap, porId);
              const esUltima = idx === categoriasNivel1.length - 1;

              return (
                <View
                  key={cat.id}
                  style={[!esUltima && styles.rowDivider]}
                >
                  <TouchableOpacity
                    activeOpacity={0.7}
                    style={styles.catRow}
                    onPress={() => handleToggleExpandir(cat)}
                    accessibilityRole="button"
                  >
                    <View
                      style={[
                        styles.catIconBox,
                        abierta && styles.catIconBoxActive,
                      ]}
                    >
                      <Ionicons
                        name={iconoCategoria(cat.nombre, esServicio)}
                        size={19}
                        color={abierta ? COLORS.primaryDark : COLORS.iconInactive}
                      />
                    </View>

                    <View style={styles.catTextCol}>
                      <Text
                        style={[
                          styles.catName,
                          abierta && styles.catNameActive,
                        ]}
                        numberOfLines={2}
                      >
                        {cat.nombre}
                      </Text>
                      <Text style={styles.catMeta}>
                        {tieneSubs
                          ? `${subs.length} ${subs.length === 1 ? 'subcategoría' : 'subcategorías'}`
                          : 'Ver publicaciones'}
                        {total > 0 ? ` · ${total}` : ''}
                      </Text>
                    </View>

                    <Ionicons
                      name={
                        tieneSubs
                          ? abierta
                            ? 'chevron-up'
                            : 'chevron-down'
                          : 'chevron-forward'
                      }
                      size={18}
                      color={abierta ? COLORS.primaryDark : '#AAAAAA'}
                    />
                  </TouchableOpacity>

                  {abierta && (
                    <View style={styles.subList}>
                      <TouchableOpacity
                        activeOpacity={0.7}
                        style={styles.subAllRow}
                        onPress={() =>
                          onOpenCatalog?.({
                            categoria: String(cat.id),
                            estado: esServicio ? 'servicio' : 'producto',
                          })
                        }
                        accessibilityRole="button"
                      >
                        <Text style={styles.subAllText}>
                          Ver todo en {cat.nombre}
                        </Text>
                        <Ionicons
                          name="arrow-forward"
                          size={15}
                          color={COLORS.primaryDark}
                        />
                      </TouchableOpacity>

                      {subs.map((sub, sIdx) => {
                        const totalSub = calcularTotalRama(sub.id, hijosMap, porId);
                        const nietos = hijosMap.get(sub.id) ?? [];
                        const esUltimaSub = sIdx === subs.length - 1;
                        return (
                          <TouchableOpacity
                            key={sub.id}
                            activeOpacity={0.7}
                            style={[
                              styles.subRow,
                              !esUltimaSub && styles.subRowDivider,
                            ]}
                            onPress={() =>
                              onOpenCatalog?.({
                                categoria: String(sub.id),
                                estado: esServicio ? 'servicio' : 'producto',
                              })
                            }
                            accessibilityRole="button"
                          >
                            <View style={styles.flex}>
                              <Text style={styles.subName} numberOfLines={2}>
                                {sub.nombre}
                              </Text>
                              {nietos.length > 0 ? (
                                <Text style={styles.subHint} numberOfLines={1}>
                                  {nietos.map((n) => n.nombre).join(' · ')}
                                </Text>
                              ) : null}
                            </View>
                            <View style={styles.subRight}>
                              {totalSub > 0 ? (
                                <Text style={styles.subCount}>{totalSub}</Text>
                              ) : null}
                              <Ionicons
                                name="chevron-forward"
                                size={15}
                                color="#BBBBBB"
                              />
                            </View>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  )}
                </View>
              );
            })}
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
  flex: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 28,
  },
  headingWrap: {
    marginBottom: 12,
  },
  title: {
    fontSize: 21,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  subtitle: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  tabsRow: {
    flexDirection: 'row',
    backgroundColor: COLORS.white,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 3,
    gap: 4,
    marginBottom: 12,
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: 7,
  },
  tabBtnActive: {
    backgroundColor: COLORS.accentSoft,
  },
  tabText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  tabTextActive: {
    color: COLORS.primaryDark,
  },
  quickRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  quickCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 11,
    paddingVertical: 10,
    gap: 10,
  },
  quickIcon: {
    width: 34,
    height: 34,
    borderRadius: 8,
    backgroundColor: COLORS.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  quickSub: {
    fontSize: 11.5,
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  offerChip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: COLORS.accentSoft,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#F2C6C4',
    paddingHorizontal: 14,
  },
  offerChipText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  listCard: {
    backgroundColor: COLORS.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
  },
  rowDivider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.border,
  },
  catRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 13,
    paddingVertical: 13,
    gap: 12,
  },
  catIconBox: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  catIconBoxActive: {
    backgroundColor: COLORS.accentSoft,
  },
  catTextCol: {
    flex: 1,
  },
  catName: {
    fontSize: 14.5,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  catNameActive: {
    color: COLORS.primaryDark,
    fontWeight: '700',
  },
  catMeta: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  subList: {
    backgroundColor: '#FAFAFA',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.border,
    paddingHorizontal: 14,
  },
  subAllRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 11,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.border,
  },
  subAllText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  subRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 11,
    gap: 10,
  },
  subRowDivider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.border,
  },
  subName: {
    fontSize: 13.5,
    color: COLORS.textPrimary,
  },
  subHint: {
    fontSize: 11.5,
    color: COLORS.textTertiary,
    marginTop: 2,
  },
  subRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  subCount: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  stateBox: {
    backgroundColor: COLORS.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 24,
    alignItems: 'center',
    gap: 8,
  },
  stateTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
    textAlign: 'center',
  },
  stateText: {
    fontSize: 13,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
  },
  retryBtn: {
    marginTop: 6,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 8,
  },
  retryBtnText: {
    color: COLORS.white,
    fontSize: 13.5,
    fontWeight: '600',
  },
});
