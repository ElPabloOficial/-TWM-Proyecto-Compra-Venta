import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from '../context/StoreContext';
import { formatearRut, isValidRut } from '../services/format';
import RegisterScreen from './RegisterScreen';
import { COLORS } from '../theme/colors';

export default function ProfileScreen({ onGoHome, onBack }) {
  const insets = useSafeAreaInsets();
  const {
    user,
    cartCount,
    favoriteKeys,
    unreadNotificationsCount,
    login,
    logout,
    showToast,
  } = useStore();

  const [mostrarRegistro, setMostrarRegistro] = useState(false);
  const [rut, setRut] = useState('');
  const [clave, setClave] = useState('');
  const [mostrarClave, setMostrarClave] = useState(false);
  const [recordarme, setRecordarme] = useState(true);
  const [intentado, setIntentado] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');

  const rutInvalido = intentado && !isValidRut(rut);
  const claveVacia = intentado && !clave;

  // BACKEND: valida RUT (igual que LoginForm.jsx web) y envía credenciales a POST /api/usuarios/login
  const handleLogin = async () => {
    setIntentado(true);
    setError('');

    if (!isValidRut(rut) || !clave) {
      return;
    }

    setEnviando(true);
    try {
      await login(rut, clave, recordarme);
      setClave('');
      setIntentado(false);
      onGoHome?.();
    } catch (e) {
      setError(e?.message ?? 'No se pudo iniciar sesión.');
    } finally {
      setEnviando(false);
    }
  };

  const handleForgotPassword = () => {
    showToast(
      'La recuperación de contraseña aún no está disponible en la API.',
      'info'
    );
  };

  const handleRegisterPress = () => {
    setMostrarRegistro(true);
  };

  if (mostrarRegistro) {
    return (
      <RegisterScreen
        onBackToLogin={() => setMostrarRegistro(false)}
        onCompleteNeedsProfile={() => setMostrarRegistro(false)}
      />
    );
  }

  return (
    <View style={styles.screen}>
      <View
        style={[
          styles.header,
          { paddingTop: Math.max(insets.top, 10) + 10 },
        ]}
      >
        {onBack && (
          <TouchableOpacity
            onPress={onBack}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            style={styles.backButton}
            accessibilityRole="button"
            accessibilityLabel="Volver"
          >
            <Ionicons name="arrow-back" size={22} color={COLORS.white} />
          </TouchableOpacity>
        )}
        <Text style={styles.headerTitle}>
          {user ? 'Mi perfil' : 'Ahorraton'}
        </Text>
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          {user ? (
            <View style={styles.box}>
              <Text style={styles.userName}>{user.name}</Text>
              <Text style={styles.userSub}>
                {user.rut} · {user.tipousuario}
              </Text>

              <View style={styles.statsRow}>
                <View style={styles.statItem}>
                  <Text style={styles.statNumber}>{cartCount}</Text>
                  <Text style={styles.statLabel}>Carrito</Text>
                </View>
                <View style={[styles.statItem, styles.statDivider]}>
                  <Text style={styles.statNumber}>{favoriteKeys.length}</Text>
                  <Text style={styles.statLabel}>Favoritos</Text>
                </View>
                <View style={styles.statItem}>
                  <Text style={styles.statNumber}>{unreadNotificationsCount}</Text>
                  <Text style={styles.statLabel}>Alertas</Text>
                </View>
              </View>

              <TouchableOpacity
                activeOpacity={0.8}
                style={styles.primaryButton}
                onPress={onGoHome}
              >
                <Text style={styles.primaryButtonText}>Ir a Inicio</Text>
              </TouchableOpacity>

              {/* BACKEND: POST /api/usuarios/logout */}
              <TouchableOpacity
                activeOpacity={0.8}
                style={styles.secondaryButton}
                onPress={logout}
              >
                <Text style={styles.secondaryButtonText}>Cerrar sesión</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View>
              <Text style={styles.pageHeading}>Inicio de sesión</Text>

              <View style={styles.card}>
                <Text style={styles.label}>RUT</Text>
                <TextInput
                  style={[styles.input, rutInvalido && styles.inputError]}
                  value={rut}
                  onChangeText={(text) => {
                    setRut(formatearRut(text));
                    if (error) setError('');
                  }}
                  placeholder="Ej.: 12.345.678-5"
                  placeholderTextColor={COLORS.textTertiary}
                  autoCapitalize="characters"
                  autoCorrect={false}
                  maxLength={12}
                  returnKeyType="next"
                />
                {rutInvalido && (
                  <Text style={styles.fieldError}>
                    Ingresa un RUT válido, por ejemplo 12.345.678-5.
                  </Text>
                )}

                <Text style={[styles.label, styles.labelSpacing]}>Contraseña</Text>
                <View style={[styles.passwordRow, claveVacia && styles.inputError]}>
                  <TextInput
                    style={styles.passwordInput}
                    value={clave}
                    onChangeText={(text) => {
                      setClave(text);
                      if (error) setError('');
                    }}
                    placeholder=""
                    placeholderTextColor={COLORS.textTertiary}
                    secureTextEntry={!mostrarClave}
                    autoCapitalize="none"
                    autoCorrect={false}
                    returnKeyType="done"
                    onSubmitEditing={handleLogin}
                  />
                  <TouchableOpacity
                    onPress={() => setMostrarClave((v) => !v)}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    accessibilityRole="button"
                    accessibilityLabel={
                      mostrarClave ? 'Ocultar contraseña' : 'Mostrar contraseña'
                    }
                  >
                    <Ionicons
                      name={mostrarClave ? 'eye-outline' : 'eye-off-outline'}
                      size={20}
                      color={COLORS.textPrimary}
                    />
                  </TouchableOpacity>
                </View>
                {claveVacia && (
                  <Text style={styles.fieldError}>Ingresa tu contraseña.</Text>
                )}

                {/* Fila: Recuérdame + ¿Olvidaste tu contraseña? */}
                <View style={styles.optionsRow}>
                  <TouchableOpacity
                    activeOpacity={0.7}
                    style={styles.rememberWrap}
                    onPress={() => setRecordarme((v) => !v)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: recordarme }}
                    accessibilityLabel="Recuérdame"
                  >
                    <View
                      style={[
                        styles.checkbox,
                        recordarme && styles.checkboxChecked,
                      ]}
                    >
                      {recordarme && (
                        <Ionicons name="checkmark" size={13} color={COLORS.white} />
                      )}
                    </View>
                    <Text style={styles.rememberText}>Recuérdame</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={handleForgotPassword}
                    accessibilityRole="button"
                  >
                    <Text style={styles.forgotText}>
                      ¿Olvidaste tu contraseña?
                    </Text>
                  </TouchableOpacity>
                </View>

                {error ? <Text style={styles.errorText}>{error}</Text> : null}

                <TouchableOpacity
                  activeOpacity={0.85}
                  style={[styles.loginButton, enviando && styles.buttonDisabled]}
                  onPress={handleLogin}
                  disabled={enviando}
                  accessibilityRole="button"
                >
                  {enviando ? (
                    <ActivityIndicator color={COLORS.white} />
                  ) : (
                    <Text style={styles.loginButtonText}>Ingresar</Text>
                  )}
                </TouchableOpacity>
              </View>

              <View style={styles.registerRow}>
                <Text style={styles.registerText}>¿Aún no tienes cuenta? </Text>
                <TouchableOpacity
                  activeOpacity={0.7}
                  onPress={handleRegisterPress}
                  accessibilityRole="button"
                >
                  <Text style={styles.registerLink}>Regístrate</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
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
  header: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 14,
    paddingBottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  backButton: {
    padding: 2,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.white,
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 22,
    paddingBottom: 28,
  },
  pageHeading: {
    fontSize: 28,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 16,
    letterSpacing: -0.3,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 18,
  },
  box: {
    backgroundColor: COLORS.surface,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
  },
  label: {
    fontSize: 13.5,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: 6,
  },
  labelSpacing: {
    marginTop: 14,
  },
  input: {
    height: 46,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    backgroundColor: COLORS.white,
    paddingHorizontal: 14,
    fontSize: 15,
    color: COLORS.textPrimary,
  },
  passwordRow: {
    height: 46,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    backgroundColor: COLORS.white,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
  },
  inputError: {
    borderColor: COLORS.primaryDark,
  },
  passwordInput: {
    flex: 1,
    fontSize: 15,
    color: COLORS.textPrimary,
    paddingVertical: 0,
    paddingRight: 10,
  },
  fieldError: {
    fontSize: 12,
    color: COLORS.primaryDark,
    marginTop: 5,
  },
  optionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 16,
    marginBottom: 18,
    gap: 8,
    flexWrap: 'wrap',
  },
  rememberWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  checkbox: {
    width: 18,
    height: 18,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: '#9CA3AF',
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: {
    backgroundColor: COLORS.primaryDark,
    borderColor: COLORS.primaryDark,
  },
  rememberText: {
    fontSize: 13.5,
    color: COLORS.textSecondary,
  },
  forgotText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.primaryDark,
  },
  errorText: {
    fontSize: 12.5,
    fontWeight: '500',
    color: COLORS.primaryDark,
    marginBottom: 12,
  },
  loginButton: {
    backgroundColor: COLORS.primaryDark,
    height: 46,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  loginButtonText: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: '600',
  },
  registerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 22,
  },
  registerText: {
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  registerLink: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  primaryButton: {
    backgroundColor: COLORS.primary,
    height: 42,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  primaryButtonText: {
    color: COLORS.white,
    fontSize: 14.5,
    fontWeight: '600',
  },
  secondaryButton: {
    marginTop: 10,
    height: 42,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.accent,
  },
  userName: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  userSub: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 2,
    marginBottom: 14,
  },
  statsRow: {
    flexDirection: 'row',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.border,
    paddingVertical: 12,
    marginBottom: 16,
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
  },
  statDivider: {
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderRightWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.border,
  },
  statNumber: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  statLabel: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
});
