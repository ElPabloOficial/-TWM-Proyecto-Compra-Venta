import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  agregarAWishlist,
  crearListaDeseos,
  eliminarDeWishlist,
  listarListasDeseos,
  obtenerMiWishlist,
} from '../services/wishlistService';
import { COLORS } from '../theme/colors';

const MAX_NOMBRE = 50;
const mismoId = (a, b) => String(a) === String(b);

export default function WishlistPickerModal({
  visible,
  item,
  mode = 'save', // 'save' | 'move'
  sourceListId = null,
  onClose,
  onChanged,
  onMoved,
  showToast,
}) {
  const insets = useSafeAreaInsets();
  const [listas, setListas] = useState([]);
  const [idsConItem, setIdsConItem] = useState(new Set());
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');
  const [procesandoId, setProcesandoId] = useState(null);

  const [creandoNueva, setCreandoNueva] = useState(false);
  const [nombreNueva, setNombreNueva] = useState('');
  const [errorNueva, setErrorNueva] = useState('');

  const cargar = useCallback(async () => {
    if (!item) return;
    setCargando(true);
    setError('');
    try {
      const [listasResp, wishlistResp] = await Promise.all([
        listarListasDeseos(),
        obtenerMiWishlist(),
      ]);
      setListas(listasResp);
      const fuente =
        item.tipo === 'servicio'
          ? wishlistResp.servicios ?? []
          : wishlistResp.productos ?? [];
      const enListas = new Set(
        fuente
          .filter((x) => mismoId(x.id, item.id))
          .map((x) => String(x.idLista))
      );
      setIdsConItem(enListas);
    } catch (e) {
      if (!e.sesionCerrada) {
        setError(e?.message || 'No pudimos cargar tus listas.');
      }
    } finally {
      setCargando(false);
    }
  }, [item]);

  useEffect(() => {
    if (!visible || !item) return;
    setCreandoNueva(false);
    setNombreNueva('');
    setErrorNueva('');
    setProcesandoId(null);
    cargar();
  }, [visible, item, cargar]);

  const listasVisibles = useMemo(() => {
    if (mode === 'move' && sourceListId != null) {
      return listas.filter((l) => !mismoId(l.id, sourceListId));
    }
    return listas;
  }, [listas, mode, sourceListId]);

  const toggleEnLista = async (lista) => {
    if (!item || procesandoId != null) return;
    const key = String(lista.id);
    const yaEsta = idsConItem.has(key);
    setProcesandoId(key);
    try {
      if (yaEsta) {
        await eliminarDeWishlist(item.tipo, item.id, lista.id);
        const siguientes = new Set(idsConItem);
        siguientes.delete(key);
        setIdsConItem(siguientes);
        setListas((prev) =>
          prev
            .map((l) =>
              mismoId(l.id, lista.id)
                ? { ...l, cantidad: Math.max(0, Number(l.cantidad ?? 1) - 1) }
                : l
            )
            .filter((l) => Number(l.cantidad ?? 0) > 0)
        );
        showToast?.(`${item.nombre} se quitó de «${lista.nombre}»`, 'delete');
      } else {
        await agregarAWishlist(item.tipo, item.id, lista.id);
        const siguientes = new Set(idsConItem);
        siguientes.add(key);
        setIdsConItem(siguientes);
        setListas((prev) =>
          prev.map((l) =>
            mismoId(l.id, lista.id)
              ? { ...l, cantidad: Number(l.cantidad ?? 0) + 1 }
              : l
          )
        );
        showToast?.(`${item.nombre} se guardó en «${lista.nombre}»`, 'success');
      }
      await onChanged?.();
    } catch (e) {
      showToast?.(e?.message || 'No se pudo actualizar la lista.', 'error');
    } finally {
      setProcesandoId(null);
    }
  };

  const moverALista = async (destino) => {
    if (!item || procesandoId != null) return;
    const key = String(destino.id);
    if (idsConItem.has(key)) return;
    setProcesandoId(key);
    try {
      // Primero agregamos en el destino y luego quitamos del origen para no perder el ítem si algo falla.
      await agregarAWishlist(item.tipo, item.id, destino.id);
      await eliminarDeWishlist(item.tipo, item.id, sourceListId);
      await onChanged?.();
      onMoved?.(destino);
    } catch (e) {
      showToast?.(e?.message || 'No se pudo mover el producto.', 'error');
    } finally {
      setProcesandoId(null);
    }
  };

  const guardarEnFavoritosPorDefecto = async () => {
    if (!item || procesandoId != null) return;
    setProcesandoId('default');
    try {
      await agregarAWishlist(item.tipo, item.id);
      showToast?.(`${item.nombre} se guardó en Mis favoritos`, 'success');
      await onChanged?.();
      onClose?.();
    } catch (e) {
      showToast?.(e?.message || 'No se pudo guardar en favoritos.', 'error');
    } finally {
      setProcesandoId(null);
    }
  };

  const crearListaConItem = async () => {
    if (!item || procesandoId != null) return;
    const limpio = nombreNueva.trim();
    if (!limpio) {
      setErrorNueva('Escribe un nombre para la lista.');
      return;
    }
    const repetida = listas.some(
      (l) => l.nombre?.trim().toLowerCase() === limpio.toLowerCase()
    );
    if (repetida) {
      setErrorNueva('Ya tienes una lista con ese nombre.');
      return;
    }

    setErrorNueva('');
    setProcesandoId('new');
    try {
      const nueva = await crearListaDeseos({
        nombre: limpio,
        tipo: item.tipo,
        id: item.id,
      });
      const destino = {
        id: nueva?.id,
        nombre: nueva?.nombre ?? limpio,
        cantidad: 1,
      };
      if (mode === 'move' && sourceListId != null) {
        await eliminarDeWishlist(item.tipo, item.id, sourceListId);
        await onChanged?.();
        onMoved?.(destino);
      } else {
        showToast?.(`${item.nombre} se guardó en «${destino.nombre}»`, 'success');
        await onChanged?.();
        onClose?.();
      }
    } catch (e) {
      setErrorNueva(e?.message || 'No se pudo crear la lista.');
    } finally {
      setProcesandoId(null);
    }
  };

  const esMover = mode === 'move';

  return (
    <Modal
      visible={Boolean(visible && item)}
      transparent
      animationType="fade"
      onRequestClose={() => procesandoId == null && onClose?.()}
    >
      <KeyboardAvoidingView style={styles.overlay} behavior="padding">
        <TouchableOpacity
          style={styles.backdrop}
          activeOpacity={1}
          onPress={() => procesandoId == null && onClose?.()}
        />
        <View
          style={[
            styles.sheet,
            { paddingBottom: Math.max(Math.min(insets.bottom, 48), 16) },
          ]}
        >
          <View style={styles.handle} />

          <View style={styles.header}>
            <View style={styles.headerText}>
              <Text style={styles.title}>
                {esMover ? 'Mover a otra lista' : 'Guardar en lista'}
              </Text>
              <Text style={styles.subtitle} numberOfLines={1}>
                {item?.nombre ?? ''}
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => procesandoId == null && onClose?.()}
              style={styles.closeBtn}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityRole="button"
              accessibilityLabel="Cerrar"
            >
              <Ionicons name="close" size={22} color={COLORS.textPrimary} />
            </TouchableOpacity>
          </View>

          {cargando ? (
            <View style={styles.centerBox}>
              <ActivityIndicator color={COLORS.primary} />
              <Text style={styles.centerText}>Cargando tus listas...</Text>
            </View>
          ) : error ? (
            <View style={styles.centerBox}>
              <Ionicons name="alert-circle-outline" size={28} color={COLORS.primary} />
              <Text style={styles.centerText}>{error}</Text>
              <TouchableOpacity style={styles.retryBtn} onPress={cargar}>
                <Text style={styles.retryBtnText}>Reintentar</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <ScrollView
              style={styles.listScroll}
              contentContainerStyle={styles.listContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {!esMover && listasVisibles.length === 0 && !creandoNueva && (
                <TouchableOpacity
                  activeOpacity={0.75}
                  style={styles.row}
                  onPress={guardarEnFavoritosPorDefecto}
                  disabled={procesandoId != null}
                >
                  <View style={styles.rowIconBox}>
                    <Ionicons name="heart-outline" size={20} color={COLORS.primary} />
                  </View>
                  <View style={styles.rowInfo}>
                    <Text style={styles.rowTitle}>Mis favoritos</Text>
                    <Text style={styles.rowSub}>Crear lista por defecto y guardar aquí</Text>
                  </View>
                  {procesandoId === 'default' ? (
                    <ActivityIndicator size="small" color={COLORS.primary} />
                  ) : (
                    <Ionicons name="add-circle-outline" size={22} color={COLORS.primary} />
                  )}
                </TouchableOpacity>
              )}

              {esMover && listasVisibles.length === 0 && !creandoNueva && (
                <View style={styles.emptyMoveBox}>
                  <Ionicons name="albums-outline" size={28} color={COLORS.textTertiary} />
                  <Text style={styles.emptyMoveText}>
                    Aún no tienes otra lista. Crea una nueva abajo para mover este{' '}
                    {item?.tipo === 'servicio' ? 'servicio' : 'producto'}.
                  </Text>
                </View>
              )}

              {listasVisibles.map((lista) => {
                const key = String(lista.id);
                const yaEsta = idsConItem.has(key);
                const ocupada = procesandoId === key;
                const cantidad = Number(lista.cantidad ?? 0);
                const deshabilitada = procesandoId != null || (esMover && yaEsta);

                return (
                  <TouchableOpacity
                    key={key}
                    activeOpacity={0.75}
                    style={[
                      styles.row,
                      yaEsta && !esMover && styles.rowSelected,
                      esMover && yaEsta && styles.rowDisabled,
                    ]}
                    onPress={() => (esMover ? moverALista(lista) : toggleEnLista(lista))}
                    disabled={deshabilitada}
                  >
                    <View style={[styles.rowIconBox, yaEsta && styles.rowIconBoxSelected]}>
                      <Ionicons
                        name={yaEsta ? 'heart' : 'heart-outline'}
                        size={19}
                        color={yaEsta ? COLORS.primary : COLORS.textSecondary}
                      />
                    </View>
                    <View style={styles.rowInfo}>
                      <Text style={styles.rowTitle} numberOfLines={1}>
                        {lista.nombre}
                      </Text>
                      <Text style={styles.rowSub}>
                        {esMover && yaEsta
                          ? 'Ya está en esta lista'
                          : `${cantidad} ${cantidad === 1 ? 'ítem guardado' : 'ítems guardados'}`}
                      </Text>
                    </View>
                    {ocupada ? (
                      <ActivityIndicator size="small" color={COLORS.primary} />
                    ) : esMover ? (
                      yaEsta ? (
                        <Ionicons name="checkmark-circle" size={22} color={COLORS.success} />
                      ) : (
                        <Ionicons name="arrow-forward-circle-outline" size={22} color={COLORS.primary} />
                      )
                    ) : (
                      <Ionicons
                        name={yaEsta ? 'checkmark-circle' : 'add-circle-outline'}
                        size={22}
                        color={yaEsta ? COLORS.success : COLORS.textTertiary}
                      />
                    )}
                  </TouchableOpacity>
                );
              })}

              {creandoNueva ? (
                <View style={styles.newForm}>
                  <Text style={styles.newLabel}>Nombre de la nueva lista</Text>
                  <TextInput
                    style={styles.newInput}
                    value={nombreNueva}
                    onChangeText={(t) => {
                      setNombreNueva(t);
                      if (errorNueva) setErrorNueva('');
                    }}
                    placeholder="Ej: Regalos, Oficina, Próxima compra"
                    placeholderTextColor={COLORS.textTertiary}
                    maxLength={MAX_NOMBRE}
                    autoFocus
                  />
                  {Boolean(errorNueva) && (
                    <Text style={styles.newError}>{errorNueva}</Text>
                  )}
                  <View style={styles.newActions}>
                    <TouchableOpacity
                      style={styles.newCancelBtn}
                      onPress={() => {
                        setCreandoNueva(false);
                        setErrorNueva('');
                      }}
                      disabled={procesandoId != null}
                    >
                      <Text style={styles.newCancelText}>Cancelar</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[
                        styles.newSaveBtn,
                        procesandoId != null && styles.btnDisabled,
                      ]}
                      onPress={crearListaConItem}
                      disabled={procesandoId != null}
                    >
                      {procesandoId === 'new' ? (
                        <ActivityIndicator size="small" color={COLORS.white} />
                      ) : (
                        <Text style={styles.newSaveText}>
                          {esMover ? 'Crear y mover' : 'Crear y guardar'}
                        </Text>
                      )}
                    </TouchableOpacity>
                  </View>
                </View>
              ) : (
                <TouchableOpacity
                  activeOpacity={0.75}
                  style={styles.createToggleBtn}
                  onPress={() => {
                    setCreandoNueva(true);
                    setErrorNueva('');
                  }}
                  disabled={procesandoId != null}
                >
                  <Ionicons name="add-circle-outline" size={20} color={COLORS.primary} />
                  <Text style={styles.createToggleText}>
                    {esMover ? 'Crear nueva lista y mover aquí' : 'Crear nueva lista'}
                  </Text>
                </TouchableOpacity>
              )}
            </ScrollView>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.42)',
  },
  sheet: {
    backgroundColor: COLORS.white,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 16,
    paddingTop: 10,
    maxHeight: '78%',
  },
  handle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#D8D6DB',
    alignSelf: 'center',
    marginBottom: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  headerText: {
    flex: 1,
    minWidth: 0,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  subtitle: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  closeBtn: {
    padding: 4,
  },
  listScroll: {
    marginTop: 10,
  },
  listContent: {
    gap: 8,
    paddingBottom: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
  },
  rowSelected: {
    borderColor: '#F3CDCD',
    backgroundColor: '#FFF7F6',
  },
  rowDisabled: {
    opacity: 0.6,
  },
  rowIconBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#F4F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowIconBoxSelected: {
    backgroundColor: COLORS.accentSoft,
  },
  rowInfo: {
    flex: 1,
    minWidth: 0,
  },
  rowTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  rowSub: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  centerBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 28,
    gap: 10,
  },
  centerText: {
    fontSize: 13.5,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  retryBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 9,
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  retryBtnText: {
    color: COLORS.white,
    fontWeight: '700',
    fontSize: 13,
  },
  emptyMoveBox: {
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 12,
    gap: 6,
  },
  emptyMoveText: {
    fontSize: 13,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
  },
  createToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 13,
    borderRadius: 12,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#F2B8B5',
    backgroundColor: '#FFF9F8',
    marginTop: 4,
  },
  createToggleText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.primary,
  },
  newForm: {
    marginTop: 6,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: '#FAFAFB',
    gap: 8,
  },
  newLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  newInput: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    backgroundColor: COLORS.white,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: COLORS.textPrimary,
  },
  newError: {
    fontSize: 12,
    color: COLORS.primaryDark,
  },
  newActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 2,
  },
  newCancelBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 9,
    backgroundColor: '#ECECEE',
  },
  newCancelText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  newSaveBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 9,
    backgroundColor: COLORS.primary,
    minWidth: 118,
    alignItems: 'center',
  },
  newSaveText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.white,
  },
  btnDisabled: {
    opacity: 0.6,
  },
});
