// Confirmar compra: con el carrito o con una cotización (idCotizacion). Equivale a /confirmarcompra en la web.
import React, { useCallback, useEffect, useState } from 'react';
import {
  Image, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import HomeHeader from '../components/HomeHeader';
import { BackLink, StateBox, adminStyles } from '../components/admin/AdminUI';
import { useStore } from '../context/StoreContext';
import { obtenerDirecciones } from '../services/addressService';
import { IVA, calcularTotales, crearVenta, obtenerOpcionesEnvio } from '../services/checkoutService';
import { obtenerCotizacion } from '../services/quoteService';
import { formatoCLP } from '../services/format';
import { COLORS } from '../theme/colors';

const MEDIOS = ['Tarjeta', 'Transferencia']; // valores que acepta la API
const LIMITE_EMPRESAS = 3;

const hoyLocal = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

// Devuelve el motivo por el que no se puede comprar con la cotización, o '' si se puede
const problemaCotizacion = (c) => {
  if (c.status === 'Comprada') return 'Esta cotización ya fue utilizada en una compra.';
  if (c.status !== 'Respondida' && c.status !== 'Aceptada') return 'Solo puedes comprar con una cotización respondida o aceptada.';
  if (String(c.expirationDate).slice(0, 10) < hoyLocal()) return 'La cotización venció. Solicita una nueva.';
  const sinStock = c.items.filter((i) => i.tipo === 'producto' && i.stock != null && i.stock < i.quantity);
  if (sinStock.length) {
    return `No hay stock suficiente: ${sinStock.map((i) => `${i.name} (cotizaste ${i.quantity}, quedan ${i.stock})`).join('; ')}.`;
  }
  return '';
};

function Tarjeta({ icono, titulo, extra, children }) {
  return (
    <View style={adminStyles.card}>
      <View style={styles.cardHead}>
        <Ionicons name={icono} size={18} color={COLORS.primary} />
        <Text style={styles.cardTitle}>{titulo}</Text>
        {extra ? <Text style={adminStyles.muted}>{extra}</Text> : null}
      </View>
      {children}
    </View>
  );
}

function Opcion({ activa, titulo, detalle, precio, onPress }) {
  return (
    <TouchableOpacity
      style={[styles.option, activa && styles.optionActive]}
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked: activa }}
    >
      <Ionicons name={activa ? 'radio-button-on' : 'radio-button-off'} size={19} color={activa ? COLORS.primary : COLORS.textTertiary} />
      <View style={styles.flex}>
        <Text style={styles.optionTitle}>{titulo}</Text>
        {detalle ? <Text style={adminStyles.muted}>{detalle}</Text> : null}
      </View>
      {precio ? <Text style={styles.optionPrice}>{precio}</Text> : null}
    </TouchableOpacity>
  );
}

const Fila = ({ etiqueta, valor, fuerte }) => (
  <View style={styles.row}>
    <Text style={[styles.rowText, fuerte && styles.strong]}>{etiqueta}</Text>
    <Text style={[styles.rowText, fuerte && styles.strong]}>{valor}</Text>
  </View>
);

