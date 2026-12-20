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
import { API_URL } from '../services/apiClient';
import { formatearRut } from '../services/format';
import { COLORS } from '../theme/colors';

interface ProfileScreenProps {
  onGoHome?: () => void;
  onBack?: () => void;
}

export default function ProfileScreen({ onGoHome, onBack }: ProfileScreenProps) {
  const insets = useSafeAreaInsets();
  const {
    user,
    cartCount,
    favoriteKeys,
    unreadNotificationsCount,
    login,
    logout,
  } = useStore();

  const [rut, setRut] = useState<string>('');
  const [clave, setClave] = useState<string>('');
  const [mostrarClave, setMostrarClave] = useState<boolean>(false);
  const [enviando, setEnviando] = useState<boolean>(false);
  const [error, setError] = useState<string>('');

  // BACKEND: envía credenciales a POST /api/usuarios/login mediante StoreContext.login
  const handleLogin = async () => {
    setError('');
    if (!rut.trim() || !clave.trim()) {
      setError('Ingresa tu RUT y contraseña.');
      return;
    }

    setEnviando(true);
    try {
      await login(rut, clave);
      setClave('');
      onGoHome?.();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'No se pudo iniciar sesión.');
    } finally {
      setEnviando(false);
    }
  };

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
          {user ? 'Mi perfil' : 'Iniciar sesión'}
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
            <View style={styles.box}>
              <Text style={styles.title}>Ingresa a tu cuenta</Text>
              <Text style={styles.subtitle}>
                Usa el mismo RUT y contraseña del sitio web.
              </Text>

              <Text style={styles.label}>RUT</Text>
              <TextInput
                style={styles.input}
                value={rut}
                onChangeText={(text) => setRut(formatearRut(text))}
                placeholder="12.345.678-9"
                placeholderTextColor={COLORS.textTertiary}
                autoCapitalize="characters"
                autoCorrect={false}
                maxLength={12}
              />

              <Text style={styles.label}>Contraseña</Text>
              <View style={styles.passwordRow}>
                <TextInput
                  style={styles.passwordInput}
                  value={clave}
                  onChangeText={setClave}
                  placeholder="Contraseña"
                  placeholderTextColor={COLORS.textTertiary}
                  secureTextEntry={!mostrarClave}
                  autoCapitalize="none"
                  autoCorrect={false}
                  onSubmitEditing={handleLogin}
                />
                <TouchableOpacity
                  onPress={() => setMostrarClave((v) => !v)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Ionicons
                    name={mostrarClave ? 'eye-off-outline' : 'eye-outline'}
                    size={19}
                    color={COLORS.textSecondary}
                  />
                </TouchableOpacity>
              </View>

              {error ? <Text style={styles.errorText}>{error}</Text> : null}

              <TouchableOpacity
                activeOpacity={0.85}
                style={[styles.primaryButton, enviando && styles.buttonDisabled]}
                onPress={handleLogin}
                disabled={enviando}
              >
                {enviando ? (
                  <ActivityIndicator color={COLORS.white} />
                ) : (
                  <Text style={styles.primaryButtonText}>Iniciar sesión</Text>
                )}
              </TouchableOpacity>

              <Text style={styles.apiHint} numberOfLines={2}>
                API: {API_URL}
              </Text>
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
    padding: 14,
    paddingTop: 18,
  },
  box: {
    backgroundColor: COLORS.surface,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginBottom: 16,
  },
  label: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: 5,
  },
  input: {
    height: 42,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    paddingHorizontal: 12,
    fontSize: 14.5,
    color: COLORS.textPrimary,
    marginBottom: 12,
  },
  passwordRow: {
    height: 42,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  passwordInput: {
    flex: 1,
    fontSize: 14.5,
    color: COLORS.textPrimary,
    paddingVertical: 0,
  },
  errorText: {
    fontSize: 12.5,
    fontWeight: '500',
    color: COLORS.accent,
    marginBottom: 10,
  },
  primaryButton: {
    backgroundColor: COLORS.primary,
    height: 42,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  buttonDisabled: {
    opacity: 0.7,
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
  apiHint: {
    marginTop: 12,
    fontSize: 11,
    color: COLORS.textTertiary,
    textAlign: 'center',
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
