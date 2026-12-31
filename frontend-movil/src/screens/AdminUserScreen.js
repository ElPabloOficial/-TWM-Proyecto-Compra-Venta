
import React, { useMemo, useState } from 'react';
import {
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from '../context/StoreContext';
import { COLORS } from '../theme/colors';

const LOGO = require('../../assets/logo.png');

// Datos temporales para visualizar el diseño.
// Posteriormente se reemplazarán por los usuarios del backend.
const USUARIOS_DEMO = [
  { id: 1, nombre: 'Carlos Gómez', rut: '22222222-2', tipo: 'Cliente y vendedor', fecha: '12/12/2014', correo: 'jorge.espinoza458@yahoo.com', estado: 'Inactivo' },
  { id: 2, nombre: 'Carlos Gómez', rut: '22222222-2', tipo: 'Tipo: Cliente y vendedor', fecha: '12/12/2014', correo: 'jorge.espinoza458@yahoo.com', estado: 'Activo' },
  { id: 3, nombre: 'Carlos Gómez', rut: '22222222-2', tipo: 'Cliente', fecha: '12/12/2014', correo: 'jorge.espinoza458@yahoo.com', estado: 'Activo' },
  { id: 4, nombre: 'Carlos Gómez', rut: '22222222-2', tipo: 'Cliente y vendedor', fecha: '12/12/2014', correo: 'jorge.espinoza458@yahoo.com', estado: 'Inactivo' },
  { id: 5, nombre: 'Carlos Gómez', rut: '22222222-2', tipo: 'Vendedor', fecha: '12/12/2014', correo: 'jorge.espinoza458@yahoo.com', estado: 'Activo' },
  { id: 6, nombre: 'Carlos Gómez', rut: '22222222-2', tipo: 'Cliente', fecha: '12/12/2014', correo: 'jorge.espinoza458@yahoo.com', estado: 'Inactivo' },
  { id: 7, nombre: 'Carlos Gómez', rut: '22222222-2', tipo: 'Vendedor', fecha: '12/12/2014', correo: 'jorge.espinoza458@yahoo.com', estado: 'Activo' },
];

const TIPOS = ['Todos', 'Cliente', 'Vendedor', 'Cliente y vendedor'];
const ESTADOS = ['Todos', 'Activo', 'Inactivo'];

export default function AdminUserScreen({ onBack }) {
  const insets = useSafeAreaInsets();
  const { openNotifications, unreadNotificationsCount, showToast } = useStore();

  const [usuarios, setUsuarios] = useState(USUARIOS_DEMO);
  const [busqueda, setBusqueda] = useState('');
  const [filtroTipo, setFiltroTipo] = useState('Todos');
  const [filtroEstado, setFiltroEstado] = useState('Todos');

  // Filtrar usuarios por nombre, RUT, tipo y estado.
  const usuariosFiltrados = useMemo(() => {
    const texto = busqueda.trim().toLowerCase();

    return usuarios.filter((usuario) => {
      const coincideBusqueda =
        usuario.nombre.toLowerCase().includes(texto) ||
        usuario.rut.toLowerCase().includes(texto);

      const coincideTipo =
        filtroTipo === 'Todos' ||
        usuario.tipo.toLowerCase().includes(filtroTipo.toLowerCase());

      const coincideEstado =
        filtroEstado === 'Todos' ||
        usuario.estado === filtroEstado;

      return coincideBusqueda && coincideTipo && coincideEstado;
    });
  }, [usuarios, busqueda, filtroTipo, filtroEstado]);

  const mostrarAccionPendiente = (accion) => {
    showToast(`${accion}: función pendiente de conectar.`, 'info');
  };

  const verUsuario = (usuario) => {
    Alert.alert(
      'Información del usuario',
      `Nombre: ${usuario.nombre}\nRUT: ${usuario.rut}\nTipo: ${usuario.tipo}\nCorreo: ${usuario.correo}\nEstado: ${usuario.estado}`,
      [{ text: 'Cerrar' }]
    );
  };

  const eliminarUsuario = (usuario) => {
    Alert.alert(
      'Eliminar usuario',
      `¿Estás seguro de que deseas eliminar a ${usuario.nombre}?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: () => {
            setUsuarios((actuales) =>
              actuales.filter((u) => u.id !== usuario.id)
            );
            showToast('Usuario eliminado de la lista temporal.', 'success');
          },
        },
      ]
    );
  };

  const cambiarFiltroTipo = () => {
    const indice = TIPOS.indexOf(filtroTipo);
    setFiltroTipo(TIPOS[(indice + 1) % TIPOS.length]);
  };

  const cambiarFiltroEstado = () => {
    const indice = ESTADOS.indexOf(filtroEstado);
    setFiltroEstado(ESTADOS[(indice + 1) % ESTADOS.length]);
  };

  const renderUsuario = (usuario) => {
    const activo = usuario.estado === 'Activo';

    return (
      <View key={usuario.id} style={styles.userCard}>
        <View style={styles.userTop}>
          <Text style={styles.userName} numberOfLines={1}>
            {usuario.nombre}
          </Text>

          <View style={styles.actions}>
            <TouchableOpacity
              style={styles.actionButton}
              onPress={() => verUsuario(usuario)}
            >
              <Ionicons name="eye-outline" size={15} color="#333333" />
              <Text style={styles.actionText}>Ver</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.actionButton}
              onPress={() => mostrarAccionPendiente('Editar usuario')}
            >
              <Ionicons name="pencil" size={14} color="#333333" />
              <Text style={styles.actionText}>Editar</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.actionButton, styles.deleteButton]}
              onPress={() => eliminarUsuario(usuario)}
            >
              <Ionicons name="trash-outline" size={14} color="#DC2626" />
              <Text style={styles.deleteText}>Eliminar</Text>
            </TouchableOpacity>
          </View>
        </View>

        <Text style={styles.userDetails}>
          Rut: {usuario.rut} | Tipo: {usuario.tipo} | Registro: {usuario.fecha}
        </Text>

        <Text style={styles.userDetails} numberOfLines={1}>
          Correo electrónico: {usuario.correo} | Estado:{' '}
          <Text style={activo ? styles.activeText : styles.inactiveText}>
            {usuario.estado}
          </Text>
        </Text>
      </View>
    );
  };

  return (
    <View style={styles.screen}>
      {/* ENCABEZADO */}
      <View
        style={[
          styles.brandHeader,
          { paddingTop: Math.max(insets.top, 10) + 8 },
        ]}
      >
        <View style={styles.brandLeft}>
          <Image source={LOGO} style={styles.logo} resizeMode="contain" />
          <Text style={styles.brandName}>Ahorraton</Text>
        </View>

        <TouchableOpacity
          onPress={openNotifications}
          style={styles.bell}
          accessibilityLabel="Notificaciones"
        >
          <Ionicons
            name="notifications-outline"
            size={25}
            color={COLORS.white}
          />
          {unreadNotificationsCount > 0 && (
            <View style={styles.badge} />
          )}
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* TITULO */}
        <Text style={styles.panelLabel}>Panel de administrador</Text>

        <View style={styles.titleRow}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={onBack}
            accessibilityLabel="Volver a más"
          >
            <Ionicons
              name="arrow-back"
              size={23}
              color={COLORS.textPrimary}
            />
          </TouchableOpacity>

          <Text style={styles.pageTitle}>Gestión de Usuarios</Text>
        </View>

        <Text style={styles.subtitle}>
          Administra los roles, estados y credenciales de los usuarios.
        </Text>

        {/* BUSCADOR */}
        <View style={styles.searchBox}>
          <Ionicons name="search-outline" size={19} color="#777777" />

          <TextInput
            style={styles.searchInput}
            placeholder="Buscar usuario por nombre o rut"
            placeholderTextColor="#888888"
            value={busqueda}
            onChangeText={setBusqueda}
            autoCapitalize="none"
          />

          {busqueda.length > 0 && (
            <TouchableOpacity onPress={() => setBusqueda('')}>
              <Ionicons name="close-circle" size={18} color="#999999" />
            </TouchableOpacity>
          )}
        </View>

        {/* FILTROS Y NUEVO USUARIO */}
        <View style={styles.filterRow}>
          <TouchableOpacity
            style={styles.filterButton}
            onPress={cambiarFiltroTipo}
          >
            <Ionicons name="options-outline" size={15} color="#444444" />
            <Text style={styles.filterText}>Tipo: {filtroTipo}</Text>
            <Ionicons name="chevron-down" size={13} color="#444444" />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.filterButton}
            onPress={cambiarFiltroEstado}
          >
            <Ionicons name="options-outline" size={15} color="#444444" />
            <Text style={styles.filterText}>Estado: {filtroEstado}</Text>
            <Ionicons name="chevron-down" size={13} color="#444444" />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.newButton}
            onPress={() => mostrarAccionPendiente('Nuevo usuario')}
          >
            <Ionicons name="add" size={15} color={COLORS.white} />
            <Text style={styles.newButtonText}>Nuevo</Text>
          </TouchableOpacity>
        </View>

        {/* LISTADO */}
        <View style={styles.listHeader}>
          <Text style={styles.listTitle}>
            Usuarios ({usuariosFiltrados.length})
          </Text>
        </View>

        {usuariosFiltrados.length > 0 ? (
          usuariosFiltrados.map(renderUsuario)
        ) : (
          <View style={styles.emptyBox}>
            <Ionicons
              name="people-outline"
              size={35}
              color={COLORS.textTertiary}
            />
            <Text style={styles.emptyText}>
              No se encontraron usuarios.
            </Text>
          </View>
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

  // ENCABEZADO
  brandHeader: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 16,
    paddingBottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brandLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  logo: {
    width: 34,
    height: 34,
  },
  brandName: {
    color: COLORS.white,
    fontSize: 23,
    fontWeight: '800',
  },
  bell: {
    padding: 5,
    position: 'relative',
  },
  badge: {
    position: 'absolute',
    top: 2,
    right: 2,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.white,
  },

  // CONTENIDO
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 14,
    paddingTop: 13,
    paddingBottom: 30,
  },
  panelLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primary,
    marginBottom: 5,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pageTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#24212A',
    flexShrink: 1,
  },
  subtitle: {
    fontSize: 12,
    color: '#77717B',
    marginTop: 6,
    marginBottom: 10,
  },

  // BUSCADOR
  searchBox: {
    height: 42,
    backgroundColor: COLORS.white,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: COLORS.border,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 13,
    gap: 9,
    marginBottom: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 12.5,
    color: COLORS.textPrimary,
    paddingVertical: 0,
  },

  // FILTROS
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 12,
  },
  filterButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 18,
    paddingHorizontal: 7,
    paddingVertical: 8,
    flexShrink: 1,
  },
  filterText: {
    fontSize: 10.5,
    fontWeight: '600',
    color: '#444444',
  },
  newButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primary,
    borderRadius: 18,
    paddingHorizontal: 9,
    paddingVertical: 9,
    marginLeft: 'auto',
  },
  newButtonText: {
    color: COLORS.white,
    fontSize: 10,
    fontWeight: '700',
  },

  // LISTADO
  listHeader: {
    marginBottom: 7,
  },
  listTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  userCard: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: '#E7E1E6',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 8,
    marginBottom: 7,
  },
  userTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
    marginBottom: 4,
  },
  userName: {
    fontSize: 12,
    fontWeight: '700',
    color: '#29252E',
    flex: 1,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    borderWidth: 1,
    borderColor: '#E7E1E6',
    borderRadius: 9,
    paddingHorizontal: 6,
    paddingVertical: 5,
  },
  actionText: {
    fontSize: 9.5,
    fontWeight: '600',
    color: '#333333',
  },
  deleteButton: {
    borderColor: '#E7E1E6',
  },
  deleteText: {
    fontSize: 9,
    fontWeight: '600',
    color: '#DC2626',
  },
  userDetails: {
    fontSize: 8.5,
    color: '#77717B',
    marginTop: 2,
  },
  activeText: {
    color: '#16A34A',
    fontWeight: '600',
  },
  inactiveText: {
    color: '#DC2626',
    fontWeight: '600',
  },

  // SIN RESULTADOS
  emptyBox: {
    backgroundColor: COLORS.white,
    borderRadius: 14,
    padding: 28,
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  emptyText: {
    color: COLORS.textSecondary,
    fontSize: 13,
    textAlign: 'center',
  },
});
