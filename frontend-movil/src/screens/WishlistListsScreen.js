import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import HomeHeader from '../components/HomeHeader';
import { useStore } from '../context/StoreContext';
import { listarCatalogo } from '../services/catalogService';
import { formatoCLP } from '../services/format';
import {
  actualizarListaDeseos,
  crearListaDeseos,
  eliminarListaDeseos,
  listarListasDeseos,
} from '../services/wishlistService';
import { COLORS } from '../theme/colors';

const MAX_NOMBRE = 50;
const MAX_DESCRIPCION = 150;
const MAX_RESULTADOS_PICKER = 25;

const normalizar = (texto) =>
  String(texto ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

export default function WishlistListsScreen({ onOpenList, onNavigateTab, onOpenCatalog }) {
  const { user, showToast, unreadNotificationsCount, refreshUserData } = useStore();
  const [listas, setListas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [recarga, setRecarga] = useState(0);

  // Modal de crear / editar
  const [creando, setCreando] = useState(false);
  const [listaEditando, setListaEditando] = useState(null);
  const [listaEliminando, setListaEliminando] = useState(null);
  const [nombre, setNombre] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [publica, setPublica] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [formError, setFormError] = useState('');

  // Selector obligatorio de primer producto/servicio al crear lista
  const [catalogo, setCatalogo] = useState([]);
  const [cargandoCatalogo, setCargandoCatalogo] = useState(false);
  const [errorCatalogo, setErrorCatalogo] = useState('');
  const [busquedaItem, setBusquedaItem] = useState('');
  const [itemSeleccionado, setItemSeleccionado] = useState(null);

  const [busqueda, setBusqueda] = useState('');

  const modalVisible = creando || Boolean(listaEditando);

  const cargar = useCallback(async () => {
    if (!user) {
      setListas([]);
      setError('');
      setCargando(false);
      return;
    }
    setCargando(true);
    setError('');
    try {
      const datos = await listarListasDeseos();
      setListas(datos);
    } catch (e) {
      if (!e.sesionCerrada) setError(e.message || 'No pudimos cargar tus listas.');
    } finally {
      setCargando(false);
    }
  }, [user, recarga]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const cargarCatalogoPicker = useCallback(async () => {
    setCargandoCatalogo(true);
    setErrorCatalogo('');
    try {
      // BACKEND: GET /api/catalogo para elegir el primer ítem obligatorio de la lista
      const datos = await listarCatalogo();
      setCatalogo(datos);
    } catch (e) {
      setErrorCatalogo(e?.message || 'No pudimos cargar los productos y servicios.');
    } finally {
      setCargandoCatalogo(false);
    }
  }, []);

  const abrirCrear = () => {
    if (!user) {
      showToast('Inicia sesión para crear una lista de deseos', 'info');
      onNavigateTab?.('mas', { openAuth: true });
      return;
    }
    setListaEditando(null);
    setCreando(true);
    setNombre('');
    setDescripcion('');
    setPublica(false);
    setItemSeleccionado(null);
    setBusquedaItem('');
    setFormError('');
    if (catalogo.length === 0) cargarCatalogoPicker();
  };

  const abrirEditar = (lista) => {
    setCreando(false);
    setListaEditando(lista);
    setNombre(lista.nombre ?? '');
    setDescripcion(lista.descripcion ?? '');
    setPublica(Boolean(lista.publica));
    setFormError('');
  };

  const cerrarModalForm = () => {
    if (guardando) return;
    setCreando(false);
    setListaEditando(null);
    setFormError('');
  };

  const resultadosPicker = useMemo(() => {
    const q = normalizar(busquedaItem.trim());
    if (!q) return catalogo;
    return catalogo.filter((item) => {
      const texto = `${item.nombre} ${item.sku} ${item.codigo} ${item.categoria} ${item.tipo}`;
      return normalizar(texto).includes(q);
    });
  }, [catalogo, busquedaItem]);

  const visiblesPicker = useMemo(
    () => resultadosPicker.slice(0, MAX_RESULTADOS_PICKER),
    [resultadosPicker]
  );

  const guardarFormulario = async () => {
    const limpio = nombre.trim();
    if (!limpio) {
      setFormError('Escribe un nombre para la lista.');
      return;
    }

    const repetida = listas.some(
      (l) =>
        (!listaEditando || String(l.id) !== String(listaEditando.id)) &&
        l.nombre?.trim().toLowerCase() === limpio.toLowerCase()
    );
    if (repetida) {
      setFormError('Ya tienes una lista con ese nombre.');
      return;
    }

    if (creando && !itemSeleccionado) {
      setFormError('Selecciona al menos un producto o servicio para crear la lista.');
      return;
    }

    setFormError('');
    setGuardando(true);
    try {
      if (creando) {
        // BACKEND: POST /api/wishlist/listas (crea la lista junto con su primer ítem obligatorio)
        const nueva = await crearListaDeseos({
          nombre: limpio,
          descripcion: descripcion.trim(),
          publica,
          tipo: itemSeleccionado.tipo,
          id: itemSeleccionado.id,
        });
        const listaCreada = nueva?.id != null
          ? nueva
          : {
              id: Date.now(),
              nombre: limpio,
              descripcion: descripcion.trim(),
              publica,
              cantidad: 1,
            };
        setListas((actuales) => [...actuales, listaCreada]);
        await refreshUserData();
        setCreando(false);
        showToast('Lista creada correctamente', 'success');
      } else {
        // BACKEND: PUT /api/wishlist/listas/{id}
        const actualizada = await actualizarListaDeseos(listaEditando.id, {
          nombre: limpio,
          descripcion: descripcion.trim(),
          publica,
        });
        setListas((actuales) =>
          actuales.map((l) =>
            String(l.id) === String(listaEditando.id)
              ? {
                  ...l,
                  ...(actualizada ?? {}),
                  nombre: actualizada?.nombre ?? limpio,
                  descripcion: actualizada?.descripcion ?? descripcion.trim(),
                  publica: actualizada?.publica ?? publica,
                }
              : l
          )
        );
        setListaEditando(null);
        showToast('Lista actualizada correctamente', 'success');
      }
    } catch (e) {
      setFormError(e?.message || (creando ? 'No se pudo crear la lista.' : 'No se pudo actualizar la lista.'));
    } finally {
      setGuardando(false);
    }
  };

  const confirmarEliminar = async () => {
    if (!listaEliminando) return;
    try {
      await eliminarListaDeseos(listaEliminando.id);
      setListas((actuales) => actuales.filter((l) => String(l.id) !== String(listaEliminando.id)));
      await refreshUserData();
      showToast('Lista eliminada correctamente', 'delete');
    } catch (e) {
      showToast(e.message || 'No se pudo eliminar la lista.', 'error');
    } finally {
      setListaEliminando(null);
    }
  };

  const enviarBusqueda = () => {
    if (busqueda.trim()) onOpenCatalog?.({ q: busqueda.trim() });
  };

  return (
    <View style={styles.screen}>
      <HomeHeader
        searchValue={busqueda}
        onSearchChange={setBusqueda}
        onSearchSubmit={enviarBusqueda}
        onNotificationsPress={undefined}
        unreadCount={unreadNotificationsCount}
      />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.headerRow}>
          <View style={styles.headerText}>
            <Text style={styles.title}>Mis listas de deseos</Text>
            <Text style={styles.subtitle}>Guarda y organiza lo que más te gusta</Text>
          </View>
          {user && (
            <TouchableOpacity
              activeOpacity={0.85}
              style={styles.addFabInline}
              onPress={abrirCrear}
              accessibilityRole="button"
              accessibilityLabel="Crear nueva lista de deseos"
            >
              <Ionicons name="add" size={24} color={COLORS.white} />
            </TouchableOpacity>
          )}
        </View>

        {!user ? (
          <View style={styles.stateBox}>
            <Ionicons name="heart-outline" size={42} color={COLORS.primary} />
            <Text style={styles.stateTitle}>Inicia sesión para ver tus listas</Text>
            <Text style={styles.stateText}>Tus productos y servicios guardados aparecen aquí cuando entras a tu cuenta.</Text>
            <TouchableOpacity style={styles.primaryButton} onPress={() => onNavigateTab?.('mas', { openAuth: true })}>
              <Text style={styles.primaryButtonText}>Iniciar sesión</Text>
            </TouchableOpacity>
          </View>
        ) : cargando ? (
          <View style={styles.stateBox}>
            <ActivityIndicator color={COLORS.primary} />
            <Text style={styles.stateText}>Cargando tus listas...</Text>
          </View>
        ) : error ? (
          <View style={styles.stateBox}>
            <Ionicons name="alert-circle-outline" size={36} color={COLORS.primary} />
            <Text style={styles.stateTitle}>No pudimos cargar tus listas</Text>
            <Text style={styles.stateText}>{error}</Text>
            <TouchableOpacity style={styles.primaryButton} onPress={() => setRecarga((n) => n + 1)}>
              <Text style={styles.primaryButtonText}>Reintentar</Text>
            </TouchableOpacity>
          </View>
        ) : listas.length === 0 ? (
          <View style={styles.stateBox}>
            <Ionicons name="heart-outline" size={42} color={COLORS.primary} />
            <Text style={styles.stateTitle}>Todavía no tienes listas de deseos</Text>
            <Text style={styles.stateText}>Crea una lista eligiendo tu primer producto o servicio, o toca el corazón en el catálogo.</Text>
            <TouchableOpacity style={styles.primaryButton} onPress={abrirCrear}>
              <Text style={styles.primaryButtonText}>+ Crear lista</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.list}>
            {listas.map((lista) => (
              <View key={String(lista.id)} style={styles.card}>
                <TouchableOpacity style={styles.cardOpen} activeOpacity={0.75} onPress={() => onOpenList?.(lista.id)} accessibilityRole="button">
                  <View style={styles.heartIcon}>
                    <Ionicons name="heart-outline" size={29} color={COLORS.primary} />
                  </View>
                  <View style={styles.cardInfo}>
                    <Text style={styles.cardTitle}>{lista.nombre}</Text>
                    <Text style={styles.cardCount}>
                      {lista.cantidad ?? 0} {Number(lista.cantidad) === 1 ? 'producto guardado' : 'productos guardados'}
                    </Text>
                  </View>
                </TouchableOpacity>
                <View style={styles.actions}>
                  <TouchableOpacity style={styles.editButton} onPress={() => abrirEditar(lista)}>
                    <Text style={styles.editText}>Editar</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.deleteButton} onPress={() => setListaEliminando(lista)}>
                    <Text style={styles.deleteText}>Eliminar</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      {/* Modal: crear o editar lista */}
      <Modal visible={modalVisible} transparent animationType="slide" onRequestClose={cerrarModalForm}>
        <KeyboardAvoidingView
          style={styles.modalBackdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.modalCard}>
            <View style={styles.modalHeading}>
              <Text style={styles.modalTitle}>
                {creando ? 'Nueva lista de deseos' : 'Editar lista de deseos'}
              </Text>
              <TouchableOpacity onPress={cerrarModalForm} disabled={guardando} accessibilityLabel="Cerrar">
                <Ionicons name="close" size={23} color={COLORS.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.modalScrollContent}
            >
              <Text style={styles.fieldLabel}>Nombre de la lista *</Text>
              <TextInput
                value={nombre}
                onChangeText={(t) => {
                  setNombre(t);
                  if (formError) setFormError('');
                }}
                maxLength={MAX_NOMBRE}
                style={styles.input}
                placeholder="Ej: Mis favoritos del mes"
                placeholderTextColor={COLORS.textTertiary}
              />
              <Text style={styles.counter}>{nombre.length}/{MAX_NOMBRE}</Text>

              <Text style={styles.fieldLabel}>Descripción (opcional)</Text>
              <TextInput
                value={descripcion}
                onChangeText={setDescripcion}
                maxLength={MAX_DESCRIPCION}
                style={[styles.input, styles.multiline]}
                multiline
                textAlignVertical="top"
                placeholder="Descripción"
                placeholderTextColor={COLORS.textTertiary}
              />
              <Text style={styles.counter}>{descripcion.length}/{MAX_DESCRIPCION}</Text>

              <Text style={styles.fieldLabel}>¿Quién puede ver esta lista?</Text>
              <TouchableOpacity style={styles.radioRow} onPress={() => setPublica(false)}>
                <Ionicons name={publica ? 'radio-button-off' : 'radio-button-on'} size={21} color={COLORS.primary} />
                <View style={styles.flex}>
                  <Text style={styles.radioTitle}>Privada</Text>
                  <Text style={styles.radioHint}>Solo tú puedes verla.</Text>
                </View>
              </TouchableOpacity>
              <TouchableOpacity style={styles.radioRow} onPress={() => setPublica(true)}>
                <Ionicons name={publica ? 'radio-button-on' : 'radio-button-off'} size={21} color={COLORS.primary} />
                <View style={styles.flex}>
                  <Text style={styles.radioTitle}>Pública</Text>
                  <Text style={styles.radioHint}>Cualquier persona con el enlace puede verla.</Text>
                </View>
              </TouchableOpacity>

              {creando && (
                <View style={styles.pickerSection}>
                  <Text style={styles.fieldLabel}>Primer producto o servicio *</Text>
                  <Text style={styles.pickerHint}>
                    Obligatorio: elige al menos uno para crear la lista.
                  </Text>

                  {itemSeleccionado && (
                    <View style={styles.selectedPill}>
                      <Ionicons name="checkmark-circle" size={18} color={COLORS.primary} />
                      <Text style={styles.selectedPillText} numberOfLines={1}>
                        {itemSeleccionado.nombre}
                      </Text>
                      <TouchableOpacity
                        onPress={() => setItemSeleccionado(null)}
                        hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                        accessibilityLabel="Quitar selección"
                      >
                        <Ionicons name="close-circle" size={18} color={COLORS.textSecondary} />
                      </TouchableOpacity>
                    </View>
                  )}

                  <View style={styles.pickerSearchWrap}>
                    <Ionicons name="search-outline" size={17} color={COLORS.textTertiary} />
                    <TextInput
                      value={busquedaItem}
                      onChangeText={setBusquedaItem}
                      style={styles.pickerSearchInput}
                      placeholder="Buscar producto o servicio..."
                      placeholderTextColor={COLORS.textTertiary}
                      autoCorrect={false}
                    />
                    {busquedaItem.length > 0 && (
                      <TouchableOpacity onPress={() => setBusquedaItem('')} accessibilityLabel="Limpiar búsqueda">
                        <Ionicons name="close-circle" size={17} color={COLORS.textTertiary} />
                      </TouchableOpacity>
                    )}
                  </View>

                  {cargandoCatalogo ? (
                    <View style={styles.pickerState}>
                      <ActivityIndicator color={COLORS.primary} size="small" />
                      <Text style={styles.pickerStateText}>Cargando catálogo...</Text>
                    </View>
                  ) : errorCatalogo ? (
                    <View style={styles.pickerState}>
                      <Text style={styles.pickerErrorText}>{errorCatalogo}</Text>
                      <TouchableOpacity style={styles.retryLinkBtn} onPress={cargarCatalogoPicker}>
                        <Text style={styles.retryLinkText}>Reintentar</Text>
                      </TouchableOpacity>
                    </View>
                  ) : visiblesPicker.length === 0 ? (
                    <View style={styles.pickerState}>
                      <Text style={styles.pickerStateText}>No hay resultados para «{busquedaItem.trim()}».</Text>
                    </View>
                  ) : (
                    <View style={styles.pickerList}>
                      {visiblesPicker.map((item) => {
                        const seleccionado = itemSeleccionado?.clave === item.clave;
                        return (
                          <TouchableOpacity
                            key={item.clave}
                            activeOpacity={0.75}
                            style={[styles.pickerRow, seleccionado && styles.pickerRowSelected]}
                            onPress={() => {
                              setItemSeleccionado(item);
                              if (formError) setFormError('');
                            }}
                            accessibilityRole="button"
                            accessibilityState={{ selected: seleccionado }}
                          >
                            <View style={styles.pickerThumb}>
                              {item.imagenUrl ? (
                                <Image source={{ uri: item.imagenUrl }} style={styles.pickerImg} resizeMode="cover" />
                              ) : (
                                <Ionicons
                                  name={item.tipo === 'servicio' ? 'construct-outline' : 'cube-outline'}
                                  size={20}
                                  color={COLORS.textTertiary}
                                />
                              )}
                            </View>
                            <View style={styles.pickerInfo}>
                              <Text style={styles.pickerName} numberOfLines={1}>{item.nombre}</Text>
                              <Text style={styles.pickerMeta} numberOfLines={1}>
                                {item.tipo === 'servicio' ? 'Servicio' : 'Producto'}
                                {item.precio != null ? ` · ${formatoCLP(item.precio)}` : ' · Consultar'}
                              </Text>
                            </View>
                            <Ionicons
                              name={seleccionado ? 'checkmark-circle' : 'ellipse-outline'}
                              size={21}
                              color={seleccionado ? COLORS.primary : COLORS.border}
                            />
                          </TouchableOpacity>
                        );
                      })}
                      {resultadosPicker.length > MAX_RESULTADOS_PICKER && (
                        <Text style={styles.pickerMoreHint}>
                          Mostrando {MAX_RESULTADOS_PICKER} de {resultadosPicker.length}. Escribe para filtrar más.
                        </Text>
                      )}
                    </View>
                  )}
                </View>
              )}

              {formError ? <Text style={styles.formError}>{formError}</Text> : null}
            </ScrollView>

            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelButton} onPress={cerrarModalForm} disabled={guardando}>
                <Text style={styles.cancelText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.primaryButton, guardando && styles.disabled]}
                onPress={guardarFormulario}
                disabled={guardando}
              >
                <Text style={styles.primaryButtonText}>
                  {guardando ? 'Guardando...' : creando ? 'Crear lista' : 'Guardar cambios'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <Modal visible={Boolean(listaEliminando)} transparent animationType="fade" onRequestClose={() => setListaEliminando(null)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.confirmCard}>
            <Text style={styles.modalTitle}>Eliminar lista</Text>
            <Text style={styles.confirmText}>
              ¿Seguro que quieres eliminar «{listaEliminando?.nombre ?? ''}»? También se quitarán los elementos guardados en ella. Esta acción no se puede deshacer.
            </Text>
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelButton} onPress={() => setListaEliminando(null)}>
                <Text style={styles.cancelText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.dangerButton} onPress={confirmarEliminar}>
                <Text style={styles.primaryButtonText}>Eliminar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.white },
  flex: { flex: 1 },
  content: { paddingHorizontal: 16, paddingTop: 20, paddingBottom: 28 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 20,
  },
  headerText: { flex: 1 },
  title: { fontSize: 24, lineHeight: 30, fontWeight: '800', color: '#24212A' },
  subtitle: { fontSize: 15, color: '#77727D', marginTop: 4 },
  addFabInline: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: { gap: 17 },
  card: { backgroundColor: COLORS.white, borderWidth: 1.5, borderColor: '#E7E3E9', borderRadius: 20, padding: 15, gap: 15 },
  cardOpen: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 62 },
  heartIcon: { width: 42, height: 64, borderRadius: 17, backgroundColor: '#FFF0F0', alignItems: 'center', justifyContent: 'center' },
  cardInfo: { flex: 1 },
  cardTitle: { color: '#292630', fontSize: 18, fontWeight: '700' },
  cardCount: { color: '#77727D', fontSize: 14, marginTop: 4 },
  actions: { flexDirection: 'row', gap: 11 },
  editButton: { flex: 1, height: 44, borderRadius: 14, backgroundColor: '#F5F3F5', alignItems: 'center', justifyContent: 'center' },
  editText: { color: '#4A4650', fontSize: 15, fontWeight: '600' },
  deleteButton: { flex: 1, height: 44, borderRadius: 14, borderWidth: 1.3, borderColor: '#F3CDCD', alignItems: 'center', justifyContent: 'center' },
  deleteText: { color: COLORS.primary, fontSize: 15, fontWeight: '600' },
  stateBox: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 22, paddingVertical: 48, gap: 10 },
  stateTitle: { color: COLORS.textPrimary, fontSize: 17, fontWeight: '700', textAlign: 'center' },
  stateText: { color: COLORS.textSecondary, fontSize: 14, lineHeight: 20, textAlign: 'center' },
  primaryButton: { backgroundColor: COLORS.primary, borderRadius: 10, paddingHorizontal: 18, minHeight: 42, alignItems: 'center', justifyContent: 'center' },
  primaryButtonText: { color: COLORS.white, fontWeight: '700', fontSize: 14 },
  disabled: { opacity: 0.6 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.42)', justifyContent: 'center', padding: 16 },
  modalCard: { backgroundColor: COLORS.white, borderRadius: 18, padding: 18, maxHeight: '90%' },
  modalScrollContent: { paddingBottom: 8 },
  confirmCard: { backgroundColor: COLORS.white, borderRadius: 18, padding: 22 },
  modalHeading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  modalTitle: { color: COLORS.textPrimary, fontSize: 19, fontWeight: '700' },
  fieldLabel: { color: COLORS.textPrimary, fontSize: 13, fontWeight: '700', marginBottom: 6, marginTop: 8 },
  input: { minHeight: 43, borderWidth: 1, borderColor: COLORS.border, borderRadius: 9, paddingHorizontal: 11, color: COLORS.textPrimary, fontSize: 14 },
  multiline: { minHeight: 68, paddingTop: 10 },
  counter: { textAlign: 'right', color: COLORS.textTertiary, fontSize: 11, marginTop: 3 },
  radioRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 },
  radioTitle: { color: COLORS.textPrimary, fontSize: 14, fontWeight: '600' },
  radioHint: { color: COLORS.textSecondary, fontSize: 12, marginTop: 1 },
  pickerSection: { marginTop: 10, borderTopWidth: 1, borderTopColor: COLORS.border, paddingTop: 6 },
  pickerHint: { fontSize: 12, color: COLORS.textSecondary, marginBottom: 8 },
  selectedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.accentSoft,
    borderWidth: 1,
    borderColor: '#F2C6C4',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
    marginBottom: 8,
  },
  selectedPillText: { flex: 1, fontSize: 13, fontWeight: '600', color: COLORS.primaryDark },
  pickerSearchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 9,
    paddingHorizontal: 10,
    minHeight: 40,
    marginBottom: 8,
    backgroundColor: '#FAFAFA',
  },
  pickerSearchInput: { flex: 1, fontSize: 13.5, color: COLORS.textPrimary, paddingVertical: 6 },
  pickerState: { alignItems: 'center', justifyContent: 'center', paddingVertical: 18, gap: 6 },
  pickerStateText: { fontSize: 12.5, color: COLORS.textSecondary, textAlign: 'center' },
  pickerErrorText: { fontSize: 12.5, color: COLORS.primaryDark, textAlign: 'center' },
  retryLinkBtn: { paddingVertical: 4, paddingHorizontal: 10 },
  retryLinkText: { fontSize: 13, fontWeight: '700', color: COLORS.primary },
  pickerList: { gap: 7 },
  pickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    padding: 8,
    backgroundColor: COLORS.white,
  },
  pickerRowSelected: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.accentSoft,
  },
  pickerThumb: {
    width: 40,
    height: 40,
    borderRadius: 8,
    backgroundColor: '#F4F4F5',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  pickerImg: { width: '100%', height: '100%' },
  pickerInfo: { flex: 1, minWidth: 0 },
  pickerName: { fontSize: 13.5, fontWeight: '600', color: COLORS.textPrimary },
  pickerMeta: { fontSize: 12, color: COLORS.textSecondary, marginTop: 1 },
  pickerMoreHint: { fontSize: 11.5, color: COLORS.textTertiary, textAlign: 'center', marginTop: 4 },
  formError: { color: COLORS.primaryDark, fontSize: 12.5, fontWeight: '600', marginTop: 10 },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 14 },
  cancelButton: { minHeight: 42, paddingHorizontal: 15, borderRadius: 9, backgroundColor: '#F3F3F4', alignItems: 'center', justifyContent: 'center' },
  cancelText: { color: COLORS.textPrimary, fontWeight: '600', fontSize: 13 },
  dangerButton: { minHeight: 42, paddingHorizontal: 17, borderRadius: 9, backgroundColor: COLORS.primary, alignItems: 'center', justifyContent: 'center' },
});
