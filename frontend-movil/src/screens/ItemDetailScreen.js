import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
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
import DatePickerField from '../components/DatePickerField';
import SelectPicker from '../components/SelectPicker';
import { useStore } from '../context/StoreContext';
import { urlImagen } from '../services/apiClient';
import {
  crearPregunta,
  filasDeCaracteristicas,
  obtenerPreguntasProducto,
  obtenerPreguntasServicio,
  obtenerProductoPorId,
  obtenerProductos,
  obtenerReseniasProducto,
  obtenerReseniasServicio,
  obtenerServicioPorId,
  obtenerServicios,
} from '../services/detailService';
import { formatoCLP } from '../services/format';
import { ddmmaaaaAISO, formatearFechaInput, hoyISO } from '../services/validaciones';
import { COLORS } from '../theme/colors';

const LOGO = require('../../assets/logo.png');

// Mismos colores de variantes que frontend/src/styles/ProductVariants.css
const COLORES_VARIANTE = {
  blanco: '#FFFFFF',
  negro: '#111827',
  azul: '#2563EB',
  rojo: '#DC2626',
  verde: '#16A34A',
  amarillo: '#EAB308',
  naranja: '#EA580C',
  gris: '#6B7280',
  rosado: '#EC4899',
  rosa: '#EC4899',
  morado: '#7C3AED',
  violeta: '#7C3AED',
  cafe: '#78350F',
  marron: '#78350F',
  beige: '#E5D3B3',
  celeste: '#38BDF8',
  dorado: '#D97706',
  plateado: '#CBD5E1',
};

const normalizarColor = (nombre) =>
  String(nombre ?? '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

// Horarios 00:00 a 23:30 cada 30 min (igual que ProductInfo.jsx en la web)
const HORARIOS_OPTIONS = Array.from({ length: 48 }, (_, idx) => {
  const horas = String(Math.floor(idx / 2)).padStart(2, '0');
  const minutos = idx % 2 === 0 ? '00' : '30';
  const h = `${horas}:${minutos}`;
  return { id: h, nombre: `${h} hrs` };
});

// "04:30:00" -> "4 h 30 min", "02:00:00" -> "2 h", "00:45:00" -> "45 min"
const formatearDuracion = (duracion) => {
  if (!duracion) return '';
  const match = String(duracion).match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?/);
  if (!match) return String(duracion);
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h > 0 && m > 0) return `${h} h ${m} min`;
  if (h > 0) return `${h} h`;
  if (m > 0) return `${m} min`;
  return '';
};

const parsearCaracteristicas = (raw) => {
  if (!raw) return {};
  if (typeof raw === 'object') return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
};

const obtenerIdsCategorias = (categorias = []) => {
  if (!Array.isArray(categorias)) return [];
  return categorias
    .map((c) =>
      typeof c === 'object' && c !== null
        ? c.id ?? c.id_categoria ?? c.idCategoria
        : c
    )
    .filter((id) => id != null)
    .map(String);
};

const renderEstrellas = (rating, size = 14) => {
  const redondeado = Math.round(Number(rating || 0));
  return (
    <View style={styles.starsRow}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Ionicons
          key={n}
          name={n <= redondeado ? 'star' : 'star-outline'}
          size={size}
          color={n <= redondeado ? '#B45309' : '#D1D5DB'}
        />
      ))}
    </View>
  );
};

