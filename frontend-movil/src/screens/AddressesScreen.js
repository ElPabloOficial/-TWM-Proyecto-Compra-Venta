import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import HomeHeader from '../components/HomeHeader';
import SelectPicker from '../components/SelectPicker';
import { useStore } from '../context/StoreContext';
import {
  actualizarDireccion,
  crearDireccion,
  eliminarDireccion,
  obtenerComunas,
  obtenerDirecciones,
} from '../services/addressService';
import { soloDigitos } from '../services/validaciones';
import { COLORS } from '../theme/colors';

const FORM_VACIO = {
  calle: '',
  numero: '',
  pasaje: '',
  sector: '',
  region: '',
  provincia: '',
  idComuna: '',
  descripcion: '',
};

const unicos = (nombres) =>
  [...new Set(nombres.filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, 'es'))
    .map((nombre) => ({ id: nombre, nombre }));

export default function AddressesScreen({ onBack, onSearchCatalog, onNavigateTab }) {
  const insets = useSafeAreaInsets();
  const {
    user,
    notifications,
    unreadNotificationsCount,
    markAllNotificationsRead,
    showToast,
  } = useStore();

  const [busqueda, setBusqueda] = useState('');
  const [direcciones, setDirecciones] = useState([]);
  const [comunas, setComunas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [refrescando, setRefrescando] = useState(false);
  const [errorCarga, setErrorCarga] = useState('');

  const [mostrarForm, setMostrarForm] = useState(false);
  const [form, setForm] = useState(FORM_VACIO);
  const [editandoId, setEditandoId] = useState(null);
  const [errorForm, setErrorForm] = useState('');
  const [guardando, setGuardando] = useState(false);

  const [porEliminar, setPorEliminar] = useState(null);
  const [eliminandoId, setEliminandoId] = useState(null);

  const editando = editandoId !== null;

  // BACKEND: carga GET /api/direcciones y GET /api/comunas
  const cargar = useCallback(async (esRefresh = false) => {
    if (esRefresh) setRefrescando(true);
    else setCargando(true);

    try {
      const [lista, listaComunas] = await Promise.all([
        obtenerDirecciones(),
        obtenerComunas(),
      ]);
      setDirecciones(lista);
      setComunas(listaComunas);
      setErrorCarga('');
    } catch (e) {
      setErrorCarga(e?.message || 'No pudimos cargar tus direcciones.');
    } finally {
      if (esRefresh) setRefrescando(false);
      else setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargar(false);
  }, [cargar]);

  const regiones = useMemo(
    () => unicos(comunas.map((c) => c.region)),
    [comunas]
  );

  const provincias = useMemo(
    () =>
      unicos(
        comunas
          .filter((c) => c.region === form.region)
          .map((c) => c.provincia)
      ),
    [comunas, form.region]
  );

  const comunasDeProvincia = useMemo(
    () =>
      comunas
        .filter(
          (c) => c.region === form.region && c.provincia === form.provincia
        )
        .map((c) => ({ id: String(c.id), nombre: c.nombre })),
    [comunas, form.region, form.provincia]
  );

  const abrirNueva = () => {
    setEditandoId(null);
    setForm(FORM_VACIO);
    setErrorForm('');
    setMostrarForm(true);
  };

  const abrirEditar = (d) => {
    const comunaInfo = comunas.find((c) => c.id === d.idComuna);
    setEditandoId(d.id);
    setForm({
      calle: d.calle,
      numero: d.numero,
      pasaje: d.pasaje,
      sector: d.sector,
      region: d.region || comunaInfo?.region || '',
      provincia: comunaInfo?.provincia ?? '',
      idComuna: String(d.idComuna),
      descripcion: d.descripcion,
    });
    setErrorForm('');
    setMostrarForm(true);
  };

  const cerrarForm = () => {
    if (guardando) return;
    setMostrarForm(false);
    setEditandoId(null);
    setForm(FORM_VACIO);
    setErrorForm('');
  };

  // BACKEND: POST /api/direcciones o PUT /api/direcciones/{id}
  const guardar = async () => {
    if (
      !form.calle.trim() ||
      !form.numero ||
      !form.region ||
      !form.provincia ||
      !form.idComuna
    ) {
      setErrorForm('Completa todos los campos obligatorios (*).');
      return;
    }
    if (Number(form.numero) <= 0) {
      setErrorForm('El número de la dirección debe ser mayor a 0.');
      return;
    }

    setGuardando(true);
    setErrorForm('');
    try {
      if (editando) {
        await actualizarDireccion(editandoId, form);
        showToast('Dirección actualizada correctamente', 'success');
      } else {
        await crearDireccion(form);
        showToast('Dirección guardada correctamente', 'success');
      }
      setMostrarForm(false);
      setEditandoId(null);
      setForm(FORM_VACIO);
      await cargar(false);
    } catch (e) {
      setErrorForm(e?.message || 'No se pudo guardar la dirección.');
    } finally {
      setGuardando(false);
    }
  };

  // BACKEND: DELETE /api/direcciones/{id}
  const confirmarEliminar = async () => {
    const d = porEliminar;
    setPorEliminar(null);
    if (!d) return;

    setEliminandoId(d.id);
    try {
      await eliminarDireccion(d.id);
      if (editandoId === d.id) {
        setMostrarForm(false);
        setEditandoId(null);
        setForm(FORM_VACIO);
      }
      showToast('Dirección eliminada correctamente', 'delete');
      await cargar(false);
    } catch (e) {
      showToast(e?.message || 'No se pudo eliminar la dirección.', 'error');
    } finally {
      setEliminandoId(null);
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

  return (
    <View style={styles.screen}>
      <HomeHeader
        searchValue={busqueda}
        onSearchChange={setBusqueda}
        onSearchSubmit={() => {
          const q = busqueda.trim();
          onSearchCatalog?.(q ? { q } : {});
        }}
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
        {/* Cabecera: ← Mis direcciones */}
        <View style={styles.titleRow}>
          <TouchableOpacity
            activeOpacity={0.75}
            style={styles.backSquare}
            onPress={onBack}
            accessibilityRole="button"
            accessibilityLabel="Volver"
          >
            <Ionicons name="arrow-back" size={20} color={COLORS.textPrimary} />
          </TouchableOpacity>
          <View style={styles.titleCol}>
            <Text style={styles.pageTitle}>Mis direcciones</Text>
            <Text style={styles.pageSubtitle}>
              Administra tus direcciones guardadas
            </Text>
          </View>
        </View>

        {/* Botón + Nueva dirección */}
        <TouchableOpacity
          activeOpacity={0.85}
          style={[
            styles.newButton,
            (cargando || Boolean(errorCarga)) && styles.buttonDisabled,
          ]}
          onPress={abrirNueva}
          disabled={cargando || Boolean(errorCarga)}
          accessibilityRole="button"
        >
          <Ionicons name="add" size={19} color={COLORS.white} />
          <Text style={styles.newButtonText}>Nueva dirección</Text>
        </TouchableOpacity>

        {/* Lista de direcciones */}
        {cargando ? (
          <View style={styles.stateBox}>
            <ActivityIndicator color={COLORS.primary} />
            <Text style={styles.stateText}>Cargando tus direcciones...</Text>
          </View>
        ) : errorCarga ? (
          <View style={styles.stateBox}>
            <Ionicons
              name="cloud-offline-outline"
              size={28}
              color={COLORS.accent}
            />
            <Text style={styles.stateTitle}>
              No pudimos cargar tus direcciones
            </Text>
            <Text style={styles.stateText}>{errorCarga}</Text>
            <TouchableOpacity
              style={styles.retryBtn}
              onPress={() => cargar(false)}
            >
              <Text style={styles.retryBtnText}>Reintentar</Text>
            </TouchableOpacity>
          </View>
        ) : direcciones.length === 0 ? (
          <View style={styles.stateBox}>
            <Ionicons
              name="location-outline"
              size={30}
              color={COLORS.textTertiary}
            />
            <Text style={styles.stateTitle}>
              Aún no tienes direcciones guardadas.
            </Text>
            <Text style={styles.stateText}>
              Agrega una para comprar y calcular despachos más rápido.
            </Text>
          </View>
        ) : (
          <View style={styles.list}>
            {direcciones.map((d) => {
              const eliminando = eliminandoId === d.id;
              return (
                <View key={d.id} style={styles.card}>
                  <Text style={styles.cardTitle}>
                    {d.calle} {d.numero}
                  </Text>

                  {d.pasaje || d.sector ? (
                    <Text style={styles.cardLine}>
                      {[d.pasaje, d.sector].filter(Boolean).join(', ')}
                    </Text>
                  ) : null}

                  <Text style={styles.cardLine}>
                    {[d.comuna, d.region].filter(Boolean).join(', ')}
                  </Text>

                  {d.descripcion ? (
                    <Text style={styles.cardRef}>{d.descripcion}</Text>
                  ) : null}

                  <View style={styles.cardActions}>
                    <TouchableOpacity
                      activeOpacity={0.75}
                      style={styles.editBtn}
                      onPress={() => abrirEditar(d)}
                      disabled={eliminando}
                      accessibilityRole="button"
                    >
                      <Text style={styles.editBtnText}>Editar</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      activeOpacity={0.75}
                      style={[
                        styles.deleteBtn,
                        eliminando && styles.buttonDisabled,
                      ]}
                      onPress={() => setPorEliminar(d)}
                      disabled={eliminando}
                      accessibilityRole="button"
                    >
                      <Text style={styles.deleteBtnText}>
                        {eliminando ? 'Eliminando...' : 'Eliminar'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* Modal: Crear / Editar dirección */}
      <Modal
        visible={mostrarForm}
        animationType="slide"
        transparent
        onRequestClose={cerrarForm}
      >
        <KeyboardAvoidingView
          style={styles.modalBackdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View
            style={[
              styles.modalSheet,
              { paddingBottom: Math.max(Math.min(insets.bottom, 48), 14) },
            ]}
          >
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editando ? 'Editar dirección' : 'Nueva dirección'}
              </Text>
              <TouchableOpacity
                onPress={cerrarForm}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Ionicons name="close" size={22} color={COLORS.textPrimary} />
              </TouchableOpacity>
            </View>

            <ScrollView
              style={styles.modalScroll}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.row2}>
                <View style={styles.colWide}>
                  <Text style={styles.label}>Calle *</Text>
                  <TextInput
                    style={styles.input}
                    value={form.calle}
                    onChangeText={(t) => setForm((p) => ({ ...p, calle: t }))}
                    placeholder="Ej. Av. Real"
                    placeholderTextColor={COLORS.textTertiary}
                    maxLength={100}
                  />
                </View>

                <View style={styles.colNum}>
                  <Text style={styles.label}>Número *</Text>
                  <TextInput
                    style={styles.input}
                    value={form.numero}
                    onChangeText={(t) =>
                      setForm((p) => ({ ...p, numero: soloDigitos(t, 6) }))
                    }
                    placeholder="1234"
                    placeholderTextColor={COLORS.textTertiary}
                    keyboardType="numeric"
                    maxLength={6}
                  />
                </View>
              </View>

              <View style={[styles.row2, styles.rowSpacing]}>
                <View style={styles.flex}>
                  <Text style={styles.label}>Pasaje / depto</Text>
                  <TextInput
                    style={styles.input}
                    value={form.pasaje}
                    onChangeText={(t) => setForm((p) => ({ ...p, pasaje: t }))}
                    placeholder="Depto 302"
                    placeholderTextColor={COLORS.textTertiary}
                    maxLength={100}
                  />
                </View>

                <View style={styles.flex}>
                  <Text style={styles.label}>Sector / villa</Text>
                  <TextInput
                    style={styles.input}
                    value={form.sector}
                    onChangeText={(t) => setForm((p) => ({ ...p, sector: t }))}
                    placeholder="Villa Los Lagos"
                    placeholderTextColor={COLORS.textTertiary}
                    maxLength={100}
                  />
                </View>
              </View>

              <View style={styles.rowSpacing}>
                <Text style={styles.label}>Región *</Text>
                <SelectPicker
                  placeholder="Seleccionar región"
                  title="Seleccionar región"
                  value={form.region}
                  options={regiones}
                  onSelect={(val) =>
                    setForm((p) => ({
                      ...p,
                      region: String(val),
                      provincia: '',
                      idComuna: '',
                    }))
                  }
                />
              </View>

              <View style={[styles.row2, styles.rowSpacing]}>
                <View style={styles.flex}>
                  <Text style={styles.label}>Provincia *</Text>
                  <SelectPicker
                    placeholder={form.region ? 'Seleccionar' : 'Elige región'}
                    title="Seleccionar provincia"
                    value={form.provincia}
                    options={provincias}
                    disabled={!form.region}
                    onSelect={(val) =>
                      setForm((p) => ({
                        ...p,
                        provincia: String(val),
                        idComuna: '',
                      }))
                    }
                  />
                </View>

                <View style={styles.flex}>
                  <Text style={styles.label}>Comuna *</Text>
                  <SelectPicker
                    placeholder={
                      form.provincia ? 'Seleccionar' : 'Elige provincia'
                    }
                    title="Seleccionar comuna"
                    value={form.idComuna}
                    options={comunasDeProvincia}
                    disabled={!form.provincia}
                    onSelect={(val) =>
                      setForm((p) => ({ ...p, idComuna: String(val) }))
                    }
                  />
                </View>
              </View>

              <View style={styles.rowSpacing}>
                <Text style={styles.label}>Indicaciones para el despacho</Text>
                <TextInput
                  style={[styles.input, styles.textArea]}
                  value={form.descripcion}
                  onChangeText={(t) =>
                    setForm((p) => ({ ...p, descripcion: t }))
                  }
                  placeholder="Ej. Portón negro, dejar con conserjería."
                  placeholderTextColor={COLORS.textTertiary}
                  maxLength={100}
                  multiline
                />
              </View>

              {errorForm ? (
                <Text style={styles.errorInline}>{errorForm}</Text>
              ) : null}
            </ScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={cerrarForm}
                disabled={guardando}
              >
                <Text style={styles.cancelBtnText}>Cancelar</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.saveBtn, guardando && styles.buttonDisabled]}
                onPress={guardar}
                disabled={guardando}
              >
                {guardando ? (
                  <ActivityIndicator color={COLORS.white} />
                ) : (
                  <Text style={styles.saveBtnText}>
                    {editando ? 'Guardar cambios' : 'Guardar dirección'}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Modal confirmación eliminar (funciona en Android, iOS y web) */}
      <Modal
        visible={Boolean(porEliminar)}
        animationType="fade"
        transparent
        onRequestClose={() => setPorEliminar(null)}
      >
        <View style={styles.confirmBackdrop}>
          <View style={styles.confirmCard}>
            <Text style={styles.confirmTitle}>Eliminar dirección</Text>
            <Text style={styles.confirmMsg}>
              {porEliminar
                ? `¿Eliminar la dirección ${porEliminar.calle} ${porEliminar.numero}?`
                : ''}
            </Text>

            <View style={styles.confirmActions}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setPorEliminar(null)}
              >
                <Text style={styles.cancelBtnText}>Cancelar</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.confirmDeleteBtn}
                onPress={confirmarEliminar}
              >
                <Text style={styles.saveBtnText}>Eliminar</Text>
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
  content: {
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 28,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 14,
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
  },
  titleCol: {
    flex: 1,
  },
  pageTitle: {
    fontSize: 21,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  pageSubtitle: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  newButton: {
    backgroundColor: COLORS.primary,
    height: 44,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginBottom: 14,
  },
  newButtonText: {
    color: COLORS.white,
    fontSize: 14.5,
    fontWeight: '700',
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  list: {
    gap: 12,
  },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
  },
  cardTitle: {
    fontSize: 16.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 6,
  },
  cardLine: {
    fontSize: 13.5,
    color: COLORS.textSecondary,
    marginBottom: 3,
  },
  cardRef: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  cardActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  editBtn: {
    flex: 1,
    height: 38,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editBtnText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  deleteBtn: {
    flex: 1,
    height: 38,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#F3D0D2',
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteBtnText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: COLORS.primary,
  },
  stateBox: {
    backgroundColor: COLORS.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingVertical: 28,
    paddingHorizontal: 18,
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
  },
  retryBtn: {
    marginTop: 4,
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
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: COLORS.white,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    maxHeight: '88%',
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
  row2: {
    flexDirection: 'row',
    gap: 10,
  },
  colWide: {
    flex: 2,
  },
  colNum: {
    flex: 1,
  },
  rowSpacing: {
    marginTop: 12,
  },
  label: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: 5,
  },
  input: {
    height: 42,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    backgroundColor: COLORS.white,
    paddingHorizontal: 11,
    fontSize: 14,
    color: COLORS.textPrimary,
  },
  textArea: {
    height: 68,
    paddingTop: 9,
    textAlignVertical: 'top',
  },
  errorInline: {
    fontSize: 12.5,
    color: COLORS.primaryDark,
    marginTop: 12,
    marginBottom: 6,
  },
  modalFooter: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.border,
  },
  cancelBtn: {
    height: 42,
    paddingHorizontal: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  saveBtn: {
    flex: 1,
    height: 42,
    borderRadius: 8,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.white,
  },
  confirmBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  confirmCard: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: COLORS.white,
    borderRadius: 12,
    padding: 18,
  },
  confirmTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 6,
  },
  confirmMsg: {
    fontSize: 14,
    color: COLORS.textSecondary,
    lineHeight: 20,
    marginBottom: 16,
  },
  confirmActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
  },
  confirmDeleteBtn: {
    height: 42,
    paddingHorizontal: 18,
    borderRadius: 8,
    backgroundColor: COLORS.primaryDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
