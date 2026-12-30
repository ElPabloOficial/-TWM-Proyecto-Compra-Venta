import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS } from '../theme/colors';

export default function ToastBanner({ toast, onDismiss }) {
  const insets = useSafeAreaInsets();
  if (!toast) return null;

  const isError = toast.type === 'error';
  const isDelete = toast.type === 'delete';
  const isInfo = toast.type === 'info';

  const iconName = isDelete
    ? 'trash-outline'
    : isError
      ? 'alert-circle-outline'
      : isInfo
        ? 'information-circle-outline'
        : 'checkmark-circle-outline';

  return (
    <View
      pointerEvents="box-none"
      style={[styles.wrapper, { bottom: Math.max(Math.min(insets.bottom, 48), 8) + 60 }]}
    >
      <TouchableOpacity
        activeOpacity={0.9}
        onPress={onDismiss}
        style={[
          styles.toast,
          (isError || isDelete) && styles.toastDanger,
          isInfo && styles.toastInfo,
        ]}
        accessibilityRole="alert"
      >
        <Ionicons name={iconName} size={18} color={COLORS.white} />
        <Text style={styles.text} numberOfLines={2}>
          {toast.message}
        </Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 14,
    right: 14,
    zIndex: 50,
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.success, // verde para guardado / creado / actualizado
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 10,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 4,
  },
  toastDanger: {
    backgroundColor: COLORS.primaryDark, // rojo para eliminado / error
  },
  toastInfo: {
    backgroundColor: '#333333',
  },
  text: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: '600',
    flexShrink: 1,
  },
});
