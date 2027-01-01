import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import DatePickerField from '../components/DatePickerField';
import SelectPicker from '../components/SelectPicker';
import ImagePickerCard from '../components/ImagePickerCard';
import { useStore } from '../context/StoreContext';
import useKeyboardVisible from '../hooks/useKeyboardVisible';
import {
  formatoMiles,
  isoADDMMAAAA,
  soloCodigo,
  soloPorcentaje,
} from '../services/inventoryService';
import {
  MAX_MINUTOS,
  MODALIDADES_SERVICIO,
  actualizarServicio,
  crearServicio,
  eliminarServicio,
  listarCategoriasServicio,
  listarMisServicios,
} from '../services/sellerServicesService';
import { formatoCLP } from '../services/format';
import {
  ddmmaaaaAISO,
  formatearFechaInput,
  hoyISO,
  soloDigitos,
} from '../services/validaciones';
import { COLORS } from '../theme/colors';

const LOGO = require('../../assets/logo.png');
const POR_PAGINA = 6;

const ORDEN_OPCIONES = [
  { key: '', label: 'Predeterminado' },
  { key: 'nombre', label: 'Nombre (A–Z)' },
  { key: 'precioAsc', label: 'Precio: menor a mayor' },
  { key: 'precioDesc', label: 'Precio: mayor a menor' },
  { key: 'duracionAsc', label: 'Duración: menor a mayor' },
  { key: 'duracionDesc', label: 'Duración: mayor a menor' },
];

const FILTRO_OPCIONES = [
  { key: '', label: 'Todos los servicios' },
  { key: 'oferta', label: 'En oferta vigente' },
  { key: 'mayores', label: 'Solo mayores de 18' },
  { key: 'todos', label: 'Para todas las edades' },
  { key: 'online', label: 'Online' },
];

const COMPARADORES = {
  nombre: (a, b) => a.nombre.localeCompare(b.nombre, 'es'),
  precioAsc: (a, b) => a.precio - b.precio,
  precioDesc: (a, b) => b.precio - a.precio,
  duracionAsc: (a, b) => a.duracion - b.duracion,
  duracionDesc: (a, b) => b.duracion - a.duracion,
};

const TEXTOS_OFERTA = {
  vigente: 'Vigente',
  programada: 'Programada',
  vencida: 'Vencida',
};

