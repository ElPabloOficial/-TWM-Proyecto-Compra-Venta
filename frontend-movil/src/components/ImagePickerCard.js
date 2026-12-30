import React, { useState } from 'react';
import {
  Image,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { normalizarImagenSeleccionada } from '../services/apiClient';
import { COLORS } from '../theme/colors';

// Selector de imagen reutilizable para productos y servicios.
// value: null | string (URL actual del servidor) | { uri, mimeType, fileName, file } (nueva imagen local)
export default function ImagePickerCard({
  title = 'Imagen',
  description = 'Formatos JPG, PNG o WebP (máx. 5 MB).',
  value,
  onChange,
  disabled = false,
  compact = false,
}) {
  const [errorLocal, setErrorLocal] = useState('');

  const previewUri =
    typeof value === 'string' ? value : value?.uri ? value.uri : null;

  const elegirImagen = async () => {
    if (disabled) return;
    setErrorLocal('');

    try {
      if (Platform.OS !== 'web') {
        const permiso = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!permiso.granted) {
          setErrorLocal('Permite el acceso a tu galería para seleccionar una imagen.');
          return;
        }
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 0.85,
      });

      if (result.canceled || !result.assets?.length) return;

      const { asset, error } = normalizarImagenSeleccionada(result.assets[0]);
      if (error) {
        setErrorLocal(error);
        return;
      }

      onChange?.(asset);
    } catch {
      setErrorLocal('No se pudo abrir el selector de imágenes.');
    }
  };

  if (compact) {
    return (
      <View>
        <View style={styles.inline}>
          <Ionicons name="image-outline" size={18} color={COLORS.textSecondary} />
          <Text style={styles.actionBtnText}>{previewUri ? 'Foto adjunta' : title}</Text>
          {!!previewUri && <Image source={{ uri: previewUri }} style={styles.thumb} />}
          <TouchableOpacity style={styles.change} onPress={elegirImagen} disabled={disabled} accessibilityRole="button">
            {!!previewUri && <Text numberOfLines={1} style={styles.filename}>{value?.fileName}</Text>}
            <Text style={styles.removeBtnText}>{previewUri ? 'Cambiar' : 'Adjuntar'}</Text>
          </TouchableOpacity>
          {!!previewUri && (
            <TouchableOpacity hitSlop={8} disabled={disabled} accessibilityRole="button" accessibilityLabel="Quitar foto"
              onPress={() => { setErrorLocal(''); onChange?.(null); }}>
              <Ionicons name="close" size={20} color={COLORS.textSecondary} />
            </TouchableOpacity>
          )}
        </View>
        {!!errorLocal && <Text accessibilityRole="alert" style={styles.errorText}>{errorLocal}</Text>}
      </View>
    );
  }

  return (
    <View style={styles.card}>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.desc}>{description}</Text>

      {previewUri ? (
        <View style={styles.previewWrap}>
          <Image
            source={{ uri: previewUri }}
            style={styles.previewImage}
            resizeMode="cover"
          />
          <View style={styles.previewActions}>
            <TouchableOpacity
              activeOpacity={0.75}
              style={styles.actionBtn}
              disabled={disabled}
              onPress={elegirImagen}
              accessibilityRole="button"
              accessibilityLabel="Cambiar imagen"
            >
              <Ionicons name="image-outline" size={16} color={COLORS.textPrimary} />
              <Text style={styles.actionBtnText}>Cambiar</Text>
            </TouchableOpacity>
            <TouchableOpacity
              activeOpacity={0.75}
              style={styles.removeBtn}
              disabled={disabled}
              onPress={() => {
                setErrorLocal('');
                onChange?.(null);
              }}
              accessibilityRole="button"
              accessibilityLabel="Quitar imagen"
            >
              <Ionicons name="trash-outline" size={16} color={COLORS.primaryDark} />
              <Text style={styles.removeBtnText}>Quitar</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        <TouchableOpacity
          activeOpacity={0.75}
          style={[styles.dropzone, disabled && styles.disabled]}
          disabled={disabled}
          onPress={elegirImagen}
          accessibilityRole="button"
          accessibilityLabel="Seleccionar imagen"
        >
          <View style={styles.iconCircle}>
            <Ionicons
              name="cloud-upload-outline"
              size={24}
              color={COLORS.primaryDark}
            />
          </View>
          <Text style={styles.dropTitle}>Seleccionar imagen desde tu galería</Text>
          <Text style={styles.dropSub}>JPG, PNG o WebP · máx. 5 MB</Text>
        </TouchableOpacity>
      )}

      {Boolean(errorLocal) && (
        <Text style={styles.errorText}>{errorLocal}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  inline: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  change: { flex: 1, flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', minHeight: 38, gap: 6 },
  filename: { flexShrink: 1, fontSize: 12, color: COLORS.textSecondary },
  thumb: { width: 28, height: 28, borderRadius: 4 },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#EDEDED',
    padding: 14,
    marginBottom: 12,
  },
  title: {
    fontSize: 15.5,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginBottom: 2,
  },
  desc: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginBottom: 10,
    lineHeight: 17,
  },
  dropzone: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#D1D5DB',
    borderRadius: 10,
    backgroundColor: '#FAFAFA',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 22,
    paddingHorizontal: 14,
    gap: 4,
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  dropTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
    textAlign: 'center',
  },
  dropSub: {
    fontSize: 11.5,
    color: COLORS.textSecondary,
  },
  previewWrap: {
    gap: 10,
  },
  previewImage: {
    width: '100%',
    height: 180,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceMuted,
  },
  previewActions: {
    flexDirection: 'row',
    gap: 10,
  },
  actionBtn: {
    flex: 1,
    height: 38,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: '#F5F5F5',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  actionBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  removeBtn: {
    flex: 1,
    height: 38,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FECACA',
    backgroundColor: COLORS.white,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  removeBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.primaryDark,
  },
  errorText: {
    fontSize: 12,
    color: COLORS.primaryDark,
    marginTop: 8,
  },
  disabled: {
    opacity: 0.6,
  },
});
