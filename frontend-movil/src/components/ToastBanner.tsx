import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { ToastState } from '../types';
import { COLORS } from '../theme/colors';

interface ToastBannerProps {
  toast: ToastState | null;
  onDismiss: () => void;
}

export default function ToastBanner({ toast, onDismiss }: ToastBannerProps) {
  const insets = useSafeAreaInsets();
  if (!toast) return null;

  const isError = toast.type === 'error';
  const isInfo = toast.type === 'info';

  return (
    <View
      pointerEvents="box-none"
      style={[styles.wrapper, { bottom: Math.max(insets.bottom, 8) + 60 }]}
    >
      <TouchableOpacity
        activeOpacity={0.9}
        onPress={onDismiss}
        style={[
          styles.toast,
          isError && styles.toastError,
          isInfo && styles.toastInfo,
        ]}
      >
        <Ionicons
          name={
            isError
              ? 'alert-circle-outline'
              : isInfo
                ? 'information-circle-outline'
                : 'checkmark-circle-outline'
          }
          size={18}
          color={COLORS.white}
        />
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
    backgroundColor: '#222222',
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 8,
  },
  toastError: {
    backgroundColor: COLORS.primaryDark,
  },
  toastInfo: {
    backgroundColor: '#333333',
  },
  text: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: '500',
    flexShrink: 1,
  },
});
