import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from '../context/StoreContext';
import { listarCatalogo } from '../services/catalogService';
import { formatoCLP } from '../services/format';
import { crearCotizaciones } from '../services/quoteService';
import { COLORS } from '../theme/colors';

const LOGO = require('../../assets/logo.png');

const normalizar = (texto) =>
  String(texto ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

export default function NewQuoteScreen({
  initialItem = null,
  onBack,
  onSuccess,
  onNavigateAuth,
}) {
  const insets = useSafeAreaInsets();
  const {
    user,
    notifications,
    unreadNotificationsCount,
    markAllNotificationsRead,
    showToast,
  } = useStore();

  const [items, setItems] = useState(() =>
    initialItem
      ? [
          {
            clave: initialItem.clave || `${initialItem.tipo}-${initialItem.id}`,
            id: initialItem.id,
            tipo: initialItem.tipo === 'servicio' ? 'servicio' : 'producto',
            nombre: initialItem.nombre ?? '',
            categoria: initialItem.categoria ?? '',
            precio: Number(initialItem.precio) || 0,
            imagenUrl: initialItem.imagenUrl ?? null,
            cantidad: Math.max(1, Number(initialItem.cantidad) || 1),
          },
        ]
      : []
  );

  const [enviando, setEnviando] = useState(false);

  // Modal selector de productos/servicios reales del catálogo
  const [selectorVisible, setSelectorVisible] = useState(false);
  const [catalogo, setCatalogo] = useState([]);
  const [cargandoCatalogo, setCargandoCatalogo] = useState(false);
  const [errorCatalogo, setErrorCatalogo] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [filtroTipo, setFiltroTipo] = useState(''); // '' | 'producto' | 'servicio'

  // BACKEND: GET /api/catalogo al abrir el modal "+ Agregar otro producto o servicio"
  const cargarCatalogo = useCallback(async () => {
    setCargandoCatalogo(true);
    setErrorCatalogo('');
    try {
      const lista = await listarCatalogo();
      setCatalogo(lista);
    } catch (e) {
      setErrorCatalogo(e?.message || 'No pudimos cargar el catálogo.');
    } finally {
      setCargandoCatalogo(false);
    }
  }, []);

  useEffect(() => {
    if (selectorVisible && catalogo.length === 0 && !cargandoCatalogo) {
      cargarCatalogo();
    }
  }, [selectorVisible, catalogo.length, cargandoCatalogo, cargarCatalogo]);

  const clavesAgregadas = useMemo(
    () => new Set(items.map((i) => i.clave)),
    [items]
  );

  const resultadosCatalogo = useMemo(() => {
    const q = normalizar(busqueda.trim());
    return catalogo
      .filter((c) => {
        if (filtroTipo && c.tipo !== filtroTipo) return false;
        if (!q) return true;
        return (
          normalizar(c.nombre).includes(q) ||
          normalizar(c.categoria).includes(q) ||
          normalizar(c.sku).includes(q) ||
          normalizar(c.codigo).includes(q)
        );
      })
      .slice(0, 40);
  }, [catalogo, busqueda, filtroTipo]);

  const totalReferencial = useMemo(
    () => items.reduce((acc, i) => acc + (Number(i.precio) || 0) * i.cantidad, 0),
    [items]
  );

  const cambiarCantidad = (clave, delta) => {
    setItems((actuales) =>
      actuales.map((i) =>
        i.clave === clave ? { ...i, cantidad: Math.max(1, i.cantidad + delta) } : i
      )
    );
  };

  const eliminarItem = (clave) => {
    setItems((actuales) => actuales.filter((i) => i.clave !== clave));
  };

  const agregarItem = (c) => {
    if (clavesAgregadas.has(c.clave)) return;
    setItems((actuales) => [
      ...actuales,
      {
        clave: c.clave,
        id: c.id,
        tipo: c.tipo === 'servicio' ? 'servicio' : 'producto',
        nombre: c.nombre ?? '',
        categoria: c.categoria ?? '',
        precio: Number(c.precio) || 0,
        imagenUrl: c.imagenUrl ?? null,
        cantidad: 1,
      },
    ]);
    setSelectorVisible(false);
    setBusqueda('');
    showToast('Ítem agregado a la cotización.', 'info');
  };

  // BACKEND: POST /api/cotizaciones (crea una cotización por vendedor involucrado)
  const handleEnviar = async () => {
    if (items.length === 0 || enviando) return;
    if (!user) {
      showToast('Inicia sesión para solicitar una cotización.', 'info');
      onNavigateAuth?.();
      return;
    }

    setEnviando(true);
    try {
      const { ids } = await crearCotizaciones(items);
      showToast(
        ids.length > 1
          ? `Se crearon ${ids.length} cotizaciones, una por cada emprendedor.`
          : 'Cotización solicitada correctamente.',
        'success'
      );
      onSuccess?.(ids);
    } catch (e) {
      showToast(e?.message || 'No se pudo enviar la solicitud.', 'error');
      setEnviando(false);
    }
  };

  const handleNotificationsPress = async () => {
    if (!user) {
      showToast('Inicia sesión para ver tus notificaciones', 'info');
      onNavigateAuth?.();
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
      {/* Cabecera roja superior */}
      <View
        style={[
          styles.header,
          { paddingTop: Math.max(insets.top, 10) + 8 },
        ]}
      >
        <View style={styles.headerLeft}>
          <TouchableOpacity
            onPress={onBack}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            style={styles.headerBack}
            accessibilityRole="button"
            accessibilityLabel="Volver"
          >
            <Ionicons name="arrow-back" size={23} color={COLORS.white} />
          </TouchableOpacity>
          <Image source={LOGO} style={styles.logo} resizeMode="contain" />
          <Text style={styles.brandName}>Ahorraton</Text>
        </View>

        <TouchableOpacity
          style={styles.bellBtn}
          activeOpacity={0.75}
          onPress={handleNotificationsPress}
          accessibilityRole="button"
          accessibilityLabel="Notificaciones"
        >
          <Ionicons name="notifications-outline" size={22} color={COLORS.white} />
          {unreadNotificationsCount > 0 && (
            <View style={styles.notifBadge}>
              <Text style={styles.notifBadgeText}>
                {unreadNotificationsCount > 9 ? '9+' : unreadNotificationsCount}
              </Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.pageTitle}>Solicitar cotización</Text>
        <Text style={styles.pageSubtitle}>Valores vigentes por 15 días</Text>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Ítems seleccionados</Text>
          <Text style={styles.sectionMeta}>
            {items.length} {items.length === 1 ? 'tipo de ítem' : 'tipos de ítem'}
          </Text>
        </View>

        {items.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons
              name="document-text-outline"
              size={28}
              color={COLORS.textTertiary}
            />
            <Text style={styles.emptyText}>
              Todavía no hay ítems en esta solicitud. Agrega un producto o
              servicio del catálogo.
            </Text>
          </View>
        ) : (
          <View style={styles.itemsList}>
            {items.map((item) => {
              const esServicio = item.tipo === 'servicio';
              return (
                <View key={item.clave} style={styles.itemCard}>
                  <View style={styles.itemTop}>
                    <View style={styles.thumbBox}>
                      {item.imagenUrl ? (
                        <Image
                          source={{ uri: item.imagenUrl }}
                          style={styles.thumbImg}
                          resizeMode="cover"
                        />
                      ) : (
                        <Ionicons
                          name={esServicio ? 'construct-outline' : 'image-outline'}
                          size={22}
                          color="#9CA3AF"
                        />
                      )}
                    </View>

                    <View style={styles.itemInfo}>
                      <Text style={styles.itemName} numberOfLines={2}>
                        {item.nombre}
                      </Text>
                      <Text style={styles.itemCategory} numberOfLines={1}>
                        {item.categoria || (esServicio ? 'Servicio' : 'Producto')}
                      </Text>
                      <Text style={styles.itemPrice}>
                        {formatoCLP(item.precio)}{' '}
                        <Text style={styles.itemUnit}>
                          {esServicio ? 'por servicio' : 'un.'}
                        </Text>
                      </Text>
                    </View>

                    <TouchableOpacity
                      style={styles.trashBtn}
                      onPress={() => eliminarItem(item.clave)}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      accessibilityRole="button"
                      accessibilityLabel={`Quitar ${item.nombre}`}
                    >
                      <Ionicons
                        name="trash-outline"
                        size={19}
                        color={COLORS.primaryDark}
                      />
                    </TouchableOpacity>
                  </View>

                  <View style={styles.itemBottom}>
                    <Text style={styles.qtyLabel}>Cantidad</Text>
                    <View style={styles.stepper}>
                      <TouchableOpacity
                        style={styles.stepBtn}
                        onPress={() => cambiarCantidad(item.clave, -1)}
                        disabled={item.cantidad <= 1}
                        accessibilityRole="button"
                      >
                        <Ionicons
                          name="remove"
                          size={17}
                          color={
                            item.cantidad <= 1 ? '#CCCCCC' : COLORS.primaryDark
                          }
                        />
                      </TouchableOpacity>
                      <Text style={styles.stepValue}>{item.cantidad}</Text>
                      <TouchableOpacity
                        style={styles.stepBtn}
                        onPress={() => cambiarCantidad(item.clave, 1)}
                        accessibilityRole="button"
                      >
                        <Ionicons name="add" size={17} color={COLORS.primaryDark} />
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              );
            })}
          </View>
        )}

        {/* Botón + Agregar otro producto o servicio */}
        <TouchableOpacity
          activeOpacity={0.8}
          style={styles.addMoreBtn}
          onPress={() => setSelectorVisible(true)}
          accessibilityRole="button"
        >
          <Ionicons name="add" size={18} color={COLORS.primaryDark} />
          <Text style={styles.addMoreText}>
            Agregar otro producto o servicio
          </Text>
        </TouchableOpacity>

        {/* Tarjeta resumen */}
        <View style={styles.summaryCard}>
          <View style={styles.summaryTop}>
            <Text style={styles.summaryLabel}>Valor referencial total</Text>
            <Text style={styles.summaryTotal}>
              {formatoCLP(totalReferencial)}
            </Text>
          </View>
          <Text style={styles.summaryNote}>
            Sujeto a confirmación del emprendedor. Vigencia: 15 días desde la
            respuesta.
          </Text>
        </View>

        {/* Aviso de plazos */}
        <View style={styles.termsBox}>
          <Ionicons
            name="information-circle-outline"
            size={18}
            color="#B45309"
            style={styles.termsIcon}
          />
          <View style={styles.flex}>
            <Text style={styles.termsTitle}>Plazos de la cotización</Text>
            <Text style={styles.termsText}>
              El emprendedor tiene 48 h para responder. Después de 15 días el
              precio se puede ajustar cada semana. La solicitud se elimina
              automáticamente a los 45 días.
            </Text>
          </View>
        </View>
      </ScrollView>

      {/* Pie fijo */}
      <View style={styles.footer}>
        <TouchableOpacity
          activeOpacity={0.75}
          style={styles.cancelBtn}
          onPress={onBack}
          disabled={enviando}
          accessibilityRole="button"
        >
          <Text style={styles.cancelBtnText}>Cancelar</Text>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.85}
          style={[
            styles.submitBtn,
            (items.length === 0 || enviando) && styles.btnDisabled,
          ]}
          onPress={handleEnviar}
          disabled={items.length === 0 || enviando}
          accessibilityRole="button"
        >
          {enviando ? (
            <ActivityIndicator size="small" color={COLORS.white} />
          ) : (
            <Text style={styles.submitBtnText}>
              Enviar solicitud de cotización
            </Text>
          )}
        </TouchableOpacity>
      </View>

      {/* Modal: Agregar otro producto o servicio desde GET /api/catalogo */}
      <Modal
        visible={selectorVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setSelectorVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalSheet,
              { paddingBottom: Math.max(insets.bottom, 14) },
            ]}
          >
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Agregar al pedido</Text>
              <TouchableOpacity
                onPress={() => setSelectorVisible(false)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Ionicons name="close" size={22} color={COLORS.textPrimary} />
              </TouchableOpacity>
            </View>

            <View style={styles.modalSearchBox}>
              <Ionicons
                name="search-outline"
                size={17}
                color={COLORS.textSecondary}
              />
              <TextInput
                style={styles.modalSearchInput}
                value={busqueda}
                onChangeText={setBusqueda}
                placeholder="Buscar producto o servicio..."
                placeholderTextColor={COLORS.textTertiary}
                autoCorrect={false}
              />
            </View>

            <View style={styles.filterRow}>
              {[
                { value: '', label: 'Todos' },
                { value: 'producto', label: 'Productos' },
                { value: 'servicio', label: 'Servicios' },
              ].map((t) => {
                const active = filtroTipo === t.value;
                return (
                  <TouchableOpacity
                    key={t.value || 'todos'}
                    style={[
                      styles.filterChip,
                      active && styles.filterChipActive,
                    ]}
                    onPress={() => setFiltroTipo(t.value)}
                  >
                    <Text
                      style={[
                        styles.filterChipText,
                        active && styles.filterChipTextActive,
                      ]}
                    >
                      {t.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {cargandoCatalogo ? (
              <View style={styles.modalState}>
                <ActivityIndicator color={COLORS.primary} />
                <Text style={styles.stateText}>Cargando catálogo...</Text>
              </View>
            ) : errorCatalogo ? (
              <View style={styles.modalState}>
                <Text style={styles.modalErrorText}>{errorCatalogo}</Text>
                <TouchableOpacity
                  style={styles.retryBtn}
                  onPress={cargarCatalogo}
                >
                  <Text style={styles.retryBtnText}>Reintentar</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <ScrollView
                style={styles.modalList}
                keyboardShouldPersistTaps="handled"
              >
                {resultadosCatalogo.length === 0 ? (
                  <Text style={styles.modalEmptyText}>
                    No se encontraron ítems.
                  </Text>
                ) : (
                  resultadosCatalogo.map((c) => {
                    const yaEsta = clavesAgregadas.has(c.clave);
                    return (
                      <TouchableOpacity
                        key={c.clave}
                        activeOpacity={0.75}
                        style={[
                          styles.pickRow,
                          yaEsta && styles.pickRowDisabled,
                        ]}
                        disabled={yaEsta}
                        onPress={() => agregarItem(c)}
                      >
                        <View style={styles.pickThumb}>
                          {c.imagenUrl ? (
                            <Image
                              source={{ uri: c.imagenUrl }}
                              style={styles.thumbImg}
                              resizeMode="cover"
                            />
                          ) : (
                            <Ionicons
                              name={
                                c.tipo === 'servicio'
                                  ? 'construct-outline'
                                  : 'image-outline'
                              }
                              size={18}
                              color="#9CA3AF"
                            />
                          )}
                        </View>
                        <View style={styles.flex}>
                          <Text style={styles.pickTitle} numberOfLines={1}>
                            {c.nombre}
                          </Text>
                          <Text style={styles.pickSub} numberOfLines={1}>
                            {c.categoria ||
                              (c.tipo === 'servicio' ? 'Servicio' : 'Producto')}
                            {c.precio != null ? ` · ${formatoCLP(c.precio)}` : ''}
                          </Text>
                        </View>
                        <Text
                          style={[
                            styles.pickAction,
                            yaEsta && styles.pickActionDone,
                          ]}
                        >
                          {yaEsta ? 'Agregado' : 'Agregar'}
                        </Text>
                      </TouchableOpacity>
                    );
                  })
                )}
              </ScrollView>
            )}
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
  header: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 14,
    paddingBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerBack: {
    marginRight: 2,
  },
  logo: {
    width: 28,
    height: 28,
  },
  brandName: {
    fontSize: 19,
    fontWeight: '800',
    color: COLORS.white,
    letterSpacing: -0.3,
  },
  bellBtn: {
    padding: 4,
    position: 'relative',
  },
  notifBadge: {
    position: 'absolute',
    top: -1,
    right: -1,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: COLORS.primaryDark,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  notifBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.white,
  },
  scrollContent: {
    paddingHorizontal: 14,
    paddingTop: 16,
    paddingBottom: 24,
  },
  pageTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  pageSubtitle: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 2,
    marginBottom: 16,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 15.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  sectionMeta: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
  },
  emptyCard: {
    backgroundColor: COLORS.white,
    borderRadius: 12,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#D1D5DB',
    padding: 20,
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  emptyText: {
    fontSize: 13,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 19,
  },
  itemsList: {
    gap: 10,
    marginBottom: 12,
  },
  itemCard: {
    backgroundColor: COLORS.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 12,
  },
  itemTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 11,
  },
  thumbBox: {
    width: 58,
    height: 58,
    borderRadius: 8,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  thumbImg: {
    width: '100%',
    height: '100%',
  },
  itemInfo: {
    flex: 1,
  },
  itemName: {
    fontSize: 14.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
    lineHeight: 19,
  },
  itemCategory: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  itemPrice: {
    fontSize: 14.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginTop: 4,
  },
  itemUnit: {
    fontSize: 12.5,
    fontWeight: '400',
    color: COLORS.textSecondary,
  },
  trashBtn: {
    padding: 4,
  },
  itemBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.border,
  },
  qtyLabel: {
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    backgroundColor: COLORS.white,
    height: 36,
  },
  stepBtn: {
    width: 36,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepValue: {
    minWidth: 28,
    textAlign: 'center',
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  addMoreBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.white,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    height: 44,
    marginBottom: 12,
  },
  addMoreText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  summaryCard: {
    backgroundColor: COLORS.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    marginBottom: 12,
  },
  summaryTop: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 10,
  },
  summaryLabel: {
    fontSize: 14.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  summaryTotal: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  summaryNote: {
    fontSize: 12,
    color: COLORS.textSecondary,
    lineHeight: 17,
    marginTop: 6,
  },
  termsBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
    backgroundColor: '#FFF4E5',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#FDE6C4',
    padding: 12,
  },
  termsIcon: {
    marginTop: 1,
  },
  termsTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#B45309',
    marginBottom: 3,
  },
  termsText: {
    fontSize: 12,
    color: '#78350F',
    lineHeight: 17,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    backgroundColor: COLORS.white,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  cancelBtn: {
    height: 44,
    paddingHorizontal: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  submitBtn: {
    flex: 1,
    height: 44,
    borderRadius: 8,
    backgroundColor: COLORS.primaryDark,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  submitBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.white,
  },
  btnDisabled: {
    opacity: 0.5,
  },
  // Modal selector
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: COLORS.white,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    padding: 16,
    maxHeight: '82%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  modalSearchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 42,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
    paddingHorizontal: 11,
    marginBottom: 10,
  },
  modalSearchInput: {
    flex: 1,
    fontSize: 14,
    color: COLORS.textPrimary,
    paddingVertical: 0,
  },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
  },
  filterChipActive: {
    backgroundColor: COLORS.accentSoft,
    borderColor: '#F2C6C4',
  },
  filterChipText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  filterChipTextActive: {
    color: COLORS.primaryDark,
  },
  modalState: {
    paddingVertical: 28,
    alignItems: 'center',
    gap: 8,
  },
  stateText: {
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  modalErrorText: {
    fontSize: 13,
    color: COLORS.primaryDark,
    textAlign: 'center',
  },
  retryBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  retryBtnText: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: '600',
  },
  modalList: {
    maxHeight: 360,
  },
  modalEmptyText: {
    fontSize: 13,
    color: COLORS.textSecondary,
    textAlign: 'center',
    paddingVertical: 20,
  },
  pickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.border,
  },
  pickRowDisabled: {
    opacity: 0.55,
  },
  pickThumb: {
    width: 42,
    height: 42,
    borderRadius: 7,
    backgroundColor: COLORS.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  pickTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  pickSub: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  pickAction: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  pickActionDone: {
    color: COLORS.textTertiary,
  },
});