const normalizar = (texto) =>
  String(texto ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

const precioConDescuento = (precio, oferta) =>
  Math.round(Number(precio) * (1 - Number(oferta) / 100));

const FORM_INICIAL = {
  codigo: '',
  nombre: '',
  descripcion: '',
  categoriaId: '',
  modalidad: '',
  duracion: '',
  precio: '',
  imagen: null,
  restriccionEdad: false,
  oferta: '0',
  ofertaInicioTexto: '',
  ofertaFinTexto: '',
};

function OptionSheetModal({ visible, title, options, value, onSelect, onClose }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.sheetBackdrop}>
        <View style={[styles.sheetCard, { paddingBottom: Math.max(Math.min(insets.bottom, 48), 16) }]}>
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>{title}</Text>
            <TouchableOpacity
              onPress={onClose}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              accessibilityRole="button"
              accessibilityLabel="Cerrar"
            >
              <Ionicons name="close" size={22} color={COLORS.textPrimary} />
            </TouchableOpacity>
          </View>
          {options.map((opt) => {
            const selected = opt.key === value;
            return (
              <TouchableOpacity
                key={opt.key || 'default'}
                activeOpacity={0.7}
                style={[styles.sheetOption, selected && styles.sheetOptionSelected]}
                onPress={() => {
                  onSelect(opt.key);
                  onClose();
                }}
              >
                <Text
                  style={[
                    styles.sheetOptionText,
                    selected && styles.sheetOptionTextSelected,
                  ]}
                >
                  {opt.label}
                </Text>
                {selected && (
                  <Ionicons name="checkmark" size={18} color={COLORS.primaryDark} />
                )}
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    </Modal>
  );
}

function ServiceFormModal({
  visible,
  servicio,
  categorias,
  unreadNotificationsCount = 0,
  onOpenNotifications,
  onClose,
  onSaved,
}) {
  const insets = useSafeAreaInsets();
  const editando = Boolean(servicio);

  const [form, setForm] = useState(FORM_INICIAL);
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setError('');
    setGuardando(false);
    if (servicio) {
      setForm({
        codigo: servicio.codigo ?? '',
        nombre: servicio.nombre ?? '',
        descripcion: servicio.descripcion ?? '',
        categoriaId: servicio.categoriaId ?? '',
        modalidad: servicio.modalidad ?? '',
        duracion: servicio.duracion > 0 ? String(servicio.duracion) : '',
        precio:
          servicio.precio != null ? String(Math.round(Number(servicio.precio))) : '',
        imagen: servicio.imagen ?? null,
        restriccionEdad: Boolean(servicio.restriccionEdad),
        oferta: servicio.oferta > 0 ? String(servicio.oferta) : '0',
        ofertaInicioTexto: isoADDMMAAAA(servicio.ofertaInicio),
        ofertaFinTexto: isoADDMMAAAA(servicio.ofertaFin),
      });
    } else {
      setForm(FORM_INICIAL);
    }
  }, [visible, servicio]);

  const opcionesModalidad = useMemo(() => {
    const lista = [...MODALIDADES_SERVICIO];
    if (form.modalidad && !lista.includes(form.modalidad)) {
      lista.push(form.modalidad);
    }
    return lista.map((m) => ({ id: m, nombre: m }));
  }, [form.modalidad]);

  const cambiar = (campo, valor) => setForm((f) => ({ ...f, [campo]: valor }));

  const handleGuardar = async () => {
    if (guardando) return;

    const codigo = form.codigo.trim();
    const nombre = form.nombre.trim();
    if (!codigo || !nombre || form.categoriaId === '' || !form.modalidad) {
      setError('Código, nombre, categoría y modalidad son obligatorios.');
      return;
    }

    if (form.precio === '' || form.duracion === '') {
      setError('El precio y la duración son obligatorios.');
      return;
    }

    const precio = Number(form.precio);
    const duracion = Number(form.duracion);
    if (Number.isNaN(precio) || precio < 0) {
      setError('El precio debe ser mayor o igual a 0.');
      return;
    }
    if (!Number.isInteger(duracion) || duracion <= 0 || duracion > MAX_MINUTOS) {
      setError(
        `La duración debe ser un número entero de minutos entre 1 y ${MAX_MINUTOS}.`
      );
      return;
    }

    const oferta = Number(form.oferta || 0);
    let ofertaInicio = '';
    let ofertaFin = '';
    if (oferta < 0 || oferta >= 100) {
      setError('La oferta debe estar entre 0 y 99 %.');
      return;
    }
    if (oferta > 0) {
      ofertaInicio = ddmmaaaaAISO(form.ofertaInicioTexto);
      ofertaFin = ddmmaaaaAISO(form.ofertaFinTexto);
      if (!ofertaInicio || !ofertaFin) {
        setError('Indica fechas de inicio y término válidas (dd/mm/aaaa).');
        return;
      }
      if (ofertaInicio > hoyISO()) {
        setError(
          'Por ahora la oferta no puede empezar en una fecha futura: usa hoy o una fecha anterior.'
        );
        return;
      }
      if (ofertaFin <= ofertaInicio) {
        setError('La fecha de término debe ser posterior a la de inicio.');
        return;
      }
    }

    const datos = {
      id: servicio?.id,
      codigo,
      nombre,
      descripcion: form.descripcion.trim(),
      categoriaId: Number(form.categoriaId),
      modalidad: form.modalidad,
      duracion,
      precio,
      restriccionEdad: form.restriccionEdad,
      oferta,
      ofertaInicio,
      ofertaFin,
      imagen: form.imagen,
      _imagenRuta: servicio?._imagenRuta ?? null,
      _caracteristicas: servicio?._caracteristicas ?? {},
    };

    setError('');
    setGuardando(true);
    try {
      if (editando) {
        await actualizarServicio(datos, servicio);
      } else {
        await crearServicio(datos);
      }
      await onSaved(
        editando
          ? 'Servicio actualizado correctamente'
          : 'Servicio creado correctamente'
      );
    } catch (e) {
      setError(e?.message || 'No se pudo guardar el servicio.');
    } finally {
      setGuardando(false);
    }
  };

  const ofertaNum = Number(form.oferta || 0);
  const tecladoAbierto = useKeyboardVisible();

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.modalScreen}
        behavior="padding"
      >
        <View style={[styles.formHeader, { paddingTop: Math.max(insets.top, 8) + 6 }]}>
          <View style={styles.headerLeft}>
            <Image source={LOGO} style={styles.headerLogo} resizeMode="contain" />
            <Text style={styles.headerBrand}>Ahorraton</Text>
          </View>

          <TouchableOpacity
            onPress={() => {
              onClose();
              onOpenNotifications?.();
            }}
            disabled={guardando}
            style={styles.bellBtn}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            accessibilityRole="button"
            accessibilityLabel="Notificaciones"
          >
            <Ionicons name="notifications-outline" size={23} color={COLORS.white} />
            {unreadNotificationsCount > 0 && (
              <View style={styles.bellBadge}>
                <Text style={styles.bellBadgeText}>
                  {unreadNotificationsCount > 99 ? '99+' : unreadNotificationsCount}
                </Text>
              </View>
            )}
          </TouchableOpacity>
        </View>

        <ScrollView
          style={styles.modalScroll}
          contentContainerStyle={styles.modalContent}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
        >
          <TouchableOpacity
            activeOpacity={0.7}
            style={styles.formBackLink}
            onPress={onClose}
            disabled={guardando}
            accessibilityRole="button"
            accessibilityLabel="Volver a servicios"
          >
            <Ionicons name="arrow-back" size={16} color={COLORS.primaryDark} />
            <Text style={styles.formBackText}>Servicios</Text>
          </TouchableOpacity>

          <Text style={styles.formPageTitle}>
            {editando ? 'Editar servicio' : 'Nuevo servicio'}
          </Text>

          <View style={styles.formCard}>
            <Text style={styles.formSectionTitle}>Información general</Text>
            <Text style={styles.formSectionDesc}>
              Detalles que identifican el servicio que ofreces.
            </Text>

            <Text style={styles.fieldLabel}>Nombre del servicio</Text>
            <TextInput
              style={styles.input}
              value={form.nombre}
              onChangeText={(t) => cambiar('nombre', t)}
              placeholder="Ej. Instalación de redes"
              placeholderTextColor={COLORS.textTertiary}
              maxLength={100}
            />

            <Text style={styles.fieldLabel}>Código</Text>
            <TextInput
              style={styles.input}
              value={form.codigo}
              onChangeText={(t) => cambiar('codigo', soloCodigo(t))}
              placeholder="SRV-001"
              placeholderTextColor={COLORS.textTertiary}
              autoCapitalize="characters"
              autoCorrect={false}
            />

            <Text style={styles.fieldLabel}>Descripción del servicio</Text>
            <TextInput
              style={[styles.input, styles.inputMultiline]}
              value={form.descripcion}
              onChangeText={(t) => cambiar('descripcion', t)}
              placeholder="Describe en qué consiste el servicio..."
              placeholderTextColor={COLORS.textTertiary}
              multiline
              textAlignVertical="top"
            />

            <View style={styles.row2}>
              <View style={styles.col}>
                <Text style={styles.fieldLabel}>Categoría</Text>
                <SelectPicker
                  title="Categoría del servicio"
                  placeholder="Elige una categoría"
                  value={form.categoriaId}
                  options={categorias}
                  onSelect={(id) => cambiar('categoriaId', Number(id))}
                  soft
                />
              </View>
              <View style={styles.col}>
                <Text style={styles.fieldLabel}>Modalidad</Text>
                <SelectPicker
                  title="Modalidad de atención"
                  placeholder="Elige la modalidad"
                  value={form.modalidad}
                  options={opcionesModalidad}
                  onSelect={(val) => cambiar('modalidad', val)}
                  soft
                />
              </View>
            </View>
          </View>

          <View style={styles.formCard}>
            <Text style={styles.formSectionTitle}>Precio y duración</Text>
            <Text style={styles.formSectionDesc}>
              Valor del servicio y tiempo estimado de atención.
            </Text>
            <View style={styles.row2}>
              <View style={styles.col}>
                <Text style={styles.fieldLabel}>Precio</Text>
                <View style={styles.moneyInputWrap}>
                  <Text style={styles.moneyPrefix}>$</Text>
                  <TextInput
                    style={styles.moneyInput}
                    value={formatoMiles(form.precio)}
                    onChangeText={(t) => cambiar('precio', soloDigitos(t, 9))}
                    placeholder="0"
                    placeholderTextColor={COLORS.textTertiary}
                    keyboardType="numeric"
                  />
                </View>
              </View>
              <View style={styles.col}>
                <Text style={styles.fieldLabel}>Duración (minutos)</Text>
                <TextInput
                  style={styles.input}
                  value={form.duracion}
                  onChangeText={(t) => cambiar('duracion', soloDigitos(t, 4))}
                  placeholder="60"
                  placeholderTextColor={COLORS.textTertiary}
                  keyboardType="numeric"
                />
              </View>
            </View>
          </View>

          <View style={styles.formCard}>
            <Text style={styles.formSectionTitle}>Oferta</Text>
            <Text style={styles.formSectionDesc}>
              Indica el descuento y su vigencia. Usa 0 si no hay oferta.
            </Text>

            <Text style={styles.fieldLabel}>Oferta (%)</Text>
            <TextInput
              style={styles.input}
              value={form.oferta}
              onChangeText={(t) => cambiar('oferta', soloPorcentaje(t))}
              placeholder="0"
              placeholderTextColor={COLORS.textTertiary}
              keyboardType="numeric"
              maxLength={3}
            />

            {ofertaNum > 0 && (
              <View style={styles.row2}>
                <View style={styles.col}>
                  <Text style={styles.fieldLabel}>Inicio de oferta</Text>
                  <DatePickerField
                    value={form.ofertaInicioTexto}
                    onChange={(v) => cambiar('ofertaInicioTexto', v)}
                    title="Inicio de oferta"
                    placeholder="dd/mm/aaaa"
                    maxDate={hoyISO()}
                  />
                </View>
                <View style={styles.col}>
                  <Text style={styles.fieldLabel}>Término de oferta</Text>
                  <DatePickerField
                    value={form.ofertaFinTexto}
                    onChange={(v) => cambiar('ofertaFinTexto', v)}
                    title="Término de oferta"
                    placeholder="dd/mm/aaaa"
                    minDate={ddmmaaaaAISO(form.ofertaInicioTexto) || undefined}
                  />
                </View>
              </View>
            )}
          </View>

          <ImagePickerCard
            title="Imagen del servicio"
            description="Se sube al servidor en formato JPG, PNG o WebP (máx. 5 MB)."
            value={form.imagen}
            onChange={(img) => cambiar('imagen', img)}
            disabled={guardando}
          />

          <View style={styles.formCard}>
            <Text style={styles.formSectionTitle}>Requiere restricción de edad</Text>
            <Text style={styles.formSectionDesc}>
              Activa o desactiva la venta para usuarios menores de 18 años.
            </Text>
            <View style={styles.switchRow}>
              <View style={styles.switchInfo}>
                <Text style={styles.switchState}>
                  {form.restriccionEdad ? 'Sí' : 'No'}
                </Text>
                <Text style={styles.switchSub}>
                  {form.restriccionEdad
                    ? 'Este servicio es solo para mayores de 18 años.'
                    : 'Este servicio es para todas las edades.'}
                </Text>
              </View>
              <Switch
                value={form.restriccionEdad}
                onValueChange={(v) => cambiar('restriccionEdad', v)}
                trackColor={{ false: '#D1D5DB', true: COLORS.primary }}
                thumbColor={COLORS.white}
              />
            </View>
          </View>

          {Boolean(error) && (
            <View style={styles.formErrorBox}>
              <Ionicons name="alert-circle-outline" size={18} color={COLORS.primaryDark} />
              <Text style={styles.formErrorText}>{error}</Text>
            </View>
          )}
        </ScrollView>

        {!tecladoAbierto && (
          <View
            style={[
              styles.modalFooter,
              { paddingBottom: Math.max(Math.min(insets.bottom, 48), 12) },
            ]}
          >
            <TouchableOpacity
              activeOpacity={0.75}
              style={styles.cancelBtn}
              onPress={onClose}
              disabled={guardando}
            >
              <Text style={styles.cancelBtnText}>Cancelar</Text>
            </TouchableOpacity>
            <TouchableOpacity
              activeOpacity={0.85}
              style={[styles.saveBtn, guardando && styles.btnDisabled]}
              onPress={handleGuardar}
              disabled={guardando}
            >
              {guardando ? (
                <ActivityIndicator size="small" color={COLORS.white} />
              ) : (
                <Text style={styles.saveBtnText}>
                  {editando ? 'Guardar cambios' : 'Guardar servicio'}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        )}
      </KeyboardAvoidingView>
    </Modal>
  );
}

export default function SellerServicesScreen({ onBack }) {
  const insets = useSafeAreaInsets();
  const { unreadNotificationsCount, openNotifications, showToast } = useStore();

  const [servicios, setServicios] = useState([]);
  const [categorias, setCategorias] = useState([]);
  const [categoriasPorId, setCategoriasPorId] = useState({});
  const [cargando, setCargando] = useState(true);
  const [refrescando, setRefrescando] = useState(false);
  const [error, setError] = useState('');

  const [busqueda, setBusqueda] = useState('');
  const [orden, setOrden] = useState('');
  const [filtro, setFiltro] = useState('');
  const [pagina, setPagina] = useState(1);

  const [ordenSheetVisible, setOrdenSheetVisible] = useState(false);
  const [filtroSheetVisible, setFiltroSheetVisible] = useState(false);

  const [formVisible, setFormVisible] = useState(false);
  const [servicioEditando, setServicioEditando] = useState(null);

  const [servicioEliminar, setServicioEliminar] = useState(null);
  const [eliminando, setEliminando] = useState(false);

  // BACKEND: GET /api/servicios/mis-servicios y GET /api/categorias
  const cargarDatos = useCallback(async (esRefresh = false) => {
    if (esRefresh) setRefrescando(true);
    else setCargando(true);
    try {
      const [srvs, cats] = await Promise.all([
        listarMisServicios(),
        listarCategoriasServicio(),
      ]);
      setServicios(srvs);
      setCategorias(cats.opciones);
      setCategoriasPorId(cats.porId);
      setError('');
    } catch (e) {
      setError(e?.message || 'No pudimos cargar tus servicios.');
    } finally {
      if (esRefresh) setRefrescando(false);
      else setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargarDatos(false);
  }, [cargarDatos]);

  const mayores = useMemo(
    () => servicios.filter((s) => s.restriccionEdad).length,
    [servicios]
  );
  const precioPromedio = useMemo(
    () =>
      servicios.length
        ? Math.round(
            servicios.reduce((acc, s) => acc + Number(s.precio || 0), 0) /
              servicios.length
          )
        : 0,
    [servicios]
  );
  const enOferta = useMemo(
    () => servicios.filter((s) => s.estadoOferta === 'vigente').length,
    [servicios]
  );

  const filtrados = useMemo(() => {
    const q = normalizar(busqueda.trim());
    return servicios.filter((s) => {
      if (filtro === 'oferta' && s.estadoOferta !== 'vigente') return false;
      if (filtro === 'mayores' && !s.restriccionEdad) return false;
      if (filtro === 'todos' && s.restriccionEdad) return false;
      if (filtro === 'online' && normalizar(s.modalidad) !== 'online') return false;
      if (q) {
        const cat = normalizar(categoriasPorId[s.categoriaId] ?? '');
        const coincide =
          normalizar(s.nombre).includes(q) ||
          normalizar(s.codigo).includes(q) ||
          cat.includes(q);
        if (!coincide) return false;
      }
      return true;
    });
  }, [servicios, filtro, busqueda, categoriasPorId]);

  const ordenados = useMemo(() => {
    if (!orden || !COMPARADORES[orden]) return filtrados;
    return [...filtrados].sort(COMPARADORES[orden]);
  }, [filtrados, orden]);

  const totalPaginas = Math.max(1, Math.ceil(ordenados.length / POR_PAGINA));
  const paginaActual = Math.min(pagina, totalPaginas);
  const inicio = (paginaActual - 1) * POR_PAGINA;
  const visibles = ordenados.slice(inicio, inicio + POR_PAGINA);
  const desde = ordenados.length === 0 ? 0 : inicio + 1;
  const hasta = inicio + visibles.length;

  const sinFiltrosActivos = !orden && !filtro && !busqueda.trim();
  const labelOrdenActual = ORDEN_OPCIONES.find((o) => o.key === orden)?.label;
  const labelFiltroActual = FILTRO_OPCIONES.find((o) => o.key === filtro)?.label;

  const verTodos = () => {
    setOrden('');
    setFiltro('');
    setBusqueda('');
    setPagina(1);
  };

  const abrirNuevo = () => {
    setServicioEditando(null);
    setFormVisible(true);
  };

  const abrirEditar = (s) => {
    setServicioEditando(s);
    setFormVisible(true);
  };

  const handleSaved = async (mensaje) => {
    setFormVisible(false);
    setServicioEditando(null);
    showToast(mensaje, 'success');
    await cargarDatos(true);
  };

  // BACKEND: DELETE /api/servicios/{id}
  const confirmarEliminacion = async () => {
    if (!servicioEliminar || eliminando) return;
    setEliminando(true);
    try {
      await eliminarServicio(servicioEliminar.id);
      setServicioEliminar(null);
      showToast('Servicio eliminado correctamente', 'delete');
      await cargarDatos(true);
    } catch (e) {
      showToast(e?.message || 'No se pudo eliminar el servicio', 'error');
    } finally {
      setEliminando(false);
    }
  };

  const sinDatosPorError = Boolean(error) && servicios.length === 0;

  return (
    <View style={styles.screen}>
      <View style={[styles.header, { paddingTop: Math.max(insets.top, 8) + 6 }]}>
        <View style={styles.headerLeft}>
          <Image source={LOGO} style={styles.headerLogo} resizeMode="contain" />
          <Text style={styles.headerBrand}>Ahorraton</Text>
        </View>

        <TouchableOpacity
          onPress={openNotifications}
          style={styles.bellBtn}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          accessibilityRole="button"
          accessibilityLabel="Notificaciones"
        >
          <Ionicons name="notifications-outline" size={23} color={COLORS.white} />
          {unreadNotificationsCount > 0 && (
            <View style={styles.bellBadge}>
              <Text style={styles.bellBadgeText}>
                {unreadNotificationsCount > 99 ? '99+' : unreadNotificationsCount}
              </Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(Math.min(insets.bottom, 48), 20) + 12 },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refrescando}
            onRefresh={() => cargarDatos(true)}
            colors={[COLORS.primary]}
            tintColor={COLORS.primary}
          />
        }
      >
        <View style={styles.topBlock}>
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
              <Text style={styles.eyebrow}>Panel de vendedor</Text>
              <Text style={styles.title} numberOfLines={1}>
                Gestión de servicios
              </Text>
            </View>
          </View>
          <Text style={styles.subtitle}>
            Administra los servicios que ofreces, su precio, duración y disponibilidad.
          </Text>
          <TouchableOpacity
            activeOpacity={0.85}
            style={styles.newBtn}
            onPress={abrirNuevo}
            accessibilityRole="button"
            accessibilityLabel="Nuevo servicio"
          >
            <Ionicons name="add" size={18} color={COLORS.white} />
            <Text style={styles.newBtnText}>Nuevo servicio</Text>
          </TouchableOpacity>
        </View>

        {Boolean(error) && (
          <View style={styles.errorBanner}>
            <Ionicons name="alert-circle-outline" size={20} color={COLORS.primaryDark} />
            <Text style={styles.errorBannerText}>{error}</Text>
            <TouchableOpacity
              style={styles.retryBtn}
              onPress={() => cargarDatos(false)}
            >
              <Text style={styles.retryBtnText}>Reintentar</Text>
            </TouchableOpacity>
          </View>
        )}

        {cargando ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color={COLORS.primary} />
            <Text style={styles.loadingText}>Cargando servicios...</Text>
          </View>
        ) : !sinDatosPorError ? (
          <>
            <View style={styles.kpiCard}>
              <View style={styles.kpiRow}>
                <View style={[styles.kpiCell, styles.kpiCellRightBorder]}>
                  <Text style={styles.kpiLabel}>Total de servicios</Text>
                  <Text style={styles.kpiValue}>{servicios.length}</Text>
                </View>
                <View style={styles.kpiCell}>
                  <Text style={styles.kpiLabel}>Solo mayores de 18</Text>
                  <Text style={styles.kpiValue}>{mayores}</Text>
                </View>
              </View>
              <View style={[styles.kpiRow, styles.kpiRowTopBorder]}>
                <View style={[styles.kpiCell, styles.kpiCellRightBorder]}>
                  <Text style={styles.kpiLabel}>Precio promedio</Text>
                  <Text style={styles.kpiValue} numberOfLines={1} adjustsFontSizeToFit>
                    {formatoCLP(precioPromedio)}
                  </Text>
                </View>
                <View style={styles.kpiCell}>
                  <Text style={styles.kpiLabel}>Servicios en oferta</Text>
                  <Text style={styles.kpiValue}>{enOferta}</Text>
                </View>
              </View>
            </View>

            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Servicios</Text>
              <Text style={styles.sectionCount}>
                {ordenados.length} {ordenados.length === 1 ? 'servicio' : 'servicios'}
              </Text>
            </View>

            <View style={styles.searchWrap}>
              <Ionicons name="search-outline" size={18} color={COLORS.textSecondary} />
              <TextInput
                style={styles.searchInput}
                value={busqueda}
                onChangeText={(t) => {
                  setBusqueda(t);
                  setPagina(1);
                }}
                placeholder="Buscar por servicio o código"
                placeholderTextColor={COLORS.textTertiary}
                autoCorrect={false}
              />
              {busqueda.length > 0 && (
                <TouchableOpacity
                  onPress={() => {
                    setBusqueda('');
                    setPagina(1);
                  }}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Ionicons name="close-circle" size={18} color={COLORS.textTertiary} />
                </TouchableOpacity>
              )}
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.pillsRow}
            >
              <TouchableOpacity
                activeOpacity={0.75}
                style={[styles.pill, sinFiltrosActivos && styles.pillActive]}
                onPress={verTodos}
              >
                <Text
                  style={[
                    styles.pillText,
                    sinFiltrosActivos && styles.pillTextActive,
                  ]}
                >
                  Todos
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.75}
                style={[styles.pill, Boolean(orden) && styles.pillActive]}
                onPress={() => setOrdenSheetVisible(true)}
              >
                <Ionicons
                  name="swap-vertical-outline"
                  size={15}
                  color={orden ? COLORS.primaryDark : COLORS.textPrimary}
                />
                <Text
                  style={[
                    styles.pillText,
                    Boolean(orden) && styles.pillTextActive,
                  ]}
                >
                  {orden ? labelOrdenActual : 'Ordenar'}
                </Text>
                <Ionicons
                  name="chevron-down"
                  size={14}
                  color={orden ? COLORS.primaryDark : COLORS.textSecondary}
                />
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.75}
                style={[styles.pill, Boolean(filtro) && styles.pillActive]}
                onPress={() => setFiltroSheetVisible(true)}
              >
                <Ionicons
                  name="options-outline"
                  size={15}
                  color={filtro ? COLORS.primaryDark : COLORS.textPrimary}
                />
                <Text
                  style={[
                    styles.pillText,
                    Boolean(filtro) && styles.pillTextActive,
                  ]}
                >
                  {filtro ? labelFiltroActual : 'Filtros'}
                </Text>
                <Ionicons
                  name="chevron-down"
                  size={14}
                  color={filtro ? COLORS.primaryDark : COLORS.textSecondary}
                />
              </TouchableOpacity>
            </ScrollView>

            {visibles.length === 0 ? (
              <View style={styles.emptyCard}>
                <Ionicons name="construct-outline" size={36} color={COLORS.textTertiary} />
                <Text style={styles.emptyTitle}>
                  {servicios.length === 0
                    ? 'Aún no tienes servicios'
                    : 'Sin coincidencias'}
                </Text>
                <Text style={styles.emptySub}>
                  {servicios.length === 0
                    ? 'Publica tu primer servicio para empezar a recibir clientes.'
                    : 'Prueba cambiando la búsqueda o los filtros aplicados.'}
                </Text>
                {servicios.length === 0 ? (
                  <TouchableOpacity
                    activeOpacity={0.85}
                    style={styles.emptyBtn}
                    onPress={abrirNuevo}
                  >
                    <Text style={styles.emptyBtnText}>+ Nuevo servicio</Text>
                  </TouchableOpacity>
                ) : (
                  <TouchableOpacity
                    activeOpacity={0.75}
                    style={styles.emptyResetBtn}
                    onPress={verTodos}
                  >
                    <Text style={styles.emptyResetBtnText}>Ver todos</Text>
                  </TouchableOpacity>
                )}
              </View>
            ) : (
              visibles.map((item) => {
                const categoriaNombre =
                  categoriasPorId[item.categoriaId] || 'Sin categoría';
                const ofertaVigente =
                  item.oferta > 0 && item.estadoOferta === 'vigente';
                const metaTexto = `${item.duracion} min${
                  item.modalidad ? ` · ${item.modalidad}` : ''
                }`;

                return (
                  <View key={item.id} style={styles.serviceCard}>
                    <View style={styles.cardTop}>
                      <View style={styles.cardTitleBlock}>
                        <Text style={styles.cardTitle} numberOfLines={2}>
                          {item.nombre}
                        </Text>
                        <Text style={styles.cardCat} numberOfLines={1}>
                          {categoriaNombre}
                        </Text>
                      </View>
                      <Text style={styles.cardCode}>{item.codigo || '—'}</Text>
                    </View>

                    <View style={styles.cardDivider} />

                    <View style={styles.priceMetaRow}>
                      {ofertaVigente ? (
                        <View style={styles.priceOfferGroup}>
                          <Text style={styles.cardPriceOffer}>
                            {formatoCLP(precioConDescuento(item.precio, item.oferta))}
                          </Text>
                          <Text style={styles.cardPriceOld}>
                            {formatoCLP(item.precio)}
                          </Text>
                        </View>
                      ) : (
                        <Text style={styles.cardPrice}>{formatoCLP(item.precio)}</Text>
                      )}
                      <Text style={styles.cardMeta} numberOfLines={1}>
                        {metaTexto}
                      </Text>
                    </View>

                    <View style={styles.badgesRow}>
                      <View
                        style={[
                          styles.ageBadge,
                          item.restriccionEdad
                            ? styles.ageBadgeAdult
                            : styles.ageBadgeAll,
                        ]}
                      >
                        <Text
                          style={[
                            styles.ageBadgeText,
                            item.restriccionEdad
                              ? styles.ageBadgeTextAdult
                              : styles.ageBadgeTextAll,
                          ]}
                        >
                          {item.restriccionEdad ? '+18 · Solo mayores' : 'Todo público'}
                        </Text>
                      </View>

                      {item.oferta > 0 ? (
                        <Text
                          style={[
                            styles.offerLabel,
                            ofertaVigente && styles.offerLabelActive,
                            item.estadoOferta === 'programada' &&
                              styles.offerLabelScheduled,
                          ]}
                        >
                          -{item.oferta}% ·{' '}
                          {TEXTOS_OFERTA[item.estadoOferta] || 'Oferta'}
                        </Text>
                      ) : (
                        <Text style={styles.noOfferLabel}>Sin oferta</Text>
                      )}
                    </View>

                    <View style={styles.cardActions}>
                      <TouchableOpacity
                        activeOpacity={0.75}
                        style={styles.editBtn}
                        onPress={() => abrirEditar(item)}
                        accessibilityRole="button"
                        accessibilityLabel={`Editar ${item.nombre}`}
                      >
                        <Ionicons
                          name="create-outline"
                          size={16}
                          color={COLORS.textPrimary}
                        />
                        <Text style={styles.editBtnText}>Editar</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        activeOpacity={0.75}
                        style={styles.deleteBtn}
                        onPress={() => setServicioEliminar(item)}
                        accessibilityRole="button"
                        accessibilityLabel={`Eliminar ${item.nombre}`}
                      >
                        <Ionicons
                          name="trash-outline"
                          size={16}
                          color={COLORS.primaryDark}
                        />
                        <Text style={styles.deleteBtnText}>Eliminar</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })
            )}

            {ordenados.length > 0 && (
              <View style={styles.footerRow}>
                <Text style={styles.footerText}>
                  Mostrando {desde}–{hasta} de {ordenados.length}{' '}
                  {ordenados.length === 1 ? 'servicio' : 'servicios'}
                </Text>

                {totalPaginas > 1 && (
                  <View style={styles.pagination}>
                    <TouchableOpacity
                      style={[
                        styles.pageBtn,
                        paginaActual === 1 && styles.pageBtnDisabled,
                      ]}
                      disabled={paginaActual === 1}
                      onPress={() => setPagina(paginaActual - 1)}
                    >
                      <Ionicons
                        name="chevron-back"
                        size={16}
                        color={
                          paginaActual === 1
                            ? COLORS.textTertiary
                            : COLORS.textPrimary
                        }
                      />
                    </TouchableOpacity>
                    <Text style={styles.pageIndicator}>
                      {paginaActual} / {totalPaginas}
                    </Text>
                    <TouchableOpacity
                      style={[
                        styles.pageBtn,
                        paginaActual === totalPaginas && styles.pageBtnDisabled,
                      ]}
                      disabled={paginaActual === totalPaginas}
                      onPress={() => setPagina(paginaActual + 1)}
                    >
                      <Ionicons
                        name="chevron-forward"
                        size={16}
                        color={
                          paginaActual === totalPaginas
                            ? COLORS.textTertiary
                            : COLORS.textPrimary
                        }
                      />
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            )}
          </>
        ) : null}
      </ScrollView>

      <OptionSheetModal
        visible={ordenSheetVisible}
        title="Ordenar servicios"
        options={ORDEN_OPCIONES}
        value={orden}
        onSelect={(key) => {
          setOrden(key);
          setPagina(1);
        }}
        onClose={() => setOrdenSheetVisible(false)}
      />

      <OptionSheetModal
        visible={filtroSheetVisible}
        title="Filtrar servicios"
        options={FILTRO_OPCIONES}
        value={filtro}
        onSelect={(key) => {
          setFiltro(key);
          setPagina(1);
        }}
        onClose={() => setFiltroSheetVisible(false)}
      />

      <ServiceFormModal
        visible={formVisible}
        servicio={servicioEditando}
        categorias={categorias}
        unreadNotificationsCount={unreadNotificationsCount}
        onOpenNotifications={openNotifications}
        onClose={() => {
          setFormVisible(false);
          setServicioEditando(null);
        }}
        onSaved={handleSaved}
      />

      <Modal
        visible={Boolean(servicioEliminar)}
        transparent
        animationType="fade"
        onRequestClose={() => !eliminando && setServicioEliminar(null)}
      >
        <View style={styles.confirmBackdrop}>
          <View style={styles.confirmCard}>
            <Text style={styles.confirmTitle}>Eliminar servicio</Text>
            <Text style={styles.confirmBody}>
              ¿Seguro que quieres eliminar "{servicioEliminar?.nombre}"? Esta acción
              no se puede deshacer.
            </Text>
            <View style={styles.confirmActions}>
              <TouchableOpacity
                activeOpacity={0.75}
                style={styles.cancelBtn}
                disabled={eliminando}
                onPress={() => setServicioEliminar(null)}
              >
                <Text style={styles.cancelBtnText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                activeOpacity={0.85}
                style={[styles.confirmDeleteBtn, eliminando && styles.btnDisabled]}
                disabled={eliminando}
                onPress={confirmarEliminacion}
              >
                {eliminando ? (
                  <ActivityIndicator size="small" color={COLORS.white} />
                ) : (
                  <Text style={styles.saveBtnText}>Eliminar</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#FAFAFA' },
  header: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 14,
    paddingBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerBackBtn: { paddingRight: 2 },
  headerLogo: { width: 28, height: 28 },
  headerBrand: { color: COLORS.white, fontSize: 19, fontWeight: '800', letterSpacing: -0.3 },
  bellBtn: { position: 'relative', padding: 4 },
  bellBadge: {
    position: 'absolute',
    top: -1,
    right: -2,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  bellBadgeText: { color: COLORS.primaryDark, fontSize: 9.5, fontWeight: '800' },
  scroll: { flex: 1 },
  content: { paddingHorizontal: 14, paddingTop: 14 },
  topBlock: { marginBottom: 14 },
  eyebrow: { fontSize: 12, fontWeight: '700', color: COLORS.primaryDark, marginBottom: 2 },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 8,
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
  titleCol: { flex: 1, minWidth: 0 },
  title: { fontSize: 21, fontWeight: '800', color: COLORS.textPrimary, letterSpacing: -0.3 },
  newBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 10,
    marginTop: 12,
  },
  newBtnText: { color: COLORS.white, fontSize: 14, fontWeight: '700' },
  subtitle: { fontSize: 13, lineHeight: 18, color: COLORS.textSecondary },
  errorBanner: {
    backgroundColor: COLORS.accentSoft,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#FECACA',
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  errorBannerText: { flex: 1, fontSize: 12.5, color: COLORS.primaryDark },
  retryBtn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6, backgroundColor: COLORS.primaryDark },
  retryBtnText: { color: COLORS.white, fontSize: 12, fontWeight: '700' },
  loadingBox: { alignItems: 'center', justifyContent: 'center', paddingVertical: 54, gap: 10 },
  loadingText: { fontSize: 13.5, color: COLORS.textSecondary },
  kpiCard: {
    backgroundColor: COLORS.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
    marginBottom: 18,
  },
  kpiRow: { flexDirection: 'row' },
  kpiRowTopBorder: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.border },
  kpiCell: { flex: 1, paddingVertical: 13, paddingHorizontal: 14 },
  kpiCellRightBorder: { borderRightWidth: StyleSheet.hairlineWidth, borderRightColor: COLORS.border },
  kpiLabel: { fontSize: 11.5, color: COLORS.textSecondary, marginBottom: 4 },
  kpiValue: { fontSize: 21, fontWeight: '800', color: COLORS.textPrimary, letterSpacing: -0.3 },
  sectionHeader: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 10 },
  sectionTitle: { fontSize: 17.5, fontWeight: '800', color: COLORS.textPrimary },
  sectionCount: { fontSize: 12.5, color: COLORS.textSecondary },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 22,
    paddingHorizontal: 14,
    height: 44,
    marginBottom: 10,
  },
  searchInput: { flex: 1, fontSize: 14, color: COLORS.textPrimary, paddingVertical: 0 },
  pillsRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingBottom: 14 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  pillActive: { backgroundColor: COLORS.accentSoft, borderColor: '#FECACA' },
  pillText: { fontSize: 13, fontWeight: '600', color: COLORS.textPrimary },
  pillTextActive: { color: COLORS.primaryDark },
  serviceCard: {
    backgroundColor: COLORS.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    marginBottom: 12,
  },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 },
  cardTitleBlock: { flex: 1 },
  cardTitle: { fontSize: 15, fontWeight: '700', color: COLORS.textPrimary },
  cardCat: { fontSize: 12.5, color: COLORS.textSecondary, marginTop: 2 },
  cardCode: { fontSize: 12, fontWeight: '600', color: COLORS.textSecondary, marginTop: 2 },
  cardDivider: { height: StyleSheet.hairlineWidth, backgroundColor: COLORS.border, marginVertical: 11 },
  priceMetaRow: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', gap: 8, marginBottom: 8 },
  priceOfferGroup: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  cardPrice: { fontSize: 16.5, fontWeight: '800', color: COLORS.textPrimary },
  cardPriceOffer: { fontSize: 16.5, fontWeight: '800', color: COLORS.success },
  cardPriceOld: { fontSize: 12.5, color: COLORS.textTertiary, textDecorationLine: 'line-through' },
  cardMeta: { fontSize: 12.5, color: COLORS.textSecondary },
  badgesRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  ageBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  ageBadgeAll: { backgroundColor: '#F3F4F6' },
  ageBadgeAdult: { backgroundColor: COLORS.accentSoft },
  ageBadgeText: { fontSize: 11, fontWeight: '700' },
  ageBadgeTextAll: { color: '#4B5563' },
  ageBadgeTextAdult: { color: COLORS.primaryDark },
  noOfferLabel: { fontSize: 12, color: COLORS.textSecondary },
  offerLabel: { fontSize: 12, fontWeight: '600', color: COLORS.textSecondary },
  offerLabelActive: { color: COLORS.success },
  offerLabelScheduled: { color: '#B45309' },
  cardActions: { flexDirection: 'row', gap: 10 },
  editBtn: {
    flex: 1,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#F5F5F5',
    borderWidth: 1,
    borderColor: COLORS.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  editBtnText: { fontSize: 13.5, fontWeight: '600', color: COLORS.textPrimary },
  deleteBtn: {
    flex: 1,
    height: 40,
    borderRadius: 10,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: '#FECACA',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  deleteBtnText: { fontSize: 13.5, fontWeight: '600', color: COLORS.primaryDark },
  emptyCard: {
    backgroundColor: COLORS.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    paddingVertical: 32,
    paddingHorizontal: 20,
    marginBottom: 14,
  },
  emptyTitle: { fontSize: 15.5, fontWeight: '700', color: COLORS.textPrimary, marginTop: 10 },
  emptySub: { fontSize: 13, color: COLORS.textSecondary, textAlign: 'center', marginTop: 4, lineHeight: 18 },
  emptyBtn: { marginTop: 14, backgroundColor: COLORS.primaryDark, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 8 },
  emptyBtnText: { color: COLORS.white, fontSize: 13.5, fontWeight: '700' },
  emptyResetBtn: { marginTop: 14, backgroundColor: COLORS.accentSoft, paddingHorizontal: 16, paddingVertical: 9, borderRadius: 8 },
  emptyResetBtnText: { color: COLORS.primaryDark, fontSize: 13.5, fontWeight: '700' },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 4,
    paddingBottom: 6,
    flexWrap: 'wrap',
    gap: 10,
  },
  footerText: { fontSize: 12, color: COLORS.textSecondary },
  pagination: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  pageBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pageBtnDisabled: { backgroundColor: '#F3F4F6' },
  pageIndicator: { fontSize: 12.5, fontWeight: '600', color: COLORS.textPrimary, minWidth: 42, textAlign: 'center' },
  sheetBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  sheetCard: { backgroundColor: COLORS.white, borderTopLeftRadius: 16, borderTopRightRadius: 16, paddingTop: 14 },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.border,
  },
  sheetTitle: { fontSize: 16, fontWeight: '700', color: COLORS.textPrimary },
  sheetOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.border,
  },
  sheetOptionSelected: { backgroundColor: COLORS.accentSoft },
  sheetOptionText: { fontSize: 14.5, color: COLORS.textPrimary },
  sheetOptionTextSelected: { fontWeight: '700', color: COLORS.primaryDark },
  modalScreen: { flex: 1, backgroundColor: '#FAFAFA' },
  formHeader: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 14,
    paddingBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalScroll: { flex: 1 },
  modalContent: { paddingHorizontal: 14, paddingTop: 12, paddingBottom: 24 },
  formBackLink: { flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start', marginBottom: 4 },
  formBackText: { fontSize: 13, fontWeight: '600', color: COLORS.primaryDark },
  formPageTitle: { fontSize: 24, fontWeight: '800', color: COLORS.textPrimary, letterSpacing: -0.4, marginBottom: 12 },
  formCard: {
    backgroundColor: COLORS.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#EDEDED',
    padding: 14,
    marginBottom: 12,
  },
  formSectionTitle: { fontSize: 15.5, fontWeight: '800', color: COLORS.textPrimary, marginBottom: 2 },
  formSectionDesc: { fontSize: 12, color: COLORS.textSecondary, marginBottom: 6, lineHeight: 17 },
  fieldLabel: { fontSize: 12.5, fontWeight: '700', color: COLORS.textPrimary, marginBottom: 5, marginTop: 9 },
  input: {
    height: 44,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: '#FAFAFA',
    paddingHorizontal: 12,
    fontSize: 14,
    color: COLORS.textPrimary,
  },
  inputMultiline: { height: 84, paddingTop: 10, paddingBottom: 10 },
  moneyInputWrap: {
    height: 44,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: '#FAFAFA',
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  moneyPrefix: { fontSize: 14, fontWeight: '600', color: COLORS.textSecondary },
  moneyInput: { flex: 1, fontSize: 14, color: COLORS.textPrimary, paddingVertical: 0 },
  row2: { flexDirection: 'row', gap: 10 },
  col: { flex: 1 },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 6 },
  switchInfo: { flex: 1 },
  switchState: { fontSize: 13.5, fontWeight: '700', color: COLORS.textPrimary },
  switchSub: { fontSize: 11.5, color: COLORS.textSecondary, marginTop: 2, lineHeight: 16 },
  formErrorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.accentSoft,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FECACA',
    padding: 10,
    marginBottom: 12,
  },
  formErrorText: { flex: 1, fontSize: 12.5, color: COLORS.primaryDark },
  modalFooter: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 14,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#EDEDED',
    backgroundColor: COLORS.white,
  },
  cancelBtn: {
    flex: 0.7,
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: { fontSize: 14, fontWeight: '600', color: COLORS.textPrimary },
  saveBtn: {
    flex: 1.6,
    height: 44,
    borderRadius: 10,
    backgroundColor: COLORS.primaryDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: { fontSize: 14, fontWeight: '700', color: COLORS.white },
  btnDisabled: { opacity: 0.65 },
  confirmBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center', padding: 20 },
  confirmCard: { width: '100%', maxWidth: 360, backgroundColor: COLORS.white, borderRadius: 14, padding: 18 },
  confirmTitle: { fontSize: 17, fontWeight: '800', color: COLORS.textPrimary, marginBottom: 6 },
  confirmBody: { fontSize: 13.5, color: COLORS.textSecondary, lineHeight: 20, marginBottom: 16 },
  confirmActions: { flexDirection: 'row', gap: 10 },
  confirmDeleteBtn: {
    flex: 1,
    height: 44,
    borderRadius: 10,
    backgroundColor: COLORS.primaryDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
