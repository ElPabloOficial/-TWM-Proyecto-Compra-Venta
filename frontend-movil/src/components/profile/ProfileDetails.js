import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView,
  StyleSheet, Text, TouchableOpacity, View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useStore } from '../../context/StoreContext';
import { COLORS as C } from '../../theme/colors';
import { formatearRut } from '../../services/format';
import { hoyISO, soloCorreo, soloLetras } from '../../services/validaciones';
import {
  datosPersonales, fechaLocal, guardarPerfil, obtenerPerfil, prepararPerfil,
} from '../../services/profileService';
import DatePickerField from '../DatePickerField';
import HomeHeader from '../HomeHeader';
import AccountDialog from './AccountDialog';
import { Button, Field, Option, Phones, s } from './ProfileFields';

function AccountType({ perfil, open }) {
  const tipo = perfil.tipousuario.trim().toLowerCase();
  const empresas = perfil.empresas ?? (perfil.empresa ? [perfil.empresa] : []);
  const seller = tipo === 'vendedor' || tipo === 'ambos';
  return (
    <View style={[styles.card, s.stack]}>
      <Text style={s.section}>Tipo de cuenta</Text>
      <View style={s.row}>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>
            {seller ? 'Vendedor activo' : tipo === 'cliente' ? 'Cliente activo' : 'Administrador'}
          </Text>
        </View>
        {tipo === 'cliente' && (
          <TouchableOpacity style={styles.seller} accessibilityRole="button" onPress={() => open('vendedor')}>
            <Text style={s.action}>Ser vendedor</Text>
          </TouchableOpacity>
        )}
      </View>
      {seller && (
        <>
          <Text style={s.hint}>Puedes comprar y vender con esta cuenta.</Text>
          {empresas.map((empresa, index) => (
            <View key={empresa.rut} style={styles.divider}>
              <Text style={s.section}>{empresa.nombre}</Text>
              <Text style={s.hint}>{formatearRut(empresa.rut)}</Text>
              {index === 0 && <Option label="Editar empresa principal" onPress={() => open('editar', empresa)} />}
              <Option label="Desvincular empresa" onPress={() => open('quitar', empresa)} />
            </View>
          ))}
          <Button onPress={() => open('agregar')}>Agregar empresa</Button>
        </>
      )}
    </View>
  );
}

function Identity({ perfil }) {
  const initials = perfil.nombre.trim().split(/\s+/).slice(0, 2).map((n) => n[0]).join('').toUpperCase();
  const since = perfil.fechacreacion && new Date(perfil.fechacreacion.slice(0, 10) + 'T12:00:00')
    .toLocaleDateString('es-CL', { month: 'long', year: 'numeric' });
  return (
    <View style={styles.heading}>
      <View style={styles.avatar}><Text style={styles.initials}>{initials}</Text></View>
      <View style={s.flex}>
        <Text style={s.section}>{perfil.nombre}</Text>
        {!!since && <Text style={s.hint}>Miembro desde {since}</Text>}
      </View>
    </View>
  );
}

