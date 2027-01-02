import React, { useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from '../context/StoreContext';
import ProfileScreen from './ProfileScreen';
import AddressesScreen from './AddressesScreen';
import MessagesScreen from './MessagesScreen';
import AdminUserScreen from './AdminUserScreen';
import MenssageModerationScreen from './MenssageModerationScreen';
import NotificationsScreen from './NotificationsScreen';
import InventoryScreen from './InventoryScreen';
import SellerServicesScreen from './SellerServicesScreen';
import PurchaseHistoryScreen from './PurchaseHistoryScreen';
import MyQuotesScreen from './MyQuotesScreen';
import QuotesScreen from './QuotesScreen';
import OrderTrackingScreen from './OrderTrackingScreen';
import ReturnTrackingScreen from './ReturnTrackingScreen';
import ShipmentTrackingScreen from './ShipmentTrackingScreen';
import { COLORS } from '../theme/colors';

function MenuRow({ icon, label, badge, onPress, isLast }) {
  return (
    <TouchableOpacity
      activeOpacity={0.65}
      style={[styles.row, !isLast && styles.rowBorder]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <View style={styles.rowLeft}>
        <Ionicons name={icon} size={20} color={COLORS.iconInactive} />
        <Text style={styles.rowLabel} numberOfLines={1}>
          {label}
        </Text>
      </View>

      <View style={styles.rowRight}>
        {badge > 0 && (
          <View style={styles.rowBadge}>
            <Text style={styles.rowBadgeText}>
              {badge > 99 ? '99+' : badge}
            </Text>
          </View>
        )}
        <Ionicons name="chevron-forward" size={17} color="#BBBBBB" />
      </View>
    </TouchableOpacity>
  );
}

function MenuSection({ title, items }) {
  if (!items.length) return null;
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <View style={styles.sectionList}>
        {items.map((item, idx) => (
          <MenuRow
            key={item.key}
            icon={item.icon}
            label={item.label}
            badge={item.badge}
            onPress={item.onPress}
            isLast={idx === items.length - 1}
          />
        ))}
      </View>
    </View>
  );
}

export default function MoreScreen({
  activeSub = null,
  idVenta = null,
  onOpenSub,
  onBack,
  onNavigateTab,
  onOpenCatalog,
  onOpenItem,
  onNewQuote,
  onOpenQuote,
}) {
  const insets = useSafeAreaInsets();
  const [mostrarAdminUsuarios, setMostrarAdminUsuarios] = useState(false);
  const [
    mostrarAdminMenssageModeration,
    setMostrarAdminMenssageModeration,
  ] = useState(false);
  const {
    user,
    cartCount,
    favoriteKeys,
    unreadNotificationsCount,
    logout,
    showToast,
  } = useStore();

  const abrirSub = (sub) => {
    onOpenSub?.(sub);
  };

  const tipoUsuario = String(user?.tipousuario ?? user?.role ?? '')
    .trim()
    .toLowerCase();
  const esVendedor = ['vendedor', 'ambos'].includes(tipoUsuario);
  const esAdmin = ['admin', 'administrador'].includes(tipoUsuario);

  if (activeSub === 'perfil') {
    return (
      <ProfileScreen
        onAddresses={() => abrirSub('direcciones')}
        onNotifications={() => abrirSub('notificaciones')}
        onSearchCatalog={onOpenCatalog}
        onBack={onBack}
        onGoHome={() => onNavigateTab?.('inicio')}
      />
    );
  }

  if (activeSub === 'direcciones' && user) {
    return (
      <AddressesScreen
        onBack={onBack}
        onSearchCatalog={onOpenCatalog}
        onNavigateTab={onNavigateTab}
      />
    );
  }

  if (activeSub === 'mensajes' && user) {
    return (
      <MessagesScreen
        onBack={onBack}
        onSearchCatalog={onOpenCatalog}
        onNavigateTab={onNavigateTab}
        onOpenItem={onOpenItem}
      />
    );
  }

  if (activeSub === 'historial' && user) {
    return <PurchaseHistoryScreen onBack={onBack} />;
  }

  if (activeSub === 'mis-cotizaciones' && user) {
    return (
      <MyQuotesScreen
        onBack={onBack}
        onNewQuote={onNewQuote}
        onOpenQuote={onOpenQuote}
        onSearchCatalog={onOpenCatalog}
      />
    );
  }

  if (activeSub === 'cotizaciones-recibidas' && user && esVendedor) {
    return <QuotesScreen onBack={onBack} onSearchCatalog={onOpenCatalog} />;
  }

  if (activeSub === 'notificaciones' && user) {
    return (
      <NotificationsScreen
        onBack={onBack}
        onSearchCatalog={onOpenCatalog}
        onOpenItem={onOpenItem}
        onOpenMessages={() => abrirSub('mensajes')}
        onOpenMoreSub={onOpenSub}
      />
    );
  }

  if (activeSub === 'seguimiento-envio' && user) {
    return <OrderTrackingScreen idVenta={idVenta} onBack={onBack} />;
  }

  if (activeSub === 'seguimiento-devoluciones' && user) {
    return (
      <ReturnTrackingScreen
        onBack={onBack}
        onSearchCatalog={onOpenCatalog}
        onHistory={() => abrirSub('historial')}
        onMessages={() => abrirSub('mensajes')}
      />
    );
  }

<<<<<<< HEAD
  if (activeSub === 'seguimiento-despachos' && user && esVendedor) {
    return (
      <ShipmentTrackingScreen
        onBack={onBack}
        onSearchCatalog={onOpenCatalog}
        onOpenOrder={(ventaId) => onOpenSub?.('seguimiento-envio', { idVenta: ventaId })}
=======
  if (mostrarAdminMenssageModeration && user) {
    return (
      <MenssageModerationScreen
        onBack={() => setMostrarAdminMenssageModeration(false)}
>>>>>>> c80e84d (AdminUsuarios 01/01/2027 (1))
      />
    );
  }

  if (activeSub === 'admin-usuarios' && user) {
    return <AdminUserScreen onBack={onBack} />;
  }

  if (activeSub === 'admin-moderacion' && user) {
    return <MensaggeModerationScreen onBack={onBack} />;
  }

  if (activeSub === 'inventario' && user && esVendedor) {
    return <InventoryScreen onBack={onBack} />;
  }

  if (activeSub === 'servicios' && user && esVendedor) {
    return <SellerServicesScreen onBack={onBack} />;
  }

  const abrirHistorial = () => {
    if (!user) {
      showToast('Inicia sesión para ver tus compras', 'info');
      abrirSub('perfil');
      return;
    }
    abrirSub('historial');
  };

  const abrirCotizaciones = () => {
    if (!user) {
      showToast('Inicia sesión para ver tus cotizaciones', 'info');
      abrirSub('perfil');
      return;
    }
    abrirSub('mis-cotizaciones');
  };

  const abrirCotizacionesRecibidas = () => {
    if (!user) {
      showToast('Inicia sesión para ver las cotizaciones recibidas', 'info');
      abrirSub('perfil');
      return;
    }
    if (!esVendedor) {
      showToast('Esta sección está disponible para vendedores.', 'info');
      return;
    }
    abrirSub('cotizaciones-recibidas');
  };

  const abrirFuncion = (nombre, requiereSesion = true) => {
    if (requiereSesion && !user) {
      showToast(`Inicia sesión para ver ${nombre.toLowerCase()}`, 'info');
      abrirSub('perfil');
      return;
    }
    showToast(`${nombre}: pantalla pendiente`, 'info');
  };

  const inicial = user?.name ? user.name.trim().charAt(0).toUpperCase() : '?';

  const explorarItems = [
    { key: 'inicio', label: 'Inicio', icon: 'home-outline', onPress: () => onNavigateTab?.('inicio') },
    { key: 'categorias', label: 'Categorías', icon: 'grid-outline', onPress: () => onNavigateTab?.('categorias') },
    { key: 'favoritos', label: 'Favoritos', icon: 'heart-outline', badge: favoriteKeys.length, onPress: () => onNavigateTab?.('favoritos') },
    { key: 'carrito', label: 'Carrito', icon: 'cart-outline', badge: cartCount, onPress: () => onNavigateTab?.('carrito') },
  ];

  const actividadItems = [
    {
      key: 'notificaciones',
      label: 'Notificaciones',
      icon: 'notifications-outline',
      badge: unreadNotificationsCount,
      onPress: () => {
        if (!user) {
          showToast('Inicia sesión para ver tus notificaciones', 'info');
          abrirSub('perfil');
          return;
        }
        abrirSub('notificaciones');
      },
    },
    { key: 'compras', label: 'Mis compras', icon: 'bag-check-outline', onPress: abrirHistorial },
    { key: 'envios', label: 'Seguimiento de envíos', icon: 'cube-outline', onPress: () => abrirFuncion('Seguimiento de envíos') },
    { key: 'cotizaciones', label: 'Mis cotizaciones', icon: 'document-text-outline', onPress: abrirCotizaciones },
    {
      key: 'mensajes',
      label: 'Mensajes',
      icon: 'chatbubble-outline',
      onPress: () => {
        if (!user) {
          showToast('Inicia sesión para ver tus mensajes', 'info');
          abrirSub('perfil');
          return;
        }
        abrirSub('mensajes');
      },
    },
    { key: 'resenas', label: 'Mis reseñas', icon: 'star-outline', onPress: () => abrirFuncion('Mis reseñas') },
    {
      key: 'devoluciones',
      label: 'Devoluciones',
      icon: 'return-up-back-outline',
      onPress: () => {
        if (!user) {
          showToast('Inicia sesión para ver tus devoluciones', 'info');
          abrirSub('perfil');
          return;
        }
        abrirSub('seguimiento-devoluciones');
      },
    },
  ];

  const cuentaItems = [
    { key: 'perfil', label: 'Mi perfil', icon: 'person-outline', onPress: () => abrirSub('perfil') },
    {
      key: 'direcciones',
      label: 'Mis direcciones',
      icon: 'location-outline',
      onPress: () => {
        if (!user) {
          showToast('Inicia sesión para ver tus direcciones', 'info');
          abrirSub('perfil');
          return;
        }
        abrirSub('direcciones');
      },
    },
  ];

  const vendedorItems = esVendedor
    ? [
        {
          key: 'inventario',
          label: 'Inventario',
          icon: 'layers-outline',
          onPress: () => abrirSub('inventario'),
        },
        {
          key: 'servicios',
          label: 'Mis servicios',
          icon: 'construct-outline',
          onPress: () => abrirSub('servicios'),
        },
        {
          key: 'seguimiento-despachos',
          label: 'Seguimiento de despachos',
          icon: 'cube-outline',
          onPress: () => abrirSub('seguimiento-despachos'),
        },
        { key: 'cotizaciones-v', label: 'Cotizaciones recibidas', icon: 'receipt-outline', onPress: abrirCotizacionesRecibidas },
        { key: 'despachos', label: 'Costos de envío', icon: 'car-outline', onPress: () => abrirFuncion('Costos de envío') },
        { key: 'reportes', label: 'Reportes de ventas', icon: 'bar-chart-outline', onPress: () => abrirFuncion('Reportes de ventas') },
      ]
    : [];

  const adminItems = esAdmin
    ? [
        { key: 'admin', label: 'Panel de administración', icon: 'shield-checkmark-outline', onPress: () => abrirFuncion('Panel de administración') },
        { key: 'admin-users', label: 'Gestión de usuarios', icon: 'people-outline', onPress: () => abrirSub('admin-usuarios') },
        { key: 'admin-cats', label: 'Categorías', icon: 'pricetags-outline', onPress: () => abrirFuncion('Categorías') },
        { key: 'admin-mod', label: 'Moderación de mensajes', icon: 'flag-outline', onPress: () => abrirSub('admin-moderacion') },
      ]
    : [];

  return (
    <View style={styles.screen}>
      <View style={[styles.header, { paddingTop: Math.max(insets.top, 10) + 10 }]}>
        <Text style={styles.headerTitle}>Más</Text>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Cabecera de cuenta (estilo lista nativa) */}
        {user ? (
          <TouchableOpacity
            activeOpacity={0.75}
            style={styles.accountBanner}
            onPress={() => abrirSub('perfil')}
          >
            <View style={styles.avatar}>
              <Text style={styles.avatarInitial}>{inicial}</Text>
            </View>
            <View style={styles.accountInfo}>
              <Text style={styles.userName} numberOfLines={1}>
                {user.name}
              </Text>
              <Text style={styles.userSub} numberOfLines={1}>
                {user.rut} · {user.tipousuario}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#BBBBBB" />
          </TouchableOpacity>
        ) : (
          <View style={styles.guestBanner}>
            <View style={styles.guestTop}>
              <View style={styles.avatar}>
                <Ionicons name="person-outline" size={22} color={COLORS.iconInactive} />
              </View>
              <View style={styles.accountInfo}>
                <Text style={styles.userName}>Inicia sesión</Text>
                <Text style={styles.userSub}>
                  Para ver tus compras, carrito y favoritos.
                </Text>
              </View>
            </View>
            <TouchableOpacity
              activeOpacity={0.85}
              style={styles.loginButton}
              onPress={() => abrirSub('perfil')}
            >
              <Text style={styles.loginButtonText}>Ingresar</Text>
            </TouchableOpacity>
          </View>
        )}

        <MenuSection title="Explorar" items={explorarItems} />
        <MenuSection title="Mi actividad" items={actividadItems} />
        <MenuSection title="Mi cuenta" items={cuentaItems} />
        <MenuSection title="Vendedor" items={vendedorItems} />
        <MenuSection title="Administración" items={adminItems} />

        {/* BACKEND: llama a POST /api/usuarios/logout */}
        {user && (
          <TouchableOpacity
            activeOpacity={0.75}
            style={styles.logoutRow}
            onPress={logout}
          >
            <Ionicons name="log-out-outline" size={20} color={COLORS.accent} />
            <Text style={styles.logoutText}>Cerrar sesión</Text>
          </TouchableOpacity>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 14,
    paddingBottom: 14,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.white,
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingBottom: 24,
  },
  accountBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
    paddingVertical: 14,
    marginBottom: 14,
    gap: 12,
  },
  guestBanner: {
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
    paddingVertical: 14,
    marginBottom: 14,
  },
  guestTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  accountInfo: {
    flex: 1,
  },
  userName: {
    fontSize: 15.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  userSub: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  loginButton: {
    backgroundColor: COLORS.primary,
    height: 40,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loginButtonText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: '600',
  },
  section: {
    marginBottom: 14,
  },
  sectionTitle: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginHorizontal: 14,
    marginBottom: 6,
  },
  sectionList: {
    backgroundColor: COLORS.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.border,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 13,
    paddingHorizontal: 14,
  },
  rowBorder: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.border,
  },
  rowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    flex: 1,
  },
  rowLabel: {
    fontSize: 14.5,
    fontWeight: '400',
    color: COLORS.textPrimary,
    flexShrink: 1,
  },
  rowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  rowBadge: {
    minWidth: 20,
    height: 18,
    borderRadius: 9,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
  },
  rowBadgeText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: COLORS.white,
  },
  logoutRow: {
    backgroundColor: COLORS.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.border,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 13,
    paddingHorizontal: 14,
  },
  logoutText: {
    fontSize: 14.5,
    fontWeight: '600',
    color: COLORS.accent,
  },
});
