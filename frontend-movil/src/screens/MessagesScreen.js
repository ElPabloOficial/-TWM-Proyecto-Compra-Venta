import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import HomeHeader from '../components/HomeHeader';
import { useStore } from '../context/StoreContext';
import {
  enviarMensaje,
  marcarConversacionLeida,
  obtenerConversaciones,
  obtenerMisPreguntas,
  obtenerPreguntasVendedor,
  responderPregunta,
} from '../services/messageService';
import { hoyISO } from '../services/validaciones';
import { COLORS } from '../theme/colors';

const DIAS_CORTOS = ['Dom.', 'Lun.', 'Mar.', 'Mié.', 'Jue.', 'Vie.', 'Sáb.'];

// "Compra #12 · Silla de Bar Alta" -> "Silla de Bar Alta"
const tituloConversacion = (conv) => {
  const asunto = String(conv?.asunto ?? '');
  const idx = asunto.indexOf('·');
  if (idx !== -1) {
    const resto = asunto.slice(idx + 1).trim();
    if (resto) return resto;
  }
  return conv?.contraparte || asunto || `Compra #${conv?.id ?? ''}`;
};

const inicial = (texto) => {
  const limpio = String(texto ?? '').trim();
  return limpio ? limpio.charAt(0).toUpperCase() : '?';
};

const parseFecha = (valor) => {
  if (!valor) return null;
  const s = String(valor);
  // YYYY-MM-DD se interpreta en hora local (evita desfase por UTC)
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m) {
    return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  }
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
};

