import React, { type ComponentProps } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../theme/colors';

export type QuickActionKey = 'categorias' | 'ofertas' | 'productos' | 'servicios';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

interface QuickActionDef {
  key: QuickActionKey;
  label: string;
  icon: IoniconName;
}

const ACCIONES: QuickActionDef[] = [
  { key: 'categorias', label: 'Categorías', icon: 'grid-outline' },
  { key: 'ofertas', label: 'Ofertas', icon: 'pricetag-outline' },
  { key: 'productos', label: 'Productos', icon: 'cube-outline' },
  { key: 'servicios', label: 'Servicios', icon: 'construct-outline' },
];

interface QuickActionsProps {
  onPressAction?: (key: QuickActionKey) => void;
}

export default function QuickActions({ onPressAction }: QuickActionsProps) {
  return (
    <View style={styles.row}>
      {ACCIONES.map((accion) => (
        <TouchableOpacity
          key={accion.key}
          activeOpacity={0.7}
          style={styles.item}
          onPress={() => onPressAction?.(accion.key)}
          accessibilityRole="button"
          accessibilityLabel={accion.label}
        >
          <View style={styles.iconCircle}>
            <Ionicons name={accion.icon} size={22} color={COLORS.textPrimary} />
          </View>
          <Text style={styles.label} numberOfLines={1}>
            {accion.label}
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.border,
    paddingVertical: 14,
    paddingHorizontal: 10,
    marginBottom: 14,
  },
  item: {
    flex: 1,
    alignItems: 'center',
  },
  iconCircle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  label: {
    fontSize: 12,
    fontWeight: '500',
    color: COLORS.textPrimary,
  },
});
