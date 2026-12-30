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
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from '../context/StoreContext';
import { obtenerDespacho, ETAPAS_DESPACHO, ETIQUETA_ESTADO } from '../services/shipmentService';
import { COLORS } from '../theme/colors';

const dinero = (valor) =>
  valor == null ? 'No disponible' : `$${Math.round(Number(valor) || 0).toLocaleString('es-CL')}`;

const fecha = (valor) => {
  if (!valor) return 'Por confirmar';
  const d = new Date(valor);
  return Number.isNaN(d.getTime())
    ? String(valor)
    : d.toLocaleDateString('es-CL', { day: '2-digit', month: 'long', year: 'numeric' });
};

const normalizarEstado = (estado) => {
  const valor = String(estado ?? '').trim().toLowerCase();
  if (valor === 'en preparación' || valor === 'en preparacion') return 0;
  if (valor === 'despachado') return 1;
  if (valor === 'en reparto') return 2;
  if (valor === 'entregado') return 3;
  return -1;
};

const titularEstado = (indice, estado) => {
  if (indice === 0) return 'Estamos preparando tu pedido';
  if (indice === 1) return 'Tu pedido ya fue despachado';
  if (indice === 2) return 'Tu pedido está en reparto';
  if (indice === 3) return 'Tu pedido fue entregado';
  return estado || 'Estado del envío no disponible';
};

function Dato({ etiqueta, valor }) {
  return (
    <View style={styles.dataRow}>
      <Text style={styles.dataLabel}>{etiqueta}</Text>
      <Text style={styles.dataValue}>{valor || 'No disponible'}</Text>
    </View>
  );
}

