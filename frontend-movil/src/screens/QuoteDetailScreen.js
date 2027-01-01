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
import { aceptarCotizacion, obtenerCotizacion } from '../services/quoteService';
import { formatoCLP } from '../services/format';
import { COLORS } from '../theme/colors';

const STATUS_STYLES = {
  Solicitada: { color: '#B97613', backgroundColor: '#FFF1D9' },
  Respondida: { color: '#2476B8', backgroundColor: '#E1EFFA' },
  Aceptada: { color: '#278252', backgroundColor: '#E0F2E8' },
  Comprada: { color: '#0F766E', backgroundColor: '#D9F2EF' },
  Expirada: { color: '#777777', backgroundColor: '#E9E9E9' },
  Rechazada: { color: '#B42318', backgroundColor: '#FDE8E6' },
};

function parsearFecha(valor) {
  if (!valor) return null;
  const fecha = /^\d{4}-\d{2}-\d{2}$/.test(valor)
    ? new Date(`${valor}T00:00:00`)
    : new Date(valor);
  return Number.isNaN(fecha.getTime()) ? null : fecha;
}

function fechaLarga(valor) {
  const fecha = parsearFecha(valor);
  return fecha
    ? fecha.toLocaleDateString('es-CL', { day: 'numeric', month: 'long', year: 'numeric' })
    : 'No disponible';
}

function diasRestantes(valor) {
  const vencimiento = parsearFecha(valor);
  if (!vencimiento) return null;
  vencimiento.setHours(0, 0, 0, 0);
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  return Math.ceil((vencimiento.getTime() - hoy.getTime()) / 86400000);
}

function estadoVisible(cotizacion) {
  const estado = cotizacion.status || 'Solicitada';
  const dias = diasRestantes(cotizacion.expirationDate);
  return ['Solicitada', 'Respondida'].includes(estado) && dias !== null && dias < 0
    ? 'Expirada'
    : estado;
}

function InfoCard({ title, icon, children }) {
  return (
    <View style={styles.infoCard}>
      <View style={styles.cardTitleRow}>
        <Ionicons name={icon} size={19} color={COLORS.primary} />
        <Text style={styles.cardTitle}>{title}</Text>
      </View>
      {children}
    </View>
  );
}

function InfoRow({ label, value, urgent = false }) {
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={[styles.infoValue, urgent && styles.urgentValue]}>{value}</Text>
    </View>
  );
}

