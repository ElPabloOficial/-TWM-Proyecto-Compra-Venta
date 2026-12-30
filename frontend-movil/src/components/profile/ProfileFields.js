import React from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { telefonoADigitos } from '../../services/validaciones';
import { COLORS as C } from '../../theme/colors';

export function Field({ label, ...props }) {
  return (
    <View style={s.field}>
      <Text style={s.label}>{label}</Text>
      <TextInput
        style={[s.input, props.editable === false && s.readonly]}
        accessibilityLabel={label}
        placeholderTextColor={C.textTertiary}
        autoCorrect={false}
        maxLength={100}
        {...props}
      />
    </View>
  );
}

export function Phones({ values, onChange }) {
  return (
    <View style={s.stack}>
      {values.map((phone, index) => (
        <View key={index} style={s.row}>
          <Field
            label={index === 0 ? 'Teléfono de contacto' : 'Teléfono ' + (index + 1)}
            value={phone}
            placeholder="912345678"
            keyboardType="phone-pad"
            onChangeText={(text) => onChange(values.map((v, i) => i === index ? telefonoADigitos(text) : v))}
          />
          {values.length > 1 && (
            <TouchableOpacity
              style={s.phoneButton}
              accessibilityRole="button"
              accessibilityLabel={'Quitar teléfono ' + (index + 1)}
              onPress={() => onChange(values.filter((_, i) => i !== index))}
            >
              <Ionicons name="remove-circle-outline" size={21} color={C.primaryDark} />
            </TouchableOpacity>
          )}
          {index === values.length - 1 && values.length < 5 && (
            <TouchableOpacity style={s.phoneButton} accessibilityRole="button" onPress={() => onChange([...values, ''])}>
              <Text style={s.action}>+ Otro teléfono</Text>
            </TouchableOpacity>
          )}
        </View>
      ))}
    </View>
  );
}

export function Option({ label, hint, open, onPress }) {
  return (
    <TouchableOpacity accessibilityRole="button" onPress={onPress} style={s.option}>
      <Text style={s.optionText}>{label}</Text>
      {!!hint && <Text style={s.hint}>{hint}</Text>}
      <Ionicons name={open ? 'chevron-up' : 'chevron-forward'} size={16} color={C.textSecondary} />
    </TouchableOpacity>
  );
}

export function Button({ children, onPress, primary, disabled }) {
  return (
    <TouchableOpacity
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={[s.button, primary && s.primary, disabled && s.disabled]}
    >
      <Text style={[s.buttonText, primary && s.light]}>{children}</Text>
    </TouchableOpacity>
  );
}

export const s = StyleSheet.create({
  flex: { flex: 1 },
  field: { flexGrow: 1, flexShrink: 1, minWidth: 0 },
  stack: { gap: 10 },
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: 10 },
  label: { color: C.textSecondary, fontSize: 12, fontWeight: '500', marginBottom: 4 },
  input: {
    minHeight: 40, borderRadius: 8, borderColor: C.border, borderWidth: 1,
    paddingHorizontal: 10, paddingVertical: 8, fontSize: 14, color: C.textPrimary,
    backgroundColor: C.white,
  },
  readonly: { backgroundColor: C.surfaceMuted, color: C.textSecondary },
  phoneButton: { minHeight: 40, paddingHorizontal: 4, justifyContent: 'center' },
  action: { color: C.primaryDark, fontWeight: '600', fontSize: 13 },
  hint: { color: C.textSecondary, fontSize: 12.5, lineHeight: 18 },
  section: { fontSize: 15, fontWeight: '700', color: C.textPrimary },
  option: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 46, paddingVertical: 8 },
  optionText: { flex: 1, color: C.textPrimary, fontSize: 14, fontWeight: '600' },
  button: {
    minHeight: 44, justifyContent: 'center', alignItems: 'center',
    paddingVertical: 9, paddingHorizontal: 14, borderRadius: 9,
    backgroundColor: C.white, borderColor: C.border, borderWidth: 1,
  },
  primary: { flex: 1, backgroundColor: C.primary, borderColor: C.primary },
  buttonText: { fontWeight: '700', fontSize: 14, color: C.textPrimary, textAlign: 'center' },
  light: { color: C.white },
  disabled: { opacity: 0.6 },
});