export default function OrderTrackingScreen({ idVenta, onBack }) {
  const insets = useSafeAreaInsets();
  const { openNotifications, unreadNotificationsCount } = useStore();
  const [despacho, setDespacho] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [refrescando, setRefrescando] = useState(false);
  const [error, setError] = useState('');

  const cargar = useCallback(async (refresh = false) => {
    if (refresh) setRefrescando(true);
    else setCargando(true);
    try {
      const resultado = await obtenerDespacho(idVenta);
      setDespacho(resultado);
      setError('');
    } catch (e) {
      setError(e?.message || 'No pudimos cargar el seguimiento del envío.');
    } finally {
      if (refresh) setRefrescando(false);
      else setCargando(false);
    }
  }, [idVenta]);

  useEffect(() => { cargar(); }, [cargar]);

  const indiceEstado = useMemo(() => normalizarEstado(despacho?.estado), [despacho?.estado]);
  const direccion = [
    despacho?.direccion?.calle,
    despacho?.direccion?.numero,
    despacho?.direccion?.comuna,
  ].filter(Boolean).join(' ');

  return (
    <View style={styles.screen}>
      <View style={[styles.brandHeader, { paddingTop: Math.max(insets.top, 10) + 8 }]}>
        <View style={styles.brandLeft}>
          <View style={styles.logoMark}><Ionicons name="cube" size={21} color={COLORS.white} /></View>
          <Text style={styles.brandName}>Ahorraton</Text>
        </View>
        <TouchableOpacity onPress={openNotifications} style={styles.bell} accessibilityLabel="Notificaciones">
          <Ionicons name="notifications-outline" size={25} color={COLORS.white} />
          {unreadNotificationsCount > 0 && <View style={styles.badge} />}
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refrescando} onRefresh={() => cargar(true)} tintColor={COLORS.primary} />}
      >
        <View style={styles.titleRow}>
          <TouchableOpacity style={styles.backButton} onPress={onBack} accessibilityLabel="Volver al historial">
            <Ionicons name="arrow-back" size={22} color={COLORS.textPrimary} />
          </TouchableOpacity>
          <View style={styles.titleInfo}>
            <Text style={styles.pageTitle}>Seguimiento del despacho</Text>
            <Text style={styles.orderNumber}>Compra #{idVenta}</Text>
          </View>
          <View style={styles.readOnly}><Ionicons name="eye-outline" size={13} color={COLORS.textSecondary} /><Text style={styles.readOnlyText}>Solo lectura</Text></View>
        </View>

        {cargando ? (
          <View style={styles.stateBox}>
            <ActivityIndicator size="large" color={COLORS.primary} />
            <Text style={styles.stateText}>Cargando información del envío...</Text>
          </View>
        ) : error ? (
          <View style={styles.stateBox}>
            <Ionicons name="alert-circle-outline" size={32} color={COLORS.primary} />
            <Text style={styles.stateText}>{error}</Text>
            <TouchableOpacity style={styles.retryButton} onPress={() => cargar()}><Text style={styles.retryText}>Reintentar</Text></TouchableOpacity>
          </View>
        ) : despacho ? (
          <>
            <View style={styles.statusCard}>
              <View style={styles.statusIcon}><Ionicons name="cube-outline" size={25} color={COLORS.primary} /></View>
              <View style={styles.statusTextWrap}>
                <Text style={styles.statusTitle}>{titularEstado(indiceEstado, despacho.estado)}</Text>
                <Text style={styles.statusSubtitle}>Llegada estimada: {fecha(despacho.fechaEstimada)}</Text>
              </View>
            </View>

            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Estado del envío</Text>
              {ETAPAS_DESPACHO.map((etapa, index) => {
                const completada = indiceEstado >= index && indiceEstado >= 0;
                const actual = indiceEstado === index;
                return (
                  <View key={etapa} style={styles.stageRow}>
                    <View style={styles.stageRail}>
                      <View style={[styles.stageDot, completada && styles.stageDotDone, actual && styles.stageDotCurrent]}>
                        {completada && <Ionicons name="checkmark" size={12} color={COLORS.white} />}
                      </View>
                      {index < ETAPAS_DESPACHO.length - 1 && <View style={[styles.stageLine, indiceEstado > index && styles.stageLineDone]} />}
                    </View>
                    <View style={styles.stageTextWrap}>
                      <Text style={[styles.stageTitle, actual && styles.stageTitleCurrent]}>{ETIQUETA_ESTADO[etapa]}</Text>
                      {actual && <Text style={styles.stageHint}>Estado actual</Text>}
                    </View>
                  </View>
                );
              })}
              {indiceEstado < 0 && <Text style={styles.mutedNote}>El estado informado por el despacho no coincide con las etapas habituales.</Text>}
            </View>

            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Historial del envío</Text>
              {despacho.eventos.length ? despacho.eventos.map((evento, index) => (
                <View key={`${evento.fecha ?? 'evento'}-${index}`} style={styles.eventRow}>
                  <View style={styles.eventDot} />
                  <View style={styles.eventBody}>
                    <Text style={styles.eventTitle}>{evento.estado || 'Actualización del envío'}</Text>
                    {!!evento.detalle && <Text style={styles.eventDetail}>{evento.detalle}</Text>}
                    <Text style={styles.eventDate}>{fecha(evento.fecha)}</Text>
                  </View>
                </View>
              )) : <Text style={styles.emptyText}>Todavía no hay eventos registrados para este envío.</Text>}
            </View>

            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Datos del envío</Text>
              <Dato etiqueta="Transportista" valor={despacho.transportista} />
              <Dato etiqueta="N.º de seguimiento" valor={despacho.seguimiento} />
              <Dato etiqueta="Costo de envío" valor={dinero(despacho.costoEnvio)} />
              <Dato etiqueta="Dirección de entrega" valor={direccion} />
              <Dato etiqueta="Destinatario" valor={despacho.cliente} />
            </View>

            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Productos</Text>
              {despacho.productos.length ? despacho.productos.map((producto, index) => (
                <View key={`${producto.nombre}-${index}`} style={styles.productRow}>
                  <View style={styles.productIcon}><Ionicons name="cube-outline" size={18} color={COLORS.textSecondary} /></View>
                  <Text style={styles.productName}>{producto.nombre}</Text>
                  <Text style={styles.productQuantity}>x{producto.cantidad}</Text>
                </View>
              )) : <Text style={styles.emptyText}>No hay productos asociados al despacho.</Text>}
            </View>
          </>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  brandHeader: { backgroundColor: COLORS.primary, paddingHorizontal: 16, paddingBottom: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brandLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  logoMark: { width: 34, height: 34, borderRadius: 9, backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center' },
  brandName: { color: COLORS.white, fontSize: 23, fontWeight: '800' },
  bell: { padding: 5, position: 'relative' },
  badge: { position: 'absolute', top: 2, right: 2, width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS.white },
  scroll: { flex: 1 },
  content: { paddingHorizontal: 16, paddingTop: 17, paddingBottom: 32 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 16 },
  backButton: { width: 43, height: 43, borderRadius: 13, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border, alignItems: 'center', justifyContent: 'center' },
  titleInfo: { flex: 1 },
  pageTitle: { color: COLORS.textPrimary, fontSize: 19, fontWeight: '800' },
  orderNumber: { color: COLORS.textSecondary, fontSize: 12.5, marginTop: 3 },
  readOnly: { flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: '#ECEFF2', paddingHorizontal: 7, paddingVertical: 5, borderRadius: 8 },
  readOnlyText: { color: COLORS.textSecondary, fontSize: 10, fontWeight: '600' },
  statusCard: { backgroundColor: COLORS.accentSoft, borderColor: '#F7C9C5', borderWidth: 1, borderRadius: 16, padding: 15, flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 13 },
  statusIcon: { width: 46, height: 46, borderRadius: 23, backgroundColor: COLORS.white, alignItems: 'center', justifyContent: 'center' },
  statusTextWrap: { flex: 1 },
  statusTitle: { color: COLORS.textPrimary, fontSize: 16, fontWeight: '800' },
  statusSubtitle: { color: COLORS.textSecondary, fontSize: 12.5, marginTop: 5 },
  card: { backgroundColor: COLORS.white, borderRadius: 15, borderWidth: 1, borderColor: COLORS.border, padding: 15, marginBottom: 13 },
  sectionTitle: { color: COLORS.textPrimary, fontSize: 16, fontWeight: '800', marginBottom: 13 },
  stageRow: { flexDirection: 'row', minHeight: 45 },
  stageRail: { width: 25, alignItems: 'center' },
  stageDot: { width: 19, height: 19, borderRadius: 10, borderWidth: 2, borderColor: '#D1D5DB', backgroundColor: COLORS.white, alignItems: 'center', justifyContent: 'center', zIndex: 1 },
  stageDotDone: { backgroundColor: COLORS.success, borderColor: COLORS.success },
  stageDotCurrent: { borderColor: COLORS.primary, borderWidth: 3 },
  stageLine: { position: 'absolute', top: 18, bottom: -1, width: 2, backgroundColor: '#E5E7EB' },
  stageLineDone: { backgroundColor: COLORS.success },
  stageTextWrap: { flex: 1, paddingLeft: 8, paddingBottom: 13 },
  stageTitle: { color: COLORS.textSecondary, fontSize: 13.5, fontWeight: '600' },
  stageTitleCurrent: { color: COLORS.textPrimary, fontWeight: '800' },
  stageHint: { color: COLORS.primary, fontSize: 11, marginTop: 3, fontWeight: '600' },
  mutedNote: { color: COLORS.textSecondary, fontSize: 12, marginTop: 4 },
  eventRow: { flexDirection: 'row', gap: 10, paddingBottom: 14 },
  eventDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: COLORS.primary, marginTop: 5 },
  eventBody: { flex: 1 },
  eventTitle: { color: COLORS.textPrimary, fontSize: 13.5, fontWeight: '700' },
  eventDetail: { color: COLORS.textSecondary, fontSize: 12.5, marginTop: 3 },
  eventDate: { color: COLORS.textTertiary, fontSize: 11.5, marginTop: 4 },
  dataRow: { paddingVertical: 9, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.border },
  dataLabel: { color: COLORS.textSecondary, fontSize: 11.5, marginBottom: 3 },
  dataValue: { color: COLORS.textPrimary, fontSize: 13.5, fontWeight: '600' },
  productRow: { flexDirection: 'row', alignItems: 'center', gap: 9, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.border },
  productIcon: { width: 34, height: 34, borderRadius: 9, backgroundColor: COLORS.surfaceMuted, alignItems: 'center', justifyContent: 'center' },
  productName: { color: COLORS.textPrimary, fontSize: 13, fontWeight: '600', flex: 1 },
  productQuantity: { color: COLORS.textSecondary, fontSize: 12, fontWeight: '700' },
  emptyText: { color: COLORS.textSecondary, fontSize: 12.5 },
  stateBox: { backgroundColor: COLORS.white, borderRadius: 15, padding: 25, alignItems: 'center', gap: 10, borderWidth: 1, borderColor: COLORS.border, marginTop: 12 },
  stateText: { color: COLORS.textSecondary, fontSize: 13, textAlign: 'center' },
  retryButton: { backgroundColor: COLORS.primary, borderRadius: 9, paddingHorizontal: 18, paddingVertical: 10, marginTop: 4 },
  retryText: { color: COLORS.white, fontWeight: '700' },
});