export default function ProfileDetails({ onBack, onGoHome, onAddresses, onNotifications, onSearchCatalog }) {
  const { logout, actualizarSesionPerfil, unreadNotificationsCount, showToast } = useStore();
  const [search, setSearch] = useState('');
  const [perfil, setPerfil] = useState(null);
  const [form, setForm] = useState(null);
  const [error, setError] = useState('');
  const [intento, setIntento] = useState(0);
  const [busy, setBusy] = useState(false);
  const [dialog, setDialog] = useState(null);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    let active = true;
    setError('');
    obtenerPerfil().then((data) => {
      if (!active) return;
      setForm(datosPersonales(data));
      setPerfil(data);
    }).catch((e) => {
      if (active) setError(e.message || 'No se pudo cargar tu perfil.');
    });
    return () => { active = false; };
  }, [intento]);

  const dirty = perfil && JSON.stringify(form) !== JSON.stringify(datosPersonales(perfil));
  const count = perfil?.cantidadDirecciones ?? 0;
  const discounts = perfil?.descuentos ?? [];
  const set = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  function proceed(action) {
    if (busy) return;
    if (dirty) return showToast('Guarda o cancela tus cambios primero.', 'info');
    action?.();
  }

  function open(mode, empresa) {
    proceed(() => setDialog({ mode, empresa }));
  }

  async function done(message, next, token, toastType = 'success') {
    if (next) {
      setPerfil(next);
      setForm(datosPersonales(next));
      try {
        await actualizarSesionPerfil(next, token);
      } catch {
        setDialog(null);
        showToast('Cambios guardados. Vuelve a iniciar sesión para actualizar los datos en este equipo.', 'success');
        return;
      }
    }
    setDialog(null);
    showToast(message, toastType);
  }

  async function save() {
    if (busy) return;
    if (!dirty) return showToast('No hay cambios pendientes.', 'info');
    setBusy(true);
    try {
      const next = await guardarPerfil(prepararPerfil(form, perfil));
      await done('Perfil actualizado', next);
    } catch (e) {
      showToast(e.message || 'No se pudo guardar tu perfil.', 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <HomeHeader searchValue={search} onSearchChange={setSearch}
        onSearchSubmit={() => proceed(() => onSearchCatalog?.(search.trim() ? { q: search.trim() } : {}))}
        onNotificationsPress={() => proceed(onNotifications)} unreadCount={unreadNotificationsCount} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.heading}>
          <TouchableOpacity style={styles.back} onPress={() => proceed(onBack)}
            hitSlop={5} accessibilityLabel="Volver" accessibilityRole="button">
            <Ionicons name="arrow-back" size={20} color={C.textPrimary} />
          </TouchableOpacity>
          <View style={s.flex}>
            <Text style={styles.title}>Mi perfil</Text>
            <Text style={s.hint}>Configura tu cuenta y tus datos personales</Text>
          </View>
        </View>
        {!perfil && (error ? (
          <View style={[styles.card, s.stack]}>
            <Text style={s.action}>{error}</Text>
            <Button onPress={() => setIntento((v) => v + 1)}>Reintentar</Button>
          </View>
        ) : <ActivityIndicator color={C.primary} accessibilityLabel="Cargando perfil" />)}
        {perfil && (
          <>
            <View style={[styles.card, s.stack]} pointerEvents={busy ? 'none' : 'auto'}>
              <Identity perfil={perfil} />
              <Field label="Nombre completo" value={form.nombre} autoCapitalize="words"
                onChangeText={(v) => set('nombre', soloLetras(v))} />
              <View style={s.row}>
                <Field label="RUT" value={formatearRut(perfil.rut)} editable={false} />
                <View style={s.flex}>
                  <Text style={styles.dateLabel}>Fecha de nacimiento</Text>
                  <DatePickerField
                    value={form.fecha}
                    onChange={(v) => set('fecha', v)}
                    title="Fecha de nacimiento"
                    placeholder="dd/mm/aaaa"
                    minDate="1940-01-01"
                    maxDate={hoyISO()}
                  />
                </View>
              </View>
              <Field label="Correo electrónico" value={form.correo} keyboardType="email-address"
                autoCapitalize="none" autoCorrect={false} onChangeText={(v) => set('correo', soloCorreo(v))} />
              <Phones values={form.telefonos} onChange={(v) => set('telefonos', v)} />
            </View>
            <AccountType perfil={perfil} open={open} />
            <View style={[styles.card, styles.options]}>
              <Option label="Mis direcciones" hint={count + (count === 1 ? ' guardada' : ' guardadas')}
                onPress={() => proceed(onAddresses)} />
              <View style={styles.line} />
              <Option label="Mis descuentos" open={expanded} onPress={() => setExpanded(!expanded)}
                hint={discounts.length + (discounts.length === 1 ? ' activo' : ' activos')} />
              {expanded && (
                <View style={styles.discounts}>
                  {!discounts.length && <Text style={s.hint}>No tienes descuentos vigentes.</Text>}
                  {discounts.map((d, i) => (
                    <View key={i}>
                      <Text style={s.section}>{d.nombre}</Text>
                      <Text style={s.hint}>{d.descripcion}</Text>
                      {!!d.vence && <Text style={s.hint}>Vence el {fechaLocal(d.vence)}</Text>}
                    </View>
                  ))}
                </View>
              )}
              <View style={styles.line} />
              <Option label="Cambiar contraseña" onPress={() => open('clave')} />
            </View>
            <View style={s.row}>
              <Button disabled={busy} onPress={() => dirty ? setForm(datosPersonales(perfil)) : onBack?.()}>
                Cancelar
              </Button>
              <Button primary disabled={busy} onPress={save}>{busy ? 'Guardando…' : 'Guardar cambios'}</Button>
            </View>
          </>
        )}
        <TouchableOpacity accessibilityRole="button" style={styles.logout}
          onPress={() => proceed(async () => { await logout(); onGoHome?.(); })}>
          <Text style={s.action}>Cerrar sesión</Text>
        </TouchableOpacity>
      </ScrollView>
      {dialog && <AccountDialog {...dialog} onClose={() => setDialog(null)} onDone={done} />}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F7F7F9' },
  content: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 24, gap: 10 },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { fontWeight: '700', fontSize: 21, color: C.textPrimary },
  back: {
    width: 38, height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center',
    backgroundColor: C.white, borderWidth: 1, borderColor: C.border,
  },
  card: { borderRadius: 14, backgroundColor: C.white, borderColor: C.border, borderWidth: 1, padding: 14 },
  avatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: C.accentSoft, justifyContent: 'center', alignItems: 'center' },
  initials: { fontSize: 16, fontWeight: '700', color: C.primaryDark },
  badge: { flex: 1, minHeight: 38, borderRadius: 20, backgroundColor: C.primary, alignItems: 'center', justifyContent: 'center' },
  badgeText: { color: C.white, fontWeight: '700', fontSize: 13 },
  seller: { flex: 1, minHeight: 38, borderRadius: 20, borderWidth: 1, borderColor: C.primary, alignItems: 'center', justifyContent: 'center' },
  options: { paddingVertical: 1 },
  divider: { borderTopWidth: 1, borderColor: C.border, paddingTop: 10 },
  line: { height: 1, backgroundColor: C.border },
  discounts: { gap: 8, paddingBottom: 10 },
  dateLabel: { color: C.textPrimary, fontSize: 13, fontWeight: '600', marginBottom: 4 },
  logout: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});
