import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator, Image, Modal, RefreshControl, ScrollView, StyleSheet,
  Text, TouchableOpacity, View, useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import HomeHeader from '../components/HomeHeader';
import { useStore } from '../context/StoreContext';
import { listarCatalogo } from '../services/catalogService';
import { formatoCLP } from '../services/format';
import { COLORS } from '../theme/colors';

const GAP = 10;

function CartLine({ item, onOpen, onChangeQuantity, onRequestRemove, busy }) {
  return (
    <View style={styles.itemCard}>
      <TouchableOpacity style={styles.itemImageBox} onPress={() => onOpen?.(item)} activeOpacity={0.85}>
        {item.imagenUrl ? (
          <Image source={{ uri: item.imagenUrl }} style={styles.itemImage} resizeMode="contain" />
        ) : (
          <Ionicons name={item.tipo === 'servicio' ? 'construct-outline' : 'bag-outline'} size={34} color={COLORS.textTertiary} />
        )}
      </TouchableOpacity>
      <View style={styles.itemInfo}>
        <TouchableOpacity onPress={() => onOpen?.(item)} activeOpacity={0.75}>
          <Text style={styles.itemName} numberOfLines={2}>{item.nombre || (item.tipo === 'servicio' ? 'Servicio' : 'Producto')}</Text>
        </TouchableOpacity>
        <Text style={styles.itemMeta}>Cantidad: {item.cantidad}</Text>
        <Text style={styles.itemMeta}>Entrega estimada: 2-3 días</Text>
        <View style={styles.quantityRow}>
          <TouchableOpacity style={styles.quantityButton} disabled={busy || item.cantidad <= 1} onPress={() => onChangeQuantity(item, item.cantidad - 1)} accessibilityLabel="Disminuir cantidad">
            <Ionicons name="remove" size={17} color={item.cantidad <= 1 ? COLORS.textTertiary : COLORS.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.quantityValue}>{item.cantidad}</Text>
          <TouchableOpacity style={styles.quantityButton} disabled={busy} onPress={() => onChangeQuantity(item, item.cantidad + 1)} accessibilityLabel="Aumentar cantidad">
            <Ionicons name="add" size={17} color={COLORS.textPrimary} />
          </TouchableOpacity>
          <TouchableOpacity style={styles.removeButton} disabled={busy} onPress={() => onRequestRemove(item)}>
            <Ionicons name="trash-outline" size={16} color={COLORS.primaryDark} />
            <Text style={styles.removeText}>Eliminar</Text>
          </TouchableOpacity>
        </View>
      </View>
      <Text style={styles.itemPrice}>{item.precio == null ? '—' : formatoCLP(Number(item.precio) * item.cantidad)}</Text>
    </View>
  );
}

function RecommendationCard({ item, width, onOpen, onAdd }) {
  return (
    <View style={[styles.recommendationCard, { width }]}>
      <TouchableOpacity onPress={() => onOpen?.(item)} activeOpacity={0.8}>
        <View style={styles.recommendationImageBox}>
          {item.imagenUrl ? <Image source={{ uri: item.imagenUrl }} style={styles.recommendationImage} resizeMode="contain" /> : <Ionicons name="image-outline" size={34} color={COLORS.textTertiary} />}
        </View>
        <Text style={styles.recommendationName} numberOfLines={2}>{item.nombre}</Text>
        <Text style={styles.recommendationPrice}>{formatoCLP(item.precio)}</Text>
      </TouchableOpacity>
      <TouchableOpacity style={styles.recommendationAdd} onPress={() => onAdd(item)}>
        <Ionicons name="add" size={17} color={COLORS.white} />
        <Text style={styles.recommendationAddText}>Agregar</Text>
      </TouchableOpacity>
    </View>
  );
}

