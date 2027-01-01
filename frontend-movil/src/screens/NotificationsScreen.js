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
import { COLORS } from '../theme/colors';

const TABS = [
  { key: 'todas', label: 'Todas', filtro: () => true },
  {
    key: 'mensajes',
    label: 'Mensajes y preguntas',
    filtro: (n) => n.tipo === 'mensaje',
  },
  { key: 'ofertas', label: 'Ofertas', filtro: (n) => n.tipo === 'oferta' },
];

const dosDigitos = (n) => String(n).padStart(2, '0');
const formatoFecha = (f) =>
  `${dosDigitos(f.getDate())}-${dosDigitos(f.getMonth() + 1)}-${f.getFullYear()}`;
const mismoDia = (a, b) => a.toDateString() === b.toDateString();

// Misma regla de fecha que NotificationsScreen.jsx en la web
const textoFecha = (notif, ahora) => {
  const fecha = new Date(notif.fecha);
  if (Number.isNaN(fecha.getTime())) return '';

  const ayer = new Date(ahora);
  ayer.setDate(ayer.getDate() - 1);

  if (notif.soloFecha) {
    if (mismoDia(fecha, ahora)) return 'Hoy';
    if (mismoDia(fecha, ayer)) return 'Ayer';
    return formatoFecha(fecha);
  }

  const minutos = Math.floor((ahora - fecha) / 60000);
  if (minutos < 1) return 'Hace un momento';
  if (minutos < 60) return `Hace ${minutos} min`;
  if (mismoDia(fecha, ahora)) {
    const horas = Math.floor(minutos / 60);
    return `Hace ${horas} ${horas === 1 ? 'hora' : 'horas'}`;
  }
  if (mismoDia(fecha, ayer)) {
    return `Ayer ${fecha.getHours()}:${dosDigitos(fecha.getMinutes())}`;
  }
  return formatoFecha(fecha);
};

