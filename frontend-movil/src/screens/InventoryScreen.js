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
  actualizarProducto,
  caracteristicasAFilas,
  crearProducto,
  eliminarProducto,
  filasACaracteristicas,
  formatoMiles,
  isoADDMMAAAA,
  listarCategoriasProducto,
  listarMisProductos,
  nuevoIdCaracteristica,
  soloCodigo,
  soloPorcentaje,
} from '../services/inventoryService';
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
  { key: 'stockAsc', label: 'Stock: menor a mayor' },
  { key: 'stockDesc', label: 'Stock: mayor a menor' },
];

const FILTRO_OPCIONES = [
  { key: '', label: 'Todos los productos' },
  { key: 'oferta', label: 'En oferta vigente' },
  { key: 'bajo', label: 'Stock bajo (≤ 3)' },
  { key: 'sin', label: 'Sin stock (0)' },
];

const COMPARADORES = {
  nombre: (a, b) => a.nombre.localeCompare(b.nombre, 'es'),
  precioAsc: (a, b) => a.precio - b.precio,
  precioDesc: (a, b) => b.precio - a.precio,
  stockAsc: (a, b) => a.stock - b.stock,
  stockDesc: (a, b) => b.stock - a.stock,
};

const normalizar = (texto) =>
  String(texto ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

const obtenerEstadoStock = (producto) => {
  if (!producto.visible && producto.stock > 0) {
    return { label: 'Oculto', bg: '#F3F4F6', fg: '#4B5563' };
  }
  if (producto.stock <= 0) {
    return { label: 'Sin stock', bg: COLORS.accentSoft, fg: COLORS.primaryDark };
  }
  if (producto.stock <= 3) {
    return { label: 'Stock bajo', bg: '#FEF3C7', fg: '#B45309' };
  }
  return { label: 'En stock', bg: '#DCFCE7', fg: '#15803D' };
};

const FORM_INICIAL = {
  nombre: '',
  sku: '',
  descripcion: '',
  categoriaId: '',
  precio: '',
  stock: '',
  peso: '',
  alto: '',
  ancho: '',
  imagen: null,
  restriccionEdad: false,
  visible: true,
  oferta: '0',
  ofertaInicioTexto: '',
  ofertaFinTexto: '',
};

function ProductThumbnail({ uri, size = 50 }) {
  const [fallo, setFallo] = useState(false);

  useEffect(() => {
    setFallo(false);
  }, [uri]);

  if (uri && !fallo) {
    return (
      <Image
        source={{ uri }}
        style={[styles.thumbImg, { width: size, height: size }]}
        resizeMode="cover"
        onError={() => setFallo(true)}
      />
    );
  }

  return (
    <View style={[styles.thumbPlaceholder, { width: size, height: size }]}>
      <Ionicons name="cube-outline" size={24} color={COLORS.textSecondary} />
    </View>
  );
}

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

function ProductFormModal({
  visible,
  producto,
  categorias,
  unreadNotificationsCount = 0,
  onOpenNotifications,
  onClose,
  onSaved,
}) {
  const insets = useSafeAreaInsets();
  const editando = Boolean(producto);

  const [form, setForm] = useState(FORM_INICIAL);
  const [filasCarac, setFilasCarac] = useState([]);
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setError('');
    setGuardando(false);
    if (producto) {
      const c = producto._caracteristicas ?? {};
      setForm({
        nombre: producto.nombre ?? '',
        sku: producto.sku ?? '',
        descripcion: producto.descripcion ?? '',
        categoriaId: producto.categoriaId ?? '',
        precio: producto.precio != null ? String(Math.round(Number(producto.precio))) : '',
        stock: producto.stock != null ? String(producto.stock) : '0',
        peso: c.peso != null ? String(c.peso) : '',
        alto: c.alto_cm != null ? String(c.alto_cm) : '',
        ancho: c.ancho_cm != null ? String(c.ancho_cm) : '',
        imagen: producto.imagen ?? null,
        restriccionEdad: Boolean(producto.restriccionEdad),
        visible: producto.visible !== false,
        oferta: producto.oferta > 0 ? String(producto.oferta) : '0',
        ofertaInicioTexto: isoADDMMAAAA(producto.ofertaInicio),
        ofertaFinTexto: isoADDMMAAAA(producto.ofertaFin),
      });
      setFilasCarac(caracteristicasAFilas(c));
    } else {
      setForm(FORM_INICIAL);
      setFilasCarac([]);
    }
  }, [visible, producto]);

  const cambiar = (campo, valor) => setForm((f) => ({ ...f, [campo]: valor }));

  const agregarFilaCarac = () => {
    setFilasCarac((prev) => [
      ...prev,
      { id: nuevoIdCaracteristica(), etiqueta: '', valor: '' },
    ]);
  };

  const editarFilaCarac = (id, campo, valor) => {
    setFilasCarac((prev) =>
      prev.map((f) => (f.id === id ? { ...f, [campo]: valor } : f))
    );
  };

  const quitarFilaCarac = (id) => {
    setFilasCarac((prev) => prev.filter((f) => f.id !== id));
  };

  const handleGuardar = async () => {
    if (guardando) return;

    const nombre = form.nombre.trim();
    const sku = form.sku.trim();
    if (!nombre || !sku || form.categoriaId === '') {
      setError('Nombre, SKU y categoría son obligatorios.');
      return;
    }

    if (form.precio === '' || form.stock === '') {
      setError('El precio y la cantidad en stock son obligatorios.');
      return;
    }
    const precio = Number(form.precio);
    const stock = Number(form.stock);
    if (Number.isNaN(precio) || precio < 0 || Number.isNaN(stock) || stock < 0) {
      setError('El precio y la cantidad deben ser mayores o iguales a 0.');
      return;
    }
    if (!Number.isInteger(stock)) {
      setError('La cantidad en stock debe ser un número entero.');
      return;
    }

    const peso = Number(form.peso);
    const alto = Number(form.alto);
    const ancho = Number(form.ancho);
    if (!(peso > 0) || !(alto > 0) || !(ancho > 0)) {
      setError(
        'El peso, el alto y el ancho son obligatorios y deben ser mayores a 0 (se usan para calcular el envío).'
      );
      return;
    }

    let oferta = 0;
    let ofertaInicio = '';
    let ofertaFin = '';
    if (editando) {
      oferta = Number(form.oferta || 0);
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
        if (ofertaFin < ofertaInicio) {
          setError('La fecha de término no puede ser anterior a la de inicio.');
          return;
        }
      }
    }

    const datos = {
      id: producto?.id,
      nombre,
      sku,
      descripcion: form.descripcion.trim(),
      categoriaId: Number(form.categoriaId),
      precio,
      stock,
      restriccionEdad: form.restriccionEdad,
      visible: form.visible,
      oferta,
      ofertaInicio,
      ofertaFin,
      imagen: form.imagen,
      _imagenRuta: producto?._imagenRuta ?? null,
      _caracteristicas: {
        ...filasACaracteristicas(filasCarac, producto?._caracteristicas),
        peso,
        alto_cm: alto,
        ancho_cm: ancho,
      },
    };

    setError('');
    setGuardando(true);
    try {
      if (editando) {
        await actualizarProducto(datos, producto);
      } else {
        await crearProducto(datos);
      }
      await onSaved(
        editando
          ? 'Producto actualizado correctamente'
          : 'Producto creado correctamente'
      );
    } catch (e) {
      setError(e?.message || 'No se pudo guardar el producto.');
    } finally {
      setGuardando(false);
    }
  };

  const stockNum = Number(form.stock || 0);
  const puedeMostrar = stockNum > 0;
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
            accessibilityLabel="Volver a inventario"
          >
            <Ionicons name="arrow-back" size={16} color={COLORS.primaryDark} />
            <Text style={styles.formBackText}>Inventario</Text>
          </TouchableOpacity>

          <Text style={styles.formPageTitle}>
            {editando ? 'Editar producto' : 'Nuevo producto'}
          </Text>

          <View style={styles.formCard}>
            <Text style={styles.formSectionTitle}>Información general</Text>
            <Text style={styles.formSectionDesc}>
              Detalles que identifican el producto en el inventario.
            </Text>

            <Text style={styles.fieldLabel}>Nombre del producto</Text>
            <TextInput
              style={styles.input}
              value={form.nombre}
              onChangeText={(t) => cambiar('nombre', t)}
              placeholder="Ej. Laptop Industrial Pro X"
              placeholderTextColor={COLORS.textTertiary}
              maxLength={100}
            />

            <Text style={styles.fieldLabel}>SKU / código</Text>
            <TextInput
              style={styles.input}
              value={form.sku}
              onChangeText={(t) => cambiar('sku', soloCodigo(t))}
              placeholder="LAP-IND-PROX"
              placeholderTextColor={COLORS.textTertiary}
              autoCapitalize="characters"
              autoCorrect={false}
            />

            <Text style={styles.fieldLabel}>Descripción del producto</Text>
            <TextInput
              style={[styles.input, styles.inputMultiline]}
              value={form.descripcion}
              onChangeText={(t) => cambiar('descripcion', t)}
              placeholder="Escribe los detalles técnicos, componentes y características principales."
              placeholderTextColor={COLORS.textTertiary}
              multiline
              textAlignVertical="top"
            />

            <Text style={styles.fieldLabel}>Categoría</Text>
            <SelectPicker
              title="Categoría del producto"
              placeholder="Selecciona las categorías"
              value={form.categoriaId}
              options={categorias}
              onSelect={(id) => cambiar('categoriaId', Number(id))}
              soft
            />
          </View>

          <View style={styles.formCard}>
            <Text style={styles.formSectionTitle}>Precios e inventario</Text>
            <Text style={styles.formSectionDesc}>
              Configura el precio y la cantidad disponible.
            </Text>
            <View style={styles.row2}>
              <View style={styles.col}>
                <Text style={styles.fieldLabel}>Precio unitario</Text>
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
                <Text style={styles.fieldLabel}>Cantidad en stock</Text>
                <TextInput
                  style={styles.input}
                  value={form.stock}
                  onChangeText={(t) => cambiar('stock', soloDigitos(t, 6))}
                  placeholder="0"
                  placeholderTextColor={COLORS.textTertiary}
                  keyboardType="numeric"
                />
              </View>
            </View>
          </View>

          <View style={styles.formCard}>
            <Text style={styles.formSectionTitle}>Peso y medidas</Text>
            <Text style={styles.formSectionDesc}>
              Obligatorios para calcular el costo de envío.
            </Text>
            <View style={styles.row3}>
              <View style={styles.col}>
                <Text style={styles.fieldLabel}>Peso (g)</Text>
                <TextInput
                  style={styles.input}
                  value={form.peso}
                  onChangeText={(t) => cambiar('peso', soloDigitos(t, 7))}
                  placeholder="0"
                  placeholderTextColor={COLORS.textTertiary}
                  keyboardType="numeric"
                />
              </View>
              <View style={styles.col}>
                <Text style={styles.fieldLabel}>Alto (cm)</Text>
                <TextInput
                  style={styles.input}
                  value={form.alto}
                  onChangeText={(t) => cambiar('alto', soloDigitos(t, 4))}
                  placeholder="0"
                  placeholderTextColor={COLORS.textTertiary}
                  keyboardType="numeric"
                />
              </View>
              <View style={styles.col}>
                <Text style={styles.fieldLabel}>Ancho (cm)</Text>
                <TextInput
                  style={styles.input}
                  value={form.ancho}
                  onChangeText={(t) => cambiar('ancho', soloDigitos(t, 4))}
                  placeholder="0"
                  placeholderTextColor={COLORS.textTertiary}
                  keyboardType="numeric"
                />
              </View>
            </View>
          </View>

          <View style={styles.formCard}>
            <Text style={styles.formSectionTitle}>Otras características</Text>
            <Text style={styles.formSectionDesc}>
              Detalles propios de este producto (color, material, garantía, etc.).
            </Text>
            {filasCarac.length === 0 ? (
              <Text style={styles.caracEmpty}>Sin características adicionales.</Text>
            ) : (
              filasCarac.map((f) => (
                <View key={f.id} style={styles.caracRow}>
                  <TextInput
                    style={[styles.input, styles.caracInput]}
                    value={f.etiqueta}
                    onChangeText={(t) => editarFilaCarac(f.id, 'etiqueta', t)}
                    placeholder="Ej. Color"
                    placeholderTextColor={COLORS.textTertiary}
                    maxLength={40}
                  />
                  <TextInput
                    style={[styles.input, styles.caracInput]}
                    value={f.valor}
                    onChangeText={(t) => editarFilaCarac(f.id, 'valor', t)}
                    placeholder="Ej. Azul"
                    placeholderTextColor={COLORS.textTertiary}
                    maxLength={80}
                  />
                  <TouchableOpacity
                    style={styles.caracDeleteBtn}
                    onPress={() => quitarFilaCarac(f.id)}
                    accessibilityRole="button"
                    accessibilityLabel="Quitar característica"
                  >
                    <Ionicons name="trash-outline" size={18} color={COLORS.primaryDark} />
                  </TouchableOpacity>
                </View>
              ))
            )}
            <TouchableOpacity
              activeOpacity={0.75}
              style={styles.addCaracBtn}
              onPress={agregarFilaCarac}
            >
              <Ionicons name="add" size={16} color={COLORS.primaryDark} />
              <Text style={styles.addCaracBtnText}>Agregar característica</Text>
            </TouchableOpacity>
          </View>

          <ImagePickerCard
            title="Imagen del producto"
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
                    ? 'Este producto es solo para mayores de 18 años.'
                    : 'Este producto es para todas las edades.'}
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

          {editando && (
            <>
              <View style={styles.formCard}>
                <Text style={styles.formSectionTitle}>Visibilidad en la tienda</Text>
                <Text style={styles.formSectionDesc}>
                  Un producto oculto no aparece en el catálogo, pero sigue en tu inventario.
                </Text>
                <View style={styles.switchRow}>
                  <View style={styles.switchInfo}>
                    <Text style={styles.switchState}>
                      {form.visible && puedeMostrar ? 'Visible' : 'Oculto'}
                    </Text>
                    <Text style={styles.switchSub}>
                      {puedeMostrar
                        ? form.visible
                          ? 'Los clientes pueden ver y comprar este producto.'
                          : 'Los clientes no verán este producto en la tienda.'
                        : 'Sin stock el producto se oculta automáticamente. Súbelo para mostrarlo.'}
                    </Text>
                  </View>
                  <Switch
                    value={form.visible && puedeMostrar}
                    disabled={!puedeMostrar}
                    onValueChange={(v) => cambiar('visible', v)}
                    trackColor={{ false: '#D1D5DB', true: COLORS.success }}
                    thumbColor={COLORS.white}
                  />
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
            </>
          )}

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
                  {editando ? 'Guardar cambios' : 'Guardar producto'}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        )}
      </KeyboardAvoidingView>
    </Modal>
  );
}