export default function CartScreen({ onNavigateTab, onOpenItem, onOpenCatalog }) {
  const { width } = useWindowDimensions();
  const {
    user, cartItems, cartCount, authReady, addToCart,
    updateCartQuantity, removeFromCart, refreshUserData, showToast,
    notifications, unreadNotificationsCount, markAllNotificationsRead,
  } = useStore();
  const [catalogo, setCatalogo] = useState([]);
  const [loadingCatalog, setLoadingCatalog] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [busyKey, setBusyKey] = useState(null);
  const [itemEliminando, setItemEliminando] = useState(null);
  const [search, setSearch] = useState('');

  const loadRecommendations = useCallback(async () => {
    setLoadingCatalog(true);
    try { setCatalogo(await listarCatalogo()); }
    catch (_) { setCatalogo([]); }
    finally { setLoadingCatalog(false); }
  }, []);

  useEffect(() => { if (user) loadRecommendations(); }, [user, loadRecommendations]);

  const recommendations = useMemo(() => {
    const inCart = new Set(cartItems.map((item) => item.clave));
    const categoriesInCart = new Set(catalogo.filter((item) => inCart.has(item.clave)).flatMap((item) => item.categorias.map((c) => c.id)));
    return catalogo
      .filter((item) => item.precio != null && !inCart.has(item.clave))
      .map((item) => ({ ...item, affinity: item.categorias.some((c) => categoriesInCart.has(c.id)) ? 1 : 0 }))
      .sort((a, b) => b.affinity - a.affinity || b.descuentoPct - a.descuentoPct)
      .slice(0, 4);
  }, [catalogo, cartItems]);

  const subtotal = useMemo(() => cartItems.reduce((sum, item) => sum + (item.precio == null ? 0 : Number(item.precio) * item.cantidad), 0), [cartItems]);
  const missingPrice = cartItems.some((item) => item.precio == null);
  const cardWidth = Math.floor((width - 28 - GAP) / 2);

  const withBusy = async (key, action, successMessage) => {
    setBusyKey(key);
    try {
      await action();
      if (successMessage) showToast(successMessage);
      return true;
    } catch (error) {
      showToast(error?.message || 'No se pudo actualizar el carrito.', 'error');
      return false;
    } finally {
      setBusyKey(null);
    }
  };

  const confirmarEliminar = async () => {
    const item = itemEliminando;
    if (!item || busyKey) return;
    const eliminado = await withBusy(
      item.clave,
      () => removeFromCart(item),
      `${item.nombre} se quitó del carrito`
    );
    if (eliminado) setItemEliminando(null);
  };

  const handleAdd = async (item) => {
    const result = await addToCart(item);
    if (result?.requiresAuth) onNavigateTab?.('mas', { openAuth: true });
  };

  const refresh = async () => {
    setRefreshing(true);
    try { await refreshUserData(); await loadRecommendations(); }
    finally { setRefreshing(false); }
  };

  if (!authReady) return <View style={styles.center}><ActivityIndicator size="large" color={COLORS.primary} /></View>;

  return (
    <View style={styles.screen}>
      <HomeHeader searchValue={search} onSearchChange={setSearch} onSearchSubmit={() => onOpenCatalog?.({ q: search.trim() })} unreadCount={unreadNotificationsCount} />
      <ScrollView contentContainerStyle={styles.scrollContent} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={COLORS.primary} />}>
        {!user ? (
          <View style={styles.loginBox}>
            <Ionicons name="cart-outline" size={54} color={COLORS.textTertiary} />
            <Text style={styles.loginTitle}>Inicia sesión para ver tu carrito</Text>
            <Text style={styles.loginText}>Cada cuenta tiene su propio carrito. Inicia sesión para consultar tus productos y continuar.</Text>
            <TouchableOpacity style={styles.primaryButton} onPress={() => onNavigateTab?.('mas', { openAuth: true })}><Text style={styles.primaryButtonText}>Iniciar sesión</Text></TouchableOpacity>
          </View>
        ) : (
          <>
            <View style={styles.heading}>
              <View style={styles.headingText}>
                <Text style={styles.pageTitle}>Carrito de compra</Text>
                <Text style={styles.subtitle}>Revisa tus productos y completa tu compra.</Text>
              </View>
              <Text style={styles.count}>{cartItems.length} {cartItems.length === 1 ? 'artículo' : 'artículos'}</Text>
            </View>

            <View style={styles.sectionHeading}>
              <Text style={styles.sectionTitle}>Productos en tu carrito</Text>
              <Text style={styles.count}>{cartItems.length} artículos</Text>
            </View>

            {cartItems.length === 0 ? (
              <View style={styles.emptyBox}>
                <Ionicons name="cart-outline" size={48} color={COLORS.textTertiary} />
                <Text style={styles.emptyTitle}>Tu carrito está vacío</Text>
                <Text style={styles.emptyText}>Explora el catálogo y agrega productos o servicios para comenzar.</Text>
                <TouchableOpacity style={styles.primaryButton} onPress={() => onOpenCatalog?.({})}><Text style={styles.primaryButtonText}>Explorar productos</Text></TouchableOpacity>
              </View>
            ) : cartItems.map((item) => (
              <CartLine key={item.clave} item={item} busy={busyKey === item.clave} onOpen={onOpenItem} onChangeQuantity={(row, quantity) => withBusy(row.clave, () => updateCartQuantity(row, quantity))} onRequestRemove={setItemEliminando} />
            ))}

            {cartItems.length > 0 && (
              <View style={styles.summaryCard}>
                <Text style={styles.summaryTitle}>Resumen de compra</Text>
                <View style={styles.summaryRow}><Text style={styles.summaryLabel}>Subtotal</Text><Text style={styles.summaryValue}>{formatoCLP(subtotal)}</Text></View>
                <View style={styles.summaryRow}><Text style={styles.summaryLabel}>Envío</Text><Text style={styles.summaryValue}>{formatoCLP(0)}</Text></View>
                <View style={styles.summaryDivider} />
                <View style={styles.totalRow}><Text style={styles.totalLabel}>Total</Text><Text style={styles.totalValue}>{formatoCLP(subtotal)}</Text></View>
                <TouchableOpacity style={[styles.checkoutButton, (missingPrice || busyKey) && styles.disabledButton]} disabled={missingPrice || Boolean(busyKey)} onPress={() => showToast('La confirmación de compra estará disponible en el siguiente flujo.', 'info')}>
                  <Text style={styles.checkoutText}>Pagar ahora</Text>
                </TouchableOpacity>
                {missingPrice && <Text style={styles.warningText}>Hay un servicio sin precio definido. Quítalo o solicita una cotización para continuar.</Text>}
                <Text style={styles.summaryNote}>Puedes editar la cantidad o eliminar productos antes de confirmar tu compra.</Text>
              </View>
            )}

            <View style={styles.recommendationsHeader}>
              <Text style={styles.sectionTitle}>Recomendaciones para añadir al carrito</Text>
              <TouchableOpacity onPress={() => onOpenCatalog?.({})}><Text style={styles.seeAll}>Ver todo</Text></TouchableOpacity>
            </View>
            {loadingCatalog ? <ActivityIndicator color={COLORS.primary} style={{ marginVertical: 20 }} /> : recommendations.length > 0 ? (
              <View style={styles.recommendationsGrid}>
                {recommendations.map((item) => <RecommendationCard key={item.clave} item={item} width={cardWidth} onOpen={onOpenItem} onAdd={() => handleAdd(item)} />)}
              </View>
            ) : null}
          </>
        )}
      </ScrollView>

      <Modal
        visible={Boolean(itemEliminando)}
        transparent
        animationType="fade"
        onRequestClose={() => !busyKey && setItemEliminando(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.confirmCard}>
            <Text style={styles.modalTitle}>Eliminar del carrito</Text>
            <Text style={styles.confirmText}>
              ¿Seguro que quieres eliminar «{itemEliminando?.nombre ?? ''}» del carrito de compra?
            </Text>
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.cancelButton}
                onPress={() => setItemEliminando(null)}
                disabled={Boolean(busyKey)}
              >
                <Text style={styles.cancelText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.dangerButton, busyKey && styles.disabledButton]}
                onPress={confirmarEliminar}
                disabled={Boolean(busyKey)}
              >
                <Text style={styles.primaryButtonText}>{busyKey ? 'Eliminando...' : 'Eliminar'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  scrollContent: { paddingHorizontal: 14, paddingTop: 14, paddingBottom: 24 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.background },
  heading: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: 18, gap: 8 },
  headingText: { flex: 1 }, pageTitle: { fontSize: 22, lineHeight: 28, fontWeight: '800', color: '#29252D' },
  subtitle: { marginTop: 3, fontSize: 13, color: '#625D68' }, count: { fontSize: 12, fontWeight: '600', color: '#625D68' },
  sectionHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  sectionTitle: { fontSize: 16, fontWeight: '800', color: '#29252D', flexShrink: 1 },
  itemCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.white, borderWidth: 1, borderColor: '#E7E3E9', borderRadius: 15, padding: 10, marginBottom: 10, minHeight: 116, gap: 10 },
  itemImageBox: { width: 78, height: 78, borderRadius: 12, backgroundColor: '#F7F6F7', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  itemImage: { width: '100%', height: '100%' }, itemInfo: { flex: 1, minWidth: 0 },
  itemName: { fontSize: 14, lineHeight: 18, fontWeight: '700', color: '#29252D', marginBottom: 4 },
  itemMeta: { fontSize: 12, color: '#625D68', marginTop: 2 },
  itemPrice: { fontSize: 15, fontWeight: '800', color: '#29252D', alignSelf: 'center' },
  quantityRow: { flexDirection: 'row', alignItems: 'center', marginTop: 7, gap: 5 },
  quantityButton: { width: 25, height: 25, borderWidth: 1, borderColor: COLORS.border, borderRadius: 7, alignItems: 'center', justifyContent: 'center' },
  quantityValue: { minWidth: 18, textAlign: 'center', fontSize: 12, fontWeight: '700', color: COLORS.textPrimary },
  removeButton: { flexDirection: 'row', alignItems: 'center', marginLeft: 4, gap: 3 }, removeText: { color: COLORS.primaryDark, fontSize: 11, fontWeight: '600' },
  summaryCard: { backgroundColor: COLORS.white, borderWidth: 1, borderColor: '#E7E3E9', borderRadius: 17, padding: 14, marginTop: 18, marginBottom: 22 },
  summaryTitle: { fontSize: 17, fontWeight: '800', color: '#29252D', marginBottom: 12 },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  summaryLabel: { fontSize: 14, color: '#625D68' }, summaryValue: { fontSize: 14, color: '#29252D', fontWeight: '700' },
  summaryDivider: { height: 1, backgroundColor: COLORS.border, marginVertical: 3 },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginVertical: 10 },
  totalLabel: { fontSize: 17, fontWeight: '800', color: '#29252D' }, totalValue: { fontSize: 25, fontWeight: '900', color: '#29252D' },
  checkoutButton: { height: 52, borderRadius: 13, backgroundColor: '#D92332', alignItems: 'center', justifyContent: 'center', marginTop: 3 },
  checkoutText: { color: COLORS.white, fontSize: 16, fontWeight: '800' }, disabledButton: { opacity: 0.45 },
  summaryNote: { marginTop: 12, color: '#625D68', fontSize: 12, lineHeight: 18 }, warningText: { marginTop: 9, color: COLORS.primaryDark, fontSize: 12, lineHeight: 17 },
  recommendationsHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10, gap: 8 },
  seeAll: { color: COLORS.primaryDark, fontSize: 13, fontWeight: '700' }, recommendationsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  recommendationCard: { backgroundColor: COLORS.white, borderWidth: 1, borderColor: '#E7E3E9', borderRadius: 15, padding: 9, marginBottom: 10 },
  recommendationImageBox: { height: 132, borderRadius: 12, backgroundColor: '#F7F6F7', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', marginBottom: 8 },
  recommendationImage: { width: '100%', height: '100%' }, recommendationName: { color: '#29252D', fontSize: 13, fontWeight: '700', minHeight: 34 },
  recommendationPrice: { color: '#29252D', fontSize: 14, fontWeight: '800', marginVertical: 7 },
  recommendationAdd: { flexDirection: 'row', height: 34, borderRadius: 8, backgroundColor: COLORS.primary, alignItems: 'center', justifyContent: 'center', gap: 3 },
  recommendationAddText: { color: COLORS.white, fontSize: 12, fontWeight: '700' },
  emptyBox: { alignItems: 'center', justifyContent: 'center', padding: 28, backgroundColor: COLORS.white, borderRadius: 16, marginBottom: 20 },
  emptyTitle: { marginTop: 12, fontSize: 17, fontWeight: '800', color: COLORS.textPrimary }, emptyText: { textAlign: 'center', color: COLORS.textSecondary, fontSize: 13, lineHeight: 19, marginTop: 6, marginBottom: 16 },
  loginBox: { alignItems: 'center', justifyContent: 'center', padding: 28, minHeight: 360 }, loginTitle: { marginTop: 14, fontSize: 18, fontWeight: '800', textAlign: 'center', color: COLORS.textPrimary },
  loginText: { marginTop: 8, fontSize: 13, lineHeight: 19, color: COLORS.textSecondary, textAlign: 'center' },
  primaryButton: { marginTop: 16, backgroundColor: COLORS.primary, borderRadius: 10, paddingHorizontal: 22, paddingVertical: 12 }, primaryButtonText: { color: COLORS.white, fontSize: 14, fontWeight: '700' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.42)', justifyContent: 'center', padding: 18 },
  confirmCard: { backgroundColor: COLORS.white, borderRadius: 18, padding: 22 },
  modalTitle: { color: COLORS.textPrimary, fontSize: 19, fontWeight: '750' },
  confirmText: { color: COLORS.textSecondary, fontSize: 14, lineHeight: 20, marginTop: 10 },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 20 },
  cancelButton: { minHeight: 42, paddingHorizontal: 15, borderRadius: 9, backgroundColor: '#F3F3F4', alignItems: 'center', justifyContent: 'center' },
  cancelText: { color: COLORS.textPrimary, fontWeight: '600', fontSize: 13 },
  dangerButton: { minHeight: 42, paddingHorizontal: 17, borderRadius: 9, backgroundColor: COLORS.primary, alignItems: 'center', justifyContent: 'center' },
});
