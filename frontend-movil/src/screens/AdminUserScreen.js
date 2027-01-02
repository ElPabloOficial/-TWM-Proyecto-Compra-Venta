import React, { useMemo, useState, useEffect, useCallback, useRef } from 'react';
import {ActivityIndicator,Alert,FlatList,Image,KeyboardAvoidingView,Modal,Platform,RefreshControl,ScrollView,StyleSheet,
  Text,TextInput,TouchableOpacity,View,} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from '../context/StoreContext';
import { COLORS } from '../theme/colors';
import {listarUsuarios,crearUsuario,actualizarUsuario,eliminarUsuario as eliminarUsuarioApi,} from '../services/adminService';

const LOGO = require('../../assets/logo.png');

const TIPOS = [
  'Todos',
  'cliente',
  'vendedor',
  'cliente y vendedor',
  'administrador',
];

const ESTADOS = ['Todos', 'activo', 'inactivo'];
const POR_PAGINA = 12;

const normalizar = (texto) =>
  String(texto ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

const limpiarRut = (rut) => String(rut ?? '').replace(/[.-]/g, '');

const fecha = (valor) => {
  if (!valor) return 'No disponible';

  const partes = String(valor).slice(0, 10).split('-');

  if (partes.length !== 3) return String(valor);

  return `${partes[2]}/${partes[1]}/${partes[0]}`;
};

const nombreTipo = (tipo) => {
  const valor = normalizar(tipo);

  if (valor === 'admin' || valor === 'administrador') {
    return 'Administrador';
  }

  if (valor === 'cliente y vendedor') return 'Cliente y vendedor';
  if (valor === 'vendedor') return 'Vendedor';

  return 'Cliente';
};

const estadoUsuario = (estado) =>
  normalizar(estado) === 'activo' ? 'Activo' : 'Inactivo';

const FORMULARIO_VACIO = {
  rut: '',
  nombre: '',
  correo: '',
  clave: '',
  fechaNacimiento: '',
  tipo: 'cliente',
};

export default function AdminUserScreen({ onBack }) {
  const insets = useSafeAreaInsets();

  const {
    openNotifications,
    unreadNotificationsCount,
    showToast,
  } = useStore();

  const [usuarios, setUsuarios] = useState([]);

  const [busqueda, setBusqueda] = useState('');
  const [filtroTipo, setFiltroTipo] = useState('Todos');
  const [filtroEstado, setFiltroEstado] = useState('Todos');
  const [pagina, setPagina] = useState(1);
  const listRef = useRef(null);

  const [cargando, setCargando] = useState(true);
  const [refrescando, setRefrescando] = useState(false);
  const [guardando, setGuardando] = useState(false);

  const [error, setError] = useState('');

  const [modalVisible, setModalVisible] = useState(false);
  const [usuarioEditando, setUsuarioEditando] = useState(null);
  const [formulario, setFormulario] = useState(FORMULARIO_VACIO);

  // CARGAR USUARIOS DESDE EL BACKEND
  const cargarUsuarios = useCallback(async (refresh = false) => {
    if (refresh) {
      setRefrescando(true);
    } else {
      setCargando(true);
    }

    try {
      const lista = await listarUsuarios();

      setUsuarios(lista);
      setError('');
    } catch (e) {
      setError(e?.message || 'No se pudieron cargar los usuarios.');
    } finally {
      setCargando(false);
      setRefrescando(false);
    }
  }, []);

  useEffect(() => {
    cargarUsuarios();
  }, [cargarUsuarios]);

  // FILTROS Y BUSQUEDA 
  const usuariosFiltrados = useMemo(() => {
    const texto = normalizar(busqueda.trim());
    const textoRut = limpiarRut(texto);

    return usuarios.filter((usuario) => {
      const coincideBusqueda =
        texto === '' ||
        normalizar(usuario.nombre).includes(texto) ||
        (textoRut !== '' &&
          limpiarRut(usuario.rut).includes(textoRut));

      const coincideTipo =
        filtroTipo === 'Todos' ||
        normalizar(usuario.tipo) === normalizar(filtroTipo);

      const coincideEstado =
        filtroEstado === 'Todos' ||
        normalizar(usuario.estado) === normalizar(filtroEstado);

      return coincideBusqueda && coincideTipo && coincideEstado;
    });
  }, [usuarios, busqueda, filtroTipo, filtroEstado]);

  useEffect(() => {
    setPagina(1);
  }, [busqueda, filtroTipo, filtroEstado]);

  const totalPaginas = Math.max(1, Math.ceil(usuariosFiltrados.length / POR_PAGINA));
  const paginaActual = Math.min(pagina, totalPaginas);
  const usuariosPagina = useMemo(() => {
    const inicio = (paginaActual - 1) * POR_PAGINA;
    return usuariosFiltrados.slice(inicio, inicio + POR_PAGINA);
  }, [usuariosFiltrados, paginaActual]);

  const irAPagina = (nuevaPagina) => {
    const destino = Math.max(1, Math.min(totalPaginas, nuevaPagina));
    setPagina(destino);
    listRef.current?.scrollToOffset?.({ offset: 0, animated: true });
  };

  const cambiarFiltroTipo = () => {
    const indice = TIPOS.indexOf(filtroTipo);
    setFiltroTipo(TIPOS[(indice + 1) % TIPOS.length]);
  };

  const cambiarFiltroEstado = () => {
    const indice = ESTADOS.indexOf(filtroEstado);
    setFiltroEstado(ESTADOS[(indice + 1) % ESTADOS.length]);
  };

  // CREAR Y EDITAR USUARIOS
  const abrirNuevo = () => {
    setUsuarioEditando(null);
    setFormulario(FORMULARIO_VACIO);
    setModalVisible(true);
  };

  const abrirEditar = (usuario) => {
    setUsuarioEditando(usuario);

    setFormulario({
      rut: usuario.rut ?? '',
      nombre: usuario.nombre ?? '',
      correo: usuario.correo ?? '',
      clave: '',
      fechaNacimiento: usuario.fechaNacimiento ?? '',
      tipo: usuario.tipo ?? 'cliente',
    });

    setModalVisible(true);
  };

  const cerrarModal = () => {
    if (guardando) return;

    setModalVisible(false);
    setUsuarioEditando(null);
    setFormulario(FORMULARIO_VACIO);
  };

  const cambiarCampo = (campo, valor) => {
    setFormulario((actual) => ({
      ...actual,
      [campo]: valor,
    }));
  };

  const guardarUsuario = async () => {
    const datos = {
      ...formulario,
      rut: formulario.rut.trim(),
      nombre: formulario.nombre.trim(),
      correo: formulario.correo.trim(),
      fechaNacimiento: formulario.fechaNacimiento.trim(),
      tipo: formulario.tipo,
    };

    if (!datos.nombre || !datos.correo || !datos.fechaNacimiento) {
      Alert.alert(
        'Datos incompletos',
        'Completa el nombre, correo y fecha de nacimiento.'
      );
      return;
    }

    if (!usuarioEditando && (!datos.rut || !datos.clave)) {
      Alert.alert(
        'Datos incompletos',
        'Para crear un usuario debes ingresar su RUT y contraseña.'
      );
      return;
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(datos.fechaNacimiento)) {
      Alert.alert(
        'Fecha incorrecta',
        'Ingresa la fecha en formato AAAA-MM-DD. Ejemplo: 2000-12-25.'
      );
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(datos.correo)) {
      Alert.alert('Correo incorrecto', 'Ingresa un correo válido.');
      return;
    }

    setGuardando(true);

    try {
      if (usuarioEditando) {
        const actualizado = await actualizarUsuario(
          usuarioEditando.rut,
          datos
        );

        setUsuarios((actuales) =>
          actuales.map((u) =>
            u.id === usuarioEditando.id ? actualizado : u
          )
        );

        showToast('Usuario actualizado correctamente.', 'success');
      } else {
        const nuevo = await crearUsuario(datos);

        setUsuarios((actuales) => [...actuales, nuevo]);

        // Limpiar filtros para mostrar el usuario recién creado.
        setBusqueda('');
        setFiltroTipo('Todos');
        setFiltroEstado('Todos');

        showToast('Usuario creado correctamente.', 'success');
      }

      setModalVisible(false);
      setUsuarioEditando(null);
      setFormulario(FORMULARIO_VACIO);
    } catch (e) {
      Alert.alert(
        'No se pudo guardar',
        e?.message || 'Ocurrió un error al guardar el usuario.'
      );
    } finally {
      setGuardando(false);
    }
  };

  // VER INFORMACIÓN
  const verUsuario = (usuario) => {
    Alert.alert(
      'Información del usuario',
      `Nombre: ${usuario.nombre}\n\n` +
      `RUT: ${usuario.rut}\n\n` +
      `Correo: ${usuario.correo}\n\n` +
      `Tipo: ${nombreTipo(usuario.tipo)}\n\n` +
      `Fecha de registro: ${fecha(usuario.registro)}\n\n` +
      `Estado: ${estadoUsuario(usuario.estado)}`,
      [{ text: 'Cerrar' }]
    );
  };

  // --------------------------------------------------
  // ELIMINAR USUARIOS
  // --------------------------------------------------

  const eliminarUsuario = (usuario) => {
    if (usuario.tieneRegistros) {
      Alert.alert(
        'No se puede eliminar',
        `No es posible eliminar a ${usuario.nombre} porque tiene ventas, productos u otros registros asociados.`
      );
      return;
    }

    Alert.alert(
      'Eliminar usuario',
      `¿Seguro que deseas eliminar a "${usuario.nombre}"?\n\nEsta acción no se puede deshacer.`,
      [
        {
          text: 'Cancelar',
          style: 'cancel',
        },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: async () => {
            try {
              await eliminarUsuarioApi(usuario.rut);

              setUsuarios((actuales) =>
                actuales.filter((u) => u.id !== usuario.id)
              );

              showToast('Usuario eliminado correctamente.', 'success');
            } catch (e) {
              Alert.alert(
                'Error al eliminar',
                e?.message || 'No se pudo eliminar el usuario.'
              );
            }
          },
        },
      ]
    );
  };

  // TARJETA DE USUARIO
  const renderUsuario = (usuario) => {
    const activo = normalizar(usuario.estado) === 'activo';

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
              hitSlop={4}
              accessibilityRole="button"
              accessibilityLabel={`Ver ${usuario.nombre}`}
            >
              <Ionicons name="eye-outline" size={17} color="#333333" />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.actionButton}
              onPress={() => abrirEditar(usuario)}
              hitSlop={4}
              accessibilityRole="button"
              accessibilityLabel={`Editar ${usuario.nombre}`}
            >
              <Ionicons name="pencil" size={16} color="#333333" />
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.actionButton, styles.deleteButton]}
              onPress={() => eliminarUsuario(usuario)}
              hitSlop={4}
              accessibilityRole="button"
              accessibilityLabel={`Eliminar ${usuario.nombre}`}
            >
              <Ionicons name="trash-outline" size={16} color="#DC2626" />
            </TouchableOpacity>
          </View>
        </View>

        <Text style={styles.userDetails}>
          Rut: {usuario.rut} | Tipo: {nombreTipo(usuario.tipo)} | Registro: {fecha(usuario.registro)}
        </Text>

        <Text style={styles.userDetails} numberOfLines={1}>
          Correo electrónico: {usuario.correo} | Estado:{' '}
          <Text style={activo ? styles.activeText : styles.inactiveText}>
            {activo ? 'Activo' : 'Inactivo'}
          </Text>
        </Text>
      </View>
    );
  };

  // FORMULARIO DE CREACIÓN Y EDICIÓN
  const renderFormulario = () => (
    <Modal
      visible={modalVisible}
      transparent
      animationType="slide"
      onRequestClose={cerrarModal}
    >
      <KeyboardAvoidingView
        style={styles.modalOverlay}
        behavior="padding"
      >
        <View style={styles.modalContent}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>
              {usuarioEditando ? 'Editar usuario' : 'Nuevo usuario'}
            </Text>

            <TouchableOpacity
              onPress={cerrarModal}
              disabled={guardando}
            >
              <Ionicons name="close" size={25} color="#444444" />
            </TouchableOpacity>
          </View>

          <ScrollView
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <Text style={styles.inputLabel}>RUT</Text>
            <TextInput
              style={[
                styles.formInput,
                usuarioEditando && styles.disabledInput,
              ]}
              value={formulario.rut}
              onChangeText={(v) => cambiarCampo('rut', v)}
              placeholder="Ej: 12345678-9"
              editable={!usuarioEditando}
              autoCapitalize="none"
            />

            <Text style={styles.inputLabel}>Nombre completo</Text>
            <TextInput
              style={styles.formInput}
              value={formulario.nombre}
              onChangeText={(v) => cambiarCampo('nombre', v)}
              placeholder="Nombre del usuario"
            />

            <Text style={styles.inputLabel}>Correo electrónico</Text>
            <TextInput
              style={styles.formInput}
              value={formulario.correo}
              onChangeText={(v) => cambiarCampo('correo', v)}
              placeholder="correo@ejemplo.com"
              keyboardType="email-address"
              autoCapitalize="none"
            />

            <Text style={styles.inputLabel}>
              {usuarioEditando
                ? 'Nueva contraseña (opcional)'
                : 'Contraseña'}
            </Text>
            <TextInput
              style={styles.formInput}
              value={formulario.clave}
              onChangeText={(v) => cambiarCampo('clave', v)}
              placeholder="Contraseña"
              secureTextEntry
            />

            <Text style={styles.inputLabel}>Fecha de nacimiento</Text>
            <TextInput
              style={styles.formInput}
              value={formulario.fechaNacimiento}
              onChangeText={(v) =>
                cambiarCampo('fechaNacimiento', v)
              }
              placeholder="AAAA-MM-DD"
            />

            <Text style={styles.inputLabel}>Tipo de usuario</Text>

            <View style={styles.roleOptions}>
              {TIPOS.filter((t) => t !== 'Todos').map((tipo) => {
                const seleccionado =
                  normalizar(formulario.tipo) === normalizar(tipo);

                return (
                  <TouchableOpacity
                    key={tipo}
                    style={[
                      styles.roleOption,
                      seleccionado && styles.roleOptionSelected,
                    ]}
                    onPress={() => cambiarCampo('tipo', tipo)}
                  >
                    <Text
                      style={[
                        styles.roleOptionText,
                        seleccionado && styles.roleOptionTextSelected,
                      ]}
                    >
                      {nombreTipo(tipo)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <TouchableOpacity
              style={[
                styles.saveButton,
                guardando && styles.disabledButton,
              ]}
              onPress={guardarUsuario}
              disabled={guardando}
            >
              {guardando ? (
                <ActivityIndicator color={COLORS.white} />
              ) : (
                <Text style={styles.saveButtonText}>
                  {usuarioEditando ? 'Guardar cambios' : 'Crear usuario'}
                </Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.cancelButton}
              onPress={cerrarModal}
              disabled={guardando}
            >
              <Text style={styles.cancelButtonText}>Cancelar</Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );

  const listHeader = (
    <View>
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

      <View style={styles.filterRow}>
        <TouchableOpacity
          style={styles.filterButton}
          onPress={cambiarFiltroTipo}
        >
          <Ionicons name="options-outline" size={15} color="#444444" />
          <Text style={styles.filterText}>
            Tipo: {filtroTipo === 'Todos' ? 'Todos' : nombreTipo(filtroTipo)}
          </Text>
          <Ionicons name="chevron-down" size={13} color="#444444" />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.filterButton}
          onPress={cambiarFiltroEstado}
        >
          <Ionicons name="options-outline" size={15} color="#444444" />
          <Text style={styles.filterText}>
            Estado: {filtroEstado === 'Todos' ? 'Todos' : estadoUsuario(filtroEstado)}
          </Text>
          <Ionicons name="chevron-down" size={13} color="#444444" />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.newButton}
          onPress={abrirNuevo}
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
    </View>
  );

  // PANTALLA PRINCIPAL
  return (
    <View style={styles.screen}>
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

      <FlatList
        ref={listRef}
        style={styles.scroll}
        contentContainerStyle={styles.content}
        data={cargando || error ? [] : usuariosPagina}
        keyExtractor={(item) => String(item.id)}
        renderItem={({ item }) => renderUsuario(item)}
        ListHeaderComponent={listHeader}
        ListFooterComponent={
          !cargando && !error && usuariosFiltrados.length > 0 ? (
            <View style={styles.paginationBar}>
              <Text style={styles.paginationInfo}>
                Página {paginaActual} de {totalPaginas}
              </Text>

              <View style={styles.paginationBtns}>
                <TouchableOpacity
                  activeOpacity={0.75}
                  style={[
                    styles.pageBtn,
                    paginaActual <= 1 && styles.pageBtnDisabled,
                  ]}
                  onPress={() => irAPagina(paginaActual - 1)}
                  disabled={paginaActual <= 1}
                >
                  <Ionicons
                    name="chevron-back"
                    size={16}
                    color={paginaActual <= 1 ? COLORS.textTertiary : COLORS.textPrimary}
                  />
                  <Text
                    style={[
                      styles.pageBtnText,
                      paginaActual <= 1 && styles.pageBtnTextDisabled,
                    ]}
                  >
                    Anterior
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  activeOpacity={0.75}
                  style={[
                    styles.pageBtn,
                    paginaActual >= totalPaginas && styles.pageBtnDisabled,
                  ]}
                  onPress={() => irAPagina(paginaActual + 1)}
                  disabled={paginaActual >= totalPaginas}
                >
                  <Text
                    style={[
                      styles.pageBtnText,
                      paginaActual >= totalPaginas && styles.pageBtnTextDisabled,
                    ]}
                  >
                    Siguiente
                  </Text>
                  <Ionicons
                    name="chevron-forward"
                    size={16}
                    color={paginaActual >= totalPaginas ? COLORS.textTertiary : COLORS.textPrimary}
                  />
                </TouchableOpacity>
              </View>
            </View>
          ) : null
        }
        ListEmptyComponent={
          cargando ? (
            <View style={styles.stateBox}>
              <ActivityIndicator size="large" color={COLORS.primary} />
              <Text style={styles.emptyText}>Cargando usuarios...</Text>
            </View>
          ) : error ? (
            <View style={styles.stateBox}>
              <Ionicons
                name="alert-circle-outline"
                size={35}
                color={COLORS.primary}
              />
              <Text style={styles.emptyText}>{error}</Text>
              <TouchableOpacity
                style={styles.retryButton}
                onPress={() => cargarUsuarios()}
              >
                <Text style={styles.retryText}>Reintentar</Text>
              </TouchableOpacity>
            </View>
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
          )
        }
        initialNumToRender={12}
        maxToRenderPerBatch={10}
        windowSize={5}
        removeClippedSubviews
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refrescando}
            onRefresh={() => cargarUsuarios(true)}
            tintColor={COLORS.primary}
          />
        }
      />

      {renderFormulario()}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.background,
  },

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
    gap: 6,
  },
  actionButton: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E7E1E6',
    borderRadius: 9,
  },
  actionText: {
    fontSize: 9.5,
    fontWeight: '600',
    color: '#333333',
  },
  deleteButton: {
    borderColor: '#F3CDCD',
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

  emptyBox: {
    backgroundColor: COLORS.white,
    borderRadius: 14,
    padding: 28,
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  stateBox: {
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
  retryButton: {
    backgroundColor: COLORS.primary,
    borderRadius: 9,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  retryText: {
    color: COLORS.white,
    fontWeight: '700',
  },

  // MODAL
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    padding: 18,
  },
  modalContent: {
    backgroundColor: COLORS.white,
    borderRadius: 18,
    padding: 18,
    maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: '#29252E',
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#444444',
    marginBottom: 6,
    marginTop: 10,
  },
  formInput: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 13,
    color: COLORS.textPrimary,
    backgroundColor: '#FFFFFF',
  },
  disabledInput: {
    backgroundColor: '#F0F0F0',
    color: '#888888',
  },
  roleOptions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
    marginTop: 4,
  },
  roleOption: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 9,
    paddingHorizontal: 10,
    paddingVertical: 9,
  },
  roleOptionSelected: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  roleOptionText: {
    fontSize: 11,
    color: '#444444',
    fontWeight: '600',
  },
  roleOptionTextSelected: {
    color: COLORS.white,
  },
  saveButton: {
    backgroundColor: COLORS.primary,
    borderRadius: 11,
    padding: 14,
    alignItems: 'center',
    marginTop: 22,
  },
  saveButtonText: {
    color: COLORS.white,
    fontWeight: '700',
    fontSize: 14,
  },
  disabledButton: {
    opacity: 0.6,
  },
  cancelButton: {
    padding: 13,
    alignItems: 'center',
    marginTop: 5,
  },
  cancelButtonText: {
    color: '#555555',
    fontWeight: '600',
  },
  paginationBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
    paddingBottom: 6,
  },
  paginationInfo: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
  },
  paginationBtns: {
    flexDirection: 'row',
    gap: 8,
  },
  pageBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
  },
  pageBtnDisabled: {
    backgroundColor: '#F3F4F6',
  },
  pageBtnText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  pageBtnTextDisabled: {
    color: COLORS.textTertiary,
  },
});
