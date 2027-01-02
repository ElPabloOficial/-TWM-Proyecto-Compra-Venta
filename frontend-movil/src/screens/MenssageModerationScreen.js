import React, { useCallback, useEffect, useMemo, useState } from 'react';

import {
  Image,
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import {
  listarContenidoModeracion,
  eliminarContenido,
} from '../services/adminService';

const POR_PAGINA = 6;
const LOGO = require('../../assets/logo.png');

const COLORS = {
  rojo: '#EC3333',
  rojoOscuro: '#C92323',
  fondo: '#F5F5F7',
  blanco: '#FFFFFF',
  texto: '#292929',
  secundario: '#777777',
  borde: '#E5E5E5',
  verde: '#25865B',
};

export default function MessageModerationScreen({ onBack }) {
  const insets = useSafeAreaInsets();
  const [mensajes, setMensajes] = useState([]);
  const [revisados, setRevisados] = useState(0);

  const [cargando, setCargando] = useState(true);
  const [refrescando, setRefrescando] = useState(false);
  const [errorCarga, setErrorCarga] = useState('');

  const [ocupado, setOcupado] = useState(null);

  const [orden, setOrden] = useState('fechaDesc');
  const [mostrarOrden, setMostrarOrden] = useState(false);

  const [pagina, setPagina] = useState(1);

  const [mensajeSeleccionado, setMensajeSeleccionado] =
    useState(null);

  // Cargar contenido desde la API
  const cargarMensajes = useCallback(async (esRecarga = false) => {
    try {
      if (esRecarga) {
        setRefrescando(true);
      } else {
        setCargando(true);
      }

      setErrorCarga('');

      const resultado = await listarContenidoModeracion();

      setMensajes(resultado.items ?? []);
      setRevisados(resultado.revisados ?? 0);
      setPagina(1);
    } catch (error) {
      setErrorCarga(
        error.message || 'No se pudieron cargar los mensajes.'
      );
    } finally {
      setCargando(false);
      setRefrescando(false);
    }
  }, []);

  useEffect(() => {
    cargarMensajes();
  }, [cargarMensajes]);

  // Marcar como revisado: solamente se quita de la pantalla.
  // No se modifica la base de datos.
  const confirmarMensaje = (mensaje) => {
    setMensajes((actuales) =>
      actuales.filter((m) => m.clave !== mensaje.clave)
    );

    if (mensajeSeleccionado?.clave === mensaje.clave) {
      setMensajeSeleccionado(null);
    }
  };

  // Eliminar definitivamente desde el backend
  const eliminarMensaje = (mensaje) => {
    Alert.alert(
      'Eliminar contenido',
      `¿Estás seguro de eliminar ${
        mensaje.tipo === 'Reseña' ? 'esta reseña' : 'este mensaje'
      }? Esta acción no se puede deshacer.`,
      [
        {
          text: 'Cancelar',
          style: 'cancel',
        },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: () => confirmarEliminar(mensaje),
        },
      ]
    );
  };

  const confirmarEliminar = async (mensaje) => {
    setOcupado(mensaje.clave);

    try {
      await eliminarContenido(mensaje);

      setMensajes((actuales) =>
        actuales.filter((m) => m.clave !== mensaje.clave)
      );

      if (mensajeSeleccionado?.clave === mensaje.clave) {
        setMensajeSeleccionado(null);
      }

      Alert.alert(
        'Contenido eliminado',
        'El contenido fue eliminado correctamente.'
      );
    } catch (error) {
      Alert.alert(
        'Error',
        error.message || 'No se pudo eliminar el contenido.'
      );
    } finally {
      setOcupado(null);
    }
  };

  //Ordenamiento
  const comparadores = {
    fechaDesc: (a, b) =>
      new Date(b.fecha) - new Date(a.fecha),

    fechaAsc: (a, b) =>
      new Date(a.fecha) - new Date(b.fecha),

    cliente: (a, b) =>
      (a.cliente || '').localeCompare(b.cliente || '', 'es'),
  };

  const mensajesOrdenados = useMemo(() => {
    return [...mensajes].sort(
      comparadores[orden] || comparadores.fechaDesc
    );
  }, [mensajes, orden]);

  //Paginacion
  const totalPaginas = Math.max(
    1,
    Math.ceil(mensajesOrdenados.length / POR_PAGINA)
  );

  const paginaActual = Math.min(pagina, totalPaginas);

  const inicio = (paginaActual - 1) * POR_PAGINA;

  const mensajesVisibles = mensajesOrdenados.slice(
    inicio,
    inicio + POR_PAGINA
  );

  const totalMensajes = mensajes.filter(
    (m) => m.tipo === 'Mensaje'
  ).length;

  const totalResenas = mensajes.filter(
    (m) => m.tipo === 'Reseña'
  ).length;

  const desde =
    mensajesOrdenados.length === 0 ? 0 : inicio + 1;

  const hasta = inicio + mensajesVisibles.length;

  const cambiarOrden = (nuevoOrden) => {
    setOrden(nuevoOrden);
    setPagina(1);
    setMostrarOrden(false);
  };

  const formatearFecha = (fecha) => {
    if (!fecha) return 'Sin fecha';

    const partes = String(fecha).slice(0, 10).split('-');

    if (partes.length !== 3) return fecha;

    return `${partes[2]}/${partes[1]}/${partes[0]}`;
  };

  //Tarjeta de cada mensaje o reseña
  const renderMensaje = ({ item }) => {
    const procesando = ocupado === item.clave;

    return (
      <View style={styles.tarjeta}>
        <View style={styles.tarjetaContenido}>
          <View style={styles.infoMensaje}>
            <Text style={styles.nombreCliente} numberOfLines={1}>
              {item.cliente || 'Usuario desconocido'}
            </Text>

            <Text style={styles.detalleMensaje}>
              ID: {item.id} | Tipo: {item.tipo} | Fecha:{' '}
              {formatearFecha(item.fecha)}
            </Text>
          </View>

          <View style={styles.botones}>
            <TouchableOpacity
              style={styles.botonVer}
              onPress={() => setMensajeSeleccionado(item)}
              disabled={procesando}
            >
              <Ionicons
                name="eye-outline"
                size={16}
                color={COLORS.texto}
              />
              <Text style={styles.textoBoton}>Ver</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.botonConfirmar}
              onPress={() => confirmarMensaje(item)}
              disabled={procesando}
            >
              <Ionicons
                name="checkmark"
                size={16}
                color={COLORS.texto}
              />
              <Text style={styles.textoBoton}>Confirmar</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.botonEliminar}
              onPress={() => eliminarMensaje(item)}
              disabled={procesando}
            >
              {procesando ? (
                <ActivityIndicator
                  size="small"
                  color={COLORS.rojo}
                />
              ) : (
                <>
                  <Ionicons
                    name="trash-outline"
                    size={15}
                    color={COLORS.rojo}
                  />
                  <Text style={styles.textoEliminar}>
                    Eliminar
                  </Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar
        backgroundColor={COLORS.rojo}
        barStyle="light-content"
      />

      <View
        style={[
          styles.brandHeader,
          { paddingTop: Math.max(insets.top, 10) + 8 },
        ]}
      >
        <View style={styles.brandLeft}>
          <Image
            source={LOGO}
            style={styles.logo}
            resizeMode="contain"
          />
          <Text style={styles.brandName}>Ahorraton</Text>
        </View>

        <TouchableOpacity
          onPress={() => {}}
          style={styles.bell}
          accessibilityLabel="Notificaciones"
        >
          <Ionicons
            name="notifications-outline"
            size={25}
            color="#FFFFFF"
          />
       </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.contenedor}
        contentContainerStyle={styles.contenido}
        refreshControl={
          <RefreshControl
            refreshing={refrescando}
            onRefresh={() => cargarMensajes(true)}
            colors={[COLORS.rojo]}
          />
        }
      >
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
              color="#292929"
            />
          </TouchableOpacity>
          <Text style={styles.pageTitle}>
            Moderación de Mensajes
          </Text>
      
        </View>
        <Text style={styles.subtitle}>
          Aquí aparecen los mensajes y reseñas que contienen
          palabras ofensivas o amenazas.
        </Text>

        {cargando ? (
          <View style={styles.estadoCarga}>
            <ActivityIndicator
              size="large"
              color={COLORS.rojo}
            />
            <Text style={styles.textoCarga}>
              Cargando mensajes...
            </Text>
          </View>
        ) : errorCarga ? (
          <View style={styles.errorContainer}>
            <Ionicons
              name="alert-circle-outline"
              size={35}
              color={COLORS.rojo}
            />

            <Text style={styles.errorTitulo}>
              No pudimos cargar los mensajes
            </Text>

            <Text style={styles.errorTexto}>
              {errorCarga}
            </Text>

            <TouchableOpacity
              style={styles.botonReintentar}
              onPress={() => cargarMensajes()}
            >
              <Text style={styles.textoReintentar}>
                Reintentar
              </Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            {/* ESTADISTICAS */}
            <View style={styles.estadisticas}>
              <View style={styles.estadistica}>
                <Text style={styles.estadisticaTitulo}>
                  Detectados
                </Text>
                <Text style={styles.estadisticaValor}>
                  {mensajes.length}
                </Text>
              </View>

              <View style={styles.estadistica}>
                <Text style={styles.estadisticaTitulo}>
                  Mensajes
                </Text>
                <Text style={styles.estadisticaValor}>
                  {totalMensajes}
                </Text>
              </View>

              <View style={styles.estadistica}>
                <Text style={styles.estadisticaTitulo}>
                  Reseñas
                </Text>
                <Text style={styles.estadisticaValor}>
                  {totalResenas}
                </Text>
              </View>
            </View>

            <View style={styles.seccionLista}>
              <View style={styles.tituloLista}>
                <Text style={styles.subtitulo}>
                  Mensajes y Reseñas
                </Text>

                <TouchableOpacity
                  style={styles.botonOrdenar}
                  onPress={() => setMostrarOrden(true)}
                >
                  <Ionicons
                    name="filter-outline"
                    size={17}
                    color={COLORS.texto}
                  />

                  <Text style={styles.textoOrdenar}>
                    Ordenar
                  </Text>

                  <Ionicons
                    name="chevron-down"
                    size={14}
                    color={COLORS.secundario}
                  />
                </TouchableOpacity>
              </View>

              {mensajesVisibles.length === 0 ? (
                <View style={styles.sinMensajes}>
                  <Ionicons
                    name="checkmark-circle-outline"
                    size={42}
                    color={COLORS.verde}
                  />

                  <Text style={styles.sinMensajesTitulo}>
                    No hay mensajes pendientes
                  </Text>

                  <Text style={styles.sinMensajesTexto}>
                    Todos los mensajes y reseñas de esta lista
                    han sido revisados o eliminados.
                  </Text>
                </View>
              ) : (
                <FlatList
                  data={mensajesVisibles}
                  renderItem={renderMensaje}
                  keyExtractor={(item) => item.clave}
                  scrollEnabled={false}
                />
              )}

              {/* PAGINACION */}
              {mensajesOrdenados.length > POR_PAGINA && (
                <View style={styles.paginacion}>
                  <Text style={styles.textoPaginacion}>
                    Mostrando {desde}-{hasta} de{' '}
                    {mensajesOrdenados.length}
                  </Text>

                  <View style={styles.controlesPagina}>
                    <TouchableOpacity
                      disabled={paginaActual === 1}
                      onPress={() =>
                        setPagina((p) => Math.max(1, p - 1))
                      }
                      style={styles.flechaPagina}
                    >
                      <Ionicons
                        name="chevron-back"
                        size={18}
                        color={
                          paginaActual === 1
                            ? '#BBBBBB'
                            : COLORS.texto
                        }
                      />
                    </TouchableOpacity>

                    <Text style={styles.numeroPagina}>
                      {paginaActual}/{totalPaginas}
                    </Text>

                    <TouchableOpacity
                      disabled={paginaActual === totalPaginas}
                      onPress={() =>
                        setPagina((p) =>
                          Math.min(totalPaginas, p + 1)
                        )
                      }
                      style={styles.flechaPagina}
                    >
                      <Ionicons
                        name="chevron-forward"
                        size={18}
                        color={
                          paginaActual === totalPaginas
                            ? '#BBBBBB'
                            : COLORS.texto
                        }
                      />
                    </TouchableOpacity>
                  </View>
                </View>
              )}
            </View>
          </>
        )}
      </ScrollView>

      <Modal
        visible={mostrarOrden}
        transparent
        animationType="fade"
        onRequestClose={() => setMostrarOrden(false)}
      >
        <TouchableOpacity
          style={styles.fondoModal}
          activeOpacity={1}
          onPress={() => setMostrarOrden(false)}
        >
          <View style={styles.modalOrden}>
            <Text style={styles.modalTitulo}>
              Ordenar mensajes
            </Text>

            <TouchableOpacity
              style={styles.opcionOrden}
              onPress={() => cambiarOrden('fechaDesc')}
            >
              <Text style={styles.textoOpcion}>
                Más recientes primero
              </Text>
              {orden === 'fechaDesc' && (
                <Ionicons
                  name="checkmark"
                  size={20}
                  color={COLORS.rojo}
                />
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.opcionOrden}
              onPress={() => cambiarOrden('fechaAsc')}
            >
              <Text style={styles.textoOpcion}>
                Más antiguos primero
              </Text>
              {orden === 'fechaAsc' && (
                <Ionicons
                  name="checkmark"
                  size={20}
                  color={COLORS.rojo}
                />
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.opcionOrden}
              onPress={() => cambiarOrden('cliente')}
            >
              <Text style={styles.textoOpcion}>
                Nombre del cliente
              </Text>
              {orden === 'cliente' && (
                <Ionicons
                  name="checkmark"
                  size={20}
                  color={COLORS.rojo}
                />
              )}
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* MODAL VER MENSAJE */}
      <Modal
        visible={Boolean(mensajeSeleccionado)}
        transparent
        animationType="slide"
        onRequestClose={() => setMensajeSeleccionado(null)}
      >
        <View style={styles.fondoModal}>
          <View style={styles.modalDetalle}>
            <View style={styles.modalCabecera}>
              <Text style={styles.modalTitulo}>
                Detalle del contenido
              </Text>

              <TouchableOpacity
                onPress={() => setMensajeSeleccionado(null)}
              >
                <Ionicons
                  name="close"
                  size={25}
                  color={COLORS.texto}
                />
              </TouchableOpacity>
            </View>

            {mensajeSeleccionado && (
              <ScrollView>
                <Text style={styles.detalleEtiqueta}>
                  Cliente
                </Text>
                <Text style={styles.detalleValor}>
                  {mensajeSeleccionado.cliente}
                </Text>

                <Text style={styles.detalleEtiqueta}>
                  Tipo de contenido
                </Text>
                <Text style={styles.detalleValor}>
                  {mensajeSeleccionado.tipo}
                </Text>

                <Text style={styles.detalleEtiqueta}>
                  Fecha
                </Text>
                <Text style={styles.detalleValor}>
                  {formatearFecha(mensajeSeleccionado.fecha)}
                </Text>

                <Text style={styles.detalleEtiqueta}>
                  Contenido
                </Text>
                <Text style={styles.contenidoCompleto}>
                  {mensajeSeleccionado.mensaje ||
                    'No hay contenido disponible.'}
                </Text>

                <Text style={styles.detalleEtiqueta}>
                  Detalle
                </Text>
                <Text style={styles.detalleValor}>
                  {mensajeSeleccionado.detalle ||
                    'Sin información adicional.'}
                </Text>

                <Text style={styles.detalleEtiqueta}>
                  Palabras detectadas
                </Text>

                <View style={styles.listaPalabras}>
                  {mensajeSeleccionado.palabras?.length > 0 ? (
                    mensajeSeleccionado.palabras.map(
                      (palabra, index) => (
                        <View
                          key={`${palabra}-${index}`}
                          style={styles.etiquetaPalabra}
                        >
                          <Text style={styles.textoPalabra}>
                            {palabra}
                          </Text>
                        </View>
                      )
                    )
                  ) : (
                    <Text style={styles.detalleValor}>
                      Sin palabras especificadas.
                    </Text>
                  )}
                </View>
              </ScrollView>
            )}

            <TouchableOpacity
              style={styles.botonCerrar}
              onPress={() => setMensajeSeleccionado(null)}
            >
              <Text style={styles.textoCerrar}>
                Cerrar
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  brandHeader: {
    backgroundColor: '#EC3333',
    paddingHorizontal: 14,
    paddingBottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  brandLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  logo: {
    width: 43,
    height: 43,
  },

  brandName: {
    color: '#FFFFFF',
    fontSize: 23,
    fontWeight: 'bold',
    marginLeft: 8,
  },

  bell: {
    padding: 5,
  },

  panelLabel: {
    color: '#DC3333',
    fontSize: 13,
    fontWeight: 'bold',
    marginBottom: 7,
  },

  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },

  backButton: {
    width: 49,
    height: 49,
    backgroundColor: '#FFFFFF',
    borderRadius: 13,
    borderWidth: 1,
    borderColor: '#E5E5E5',
    alignItems: 'center',
    justifyContent: 'center',
  },

  pageTitle: {
    flex: 1,
    fontSize: 23,
    fontWeight: 'bold',
    color: '#292929',
  },

  subtitle: {
    fontSize: 13,
    color: '#777777',
    marginTop: 10,
    marginBottom: 15,
  },
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.fondo,
  },

  header: {
    height: 56,
    backgroundColor: COLORS.rojo,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
  },

  logoContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  logoIcon: {
    fontSize: 23,
    marginRight: 6,
  },

  logoTexto: {
    color: COLORS.blanco,
    fontSize: 21,
    fontWeight: 'bold',
  },

  botonNotificaciones: {
    padding: 5,
  },

  contenedor: {
    flex: 1,
  },

  contenido: {
    paddingHorizontal: 13,
    paddingTop: 13,
    paddingBottom: 30,
  },

  etiqueta: {
    color: COLORS.rojoOscuro,
    fontSize: 10,
    fontWeight: 'bold',
    marginBottom: 3,
  },

  titulo: {
    fontSize: 21,
    fontWeight: 'bold',
    color: COLORS.texto,
  },

  descripcion: {
    fontSize: 11,
    color: COLORS.secundario,
    lineHeight: 15,
    marginTop: 4,
  },

  estadisticas: {
    backgroundColor: COLORS.blanco,
    borderWidth: 1,
    borderColor: COLORS.borde,
    borderRadius: 12,
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 12,
    overflow: 'hidden',
  },

  estadistica: {
    width: '50%',
    minHeight: 39,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRightWidth: 1,
    borderBottomWidth: 1,
    borderColor: COLORS.borde,
  },

  estadisticaTitulo: {
    color: COLORS.secundario,
    fontSize: 10,
  },

  estadisticaValor: {
    color: COLORS.texto,
    fontWeight: 'bold',
    fontSize: 14,
  },

  seccionLista: {
    marginTop: 15,
  },

  tituloLista: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },

  subtitulo: {
    color: COLORS.texto,
    fontSize: 14,
    fontWeight: 'bold',
  },

  botonOrdenar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.blanco,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.borde,
    paddingHorizontal: 9,
    paddingVertical: 6,
    gap: 3,
  },

  textoOrdenar: {
    fontSize: 11,
    color: COLORS.texto,
  },

  tarjeta: {
    backgroundColor: COLORS.blanco,
    borderWidth: 1,
    borderColor: COLORS.borde,
    borderRadius: 11,
    marginBottom: 8,
    paddingHorizontal: 9,
    paddingVertical: 10,
    minHeight: 57,
  },

  tarjetaContenido: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 5,
  },

  infoMensaje: {
    flex: 1,
    minWidth: 0,
  },

  nombreCliente: {
    fontSize: 11,
    fontWeight: 'bold',
    color: COLORS.texto,
    marginBottom: 5,
  },

  detalleMensaje: {
    fontSize: 8,
    color: COLORS.secundario,
  },

  botones: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },

  botonVer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: COLORS.borde,
    borderRadius: 8,
  },

  botonConfirmar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 6,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: COLORS.borde,
    borderRadius: 8,
  },

  botonEliminar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 5,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: COLORS.borde,
    borderRadius: 8,
  },

  textoBoton: {
    fontSize: 9,
    color: COLORS.texto,
  },

  textoEliminar: {
    fontSize: 9,
    color: COLORS.rojo,
  },

  estadoCarga: {
    alignItems: 'center',
    padding: 35,
  },

  textoCarga: {
    marginTop: 10,
    color: COLORS.secundario,
    fontSize: 12,
  },

  errorContainer: {
    alignItems: 'center',
    backgroundColor: COLORS.blanco,
    padding: 20,
    marginTop: 20,
    borderRadius: 12,
  },

  errorTitulo: {
    fontSize: 14,
    fontWeight: 'bold',
    marginTop: 8,
    color: COLORS.texto,
  },

  errorTexto: {
    fontSize: 11,
    color: COLORS.secundario,
    marginTop: 5,
    textAlign: 'center',
  },

  botonReintentar: {
    backgroundColor: COLORS.rojo,
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 8,
    marginTop: 12,
  },

  textoReintentar: {
    color: COLORS.blanco,
    fontWeight: 'bold',
    fontSize: 12,
  },

  sinMensajes: {
    backgroundColor: COLORS.blanco,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.borde,
    padding: 25,
    alignItems: 'center',
  },

  sinMensajesTitulo: {
    color: COLORS.texto,
    fontSize: 13,
    fontWeight: 'bold',
    marginTop: 8,
  },

  sinMensajesTexto: {
    color: COLORS.secundario,
    fontSize: 11,
    textAlign: 'center',
    marginTop: 5,
  },

  paginacion: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
  },

  textoPaginacion: {
    fontSize: 10,
    color: COLORS.secundario,
  },

  controlesPagina: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },

  flechaPagina: {
    padding: 5,
  },

  numeroPagina: {
    fontSize: 11,
    color: COLORS.texto,
    fontWeight: 'bold',
  },

  fondoModal: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },

  modalOrden: {
    width: '100%',
    maxWidth: 350,
    backgroundColor: COLORS.blanco,
    borderRadius: 13,
    padding: 17,
  },

  modalTitulo: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.texto,
    marginBottom: 12,
  },

  opcionOrden: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 13,
    borderTopWidth: 1,
    borderColor: COLORS.borde,
  },

  textoOpcion: {
    fontSize: 13,
    color: COLORS.texto,
  },

  modalDetalle: {
    width: '100%',
    maxWidth: 400,
    maxHeight: '85%',
    backgroundColor: COLORS.blanco,
    borderRadius: 14,
    padding: 18,
  },

  modalCabecera: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  detalleEtiqueta: {
    color: COLORS.secundario,
    fontSize: 11,
    fontWeight: 'bold',
    marginTop: 13,
    marginBottom: 4,
  },

  detalleValor: {
    color: COLORS.texto,
    fontSize: 13,
  },

  contenidoCompleto: {
    color: COLORS.texto,
    fontSize: 13,
    lineHeight: 20,
    backgroundColor: COLORS.fondo,
    borderRadius: 8,
    padding: 10,
  },

  listaPalabras: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },

  etiquetaPalabra: {
    backgroundColor: '#FCE5E5',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 15,
  },

  textoPalabra: {
    color: COLORS.rojoOscuro,
    fontSize: 11,
  },

  botonCerrar: {
    backgroundColor: COLORS.rojo,
    borderRadius: 8,
    padding: 11,
    alignItems: 'center',
    marginTop: 15,
  },

  textoCerrar: {
    color: COLORS.blanco,
    fontWeight: 'bold',
    fontSize: 13,
  },
});