// "Hoy", "Ayer", "Lun." (últimos 6 días) o "13/10"
const formatearFechaCorta = (valor) => {
  const d = parseFecha(valor);
  if (!d) return '';

  const hoy = new Date();
  const inicioHoy = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
  const inicioFecha = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const diffDias = Math.round((inicioHoy - inicioFecha) / 86400000);

  if (diffDias === 0) return 'Hoy';
  if (diffDias === 1) return 'Ayer';
  if (diffDias > 1 && diffDias < 7) return DIAS_CORTOS[d.getDay()];

  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${dd}/${mm}`;
};

const ultimoMensaje = (c) =>
  c?.mensajes?.length ? c.mensajes[c.mensajes.length - 1] : null;

export default function MessagesScreen({
  onBack,
  onSearchCatalog,
  onNavigateTab,
  onOpenItem,
}) {
  const insets = useSafeAreaInsets();
  const {
    user,
    notifications,
    unreadNotificationsCount,
    markAllNotificationsRead,
    showToast,
  } = useStore();

  const tipoUsuario = String(user?.tipousuario ?? user?.role ?? '')
    .trim()
    .toLowerCase();
  const esVendedor = ['vendedor', 'ambos'].includes(tipoUsuario);

  const [rol, setRol] = useState('cliente'); // 'cliente' | 'vendedor'
  const [busqueda, setBusqueda] = useState('');

  const [conversaciones, setConversaciones] = useState([]);
  const [preguntas, setPreguntas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [refrescando, setRefrescando] = useState(false);
  const [errorCarga, setErrorCarga] = useState('');

  const [seleccionadaId, setSeleccionadaId] = useState(null);
  const [textoMsg, setTextoMsg] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [errorEnvio, setErrorEnvio] = useState('');

  // Modal para responder una pregunta pública (solo modo vendedor)
  const [preguntaAResponder, setPreguntaAResponder] = useState(null);
  const [textoRespuesta, setTextoRespuesta] = useState('');
  const [enviandoRespuesta, setEnviandoRespuesta] = useState(false);
  const [errorRespuesta, setErrorRespuesta] = useState('');

  const chatScrollRef = useRef(null);

  // BACKEND: carga GET /api/mensajes/mias y GET /api/preguntas/mias (o /vendedor)
  const cargar = useCallback(
    async (esRefresh = false, rolObjetivo = rol) => {
      if (esRefresh) setRefrescando(true);
      else setCargando(true);

      try {
        const [convs, pregs] = await Promise.all([
          obtenerConversaciones(rolObjetivo),
          rolObjetivo === 'vendedor'
            ? obtenerPreguntasVendedor()
            : obtenerMisPreguntas(),
        ]);
        setConversaciones(convs);
        setPreguntas(pregs);
        setErrorCarga('');
      } catch (e) {
        setErrorCarga(e?.message || 'No pudimos cargar tus mensajes.');
      } finally {
        if (esRefresh) setRefrescando(false);
        else setCargando(false);
      }
    },
    [rol]
  );

  useEffect(() => {
    setSeleccionadaId(null);
    setTextoMsg('');
    setErrorEnvio('');
    cargar(false, rol);
  }, [rol, cargar]);

  const seleccionada = useMemo(
    () => conversaciones.find((c) => c.id === seleccionadaId) ?? null,
    [conversaciones, seleccionadaId]
  );

  useEffect(() => {
    if (!seleccionadaId) return;
    const t = setTimeout(() => {
      chatScrollRef.current?.scrollToEnd({ animated: false });
    }, 80);
    return () => clearTimeout(t);
  }, [seleccionadaId, seleccionada?.mensajes?.length]);

  const contarSinLeer = useCallback(
    (c) => (c.mensajes ?? []).filter((m) => m.autor !== rol && !m.leido).length,
    [rol]
  );

  const ordenarConversaciones = useCallback((lista) => {
    return [...lista].sort((a, b) => {
      const ua = ultimoMensaje(a);
      const ub = ultimoMensaje(b);
      const fa = ua?.fecha ?? a.fecha ?? '';
      const fb = ub?.fecha ?? b.fecha ?? '';
      if (fb !== fa) return fb.localeCompare(fa);
      return Number(b.id) - Number(a.id);
    });
  }, []);

  const recientes = useMemo(
    () => ordenarConversaciones(conversaciones.filter((c) => contarSinLeer(c) > 0)),
    [conversaciones, contarSinLeer, ordenarConversaciones]
  );

  const leidos = useMemo(
    () => ordenarConversaciones(conversaciones.filter((c) => contarSinLeer(c) === 0)),
    [conversaciones, contarSinLeer, ordenarConversaciones]
  );

  const totalSinLeer = useMemo(
    () => conversaciones.reduce((acc, c) => acc + contarSinLeer(c), 0),
    [conversaciones, contarSinLeer]
  );

  // BACKEND: PUT /api/mensajes/venta/{id}/leer al abrir una conversación con mensajes sin leer
  const abrirConversacion = (conv) => {
    setSeleccionadaId(conv.id);
    setTextoMsg('');
    setErrorEnvio('');

    const pendientes = contarSinLeer(conv);
    if (pendientes === 0) return;

    setConversaciones((actuales) =>
      actuales.map((c) =>
        c.id === conv.id
          ? { ...c, mensajes: c.mensajes.map((m) => ({ ...m, leido: true })) }
          : c
      )
    );

    marcarConversacionLeida(conv.id).catch(() => {
      cargar(true, rol);
    });
  };

  // BACKEND: POST /api/mensajes (máx 200 caracteres)
  const handleEnviarMensaje = async () => {
    if (!seleccionada || enviando) return;
    const limpio = textoMsg.trim();
    if (!limpio) return;
    if (limpio.length > 200) {
      setErrorEnvio('El mensaje no puede superar los 200 caracteres.');
      return;
    }

    setEnviando(true);
    setErrorEnvio('');
    try {
      const creado = await enviarMensaje(seleccionada.id, limpio);
      const nuevoMsg = {
        id: creado?.id ?? `local-${Date.now()}`,
        autor: rol,
        texto: limpio,
        fecha: hoyISO(),
        leido: true,
      };
      setConversaciones((actuales) =>
        actuales.map((c) =>
          c.id === seleccionada.id
            ? { ...c, mensajes: [...c.mensajes, nuevoMsg] }
            : c
        )
      );
      setTextoMsg('');
    } catch (e) {
      setErrorEnvio(e?.message || 'No se pudo enviar el mensaje.');
    } finally {
      setEnviando(false);
    }
  };

  const abrirPregunta = (p) => {
    if (rol === 'vendedor' && !p.respuesta) {
      setPreguntaAResponder(p);
      setTextoRespuesta('');
      setErrorRespuesta('');
      return;
    }
    if (p.productoId) {
      onOpenItem?.({ tipo: p.tipo, id: p.productoId });
    }
  };

  // BACKEND: PUT /api/preguntas/responder (máx 200 caracteres)
  const handleEnviarRespuesta = async () => {
    if (!preguntaAResponder || enviandoRespuesta) return;
    const limpio = textoRespuesta.trim();
    if (!limpio) {
      setErrorRespuesta('Escribe tu respuesta.');
      return;
    }
    if (limpio.length > 200) {
      setErrorRespuesta('La respuesta no puede superar los 200 caracteres.');
      return;
    }

    setEnviandoRespuesta(true);
    setErrorRespuesta('');
    try {
      await responderPregunta(preguntaAResponder.idPregunta, limpio);
      setPreguntas((actuales) =>
        actuales.map((p) =>
          p.id === preguntaAResponder.id
            ? { ...p, respuesta: { texto: limpio, fecha: new Date().toISOString() } }
            : p
        )
      );
      setPreguntaAResponder(null);
      setTextoRespuesta('');
      showToast('Respuesta publicada.', 'success');
    } catch (e) {
      setErrorRespuesta(e?.message || 'No se pudo guardar la respuesta.');
    } finally {
      setEnviandoRespuesta(false);
    }
  };

  const handleNotificationsPress = async () => {
    if (!user) {
      showToast('Inicia sesión para ver tus notificaciones', 'info');
      onNavigateTab?.('mas', { openAuth: true });
      return;
    }
    if (notifications.length === 0) {
      showToast('No tienes notificaciones', 'info');
      return;
    }
    const primera = notifications[0];
    await markAllNotificationsRead();
    showToast(`${primera.titulo}: ${primera.descripcion}`, 'info');
  };

  const handleSearchSubmit = () => {
    const q = busqueda.trim();
    onSearchCatalog?.(q ? { q } : {});
  };

  const renderTarjetaConversacion = (c, esReciente) => {
    const ultimo = ultimoMensaje(c);
    const pendientes = contarSinLeer(c);
    const fechaTxt = formatearFechaCorta(ultimo?.fecha ?? c.fecha);
    const preview = ultimo
      ? ultimo.texto
      : 'Sin mensajes todavía. Toca para escribir.';

    return (
      <TouchableOpacity
        key={c.id}
        activeOpacity={0.75}
        style={styles.convCard}
        onPress={() => abrirConversacion(c)}
        accessibilityRole="button"
      >
        <View style={[styles.avatar, esReciente && styles.avatarUnread]}>
          <Text
            style={[styles.avatarText, esReciente && styles.avatarTextUnread]}
          >
            {inicial(c.contraparte)}
          </Text>
        </View>

        <View style={styles.convBody}>
          <Text style={styles.convTitle} numberOfLines={1}>
            {tituloConversacion(c)}
          </Text>
          <Text style={styles.convSub} numberOfLines={1}>
            {preview}
          </Text>
        </View>

        <View style={styles.convRight}>
          {fechaTxt ? (
            <Text style={[styles.convDate, esReciente && styles.convDateUnread]}>
              {fechaTxt}
            </Text>
          ) : null}
          {pendientes > 0 ? (
            <View style={styles.unreadBadge}>
              <Text style={styles.unreadBadgeText}>
                {pendientes > 99 ? '99+' : pendientes}
              </Text>
            </View>
          ) : null}
        </View>
      </TouchableOpacity>
    );
  };

  // Vista 2: Hilo de conversación (Chat personal)
  if (seleccionada) {
    const titulo = tituloConversacion(seleccionada);
    const msgs = seleccionada.mensajes ?? [];

    return (
      <View style={styles.screen}>
        <HomeHeader
          searchValue={busqueda}
          onSearchChange={setBusqueda}
          onSearchSubmit={handleSearchSubmit}
          onNotificationsPress={handleNotificationsPress}
          unreadCount={unreadNotificationsCount}
        />

        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.chatHeader}>
            <TouchableOpacity
              activeOpacity={0.75}
              style={styles.backSquare}
              onPress={() => setSeleccionadaId(null)}
              accessibilityRole="button"
              accessibilityLabel="Volver a mensajes"
            >
              <Ionicons name="arrow-back" size={20} color={COLORS.textPrimary} />
            </TouchableOpacity>

            <View style={styles.titleCol}>
              <Text style={styles.chatTitle} numberOfLines={1}>
                {titulo}
              </Text>
              <Text style={styles.pageSubtitle} numberOfLines={1}>
                {seleccionada.contraparte} · Compra #{seleccionada.id}
              </Text>
            </View>
          </View>

          <ScrollView
            ref={chatScrollRef}
            style={styles.chatScroll}
            contentContainerStyle={styles.chatContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {msgs.length === 0 ? (
              <View style={styles.emptyChat}>
                <Ionicons
                  name="chatbubble-ellipses-outline"
                  size={34}
                  color={COLORS.textTertiary}
                />
                <Text style={styles.stateTitle}>Inicia la conversación</Text>
                <Text style={styles.stateText}>
                  Escribe tu primer mensaje sobre esta compra.
                </Text>
              </View>
            ) : (
              msgs.map((m) => {
                const esMio = m.autor === rol;
                const fechaMsg = formatearFechaCorta(m.fecha);
                const avLetra = esMio
                  ? inicial(user?.name)
                  : inicial(seleccionada.contraparte);

                return (
                  <View
                    key={String(m.id)}
                    style={[
                      styles.msgRow,
                      esMio ? styles.msgRowMine : styles.msgRowOther,
                    ]}
                  >
                    {!esMio && (
                      <View style={styles.msgAvatar}>
                        <Text style={styles.msgAvatarText}>{avLetra}</Text>
                      </View>
                    )}

                    <View
                      style={[
                        styles.bubble,
                        esMio ? styles.bubbleMine : styles.bubbleOther,
                      ]}
                    >
                      <Text style={styles.bubbleText}>{m.texto}</Text>
                      {fechaMsg ? (
                        <Text
                          style={[
                            styles.bubbleMeta,
                            esMio && styles.bubbleMetaMine,
                          ]}
                        >
                          {fechaMsg}
                        </Text>
                      ) : null}
                    </View>

                    {esMio && (
                      <View style={[styles.msgAvatar, styles.msgAvatarMine]}>
                        <Text
                          style={[styles.msgAvatarText, styles.msgAvatarTextMine]}
                        >
                          {avLetra}
                        </Text>
                      </View>
                    )}
                  </View>
                );
              })
            )}
          </ScrollView>

          {errorEnvio ? (
            <View style={styles.errorBanner}>
              <Text style={styles.errorBannerText}>{errorEnvio}</Text>
            </View>
          ) : null}

          <View style={styles.composerWrap}>
            {textoMsg.length >= 150 && (
              <Text style={styles.charCounter}>{textoMsg.length}/200</Text>
            )}
            <View style={styles.composerRow}>
              <TextInput
                style={styles.composerInput}
                value={textoMsg}
                onChangeText={(t) => {
                  setTextoMsg(t);
                  if (errorEnvio) setErrorEnvio('');
                }}
                placeholder="Escribe un mensaje..."
                placeholderTextColor={COLORS.textTertiary}
                multiline
                maxLength={200}
              />

              <TouchableOpacity
                activeOpacity={0.85}
                style={[
                  styles.sendBtn,
                  (!textoMsg.trim() || enviando) && styles.sendBtnDisabled,
                ]}
                onPress={handleEnviarMensaje}
                disabled={!textoMsg.trim() || enviando}
                accessibilityRole="button"
                accessibilityLabel="Enviar mensaje"
              >
                {enviando ? (
                  <ActivityIndicator size="small" color={COLORS.white} />
                ) : (
                  <Ionicons name="send" size={18} color={COLORS.white} />
                )}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </View>
    );
  }

  // Vista 1: Lista de mensajes (Recientes, Leídos, Mis preguntas)
  return (
    <View style={styles.screen}>
      <HomeHeader
        searchValue={busqueda}
        onSearchChange={setBusqueda}
        onSearchSubmit={handleSearchSubmit}
        onNotificationsPress={handleNotificationsPress}
        unreadCount={unreadNotificationsCount}
      />

      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refrescando}
            onRefresh={() => cargar(true, rol)}
            colors={[COLORS.primary]}
            tintColor={COLORS.primary}
          />
        }
      >
        {/* Cabecera: ← Mis Mensajes */}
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

          <View style={styles.titleCol}>
            <Text style={styles.pageTitle}>Mis Mensajes</Text>
            <Text style={styles.pageSubtitle}>
              {rol === 'vendedor'
                ? 'Conversaciones y preguntas de tus ventas'
                : 'Conversaciones de compras'}
            </Text>
          </View>
        </View>

        {/* Selector Compras / Ventas (solo visible para vendedores o ambos) */}
        {esVendedor && (
          <View style={styles.roleSwitch}>
            <TouchableOpacity
              activeOpacity={0.8}
              style={[
                styles.roleTab,
                rol === 'cliente' && styles.roleTabActive,
              ]}
              onPress={() => setRol('cliente')}
            >
              <Text
                style={[
                  styles.roleTabText,
                  rol === 'cliente' && styles.roleTabTextActive,
                ]}
              >
                Compras
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              activeOpacity={0.8}
              style={[
                styles.roleTab,
                rol === 'vendedor' && styles.roleTabActive,
              ]}
              onPress={() => setRol('vendedor')}
            >
              <Text
                style={[
                  styles.roleTabText,
                  rol === 'vendedor' && styles.roleTabTextActive,
                ]}
              >
                Ventas
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {cargando ? (
          <View style={styles.stateBox}>
            <ActivityIndicator color={COLORS.primary} />
            <Text style={styles.stateText}>Cargando tus mensajes...</Text>
          </View>
        ) : errorCarga ? (
          <View style={styles.stateBox}>
            <Ionicons
              name="cloud-offline-outline"
              size={28}
              color={COLORS.accent}
            />
            <Text style={styles.stateTitle}>
              No pudimos cargar tus mensajes
            </Text>
            <Text style={styles.stateText}>{errorCarga}</Text>
            <TouchableOpacity
              style={styles.retryBtn}
              onPress={() => cargar(false, rol)}
            >
              <Text style={styles.retryBtnText}>Reintentar</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            {/* Recientes (no leídos) */}
            {recientes.length > 0 && (
              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <Text style={styles.sectionTitle}>Recientes</Text>
                  <Text style={styles.sectionMeta}>
                    {totalSinLeer} Sin Leer
                  </Text>
                </View>
                <View style={styles.listGap}>
                  {recientes.map((c) => renderTarjetaConversacion(c, true))}
                </View>
              </View>
            )}

            {/* Leídos */}
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>
                  {recientes.length > 0 ? 'Leídos' : 'Conversaciones'}
                </Text>
              </View>
              {leidos.length === 0 ? (
                recientes.length === 0 ? (
                  <View style={styles.emptyCard}>
                    <Ionicons
                      name="chatbubble-outline"
                      size={24}
                      color={COLORS.textTertiary}
                    />
                    <Text style={styles.emptyCardText}>
                      {rol === 'vendedor'
                        ? 'Todavía no tienes conversaciones con clientes.'
                        : 'Todavía no tienes conversaciones. Aparecerán cuando hagas una compra.'}
                    </Text>
                  </View>
                ) : (
                  <Text style={styles.mutedLine}>
                    No tienes conversaciones leídas.
                  </Text>
                )
              ) : (
                <View style={styles.listGap}>
                  {leidos.map((c) => renderTarjetaConversacion(c, false))}
                </View>
              )}
            </View>

            {/* Mis preguntas / Preguntas recibidas */}
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>
                  {rol === 'vendedor' ? 'Preguntas recibidas' : 'Mis preguntas'}
                </Text>
              </View>

              {preguntas.length === 0 ? (
                <View style={styles.emptyCard}>
                  <Ionicons
                    name="help-circle-outline"
                    size={24}
                    color={COLORS.textTertiary}
                  />
                  <Text style={styles.emptyCardText}>
                    {rol === 'vendedor'
                      ? 'Aún no has recibido preguntas públicas.'
                      : 'Aún no has hecho preguntas en productos o servicios.'}
                  </Text>
                </View>
              ) : (
                <View style={styles.listGap}>
                  {preguntas.map((p) => {
                    const respondida = Boolean(p.respuesta);
                    const fechaP = formatearFechaCorta(
                      respondida ? p.respuesta.fecha : p.fecha
                    );
                    const preview = respondida
                      ? `R: ${p.respuesta.texto}`
                      : p.texto;

                    return (
                      <TouchableOpacity
                        key={p.id}
                        activeOpacity={0.75}
                        style={styles.convCard}
                        onPress={() => abrirPregunta(p)}
                        accessibilityRole="button"
                      >
                        <View style={styles.avatarQuestion}>
                          <Ionicons
                            name="help-outline"
                            size={20}
                            color={COLORS.primaryDark}
                          />
                        </View>

                        <View style={styles.convBody}>
                          <Text style={styles.convTitle} numberOfLines={1}>
                            {p.producto ||
                              (p.tipo === 'servicio' ? 'Servicio' : 'Producto')}
                          </Text>
                          <Text style={styles.convSub} numberOfLines={1}>
                            {preview}
                          </Text>
                          <Text
                            style={[
                              styles.questionStatus,
                              respondida
                                ? styles.statusAnswered
                                : styles.statusPending,
                            ]}
                          >
                            {respondida
                              ? 'Respondida'
                              : rol === 'vendedor'
                                ? 'Pendiente · toca para responder'
                                : 'Sin responder'}
                          </Text>
                        </View>

                        <View style={styles.convRight}>
                          {fechaP ? (
                            <Text style={styles.convDate}>{fechaP}</Text>
                          ) : null}
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}
            </View>
          </>
        )}
      </ScrollView>

      {/* Modal responder pregunta pública (solo modo vendedor) */}
      <Modal
        visible={Boolean(preguntaAResponder)}
        animationType="fade"
        transparent
        onRequestClose={() => setPreguntaAResponder(null)}
      >
        <KeyboardAvoidingView
          style={styles.modalBackdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View
            style={[
              styles.modalCard,
              { paddingBottom: Math.max(insets.bottom, 16) },
            ]}
          >
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Responder pregunta</Text>
              <TouchableOpacity
                onPress={() => setPreguntaAResponder(null)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Ionicons name="close" size={22} color={COLORS.textPrimary} />
              </TouchableOpacity>
            </View>

            {preguntaAResponder ? (
              <>
                <Text style={styles.modalItem} numberOfLines={1}>
                  {preguntaAResponder.producto}
                </Text>
                <View style={styles.modalQuestionBox}>
                  <Text style={styles.modalQuestionText}>
                    {preguntaAResponder.texto}
                  </Text>
                </View>
              </>
            ) : null}

            <TextInput
              style={styles.modalInput}
              value={textoRespuesta}
              onChangeText={(t) => {
                setTextoRespuesta(t);
                if (errorRespuesta) setErrorRespuesta('');
              }}
              placeholder="Escribe tu respuesta pública..."
              placeholderTextColor={COLORS.textTertiary}
              multiline
              maxLength={200}
            />

            {errorRespuesta ? (
              <Text style={styles.modalError}>{errorRespuesta}</Text>
            ) : null}

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setPreguntaAResponder(null)}
                disabled={enviandoRespuesta}
              >
                <Text style={styles.cancelBtnText}>Cancelar</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.saveBtn,
                  enviandoRespuesta && styles.sendBtnDisabled,
                ]}
                onPress={handleEnviarRespuesta}
                disabled={enviandoRespuesta}
              >
                {enviandoRespuesta ? (
                  <ActivityIndicator size="small" color={COLORS.white} />
                ) : (
                  <Text style={styles.saveBtnText}>Publicar respuesta</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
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
    marginBottom: 14,
  },
  chatHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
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
  titleCol: {
    flex: 1,
  },
  pageTitle: {
    fontSize: 21,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  chatTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  pageSubtitle: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  roleSwitch: {
    flexDirection: 'row',
    backgroundColor: COLORS.white,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 3,
    marginBottom: 16,
    gap: 4,
  },
  roleTab: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 7,
    alignItems: 'center',
  },
  roleTabActive: {
    backgroundColor: COLORS.accentSoft,
  },
  roleTabText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  roleTabTextActive: {
    color: COLORS.primaryDark,
  },
  section: {
    marginBottom: 18,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginBottom: 8,
    paddingHorizontal: 2,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  sectionMeta: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  listGap: {
    gap: 9,
  },
  convCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 12,
    paddingVertical: 12,
    gap: 12,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarUnread: {
    backgroundColor: COLORS.accentSoft,
    borderColor: '#F2C6C4',
  },
  avatarQuestion: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  avatarTextUnread: {
    color: COLORS.primaryDark,
  },
  convBody: {
    flex: 1,
  },
  convTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  convSub: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  questionStatus: {
    fontSize: 11.5,
    fontWeight: '600',
    marginTop: 3,
  },
  statusAnswered: {
    color: COLORS.success,
  },
  statusPending: {
    color: COLORS.primaryDark,
  },
  convRight: {
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 5,
    minWidth: 38,
  },
  convDate: {
    fontSize: 11.5,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },
  convDateUnread: {
    color: COLORS.primary,
    fontWeight: '700',
  },
  unreadBadge: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
  },
  unreadBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.white,
  },
  mutedLine: {
    fontSize: 13,
    color: COLORS.textSecondary,
    paddingHorizontal: 2,
  },
  emptyCard: {
    backgroundColor: COLORS.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 18,
    alignItems: 'center',
    gap: 8,
  },
  emptyCardText: {
    fontSize: 13,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 19,
  },
  stateBox: {
    backgroundColor: COLORS.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 24,
    alignItems: 'center',
    gap: 8,
    marginTop: 6,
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
  // Chat view
  chatScroll: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  chatContent: {
    paddingHorizontal: 12,
    paddingVertical: 14,
    gap: 10,
    flexGrow: 1,
  },
  emptyChat: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 40,
  },
  msgRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
  },
  msgRowMine: {
    justifyContent: 'flex-end',
  },
  msgRowOther: {
    justifyContent: 'flex-start',
  },
  msgAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  msgAvatarMine: {
    backgroundColor: COLORS.accentSoft,
    borderColor: '#F2C6C4',
  },
  msgAvatarText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  msgAvatarTextMine: {
    color: COLORS.primaryDark,
  },
  bubble: {
    maxWidth: '75%',
    borderRadius: 16,
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderWidth: 1,
  },
  bubbleMine: {
    backgroundColor: COLORS.accentSoft,
    borderColor: '#F2C6C4',
    borderBottomRightRadius: 4,
  },
  bubbleOther: {
    backgroundColor: COLORS.white,
    borderColor: COLORS.border,
    borderBottomLeftRadius: 4,
  },
  bubbleText: {
    fontSize: 14,
    color: COLORS.textPrimary,
    lineHeight: 20,
  },
  bubbleMeta: {
    fontSize: 10.5,
    color: COLORS.textTertiary,
    marginTop: 4,
    textAlign: 'left',
  },
  bubbleMetaMine: {
    color: COLORS.primaryDark,
    opacity: 0.75,
    textAlign: 'right',
  },
  errorBanner: {
    backgroundColor: COLORS.accentSoft,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: '#F2C6C4',
  },
  errorBannerText: {
    fontSize: 12.5,
    color: COLORS.primaryDark,
    fontWeight: '500',
  },
  composerWrap: {
    backgroundColor: COLORS.white,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  charCounter: {
    fontSize: 11,
    color: COLORS.textTertiary,
    textAlign: 'right',
    marginBottom: 4,
  },
  composerRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
  },
  composerInput: {
    flex: 1,
    minHeight: 42,
    maxHeight: 100,
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 12,
    paddingTop: 10,
    paddingBottom: 10,
    fontSize: 14,
    color: COLORS.textPrimary,
  },
  sendBtn: {
    width: 44,
    height: 42,
    borderRadius: 10,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnDisabled: {
    opacity: 0.5,
  },
  // Modal responder pregunta
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    padding: 18,
  },
  modalCard: {
    backgroundColor: COLORS.white,
    borderRadius: 14,
    padding: 16,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  modalItem: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 6,
  },
  modalQuestionBox: {
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 8,
    padding: 10,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  modalQuestionText: {
    fontSize: 13,
    color: COLORS.textSecondary,
    lineHeight: 18,
  },
  modalInput: {
    minHeight: 82,
    textAlignVertical: 'top',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    paddingHorizontal: 11,
    paddingVertical: 9,
    fontSize: 14,
    color: COLORS.textPrimary,
    backgroundColor: COLORS.white,
  },
  modalError: {
    fontSize: 12.5,
    color: COLORS.primaryDark,
    marginTop: 6,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  cancelBtn: {
    flex: 1,
    height: 42,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.white,
  },
  cancelBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  saveBtn: {
    flex: 1.4,
    height: 42,
    borderRadius: 8,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.white,
  },
});
