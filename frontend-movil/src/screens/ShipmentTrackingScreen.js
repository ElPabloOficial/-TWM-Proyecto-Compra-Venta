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
import { ActivityPage } from '../components/activity/ActivityUI';
import SelectPicker from '../components/SelectPicker';
import { useStore } from '../context/StoreContext';
import {
  ETAPAS_DESPACHO,
  ETIQUETA_ESTADO,
  avanzarDespacho,
  listarDespachosVendedor,
  listarTransportistas,
} from '../services/shipmentService';
import { formatoCLP } from '../services/format';
import { soloCodigo } from '../services/inventoryService';
import { soloDigitos } from '../services/validaciones';
import { COLORS } from '../theme/colors';

const FILTROS = ['Todos', ...ETAPAS_DESPACHO];

const ACCION = {
  'En Preparación': 'Marcar como despachado',
  Despachado: 'Marcar en reparto',
  'En reparto': 'Marcar como entregado',
};

const ESTILOS_ESTADO = {
  0: { bg: '#FFF0E5', text: '#C2410C' },
  1: { bg: '#E8F0FE', text: '#1D4ED8' },
  2: { bg: '#FDE8E6', text: COLORS.primaryDark },
  3: { bg: '#DFF5E6', text: '#15803D' },
};

const normalizarIndiceEstado = (estado) => {
  const exacto = ETAPAS_DESPACHO.indexOf(estado);
  if (exacto >= 0) return exacto;
  const valor = String(estado ?? '').trim().toLowerCase();
  if (valor === 'en preparación' || valor === 'en preparacion') return 0;
  if (valor === 'despachado') return 1;
  if (valor === 'en reparto') return 2;
  if (valor === 'entregado') return 3;
  return -1;
};

const claveEstado = (estado) => {
  const idx = normalizarIndiceEstado(estado);
  return idx >= 0 ? ETAPAS_DESPACHO[idx] : estado;
};

const etiquetaEstado = (estado) => {
  const clave = claveEstado(estado);
  return ETIQUETA_ESTADO[clave] ?? estado ?? 'Sin estado';
};

const fechaCorta = (iso) => {
  if (!iso) return null;
  const texto = String(iso);
  const d = new Date(texto.length === 10 ? `${texto}T12:00:00` : texto);
  if (Number.isNaN(d.getTime())) return texto;
  return d.toLocaleDateString('es-CL', { day: 'numeric', month: 'short' }).replace('.', '');
};

