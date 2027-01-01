import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from '../context/StoreContext';
import useKeyboardVisible from '../hooks/useKeyboardVisible';
import { cargarRutRecordado } from '../services/authService';
import { formatearRut, isValidRut } from '../services/format';
import ProfileDetails from '../components/profile/ProfileDetails';
import RegisterScreen from './RegisterScreen';
import { COLORS } from '../theme/colors';

const LOGO = require('../../assets/logo.png');

export default function ProfileScreen({ onGoHome, onBack, onAddresses, onNotifications, onSearchCatalog }) {
  const insets = useSafeAreaInsets();
  const {
    user,
    login,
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
  const tecladoAbierto = useKeyboardVisible();

  // Carga el último RUT y la preferencia "Recuérdame" al abrir el login
  useEffect(() => {
    if (user) return undefined;
    let activo = true;
    cargarRutRecordado().then(({ remember, rut: rutGuardado }) => {
      if (!activo) return;
      setRecordarme(remember);
      if (remember && rutGuardado) {
        setRut((actual) => (actual ? actual : formatearRut(rutGuardado)));
      }
    });
    return () => {
      activo = false;
    };
  }, [user]);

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

  if (user) {
    return (
      <ProfileDetails
        key={user.rut}
        onBack={onBack}
        onGoHome={onGoHome}
        onAddresses={onAddresses}
        onNotifications={onNotifications}
        onSearchCatalog={onSearchCatalog}
      />
    );
  }

  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />
      <View
        style={[
          styles.topBar,
          { paddingTop: Math.max(insets.top, 10) + 4 },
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
            <Ionicons name="arrow-back" size={24} color={COLORS.textPrimary} />
          </TouchableOpacity>
        )}
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior="padding"
      >
        <ScrollView
          contentContainerStyle={[
            styles.content,
            tecladoAbierto && styles.contentKeyboardOpen,
          ]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.formWrap}>
            <View style={styles.brandBlock}>
              <Image source={LOGO} style={styles.loginLogo} resizeMode="contain" />
              <Text style={styles.pageHeading}>Ahorraton</Text>
              <Text style={styles.pageSubheading}>
                Ingresa tu RUT y contraseña
              </Text>
            </View>

            <View style={styles.formFields}>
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
                autoComplete="username"
                textContentType="username"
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
                  placeholder="Tu contraseña"
                  placeholderTextColor={COLORS.textTertiary}
                  secureTextEntry={!mostrarClave}
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="current-password"
                  textContentType="password"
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
                    color={COLORS.textSecondary}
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

              <TouchableOpacity
                activeOpacity={0.75}
                style={styles.createAccountButton}
                onPress={handleRegisterPress}
                accessibilityRole="button"
              >
                <Text style={styles.createAccountText}>Crear cuenta</Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.white,
  },
  flex: {
    flex: 1,
  },
  topBar: {
    paddingHorizontal: 14,
    paddingBottom: 6,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 22,
    paddingBottom: 32,
  },
  contentKeyboardOpen: {
    justifyContent: 'flex-start',
    paddingTop: 12,
    paddingBottom: 24,
  },
  formWrap: {
    width: '100%',
    maxWidth: 400,
    alignSelf: 'center',
  },
  brandBlock: {
    alignItems: 'center',
    marginBottom: 28,
  },
  loginLogo: {
    width: 68,
    height: 68,
    marginBottom: 10,
  },
  pageHeading: {
    fontSize: 24,
    fontWeight: '700',
    color: COLORS.textPrimary,
    textAlign: 'center',
    letterSpacing: -0.3,
  },
  pageSubheading: {
    fontSize: 14,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 4,
  },
  formFields: {
    width: '100%',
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
    height: 48,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    backgroundColor: COLORS.white,
    paddingHorizontal: 14,
    fontSize: 15,
    color: COLORS.textPrimary,
  },
  passwordRow: {
    height: 48,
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
    marginBottom: 22,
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
    height: 48,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  loginButtonText: {
    color: COLORS.white,
    fontSize: 15.5,
    fontWeight: '600',
  },
  createAccountButton: {
    height: 46,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
  },
  createAccountText: {
    color: COLORS.primaryDark,
    fontSize: 15,
    fontWeight: '600',
  },
});