export default function QuoteDetailScreen({ quoteId, onBack, onSearchCatalog }) {
  const { unreadNotificationsCount, showToast } = useStore();
  const [quote, setQuote] = useState(null);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [accepting, setAccepting] = useState(false);
  const [error, setError] = useState('');
  const [loadVersion, setLoadVersion] = useState(0);
  const [acceptedNow, setAcceptedNow] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    obtenerCotizacion(quoteId)
      .then((data) => {
        if (active) setQuote(data);
      })
      .catch((e) => {
        if (active) setError(e?.message || 'No pudimos cargar el detalle de la cotización.');
      })
      .finally(() => {
        if (active) {
          setLoading(false);
          setRefreshing(false);
        }
      });
    return () => {
      active = false;
    };
  }, [quoteId, loadVersion]);

  const estado = quote ? estadoVisible(quote) : '';
  const dias = quote ? diasRestantes(quote.expirationDate) : null;
  const items = quote?.items ?? [];
  const subtotal = useMemo(
    () => items.reduce(
      (suma, item) => suma + (Number(item.unitPrice) || 0) * (Number(item.quantity) || 0),
      0
    ),
    [items]
  );
  const iva = Math.round(subtotal * 0.19);
  const total = subtotal + iva;
  const sinStock = items.filter(
    (item) => item.tipo === 'producto' && item.stock != null && item.stock < item.quantity
  );
  const puedeAceptar = estado === 'Respondida' && dias !== null && dias >= 0;
  const statusStyle = STATUS_STYLES[estado] ?? STATUS_STYLES.Solicitada;

  const recargar = useCallback((refresh = false) => {
    if (refresh) setRefreshing(true);
    setLoadVersion((version) => version + 1);
  }, []);

  const aceptar = async () => {
    if (!puedeAceptar || accepting || !quote) return;
    setAccepting(true);
    setError('');
    try {
      await aceptarCotizacion(quote.id);
      setQuote((actual) => actual ? { ...actual, status: 'Aceptada' } : actual);
      setAcceptedNow(true);
      showToast('Cotización aceptada. Ya puedes comprar al valor acordado.', 'success');
    } catch (e) {
      const message = e?.message || 'No se pudo aceptar la cotización.';
      setError(message);
      showToast(message, 'error');
    } finally {
      setAccepting(false);
    }
  };

  return (
    <View style={styles.screen}>
      <HomeHeader
        searchValue={search}
        onSearchChange={setSearch}
        onSearchSubmit={() => onSearchCatalog?.(search.trim() ? { q: search.trim() } : {})}
        unreadCount={unreadNotificationsCount}
        roundedSearch
      />
      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => recargar(true)}
            colors={[COLORS.primary]}
            tintColor={COLORS.primary}
          />
        }
      >
        <View style={styles.backRow}>
          <TouchableOpacity
            activeOpacity={0.75}
            style={styles.backButton}
            onPress={onBack}
            accessibilityRole="button"
            accessibilityLabel="Volver a mis cotizaciones"
          >
            <Ionicons name="arrow-back" size={20} color={COLORS.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.breadcrumb}>Mis cotizaciones</Text>
          <Ionicons name="chevron-forward" size={14} color={COLORS.textTertiary} />
          <Text style={styles.breadcrumbCurrent}>Detalle</Text>
        </View>

        {loading ? (
          <View style={styles.stateBox}>
            <ActivityIndicator size="large" color={COLORS.primary} />
            <Text style={styles.stateText}>Cargando cotización...</Text>
          </View>
        ) : error && !quote ? (
          <View style={styles.stateBox}>
            <Ionicons name="cloud-offline-outline" size={30} color={COLORS.primary} />
            <Text style={styles.stateTitle}>No pudimos cargar la cotización</Text>
            <Text style={styles.stateText}>{error}</Text>
            <TouchableOpacity style={styles.retryButton} onPress={() => recargar()} accessibilityRole="button">
              <Text style={styles.retryText}>Reintentar</Text>
            </TouchableOpacity>
          </View>
        ) : quote ? (
          <>
            <View style={styles.heading}>
              <View style={styles.headingText}>
                <Text style={styles.pageTitle}>Cotización #{quote.id}</Text>
                <Text style={styles.subtitle}>Revisa el detalle, la vigencia y los valores acordados.</Text>
              </View>
              <View style={[styles.statusPill, { backgroundColor: statusStyle.backgroundColor }]}>
                <Text style={[styles.statusText, { color: statusStyle.color }]}>{estado}</Text>
              </View>
            </View>

            {acceptedNow && (
              <View style={styles.successNotice}>
                <Ionicons name="checkmark-circle" size={20} color="#278252" />
                <Text style={styles.successText}>Cotización aceptada. Ya puedes comprar al valor acordado.</Text>
              </View>
            )}

            <View style={styles.infoGrid}>
              <InfoCard title="Datos de la cotización" icon="document-text-outline">
                <InfoRow label="Fecha de emisión" value={fechaLarga(quote.issueDate)} />
                <InfoRow label="Fecha de expiración" value={fechaLarga(quote.expirationDate)} />
                <InfoRow
                  label="Vigencia restante"
                  value={
                    dias === null ? 'No disponible'
                      : dias < 0 ? 'Expirada'
                        : dias === 0 ? 'Vence hoy'
                          : `${dias} ${dias === 1 ? 'día restante' : 'días restantes'}`
                  }
                  urgent={dias !== null && dias <= 1}
                />
              </InfoCard>

              <InfoCard title="Vendedor" icon="storefront-outline">
                <InfoRow
                  label="Nombre"
                  value={quote.status === 'Solicitada' ? 'Aún sin responder' : quote.seller?.name ?? 'Por asignar'}
                />
                <InfoRow label="RUT" value={quote.seller?.rut ?? '—'} />
              </InfoCard>
            </View>

            <View style={styles.itemsCard}>
              <View style={styles.cardTitleRow}>
                <Ionicons name="pricetag-outline" size={19} color={COLORS.primary} />
                <Text style={styles.cardTitle}>Productos / servicios cotizados</Text>
              </View>

              {items.length === 0 ? (
                <Text style={styles.stateText}>No hay artículos disponibles para esta cotización.</Text>
              ) : (
                items.map((item, index) => {
                  const unitPrice = Number(item.unitPrice) || 0;
                  const quantity = Number(item.quantity) || 0;
                  const stockInsuficiente = item.tipo === 'producto' && item.stock != null && item.stock < quantity;
                  const mostrarStock = ['Respondida', 'Aceptada'].includes(quote.status)
                    && item.tipo === 'producto' && item.stock != null;
                  return (
                    <View key={`${item.tipo}-${item.id}-${index}`} style={styles.itemRow}>
                      <View style={styles.itemInfo}>
                        <Text style={styles.itemName}>{item.name ?? 'Artículo'}</Text>
                        <Text style={styles.itemMeta}>
                          {item.tipo === 'servicio' ? 'Servicio' : 'Producto'} · Cantidad: {quantity}
                        </Text>
                        {mostrarStock && (
                          <Text style={[styles.stockText, stockInsuficiente && styles.stockLow]}>
                            {stockInsuficiente ? `Stock insuficiente (quedan ${item.stock})` : `${item.stock} en stock`}
                          </Text>
                        )}
                      </View>
                      <View style={styles.itemValues}>
                        <Text style={styles.itemPrice}>{unitPrice > 0 ? formatoCLP(unitPrice) : 'Por cotizar'}</Text>
                        <Text style={styles.itemSubtotal}>
                          {unitPrice > 0 ? formatoCLP(unitPrice * quantity) : '—'}
                        </Text>
                      </View>
                    </View>
                  );
                })
              )}

              <View style={styles.totals}>
                <InfoRow label="Subtotal" value={formatoCLP(subtotal)} />
                <InfoRow label="IVA (19%)" value={formatoCLP(iva)} />
                <View style={styles.grandTotal}>
                  <Text style={styles.grandTotalLabel}>Total</Text>
                  <Text style={styles.grandTotalValue}>{formatoCLP(total)}</Text>
                </View>
              </View>
            </View>

            {sinStock.length > 0 && ['Respondida', 'Aceptada'].includes(quote.status) && (
              <View style={styles.warningNotice}>
                <Ionicons name="warning-outline" size={20} color="#9A6700" />
                <Text style={styles.warningText}>
                  Stock insuficiente de {sinStock.map((item) => item.name).join(', ')}. No podrás comprar con esta cotización hasta que se reponga.
                </Text>
              </View>
            )}

            {error && quote && (
              <View style={styles.errorNotice}>
                <Ionicons name="alert-circle-outline" size={18} color={COLORS.primaryDark} />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}

            {puedeAceptar && (
              <TouchableOpacity
                activeOpacity={0.8}
                style={[styles.acceptButton, accepting && styles.disabledButton]}
                onPress={aceptar}
                disabled={accepting}
                accessibilityRole="button"
              >
                {accepting
                  ? <ActivityIndicator color={COLORS.white} size="small" />
                  : <Ionicons name="checkmark-circle-outline" size={19} color={COLORS.white} />}
                <Text style={styles.acceptButtonText}>{accepting ? 'Aceptando...' : 'Aceptar cotización'}</Text>
              </TouchableOpacity>
            )}

            <View style={styles.note}>
              <Ionicons name="information-circle-outline" size={19} color="#2476B8" />
              <Text style={styles.noteText}>
                {estado === 'Aceptada'
                  ? 'Esta cotización está aceptada. La compra con cotización aún no está disponible en la app móvil.'
                  : estado === 'Comprada'
                    ? 'Ya compraste con esta cotización. Revisa el pedido en Mis compras.'
                    : estado === 'Respondida'
                      ? 'Puedes aceptar esta cotización mientras siga vigente. La compra se completa desde la web.'
                      : estado === 'Expirada'
                        ? 'La cotización venció. Puedes solicitar una nueva desde Mis cotizaciones.'
                        : estado === 'Rechazada'
                          ? 'El emprendedor rechazó esta solicitud.'
                          : 'Solo puedes aceptar cotizaciones respondidas y que aún estén vigentes.'}
              </Text>
            </View>
          </>
        ) : (
          <View style={styles.stateBox}>
            <Text style={styles.stateText}>No encontramos esta cotización.</Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  flex: { flex: 1 },
  content: { paddingHorizontal: 14, paddingTop: 16, paddingBottom: 30, gap: 12 },
  backRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  backButton: {
    width: 36, height: 36, borderRadius: 10, backgroundColor: COLORS.white,
    borderWidth: 1, borderColor: COLORS.border, alignItems: 'center', justifyContent: 'center',
  },
  breadcrumb: { color: COLORS.textSecondary, fontSize: 12 },
  breadcrumbCurrent: { color: COLORS.textPrimary, fontSize: 12, fontWeight: '700' },
  heading: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  headingText: { flex: 1 },
  pageTitle: { color: COLORS.textPrimary, fontSize: 21, fontWeight: '800' },
  subtitle: { color: COLORS.textSecondary, fontSize: 12.5, lineHeight: 18, marginTop: 3 },
  statusPill: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 15 },
  statusText: { fontSize: 11, fontWeight: '700' },
  infoGrid: { gap: 10 },
  infoCard: { padding: 14, gap: 10, backgroundColor: COLORS.white, borderRadius: 12, borderWidth: 1, borderColor: COLORS.border },
  cardTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingBottom: 8, borderBottomWidth: 1, borderColor: COLORS.border },
  cardTitle: { flex: 1, color: COLORS.textPrimary, fontSize: 14, fontWeight: '800' },
  infoRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 },
  infoLabel: { flex: 1, color: COLORS.textSecondary, fontSize: 12 },
  infoValue: { flex: 1.15, color: COLORS.textPrimary, fontSize: 12, fontWeight: '600', textAlign: 'right' },
  urgentValue: { color: COLORS.primary, fontWeight: '700' },
  itemsCard: { padding: 14, backgroundColor: COLORS.white, borderRadius: 12, borderWidth: 1, borderColor: COLORS.border, gap: 10 },
  itemRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingVertical: 8, borderBottomWidth: 1, borderColor: COLORS.border },
  itemInfo: { flex: 1 },
  itemName: { color: COLORS.textPrimary, fontSize: 13, fontWeight: '700' },
  itemMeta: { color: COLORS.textSecondary, fontSize: 11, marginTop: 3 },
  stockText: { color: '#278252', fontSize: 10.5, marginTop: 3 },
  stockLow: { color: COLORS.primaryDark, fontWeight: '700' },
  itemValues: { alignItems: 'flex-end', gap: 3 },
  itemPrice: { color: COLORS.textSecondary, fontSize: 11 },
  itemSubtotal: { color: COLORS.textPrimary, fontSize: 12, fontWeight: '700' },
  totals: { gap: 9, paddingTop: 2 },
  grandTotal: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: 10, borderTopWidth: 1, borderColor: COLORS.border },
  grandTotalLabel: { color: COLORS.textPrimary, fontSize: 14, fontWeight: '800' },
  grandTotalValue: { color: COLORS.textPrimary, fontSize: 15, fontWeight: '800' },
  successNotice: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 11, borderRadius: 10, backgroundColor: '#E0F2E8' },
  successText: { flex: 1, color: '#176B3A', fontSize: 12.5, fontWeight: '600' },
  warningNotice: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, padding: 11, borderRadius: 10, backgroundColor: '#FFF4D6', borderWidth: 1, borderColor: '#F0D98A' },
  warningText: { flex: 1, color: '#725100', fontSize: 12, lineHeight: 17 },
  errorNotice: { flexDirection: 'row', alignItems: 'flex-start', gap: 7, padding: 10, borderRadius: 9, backgroundColor: COLORS.accentSoft },
  errorText: { flex: 1, color: COLORS.primaryDark, fontSize: 12, lineHeight: 17 },
  acceptButton: { minHeight: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, borderRadius: 10, backgroundColor: '#21A366' },
  acceptButtonText: { color: COLORS.white, fontSize: 14, fontWeight: '700' },
  disabledButton: { opacity: 0.6 },
  note: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, padding: 11, backgroundColor: '#E1EFFA', borderRadius: 10 },
  noteText: { flex: 1, color: '#245B82', fontSize: 12, lineHeight: 17 },
  stateBox: { alignItems: 'center', gap: 9, padding: 24, borderRadius: 12, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border },
  stateTitle: { color: COLORS.textPrimary, fontSize: 15, fontWeight: '700', textAlign: 'center' },
  stateText: { color: COLORS.textSecondary, fontSize: 13, lineHeight: 18, textAlign: 'center' },
  retryButton: { backgroundColor: COLORS.primary, borderRadius: 8, paddingHorizontal: 18, paddingVertical: 9, marginTop: 3 },
  retryText: { color: COLORS.white, fontSize: 13, fontWeight: '700' },
});
