import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import HomeHeader from '../components/HomeHeader';
import { useStore } from '../context/StoreContext';
import { actualizarListaDeseos, eliminarListaDeseos, listarListasDeseos } from '../services/wishlistService';
import { COLORS } from '../theme/colors';

const MAX_NOMBRE = 50;
const MAX_DESCRIPCION = 150;

export default function WishlistListsScreen({ onOpenList, onNavigateTab, onOpenCatalog }) {
  const { user, showToast, unreadNotificationsCount } = useStore();
  const [listas, setListas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [recarga, setRecarga] = useState(0);
  const [listaEditando, setListaEditando] = useState(null);
  const [listaEliminando, setListaEliminando] = useState(null);
  const [nombre, setNombre] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [publica, setPublica] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [busqueda, setBusqueda] = useState('');

  const cargar = useCallback(async () => {
    if (!user) {
      setListas([]);
      setError('');
      setCargando(false);
      return;
    }
    setCargando(true);
    setError('');
    try {
      const datos = await listarListasDeseos();
      setListas(datos);
    } catch (e) {
      if (!e.sesionCerrada) setError(e.message || 'No pudimos cargar tus listas.');
    } finally {
      setCargando(false);
    }
  }, [user, recarga]);

  useEffect(() => { cargar(); }, [cargar]);

  const abrirEditar = (lista) => {
    setListaEditando(lista);
    setNombre(lista.nombre ?? '');
    setDescripcion(lista.descripcion ?? '');
    setPublica(Boolean(lista.publica));
  };

  const guardarEdicion = async () => {
    const limpio = nombre.trim();
    if (!limpio) return showToast('Escribe un nombre para la lista.', 'error');
    if (listas.some((l) => String(l.id) !== String(listaEditando.id) && l.nombre?.trim().toLowerCase() === limpio.toLowerCase())) {
      return showToast('Ya tienes una lista con ese nombre.', 'error');
    }
    setGuardando(true);
    try {
      const actualizada = await actualizarListaDeseos(listaEditando.id, {
        nombre: limpio,
        descripcion: descripcion.trim(),
        publica,
      });
      setListas((actuales) => actuales.map((l) => String(l.id) === String(listaEditando.id)
        ? { ...l, ...(actualizada ?? {}), nombre: actualizada?.nombre ?? limpio, descripcion: actualizada?.descripcion ?? descripcion.trim(), publica: actualizada?.publica ?? publica }
        : l));
      setListaEditando(null);
      showToast('Lista actualizada correctamente');
    } catch (e) {
      showToast(e.message || 'No se pudo actualizar la lista.', 'error');
    } finally {
      setGuardando(false);
    }
  };

  const confirmarEliminar = async () => {
    if (!listaEliminando) return;
    try {
      await eliminarListaDeseos(listaEliminando.id);
      setListas((actuales) => actuales.filter((l) => String(l.id) !== String(listaEliminando.id)));
      showToast('Lista eliminada correctamente', 'success');
    } catch (e) {
      showToast(e.message || 'No se pudo eliminar la lista.', 'error');
    } finally {
      setListaEliminando(null);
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
        onNotificationsPress={() => onNavigateTab?.('mas')}
        unreadCount={unreadNotificationsCount}
      />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.title}>Mis listas de deseos</Text>
        <Text style={styles.subtitle}>Guarda y organiza lo que más te gusta</Text>

        {!user ? (
          <View style={styles.stateBox}>
            <Ionicons name="heart-outline" size={42} color={COLORS.primary} />
            <Text style={styles.stateTitle}>Inicia sesión para ver tus listas</Text>
            <Text style={styles.stateText}>Tus productos y servicios guardados aparecen aquí cuando entras a tu cuenta.</Text>
            <TouchableOpacity style={styles.primaryButton} onPress={() => onNavigateTab?.('mas')}>
              <Text style={styles.primaryButtonText}>Iniciar sesión</Text>
            </TouchableOpacity>
          </View>
        ) : cargando ? (
          <View style={styles.stateBox}><ActivityIndicator color={COLORS.primary} /><Text style={styles.stateText}>Cargando tus listas...</Text></View>
        ) : error ? (
          <View style={styles.stateBox}>
            <Ionicons name="alert-circle-outline" size={36} color={COLORS.primary} />
            <Text style={styles.stateTitle}>No pudimos cargar tus listas</Text>
            <Text style={styles.stateText}>{error}</Text>
            <TouchableOpacity style={styles.primaryButton} onPress={() => setRecarga((n) => n + 1)}><Text style={styles.primaryButtonText}>Reintentar</Text></TouchableOpacity>
          </View>
        ) : listas.length === 0 ? (
          <View style={styles.stateBox}>
            <Ionicons name="heart-outline" size={42} color={COLORS.primary} />
            <Text style={styles.stateTitle}>Todavía no tienes listas de deseos</Text>
            <Text style={styles.stateText}>Guarda productos o servicios con el corazón y aparecerán aquí.</Text>
            <TouchableOpacity style={styles.primaryButton} onPress={() => onNavigateTab?.('inicio')}><Text style={styles.primaryButtonText}>Seguir comprando</Text></TouchableOpacity>
          </View>
        ) : (
          <View style={styles.list}>
            {listas.map((lista) => (
              <View key={String(lista.id)} style={styles.card}>
                <TouchableOpacity style={styles.cardOpen} activeOpacity={0.75} onPress={() => onOpenList?.(lista.id)} accessibilityRole="button">
                  <View style={styles.heartIcon}><Ionicons name="heart-outline" size={29} color={COLORS.primary} /></View>
                  <View style={styles.cardInfo}>
                    <Text style={styles.cardTitle}>{lista.nombre}</Text>
                    <Text style={styles.cardCount}>{lista.cantidad ?? 0} {Number(lista.cantidad) === 1 ? 'producto guardado' : 'productos guardados'}</Text>
                  </View>
                </TouchableOpacity>
                <View style={styles.actions}>
                  <TouchableOpacity style={styles.editButton} onPress={() => abrirEditar(lista)}><Text style={styles.editText}>Editar</Text></TouchableOpacity>
                  <TouchableOpacity style={styles.deleteButton} onPress={() => setListaEliminando(lista)}><Text style={styles.deleteText}>Eliminar</Text></TouchableOpacity>
                </View>
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      <Modal visible={Boolean(listaEditando)} transparent animationType="slide" onRequestClose={() => !guardando && setListaEditando(null)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeading}>
              <Text style={styles.modalTitle}>Editar lista de deseos</Text>
              <TouchableOpacity onPress={() => setListaEditando(null)} disabled={guardando}><Ionicons name="close" size={23} color={COLORS.textSecondary} /></TouchableOpacity>
            </View>
            <Text style={styles.fieldLabel}>Nombre de la lista</Text>
            <TextInput value={nombre} onChangeText={setNombre} maxLength={MAX_NOMBRE} style={styles.input} placeholder="Nombre" />
            <Text style={styles.counter}>{nombre.length}/{MAX_NOMBRE}</Text>
            <Text style={styles.fieldLabel}>Descripción (opcional)</Text>
            <TextInput value={descripcion} onChangeText={setDescripcion} maxLength={MAX_DESCRIPCION} style={[styles.input, styles.multiline]} multiline textAlignVertical="top" placeholder="Descripción" />
            <Text style={styles.counter}>{descripcion.length}/{MAX_DESCRIPCION}</Text>
            <Text style={styles.fieldLabel}>¿Quién puede ver esta lista?</Text>
            <TouchableOpacity style={styles.radioRow} onPress={() => setPublica(false)}>
              <Ionicons name={publica ? 'radio-button-off' : 'radio-button-on'} size={21} color={COLORS.primary} />
              <View><Text style={styles.radioTitle}>Privada</Text><Text style={styles.radioHint}>Solo tú puedes verla.</Text></View>
            </TouchableOpacity>
            <TouchableOpacity style={styles.radioRow} onPress={() => setPublica(true)}>
              <Ionicons name={publica ? 'radio-button-on' : 'radio-button-off'} size={21} color={COLORS.primary} />
              <View><Text style={styles.radioTitle}>Pública</Text><Text style={styles.radioHint}>Cualquier persona con el enlace puede verla.</Text></View>
            </TouchableOpacity>
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelButton} onPress={() => setListaEditando(null)} disabled={guardando}><Text style={styles.cancelText}>Cancelar</Text></TouchableOpacity>
              <TouchableOpacity style={[styles.primaryButton, guardando && styles.disabled]} onPress={guardarEdicion} disabled={guardando}><Text style={styles.primaryButtonText}>{guardando ? 'Guardando...' : 'Guardar cambios'}</Text></TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={Boolean(listaEliminando)} transparent animationType="fade" onRequestClose={() => setListaEliminando(null)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.confirmCard}>
            <Text style={styles.modalTitle}>Eliminar lista</Text>
            <Text style={styles.confirmText}>¿Seguro que quieres eliminar «{listaEliminando?.nombre ?? ''}»? También se quitarán los elementos guardados en ella. Esta acción no se puede deshacer.</Text>
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelButton} onPress={() => setListaEliminando(null)}><Text style={styles.cancelText}>Cancelar</Text></TouchableOpacity>
              <TouchableOpacity style={styles.dangerButton} onPress={confirmarEliminar}><Text style={styles.primaryButtonText}>Eliminar</Text></TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.white },
  content: { paddingHorizontal: 16, paddingTop: 20, paddingBottom: 28 },
  title: { fontSize: 24, lineHeight: 30, fontWeight: '800', color: '#24212A' },
  subtitle: { fontSize: 15, color: '#77727D', marginTop: 5, marginBottom: 20 },
  list: { gap: 17 },
  card: { backgroundColor: COLORS.white, borderWidth: 1.5, borderColor: '#E7E3E9', borderRadius: 20, padding: 15, gap: 15 },
  cardOpen: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 62 },
  heartIcon: { width: 42, height: 64, borderRadius: 17, backgroundColor: '#FFF0F0', alignItems: 'center', justifyContent: 'center' },
  cardInfo: { flex: 1 },
  cardTitle: { color: '#292630', fontSize: 18, fontWeight: '750' },
  cardCount: { color: '#77727D', fontSize: 14, marginTop: 4 },
  actions: { flexDirection: 'row', gap: 11 },
  editButton: { flex: 1, height: 44, borderRadius: 14, backgroundColor: '#F5F3F5', alignItems: 'center', justifyContent: 'center' },
  editText: { color: '#4A4650', fontSize: 15, fontWeight: '600' },
  deleteButton: { flex: 1, height: 44, borderRadius: 14, borderWidth: 1.3, borderColor: '#F3CDCD', alignItems: 'center', justifyContent: 'center' },
  deleteText: { color: COLORS.primary, fontSize: 15, fontWeight: '600' },
  stateBox: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 22, paddingVertical: 48, gap: 10 },
  stateTitle: { color: COLORS.textPrimary, fontSize: 17, fontWeight: '700', textAlign: 'center' },
  stateText: { color: COLORS.textSecondary, fontSize: 14, lineHeight: 20, textAlign: 'center' },
  primaryButton: { backgroundColor: COLORS.primary, borderRadius: 10, paddingHorizontal: 18, minHeight: 42, alignItems: 'center', justifyContent: 'center' },
  primaryButtonText: { color: COLORS.white, fontWeight: '700', fontSize: 14 },
  disabled: { opacity: 0.6 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.42)', justifyContent: 'center', padding: 18 },
  modalCard: { backgroundColor: COLORS.white, borderRadius: 18, padding: 20, maxHeight: '92%' },
  confirmCard: { backgroundColor: COLORS.white, borderRadius: 18, padding: 22 },
  modalHeading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 },
  modalTitle: { color: COLORS.textPrimary, fontSize: 19, fontWeight: '750' },
  fieldLabel: { color: COLORS.textPrimary, fontSize: 13, fontWeight: '700', marginBottom: 7, marginTop: 8 },
  input: { minHeight: 43, borderWidth: 1, borderColor: COLORS.border, borderRadius: 9, paddingHorizontal: 11, color: COLORS.textPrimary, fontSize: 14 },
  multiline: { minHeight: 74, paddingTop: 10 },
  counter: { textAlign: 'right', color: COLORS.textTertiary, fontSize: 11, marginTop: 3 },
  radioRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 7 },
  radioTitle: { color: COLORS.textPrimary, fontSize: 14, fontWeight: '600' },
  radioHint: { color: COLORS.textSecondary, fontSize: 12, marginTop: 2 },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 20 },
  cancelButton: { minHeight: 42, paddingHorizontal: 15, borderRadius: 9, backgroundColor: '#F3F3F4', alignItems: 'center', justifyContent: 'center' },
  cancelText: { color: COLORS.textPrimary, fontWeight: '600', fontSize: 13 },
  dangerButton: { minHeight: 42, paddingHorizontal: 17, borderRadius: 9, backgroundColor: COLORS.primary, alignItems: 'center', justifyContent: 'center' },
});
