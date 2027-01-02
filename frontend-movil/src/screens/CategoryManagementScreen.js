// Gestión jerárquica de categorías (administrador). Equivale a /categorias en la web.
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  KeyboardAvoidingView, Modal, RefreshControl, ScrollView, StyleSheet, Text, TextInput,
  TouchableOpacity, View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import HomeHeader from '../components/HomeHeader';
import { BackLink, SectionTitle, StatCard, StateBox, adminStyles } from '../components/admin/AdminUI';
import { useStore } from '../context/StoreContext';
import { listarCategorias } from '../services/catalogService';
import { listarCategoriasVacias } from '../services/adminService';
import { actualizarCategoria, crearCategoria, eliminarCategoria } from '../services/categoryService';
import { COLORS } from '../theme/colors';

const MAX_NOMBRE = 50; // largo de Categoria.Nombre en la BD

// Árbol a partir de la lista plana. ownCount = ítems propios; totalCount = incluye subcategorías.
const armarArbol = (planas) => {
  const nodos = new Map(planas.map((c) => [c.id, { ...c, ownCount: c.cantidadProductos + c.cantidadServicios, totalCount: 0, hijos: [] }]));
  const raices = [];
  nodos.forEach((n) => {
    const padre = nodos.get(n.padreId);
    if (padre) padre.hijos.push(n);
    else raices.push(n);
  });
  const filas = [];
  const recorrer = (lista, nivel) => {
    lista.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
    lista.forEach((n) => {
      const fila = { ...n, nivel };
      filas.push(fila);
      recorrer(n.hijos, nivel + 1);
      n.totalCount = n.ownCount + n.hijos.reduce((s, h) => s + h.totalCount, 0);
      fila.totalCount = n.totalCount;
    });
  };
  recorrer(raices, 0);
  return filas;
};

function Accion({ icono, texto, onPress, peligro }) {
  return (
    <TouchableOpacity style={styles.action} onPress={onPress} accessibilityRole="button">
      <Ionicons name={icono} size={20} color={peligro ? COLORS.primaryDark : COLORS.textPrimary} />
      <Text style={[styles.actionText, peligro && { color: COLORS.primaryDark }]}>{texto}</Text>
    </TouchableOpacity>
  );
}