export default function ItemDetailScreen({
  tipo,
  id,
  onBack,
  onSelectItem,
  onRequestQuote,
  onNavigateAuth,
}) {
  const insets = useSafeAreaInsets();
  const {
    user,
    unreadNotificationsCount,
    openNotifications,
    addToCart,
    toggleFavorite,
    isFavorite,
    showToast,
  } = useStore();

  const isService = tipo === 'servicio';

  const [item, setItem] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [relatedProducts, setRelatedProducts] = useState([]);
  const [relatedServices, setRelatedServices] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [quantity, setQuantity] = useState(1);
  const [fechaServicio, setFechaServicio] = useState('');
  const [horaServicio, setHoraServicio] = useState('');

  const [mostrarResenas, setMostrarResenas] = useState(true);
  const [mostrarPreguntas, setMostrarPreguntas] = useState(true);
  const [loadingQuestions, setLoadingQuestions] = useState(false);
  const [questionText, setQuestionText] = useState('');
  const [sendingQuestion, setSendingQuestion] = useState(false);
  const [questionError, setQuestionError] = useState('');
  const [questionSuccess, setQuestionSuccess] = useState('');

  // BACKEND: carga detalle, reseñas, preguntas y relacionados (misma lógica que ProductSheet.jsx web)
  const cargarDetalle = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      setQuantity(1);
      setQuestionText('');
      setQuestionError('');
      setQuestionSuccess('');

      const itemActual = isService
        ? await obtenerServicioPorId(id)
        : await obtenerProductoPorId(id);

      if (!itemActual) {
        setItem(null);
        setError(
          `No se encontró el ${isService ? 'servicio' : 'producto'} solicitado.`
        );
        return;
      }

      const caracteristicas = parsearCaracteristicas(itemActual.caracteristicas);
      const categoria = itemActual.categorias?.[0]?.nombre || 'Sin categoría';
      const vendedorNombre =
        typeof itemActual.vendedor === 'object' && itemActual.vendedor !== null
          ? itemActual.vendedor.nombre || ''
          : String(itemActual.vendedor ?? '');

      if (isService) {
        const precioBaseServicio =
          itemActual.precio != null ? Number(itemActual.precio) : null;
        const tieneOfertaServicio =
          itemActual.precio_oferta != null && precioBaseServicio != null;
        const precioFinalServicio = tieneOfertaServicio
          ? Number(itemActual.precio_oferta)
          : precioBaseServicio;
        const descuentoServicio =
          tieneOfertaServicio && precioBaseServicio > 0
            ? Math.round(
                ((precioBaseServicio - precioFinalServicio) /
                  precioBaseServicio) *
                  100
              )
            : 0;

        setItem({
          clave: `servicio-${itemActual.id}`,
          tipo: 'servicio',
          id: itemActual.id,
          nombre: itemActual.nombre ?? '',
          categoria,
          precio: precioFinalServicio,
          precioAnterior: tieneOfertaServicio ? precioBaseServicio : null,
          descuentoPct: descuentoServicio,
          duracion: itemActual.duracion ?? '',
          modalidad: caracteristicas.modalidad || '',
          requisitos: caracteristicas.requisitos || '',
          mayoresEdad: Boolean(itemActual.restriccionedad),
          imagenUrl: urlImagen(itemActual.imagen),
          descripcion: caracteristicas.descripcion || '',
          caracteristicas,
          vendedor: vendedorNombre,
          variantes: [],
          stock: null,
        });
      } else {
        const precioBase = Number(caracteristicas.precio || 0);
        const tieneOferta = itemActual.precio_oferta != null;
        const precioFinal = tieneOferta
          ? Number(itemActual.precio_oferta)
          : precioBase;
        const descuentoPct =
          tieneOferta && precioBase > 0
            ? Math.round(((precioBase - precioFinal) / precioBase) * 100)
            : 0;

        setItem({
          clave: `producto-${itemActual.id}`,
          tipo: 'producto',
          id: itemActual.id,
          nombre: itemActual.nombre ?? '',
          categoria,
          precio: precioFinal,
          precioAnterior: tieneOferta ? precioBase : null,
          descuentoPct,
          mayoresEdad: Boolean(itemActual.restriccionedad),
          imagenUrl: urlImagen(itemActual.imagen),
          descripcion: caracteristicas.descripcion || '',
          caracteristicas,
          vendedor: vendedorNombre,
          variantes: Array.isArray(itemActual.variantes)
            ? itemActual.variantes
            : [],
          stock: Number(itemActual.stock ?? caracteristicas.stock ?? 0),
        });
      }

      // Cargar reseñas, preguntas y relacionados en paralelo
      const [reseniasRes, preguntasRes, prodsRes, servsRes] =
        await Promise.allSettled([
          isService
            ? obtenerReseniasServicio(id)
            : obtenerReseniasProducto(id),
          isService
            ? obtenerPreguntasServicio(id)
            : obtenerPreguntasProducto(id),
          obtenerProductos(),
          obtenerServicios(),
        ]);

      if (reseniasRes.status === 'fulfilled') {
        setReviews(
          (reseniasRes.value ?? []).map((r) => ({
            id: r.id,
            usuario: r.usuario,
            rating: Number(r.calificacion || 0),
            comentario: r.comentario,
            fecha: r.fecha,
          }))
        );
      } else {
        setReviews([]);
      }

      if (preguntasRes.status === 'fulfilled') {
        setQuestions(preguntasRes.value ?? []);
      } else {
        setQuestions([]);
      }

      const catsActuales = obtenerIdsCategorias(itemActual.categorias);

      if (prodsRes.status === 'fulfilled' && catsActuales.length > 0) {
        const relProds = (prodsRes.value ?? [])
          .filter((p) => {
            const cats = obtenerIdsCategorias(p.categorias);
            return (
              (isService || String(p.id) !== String(id)) &&
              cats.some((c) => catsActuales.includes(c))
            );
          })
          .slice(0, 8)
          .map((p) => {
            const car = parsearCaracteristicas(p.caracteristicas);
            return {
              tipo: 'producto',
              id: p.id,
              nombre: p.nombre,
              precio: Number(p.precio_oferta ?? car.precio ?? 0),
              imagenUrl: urlImagen(p.imagen),
            };
          });
        setRelatedProducts(relProds);
      } else {
        setRelatedProducts([]);
      }

      if (servsRes.status === 'fulfilled' && catsActuales.length > 0) {
        const relServs = (servsRes.value ?? [])
          .filter((s) => {
            const cats = obtenerIdsCategorias(s.categorias);
            return (
              (!isService || String(s.id) !== String(id)) &&
              cats.some((c) => catsActuales.includes(c))
            );
          })
          .slice(0, 8)
          .map((s) => ({
            tipo: 'servicio',
            id: s.id,
            nombre: s.nombre,
            precio: s.precio != null ? Number(s.precio) : null,
            imagenUrl: urlImagen(s.imagen),
          }));
        setRelatedServices(relServs);
      } else {
        setRelatedServices([]);
      }
    } catch (e) {
      setError(e?.message || 'No se pudo cargar la información.');
    } finally {
      setLoading(false);
    }
  }, [id, isService]);

  useEffect(() => {
    cargarDetalle();
  }, [cargarDetalle]);

  const recargarPreguntas = async () => {
    try {
      setLoadingQuestions(true);
      const lista = isService
        ? await obtenerPreguntasServicio(id)
        : await obtenerPreguntasProducto(id);
      setQuestions(lista ?? []);
    } catch (e) {
      setQuestionError(e?.message || 'No se pudieron cargar las preguntas.');
    } finally {
      setLoadingQuestions(false);
    }
  };

  const promedio = useMemo(() => {
    if (reviews.length === 0) return 0;
    const suma = reviews.reduce((acc, r) => acc + (r.rating || 0), 0);
    return suma / reviews.length;
  }, [reviews]);

  const duracionTexto = isService ? formatearDuracion(item?.duracion) : '';

  const caracteristicasFilas = useMemo(() => {
    const base = filasDeCaracteristicas(item?.caracteristicas);
    if (isService && duracionTexto) {
      return [
        {
          clave: 'duracion_servicio',
          etiqueta: 'Duración estimada',
          valor: duracionTexto,
        },
        ...base,
      ];
    }
    return base;
  }, [item, isService, duracionTexto]);

  const favActivo = item ? isFavorite(item.clave) : false;

  const aumentarCantidad = () => {
    setQuantity((actual) => {
      if (isService) return actual + 1;
      const stock = Number(item?.stock ?? 0);
      return stock > 0 ? Math.min(actual + 1, stock) : actual;
    });
  };

  const disminuirCantidad = () => {
    setQuantity((actual) => Math.max(actual - 1, 1));
  };

  // BACKEND: POST /api/carrito/agregar con la cantidad elegida
  const handleAgregar = async () => {
    if (!item) return;
    // Fecha y horario son referenciales: el carrito del backend no agenda turnos todavía
    if (isService && fechaServicio.trim()) {
      const iso = ddmmaaaaAISO(fechaServicio);
      if (!iso) {
        showToast('Ingresa una fecha válida (dd/mm/aaaa) o déjala en blanco.', 'error');
        return;
      }
      if (iso < hoyISO()) {
        showToast('La fecha preferida no puede ser anterior a hoy.', 'error');
        return;
      }
    }
    if (!isService && (item.stock ?? 0) <= 0) {
      showToast('Este producto no tiene stock disponible.', 'error');
      return;
    }
    const res = await addToCart(item, quantity);
    if (res?.requiresAuth) {
      onNavigateAuth?.();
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

  // BACKEND: alterna favorito en /api/wishlist
  const handleToggleFavorite = async () => {
    if (!item) return;
    const res = await toggleFavorite(item);
    if (res?.requiresAuth) {
      onNavigateAuth?.();
    }
  };

  // BACKEND: POST /api/preguntas (requiere JWT)
  const handleEnviarPregunta = async () => {
    setQuestionError('');
    setQuestionSuccess('');

    if (!user) {
      showToast('Inicia sesión para hacer una pregunta.', 'info');
      onNavigateAuth?.();
      return;
    }

    if (!questionText.trim()) {
      setQuestionError('Debes escribir una pregunta.');
      return;
    }

    setSendingQuestion(true);
    try {
      await crearPregunta(tipo, Number(id), questionText.trim());
      setQuestionText('');
      setQuestionSuccess('Tu pregunta fue enviada correctamente.');
      showToast('Tu pregunta fue enviada correctamente.', 'success');
      await recargarPreguntas();
    } catch (e) {
      setQuestionError(e?.message || 'No se pudo enviar la pregunta.');
    } finally {
      setSendingQuestion(false);
    }
  };

  const handleSolicitarCotizacion = () => {
    if (!user) {
      showToast('Inicia sesión para solicitar una cotización.', 'info');
      onNavigateAuth?.();
      return;
    }
    if (!item) return;
    onRequestQuote?.({
      clave: item.clave,
      id: item.id,
      tipo: item.tipo,
      nombre: item.nombre,
      categoria: item.categoria,
      precio: Number(item.precio) || 0,
      imagenUrl: item.imagenUrl ?? null,
      cantidad: quantity,
    });
  };

  const renderVariantes = () => {
    if (isService || !item || (item.variantes?.length ?? 0) <= 1) return null;

    const variantes = item.variantes;
    const colorActual = item.caracteristicas?.color
      ? String(item.caracteristicas.color).trim()
      : '';
    const tallaActual =
      item.caracteristicas?.talla != null
        ? String(item.caracteristicas.talla).trim()
        : '';

    const colores = [...new Set(variantes.map((v) => v.color).filter(Boolean))];
    const tallas = [...new Set(variantes.map((v) => v.talla).filter(Boolean))];

    const cambiarA = (varId) => {
      if (!varId || varId === item.id) return;
      onSelectItem?.({ tipo: 'producto', id: varId });
    };

    return (
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Elige tus variantes</Text>

        {colores.length > 0 && (
          <View style={styles.variantGroup}>
            <Text style={styles.variantLabel}>
              Color · <Text style={styles.variantValue}>{colorActual || 'Seleccionar'}</Text>
            </Text>
            <View style={styles.variantRow}>
              {colores.map((col) => {
                const activa = col.toLowerCase() === colorActual.toLowerCase();
                const match =
                  variantes.find(
                    (v) => v.color === col && v.talla === tallaActual
                  ) || variantes.find((v) => v.color === col);
                const swatch = COLORES_VARIANTE[normalizarColor(col)] ?? '#9CA3AF';
                return (
                  <TouchableOpacity
                    key={col}
                    activeOpacity={0.8}
                    onPress={() => cambiarA(match?.id)}
                    style={[
                      styles.colorOuter,
                      activa && styles.colorOuterActive,
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel={`Color ${col}`}
                  >
                    <View
                      style={[
                        styles.colorCircle,
                        { backgroundColor: swatch },
                      ]}
                    />
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        )}

        {tallas.length > 0 && (
          <View style={styles.variantGroup}>
            <Text style={styles.variantLabel}>
              Talla · <Text style={styles.variantValue}>{tallaActual || 'Seleccionar'}</Text>
            </Text>
            <View style={styles.variantRow}>
              {tallas.map((tal) => {
                const activa = tal.toLowerCase() === tallaActual.toLowerCase();
                const match =
                  variantes.find(
                    (v) => v.talla === tal && v.color === colorActual
                  ) || variantes.find((v) => v.talla === tal);
                const sinStock = (match?.stock ?? 0) <= 0;
                return (
                  <TouchableOpacity
                    key={tal}
                    activeOpacity={0.75}
                    onPress={() => cambiarA(match?.id)}
                    style={[
                      styles.sizeChip,
                      activa && styles.sizeChipActive,
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel={`Talla ${tal}`}
                  >
                    <Text
                      style={[
                        styles.sizeChipText,
                        activa && styles.sizeChipTextActive,
                        sinStock && styles.sizeChipTextOut,
                      ]}
                    >
                      {tal}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        )}
      </View>
    );
  };

  const renderRelacionados = (titulo, lista) => {
    if (!lista.length) return null;
    return (
      <View style={styles.card}>
        <Text style={styles.cardTitle}>{titulo}</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.relatedRow}
        >
          {lista.map((rel) => (
            <TouchableOpacity
              key={`${rel.tipo}-${rel.id}`}
              activeOpacity={0.8}
              style={styles.relatedCard}
              onPress={() => onSelectItem?.({ tipo: rel.tipo, id: rel.id })}
            >
              <View style={styles.relatedImgBox}>
                {rel.imagenUrl ? (
                  <Image
                    source={{ uri: rel.imagenUrl }}
                    style={styles.relatedImg}
                    resizeMode="cover"
                  />
                ) : (
                  <Ionicons
                    name={rel.tipo === 'servicio' ? 'construct-outline' : 'image-outline'}
                    size={22}
                    color="#B0B0B0"
                  />
                )}
              </View>
              <Text style={styles.relatedName} numberOfLines={2}>
                {rel.nombre}
              </Text>
              <Text style={styles.relatedPrice} numberOfLines={1}>
                {rel.precio != null ? formatoCLP(rel.precio) : 'Consultar'}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>
    );
  };

  const totalMostrado =
    item?.precio != null ? item.precio * quantity : null;

  return (
    <View style={styles.screen}>
      {/* Cabecera roja con botón volver */}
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
          style={styles.headerRight}
          activeOpacity={0.75}
          onPress={openNotifications}
          accessibilityRole="button"
          accessibilityLabel={
            unreadNotificationsCount > 0
              ? `Notificaciones, ${unreadNotificationsCount} sin leer`
              : 'Notificaciones'
          }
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

      {loading ? (
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.stateText}>Cargando ficha…</Text>
        </View>
      ) : error || !item ? (
        <View style={styles.centerState}>
          <Ionicons name="alert-circle-outline" size={34} color={COLORS.accent} />
          <Text style={styles.errorTitle}>{error || 'No se encontró el elemento.'}</Text>
          <TouchableOpacity
            style={styles.retryBtn}
            onPress={cargarDetalle}
          >
            <Text style={styles.retryBtnText}>Reintentar</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <KeyboardAvoidingView
          style={styles.flex}
          behavior="padding"
        >
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
          >
            {/* Imagen principal */}
            <View style={styles.heroWrap}>
              <View style={styles.heroBox}>
                {item.imagenUrl ? (
                  <Image
                    source={{ uri: item.imagenUrl }}
                    style={styles.heroImage}
                    resizeMode="contain"
                  />
                ) : (
                  <Ionicons
                    name={isService ? 'construct-outline' : 'image-outline'}
                    size={54}
                    color="#9CA3AF"
                  />
                )}

                {item.descuentoPct > 0 && (
                  <View style={styles.discountPill}>
                    <Text style={styles.discountPillText}>
                      -{item.descuentoPct}%
                    </Text>
                  </View>
                )}

                <TouchableOpacity
                  activeOpacity={0.8}
                  style={styles.heroFavButton}
                  onPress={handleToggleFavorite}
                  accessibilityRole="button"
                  accessibilityLabel="Guardar en favoritos"
                >
                  <Ionicons
                    name={favActivo ? 'heart' : 'heart-outline'}
                    size={21}
                    color={COLORS.primaryDark}
                  />
                </TouchableOpacity>

                <View style={styles.counterPill}>
                  <Text style={styles.counterText}>1 / 1</Text>
                </View>
              </View>
            </View>

            {/* Resumen principal */}
            <View style={styles.summarySection}>
              <Text style={styles.metaLine} numberOfLines={1}>
                {item.vendedor ? `${item.vendedor} · ` : ''}
                {isService ? 'Servicio' : 'Producto'}
                {item.categoria ? ` · ${item.categoria}` : ''}
              </Text>

              <Text style={styles.itemTitle}>{item.nombre}</Text>

              <View style={styles.ratingRow}>
                {renderEstrellas(promedio, 15)}
                <Text style={styles.ratingValue}>{promedio.toFixed(1)}</Text>
                <Text style={styles.ratingCount}>
                  ({reviews.length}{' '}
                  {reviews.length === 1
                    ? 'reseña de cliente'
                    : 'reseñas de clientes'}
                  )
                </Text>
              </View>

              {isService && (item.modalidad || duracionTexto) && (
                <View style={styles.metaChipsRow}>
                  {item.modalidad ? (
                    <View style={styles.metaChip}>
                      <Text style={styles.metaChipText}>
                        Modalidad: <Text style={styles.metaChipBold}>{item.modalidad}</Text>
                      </Text>
                    </View>
                  ) : null}
                  {duracionTexto ? (
                    <View style={styles.metaChip}>
                      <Text style={styles.metaChipText}>
                        Duración: <Text style={styles.metaChipBold}>{duracionTexto}</Text>
                      </Text>
                    </View>
                  ) : null}
                </View>
              )}

              {isService && item.mayoresEdad && (
                <View style={styles.ageBadge}>
                  <Ionicons name="information-circle-outline" size={15} color={COLORS.primaryDark} />
                  <Text style={styles.ageBadgeText}>
                    Servicio apto solo para mayores de 18 años
                  </Text>
                </View>
              )}

              <View style={styles.priceRow}>
                <Text style={styles.priceText}>
                  {item.precio != null ? formatoCLP(item.precio) : 'Consultar precio'}
                  {isService && item.precio != null && (
                    <Text style={styles.priceUnit}> por servicio</Text>
                  )}
                </Text>

                {item.precioAnterior != null && (
                  <Text style={styles.oldPriceText}>
                    {formatoCLP(item.precioAnterior)}
                  </Text>
                )}
              </View>

              {!isService && (
                <View style={styles.stockRow}>
                  <View
                    style={[
                      styles.stockDot,
                      {
                        backgroundColor:
                          item.stock > 0 ? COLORS.success : COLORS.primaryDark,
                      },
                    ]}
                  />
                  <Text
                    style={[
                      styles.stockText,
                      {
                        color:
                          item.stock > 0 ? COLORS.success : COLORS.primaryDark,
                      },
                    ]}
                  >
                    {item.stock > 0
                      ? `Stock disponible (${item.stock} ${item.stock === 1 ? 'unidad' : 'unidades'})`
                      : 'Sin stock'}
                  </Text>
                </View>
              )}
            </View>

            {/* Variantes (solo productos agrupados) */}
            {renderVariantes()}

            {/* Cantidad + (Fecha/Horario si es servicio) + Cotizar */}
            <View style={styles.card}>
              <Text style={styles.cardTitle}>
                {isService ? 'Reserva y cantidad' : 'Cantidad'}
              </Text>

              <View style={isService ? styles.controlsStack : styles.controlsRow}>
                <View style={isService ? styles.stepperRowWrap : undefined}>
                  <Text style={styles.controlLabel}>
                    {isService ? 'Cantidad' : 'Unidades'}
                  </Text>
                  <View style={styles.stepper}>
                    <TouchableOpacity
                      style={styles.stepBtn}
                      onPress={disminuirCantidad}
                      disabled={quantity <= 1}
                      accessibilityRole="button"
                      accessibilityLabel="Disminuir cantidad"
                    >
                      <Ionicons
                        name="remove"
                        size={18}
                        color={quantity <= 1 ? '#CCCCCC' : COLORS.textPrimary}
                      />
                    </TouchableOpacity>
                    <Text style={styles.stepValue}>{quantity}</Text>
                    <TouchableOpacity
                      style={styles.stepBtn}
                      onPress={aumentarCantidad}
                      disabled={!isService && quantity >= (item.stock ?? 0)}
                      accessibilityRole="button"
                      accessibilityLabel="Aumentar cantidad"
                    >
                      <Ionicons
                        name="add"
                        size={18}
                        color={
                          !isService && quantity >= (item.stock ?? 0)
                            ? '#CCCCCC'
                            : COLORS.textPrimary
                        }
                      />
                    </TouchableOpacity>
                  </View>
                </View>

                {isService && (
                  <View style={styles.scheduleWrap}>
                    <View style={styles.scheduleCol}>
                      <Text style={styles.controlLabel} numberOfLines={1}>
                        Fecha (opcional)
                      </Text>
                      <DatePickerField
                        value={fechaServicio}
                        onChange={setFechaServicio}
                        title="Fecha preferida"
                        placeholder="dd/mm/aaaa"
                        minDate={hoyISO()}
                        compact
                      />
                    </View>

                    <View style={styles.scheduleCol}>
                      <Text style={styles.controlLabel} numberOfLines={1}>
                        Horario (opcional)
                      </Text>
                      <SelectPicker
                        placeholder="Por coordinar"
                        title="Horario preferido"
                        value={horaServicio}
                        options={HORARIOS_OPTIONS}
                        onSelect={setHoraServicio}
                        compact
                      />
                    </View>
                  </View>
                )}
              </View>

              {isService && (
                <Text style={styles.scheduleNote}>
                  La fecha y hora definitivas se coordinan con el proveedor después de la compra o mediante cotización.
                </Text>
              )}

              <TouchableOpacity
                activeOpacity={0.8}
                style={styles.quoteButton}
                onPress={handleSolicitarCotizacion}
                accessibilityRole="button"
              >
                <Text style={styles.quoteButtonText}>Solicitar cotización</Text>
              </TouchableOpacity>
            </View>

            {/* Descripción y tabla de características */}
            <View style={styles.card}>
              <Text style={styles.cardTitle}>
                {isService
                  ? 'Descripción del servicio'
                  : 'Descripción del producto'}
              </Text>

              {item.descripcion ? (
                <Text style={styles.descriptionText}>{item.descripcion}</Text>
              ) : null}

              {caracteristicasFilas.length > 0 && (
                <>
                  <Text style={styles.subHeading}>Características</Text>
                  <View style={styles.table}>
                    {caracteristicasFilas.map((fila, idx) => (
                      <View
                        key={fila.clave}
                        style={[
                          styles.tableRow,
                          idx === caracteristicasFilas.length - 1 &&
                            styles.tableRowLast,
                        ]}
                      >
                        <Text style={styles.tableKey}>{fila.etiqueta}</Text>
                        <Text style={styles.tableVal}>{fila.valor}</Text>
                      </View>
                    ))}
                  </View>
                </>
              )}

              {!item.descripcion && caracteristicasFilas.length === 0 && (
                <Text style={styles.mutedText}>
                  Este {isService ? 'servicio' : 'producto'} aún no tiene descripción.
                </Text>
              )}
            </View>

            {/* Opiniones y distribución de calificaciones */}
            <View style={styles.card}>
              <View style={styles.sectionHeaderRow}>
                <Text style={styles.cardTitleNoMargin}>
                  {isService
                    ? 'Opiniones de clientes'
                    : 'Opiniones de compradores'}
                </Text>
                <TouchableOpacity
                  onPress={() => setMostrarResenas((v) => !v)}
                  accessibilityRole="button"
                >
                  <Text style={styles.toggleLink}>
                    {mostrarResenas ? 'Ocultar' : 'Mostrar'}
                  </Text>
                </TouchableOpacity>
              </View>

              <View style={styles.reviewSummary}>
                <View style={styles.reviewScoreBox}>
                  <Text style={styles.reviewBigScore}>
                    {promedio.toFixed(1)}
                  </Text>
                  {renderEstrellas(promedio, 12)}
                  <Text style={styles.reviewSmallCount}>
                    {reviews.length} reseñas
                  </Text>
                </View>

                <View style={styles.reviewBars}>
                  {[5, 4, 3, 2, 1].map((estrella) => {
                    const count = reviews.filter(
                      (r) => Math.round(r.rating) === estrella
                    ).length;
                    const pct =
                      reviews.length > 0 ? (count / reviews.length) * 100 : 0;
                    return (
                      <View key={estrella} style={styles.barRow}>
                        <Text style={styles.barLabel}>{estrella} ★</Text>
                        <View style={styles.barTrack}>
                          <View
                            style={[styles.barFill, { width: `${pct}%` }]}
                          />
                        </View>
                      </View>
                    );
                  })}
                </View>
              </View>

              {mostrarResenas && reviews.length > 0 && (
                <View style={styles.reviewsList}>
                  {reviews.map((rev) => (
                    <View key={rev.id} style={styles.reviewItem}>
                      <View style={styles.reviewItemTop}>
                        <Text style={styles.reviewUser}>{rev.usuario}</Text>
                        {renderEstrellas(rev.rating, 12)}
                      </View>
                      {rev.fecha ? (
                        <Text style={styles.reviewDate}>{rev.fecha}</Text>
                      ) : null}
                      <Text style={styles.reviewComment}>{rev.comentario}</Text>
                    </View>
                  ))}
                </View>
              )}

              {mostrarResenas && reviews.length === 0 && (
                <Text style={styles.mutedText}>
                  Todavía no hay reseñas para este{' '}
                  {isService ? 'servicio' : 'producto'}.
                </Text>
              )}
            </View>

            {/* Preguntas y respuestas públicas */}
            <View style={styles.card}>
              <View style={styles.sectionHeaderRow}>
                <Text style={styles.cardTitleNoMargin}>
                  Preguntas y respuestas
                </Text>
                <TouchableOpacity
                  onPress={() => setMostrarPreguntas((v) => !v)}
                  accessibilityRole="button"
                >
                  <Text style={styles.toggleLink}>
                    {mostrarPreguntas ? 'Ocultar' : 'Mostrar'}
                  </Text>
                </TouchableOpacity>
              </View>

              {mostrarPreguntas && (
                <>
                  <Text style={styles.controlLabel}>
                    Escribe tu pregunta sobre el{' '}
                    {isService ? 'servicio' : 'producto'}:
                  </Text>
                  <TextInput
                    style={styles.questionInput}
                    value={questionText}
                    onChangeText={(t) => {
                      setQuestionText(t);
                      if (questionError) setQuestionError('');
                    }}
                    placeholder="Escribe tu pregunta..."
                    placeholderTextColor={COLORS.textTertiary}
                    multiline
                  />
                  <TouchableOpacity
                    activeOpacity={0.85}
                    style={[
                      styles.sendQuestionBtn,
                      sendingQuestion && styles.buttonDisabled,
                    ]}
                    onPress={handleEnviarPregunta}
                    disabled={sendingQuestion}
                  >
                    {sendingQuestion ? (
                      <ActivityIndicator color={COLORS.white} />
                    ) : (
                      <Text style={styles.sendQuestionText}>
                        Enviar pregunta
                      </Text>
                    )}
                  </TouchableOpacity>

                  {questionError ? (
                    <Text style={styles.errorInline}>{questionError}</Text>
                  ) : null}
                  {questionSuccess ? (
                    <Text style={styles.successInline}>{questionSuccess}</Text>
                  ) : null}

                  {loadingQuestions ? (
                    <ActivityIndicator
                      style={styles.qLoader}
                      color={COLORS.primary}
                    />
                  ) : questions.length > 0 ? (
                    <View style={styles.questionsList}>
                      {questions.map((q) => (
                        <View key={q.id} style={styles.questionItem}>
                          <Text style={styles.reviewUser}>{q.usuario}</Text>
                          {q.fecha ? (
                            <Text style={styles.reviewDate}>
                              {new Date(q.fecha).toLocaleDateString('es-CL')}
                            </Text>
                          ) : null}
                          <Text style={styles.questionBody}>{q.pregunta}</Text>

                          {q.respuesta ? (
                            <View style={styles.answerBox}>
                              <Text style={styles.answerTitle}>
                                Respuesta del vendedor
                              </Text>
                              <Text style={styles.answerText}>
                                {q.respuesta}
                              </Text>
                              {q.fecha_respuesta ? (
                                <Text style={styles.reviewDate}>
                                  {new Date(
                                    q.fecha_respuesta
                                  ).toLocaleDateString('es-CL')}
                                </Text>
                              ) : null}
                            </View>
                          ) : null}
                        </View>
                      ))}
                    </View>
                  ) : (
                    <Text style={[styles.mutedText, { marginTop: 10 }]}>
                      Todavía no hay preguntas. ¡Sé el primero en preguntar!
                    </Text>
                  )}
                </>
              )}
            </View>

            {/* Relacionados */}
            {renderRelacionados('Productos relacionados', relatedProducts)}
            {renderRelacionados('Servicios relacionados', relatedServices)}
          </ScrollView>

          {/* Barra fija inferior: Precio + botón Agregar (igual a la maqueta) */}
          <View style={styles.stickyFooter}>
            <View style={styles.footerPriceWrap}>
              <Text style={styles.footerPriceLabel}>
                {isService ? 'Total estimado' : 'Precio del producto'}
              </Text>
              <Text style={styles.footerPriceValue}>
                {totalMostrado != null
                  ? formatoCLP(totalMostrado)
                  : 'Consultar'}
              </Text>
            </View>

            <TouchableOpacity
              activeOpacity={0.85}
              style={[
                styles.footerAddButton,
                (!isService && item.stock <= 0) && styles.buttonDisabled,
              ]}
              onPress={handleAgregar}
              disabled={!isService && item.stock <= 0}
              accessibilityRole="button"
            >
              <Text style={styles.footerAddText}>Agregar</Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      )}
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
    padding: 2,
  },
  logo: {
    width: 28,
    height: 28,
  },
  brandName: {
    fontSize: 19,
    fontWeight: '700',
    color: COLORS.white,
  },
  headerRight: {
    position: 'relative',
    padding: 4,
  },
  notifBadge: {
    position: 'absolute',
    top: 1,
    right: 0,
    minWidth: 15,
    height: 15,
    borderRadius: 8,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  notifBadgeText: {
    fontSize: 9.5,
    fontWeight: '700',
    color: COLORS.primary,
  },
  centerState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 10,
  },
  stateText: {
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  errorTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.textPrimary,
    textAlign: 'center',
  },
  retryBtn: {
    backgroundColor: COLORS.primaryDark,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 8,
  },
  retryBtnText: {
    color: COLORS.white,
    fontWeight: '600',
    fontSize: 14,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 18,
  },
  heroWrap: {
    backgroundColor: COLORS.white,
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 6,
  },
  heroBox: {
    height: 290,
    borderRadius: 12,
    backgroundColor: COLORS.imagePlaceholder,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    overflow: 'hidden',
  },
  heroImage: {
    width: '100%',
    height: '100%',
  },
  discountPill: {
    position: 'absolute',
    top: 12,
    left: 12,
    backgroundColor: COLORS.accentSoft,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 6,
  },
  discountPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  heroFavButton: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: COLORS.white,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  counterPill: {
    position: 'absolute',
    bottom: 12,
    right: 12,
    backgroundColor: COLORS.white,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.border,
  },
  counterText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  summarySection: {
    backgroundColor: COLORS.white,
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    marginBottom: 12,
  },
  metaLine: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.primary,
    marginBottom: 4,
  },
  itemTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 6,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
    flexWrap: 'wrap',
  },
  starsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  ratingValue: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  ratingCount: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
  },
  ageBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.accentSoft,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    marginBottom: 8,
    alignSelf: 'flex-start',
  },
  ageBadgeText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.primaryDark,
  },
  metaChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 8,
  },
  metaChip: {
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 6,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  metaChipText: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  metaChipBold: {
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  scheduleNote: {
    fontSize: 12,
    color: COLORS.textSecondary,
    lineHeight: 17,
    marginTop: 10,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 10,
    marginBottom: 6,
  },
  priceText: {
    fontSize: 25,
    fontWeight: '700',
    color: COLORS.success,
  },
  priceUnit: {
    fontSize: 13.5,
    fontWeight: '400',
    color: COLORS.textSecondary,
  },
  oldPriceText: {
    fontSize: 14,
    color: COLORS.textSecondary,
    textDecorationLine: 'line-through',
  },
  stockRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginTop: 2,
  },
  stockDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
  },
  stockText: {
    fontSize: 13,
    fontWeight: '600',
  },
  card: {
    backgroundColor: COLORS.white,
    marginHorizontal: 14,
    marginBottom: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 10,
  },
  cardTitleNoMargin: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  variantGroup: {
    marginBottom: 10,
  },
  variantLabel: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginBottom: 8,
  },
  variantValue: {
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  variantRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  colorOuter: {
    width: 34,
    height: 34,
    borderRadius: 17,
    padding: 2,
    borderWidth: 1.5,
    borderColor: '#D1D5DB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  colorOuterActive: {
    borderColor: COLORS.primaryDark,
    borderWidth: 2,
  },
  colorCircle: {
    width: '100%',
    height: '100%',
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#CCCCCC',
  },
  sizeChip: {
    minWidth: 42,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    backgroundColor: COLORS.white,
    alignItems: 'center',
  },
  sizeChipActive: {
    borderColor: COLORS.primaryDark,
    backgroundColor: COLORS.accentSoft,
  },
  sizeChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  sizeChipTextActive: {
    color: COLORS.primaryDark,
  },
  sizeChipTextOut: {
    color: COLORS.textTertiary,
    textDecorationLine: 'line-through',
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 12,
    flexWrap: 'wrap',
  },
  controlLabel: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginBottom: 5,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    height: 40,
    backgroundColor: COLORS.white,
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
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  controlsStack: {
    gap: 12,
  },
  stepperRowWrap: {
    alignSelf: 'flex-start',
  },
  scheduleWrap: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
  },
  scheduleCol: {
    flex: 1,
    minWidth: 0,
  },
  dateInput: {
    height: 42,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    backgroundColor: COLORS.white,
    paddingHorizontal: 10,
    fontSize: 13,
    color: COLORS.textPrimary,
  },
  quoteButton: {
    marginTop: 12,
    height: 40,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.primaryDark,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quoteButtonText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  descriptionText: {
    fontSize: 13.5,
    color: COLORS.textPrimary,
    lineHeight: 20,
    marginBottom: 10,
  },
  subHeading: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 8,
  },
  table: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 6,
    overflow: 'hidden',
  },
  tableRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  tableRowLast: {
    borderBottomWidth: 0,
  },
  tableKey: {
    width: '40%',
    backgroundColor: '#F9FAFB',
    paddingVertical: 8,
    paddingHorizontal: 10,
    fontSize: 12.5,
    fontWeight: '600',
    color: '#374151',
  },
  tableVal: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 10,
    fontSize: 12.5,
    color: COLORS.textPrimary,
  },
  mutedText: {
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  toggleLink: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.primaryDark,
  },
  reviewSummary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
    marginBottom: 12,
  },
  reviewScoreBox: {
    alignItems: 'center',
    minWidth: 80,
  },
  reviewBigScore: {
    fontSize: 30,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  reviewSmallCount: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  reviewBars: {
    flex: 1,
    gap: 4,
  },
  barRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  barLabel: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#B45309',
    width: 28,
  },
  barTrack: {
    flex: 1,
    height: 7,
    backgroundColor: '#EFEFEF',
    borderRadius: 4,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    backgroundColor: '#B45309',
  },
  reviewsList: {
    gap: 10,
  },
  reviewItem: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    padding: 10,
  },
  reviewItemTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  reviewUser: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  reviewDate: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  reviewComment: {
    fontSize: 13,
    color: COLORS.textPrimary,
    marginTop: 6,
    lineHeight: 18,
  },
  questionInput: {
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    paddingHorizontal: 11,
    paddingVertical: 9,
    minHeight: 46,
    fontSize: 14,
    color: COLORS.textPrimary,
    backgroundColor: COLORS.white,
    textAlignVertical: 'top',
  },
  sendQuestionBtn: {
    marginTop: 8,
    backgroundColor: COLORS.primaryDark,
    height: 40,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendQuestionText: {
    color: COLORS.white,
    fontSize: 13.5,
    fontWeight: '600',
  },
  errorInline: {
    fontSize: 12.5,
    color: COLORS.primaryDark,
    marginTop: 8,
  },
  successInline: {
    fontSize: 12.5,
    color: COLORS.success,
    fontWeight: '600',
    marginTop: 8,
  },
  qLoader: {
    marginTop: 12,
  },
  questionsList: {
    marginTop: 12,
    gap: 10,
  },
  questionItem: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    padding: 10,
  },
  questionBody: {
    fontSize: 13.5,
    color: COLORS.textPrimary,
    marginTop: 5,
  },
  answerBox: {
    marginTop: 8,
    backgroundColor: COLORS.surfaceMuted,
    borderLeftWidth: 3,
    borderLeftColor: COLORS.primary,
    padding: 9,
    borderRadius: 4,
  },
  answerTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  answerText: {
    fontSize: 12.5,
    color: COLORS.textPrimary,
    marginTop: 3,
  },
  relatedRow: {
    gap: 10,
  },
  relatedCard: {
    width: 132,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    padding: 8,
    backgroundColor: COLORS.white,
  },
  relatedImgBox: {
    height: 82,
    borderRadius: 6,
    backgroundColor: COLORS.imagePlaceholder,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
    overflow: 'hidden',
  },
  relatedImg: {
    width: '100%',
    height: '100%',
  },
  relatedName: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textPrimary,
    minHeight: 32,
  },
  relatedPrice: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.success,
    marginTop: 3,
  },
  stickyFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.white,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 12,
  },
  footerPriceWrap: {
    flex: 1,
  },
  footerPriceLabel: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  footerPriceValue: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  footerAddButton: {
    backgroundColor: COLORS.primaryDark,
    paddingHorizontal: 28,
    height: 44,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerAddText: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: '700',
  },
  buttonDisabled: {
    opacity: 0.6,
  },
});
