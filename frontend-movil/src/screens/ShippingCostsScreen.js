import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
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
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import HomeHeader from '../components/HomeHeader';
import { useStore } from '../context/StoreContext';
import {
  actualizarEmpresa,
  crearEmpresa,
  eliminarEmpresa,
  listarEmpresas,
  obtenerResumenEnviosFunciones,
} from '../services/shippingService';
import { formatoCLP } from '../services/format';
import { soloDigitos } from '../services/validaciones';
import { COLORS } from '../theme/colors';

const POR_PAGINA = 6;

const FORM_VACIO = {
  nombre: '',
  alto: '',
  ancho: '',
  fondo: '',
  peso: '',
  divisor: '5000',
  tarifaKg: '',
  tarifaMinima: '',
  dias: '',
};

const numero = (n) => Math.round(Number(n) || 0).toLocaleString('es-CL');

function CompanyFormModal({ visible, empresa, onClose, onGuardado }) {
  const insets = useSafeAreaInsets();
  const [form, setForm] = useState(FORM_VACIO);
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);
  const enviandoRef = useRef(false);

  const editando = Boolean(empresa);

  useEffect(() => {
    if (!visible) return;
    if (empresa) {
      setForm({
        nombre: empresa.nombre ?? '',
        alto: String(empresa.alto ?? ''),
        ancho: String(empresa.ancho ?? ''),
        fondo: String(empresa.fondo ?? ''),
        peso: String(empresa.peso ?? ''),
        divisor: String(empresa.divisor || 5000),
        tarifaKg: empresa.tarifaKg ? String(empresa.tarifaKg) : '',
        tarifaMinima: empresa.tarifaMinima != null ? String(empresa.tarifaMinima) : '',
        dias: empresa.dias ? String(empresa.dias) : '',
      });
    } else {
      setForm(FORM_VACIO);
    }
    setError('');
    setGuardando(false);
    enviandoRef.current = false;
  }, [empresa, visible]);

  const cambiarTexto = (campo) => (valor) => {
    setForm((prev) => ({ ...prev, [campo]: valor }));
  };

  const cambiarNumero = (campo, max) => (valor) => {
    setForm((prev) => ({ ...prev, [campo]: soloDigitos(valor, max) }));
  };

  const volumen = Number(form.alto || 0) * Number(form.ancho || 0) * Number(form.fondo || 0);

  const handleGuardar = async () => {
    if (enviandoRef.current || guardando) return;

    const nombre = form.nombre.trim();
    if (!nombre) return setError('Escribe el nombre de la empresa de despacho.');
    if (nombre.length > 50) return setError('El nombre no puede tener más de 50 caracteres.');
    if (!(Number(form.alto) > 0) || !(Number(form.ancho) > 0) || !(Number(form.fondo) > 0)) {
      return setError('El alto, el ancho y el fondo máximos deben ser mayores a 0.');
    }
    if (!(Number(form.peso) > 0)) return setError('El peso máximo debe ser mayor a 0.');
    if (!(Number(form.divisor) > 0)) {
      return setError('El divisor volumétrico debe ser mayor a 0 (lo habitual es 5000).');
    }
    if (!(Number(form.tarifaKg) > 0)) return setError('La tarifa por kg debe ser mayor a 0.');
    if (form.tarifaMinima === '') return setError('Indica la tarifa mínima (puede ser 0).');
    if (!(Number(form.dias) > 0)) return setError('El plazo de entrega debe ser de al menos 1 día.');

    const datos = { ...(editando ? { id: empresa.id } : {}), ...form, nombre };

    enviandoRef.current = true;
    setGuardando(true);
    setError('');
    try {
      if (editando) await actualizarEmpresa(datos);
      else await crearEmpresa(datos);
      onGuardado(editando, nombre);
    } catch (err) {
      setError(err?.message || 'No se pudo guardar la empresa de despacho.');
      setGuardando(false);
      enviandoRef.current = false;
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={guardando ? undefined : onClose}
    >
      <KeyboardAvoidingView
        style={styles.modalBackdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View
          style={[
            styles.modalSheet,
            { paddingBottom: Math.max(Math.min(insets.bottom, 48), 16) },
          ]}
        >
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>
              {editando ? 'Editar empresa de despacho' : 'Nueva empresa de despacho'}
            </Text>
            <TouchableOpacity
              onPress={onClose}
              disabled={guardando}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Cerrar"
            >
              <Ionicons name="close" size={22} color={COLORS.textPrimary} />
            </TouchableOpacity>
          </View>

          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.modalBody}
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.field}>
              <Text style={styles.label}>Nombre *</Text>
              <TextInput
                style={styles.input}
                value={form.nombre}
                onChangeText={cambiarTexto('nombre')}
                placeholder="Ej. Chilexpress"
                placeholderTextColor={COLORS.textTertiary}
                maxLength={50}
                editable={!guardando}
              />
            </View>

            <View style={styles.rowFields}>
              {[
                ['alto', 'Alto máx. (cm) *'],
                ['ancho', 'Ancho máx. (cm) *'],
                ['fondo', 'Fondo máx. (cm) *'],
              ].map(([campo, etiqueta]) => (
                <View key={campo} style={[styles.field, styles.flex]}>
                  <Text style={styles.label} numberOfLines={1}>
                    {etiqueta}
                  </Text>
                  <TextInput
                    style={styles.input}
                    value={form[campo]}
                    onChangeText={cambiarNumero(campo, 4)}
                    placeholder="0"
                    placeholderTextColor={COLORS.textTertiary}
                    keyboardType="number-pad"
                    maxLength={4}
                    editable={!guardando}
                  />
                </View>
              ))}
            </View>

            <View style={styles.rowFields}>
              <View style={[styles.field, styles.flex]}>
                <Text style={styles.label}>Peso máx. (g) *</Text>
                <TextInput
                  style={styles.input}
                  value={form.peso}
                  onChangeText={cambiarNumero('peso', 7)}
                  placeholder="0"
                  placeholderTextColor={COLORS.textTertiary}
                  keyboardType="number-pad"
                  maxLength={7}
                  editable={!guardando}
                />
              </View>
              <View style={[styles.field, styles.flex]}>
                <Text style={styles.label}>Volumen máx. (cm³)</Text>
                <View style={[styles.input, styles.inputReadOnly]}>
                  <Text
                    style={[
                      styles.readOnlyText,
                      !(volumen > 0) && { color: COLORS.textTertiary },
                    ]}
                    numberOfLines={1}
                  >
                    {volumen > 0 ? numero(volumen) : 'Se calcula solo'}
                  </Text>
                </View>
              </View>
            </View>

            <Text style={styles.formSubtitle}>Tarifa del envío</Text>

            <View style={styles.rowFields}>
              <View style={[styles.field, styles.flex]}>
                <Text style={styles.label}>Tarifa por kg ($) *</Text>
                <TextInput
                  style={styles.input}
                  value={form.tarifaKg}
                  onChangeText={cambiarNumero('tarifaKg', 7)}
                  placeholder="1900"
                  placeholderTextColor={COLORS.textTertiary}
                  keyboardType="number-pad"
                  maxLength={7}
                  editable={!guardando}
                />
              </View>
              <View style={[styles.field, styles.flex]}>
                <Text style={styles.label}>Tarifa mínima ($) *</Text>
                <TextInput
                  style={styles.input}
                  value={form.tarifaMinima}
                  onChangeText={cambiarNumero('tarifaMinima', 7)}
                  placeholder="3990"
                  placeholderTextColor={COLORS.textTertiary}
                  keyboardType="number-pad"
                  maxLength={7}
                  editable={!guardando}
                />
              </View>
            </View>

            <View style={styles.rowFields}>
              <View style={[styles.field, styles.flex]}>
                <Text style={styles.label}>Divisor volumétrico *</Text>
                <TextInput
                  style={styles.input}
                  value={form.divisor}
                  onChangeText={cambiarNumero('divisor', 5)}
                  placeholder="5000"
                  placeholderTextColor={COLORS.textTertiary}
                  keyboardType="number-pad"
                  maxLength={5}
                  editable={!guardando}
                />
              </View>
              <View style={[styles.field, styles.flex]}>
                <Text style={styles.label}>Plazo (días) *</Text>
                <TextInput
                  style={styles.input}
                  value={form.dias}
                  onChangeText={cambiarNumero('dias', 2)}
                  placeholder="3"
                  placeholderTextColor={COLORS.textTertiary}
                  keyboardType="number-pad"
                  maxLength={2}
                  editable={!guardando}
                />
              </View>
            </View>

            <Text style={styles.helperText}>
              El volumen máximo es alto × ancho × fondo. El peso va en gramos, igual que el peso de
              los productos (por ejemplo, 25.000 g = 25 kg). El comprador paga el mayor entre el peso
              real y el peso volumétrico (alto × ancho × fondo ÷ divisor), por la tarifa por kg, con
              un mínimo.
            </Text>

            {!!error && (
              <Text style={styles.errorText} accessibilityRole="alert">
                {error}
              </Text>
            )}
          </ScrollView>

          <View style={styles.modalActions}>
            <TouchableOpacity
              style={[styles.secondaryBtn, styles.flex, guardando && styles.disabled]}
              onPress={onClose}
              disabled={guardando}
              accessibilityRole="button"
            >
              <Text style={styles.secondaryBtnText}>Cancelar</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.primaryModalBtn, styles.flex, guardando && styles.disabled]}
              onPress={handleGuardar}
              disabled={guardando}
              accessibilityRole="button"
            >
              {guardando ? (
                <ActivityIndicator size="small" color={COLORS.white} />
              ) : (
                <Text style={styles.primaryModalBtnText}>
                  {editando ? 'Guardar cambios' : 'Guardar empresa'}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function ConfirmDeleteModal({ empresa, eliminando, onCancelar, onConfirmar }) {
  return (
    <Modal
      visible={Boolean(empresa)}
      transparent
      animationType="fade"
      onRequestClose={eliminando ? undefined : onCancelar}
    >
      <View style={styles.confirmBackdrop}>
        <View style={styles.confirmCard}>
          <Text style={styles.confirmTitle}>Eliminar empresa de despacho</Text>
          <Text style={styles.confirmMessage}>
            {empresa ? `¿Eliminar la empresa ${empresa.nombre}?` : ''}
          </Text>
          <View style={styles.confirmActions}>
            <TouchableOpacity
              style={[styles.secondaryBtn, styles.flex, eliminando && styles.disabled]}
              onPress={onCancelar}
              disabled={eliminando}
              accessibilityRole="button"
            >
              <Text style={styles.secondaryBtnText}>Cancelar</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.primaryModalBtn, styles.flex, eliminando && styles.disabled]}
              onPress={onConfirmar}
              disabled={eliminando}
              accessibilityRole="button"
            >
              {eliminando ? (
                <ActivityIndicator size="small" color={COLORS.white} />
              ) : (
                <Text style={styles.primaryModalBtnText}>Eliminar</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

export default function ShippingCostsScreen({ onBack }) {
  const { unreadNotificationsCount, showToast } = useStore();
  const [empresas, setEmpresas] = useState([]);
  const [promedioDias, setPromedioDias] = useState({});
  const [sobreLimite, setSobreLimite] = useState(0);
  const [cargando, setCargando] = useState(true);
  const [refrescando, setRefrescando] = useState(false);
  const [errorCarga, setErrorCarga] = useState('');
  const [errorAccion, setErrorAccion] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [pagina, setPagina] = useState(1);

  const [dialogoAbierto, setDialogoAbierto] = useState(false);
  const [empresaEditando, setEmpresaEditando] = useState(null);
  const [porEliminar, setPorEliminar] = useState(null);
  const [eliminando, setEliminando] = useState(false);

  const cargar = useCallback(async (esRefresh = false) => {
    if (esRefresh) setRefrescando(true);
    else setCargando(true);
    setErrorCarga('');
    try {
      const [lista, resumen] = await Promise.all([
        listarEmpresas(),
        obtenerResumenEnviosFunciones().catch(() => ({
          promedioDiasPorEmpresa: [],
          productosSobreLimite: [],
        })),
      ]);
      setEmpresas(lista);
      const mapa = {};
      resumen.promedioDiasPorEmpresa.forEach((p) => {
        mapa[String(p.empresa ?? '').toLowerCase()] = p.promedioDias;
      });
      setPromedioDias(mapa);
      setSobreLimite(resumen.productosSobreLimite.length);
    } catch (e) {
      setErrorCarga(e?.message || 'No pudimos cargar las empresas de despacho.');
    } finally {
      if (esRefresh) setRefrescando(false);
      else setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargar(false);
  }, [cargar]);

  const filtradas = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    if (!q) return empresas;
    return empresas.filter((e) => e.nombre.toLowerCase().includes(q));
  }, [busqueda, empresas]);

  const totalPaginas = Math.max(1, Math.ceil(filtradas.length / POR_PAGINA));
  const paginaActual = Math.min(pagina, totalPaginas);
  const inicio = (paginaActual - 1) * POR_PAGINA;
  const visibles = useMemo(
    () => filtradas.slice(inicio, inicio + POR_PAGINA),
    [filtradas, inicio]
  );
  const desde = filtradas.length === 0 ? 0 : inicio + 1;
  const hasta = inicio + visibles.length;

  const conDespachos = useMemo(
    () => empresas.filter((e) => e.despachos > 0).length,
    [empresas]
  );

  const abrirNueva = () => {
    setEmpresaEditando(null);
    setDialogoAbierto(true);
  };

  const abrirEditar = (empresa) => {
    setEmpresaEditando(empresa);
    setDialogoAbierto(true);
  };

  const cerrarDialogo = () => {
    setDialogoAbierto(false);
    setEmpresaEditando(null);
  };

  const onGuardado = (editando, nombre) => {
    cerrarDialogo();
    setErrorAccion('');
    showToast(
      editando ? `Empresa ${nombre} actualizada` : `Empresa ${nombre} creada`,
      'success'
    );
    cargar(true);
  };

  const confirmarEliminar = async () => {
    const empresa = porEliminar;
    if (!empresa || eliminando) return;
    setEliminando(true);
    setErrorAccion('');
    try {
      await eliminarEmpresa(empresa.id);
      setPorEliminar(null);
      showToast(`Empresa ${empresa.nombre} eliminada`, 'delete');
      cargar(true);
    } catch (err) {
      setPorEliminar(null);
      setErrorAccion(err?.message || 'No se pudo eliminar la empresa de despacho.');
    } finally {
      setEliminando(false);
    }
  };

  const renderHeader = () => (
    <View style={styles.headerBlock}>
      <View style={styles.statsCard}>
        <View style={styles.statsRow}>
          <View style={[styles.statCell, styles.statBorderRight, styles.statBorderBottom]}>
            <Text style={styles.statLabel}>Total de empresas</Text>
            <Text style={styles.statValue}>{empresas.length}</Text>
          </View>
          <View style={[styles.statCell, styles.statBorderBottom]}>
            <Text style={styles.statLabel}>Con despachos registrados</Text>
            <Text style={styles.statValue}>{conDespachos}</Text>
          </View>
        </View>
        <View style={styles.statsRow}>
          <View style={[styles.statCell, styles.statBorderRight]}>
            <Text style={styles.statLabel}>Sin despachos</Text>
            <Text style={styles.statValue}>{empresas.length - conDespachos}</Text>
          </View>
          <View style={styles.statCell}>
            <Text style={styles.statLabel}>Productos sobre límite</Text>
            <Text style={styles.statValue}>{sobreLimite}</Text>
          </View>
        </View>
      </View>

      {!!errorAccion && (
        <View style={styles.errorBanner} accessibilityRole="alert">
          <Ionicons name="alert-circle-outline" size={18} color={COLORS.primaryDark} />
          <Text style={[styles.errorBannerText, styles.flex]}>{errorAccion}</Text>
          <TouchableOpacity onPress={() => setErrorAccion('')} hitSlop={8}>
            <Ionicons name="close" size={16} color={COLORS.primaryDark} />
          </TouchableOpacity>
        </View>
      )}

      <View style={styles.searchBar}>
        <Ionicons name="search-outline" size={18} color={COLORS.textSecondary} />
        <TextInput
          style={styles.searchInput}
          value={busqueda}
          onChangeText={(texto) => {
            setBusqueda(texto);
            setPagina(1);
          }}
          placeholder="Buscar por empresa de despacho"
          placeholderTextColor={COLORS.textTertiary}
          autoCorrect={false}
          returnKeyType="search"
        />
        {busqueda.length > 0 && (
          <TouchableOpacity
            onPress={() => {
              setBusqueda('');
              setPagina(1);
            }}
            hitSlop={8}
            accessibilityLabel="Limpiar búsqueda"
          >
            <Ionicons name="close-circle" size={17} color={COLORS.textTertiary} />
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Empresas disponibles</Text>
        <Text style={styles.sectionCount}>
          {filtradas.length} {filtradas.length === 1 ? 'empresa' : 'empresas'}
        </Text>
      </View>
    </View>
  );

  const renderFooter = () => {
    if (filtradas.length === 0) return null;
    return (
      <View style={styles.footer}>
        <Text style={styles.footerText}>
          Mostrando {desde}-{hasta} de {filtradas.length} empresas
        </Text>
        {totalPaginas > 1 && (
          <View style={styles.pagination}>
            <TouchableOpacity
              style={[styles.pageBtn, paginaActual === 1 && styles.pageBtnDisabled]}
              disabled={paginaActual === 1}
              onPress={() => setPagina((p) => Math.max(1, p - 1))}
              accessibilityRole="button"
              accessibilityLabel="Página anterior"
            >
              <Ionicons name="chevron-back" size={16} color={COLORS.textPrimary} />
            </TouchableOpacity>
            <Text style={styles.pageIndicator}>
              {paginaActual} / {totalPaginas}
            </Text>
            <TouchableOpacity
              style={[styles.pageBtn, paginaActual === totalPaginas && styles.pageBtnDisabled]}
              disabled={paginaActual === totalPaginas}
              onPress={() => setPagina((p) => Math.min(totalPaginas, p + 1))}
              accessibilityRole="button"
              accessibilityLabel="Página siguiente"
            >
              <Ionicons name="chevron-forward" size={16} color={COLORS.textPrimary} />
            </TouchableOpacity>
          </View>
        )}
      </View>
    );
  };

  const renderEmpresa = ({ item }) => {
    const tieneDespachos = item.despachos > 0;
    const promReal = promedioDias[item.nombre.toLowerCase()];
    const textoPlazo = `${item.dias} ${item.dias === 1 ? 'día' : 'días'}`;
    const textoDespachos = `${numero(item.despachos)} ${item.despachos === 1 ? 'despacho' : 'despachos'}`;

    return (
      <View style={styles.card}>
        <View style={styles.cardTop}>
          <Text style={[styles.companyName, styles.flex]} numberOfLines={1}>
            {item.nombre}
          </Text>
          <View style={styles.cardActions}>
            <TouchableOpacity
              style={styles.inlineBtn}
              onPress={() => abrirEditar(item)}
              accessibilityRole="button"
              accessibilityLabel={`Editar ${item.nombre}`}
            >
              <Ionicons name="pencil-outline" size={14} color={COLORS.textPrimary} />
              <Text style={styles.inlineBtnText}>Editar</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.inlineBtn, styles.inlineBtnDelete, tieneDespachos && styles.disabled]}
              onPress={() => setPorEliminar(item)}
              disabled={tieneDespachos}
              accessibilityRole="button"
              accessibilityLabel={`Eliminar ${item.nombre}`}
              accessibilityHint={
                tieneDespachos ? 'Tiene despachos registrados: no se puede eliminar' : undefined
              }
            >
              <Ionicons name="trash-outline" size={14} color={COLORS.primaryDark} />
              <Text style={styles.inlineBtnDeleteText}>Eliminar</Text>
            </TouchableOpacity>
          </View>
        </View>

        <Text style={styles.cardMeta}>
          {numero(item.alto)} × {numero(item.ancho)} × {numero(item.fondo)} cm ·{' '}
          {numero(item.peso)} g
          {promReal != null ? ` · Prom. real: ${String(promReal).replace('.', ',')} d` : ''}
        </Text>

        <Text style={styles.cardMeta}>
          Tarifa {formatoCLP(item.tarifaKg)}/kg · Mín. {formatoCLP(item.tarifaMinima)} ·{' '}
          {textoPlazo} · {textoDespachos}
        </Text>
      </View>
    );
  };

  return (
    <View style={styles.screen}>
      <HomeHeader hideSearch unreadCount={unreadNotificationsCount} />

      <View style={styles.heading}>
        <View style={styles.headingTop}>
          <View style={styles.flex}>
            <TouchableOpacity
              onPress={onBack}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityHint="Volver"
            >
              <Text style={styles.eyebrow}>Panel de administrador</Text>
            </TouchableOpacity>
            <Text style={styles.title} accessibilityRole="header">
              Empresas de despacho
            </Text>
          </View>

          <TouchableOpacity
            activeOpacity={0.85}
            style={styles.newBtn}
            onPress={abrirNueva}
            accessibilityRole="button"
          >
            <Text style={styles.newBtnText}>+ Nueva empresa</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.subtitle}>
          Configura límites, tarifas y disponibilidad de cada empresa de despacho.
        </Text>
      </View>

      {cargando ? (
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.stateText}>Cargando empresas de despacho...</Text>
        </View>
      ) : errorCarga ? (
        <View style={styles.centerState}>
          <Ionicons name="cloud-offline-outline" size={32} color={COLORS.textSecondary} />
          <Text style={styles.stateTitle}>No pudimos cargar las empresas de despacho</Text>
          <Text style={styles.stateText} accessibilityRole="alert">
            {errorCarga}
          </Text>
          <TouchableOpacity style={styles.retryBtn} onPress={() => cargar(false)}>
            <Text style={styles.retryBtnText}>Reintentar</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={visibles}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderEmpresa}
          ListHeaderComponent={renderHeader}
          ListFooterComponent={renderFooter}
          refreshing={refrescando}
          onRefresh={() => cargar(true)}
          contentContainerStyle={styles.listContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={styles.emptyCard}>
              <Ionicons name="cube-outline" size={28} color={COLORS.textSecondary} />
              <Text style={styles.stateText}>
                {empresas.length === 0
                  ? 'No hay empresas de despacho registradas.'
                  : 'No encontramos empresas con ese nombre.'}
              </Text>
            </View>
          }
        />
      )}

      <CompanyFormModal
        visible={dialogoAbierto}
        empresa={empresaEditando}
        onClose={cerrarDialogo}
        onGuardado={onGuardado}
      />

      <ConfirmDeleteModal
        empresa={porEliminar}
        eliminando={eliminando}
        onCancelar={() => setPorEliminar(null)}
        onConfirmar={confirmarEliminar}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#F7F7F9',
  },
  flex: { flex: 1 },
  heading: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 10,
    gap: 6,
  },
  headingTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  eyebrow: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.primaryDark,
    marginBottom: 2,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  subtitle: {
    fontSize: 12.5,
    lineHeight: 18,
    color: COLORS.textSecondary,
  },
  newBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  newBtnText: {
    color: COLORS.white,
    fontSize: 12.5,
    fontWeight: '700',
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 2,
    paddingBottom: 28,
    gap: 10,
  },
  headerBlock: {
    gap: 12,
    marginBottom: 2,
  },
  statsCard: {
    backgroundColor: COLORS.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
  },
  statsRow: {
    flexDirection: 'row',
  },
  statCell: {
    flex: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 3,
  },
  statBorderRight: {
    borderRightWidth: 1,
    borderRightColor: COLORS.border,
  },
  statBorderBottom: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  statLabel: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  statValue: {
    fontSize: 22,
    fontWeight: '700',
    color: COLORS.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.accentSoft,
    borderColor: '#F7C9C5',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  errorBannerText: {
    fontSize: 12.5,
    color: COLORS.primaryDark,
    fontWeight: '500',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 22,
    height: 42,
    paddingHorizontal: 14,
  },
  searchInput: {
    flex: 1,
    fontSize: 13.5,
    color: COLORS.textPrimary,
    paddingVertical: 0,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  sectionTitle: {
    fontSize: 16.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  sectionCount: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
  },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    gap: 6,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 2,
  },
  companyName: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  cardActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  inlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 6,
  },
  inlineBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  inlineBtnDelete: {
    backgroundColor: COLORS.white,
    borderColor: COLORS.border,
  },
  inlineBtnDeleteText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.primaryDark,
  },
  cardMeta: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
    lineHeight: 18,
  },
  footer: {
    paddingTop: 6,
    gap: 10,
    alignItems: 'center',
  },
  footerText: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
  },
  pagination: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  pageBtn: {
    width: 34,
    height: 34,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pageBtnDisabled: {
    opacity: 0.4,
  },
  pageIndicator: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  centerState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
    gap: 10,
  },
  emptyCard: {
    backgroundColor: COLORS.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingVertical: 28,
    paddingHorizontal: 18,
    alignItems: 'center',
    gap: 10,
  },
  stateTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
    textAlign: 'center',
  },
  stateText: {
    fontSize: 13.5,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 19,
  },
  retryBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 10,
    paddingHorizontal: 18,
    paddingVertical: 10,
    marginTop: 4,
  },
  retryBtnText: {
    color: COLORS.white,
    fontSize: 13.5,
    fontWeight: '700',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: COLORS.white,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    maxHeight: '88%',
    paddingTop: 16,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 18,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.border,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  modalBody: {
    paddingHorizontal: 18,
    paddingVertical: 14,
    gap: 12,
  },
  rowFields: {
    flexDirection: 'row',
    gap: 8,
  },
  field: {
    gap: 5,
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  input: {
    minHeight: 42,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    backgroundColor: COLORS.white,
    paddingHorizontal: 10,
    fontSize: 13.5,
    color: COLORS.textPrimary,
    justifyContent: 'center',
  },
  inputReadOnly: {
    backgroundColor: '#F3F4F6',
    borderColor: COLORS.border,
  },
  readOnlyText: {
    fontSize: 13.5,
    color: COLORS.textSecondary,
  },
  formSubtitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginTop: 2,
  },
  helperText: {
    fontSize: 11.5,
    color: COLORS.textSecondary,
    lineHeight: 16,
  },
  errorText: {
    fontSize: 13,
    color: COLORS.primaryDark,
    fontWeight: '500',
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 18,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.border,
  },
  secondaryBtn: {
    minHeight: 44,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  primaryModalBtn: {
    minHeight: 44,
    borderRadius: 10,
    backgroundColor: COLORS.primaryDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryModalBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.white,
  },
  confirmBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  confirmCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: COLORS.white,
    borderRadius: 16,
    padding: 20,
    gap: 12,
  },
  confirmTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  confirmMessage: {
    fontSize: 14,
    color: COLORS.textSecondary,
    lineHeight: 20,
  },
  confirmActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  disabled: {
    opacity: 0.45,
  },
});
