import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import HomeHeader from '../components/HomeHeader';
import WishlistPickerModal from '../components/WishlistPickerModal';
import { useStore } from '../context/StoreContext';
import { listarCatalogo } from '../services/catalogService';
import { eliminarDeWishlist, listarListasDeseos, obtenerMiWishlist } from '../services/wishlistService';
import { COLORS } from '../theme/colors';

const moneda = (valor) => valor == null ? 'Sin precio' : `$${Number(valor).toLocaleString('es-CL')}`;
const mismoId = (a, b) => String(a) === String(b);

export default function WishlistScreen({ listaId, onBack, onNavigateTab, onOpenCatalog, onOpenItem }) {
  const { user, addToCart, showToast, unreadNotificationsCount, refreshUserData } = useStore();
  const [nombreLista, setNombreLista] = useState('');
  const [items, setItems] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [accionId, setAccionId] = useState(null);
  const [itemEliminando, setItemEliminando] = useState(null);
  const [itemMoviendo, setItemMoviendo] = useState(null);
  const [busqueda, setBusqueda] = useState('');

  const cargar = useCallback(async () => {
    if (!user) {
      setItems([]);
      setNombreLista('');
      setCargando(false);
      return;
    }
    setCargando(true);
    setError('');
    try {
      const [guardados, catalogo, listas] = await Promise.all([
        obtenerMiWishlist(),
        listarCatalogo(),
        listarListasDeseos(),
      ]);
      const lista = listas.find((l) => mismoId(l.id, listaId));
      setNombreLista(lista?.nombre ?? 'Lista de deseos');

      const unicos = new Map();
      [
        ...(guardados.productos ?? []).map((g) => ({ ...g, tipo: 'producto' })),
        ...(guardados.servicios ?? []).map((g) => ({ ...g, tipo: 'servicio' })),
      ]
        .filter((g) => mismoId(g.idLista, listaId))
        .forEach((g) => unicos.set(`${g.tipo}-${g.id}`, g));

      const adaptados = [...unicos.values()].map((guardado) => {
        const itemCatalogo = catalogo.find((c) => c.tipo === guardado.tipo && mismoId(c.id, guardado.id));
        return {
          id: guardado.id,
          tipo: guardado.tipo,
          nombre: itemCatalogo?.nombre || guardado.nombre || (guardado.tipo === 'servicio' ? 'Servicio' : 'Producto'),
          descripcion: itemCatalogo?.descripcion ?? '',
          precio: itemCatalogo?.precio ?? null,
          imagenUrl: itemCatalogo?.imagenUrl ?? null,
          disponible: itemCatalogo?.precio != null,
        };
      });
      setItems(adaptados);
    } catch (e) {
      if (!e.sesionCerrada) setError(e.message || 'No pudimos cargar esta lista.');
    } finally {
      setCargando(false);
    }
  }, [user, listaId]);

  useEffect(() => { cargar(); }, [cargar]);

  const cantidadTexto = useMemo(() => `${items.length} ${items.length === 1 ? 'producto guardado' : 'productos guardados'}`, [items.length]);

  const agregarCarrito = async (item) => {
    if (!item.disponible || accionId != null) return;
    setAccionId(`${item.tipo}-${item.id}`);
    await addToCart({ tipo: item.tipo, id: item.id, nombre: item.nombre }, 1);
    setAccionId(null);
  };

  const quitar = async () => {
    const item = itemEliminando;
    if (!item || accionId != null) return;
    const key = `${item.tipo}-${item.id}`;
    setAccionId(key);
    try {
      await eliminarDeWishlist(item.tipo, item.id, listaId);
      setItems((actuales) => actuales.filter((p) => !(p.tipo === item.tipo && mismoId(p.id, item.id))));
      showToast(`${item.nombre} se quitó de la lista`, 'delete');
      setItemEliminando(null);
    } catch (e) {
      showToast(e.message || 'No se pudo quitar de la lista.', 'error');
    } finally {
      setAccionId(null);
    }
  };

  const enviarBusqueda = () => {
    if (busqueda.trim()) onOpenCatalog?.({ q: busqueda.trim() });
  };

  return (
    <View style={styles.screen}>
      <HomeHeader
        searchValue={busqueda}
        onSearchChange={setBusqueda}
        onSearchSubmit={enviarBusqueda}
        onNotificationsPress={undefined}
        unreadCount={unreadNotificationsCount}
      />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.headingRow}>
          <TouchableOpacity style={styles.backButton} onPress={onBack} accessibilityRole="button" accessibilityLabel="Volver a mis listas">
            <Ionicons name="arrow-back" size={23} color={COLORS.textPrimary} />
          </TouchableOpacity>
          <View style={styles.headingText}>
            <Text style={styles.title}>{nombreLista || 'Lista de deseos'}</Text>
            <Text style={styles.subtitle}>{cantidadTexto}</Text>
          </View>
        </View>

        {!user ? (
          <View style={styles.stateBox}>
            <Ionicons name="heart-outline" size={42} color={COLORS.primary} />
            <Text style={styles.stateTitle}>Inicia sesión para ver tu lista</Text>
            <Text style={styles.stateText}>Tus productos y servicios guardados aparecen aquí cuando entras a tu cuenta.</Text>
            <TouchableOpacity style={styles.primaryButton} onPress={() => onNavigateTab?.('mas')}><Text style={styles.primaryButtonText}>Iniciar sesión</Text></TouchableOpacity>
          </View>
        ) : cargando ? (
          <View style={styles.stateBox}><ActivityIndicator color={COLORS.primary} /><Text style={styles.stateText}>Cargando tu lista...</Text></View>
        ) : error ? (
          <View style={styles.stateBox}>
            <Ionicons name="alert-circle-outline" size={36} color={COLORS.primary} />
            <Text style={styles.stateTitle}>No pudimos cargar tu lista</Text>
            <Text style={styles.stateText}>{error}</Text>
            <TouchableOpacity style={styles.primaryButton} onPress={cargar}><Text style={styles.primaryButtonText}>Reintentar</Text></TouchableOpacity>
          </View>
        ) : items.length === 0 ? (
          <View style={styles.stateBox}>
            <Ionicons name="heart-outline" size={42} color={COLORS.primary} />
            <Text style={styles.stateTitle}>Esta lista está vacía</Text>
            <Text style={styles.stateText}>Cuando guardes productos o servicios con el corazón, aparecerán aquí.</Text>
            <TouchableOpacity style={styles.primaryButton} onPress={() => onNavigateTab?.('inicio')}><Text style={styles.primaryButtonText}>Seguir comprando</Text></TouchableOpacity>
          </View>
        ) : (
          <View style={styles.itemsList}>
            {items.map((item) => {
              const key = `${item.tipo}-${item.id}`;
              const procesando = accionId === key;
              return (
                <View key={key} style={styles.itemCard}>
                  <TouchableOpacity
                    style={styles.imageBox}
                    activeOpacity={0.8}
                    onPress={() => onOpenItem?.({ tipo: item.tipo, id: item.id })}
                    accessibilityRole="button"
                    accessibilityLabel={`Ver ${item.nombre}`}
                  >
                    {item.imagenUrl ? <Image source={{ uri: item.imagenUrl }} style={styles.image} resizeMode="contain" /> : <Ionicons name={item.tipo === 'servicio' ? 'construct-outline' : 'image-outline'} size={36} color="#B0B0B0" />}
                  </TouchableOpacity>
                  <View style={styles.itemInfo}>
                    <TouchableOpacity onPress={() => onOpenItem?.({ tipo: item.tipo, id: item.id })}>
                      <Text style={styles.itemTitle} numberOfLines={2}>{item.nombre}</Text>
                    </TouchableOpacity>
                    <View style={[styles.statusPill, item.disponible ? styles.statusAvailable : styles.statusUnavailable]}>
                      <Text style={[styles.statusText, !item.disponible && styles.statusTextUnavailable]}>{item.disponible ? 'Disponible' : 'Sin precio disponible'}</Text>
                    </View>
                    <Text style={styles.price}>{moneda(item.precio)}</Text>
                    <View style={styles.actionsRow}>
                      <TouchableOpacity
                        style={[styles.addButton, !item.disponible && styles.addDisabled]}
                        onPress={() => agregarCarrito(item)}
                        disabled={!item.disponible || accionId != null}
                      >
                        <Ionicons name="cart-outline" size={17} color={COLORS.white} />
                        <Text style={styles.addButtonText}>{procesando ? 'Procesando...' : 'Añadir'}</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.moveButton}
                        onPress={() => setItemMoviendo(item)}
                        disabled={accionId != null}
                        accessibilityRole="button"
                        accessibilityLabel={`Mover ${item.nombre} a otra lista`}
                      >
                        <Ionicons name="swap-horizontal-outline" size={19} color={COLORS.textPrimary} />
                      </TouchableOpacity>
                      <TouchableOpacity style={styles.removeButton} onPress={() => setItemEliminando(item)} disabled={accionId != null} accessibilityRole="button" accessibilityLabel={`Quitar ${item.nombre} de la lista`}>
                        <Ionicons name="trash-outline" size={19} color={COLORS.primary} />
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>

      <WishlistPickerModal
        visible={Boolean(itemMoviendo)}
        item={itemMoviendo}
        mode="move"
        sourceListId={listaId}
        onClose={() => setItemMoviendo(null)}
        onChanged={refreshUserData}
        showToast={showToast}
        onMoved={(destino) => {
          const movido = itemMoviendo;
          const quedaban = items.filter(
            (p) => !(p.tipo === movido.tipo && mismoId(p.id, movido.id))
          );
          setItemMoviendo(null);
          setItems(quedaban);
          showToast(`${movido.nombre} se movió a «${destino.nombre}»`, 'success');
          if (quedaban.length === 0) {
            onBack?.();
          }
        }}
      />

      <Modal
        visible={Boolean(itemEliminando)}
        transparent
        animationType="fade"
        onRequestClose={() => accionId == null && setItemEliminando(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.confirmCard}>
            <Text style={styles.modalTitle}>Quitar de la lista</Text>
            <Text style={styles.confirmText}>
              ¿Seguro que quieres quitar «{itemEliminando?.nombre ?? ''}» de esta lista de deseos? Esta acción no se puede deshacer.
            </Text>
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.cancelButton}
                onPress={() => setItemEliminando(null)}
                disabled={accionId != null}
              >
                <Text style={styles.cancelText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.dangerButton, accionId != null && styles.disabledButton]}
                onPress={quitar}
                disabled={accionId != null}
              >
                <Text style={styles.primaryButtonText}>{accionId != null ? 'Quitando...' : 'Quitar'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F6F6F8' },
  content: { paddingHorizontal: 16, paddingTop: 17, paddingBottom: 28 },
  headingRow: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 18 },
  backButton: { width: 54, height: 54, borderRadius: 17, borderWidth: 1.4, borderColor: '#E7E3E9', backgroundColor: COLORS.white, alignItems: 'center', justifyContent: 'center' },
  headingText: { flex: 1 },
  title: { fontSize: 21, lineHeight: 26, fontWeight: '800', color: '#292630' },
  subtitle: { color: '#77727D', fontSize: 14, marginTop: 2 },
  itemsList: { gap: 17 },
  itemCard: { flexDirection: 'row', alignItems: 'center', gap: 13, backgroundColor: COLORS.white, borderWidth: 1.5, borderColor: '#E7E3E9', borderRadius: 20, padding: 13, minHeight: 172 },
  imageBox: { width: 112, height: 112, borderRadius: 17, backgroundColor: '#F8F5F0', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  image: { width: '100%', height: '100%' },
  itemInfo: { flex: 1, minWidth: 0, justifyContent: 'center' },
  itemTitle: { color: '#292630', fontSize: 16, lineHeight: 20, fontWeight: '700' },
  statusPill: { alignSelf: 'flex-start', borderRadius: 9, paddingHorizontal: 9, paddingVertical: 4, marginTop: 6 },
  statusAvailable: { backgroundColor: '#E8F7EE' },
  statusUnavailable: { backgroundColor: '#FFF0F0' },
  statusText: { color: '#168447', fontSize: 11.5, fontWeight: '600' },
  statusTextUnavailable: { color: COLORS.primary },
  price: { color: '#292630', fontSize: 21, fontWeight: '800', marginTop: 6, marginBottom: 8 },
  actionsRow: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  addButton: { flex: 1, minHeight: 43, borderRadius: 12, backgroundColor: COLORS.primary, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 },
  addDisabled: { opacity: 0.45 },
  addButtonText: { color: COLORS.white, fontSize: 13, fontWeight: '700' },
  moveButton: { width: 43, height: 43, borderRadius: 12, borderWidth: 1.2, borderColor: '#D1D5DB', backgroundColor: COLORS.white, alignItems: 'center', justifyContent: 'center' },
  removeButton: { width: 43, height: 43, borderRadius: 12, borderWidth: 1.2, borderColor: '#F3CDCD', alignItems: 'center', justifyContent: 'center' },
  stateBox: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 22, paddingVertical: 48, gap: 10 },
  stateTitle: { color: COLORS.textPrimary, fontSize: 17, fontWeight: '700', textAlign: 'center' },
  stateText: { color: COLORS.textSecondary, fontSize: 14, lineHeight: 20, textAlign: 'center' },
  primaryButton: { backgroundColor: COLORS.primary, borderRadius: 10, paddingHorizontal: 18, minHeight: 42, alignItems: 'center', justifyContent: 'center' },
  primaryButtonText: { color: COLORS.white, fontWeight: '700', fontSize: 14 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.42)', justifyContent: 'center', padding: 18 },
  confirmCard: { backgroundColor: COLORS.white, borderRadius: 18, padding: 22 },
  modalTitle: { color: COLORS.textPrimary, fontSize: 19, fontWeight: '700' },
  confirmText: { color: COLORS.textSecondary, fontSize: 14, lineHeight: 20, marginTop: 10 },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 20 },
  cancelButton: { minHeight: 42, paddingHorizontal: 15, borderRadius: 9, backgroundColor: '#F3F3F4', alignItems: 'center', justifyContent: 'center' },
  cancelText: { color: COLORS.textPrimary, fontWeight: '600', fontSize: 13 },
  dangerButton: { minHeight: 42, paddingHorizontal: 17, borderRadius: 9, backgroundColor: COLORS.primary, alignItems: 'center', justifyContent: 'center' },
  disabledButton: { opacity: 0.6 },
});