export default function NotificationsScreen({
  onBack,
  onSearchCatalog,
  onOpenItem,
  onOpenMessages,
  onOpenMoreSub,
}) {
  const {
    notifications,
    readNotifIds,
    unreadNotificationsCount,
    markNotificationRead,
    markAllNotificationsRead,
    refreshNotifications,
    showToast,
  } = useStore();

  const [busqueda, setBusqueda] = useState('');
  const [tabActiva, setTabActiva] = useState('todas');
  const [cargando, setCargando] = useState(true);
  const [refrescando, setRefrescando] = useState(false);
  const [error, setError] = useState('');

  // BACKEND: GET /api/notificaciones (refresca notificaciones reales y estado leído local)
  const cargar = useCallback(
    async (esRefresh = false) => {
      if (esRefresh) setRefrescando(true);
      else setCargando(true);

      try {
        await refreshNotifications();
        setError('');
      } catch (e) {
        setError(e?.message || 'No pudimos cargar tus notificaciones.');
      } finally {
        if (esRefresh) setRefrescando(false);
        else setCargando(false);
      }
    },
    [refreshNotifications]
  );

  useEffect(() => {
    cargar(false);
  }, [cargar]);

  const ahora = new Date();
  const inicioDeHoy = new Date(
    ahora.getFullYear(),
    ahora.getMonth(),
    ahora.getDate()
  );

  const visibles = useMemo(() => {
    const tab = TABS.find((t) => t.key === tabActiva) ?? TABS[0];
    return notifications.filter(tab.filtro);
  }, [notifications, tabActiva]);

  const hoy = visibles.filter((n) => new Date(n.fecha) >= inicioDeHoy);
  const anteriores = visibles.filter((n) => new Date(n.fecha) < inicioDeHoy);

  const handleAbrirNotificacion = async (notif) => {
    await markNotificationRead(notif.id);
    const ruta = String(notif.ruta ?? '');

    const prodMatch = ruta.match(/^\/producto\/(\d+)/);
    if (prodMatch) {
      onOpenItem?.({ tipo: 'producto', id: Number(prodMatch[1]) });
      return;
    }

    const servMatch = ruta.match(/^\/servicio\/(\d+)/);
    if (servMatch) {
      onOpenItem?.({ tipo: 'servicio', id: Number(servMatch[1]) });
      return;
    }

    if (ruta.startsWith('/mensajes')) {
      onOpenMessages?.();
      return;
    }

    const seguimientoMatch = ruta.match(/^\/seguimiento\/(\d+)/);
    if (seguimientoMatch) {
      onOpenMoreSub?.('seguimiento-envio', { idVenta: Number(seguimientoMatch[1]) });
      return;
    }

    if (ruta.startsWith('/seguimiento-devoluciones')) {
      onOpenMoreSub?.('seguimiento-devoluciones');
      return;
    }

    if (ruta.startsWith('/mis-cotizaciones')) {
      onOpenMoreSub?.('mis-cotizaciones');
      return;
    }

    if (ruta.startsWith('/cotizaciones')) {
      onOpenMoreSub?.('cotizaciones-recibidas');
      return;
    }

    if (ruta.startsWith('/pedidos')) {
      onOpenMoreSub?.('seguimiento-despachos');
      return;
    }

    showToast('No hay una pantalla asociada para esta notificación.', 'info');
  };

  const renderTarjeta = (notif) => {
    const nueva = !readNotifIds.has(notif.id);
    // Mensajes y preguntas sin leer van en rojo suave (igual que en web)
    const destacada = notif.tipo === 'mensaje' && nueva;

    return (
      <TouchableOpacity
        key={notif.id}
        activeOpacity={0.78}
        style={[
          styles.card,
          destacada && styles.cardHighlight,
        ]}
        onPress={() => handleAbrirNotificacion(notif)}
        accessibilityRole="button"
      >
        <View style={styles.cardTop}>
          <View style={styles.cardTitleRow}>
            {nueva && <View style={styles.unreadDot} />}
            <Text
              style={[styles.cardTitle, nueva && styles.cardTitleUnread]}
              numberOfLines={2}
            >
              {notif.titulo}
            </Text>
          </View>
          <Text style={styles.cardDate}>{textoFecha(notif, ahora)}</Text>
        </View>

        <Text style={styles.cardDesc} numberOfLines={3}>
          {notif.descripcion}
        </Text>

        <View style={styles.cardFooter}>
          <Text style={styles.detailLink}>Ver detalle</Text>
          <Ionicons name="chevron-forward" size={14} color={COLORS.primary} />
        </View>
      </TouchableOpacity>
    );
  };

  const renderSeccion = (titulo, lista) => (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{titulo}</Text>
      {lista.length === 0 ? (
        <Text style={styles.emptySection}>No hay notificaciones.</Text>
      ) : (
        <View style={styles.listGap}>{lista.map(renderTarjeta)}</View>
      )}
    </View>
  );

  return (
    <View style={styles.screen}>
      <HomeHeader
        searchValue={busqueda}
        onSearchChange={setBusqueda}
        onSearchSubmit={() => {
          const q = busqueda.trim();
          onSearchCatalog?.(q ? { q } : {});
        }}
        onNotificationsPress={() => cargar(true)}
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
        {/* Cabecera: ← Notificaciones */}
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

          <View style={styles.flex}>
            <Text style={styles.pageTitle}>Notificaciones</Text>
            <Text style={styles.pageSubtitle}>
              {unreadNotificationsCount > 0
                ? `Tienes ${unreadNotificationsCount} sin leer`
                : 'Novedades, respuestas, chats y compras'}
            </Text>
          </View>
        </View>

        {!cargando && !error && unreadNotificationsCount > 0 && (
          <TouchableOpacity
            activeOpacity={0.8}
            style={styles.markAllBtn}
            onPress={() => {
              markAllNotificationsRead();
              showToast('Todas las notificaciones marcadas como leídas', 'success');
            }}
            accessibilityRole="button"
          >
            <Ionicons
              name="checkmark-done-outline"
              size={17}
              color={COLORS.primaryDark}
            />
            <Text style={styles.markAllText}>Marcar todas como leídas</Text>
          </TouchableOpacity>
        )}

        {/* Tabs de filtro */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabsRow}
        >
          {TABS.map((t) => {
            const activa = tabActiva === t.key;
            return (
              <TouchableOpacity
                key={t.key}
                activeOpacity={0.75}
                style={[styles.tabPill, activa && styles.tabPillActive]}
                onPress={() => setTabActiva(t.key)}
                accessibilityRole="button"
              >
                <Text
                  style={[
                    styles.tabPillText,
                    activa && styles.tabPillTextActive,
                  ]}
                >
                  {t.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {cargando ? (
          <View style={styles.stateBox}>
            <ActivityIndicator color={COLORS.primary} />
            <Text style={styles.stateText}>Cargando tus notificaciones...</Text>
          </View>
        ) : error ? (
          <View style={styles.stateBox}>
            <Ionicons
              name="cloud-offline-outline"
              size={28}
              color={COLORS.accent}
            />
            <Text style={styles.stateTitle}>
              No pudimos cargar tus notificaciones
            </Text>
            <Text style={styles.stateText}>{error}</Text>
            <TouchableOpacity
              style={styles.retryBtn}
              onPress={() => cargar(false)}
            >
              <Text style={styles.retryBtnText}>Reintentar</Text>
            </TouchableOpacity>
          </View>
        ) : notifications.length === 0 ? (
          <View style={styles.stateBox}>
            <Ionicons
              name="notifications-off-outline"
              size={30}
              color={COLORS.textTertiary}
            />
            <Text style={styles.stateTitle}>Aún no tienes notificaciones</Text>
            <Text style={styles.stateText}>
              Tus novedades de compras, preguntas, mensajes y ofertas aparecerán
              aquí.
            </Text>
          </View>
        ) : (
          <>
            {renderSeccion('Hoy', hoy)}
            {renderSeccion('Anteriores', anteriores)}
          </>
        )}
      </ScrollView>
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
    marginBottom: 12,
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
  markAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 38,
    borderRadius: 8,
    backgroundColor: COLORS.accentSoft,
    borderWidth: 1,
    borderColor: '#F2C6C4',
    marginBottom: 12,
  },
  markAllText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  tabsRow: {
    gap: 8,
    paddingBottom: 14,
  },
  tabPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
  },
  tabPillActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  tabPillText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  tabPillTextActive: {
    color: COLORS.white,
  },
  section: {
    marginBottom: 18,
  },
  sectionTitle: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.textSecondary,
    marginBottom: 8,
    paddingHorizontal: 2,
    letterSpacing: 0.3,
  },
  emptySection: {
    fontSize: 13,
    color: COLORS.textSecondary,
    paddingHorizontal: 2,
  },
  listGap: {
    gap: 9,
  },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 13,
  },
  cardHighlight: {
    backgroundColor: COLORS.accentSoft,
    borderColor: '#F2C6C4',
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  cardTitleRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.primary,
  },
  cardTitle: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  cardTitleUnread: {
    fontWeight: '700',
  },
  cardDate: {
    fontSize: 11.5,
    color: COLORS.textSecondary,
  },
  cardDesc: {
    fontSize: 13,
    color: COLORS.textSecondary,
    lineHeight: 18,
    marginTop: 5,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 3,
    marginTop: 8,
  },
  detailLink: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.primary,
  },
  stateBox: {
    backgroundColor: COLORS.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 24,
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
    lineHeight: 18,
  },
  retryBtn: {
    marginTop: 6,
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
});
