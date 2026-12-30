import React, { useEffect, useState } from 'react';
import { Keyboard, Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS } from '../theme/colors';

const TABS = [
  { key: 'inicio', label: 'Inicio', icon: 'home-outline', activeIcon: 'home' },
  { key: 'categorias', label: 'Categorías', icon: 'grid-outline', activeIcon: 'grid' },
  { key: 'favoritos', label: 'Favoritos', icon: 'heart-outline', activeIcon: 'heart' },
  { key: 'carrito', label: 'Carrito', icon: 'cart-outline', activeIcon: 'cart' },
  { key: 'mas', label: 'Más', icon: 'menu-outline', activeIcon: 'menu' },
];

const CUSTOMER_TABS = [
  ...TABS.slice(0, 4),
  { key: 'perfil', label: 'Perfil', icon: 'person-outline', activeIcon: 'person-outline' },
];

const SELLER_TABS = [
  TABS[0],
  { key: 'inventario', label: 'Inventario', icon: 'cube-outline' },
  { key: 'servicios', label: 'Servicios', icon: 'construct-outline' },
  { key: 'pedidos', label: 'Pedidos', icon: 'receipt-outline' },
  TABS[4],
];

export default function BottomTabBar({ activeTab, onSelectTab, cartCount = 0, variant }) {
  const tabs = variant === 'cliente' ? CUSTOMER_TABS : variant === 'vendedor' ? SELLER_TABS : TABS;
  const insets = useSafeAreaInsets();
  const [tecladoAbierto, setTecladoAbierto] = useState(false);

  useEffect(() => {
    if (Platform.OS !== 'android') return undefined;
    const show = Keyboard.addListener('keyboardDidShow', () => setTecladoAbierto(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setTecladoAbierto(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  if (tecladoAbierto) return null;

  return (
    <View style={[styles.bar, { paddingBottom: Math.max(Math.min(insets.bottom, 48), 8) }]}>
      {tabs.map((tab) => {
        const isActive = activeTab === tab.key;
        const iconName = isActive && tab.activeIcon ? tab.activeIcon : tab.icon;
        const showBadge = tab.key === 'carrito' && cartCount > 0;

        return (
          <TouchableOpacity
            key={tab.key}
            activeOpacity={0.75}
            style={styles.tabItem}
            onPress={() => onSelectTab(tab.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive }}
            accessibilityLabel={tab.label}
          >
            {isActive && !variant && <View style={styles.activeIndicator} />}

            <View style={styles.iconBox}>
              <Ionicons
                name={iconName}
                size={21}
                color={isActive ? COLORS.primary : COLORS.iconInactive}
              />
              {showBadge && (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>
                    {cartCount > 99 ? '99+' : cartCount}
                  </Text>
                </View>
              )}
            </View>

            <Text
              style={[styles.label, isActive && styles.labelActive]}
              numberOfLines={1}
            >
              {tab.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    backgroundColor: COLORS.white,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingHorizontal: 4,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 7,
    position: 'relative',
  },
  activeIndicator: {
    position: 'absolute',
    top: -1,
    width: 28,
    height: 2,
    backgroundColor: COLORS.primary,
  },
  iconBox: {
    width: 34,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    marginBottom: 2,
  },
  badge: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  badgeText: {
    fontSize: 9.5,
    fontWeight: '700',
    color: COLORS.white,
  },
  label: {
    fontSize: 10.5,
    fontWeight: '500',
    color: COLORS.iconInactive,
  },
  labelActive: {
    color: COLORS.primary,
    fontWeight: '600',
  },
});
