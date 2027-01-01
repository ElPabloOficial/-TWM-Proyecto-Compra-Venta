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
import { listarMisCotizaciones } from '../services/quoteService';
import { formatoCLP } from '../services/format';
import { COLORS } from '../theme/colors';

const FILTROS = ['Todas', 'Solicitada', 'Respondida', 'Aceptada', 'Comprada', 'Expirada', 'Rechazada'];

const MENSAJES = {
  Solicitada: 'Esperando respuesta del emprendedor.',
  Respondida: 'Ya te respondieron. Revisa los valores de la cotización.',
  Aceptada: 'Cotización aceptada; puedes continuar con la compra.',
  Comprada: 'Ya compraste con esta cotización.',
  Expirada: 'La cotización venció. Puedes solicitar una nueva.',
  Rechazada: 'El emprendedor rechazó esta cotización.',
};

const ESTILOS_ESTADO = {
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

function formatearFecha(valor) {
  const fecha = parsearFecha(valor);
  return fecha ? fecha.toLocaleDateString('es-CL') : 'Fecha no disponible';
}

function calcularDiasRestantes(valor) {
  const vencimiento = parsearFecha(valor);
  if (!vencimiento) return null;
  vencimiento.setHours(0, 0, 0, 0);
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  return Math.ceil((vencimiento.getTime() - hoy.getTime()) / 86400000);
}

function estadoVisible(cotizacion) {
  const estado = cotizacion.status || 'Solicitada';
  const dias = calcularDiasRestantes(cotizacion.expirationDate);
  if (['Solicitada', 'Respondida'].includes(estado) && dias !== null && dias < 0) {
    return 'Expirada';
  }
  return estado;
}

function totalCotizacion(cotizacion) {
  return (cotizacion.items ?? []).reduce(
    (suma, item) => suma + (Number(item.unitPrice) || 0) * (Number(item.quantity) || 0),
    0
  );
}

function QuoteCard({ cotizacion, estado, expandido, onToggle }) {
  const dias = calcularDiasRestantes(cotizacion.expirationDate);
  const vigente = ['Solicitada', 'Respondida'].includes(estado);
  const total = totalCotizacion(cotizacion);
  const items = cotizacion.items ?? [];

  return (
    <View style={[styles.quoteCard, estado === 'Respondida' && styles.quoteCardHighlight]}>
      <View style={styles.cardHeader}>
        <View style={styles.cardHeading}>
          <Text style={styles.quoteNumber}>Cotización #{cotizacion.id}</Text>
          <Text style={styles.quoteMeta}>
            Pedida el {formatearFecha(cotizacion.issueDate)} · {cotizacion.seller?.name ?? 'Por asignar'}
          </Text>
        </View>
        <View style={[styles.statusPill, ESTILOS_ESTADO[estado] ?? ESTILOS_ESTADO.Solicitada]}>
          <Text style={[styles.statusText, { color: (ESTILOS_ESTADO[estado] ?? ESTILOS_ESTADO.Solicitada).color }]}>
            {estado}
          </Text>
        </View>
      </View>

      <Text style={styles.itemSummary} numberOfLines={expandido ? undefined : 2}>
        {items.length > 0
          ? items.map((item) => `${item.name ?? 'Artículo'}${Number(item.quantity) > 1 ? ` x${item.quantity}` : ''}`).join(', ')
          : 'Sin artículos disponibles'}
      </Text>
      <Text style={[styles.statusMessage, estado === 'Respondida' && styles.statusMessageHighlight]}>
        {MENSAJES[estado] ?? `Estado: ${estado}`}
      </Text>

      {expandido && (
        <View style={styles.itemDetails}>
          <Text style={styles.sellerInfo}>Vendedor: {cotizacion.seller?.name ?? 'Por asignar'}</Text>
          {items.map((item, index) => (
            <View style={styles.itemRow} key={`${item.tipo}-${item.id}-${index}`}>
              <Text style={styles.itemName} numberOfLines={2}>
                {item.name ?? 'Artículo'} · {Number(item.quantity) || 0} {Number(item.quantity) === 1 ? 'unidad' : 'unidades'}
              </Text>
              <Text style={styles.itemPrice}>
                {Number(item.unitPrice) > 0 ? formatoCLP(item.unitPrice) : 'Por cotizar'}
              </Text>
            </View>
          ))}
        </View>
      )}

      <View style={styles.cardFooter}>
        <View style={styles.totalBlock}>
          <Text style={styles.totalLabel}>Total</Text>
          <Text style={styles.totalValue}>{total > 0 ? formatoCLP(total) : 'Por cotizar'}</Text>
          {vigente && dias !== null && dias >= 0 && (
            <Text style={[styles.expiration, dias <= 1 && styles.expirationUrgent]}>
              {dias === 0 ? 'Vence hoy' : `${dias} ${dias === 1 ? 'día restante' : 'días restantes'}`}
            </Text>
          )}
        </View>
        <TouchableOpacity
          activeOpacity={0.75}
          onPress={onToggle}
          accessibilityRole="button"
          accessibilityState={{ expanded: expandido }}
          accessibilityLabel={expandido ? 'Ocultar detalles de la cotización' : 'Ver detalles de la cotización'}
          style={styles.detailButton}
        >
          <Text style={styles.detailButtonText}>{expandido ? 'Ocultar' : 'Ver detalles'}</Text>
          <Ionicons name={expandido ? 'chevron-up' : 'chevron-down'} size={15} color={COLORS.primary} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

export default function MyQuotesScreen({ onBack, onNewQuote, onSearchCatalog }) {
  const { unreadNotificationsCount } = useStore();
  const [quotes, setQuotes] = useState([]);
  const [filter, setFilter] = useState('Todas');
  const [expandedId, setExpandedId] = useState(null);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const loadQuotes = useCallback(async (refresh = false) => {
    if (refresh) setRefreshing(true);
    else setLoading(true);
    try {
      setQuotes(await listarMisCotizaciones());
      setError('');
    } catch (e) {
      setError(e?.message || 'No pudimos cargar tus cotizaciones.');
    } finally {
      if (refresh) setRefreshing(false);
      else setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadQuotes();
  }, [loadQuotes]);

  const quotesWithStatus = useMemo(
    () => quotes.map((quote) => ({ ...quote, visibleStatus: estadoVisible(quote) })),
    [quotes]
  );
  const statusCounts = useMemo(
    () => quotesWithStatus.reduce((counts, quote) => {
      counts[quote.visibleStatus] = (counts[quote.visibleStatus] ?? 0) + 1;
      return counts;
    }, {}),
    [quotesWithStatus]
  );
  const visibleQuotes = useMemo(
    () => quotesWithStatus.filter((quote) => filter === 'Todas' || quote.visibleStatus === filter),
    [filter, quotesWithStatus]
  );
  const respondedCount = statusCounts.Respondida ?? 0;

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
            onRefresh={() => loadQuotes(true)}
            colors={[COLORS.primary]}
            tintColor={COLORS.primary}
          />
        }
      >
        <View style={styles.titleRow}>
          <TouchableOpacity
            activeOpacity={0.75}
            style={styles.backButton}
            onPress={onBack}
            accessibilityRole="button"
            accessibilityLabel="Volver"
          >
            <Ionicons name="arrow-back" size={20} color={COLORS.textPrimary} />
          </TouchableOpacity>
          <View style={styles.titleText}>
            <Text style={styles.pageTitle}>Mis cotizaciones</Text>
            <Text style={styles.subtitle}>Revisa las respuestas y el estado de tus solicitudes.</Text>
          </View>
        </View>

        <TouchableOpacity
          activeOpacity={0.8}
          style={styles.newQuoteButton}
          onPress={onNewQuote}
          accessibilityRole="button"
        >
          <Ionicons name="add" size={19} color={COLORS.white} />
          <Text style={styles.newQuoteButtonText}>Nueva cotización</Text>
        </TouchableOpacity>

        {!loading && !error && respondedCount > 0 && (
          <TouchableOpacity
            activeOpacity={0.8}
            style={styles.responseNotice}
            onPress={() => setFilter('Respondida')}
            accessibilityRole="button"
          >
            <Ionicons name="notifications-outline" size={19} color={COLORS.primary} />
            <View style={styles.noticeText}>
              <Text style={styles.noticeTitle}>
                {respondedCount === 1 ? 'Tienes 1 cotización respondida' : `Tienes ${respondedCount} cotizaciones respondidas`}
              </Text>
              <Text style={styles.noticeDescription}>Toca para revisar las respuestas.</Text>
            </View>
            <Ionicons name="chevron-forward" size={17} color={COLORS.primary} />
          </TouchableOpacity>
        )}

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filters}
          accessibilityLabel="Filtrar cotizaciones por estado"
        >
          {FILTROS.map((item) => {
            const selected = filter === item;
            const count = item === 'Todas' ? quotes.length : statusCounts[item] ?? 0;
            return (
              <TouchableOpacity
                key={item}
                activeOpacity={0.75}
                style={[styles.filterChip, selected && styles.filterChipSelected]}
                onPress={() => setFilter(item)}
                accessibilityRole="tab"
                accessibilityState={{ selected }}
              >
                <Text style={[styles.filterText, selected && styles.filterTextSelected]}>
                  {item} ({count})
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {loading ? (
          <View style={styles.stateBox}>
            <ActivityIndicator size="large" color={COLORS.primary} />
            <Text style={styles.stateText}>Cargando tus cotizaciones...</Text>
          </View>
        ) : error ? (
          <View style={styles.stateBox}>
            <Ionicons name="cloud-offline-outline" size={30} color={COLORS.primary} />
            <Text style={styles.stateTitle}>No pudimos cargar tus cotizaciones</Text>
            <Text style={styles.stateText}>{error}</Text>
            <TouchableOpacity style={styles.retryButton} onPress={() => loadQuotes()} accessibilityRole="button">
              <Text style={styles.retryText}>Reintentar</Text>
            </TouchableOpacity>
          </View>
        ) : quotes.length === 0 ? (
          <View style={styles.stateBox}>
            <Ionicons name="document-text-outline" size={34} color={COLORS.textTertiary} />
            <Text style={styles.stateTitle}>Aún no has pedido cotizaciones</Text>
            <Text style={styles.stateText}>Solicita el valor de productos o servicios y revisa aquí las respuestas.</Text>
            <TouchableOpacity style={styles.emptyAction} onPress={onNewQuote} accessibilityRole="button">
              <Text style={styles.emptyActionText}>Pedir mi primera cotización</Text>
            </TouchableOpacity>
          </View>
        ) : visibleQuotes.length === 0 ? (
          <View style={styles.stateBox}>
            <Text style={styles.stateText}>No tienes cotizaciones en este estado.</Text>
          </View>
        ) : (
          <View style={styles.quoteList}>
            {visibleQuotes.map((quote) => (
              <QuoteCard
                key={quote.id}
                cotizacion={quote}
                estado={quote.visibleStatus}
                expandido={expandedId === quote.id}
                onToggle={() => setExpandedId(expandedId === quote.id ? null : quote.id)}
              />
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  flex: { flex: 1 },
  content: { paddingHorizontal: 14, paddingTop: 16, paddingBottom: 28 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 11, marginBottom: 14 },
  backButton: {
    width: 38, height: 38, borderRadius: 10, backgroundColor: COLORS.white,
    borderWidth: 1, borderColor: COLORS.border, alignItems: 'center', justifyContent: 'center',
  },
  titleText: { flex: 1 },
  pageTitle: { fontSize: 21, fontWeight: '800', color: COLORS.textPrimary },
  subtitle: { fontSize: 12.5, color: COLORS.textSecondary, marginTop: 2 },
  newQuoteButton: {
    minHeight: 42, borderRadius: 9, backgroundColor: COLORS.primary, flexDirection: 'row',
    alignItems: 'center', justifyContent: 'center', gap: 5, marginBottom: 12,
  },
  newQuoteButtonText: { color: COLORS.white, fontSize: 14, fontWeight: '700' },
  responseNotice: {
    flexDirection: 'row', alignItems: 'center', gap: 9, padding: 11, marginBottom: 12,
    borderRadius: 10, backgroundColor: COLORS.accentSoft, borderWidth: 1, borderColor: '#F2C6C4',
  },
  noticeText: { flex: 1 },
  noticeTitle: { color: COLORS.primaryDark, fontSize: 13, fontWeight: '700' },
  noticeDescription: { color: COLORS.textSecondary, fontSize: 11.5, marginTop: 2 },
  filters: { gap: 7, paddingBottom: 13 },
  filterChip: {
    minHeight: 34, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 18,
    backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border,
  },
  filterChipSelected: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  filterText: { color: COLORS.textSecondary, fontSize: 12, fontWeight: '600' },
  filterTextSelected: { color: COLORS.white },
  quoteList: { gap: 10 },
  quoteCard: {
    padding: 13, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border,
    borderRadius: 12,
  },
  quoteCardHighlight: { borderWidth: 1.5, borderColor: COLORS.primary },
  cardHeader: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  cardHeading: { flex: 1 },
  quoteNumber: { color: COLORS.textPrimary, fontSize: 14, fontWeight: '800' },
  quoteMeta: { color: COLORS.textSecondary, fontSize: 11.5, marginTop: 4 },
  statusPill: { paddingHorizontal: 8, paddingVertical: 5, borderRadius: 12 },
  statusText: { fontSize: 10.5, fontWeight: '700' },
  itemSummary: { color: '#333333', fontSize: 13, lineHeight: 19, marginTop: 12 },
  statusMessage: { color: COLORS.textSecondary, fontSize: 11.5, lineHeight: 16, marginTop: 4 },
  statusMessageHighlight: { color: COLORS.primary, fontWeight: '700' },
  itemDetails: { borderTopWidth: 1, borderColor: COLORS.border, marginTop: 10, paddingTop: 9 },
  sellerInfo: { color: COLORS.textSecondary, fontSize: 11.5, marginBottom: 7 },
  itemRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8, paddingVertical: 4 },
  itemName: { flex: 1, color: COLORS.textPrimary, fontSize: 12 },
  itemPrice: { color: COLORS.textPrimary, fontSize: 12, fontWeight: '700' },
  cardFooter: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8,
    borderTopWidth: 1, borderColor: COLORS.border, marginTop: 11, paddingTop: 10,
  },
  totalBlock: { flex: 1 },
  totalLabel: { color: COLORS.textSecondary, fontSize: 10.5 },
  totalValue: { color: COLORS.textPrimary, fontSize: 14, fontWeight: '800', marginTop: 2 },
  expiration: { color: COLORS.textSecondary, fontSize: 10.5, marginTop: 3 },
  expirationUrgent: { color: COLORS.primary, fontWeight: '700' },
  detailButton: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingVertical: 8, paddingLeft: 8 },
  detailButtonText: { color: COLORS.primary, fontSize: 12, fontWeight: '700' },
  stateBox: {
    alignItems: 'center', gap: 9, padding: 23, borderRadius: 12,
    backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border,
  },
  stateTitle: { color: COLORS.textPrimary, fontSize: 15, fontWeight: '700', textAlign: 'center' },
  stateText: { color: COLORS.textSecondary, fontSize: 13, lineHeight: 18, textAlign: 'center' },
  retryButton: { backgroundColor: COLORS.primary, borderRadius: 8, paddingHorizontal: 18, paddingVertical: 9, marginTop: 3 },
  retryText: { color: COLORS.white, fontSize: 13, fontWeight: '700' },
  emptyAction: { backgroundColor: COLORS.primary, borderRadius: 8, paddingHorizontal: 16, paddingVertical: 10, marginTop: 3 },
  emptyActionText: { color: COLORS.white, fontSize: 12.5, fontWeight: '700' },
});
