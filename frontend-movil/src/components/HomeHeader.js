import React from 'react';
import {
  Image,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from '../context/StoreContext';
import { COLORS } from '../theme/colors';

const LOGO = require('../../assets/logo.png');

export default function HomeHeader({
  searchValue,
  onSearchChange,
  onSearchSubmit,
  onNotificationsPress,
  unreadCount = 0,
  roundedSearch = false,
  hideSearch = false,
}) {
  const insets = useSafeAreaInsets();
  const { openNotifications } = useStore();
  const handleBellPress = onNotificationsPress ?? openNotifications;

  return (
    <View style={[styles.container, { paddingTop: Math.max(insets.top, 10) + 8 }]}>
      <View style={[styles.brandRow, hideSearch && { marginBottom: 0 }]}>
        <View style={styles.brandLeft}>
          <Image source={LOGO} style={styles.logo} resizeMode="contain" />
          <Text style={styles.brandName}>Ahorraton</Text>
        </View>

        {/* Dispara consulta / lectura de GET /api/notificaciones desde HomeScreen */}
        <TouchableOpacity
          onPress={handleBellPress}
          activeOpacity={0.7}
          style={styles.bellButton}
          accessibilityRole="button"
          accessibilityLabel={
            unreadCount > 0
              ? `Notificaciones, ${unreadCount} sin leer`
              : 'Notificaciones'
          }
        >
          <Ionicons name="notifications-outline" size={23} color={COLORS.white} />
          {unreadCount > 0 && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>
                {unreadCount > 9 ? '9+' : unreadCount}
              </Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      {!hideSearch && (
        <View style={[styles.searchBar, roundedSearch && styles.roundedSearch]}>
          <Ionicons name="search-outline" size={18} color="#777777" style={styles.searchIcon} />
          <TextInput
            style={styles.searchInput}
            value={searchValue}
            onChangeText={onSearchChange}
            onSubmitEditing={onSearchSubmit}
            placeholder="Buscar producto, servicio, SKU o código..."
            placeholderTextColor="#888888"
            returnKeyType="search"
            autoCorrect={false}
            autoCapitalize="none"
          />
          {searchValue.length > 0 && (
            <TouchableOpacity
              onPress={() => onSearchChange('')}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityLabel="Limpiar búsqueda"
            >
              <Ionicons name="close-circle" size={17} color="#999999" />
            </TouchableOpacity>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 14,
    paddingBottom: 14,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  brandLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  logo: {
    width: 30,
    height: 30,
  },
  brandName: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.white,
  },
  bellButton: {
    padding: 4,
    position: 'relative',
  },
  badge: {
    position: 'absolute',
    top: 1,
    right: 0,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.primary,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    borderRadius: 6,
    height: 40,
    paddingHorizontal: 10,
  },
  roundedSearch: { borderRadius: 24, height: 44, paddingHorizontal: 14 },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: COLORS.textPrimary,
    paddingVertical: 0,
  },
});
