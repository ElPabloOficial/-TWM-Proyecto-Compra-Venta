import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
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
import { listarHistorialCompras } from '../services/purchaseHistoryService';
import { COLORS } from '../theme/colors';

const LOGO = require('../../assets/logo.png');
const dinero = (n) => `$${Math.round(Number(n) || 0).toLocaleString('es-CL')}`;
const fecha = (valor) => {
  if (!valor) return 'Fecha no disponible';
  const d = new Date(valor);
  return Number.isNaN(d.getTime()) ? String(valor) : d.toLocaleDateString('es-CL');
};

export default function PurchaseHistoryScreen({ onBack, onTrackOrder }) {
  const insets = useSafeAreaInsets();
  const { openNotifications, unreadNotificationsCount, showToast } = useStore();
  const [pedidos, setPedidos] = useState([]);
  const [expandido, setExpandido] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [refrescando, setRefrescando] = useState(false);
  const [error, setError] = useState('');

  const cargar = useCallback(async (refresh = false) => {
    if (refresh) setRefrescando(true); else setCargando(true);
    try {
      const lista = await listarHistorialCompras();
      setPedidos(lista);
      setError('');
    } catch (e) {
      setError(e?.message || 'No pudimos cargar tu historial de compras.');
    } finally {
      if (refresh) setRefrescando(false); else setCargando(false);
    }
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  // Se conservan las acciones del diseño original. Las que aún no tienen
  // pantalla/endpoint conectado mantienen el aviso de función pendiente.
  const accionPendiente = (accion) =>
    showToast(`${accion}: esta función estará disponible próximamente.`, 'info');

  const renderItem = (item, pedido, index) => (
    <View key={`${item.tipo}-${item.id ?? index}-${index}`} style={styles.itemCard}>
      {item.imagen ? <Image source={{ uri: item.imagen }} style={styles.itemImage} resizeMode="cover" /> : null}
      <View style={styles.itemInfo}>
        <Text style={styles.itemName} numberOfLines={2}>{item.nombre}</Text>
        <Text style={styles.itemMeta}>Cantidad: {item.cantidad} | Total: {item.precio == null ? 'No disponible' : dinero(item.precio)}</Text>
      </View>
      <View style={styles.itemActions}>
        <TouchableOpacity style={styles.outlineButton} onPress={() => accionPendiente('Escribir reseña')}>
          <Ionicons name="pencil" size={15} color="#374151" />
          <Text style={styles.outlineButtonText}>Escribir reseña</Text>
        </TouchableOpacity>
        {item.tipo !== 'servicio' && (
          <TouchableOpacity style={[styles.outlineButton, styles.returnButton]} onPress={() => accionPendiente('Devolución de producto')}>
            <Ionicons name="return-down-back" size={15} color={COLORS.primary} />
            <Text style={styles.returnButtonText}>Devolver producto</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );

  const renderPedido = (pedido) => {
    const abierto = expandido === pedido.id;
    return (
      <View key={pedido.id} style={styles.orderCard}>
        <View style={styles.orderTop}>
          <View style={styles.orderHeading}>
            <Text style={styles.orderTitle}>Pedido #{pedido.id}</Text>
            <Text style={styles.orderDate}>{fecha(pedido.fecha)} | {pedido.estado}</Text>
          </View>
          <View style={styles.totalBlock}>
            <Text style={styles.totalLabel}>Total de la compra</Text>
            <Text style={styles.totalValue}>{pedido.total == null ? 'No disponible' : dinero(pedido.total)}</Text>
          </View>
          <TouchableOpacity style={styles.pdfButton} onPress={() => accionPendiente('Descargar boleta PDF')}>
            <Text style={styles.pdfButtonText}>Descargar boleta PDF</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.expandButton} onPress={() => setExpandido(abierto ? null : pedido.id)} accessibilityLabel={abierto ? 'Contraer pedido' : 'Expandir pedido'}>
            <Ionicons name={abierto ? 'chevron-up' : 'chevron-down'} size={19} color={COLORS.textSecondary} />
          </TouchableOpacity>
        </View>
        {abierto && (
          <View style={styles.orderDetails}>
            {pedido.productos.length > 0 && <>
              <Text style={styles.groupTitle}>Productos de la compra ({pedido.productos.length})</Text>
              {pedido.productos.map((item, i) => renderItem(item, pedido, i))}
            </>}
            {pedido.servicios.length > 0 && <>
              <Text style={styles.groupTitle}>Servicios de la compra ({pedido.servicios.length})</Text>
              {pedido.servicios.map((item, i) => renderItem(item, pedido, i))}
            </>}
            {pedido.productos.length + pedido.servicios.length === 0 && <Text style={styles.emptyItems}>No hay artículos disponibles para este pedido.</Text>}
            <View style={styles.footerActions}>
              <TouchableOpacity
                style={styles.outlineButton}
                onPress={() => pedido.id != null && onTrackOrder?.(pedido.id)}
                disabled={pedido.id == null}
                accessibilityRole="button"
                accessibilityLabel={`Seguir envío de la compra ${pedido.id}`}
              >
                <Ionicons name="cube-outline" size={15} color={pedido.id == null ? COLORS.textTertiary : '#111827'} />
                <Text style={[styles.outlineButtonText, pedido.id == null && { color: COLORS.textTertiary }]}>Seguir envío</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.outlineButton} onPress={() => accionPendiente('Ver boleta')}>
                <Ionicons name="eye-outline" size={18} color="#111827" />
                <Text style={styles.outlineButtonText}>Ver boleta</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </View>
    );
  };

  return (
    <View style={styles.screen}>
      <View style={[styles.brandHeader, { paddingTop: Math.max(insets.top, 10) + 8 }]}>
        <View style={styles.brandLeft}>
          <Image source={LOGO} style={styles.logo} resizeMode="contain" />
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
          <TouchableOpacity style={styles.backButton} onPress={onBack} accessibilityLabel="Volver a más">
            <Ionicons name="arrow-back" size={23} color={COLORS.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.pageTitle}>Historial de compras</Text>
        </View>
        <Text style={styles.subtitle}>Revisa tus compras anteriores y gestiona tus pedidos.</Text>
        <Text style={styles.sectionTitle}>Compras anteriores</Text>

        {cargando ? (
          <View style={styles.stateBox}><ActivityIndicator size="large" color={COLORS.primary} /><Text style={styles.stateText}>Cargando tus compras...</Text></View>
        ) : error ? (
          <View style={styles.stateBox}>
            <Ionicons name="alert-circle-outline" size={30} color={COLORS.primary} />
            <Text style={styles.stateText}>{error}</Text>
            <TouchableOpacity style={styles.retryButton} onPress={() => cargar()}><Text style={styles.retryText}>Reintentar</Text></TouchableOpacity>
          </View>
        ) : pedidos.length === 0 ? (
          <View style={styles.stateBox}>
            <Ionicons name="receipt-outline" size={34} color={COLORS.textTertiary} />
            <Text style={styles.stateText}>Todavía no tienes compras registradas.</Text>
          </View>
        ) : pedidos.map(renderPedido)}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  brandHeader: { backgroundColor: COLORS.primary, paddingHorizontal: 16, paddingBottom: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brandLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  logo: { width: 34, height: 34 },
  brandName: { color: COLORS.white, fontSize: 23, fontWeight: '800' },
  bell: { padding: 5, position: 'relative' },
  badge: { position: 'absolute', top: 2, right: 2, width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS.white },
  scroll: { flex: 1 },
  content: { paddingHorizontal: 16, paddingTop: 18, paddingBottom: 30 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  backButton: { width: 48, height: 48, borderRadius: 14, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border, alignItems: 'center', justifyContent: 'center' },
  pageTitle: { fontSize: 22, fontWeight: '800', color: '#24212A', flexShrink: 1 },
  subtitle: { fontSize: 14, color: '#625D68', marginTop: 8, marginBottom: 14 },
  sectionTitle: { fontSize: 20, fontWeight: '800', color: '#29252E', marginBottom: 14 },
  orderCard: { backgroundColor: COLORS.white, borderColor: '#E7E1E6', borderWidth: 1.3, borderRadius: 17, padding: 12, marginBottom: 14 },
  orderTop: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  orderHeading: { minWidth: '35%', flexGrow: 1 },
  orderTitle: { fontSize: 16, fontWeight: '800', color: '#29252E' },
  orderDate: { fontSize: 12.5, color: '#625D68', marginTop: 9 },
  totalBlock: { alignItems: 'flex-end', minWidth: 110 },
  totalLabel: { fontSize: 11.5, color: '#625D68' },
  totalValue: { fontSize: 13, fontWeight: '800', color: '#39333D' },
  pdfButton: { backgroundColor: COLORS.primary, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 10 },
  pdfButtonText: { color: COLORS.white, fontWeight: '700', fontSize: 11.5 },
  expandButton: { width: 40, height: 40, borderRadius: 12, borderWidth: 1.3, borderColor: COLORS.border, alignItems: 'center', justifyContent: 'center' },
  orderDetails: { marginTop: 12 },
  groupTitle: { color: '#29252E', fontWeight: '800', fontSize: 15, marginBottom: 7, marginTop: 3 },
  itemCard: { borderColor: '#E7E1E6', borderWidth: 1.3, borderRadius: 14, padding: 10, marginBottom: 7 },
  itemImage: { width: 64, height: 64, borderRadius: 10, backgroundColor: '#F3F1F3' },
  itemInfo: { marginBottom: 8 },
  itemName: { color: '#29252E', fontSize: 15, fontWeight: '700' },
  itemMeta: { color: '#625D68', fontSize: 12, marginTop: 7 },
  itemActions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 7 },
  outlineButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: 11, borderWidth: 1.3, borderColor: '#E7E1E6', paddingHorizontal: 10, paddingVertical: 9 },
  outlineButtonText: { color: '#374151', fontSize: 12, fontWeight: '600' },
  returnButton: { borderColor: '#E7E1E6' },
  returnButtonText: { color: COLORS.primary, fontSize: 12, fontWeight: '600' },
  footerActions: { flexDirection: 'row', justifyContent: 'flex-end', flexWrap: 'wrap', gap: 7, marginTop: 4 },
  emptyItems: { color: COLORS.textSecondary, fontSize: 13, paddingVertical: 12 },
  stateBox: { backgroundColor: COLORS.white, borderRadius: 15, padding: 24, alignItems: 'center', gap: 10, borderWidth: 1, borderColor: COLORS.border },
  stateText: { color: COLORS.textSecondary, fontSize: 13, textAlign: 'center' },
  retryButton: { backgroundColor: COLORS.primary, borderRadius: 9, paddingHorizontal: 18, paddingVertical: 10, marginTop: 4 },
  retryText: { color: COLORS.white, fontWeight: '700' },
});
