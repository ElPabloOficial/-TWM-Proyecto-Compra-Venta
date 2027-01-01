import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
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
import { ActivityList, ActivityPage, Stats, s, useActivity } from '../components/activity/ActivityUI';
import { useStore } from '../context/StoreContext';
import { formatoCLP } from '../services/format';
import { listarCotizacionesRecibidas, responderCotizacion } from '../services/quoteService';
import { COLORS as C } from '../theme/colors';

const ORDER = { Solicitada: 0, Respondida: 1, Aceptada: 2, Comprada: 3, Expirada: 4, Rechazada: 5 };
const STATUS_COLORS = {
  Solicitada: { color: '#854D0E', backgroundColor: '#FEF3C7' },
  Respondida: { color: '#2476B8', backgroundColor: '#E1EFFA' },
  Aceptada: { color: '#166534', backgroundColor: '#DCFCE7' },
  Comprada: { color: '#0F766E', backgroundColor: '#D9F2EF' },
  Expirada: { color: '#777777', backgroundColor: '#E9E9E9' },
  Rechazada: { color: C.primaryDark, backgroundColor: C.accentSoft },
};

function parseDate(value) {
  if (!value) return null;
  const date = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00`) : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function formatDate(value) {
  const date = parseDate(value);
  return date ? date.toLocaleDateString('es-CL') : '—';
}

function remainingDays(value) {
  const expiration = parseDate(value);
  if (!expiration) return null;
  expiration.setHours(0, 0, 0, 0);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.ceil((expiration.getTime() - today.getTime()) / 86400000);
}

function visibleStatus(quote) {
  const status = quote.status || 'Solicitada';
  const days = remainingDays(quote.expirationDate);
  return ['Solicitada', 'Respondida'].includes(status) && days !== null && days < 0
    ? 'Expirada'
    : status;
}

function validityLabel(quote, status) {
  if (['Aceptada', 'Comprada', 'Expirada', 'Rechazada'].includes(status)) {
    return status === 'Aceptada' ? 'Aceptada' : status;
  }
  const days = remainingDays(quote.expirationDate);
  if (days === null) return 'Vigencia no disponible';
  if (days < 0) return 'Expirada';
  if (days === 0) return 'Vence hoy';
  return `${days} ${days === 1 ? 'día restante' : 'días restantes'}`;
}

function quoteTotal(quote) {
  return (quote.items ?? []).reduce(
    (sum, item) => sum + (Number(item.unitPrice) || 0) * (Number(item.quantity) || 0),
    0
  );
}

function QuoteStatus({ status }) {
  const colors = STATUS_COLORS[status] ?? STATUS_COLORS.Solicitada;
  const label = status === 'Solicitada'
    ? 'Por responder'
    : status === 'Aceptada'
      ? 'Aceptada por el cliente'
      : status;
  return (
    <View style={[styles.statusPill, { backgroundColor: colors.backgroundColor }]}>
      <Text style={[styles.statusText, { color: colors.color }]} numberOfLines={1}>{label}</Text>
    </View>
  );
}

function QuoteCard({ quote, onRespond, onDetails }) {
  const status = quote.effectiveStatus;
  const total = quoteTotal(quote);
  const requested = status === 'Solicitada';
  return (
    <View style={styles.quoteCard}>
      <View style={styles.cardHeader}>
        <Text style={styles.cardMeta}>N.º {quote.id} · {formatDate(quote.issueDate)}</Text>
        <QuoteStatus status={status} />
      </View>
      <Text style={styles.itemNames} numberOfLines={2}>
        {quote.items.map((item) => item.name).filter(Boolean).join(', ') || 'Sin artículos disponibles'}
      </Text>
      <Text style={styles.clientName}>Cliente: {quote.client?.name ?? '—'}</Text>
      <View style={styles.cardDivider} />
      <View style={styles.totalRow}>
        <Text style={styles.totalValue}>{total > 0 ? formatoCLP(total) : 'Por cotizar'}</Text>
        <Text style={[styles.validity, status === 'Expirada' && styles.validityExpired]}>
          {validityLabel(quote, status)}
        </Text>
      </View>
      <TouchableOpacity
        activeOpacity={0.8}
        style={[styles.cardAction, requested ? styles.respondAction : styles.detailsAction]}
        onPress={requested ? onRespond : onDetails}
        accessibilityRole="button"
      >
        <Text style={[styles.cardActionText, !requested && styles.detailsActionText]}>
          {requested ? 'Responder' : 'Ver detalle'}
        </Text>
      </TouchableOpacity>
    </View>
  );
}

function QuoteModal({ quote, mode, prices, onPriceChange, onClose, onSubmit, saving, error, insets }) {
  const canRespond = mode === 'respond';
  const items = quote?.items ?? [];
  const subtotal = items.reduce((sum, item, index) => {
    const unitPrice = canRespond ? Number(prices[index]) || 0 : Number(item.unitPrice) || 0;
    return sum + unitPrice * (Number(item.quantity) || 0);
  }, 0);
  const pricesComplete = items.length > 0 && items.every((_, index) => (Number(prices[index]) || 0) > 0);

  return (
    <Modal
      visible={Boolean(quote)}
      transparent
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={styles.modalBackdrop}>
        <TouchableOpacity
          style={StyleSheet.absoluteFill}
          activeOpacity={1}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Cerrar diálogo"
        />
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalKeyboard}
        >
          <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 14) }]}>
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>
              {canRespond ? 'Responder cotización' : 'Cotización'} #{quote?.id}
            </Text>
            <Text style={styles.sheetSubtitle}>Cliente: {quote?.client?.name ?? '—'}</Text>

            <ScrollView
              style={styles.sheetScroll}
              contentContainerStyle={styles.sheetContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {items.map((item, index) => (
                <View style={styles.modalItem} key={`${item.tipo}-${item.id}-${index}`}>
                  <View style={styles.modalItemInfo}>
                    <Text style={styles.modalItemName}>{item.name ?? 'Artículo'}</Text>
                    <Text style={styles.modalItemQuantity}>Cantidad: {item.quantity}</Text>
                  </View>
                  {canRespond ? (
                    <View style={styles.priceField}>
                      <Text style={styles.currencySign}>$</Text>
                      <TextInput
                        value={prices[index] ?? ''}
                        onChangeText={(value) => onPriceChange(index, value)}
                        style={styles.priceInput}
                        placeholder="Precio unitario"
                        placeholderTextColor="#8A8790"
                        keyboardType="number-pad"
                        maxLength={9}
                        accessibilityLabel={`Precio unitario de ${item.name ?? 'artículo'}`}
                      />
                    </View>
                  ) : (
                    <Text style={styles.detailUnitPrice}>
                      {Number(item.unitPrice) > 0 ? `${formatoCLP(item.unitPrice)} c/u` : 'Sin precio'}
                    </Text>
                  )}
                </View>
              ))}

              <View style={styles.modalSubtotal}>
                <Text style={styles.modalSubtotalLabel}>Subtotal (neto)</Text>
                <Text style={styles.modalSubtotalValue}>{formatoCLP(subtotal)}</Text>
              </View>
              <Text style={styles.ivaNote}>El cliente verá el IVA (19%) sumado a este valor.</Text>
              {canRespond && (
                <Text style={styles.responseNote}>
                  Al enviar, la cotización queda vigente por 15 días para que el cliente la acepte.
                </Text>
              )}
              {canRespond && !pricesComplete && (
                <Text style={styles.validationHint}>Ingresa un precio unitario mayor a $0 para cada artículo.</Text>
              )}
              {!!error && <Text accessibilityRole="alert" style={styles.modalError}>{error}</Text>}
            </ScrollView>

            {canRespond ? (
              <View style={styles.modalActions}>
                <TouchableOpacity
                  style={styles.cancelButton}
                  onPress={onClose}
                  disabled={saving}
                  accessibilityRole="button"
                >
                  <Text style={styles.cancelButtonText}>Cancelar</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.submitButton, (!pricesComplete || saving) && styles.disabledButton]}
                  onPress={onSubmit}
                  disabled={!pricesComplete || saving}
                  accessibilityRole="button"
                >
                  <Text style={styles.submitButtonText}>{saving ? 'Enviando...' : 'Enviar respuesta'}</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity style={styles.closeButton} onPress={onClose} accessibilityRole="button">
                <Text style={styles.cancelButtonText}>Cerrar</Text>
              </TouchableOpacity>
            )}
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

export default function QuotesScreen({ onBack, onSearchCatalog }) {
  const insets = useSafeAreaInsets();
  const { showToast } = useStore();
  const state = useActivity(listarCotizacionesRecibidas);
  const [selectedId, setSelectedId] = useState(null);
  const [modalMode, setModalMode] = useState('details');
  const [prices, setPrices] = useState([]);
  const [responseError, setResponseError] = useState('');
  const [saving, setSaving] = useState(false);
  const requestLock = useRef(false);
  const quotes = state.data ?? [];
  const received = useMemo(
    () => quotes.map((quote) => ({ ...quote, effectiveStatus: visibleStatus(quote) }))
      .sort((a, b) => (ORDER[a.effectiveStatus] ?? 9) - (ORDER[b.effectiveStatus] ?? 9)
        || String(b.issueDate ?? '').localeCompare(String(a.issueDate ?? ''))),
    [quotes]
  );
  const selectedQuote = received.find((quote) => quote.id === selectedId) ?? null;

  useEffect(() => {
    if (!selectedId) {
      setPrices([]);
      setResponseError('');
      return;
    }
    const quote = received.find((item) => item.id === selectedId);
    setPrices(quote?.items.map((item) => Number(item.unitPrice) > 0 ? String(item.unitPrice) : '') ?? []);
    setResponseError('');
  }, [selectedId, state.data]);

  const count = (status) => received.filter((quote) => quote.effectiveStatus === status).length;

  const closeModal = () => {
    if (saving) return;
    setSelectedId(null);
    setResponseError('');
  };

  const changePrice = (index, value) => {
    const digits = value.replace(/\D/g, '').slice(0, 9);
    setPrices((current) => current.map((price, i) => i === index ? digits : price));
    setResponseError('');
  };

  const submitResponse = async () => {
    if (!selectedQuote || requestLock.current) return;
    const numericPrices = prices.map((price) => Number(price) || 0);
    if (numericPrices.length !== selectedQuote.items.length || numericPrices.some((price) => price <= 0)) {
      setResponseError('Indica el precio unitario de todos los productos o servicios.');
      return;
    }

    requestLock.current = true;
    setSaving(true);
    setResponseError('');
    try {
      await responderCotizacion(selectedQuote, numericPrices);
      setSelectedId(null);
      showToast('Cotización respondida correctamente.', 'success');
      state.reload();
    } catch (e) {
      const message = e?.message || 'No se pudo enviar la respuesta.';
      setResponseError(message);
      showToast(message, 'error');
    } finally {
      requestLock.current = false;
      setSaving(false);
    }
  };

  const openModal = (quote, mode) => {
    setModalMode(mode);
    setSelectedId(quote.id);
  };

  return (
    <ActivityPage
      seller
      title="Cotizaciones recibidas"
      subtitle="Responde las solicitudes de tus clientes: indica el precio de cada producto o servicio."
      onBack={onBack}
      onSearchCatalog={onSearchCatalog}
    >
      <ActivityList
        state={state}
        items={received}
        renderItem={({ item }) => (
          <QuoteCard
            quote={item}
            onRespond={() => openModal(item, 'respond')}
            onDetails={() => openModal(item, 'details')}
          />
        )}
        empty="Todavía no has recibido solicitudes de cotización."
        header={
          <View style={styles.listHeader}>
            <Stats items={[
              ['Por responder', count('Solicitada')],
              ['Respondidas', count('Respondida')],
              ['Aceptadas', count('Aceptada')],
            ]} />
            <Text style={styles.sectionTitle}>Cotizaciones de clientes</Text>
          </View>
        }
        footer={
          <Text style={styles.listFooter}>
            Total: {received.length} {received.length === 1 ? 'cotización' : 'cotizaciones'}
          </Text>
        }
      />
      <QuoteModal
        quote={selectedQuote}
        mode={modalMode}
        prices={prices}
        onPriceChange={changePrice}
        onClose={closeModal}
        onSubmit={submitResponse}
        saving={saving}
        error={responseError}
        insets={insets}
      />
    </ActivityPage>
  );
}

const styles = StyleSheet.create({
  listHeader: { gap: 12, marginBottom: 2 },
  sectionTitle: { color: C.textPrimary, fontSize: 16, fontWeight: '800', marginTop: 1 },
  quoteCard: {
    gap: 7, padding: 14, marginBottom: 1, backgroundColor: C.white,
    borderRadius: 14, borderWidth: 1, borderColor: C.border,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 7 },
  cardMeta: { flex: 1, color: C.textSecondary, fontSize: 11.5 },
  statusPill: { maxWidth: '54%', borderRadius: 14, paddingHorizontal: 9, paddingVertical: 5 },
  statusText: { fontSize: 10.5, fontWeight: '700' },
  itemNames: { color: C.textPrimary, fontSize: 14, fontWeight: '700', marginTop: 2 },
  clientName: { color: C.textSecondary, fontSize: 12 },
  cardDivider: { height: 1, backgroundColor: C.border, marginTop: 3 },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, paddingVertical: 2 },
  totalValue: { color: C.textPrimary, fontSize: 18, fontWeight: '800' },
  validity: { color: '#8A5A00', fontSize: 11.5, fontWeight: '600', textAlign: 'right' },
  validityExpired: { color: C.textSecondary },
  cardAction: { minHeight: 43, borderRadius: 10, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  respondAction: { backgroundColor: C.primary, borderColor: C.primary },
  detailsAction: { backgroundColor: C.white, borderColor: '#F3A0A0' },
  cardActionText: { color: C.white, fontSize: 13, fontWeight: '700' },
  detailsActionText: { color: C.primary, fontWeight: '700' },
  listFooter: { color: C.textSecondary, textAlign: 'center', fontSize: 12, paddingVertical: 8 },
  modalBackdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.48)' },
  modalKeyboard: { justifyContent: 'flex-end', width: '100%', maxHeight: '92%' },
  sheet: {
    maxHeight: '100%', paddingHorizontal: 20, paddingTop: 10, backgroundColor: C.white,
    borderTopLeftRadius: 22, borderTopRightRadius: 22,
  },
  sheetHandle: { width: 38, height: 4, borderRadius: 2, alignSelf: 'center', backgroundColor: '#D8D6DB', marginBottom: 10 },
  sheetTitle: { color: C.textPrimary, fontSize: 20, lineHeight: 26, fontWeight: '800' },
  sheetSubtitle: { color: C.textSecondary, fontSize: 12.5, marginTop: 3, marginBottom: 12 },
  sheetScroll: { flexShrink: 1 },
  sheetContent: { gap: 9, paddingBottom: 10 },
  modalItem: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10,
    padding: 12, borderRadius: 12, backgroundColor: '#F6F6F8',
  },
  modalItemInfo: { flex: 1 },
  modalItemName: { color: C.textPrimary, fontSize: 13, fontWeight: '700' },
  modalItemQuantity: { color: C.textSecondary, fontSize: 11.5, marginTop: 3 },
  detailUnitPrice: { color: C.textPrimary, fontSize: 12, fontWeight: '700' },
  priceField: {
    width: 154, minHeight: 42, flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 10, borderWidth: 1, borderColor: '#C9C5CE', borderRadius: 9, backgroundColor: C.white,
  },
  currencySign: { color: C.textSecondary, fontSize: 14, marginRight: 7 },
  priceInput: { flex: 1, color: C.textPrimary, fontSize: 14, paddingVertical: 7 },
  modalSubtotal: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: 1, borderColor: C.border, paddingTop: 10, marginTop: 2 },
  modalSubtotalLabel: { color: C.textPrimary, fontSize: 13, fontWeight: '600' },
  modalSubtotalValue: { color: C.textPrimary, fontSize: 19, fontWeight: '800' },
  ivaNote: { color: C.textSecondary, fontSize: 11.5, marginTop: -4 },
  responseNote: { color: C.textSecondary, fontSize: 11.5, lineHeight: 16, backgroundColor: '#F5F5F7', padding: 9, borderRadius: 9, marginTop: 2 },
  validationHint: { color: '#8A5A00', fontSize: 11.5 },
  modalError: { color: C.primaryDark, fontSize: 12, lineHeight: 17 },
  modalActions: { flexDirection: 'row', gap: 8, paddingTop: 10 },
  cancelButton: { width: '29%', minHeight: 44, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: C.border, borderRadius: 10, backgroundColor: C.white },
  cancelButtonText: { color: C.textPrimary, fontSize: 12.5, fontWeight: '700' },
  submitButton: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 10, backgroundColor: C.primary },
  submitButtonText: { color: C.white, fontSize: 12.5, fontWeight: '700' },
  closeButton: { minHeight: 44, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: C.border, borderRadius: 10, marginTop: 10 },
  disabledButton: { opacity: 0.55 },
});