export default function ConfirmPurchaseScreen({
  idCotizacion = null, onBack, onSearchCatalog, onNavigateAuth, onManageAddresses, onSuccess,
}) {
  const { user, authReady, cartItems, unreadNotificationsCount, refreshUserData, showToast } = useStore();
  const [busqueda, setBusqueda] = useState('');

  const [cotizacion, setCotizacion] = useState(null);
  const [errorCotizacion, setErrorCotizacion] = useState('');
  const [direcciones, setDirecciones] = useState(null);
  const [errorDirecciones, setErrorDirecciones] = useState('');
  const [direccionId, setDireccionId] = useState('');
  const [envio, setEnvio] = useState({ cargando: true, error: '', opciones: [], cantidad: 1 });
  const [empresaId, setEmpresaId] = useState('');
  const [verTodas, setVerTodas] = useState(false);
  const [medio, setMedio] = useState('Tarjeta');
  const [ultimos4, setUltimos4] = useState('');
  const [codigo, setCodigo] = useState('');
  const [pagando, setPagando] = useState(false);
  const [error, setError] = useState('');

  const rut = user?.rut;

  const cargarDirecciones = useCallback(() => {
    setErrorDirecciones('');
    setDirecciones(null);
    obtenerDirecciones()
      .then((lista) => {
        setDirecciones(lista);
        setDireccionId(lista[0] ? String(lista[0].id) : '');
      })
      .catch((e) => {
        setDirecciones([]);
        setErrorDirecciones(e.message);
      });
  }, []);

  useEffect(() => { if (rut) cargarDirecciones(); }, [rut, cargarDirecciones]);

  const cargarCotizacion = useCallback(() => {
    setErrorCotizacion('');
    obtenerCotizacion(idCotizacion)
      .then((c) => {
        const problema = problemaCotizacion(c);
        if (problema) setErrorCotizacion(problema);
        else setCotizacion(c);
      })
      .catch((e) => setErrorCotizacion(e.message));
  }, [idCotizacion]);

  useEffect(() => { if (rut && idCotizacion) cargarCotizacion(); }, [rut, idCotizacion, cargarCotizacion]);

  const articulos = idCotizacion
    ? (cotizacion?.items ?? []).map((i) => ({
        clave: `${i.tipo}-${i.id}`, tipo: i.tipo, nombre: i.name, vendedor: cotizacion.seller.name,
        cantidad: i.quantity, precio: i.unitPrice, imagenUrl: null,
      }))
    : cartItems;

  // Las opciones de envío se vuelven a pedir si cambia lo que se compra
  const firmaPedido = articulos.map((i) => `${i.clave}x${i.cantidad}`).join('|');
  const [intentoEnvio, setIntentoEnvio] = useState(0);
  useEffect(() => {
    if (!rut || !firmaPedido) return undefined;
    let activo = true;
    setEnvio((e) => ({ ...e, cargando: true, error: '' }));
    obtenerOpcionesEnvio(idCotizacion)
      .then(({ opciones, cantidadEnvios }) => {
        if (!activo) return;
        setEnvio({ cargando: false, error: '', opciones, cantidad: cantidadEnvios || 1 });
        // Queda marcada la más barata; el comprador puede cambiarla
        setEmpresaId((id) => (opciones.some((o) => String(o.id) === id) ? id : opciones[0] ? String(opciones[0].id) : ''));
      })
      .catch((e) => activo && setEnvio({ cargando: false, error: e.message, opciones: [], cantidad: 1 }));
    return () => { activo = false; };
  }, [rut, idCotizacion, firmaPedido, intentoEnvio]);

  const requiereDespacho = articulos.some((i) => i.tipo === 'producto');
  const empresa = envio.opciones.find((o) => String(o.id) === empresaId);
  const costoEnvio = requiereDespacho ? empresa?.costo ?? 0 : 0;
  // El envío se suma al neto y paga IVA junto con el resto (igual que lo cobra la API)
  const { neto } = calcularTotales(articulos);
  const iva = Math.round((neto + costoEnvio) * IVA);
  const total = neto + costoEnvio + iva;

  const sinPrecio = articulos.some((i) => i.precio == null);
  const pagoValido = medio === 'Tarjeta' ? /^[1-9]\d{3}$/.test(ultimos4) : /^[1-9]\d{3,8}$/.test(codigo);
  const puedePagar = articulos.length > 0 && !pagando && !sinPrecio && pagoValido && !errorCotizacion
    && (!requiereDespacho || (direccionId !== '' && !envio.cargando && !envio.error && Boolean(empresa)));

  const pendiente = !articulos.length ? '' : sinPrecio ? 'Hay un servicio sin precio definido. Quítalo o pide una cotización.'
    : requiereDespacho && direcciones && !direccionId ? 'Agrega una dirección de entrega para continuar.'
      : !pagoValido ? (medio === 'Tarjeta' ? 'Ingresa los últimos 4 dígitos de la tarjeta.' : 'Ingresa el código de la transferencia (4 a 9 dígitos).')
        : '';

  const pagar = async () => {
    setPagando(true);
    setError('');
    try {
      // Pago simulado: no hay pasarela, solo se registra el medio de pago y su referencia
      const respuesta = await crearVenta({
        mediopago: medio,
        ult4digitostarjeta: medio === 'Tarjeta' ? Number(ultimos4) : null,
        codigotransferencia: medio === 'Transferencia' ? Number(codigo) : null,
        requieredespacho: requiereDespacho,
        id_direccion: requiereDespacho ? Number(direccionId) : null,
        id_empresad: requiereDespacho ? Number(empresaId) : null,
        nota: null,
        id_cotizacion: idCotizacion ? Number(idCotizacion) : null,
      });
      const ordenes = respuesta?.ventas?.length ?? 1;
      showToast(
        cotizacion?.status === 'Respondida' ? 'Cotización aceptada y compra realizada correctamente'
          : ordenes > 1 ? `Compra realizada. Se generaron ${ordenes} órdenes (una por vendedor).`
            : 'Compra realizada correctamente'
      );
      onSuccess?.();
      refreshUserData(); // la API ya vació el carrito
    } catch (e) {
      setError(e.message);
      setPagando(false);
    }
  };

  const empresasVisibles = (() => {
    if (verTodas || envio.opciones.length <= LIMITE_EMPRESAS) return envio.opciones;
    const primeras = envio.opciones.slice(0, LIMITE_EMPRESAS);
    return empresa && !primeras.includes(empresa) ? [...primeras, empresa] : primeras;
  })();

  const cargandoCompra = !authReady || (idCotizacion && user && !cotizacion && !errorCotizacion);
  const listo = user && !cargandoCompra && !errorCotizacion && articulos.length > 0;

  return (
    <KeyboardAvoidingView style={adminStyles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <HomeHeader
        roundedSearch
        searchValue={busqueda}
        onSearchChange={setBusqueda}
        onSearchSubmit={() => onSearchCatalog?.(busqueda.trim() ? { q: busqueda.trim() } : {})}
        unreadCount={unreadNotificationsCount}
      />
      <ScrollView style={styles.flex} contentContainerStyle={adminStyles.content} keyboardShouldPersistTaps="handled">
        <BackLink label={idCotizacion ? 'Volver a la cotización' : 'Volver al carrito'} onPress={pagando ? undefined : onBack} />
        <Text style={adminStyles.title}>Confirmar compra</Text>
        <Text style={adminStyles.subtitle}>Revisa tus artículos, el despacho y el pago.</Text>

        {cargandoCompra ? (
          <StateBox cargando detalle="Cargando tu compra..." />
        ) : !user ? (
          <View style={styles.center}>
            <StateBox detalle="Inicia sesión para confirmar tu compra." />
            <TouchableOpacity style={styles.payButton} onPress={onNavigateAuth}><Text style={styles.payText}>Iniciar sesión</Text></TouchableOpacity>
          </View>
        ) : errorCotizacion ? (
          <StateBox titulo="No se puede comprar con esta cotización" detalle={errorCotizacion} onRetry={cargarCotizacion} />
        ) : articulos.length === 0 ? (
          <StateBox detalle="Tu carrito está vacío." />
        ) : (
          <>
            {cotizacion && (
              <Text style={[adminStyles.muted, { marginBottom: 10 }]}>
                {cotizacion.status === 'Respondida'
                  ? `Al pagar aceptas la cotización #${cotizacion.id} y compras a los precios acordados.`
                  : `Compra con la cotización #${cotizacion.id}: pagas los precios acordados con el vendedor.`}
              </Text>
            )}

            <Tarjeta icono="bag-outline" titulo="Tu pedido" extra={`${articulos.length} ${articulos.length === 1 ? 'artículo' : 'artículos'}`}>
              {articulos.map((i, n) => (
                <View key={i.clave} style={[styles.item, n > 0 && styles.divider]}>
                  <View style={styles.imageBox}>
                    {i.imagenUrl
                      ? <Image source={{ uri: i.imagenUrl }} style={styles.image} resizeMode="contain" />
                      : <Ionicons name={i.tipo === 'servicio' ? 'construct-outline' : 'cube-outline'} size={24} color={COLORS.textTertiary} />}
                  </View>
                  <View style={styles.flex}>
                    <Text style={styles.optionTitle}>{i.nombre}</Text>
                    {i.vendedor ? <Text style={adminStyles.muted}>{i.vendedor}</Text> : null}
                    <Text style={adminStyles.muted}>Cantidad: {i.cantidad}</Text>
                  </View>
                  <Text style={styles.optionPrice}>{i.precio == null ? '—' : formatoCLP(i.precio * i.cantidad)}</Text>
                </View>
              ))}
            </Tarjeta>

            {!requiereDespacho ? (
              <Tarjeta icono="information-circle-outline" titulo="Sin despacho">
                <Text style={adminStyles.muted}>Tu compra solo tiene servicios, así que no necesitas una dirección de entrega.</Text>
              </Tarjeta>
            ) : (
              <>
                <Tarjeta icono="location-outline" titulo="Enviar a">
                  {direcciones === null ? (
                    <Text style={adminStyles.muted}>Cargando tus direcciones...</Text>
                  ) : errorDirecciones ? (
                    <TouchableOpacity onPress={cargarDirecciones}><Text style={styles.error}>{errorDirecciones} Toca para reintentar.</Text></TouchableOpacity>
                  ) : direcciones.length === 0 ? (
                    <Text style={styles.error}>No tienes direcciones guardadas. Agrega una para recibir tu pedido.</Text>
                  ) : direcciones.map((d) => {
                    const linea = [`${d.calle} ${d.numero}`, d.pasaje && `pasaje ${d.pasaje}`, d.sector, d.comuna].filter(Boolean).join(', ');
                    return (
                      <Opcion
                        key={d.id}
                        activa={String(d.id) === direccionId}
                        titulo={d.descripcion || linea}
                        detalle={d.descripcion ? linea : ''}
                        onPress={() => setDireccionId(String(d.id))}
                      />
                    );
                  })}
                  <TouchableOpacity style={styles.outline} onPress={onManageAddresses}>
                    <Text style={styles.outlineText}>Administrar direcciones</Text>
                  </TouchableOpacity>
                </Tarjeta>

                <Tarjeta icono="car-outline" titulo="Empresa de despacho">
                  {envio.cantidad > 1 && (
                    <Text style={styles.notice}>
                      Tu compra incluye productos de {envio.cantidad} vendedores. Se generará una orden y un envío por cada uno; los precios ya son la suma total.
                    </Text>
                  )}
                  {envio.cargando ? (
                    <Text style={adminStyles.muted}>Buscando empresas que puedan llevar tu pedido...</Text>
                  ) : envio.error ? (
                    <TouchableOpacity onPress={() => setIntentoEnvio((n) => n + 1)}><Text style={styles.error}>{envio.error} Toca para reintentar.</Text></TouchableOpacity>
                  ) : envio.opciones.length === 0 ? (
                    <Text style={styles.error}>Ninguna empresa puede transportar este pedido por su peso o tamaño. Prueba con menos unidades o compra por separado.</Text>
                  ) : empresasVisibles.map((o) => (
                    <Opcion
                      key={o.id}
                      activa={String(o.id) === empresaId}
                      titulo={o.nombre}
                      detalle={[
                        o.dias != null && `Llega en ${o.dias} ${o.dias === 1 ? 'día' : 'días'} aprox.`,
                        o.detalleVendedores.length > 1 && o.detalleVendedores.map((v) => `${v.nombre}: ${formatoCLP(v.costo)}`).join(' · '),
                      ].filter(Boolean).join('\n')}
                      precio={formatoCLP(o.costo)}
                      onPress={() => setEmpresaId(String(o.id))}
                    />
                  ))}
                  {envio.opciones.length > LIMITE_EMPRESAS && (
                    <TouchableOpacity style={styles.outline} onPress={() => setVerTodas((v) => !v)}>
                      <Text style={styles.outlineText}>{verTodas ? 'Ver menos' : `Ver todas (${envio.opciones.length})`}</Text>
                    </TouchableOpacity>
                  )}
                </Tarjeta>
              </>
            )}

            <Tarjeta icono="receipt-outline" titulo="Resumen del pedido">
              <Fila etiqueta="Subtotal (neto)" valor={formatoCLP(neto)} />
              {requiereDespacho && <Fila etiqueta="Envío" valor={formatoCLP(costoEnvio)} />}
              <Fila etiqueta="IVA (19%)" valor={formatoCLP(iva)} />
              <View style={styles.divider} />
              <Fila etiqueta="Total a pagar" valor={formatoCLP(total)} fuerte />
            </Tarjeta>

            <Tarjeta icono="card-outline" titulo="Medio de pago">
              <View style={styles.methods}>
                {MEDIOS.map((m) => (
                  <TouchableOpacity key={m} style={[styles.method, medio === m && styles.optionActive]} onPress={() => setMedio(m)} accessibilityRole="radio" accessibilityState={{ checked: medio === m }}>
                    <Text style={styles.optionTitle}>{m}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <Text style={adminStyles.muted}>{medio === 'Tarjeta' ? 'Últimos 4 dígitos de la tarjeta' : 'Código de la transferencia'}</Text>
              <TextInput
                key={medio}
                style={styles.input}
                value={medio === 'Tarjeta' ? ultimos4 : codigo}
                onChangeText={(t) => (medio === 'Tarjeta' ? setUltimos4 : setCodigo)(t.replace(/\D/g, ''))}
                keyboardType="number-pad"
                maxLength={medio === 'Tarjeta' ? 4 : 9}
                placeholder={medio === 'Tarjeta' ? '4521' : 'Ej: 48210934'}
                placeholderTextColor={COLORS.textTertiary}
              />
            </Tarjeta>
          </>
        )}
      </ScrollView>

      {listo && (
        <View style={styles.footer}>
          {error || pendiente ? <Text style={error ? styles.error : styles.hint}>{error || pendiente}</Text> : null}
          <View style={styles.footerRow}>
            <View>
              <Text style={adminStyles.muted}>Total a pagar</Text>
              <Text style={styles.footerTotal}>{formatoCLP(total)}</Text>
            </View>
            <TouchableOpacity style={[styles.payButton, !puedePagar && styles.disabled]} disabled={!puedePagar} onPress={pagar} accessibilityRole="button">
              <Text style={styles.payText}>{pagando ? 'Procesando...' : `Pagar ${formatoCLP(total)}`}</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { alignItems: 'stretch', gap: 12 },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  cardTitle: { flex: 1, fontSize: 14.5, fontWeight: '800', color: COLORS.textPrimary },
  item: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },
  imageBox: { width: 56, height: 56, borderRadius: 8, backgroundColor: COLORS.surfaceMuted, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  image: { width: '100%', height: '100%' },
  divider: { borderTopWidth: 1, borderTopColor: COLORS.border },
  option: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderColor: COLORS.border, borderRadius: 9, padding: 11, marginBottom: 8 },
  optionActive: { borderColor: COLORS.primary, backgroundColor: '#FEF5F4' },
  optionTitle: { fontSize: 13.5, fontWeight: '700', color: COLORS.textPrimary },
  optionPrice: { fontSize: 13.5, fontWeight: '800', color: COLORS.textPrimary },
  outline: { borderWidth: 1, borderColor: COLORS.border, borderRadius: 9, paddingVertical: 11, alignItems: 'center' },
  outlineText: { color: COLORS.primary, fontSize: 13, fontWeight: '700' },
  notice: { fontSize: 12, color: '#7A271A', backgroundColor: '#FEF5F4', borderWidth: 1, borderColor: '#F3D1CE', borderRadius: 8, padding: 10, marginBottom: 8 },
  error: { fontSize: 12.5, color: COLORS.primaryDark, marginBottom: 8 },
  hint: { fontSize: 12, color: COLORS.textSecondary, marginBottom: 8 },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5 },
  rowText: { fontSize: 13.5, color: COLORS.textPrimary },
  strong: { fontSize: 15.5, fontWeight: '800' },
  methods: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  method: { borderWidth: 1, borderColor: COLORS.border, borderRadius: 8, paddingHorizontal: 16, paddingVertical: 9 },
  input: { borderWidth: 1, borderColor: COLORS.border, borderRadius: 8, paddingHorizontal: 12, height: 44, marginTop: 6, fontSize: 14, color: COLORS.textPrimary },
  footer: { backgroundColor: COLORS.white, borderTopWidth: 1, borderTopColor: COLORS.border, paddingHorizontal: 14, paddingVertical: 11 },
  footerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  footerTotal: { fontSize: 19, fontWeight: '800', color: COLORS.textPrimary },
  payButton: { minHeight: 46, paddingHorizontal: 22, borderRadius: 9, backgroundColor: '#C62026', alignItems: 'center', justifyContent: 'center' },
  payText: { color: COLORS.white, fontSize: 14, fontWeight: '800' },
  disabled: { opacity: 0.45 },
});
