import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView, Modal, Platform, ScrollView, StyleSheet, Switch, Text, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS as C } from '../../theme/colors';
import { formatearRut } from '../../services/format';
import { soloDigitos } from '../../services/validaciones';
import { obtenerComunas } from '../../services/addressService';
import {
  activarVendedor, agregarEmpresa, cambiarClave, datosEmpresa, guardarPerfil,
  prepararEmpresa, quitarEmpresa, validarClave,
} from '../../services/profileService';
import SelectPicker from '../SelectPicker';
import { Button, Field, Phones, s } from './ProfileFields';

const titles = {
  clave: 'Cambiar contraseña',
  vendedor: 'Ser vendedor',
  agregar: 'Agregar empresa',
  editar: 'Editar empresa principal',
  quitar: 'Desvincular empresa',
};

function CompanyFields({ form, set, editing }) {
  const [comunas, setComunas] = useState([]);
  const [intento, setIntento] = useState(0);
  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    setError(false);
    obtenerComunas().then((items) => {
      if (active) setComunas(items.map((c) => ({ id: c.id, nombre: c.nombre + ' · ' + c.region })));
    }).catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, [intento]);

  return (
    <View style={s.stack}>
      <Field label="RUT de empresa" value={form.rut} editable={!editing}
        onChangeText={(v) => set('rut', formatearRut(v))} autoCapitalize="characters" />
      <Field label="Nombre de empresa" value={form.nombre} onChangeText={(v) => set('nombre', v)} />
      <Field label="Giro comercial" value={form.giro} onChangeText={(v) => set('giro', v)} />
      <Field label="Página web" value={form.paginaweb} onChangeText={(v) => set('paginaweb', v)}
        autoCapitalize="none" keyboardType="url" placeholder="https://" />
      <Phones values={form.telefonos} onChange={(v) => set('telefonos', v)} />
      <Text style={s.section}>Dirección del local (opcional)</Text>
      <View style={s.row}>
        <Field label="Calle" value={form.calle} onChangeText={(v) => set('calle', v)} />
        <Field label="Número" value={form.numero} keyboardType="number-pad"
          onChangeText={(v) => set('numero', soloDigitos(v, 8))} />
      </View>
      <SelectPicker title="Comuna del local" value={form.id_comuna} options={comunas}
        placeholder={comunas.length ? 'Seleccionar comuna' : 'Comunas no disponibles'}
        disabled={!comunas.length} onSelect={(v) => set('id_comuna', v)} />
      {error && <Button onPress={() => setIntento((v) => v + 1)}>Reintentar carga de comunas</Button>}
      <View style={s.row}>
        <Field label="Pasaje" value={form.pasaje} onChangeText={(v) => set('pasaje', v)} />
        <Field label="Sector" value={form.sector} onChangeText={(v) => set('sector', v)} />
      </View>
      <Field label="Referencia" value={form.descripcion} onChangeText={(v) => set('descripcion', v)} />
    </View>
  );
}

export default function AccountDialog({ mode, empresa, onClose, onDone }) {
  const insets = useSafeAreaInsets();
  const [conEmpresa, setConEmpresa] = useState(mode !== 'vendedor');
  const [form, setForm] = useState(() => mode === 'clave'
    ? { actual: '', nueva: '', repetir: '' } : datosEmpresa(empresa));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  async function confirm() {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      if (mode === 'clave') {
        validarClave(form);
        await cambiarClave(form.actual, form.nueva);
        await onDone('Contraseña actualizada');
      } else if (mode === 'quitar') {
        await onDone('Empresa desvinculada', await quitarEmpresa(empresa.rut), undefined, 'delete');
      } else {
        const body = conEmpresa ? prepararEmpresa(form, mode === 'editar') : {};
        if (mode === 'vendedor') {
          const result = await activarVendedor(body);
          await onDone('Tu cuenta ahora es de vendedor', result.perfil, result.token);
        } else if (mode === 'editar') {
          await onDone('Empresa actualizada', await guardarPerfil({ empresa: body }));
        } else {
          await onDone('Empresa agregada', await agregarEmpresa(body));
        }
      }
    } catch (e) {
      setError(e.message || 'No se pudieron guardar los cambios.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal transparent animationType="slide" onRequestClose={() => !busy && onClose()}>
      <KeyboardAvoidingView style={[styles.backdrop, { paddingTop: insets.top + 18 }]}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={[styles.sheet, { paddingBottom: Math.max(Math.min(insets.bottom, 48), 16) }]}>
          <Text style={styles.title}>{titles[mode]}</Text>
          <ScrollView style={styles.scroll} keyboardShouldPersistTaps="handled">
            <View style={s.stack} pointerEvents={busy ? 'none' : 'auto'}>
              {mode === 'clave' ? (
                <>
                  <Field label="Contraseña actual" value={form.actual} secureTextEntry autoCapitalize="none"
                    autoComplete="current-password" onChangeText={(v) => set('actual', v)} />
                  <Field label="Nueva contraseña" value={form.nueva} secureTextEntry autoCapitalize="none"
                    autoComplete="new-password" onChangeText={(v) => set('nueva', v)} />
                  <Text style={s.hint}>Entre 8 y 72 caracteres sin espacios.</Text>
                  <Field label="Repite la nueva contraseña" value={form.repetir} secureTextEntry
                    autoCapitalize="none" onChangeText={(v) => set('repetir', v)} />
                </>
              ) : mode === 'quitar' ? (
                <Text style={s.hint}>
                  ¿Desvincular {empresa.nombre} de tu cuenta? Si nadie más la tiene vinculada, se eliminará la empresa.
                </Text>
              ) : (
                <>
                  {mode === 'vendedor' && (
                    <>
                      <Text style={s.hint}>
                        Al confirmar podrás vender y seguir comprando. Este cambio no se puede revertir desde la app.
                      </Text>
                      <View style={styles.toggle}>
                        <Text style={s.optionText}>Registrar una empresa</Text>
                        <Switch accessibilityLabel="Registrar una empresa" value={conEmpresa}
                          onValueChange={setConEmpresa} trackColor={{ true: C.primary }} />
                      </View>
                    </>
                  )}
                  {conEmpresa && <CompanyFields form={form} set={set} editing={mode === 'editar'} />}
                </>
              )}
            </View>
          </ScrollView>
          {!!error && <Text accessibilityRole="alert" style={s.action}>{error}</Text>}
          <View style={s.row}>
            <Button disabled={busy} onPress={onClose}>Cancelar</Button>
            <Button disabled={busy} primary onPress={confirm}>
              {busy ? 'Guardando…' : mode === 'vendedor' ? 'Activar cuenta de vendedor'
                : mode === 'quitar' ? 'Desvincular' : 'Guardar cambios'}
            </Button>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: { maxHeight: '100%', backgroundColor: C.white, padding: 18, gap: 14, borderTopLeftRadius: 20, borderTopRightRadius: 20 },
  title: { fontSize: 19, color: C.textPrimary, fontWeight: '700' },
  scroll: { flexGrow: 0, flexShrink: 1 },
  toggle: { flexDirection: 'row', alignItems: 'center' },
});