export default function InventoryScreen({ onBack }) {
  const insets = useSafeAreaInsets();
  const { unreadNotificationsCount, openNotifications, showToast } = useStore();

  const [productos, setProductos] = useState([]);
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
  const [productoEditando, setProductoEditando] = useState(null);

  const [productoEliminar, setProductoEliminar] = useState(null);
  const [eliminando, setEliminando] = useState(false);

  // BACKEND: GET /api/productos/mis-productos y GET /api/categorias
  const cargarDatos = useCallback(async (esRefresh = false) => {
    if (esRefresh) setRefrescando(true);
    else setCargando(true);
    try {
      const [prods, cats] = await Promise.all([
        listarMisProductos(),
        listarCategoriasProducto(),
      ]);
      setProductos(prods);
      setCategorias(cats.opciones);
      setCategoriasPorId(cats.porId);
      setError('');
    } catch (e) {
      setError(e?.message || 'No pudimos cargar tu inventario.');
    } finally {
      if (esRefresh) setRefrescando(false);
      else setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargarDatos(false);
  }, [cargarDatos]);

  const stockTotal = useMemo(
    () => productos.reduce((acc, p) => acc + Number(p.stock || 0), 0),
    [productos]
  );
  const valorTotal = useMemo(
    () =>
      productos.reduce(
        (acc, p) => acc + Number(p.stock || 0) * Number(p.precio || 0),
        0
      ),
    [productos]
  );
  const enOferta = useMemo(
    () => productos.filter((p) => p.estadoOferta === 'vigente').length,
    [productos]
  );

  const filtrados = useMemo(() => {
    const q = normalizar(busqueda.trim());
    return productos.filter((p) => {
      if (filtro === 'oferta' && p.estadoOferta !== 'vigente') return false;
      if (filtro === 'bajo' && p.stock > 3) return false;
      if (filtro === 'sin' && p.stock !== 0) return false;
      if (q) {
        const cat = normalizar(categoriasPorId[p.categoriaId] ?? '');
        const coincide =
          normalizar(p.nombre).includes(q) ||
          normalizar(p.sku).includes(q) ||
          cat.includes(q);
        if (!coincide) return false;
      }
      return true;
    });
  }, [productos, filtro, busqueda, categoriasPorId]);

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
    setProductoEditando(null);
    setFormVisible(true);
  };

  const abrirEditar = (p) => {
    setProductoEditando(p);
    setFormVisible(true);
  };

  const handleSaved = async (mensaje) => {
    setFormVisible(false);
    setProductoEditando(null);
    showToast(mensaje, 'success');
    await cargarDatos(true);
  };

  // BACKEND: DELETE /api/productos/{id}
  const confirmarEliminacion = async () => {
    if (!productoEliminar || eliminando) return;
    setEliminando(true);
    try {
      await eliminarProducto(productoEliminar.id);
      setProductoEliminar(null);
      showToast('Producto eliminado correctamente', 'delete');
      await cargarDatos(true);
    } catch (e) {
      showToast(e?.message || 'No se pudo eliminar el producto', 'error');
    } finally {
      setEliminando(false);
    }
  };

  const sinDatosPorError = Boolean(error) && productos.length === 0;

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
                Inventario
              </Text>
            </View>
          </View>
          <Text style={styles.subtitle}>
            Monitorea existencias, alertas de stock y pedidos en tiempo real.
          </Text>
          <TouchableOpacity
            activeOpacity={0.85}
            style={styles.newBtn}
            onPress={abrirNuevo}
            accessibilityRole="button"
            accessibilityLabel="Nuevo producto"
          >
            <Ionicons name="add" size={18} color={COLORS.white} />
            <Text style={styles.newBtnText}>Nuevo producto</Text>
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
            <Text style={styles.loadingText}>Cargando inventario...</Text>
          </View>
        ) : !sinDatosPorError ? (
          <>
            <View style={styles.kpiCard}>
              <View style={styles.kpiRow}>
                <View style={[styles.kpiCell, styles.kpiCellRightBorder]}>
                  <Text style={styles.kpiLabel}>Total de productos</Text>
                  <Text style={styles.kpiValue}>{productos.length}</Text>
                </View>
                <View style={styles.kpiCell}>
                  <Text style={styles.kpiLabel}>Stock total</Text>
                  <Text style={styles.kpiValue}>
                    {stockTotal.toLocaleString('es-CL')}
                  </Text>
                </View>
              </View>
              <View style={[styles.kpiRow, styles.kpiRowTopBorder]}>
                <View style={[styles.kpiCell, styles.kpiCellRightBorder]}>
                  <Text style={styles.kpiLabel}>Valor total del inventario</Text>
                  <Text style={styles.kpiValue} numberOfLines={1} adjustsFontSizeToFit>
                    {formatoCLP(valorTotal)}
                  </Text>
                </View>
                <View style={styles.kpiCell}>
                  <Text style={styles.kpiLabel}>Productos en oferta</Text>
                  <Text style={styles.kpiValue}>{enOferta}</Text>
                </View>
              </View>
            </View>

            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Productos</Text>
              <Text style={styles.sectionCount}>
                {ordenados.length} {ordenados.length === 1 ? 'producto' : 'productos'}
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
                placeholder="Buscar por producto o SKU"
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
                <Ionicons name="cube-outline" size={36} color={COLORS.textTertiary} />
                <Text style={styles.emptyTitle}>
                  {productos.length === 0
                    ? 'Aún no tienes productos'
                    : 'Sin coincidencias'}
                </Text>
                <Text style={styles.emptySub}>
                  {productos.length === 0
                    ? 'Publica tu primer producto para empezar a vender.'
                    : 'Prueba cambiando la búsqueda o los filtros aplicados.'}
                </Text>
                {productos.length === 0 ? (
                  <TouchableOpacity
                    activeOpacity={0.85}
                    style={styles.emptyBtn}
                    onPress={abrirNuevo}
                  >
                    <Text style={styles.emptyBtnText}>+ Nuevo producto</Text>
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
                const badge = obtenerEstadoStock(item);
                const categoriaNombre =
                  categoriasPorId[item.categoriaId] || 'Sin categoría';
                const ofertaTexto =
                  item.oferta > 0 ? `-${item.oferta}%` : 'Sin oferta';
                const ofertaSub =
                  item.estadoOferta === 'programada'
                    ? 'Programada'
                    : item.estadoOferta === 'vencida'
                    ? 'Vencida'
                    : item.estadoOferta === 'vigente'
                    ? 'Vigente'
                    : '';

                return (
                  <View key={item.id} style={styles.productCard}>
                    <View style={styles.cardTop}>
                      <ProductThumbnail uri={item.imagen} size={48} />
                      <View style={styles.cardInfo}>
                        <Text style={styles.cardTitle} numberOfLines={2}>
                          {item.nombre}
                        </Text>
                        <Text style={styles.cardSub} numberOfLines={1}>
                          SKU {item.sku || '—'} · {categoriaNombre}
                        </Text>
                      </View>
                      <View
                        style={[styles.statusBadge, { backgroundColor: badge.bg }]}
                      >
                        <Text style={[styles.statusBadgeText, { color: badge.fg }]}>
                          {badge.label}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.cardDivider} />

                    <View style={styles.metricsRow}>
                      <View style={styles.metricCol}>
                        <Text style={styles.metricLabel}>Stock</Text>
                        <Text style={styles.metricValue}>{item.stock}</Text>
                      </View>
                      <View style={styles.metricCol}>
                        <Text style={styles.metricLabel}>Precio unitario</Text>
                        <Text style={styles.metricValue}>
                          {formatoCLP(item.precio)}
                        </Text>
                      </View>
                      <View style={styles.metricCol}>
                        <Text style={styles.metricLabel}>Oferta</Text>
                        <Text
                          style={[
                            styles.metricValue,
                            item.estadoOferta === 'vigente' && styles.metricValueOffer,
                          ]}
                        >
                          {ofertaTexto}
                        </Text>
                        {Boolean(ofertaSub) && (
                          <Text style={styles.metricSub}>{ofertaSub}</Text>
                        )}
                      </View>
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
                        onPress={() => setProductoEliminar(item)}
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
                  {ordenados.length === 1 ? 'producto' : 'productos'}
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
        title="Ordenar productos"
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
        title="Filtrar productos"
        options={FILTRO_OPCIONES}
        value={filtro}
        onSelect={(key) => {
          setFiltro(key);
          setPagina(1);
        }}
        onClose={() => setFiltroSheetVisible(false)}
      />

      <ProductFormModal
        visible={formVisible}
        producto={productoEditando}
        categorias={categorias}
        unreadNotificationsCount={unreadNotificationsCount}
        onOpenNotifications={openNotifications}
        onClose={() => {
          setFormVisible(false);
          setProductoEditando(null);
        }}
        onSaved={handleSaved}
      />

      <Modal
        visible={Boolean(productoEliminar)}
        transparent
        animationType="fade"
        onRequestClose={() => !eliminando && setProductoEliminar(null)}
      >
        <View style={styles.confirmBackdrop}>
          <View style={styles.confirmCard}>
            <Text style={styles.confirmTitle}>Eliminar producto</Text>
            <Text style={styles.confirmBody}>
              ¿Seguro que quieres eliminar "{productoEliminar?.nombre}"? Esta acción
              no se puede deshacer.
            </Text>
            <View style={styles.confirmActions}>
              <TouchableOpacity
                activeOpacity={0.75}
                style={styles.cancelBtn}
                disabled={eliminando}
                onPress={() => setProductoEliminar(null)}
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
    backgroundColor: COLORS.primaryDark,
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
  productCard: {
    backgroundColor: COLORS.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    marginBottom: 12,
  },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  thumbImg: { borderRadius: 10, backgroundColor: COLORS.surfaceMuted },
  thumbPlaceholder: { borderRadius: 10, backgroundColor: '#F3F4F6', alignItems: 'center', justifyContent: 'center' },
  cardInfo: { flex: 1 },
  cardTitle: { fontSize: 15, fontWeight: '700', color: COLORS.textPrimary },
  cardSub: { fontSize: 12, color: COLORS.textSecondary, marginTop: 2 },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, alignSelf: 'flex-start' },
  statusBadgeText: { fontSize: 11, fontWeight: '700' },
  cardDivider: { height: StyleSheet.hairlineWidth, backgroundColor: COLORS.border, marginVertical: 12 },
  metricsRow: { flexDirection: 'row', marginBottom: 12 },
  metricCol: { flex: 1 },
  metricLabel: { fontSize: 11.5, color: COLORS.textSecondary, marginBottom: 2 },
  metricValue: { fontSize: 14, fontWeight: '700', color: COLORS.textPrimary },
  metricValueOffer: { color: COLORS.success },
  metricSub: { fontSize: 10.5, color: COLORS.textSecondary, marginTop: 1 },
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
  row3: { flexDirection: 'row', gap: 8 },
  col: { flex: 1 },
  caracEmpty: { fontSize: 12.5, color: COLORS.textTertiary, fontStyle: 'italic', marginTop: 4, marginBottom: 8 },
  caracRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  caracInput: { flex: 1, height: 40, paddingHorizontal: 10, fontSize: 13 },
  caracDeleteBtn: {
    width: 36,
    height: 40,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FECACA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  addCaracBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: COLORS.accentSoft,
    marginTop: 4,
  },
  addCaracBtnText: { fontSize: 12.5, fontWeight: '700', color: COLORS.primaryDark },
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