// dialogo: { modo: 'crear', padre } | { modo: 'editar', categoria }
function Formulario({ dialogo, hermanos, onClose, onGuardar }) {
  const editando = dialogo.modo === 'editar';
  const [nombre, setNombre] = useState(editando ? dialogo.categoria.nombre : '');
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);

  const guardar = async () => {
    if (guardando) return;
    const limpio = nombre.trim();
    if (!limpio) return setError('Escribe un nombre para la categoría.');
    if (hermanos.some((h) => h.trim().toLowerCase() === limpio.toLowerCase())) {
      return setError('Ya existe una categoría con ese nombre en este nivel.');
    }
    setGuardando(true);
    setError('');
    try {
      await onGuardar(limpio);
    } catch (e) {
      setError(e.message);
      setGuardando(false);
    }
  };

  return (
    <Modal transparent animationType="fade" onRequestClose={() => !guardando && onClose()}>
      <KeyboardAvoidingView behavior="padding" style={styles.backdrop}>
        <View style={styles.dialog}>
          <Text style={styles.dialogTitle}>{editando ? 'Editar categoría' : 'Nueva subcategoría'}</Text>
          {!editando && <Text style={adminStyles.muted}>Dentro de “{dialogo.padre.nombre}”</Text>}
          <TextInput
            style={styles.input}
            value={nombre}
            onChangeText={setNombre}
            onSubmitEditing={guardar}
            placeholder="Nombre de la categoría"
            placeholderTextColor={COLORS.textTertiary}
            maxLength={MAX_NOMBRE}
            autoFocus
          />
          <Text style={styles.counter}>{nombre.length}/{MAX_NOMBRE}</Text>
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <View style={styles.buttons}>
            <TouchableOpacity style={styles.secondary} onPress={onClose} disabled={guardando}>
              <Text style={styles.secondaryText}>Cancelar</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.primary, guardando && styles.disabled]} onPress={guardar} disabled={guardando}>
              <Text style={styles.primaryText}>{guardando ? 'Guardando...' : editando ? 'Guardar cambios' : 'Crear'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export default function CategoryManagementScreen({ onBack }) {
  const { unreadNotificationsCount, showToast } = useStore();
  const [planas, setPlanas] = useState([]);
  const [vacias, setVacias] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [refrescando, setRefrescando] = useState(false);
  const [error, setError] = useState('');
  const [menu, setMenu] = useState(null);
  const [dialogo, setDialogo] = useState(null);
  const [porEliminar, setPorEliminar] = useState(null);
  const [eliminando, setEliminando] = useState(false);

  const filas = useMemo(() => armarArbol(planas), [planas]);

  const cargar = useCallback(async () => {
    try {
      const [lista, listaVacias] = await Promise.all([
        listarCategorias(),
        listarCategoriasVacias().catch(() => []),
      ]);
      setPlanas(lista);
      setVacias(listaVacias);
      setError('');
    } catch (e) {
      setError(e.message);
    } finally {
      setCargando(false);
      setRefrescando(false);
    }
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  const hermanos = () => {
    const padreId = dialogo.modo === 'editar' ? dialogo.categoria.padreId : dialogo.padre.id;
    const propioId = dialogo.modo === 'editar' ? dialogo.categoria.id : null;
    return planas.filter((c) => c.padreId === padreId && c.id !== propioId).map((c) => c.nombre);
  };

  const guardar = async (nombre) => {
    if (dialogo.modo === 'editar') {
      await actualizarCategoria(dialogo.categoria.id, { nombre, padreId: dialogo.categoria.padreId });
      showToast('Categoría actualizada correctamente');
    } else {
      await crearCategoria({ nombre, padreId: dialogo.padre.id });
      showToast('Categoría creada correctamente');
    }
    setDialogo(null);
    await cargar();
  };

  // La API no deja eliminar una categoría con subcategorías ni con productos/servicios
  const pedirEliminar = (cat) => {
    setMenu(null);
    if (cat.hijos.length > 0) return showToast('No se puede eliminar: tiene subcategorías. Elimínalas primero.', 'error');
    if (cat.ownCount > 0) return showToast('No se puede eliminar: tiene productos o servicios asociados.', 'error');
    setPorEliminar(cat);
  };

  const eliminar = async () => {
    setEliminando(true);
    try {
      await eliminarCategoria(porEliminar.id);
      showToast('Categoría eliminada correctamente', 'delete');
      await cargar();
    } catch (e) {
      showToast(e.message, 'error');
    } finally {
      setEliminando(false);
      setPorEliminar(null);
    }
  };

  return (
    <View style={adminStyles.screen}>
      <HomeHeader hideSearch searchValue="" unreadCount={unreadNotificationsCount} />
      <ScrollView
        contentContainerStyle={adminStyles.content}
        refreshControl={<RefreshControl refreshing={refrescando} onRefresh={() => { setRefrescando(true); cargar(); }} tintColor={COLORS.primary} colors={[COLORS.primary]} />}
      >
        <BackLink onPress={onBack} />
        <Text style={styles.eyebrow}>Administración</Text>
        <Text style={adminStyles.title}>Gestión Jerárquica de Categorías</Text>
        <Text style={adminStyles.subtitle}>Crea y modifica subcategorías para Productos y Servicios</Text>

        {error ? (
          <StateBox titulo="No pudimos cargar las categorías" detalle={error} onRetry={cargar} />
        ) : cargando ? (
          <StateBox cargando detalle="Cargando categorías..." />
        ) : (
          <>
            <View style={adminStyles.grid}>
              <StatCard etiqueta="Estructura" titulo="Categorías totales" valor={filas.length} />
              <StatCard etiqueta="Sin contenido" titulo="Categorías principales vacías" valor={vacias.length} />
            </View>

            <SectionTitle titulo="Árbol de categorías" extra={`${filas.length} ${filas.length === 1 ? 'categoría' : 'categorías'}`} />
            <Text style={[adminStyles.muted, { marginBottom: 10 }]}>Incluye los ítems de las subcategorías</Text>

            {filas.length === 0 ? (
              <View style={styles.empty}>
                <Text style={adminStyles.muted}>Todavía no hay categorías.</Text>
                <TouchableOpacity style={styles.primary} onPress={() => setDialogo({ modo: 'crear', padre: { id: null, nombre: 'Categorías' } })}>
                  <Text style={styles.primaryText}>Crear primera categoría</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.tree}>
                {filas.map((cat) => (
                  <View key={cat.id} style={[styles.row, cat.nivel === 0 && styles.rootRow, { paddingLeft: 12 + Math.min(cat.nivel, 5) * 24 }]}>
                    {cat.nivel > 0 && <Ionicons name="return-down-forward-outline" size={14} color={COLORS.textTertiary} />}
                    <Ionicons name="folder-outline" size={18} color={cat.nivel === 0 ? COLORS.primary : COLORS.textSecondary} />
                    <View style={styles.flex}>
                      <Text style={styles.name}>{cat.nombre}</Text>
                      <Text style={styles.level}>Nivel {cat.nivel}</Text>
                    </View>
                    <View style={styles.count}><Text style={styles.countText}>{cat.totalCount}</Text></View>
                    <TouchableOpacity style={styles.more} onPress={() => setMenu(cat)} accessibilityRole="button" accessibilityLabel={`Acciones de ${cat.nombre}`}>
                      <Ionicons name="ellipsis-vertical" size={18} color={COLORS.textPrimary} />
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            )}
          </>
        )}
      </ScrollView>

      {menu && (
        <Modal transparent animationType="fade" onRequestClose={() => setMenu(null)}>
          <TouchableOpacity style={styles.menuBackdrop} activeOpacity={1} onPress={() => setMenu(null)}>
            <View style={styles.menu}>
              <Text style={styles.dialogTitle}>{menu.nombre}</Text>
              <Accion icono="add-circle-outline" texto="Nueva subcategoría" onPress={() => { setDialogo({ modo: 'crear', padre: menu }); setMenu(null); }} />
              {/* Las categorías raíz (Productos, Servicios) no se editan ni eliminan */}
              {menu.nivel > 0 && (
                <>
                  <Accion icono="create-outline" texto="Editar" onPress={() => { setDialogo({ modo: 'editar', categoria: menu }); setMenu(null); }} />
                  <Accion icono="trash-outline" texto="Eliminar" peligro onPress={() => pedirEliminar(menu)} />
                </>
              )}
            </View>
          </TouchableOpacity>
        </Modal>
      )}

      {dialogo && <Formulario dialogo={dialogo} hermanos={hermanos()} onClose={() => setDialogo(null)} onGuardar={guardar} />}

      {porEliminar && (
        <Modal transparent animationType="fade" onRequestClose={() => !eliminando && setPorEliminar(null)}>
          <View style={styles.backdrop}>
            <View style={styles.dialog}>
              <Text style={styles.dialogTitle}>Eliminar categoría</Text>
              <Text style={[adminStyles.muted, { marginTop: 8 }]}>
                ¿Seguro que quieres eliminar la categoría "{porEliminar.nombre}"? Esta acción no se puede deshacer.
              </Text>
              <View style={styles.buttons}>
                <TouchableOpacity style={styles.secondary} onPress={() => setPorEliminar(null)} disabled={eliminando}>
                  <Text style={styles.secondaryText}>Cancelar</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.primary, eliminando && styles.disabled]} onPress={eliminar} disabled={eliminando}>
                  <Text style={styles.primaryText}>{eliminando ? 'Eliminando...' : 'Eliminar'}</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  eyebrow: { fontSize: 10.5, fontWeight: '800', color: COLORS.primary, textTransform: 'uppercase', marginBottom: 4 },
  tree: { backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border, borderRadius: 12, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10, paddingRight: 4, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  rootRow: { backgroundColor: '#FEF5F4' },
  name: { fontSize: 13.5, fontWeight: '700', color: COLORS.textPrimary },
  level: { fontSize: 11, color: COLORS.textSecondary },
  count: { minWidth: 30, alignItems: 'center', borderRadius: 10, backgroundColor: COLORS.surfaceMuted, paddingHorizontal: 7, paddingVertical: 3 },
  countText: { fontSize: 11.5, fontWeight: '700', color: COLORS.textSecondary },
  more: { padding: 8 },
  empty: { alignItems: 'center', gap: 12, padding: 24 },
  menuBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.42)', justifyContent: 'flex-end' },
  menu: { backgroundColor: COLORS.white, borderTopLeftRadius: 18, borderTopRightRadius: 18, padding: 18, paddingBottom: 32 },
  action: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13 },
  actionText: { fontSize: 14.5, color: COLORS.textPrimary },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.42)', justifyContent: 'center', padding: 18 },
  dialog: { backgroundColor: COLORS.white, borderRadius: 18, padding: 20 },
  dialogTitle: { fontSize: 17, fontWeight: '800', color: COLORS.textPrimary },
  input: { borderWidth: 1, borderColor: COLORS.border, borderRadius: 8, paddingHorizontal: 12, height: 44, marginTop: 14, fontSize: 14, color: COLORS.textPrimary },
  counter: { alignSelf: 'flex-end', fontSize: 11, color: COLORS.textTertiary, marginTop: 4 },
  error: { fontSize: 12.5, color: COLORS.primaryDark, marginTop: 4 },
  buttons: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 18 },
  secondary: { minHeight: 42, paddingHorizontal: 15, borderRadius: 9, backgroundColor: COLORS.surfaceMuted, justifyContent: 'center' },
  secondaryText: { fontSize: 13, fontWeight: '600', color: COLORS.textPrimary },
  primary: { minHeight: 42, paddingHorizontal: 17, borderRadius: 9, backgroundColor: COLORS.primary, justifyContent: 'center', alignItems: 'center' },
  primaryText: { fontSize: 13, fontWeight: '700', color: COLORS.white },
  disabled: { opacity: 0.45 },
});