function AdvanceShipmentModal({ despacho, onClose, onConfirmar }) {
  const insets = useSafeAreaInsets();
  const [transportista, setTransportista] = useState('');
  const [transportistas, setTransportistas] = useState([]);
  const [cargandoTransportistas, setCargandoTransportistas] = useState(false);
  const [seguimiento, setSeguimiento] = useState('');
  const [medidas, setMedidas] = useState({ ancho: '', alto: '', fondo: '' });
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);
  const enviandoRef = useRef(false);

  const indiceActual = normalizarIndiceEstado(despacho?.estado);
  const siguiente =
    indiceActual >= 0 && indiceActual < ETAPAS_DESPACHO.length - 1
      ? ETAPAS_DESPACHO[indiceActual + 1]
      : null;
  const pideDatos = siguiente === 'Despachado';
  const empresaFija = Boolean(despacho?.transportista);

  useEffect(() => {
    setTransportista(despacho?.transportista ?? '');
    setSeguimiento(despacho?.seguimiento ?? '');
    setMedidas({
      ancho: despacho?.paquete?.ancho != null ? String(despacho.paquete.ancho) : '',
      alto: despacho?.paquete?.alto != null ? String(despacho.paquete.alto) : '',
      fondo: despacho?.paquete?.fondo != null ? String(despacho.paquete.fondo) : '',
    });
    setError('');
    setGuardando(false);
    enviandoRef.current = false;

    if (!despacho || despacho.transportista || !pideDatos) {
      setTransportistas([]);
      setCargandoTransportistas(false);
      return undefined;
    }

    let activo = true;
    setCargandoTransportistas(true);
    listarTransportistas()
      .then((lista) => {
        if (activo) setTransportistas(lista);
      })
      .catch((e) => {
        if (activo) setError(e?.message || 'No se pudieron cargar las empresas de transporte.');
      })
      .finally(() => {
        if (activo) setCargandoTransportistas(false);
      });

    return () => {
      activo = false;
    };
  }, [despacho, pideDatos]);

  const opcionesTransportistas = useMemo(
    () => transportistas.map((nombre) => ({ id: nombre, nombre })),
    [transportistas]
  );

  if (!despacho || !siguiente) return null;

  const medidasValidas = ['ancho', 'alto', 'fondo'].every((k) => Number(medidas[k]) > 0);
  const cambiarMedida = (campo) => (valor) => {
    setMedidas((prev) => ({ ...prev, [campo]: soloDigitos(valor, 3) }));
  };

  const handleConfirmar = async () => {
    if (enviandoRef.current) return;
    if (pideDatos && (!transportista || !seguimiento.trim())) {
      setError(
        empresaFija
          ? 'Indica el número de seguimiento.'
          : 'Elige la empresa de transporte e indica el número de seguimiento.'
      );
      return;
    }
    if (pideDatos && !medidasValidas) {
      setError('Indica el ancho, alto y fondo del paquete en centímetros.');
      return;
    }

    enviandoRef.current = true;
    setGuardando(true);
    setError('');
    try {
      await onConfirmar({
        transportista,
        seguimiento,
        ancho: medidas.ancho,
        alto: medidas.alto,
        fondo: medidas.fondo,
      });
    } catch (e) {
      setError(e?.message || 'No se pudo actualizar el despacho.');
      setGuardando(false);
      enviandoRef.current = false;
    }
  };

  return (
    <Modal
      visible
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
            <View style={styles.flex}>
              <Text style={styles.modalTitle}>
                Marcar como {ETIQUETA_ESTADO[siguiente].toLowerCase()}
              </Text>
              <Text style={styles.modalSubtitle}>
                Pedido #{despacho.idVenta} · {despacho.cliente || 'Cliente'}
              </Text>
            </View>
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
          >
            {pideDatos ? (
              <>
                <View style={styles.field}>
                  <Text style={styles.label}>Empresa de transporte</Text>
                  {empresaFija ? (
                    <View style={[styles.input, styles.inputDisabled]}>
                      <Text style={styles.inputDisabledText}>{despacho.transportista}</Text>
                    </View>
                  ) : (
                    <SelectPicker
                      title="Empresa de transporte"
                      placeholder={
                        cargandoTransportistas
                          ? 'Cargando empresas...'
                          : opcionesTransportistas.length === 0
                            ? 'Sin empresas disponibles'
                            : 'Selecciona una empresa'
                      }
                      value={transportista}
                      options={opcionesTransportistas}
                      disabled={cargandoTransportistas || opcionesTransportistas.length === 0 || guardando}
                      onSelect={(valor) => setTransportista(String(valor))}
                    />
                  )}
                </View>

                <View style={styles.field}>
                  <Text style={styles.label}>Número de seguimiento</Text>
                  <TextInput
                    style={styles.input}
                    value={seguimiento}
                    onChangeText={(valor) => setSeguimiento(soloCodigo(valor))}
                    placeholder="Ej.: TRACK-0001"
                    placeholderTextColor={COLORS.textTertiary}
                    autoCapitalize="characters"
                    autoCorrect={false}
                    editable={!guardando}
                  />
                </View>

                <View style={styles.measuresRow}>
                  {[
                    ['ancho', 'Ancho (cm)'],
                    ['alto', 'Alto (cm)'],
                    ['fondo', 'Fondo (cm)'],
                  ].map(([campo, etiqueta]) => (
                    <View key={campo} style={[styles.field, styles.flex]}>
                      <Text style={styles.label}>{etiqueta}</Text>
                      <TextInput
                        style={styles.input}
                        value={medidas[campo]}
                        onChangeText={cambiarMedida(campo)}
                        placeholder="0"
                        placeholderTextColor={COLORS.textTertiary}
                        keyboardType="number-pad"
                        maxLength={3}
                        editable={!guardando}
                      />
                    </View>
                  ))}
                </View>

                <Text style={styles.helperText}>
                  El costo de envío se calcula con las medidas del paquete y la tarifa de la empresa.
                  El cliente verá el costo y el número de seguimiento en su pedido.
                </Text>
              </>
            ) : (
              <Text style={styles.confirmCopy}>
                El pedido pasará de{' '}
                <Text style={styles.bold}>{etiquetaEstado(despacho.estado)}</Text> a{' '}
                <Text style={styles.bold}>{ETIQUETA_ESTADO[siguiente]}</Text> y el cliente lo verá
                en su seguimiento. Este cambio no se puede deshacer.
              </Text>
            )}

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
              style={[styles.primaryBtn, styles.flex, guardando && styles.disabled]}
              onPress={handleConfirmar}
              disabled={guardando}
              accessibilityRole="button"
            >
              {guardando ? (
                <ActivityIndicator size="small" color={COLORS.white} />
              ) : (
                <Text style={styles.primaryBtnText}>Confirmar</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export default function ShipmentTrackingScreen({ onBack, onSearchCatalog, onOpenOrder }) {
  const { showToast } = useStore();
  const [despachos, setDespachos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [refrescando, setRefrescando] = useState(false);
  const [error, setError] = useState('');
  const [filtro, setFiltro] = useState('Todos');
  const [avanzando, setAvanzando] = useState(null);

  const cargar = useCallback(async (esRefresh = false) => {
    if (esRefresh) setRefrescando(true);
    else setCargando(true);
    setError('');
    try {
      const lista = await listarDespachosVendedor();
      setDespachos(lista);
    } catch (e) {
      setError(e?.message || 'No pudimos cargar tus despachos.');
    } finally {
      if (esRefresh) setRefrescando(false);
      else setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargar(false);
  }, [cargar]);

  const cuenta = useCallback(
    (etapa) => despachos.filter((d) => claveEstado(d.estado) === etapa).length,
    [despachos]
  );

  const filtrosVisibles = useMemo(
    () => FILTROS.filter((f) => f === 'Todos' || f === filtro || cuenta(f) > 0),
    [cuenta, filtro]
  );

  const visibles = useMemo(() => {
    const peso = (estado) => {
      const idx = normalizarIndiceEstado(estado);
      return idx >= 0 ? idx : 99;
    };
    return despachos
      .filter((d) => filtro === 'Todos' || claveEstado(d.estado) === filtro)
      .sort((a, b) => peso(a.estado) - peso(b.estado) || Number(a.idVenta) - Number(b.idVenta));
  }, [despachos, filtro]);

  const confirmarAvance = async (datos) => {
    const actualizado = await avanzarDespacho(avanzando.idVenta, datos);
    setDespachos((actuales) =>
      actuales.map((d) => (d.idVenta === actualizado.idVenta ? actualizado : d))
    );
    setAvanzando(null);
    showToast(
      `Pedido #${actualizado.idVenta} marcado como ${etiquetaEstado(actualizado.estado).toLowerCase()}`,
      'success'
    );
  };

  const renderHeader = () => (
    <View style={styles.headerBlock}>
      <View style={styles.statsCard}>
        <View style={styles.statsRow}>
          <View style={[styles.statCell, styles.statBorderRight, styles.statBorderBottom]}>
            <Text style={styles.statLabel}>{ETIQUETA_ESTADO['En Preparación']}</Text>
            <Text style={styles.statValue}>{cuenta('En Preparación')}</Text>
          </View>
          <View style={[styles.statCell, styles.statBorderBottom]}>
            <Text style={styles.statLabel}>{ETIQUETA_ESTADO.Despachado}</Text>
            <Text style={styles.statValue}>{cuenta('Despachado')}</Text>
          </View>
        </View>
        <View style={styles.statsRow}>
          <View style={[styles.statCell, styles.statBorderRight]}>
            <Text style={styles.statLabel}>{ETIQUETA_ESTADO['En reparto']}</Text>
            <Text style={styles.statValue}>{cuenta('En reparto')}</Text>
          </View>
          <View style={styles.statCell}>
            <Text style={styles.statLabel}>{ETIQUETA_ESTADO.Entregado}</Text>
            <Text style={styles.statValue}>{cuenta('Entregado')}</Text>
          </View>
        </View>
      </View>

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Pedidos</Text>
        <Text style={styles.sectionCount}>
          {despachos.length} {despachos.length === 1 ? 'envío' : 'envíos'}
        </Text>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filtersRow}
      >
        {filtrosVisibles.map((f) => {
          const activo = filtro === f;
          const etiqueta =
            f === 'Todos'
              ? `Todos (${despachos.length})`
              : `${ETIQUETA_ESTADO[f]} (${cuenta(f)})`;
          return (
            <TouchableOpacity
              key={f}
              activeOpacity={0.75}
              style={[styles.chip, activo && styles.chipActive]}
              onPress={() => setFiltro(f)}
              accessibilityRole="tab"
              accessibilityState={{ selected: activo }}
            >
              <Text style={[styles.chipText, activo && styles.chipTextActive]}>
                {etiqueta}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );

  const renderPedido = ({ item }) => {
    const idx = normalizarIndiceEstado(item.estado);
    const pill = ESTILOS_ESTADO[idx] ?? { bg: COLORS.surfaceMuted, text: COLORS.textSecondary };
    const clave = claveEstado(item.estado);
    const textoAccion = ACCION[clave];
    const direccionCalle = [item.direccion?.calle, item.direccion?.numero].filter(Boolean).join(' ');
    const direccionTexto = [direccionCalle, item.direccion?.comuna].filter(Boolean).join(', ');
    const transportistaTexto = item.transportista || 'Transportista —';
    const seguimientoTexto = item.seguimiento
      ? `Seguimiento ${item.seguimiento}`
      : 'Seguimiento pendiente';
    const costoTexto = item.costoEnvio != null ? `Costo ${formatoCLP(item.costoEnvio)}` : 'Costo —';

    const fechaEvento = item.eventos?.[0]?.fecha;
    const entregaTexto =
      idx === 3
        ? fechaEvento
          ? `Entregado el ${fechaCorta(fechaEvento)}`
          : 'Entregado'
        : item.fechaEstimada
          ? `Llega el ${fechaCorta(item.fechaEstimada)}`
          : 'Fecha por confirmar';

    return (
      <View style={styles.card}>
        <View style={styles.cardTop}>
          <TouchableOpacity
            onPress={() => onOpenOrder?.(item.idVenta)}
            disabled={!onOpenOrder}
            hitSlop={6}
            accessibilityRole={onOpenOrder ? 'button' : 'text'}
            accessibilityLabel={`Pedido número ${item.idVenta}`}
            accessibilityHint={onOpenOrder ? 'Ver detalle del seguimiento' : undefined}
          >
            <Text style={styles.orderId}>#{item.idVenta}</Text>
          </TouchableOpacity>

          <View style={[styles.statusPill, { backgroundColor: pill.bg }]}>
            <Text style={[styles.statusPillText, { color: pill.text }]}>
              {etiquetaEstado(item.estado)}
            </Text>
          </View>
        </View>

        <View style={styles.customerBlock}>
          <Text style={styles.customerName} numberOfLines={1}>
            {item.cliente || 'Cliente'}
          </Text>
          <Text style={styles.customerAddress} numberOfLines={2}>
            {direccionTexto || 'Sin dirección registrada'}
          </Text>
        </View>

        <View style={styles.shippingBlock}>
          <Text style={styles.shippingPrimary} numberOfLines={1}>
            {transportistaTexto} · {seguimientoTexto}
          </Text>
          <Text style={styles.shippingSecondary} numberOfLines={1}>
            {costoTexto} · {entregaTexto}
          </Text>
        </View>

        {textoAccion && (
          <TouchableOpacity
            activeOpacity={0.85}
            style={styles.cardAction}
            onPress={() => setAvanzando(item)}
            accessibilityRole="button"
            accessibilityLabel={`${textoAccion} pedido ${item.idVenta}`}
          >
            <Text style={styles.cardActionText}>{textoAccion}</Text>
          </TouchableOpacity>
        )}
      </View>
    );
  };

  return (
    <ActivityPage
      seller
      title="Seguimiento de despacho"
      subtitle="Revisa el estado de tus ventas y avanza cada envío a la siguiente etapa."
      onBack={onBack}
      onSearchCatalog={onSearchCatalog}
    >
      {cargando ? (
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.stateText}>Cargando despachos...</Text>
        </View>
      ) : error ? (
        <View style={styles.centerState}>
          <Ionicons name="cloud-offline-outline" size={32} color={COLORS.textSecondary} />
          <Text style={styles.stateText} accessibilityRole="alert">
            {error}
          </Text>
          <TouchableOpacity style={styles.retryBtn} onPress={() => cargar(false)}>
            <Text style={styles.retryBtnText}>Reintentar</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={visibles}
          keyExtractor={(item) => String(item.idVenta)}
          renderItem={renderPedido}
          ListHeaderComponent={renderHeader}
          refreshing={refrescando}
          onRefresh={() => cargar(true)}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={styles.emptyCard}>
              <Ionicons name="cube-outline" size={28} color={COLORS.textSecondary} />
              <Text style={styles.stateText}>
                {despachos.length === 0
                  ? 'Aún no tienes despachos registrados.'
                  : 'No hay despachos en este estado.'}
              </Text>
            </View>
          }
        />
      )}

      <AdvanceShipmentModal
        despacho={avanzando}
        onClose={() => setAvanzando(null)}
        onConfirmar={confirmarAvance}
      />
    </ActivityPage>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 2,
    paddingBottom: 28,
    gap: 12,
  },
  headerBlock: {
    gap: 14,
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
    fontSize: 12.5,
    color: COLORS.textSecondary,
  },
  statValue: {
    fontSize: 22,
    fontWeight: '700',
    color: COLORS.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  sectionCount: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
  },
  filtersRow: {
    gap: 8,
    paddingVertical: 2,
  },
  chip: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 7,
    minHeight: 34,
    justifyContent: 'center',
  },
  chipActive: {
    backgroundColor: COLORS.accentSoft,
    borderColor: COLORS.accentSoft,
  },
  chipText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  chipTextActive: {
    color: COLORS.primaryDark,
  },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    gap: 10,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  orderId: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.primary,
    fontVariant: ['tabular-nums'],
  },
  statusPill: {
    paddingHorizontal: 11,
    paddingVertical: 4,
    borderRadius: 999,
  },
  statusPillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  customerBlock: {
    gap: 2,
    paddingBottom: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.border,
  },
  customerName: {
    fontSize: 14.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  customerAddress: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
    lineHeight: 17,
  },
  shippingBlock: {
    gap: 3,
  },
  shippingPrimary: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  shippingSecondary: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
  },
  cardAction: {
    marginTop: 2,
    backgroundColor: COLORS.primaryDark,
    borderRadius: 10,
    minHeight: 42,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  cardActionText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: '700',
  },
  centerState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
    gap: 12,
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
    maxHeight: '85%',
    paddingTop: 16,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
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
  modalSubtitle: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  modalBody: {
    paddingHorizontal: 18,
    paddingVertical: 16,
    gap: 14,
  },
  field: {
    gap: 6,
  },
  label: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  input: {
    minHeight: 44,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    backgroundColor: COLORS.white,
    paddingHorizontal: 12,
    fontSize: 14,
    color: COLORS.textPrimary,
    justifyContent: 'center',
  },
  inputDisabled: {
    backgroundColor: '#F3F4F6',
    borderColor: COLORS.border,
  },
  inputDisabledText: {
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  measuresRow: {
    flexDirection: 'row',
    gap: 8,
  },
  helperText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    lineHeight: 17,
  },
  confirmCopy: {
    fontSize: 14,
    color: COLORS.textPrimary,
    lineHeight: 20,
  },
  bold: {
    fontWeight: '700',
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
  primaryBtn: {
    minHeight: 44,
    borderRadius: 10,
    backgroundColor: COLORS.primaryDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.white,
  },
  disabled: {
    opacity: 0.6,
  },
});
