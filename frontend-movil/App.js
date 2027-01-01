import React, { useCallback, useEffect, useState } from 'react';
import { BackHandler, Platform, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StoreProvider, useStore } from './src/context/StoreContext';

import HomeScreen from './src/screens/HomeScreen';
import CategoriesScreen from './src/screens/CategoriesScreen';
import CatalogScreen from './src/screens/CatalogScreen';
import ItemDetailScreen from './src/screens/ItemDetailScreen';
import NewQuoteScreen from './src/screens/NewQuoteScreen';
import NotificationsScreen from './src/screens/NotificationsScreen';
import PlaceholderScreen from './src/screens/PlaceholderScreen';
import MoreScreen from './src/screens/MoreScreen';
import WishlistListsScreen from './src/screens/WishlistListsScreen';
import WishlistScreen from './src/screens/WishlistScreen';
import CartScreen from './src/screens/CartScreen';
import QuoteDetailScreen from './src/screens/QuoteDetailScreen';

import BottomTabBar from './src/components/BottomTabBar';
import ToastBanner from './src/components/ToastBanner';
import WishlistPickerModal from './src/components/WishlistPickerModal';
import { COLORS } from './src/theme/colors';

const MAX_HISTORY = 30;
const INITIAL_ROUTE = { name: 'tab', tab: 'inicio' };

function mismaRuta(a, b) {
  if (!a || !b || a.name !== b.name) return false;
  switch (a.name) {
    case 'tab':
      return a.tab === b.tab;
    case 'moreSub':
      return a.sub === b.sub && (a.sub !== 'seguimiento-envio' || a.idVenta === b.idVenta);
    case 'item':
      return a.tipo === b.tipo && a.id === b.id;
    case 'wishlist':
      return a.listaId === b.listaId;
    case 'quoteDetail':
      return a.id === b.id;
    case 'notifications':
      return true;
    default:
      return false;
  }
}

function MainApp() {
  // Pila de navegación real: cada navegación nueva guarda la pantalla anterior para que "volver" regrese exactamente ahí.
  const [nav, setNav] = useState({ route: INITIAL_ROUTE, history: [] });
  const {
    user,
    cartCount,
    toast,
    hideToast,
    showToast,
    setOpenNotificationsHandler,
    wishlistPickerItem,
    closeWishlistPicker,
    refreshUserData,
  } = useStore();

  const route = nav.route;
  const activeTab = route.tab || 'inicio';
  const customerActivity = route.name === 'moreSub' && user &&
    ['mis-resenas', 'devolucion', 'seguimiento-devoluciones'].includes(route.sub);
  const sellerActivity = route.name === 'moreSub' &&
    ['resenas', 'devoluciones', 'seguimiento-despachos', 'cotizaciones-recibidas'].includes(route.sub) &&
    ['vendedor', 'ambos'].includes(String(user?.tipousuario ?? user?.role ?? '').trim().toLowerCase());
  const sellerShipments = sellerActivity && route.sub === 'seguimiento-despachos';

  const pushRoute = useCallback((nextRouteOrFn) => {
    setNav((prev) => {
      const next = typeof nextRouteOrFn === 'function' ? nextRouteOrFn(prev.route) : nextRouteOrFn;
      if (!next || mismaRuta(prev.route, next)) return prev;
      const history = [...prev.history, prev.route].slice(-MAX_HISTORY);
      return { route: next, history };
    });
  }, []);

  const resetToTab = useCallback((tab) => {
    setNav({ route: { name: 'tab', tab }, history: [] });
  }, []);

  const goBack = useCallback(() => {
    setNav((prev) => {
      if (prev.history.length === 0) {
        if (prev.route.name === 'tab') return prev;
        return { route: { name: 'tab', tab: prev.route.tab || 'inicio' }, history: [] };
      }
      const nextRoute = prev.history[prev.history.length - 1];
      return { route: nextRoute, history: prev.history.slice(0, -1) };
    });
  }, []);

  // Botón físico/gesto "atrás" en Android usa la misma pila que las flechas en pantalla.
  useEffect(() => {
    if (Platform.OS !== 'android') return undefined;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (nav.history.length > 0 || nav.route.name !== 'tab') {
        goBack();
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [goBack, nav.history.length, nav.route.name]);

  const handleNavigateTab = useCallback(
    (tab, options) => {
      if (tab === 'mas' && options?.openAuth) {
        pushRoute({ name: 'moreSub', tab: 'mas', sub: 'perfil' });
        return;
      }
      if (tab === 'mas' && options?.openMessages) {
        pushRoute({ name: 'moreSub', tab: 'mas', sub: 'mensajes' });
        return;
      }
      resetToTab(tab);
    },
    [pushRoute, resetToTab]
  );

  const handleOpenMoreSub = useCallback(
    (sub, parametros = {}) => {
      pushRoute({ name: 'moreSub', tab: 'mas', sub, ...parametros });
    },
    [pushRoute]
  );

  useEffect(() => {
    setOpenNotificationsHandler(() => {
      if (!user) {
        showToast('Inicia sesión para ver tus notificaciones', 'info');
        pushRoute({ name: 'moreSub', tab: 'mas', sub: 'perfil' });
        return;
      }
      pushRoute((prev) => ({ name: 'notifications', tab: prev.tab || 'inicio' }));
    });
    return () => setOpenNotificationsHandler(null);
  }, [pushRoute, setOpenNotificationsHandler, showToast, user]);

  const handleOpenItem = useCallback(
    (item) => {
      if (!item?.id || !item?.tipo) return;
      pushRoute((prev) => ({
        name: 'item',
        tab: prev.tab || 'inicio',
        tipo: item.tipo,
        id: item.id,
      }));
    },
    [pushRoute]
  );

  const handleRequestQuote = useCallback(
    (item) => {
      pushRoute((prev) => ({
        name: 'quote',
        tab: prev.tab || 'inicio',
        initialItem: item ?? null,
      }));
    },
    [pushRoute]
  );

  const handleNewQuote = useCallback(() => {
    pushRoute((prev) => ({
      name: 'quote',
      tab: prev.tab || 'mas',
      initialItem: null,
    }));
  }, [pushRoute]);

  const handleOpenQuote = useCallback((id) => {
    pushRoute((prev) => ({
      name: 'quoteDetail',
      tab: prev.tab || 'mas',
      id: String(id),
    }));
  }, [pushRoute]);

  const handleOpenCatalog = useCallback(
    (filters = {}) => {
      pushRoute((prev) => ({
        name: 'catalog',
        tab: prev.tab || 'inicio',
        filters: { ...filters },
      }));
    },
    [pushRoute]
  );

  const handleOpenWishlist = useCallback(
    (id) => {
      pushRoute({ name: 'wishlist', tab: 'favoritos', listaId: id });
    },
    [pushRoute]
  );

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <View style={styles.content}>
        {route.name === 'notifications' ? (
          <NotificationsScreen
            onBack={goBack}
            onSearchCatalog={handleOpenCatalog}
            onOpenItem={handleOpenItem}
            onOpenMessages={() => handleNavigateTab('mas', { openMessages: true })}
            onOpenMoreSub={handleOpenMoreSub}
          />
        ) : route.name === 'quote' ? (
          <NewQuoteScreen
            initialItem={route.initialItem}
            onBack={goBack}
            onSuccess={goBack}
            onNavigateAuth={() => handleNavigateTab('mas', { openAuth: true })}
          />
        ) : route.name === 'quoteDetail' ? (
          <QuoteDetailScreen
            key={route.id}
            quoteId={route.id}
            onBack={goBack}
            onSearchCatalog={handleOpenCatalog}
          />
        ) : route.name === 'item' ? (
          <ItemDetailScreen
            key={`${route.tipo}-${route.id}`}
            tipo={route.tipo}
            id={route.id}
            onBack={goBack}
            onSelectItem={handleOpenItem}
            onRequestQuote={handleRequestQuote}
            onNavigateAuth={() => handleNavigateTab('mas', { openAuth: true })}
          />
        ) : route.name === 'catalog' ? (
          <CatalogScreen
            initialFilters={route.filters}
            onBack={nav.history.length > 0 ? goBack : undefined}
            onOpenItem={handleOpenItem}
            onNavigateTab={handleNavigateTab}
          />
        ) : route.name === 'wishlist' ? (
          <WishlistScreen
            listaId={route.listaId}
            onBack={goBack}
            onNavigateTab={handleNavigateTab}
            onOpenCatalog={handleOpenCatalog}
            onOpenItem={handleOpenItem}
          />
        ) : route.name === 'moreSub' ? (
          <MoreScreen
            activeSub={route.sub}
            idVenta={route.idVenta}
            onOpenSub={handleOpenMoreSub}
            onBack={goBack}
            onNavigateTab={handleNavigateTab}
            onOpenCatalog={handleOpenCatalog}
            onOpenItem={handleOpenItem}
            onNewQuote={handleNewQuote}
            onOpenQuote={handleOpenQuote}
          />
        ) : activeTab === 'inicio' ? (
          <HomeScreen
            onNavigateTab={handleNavigateTab}
            onOpenSection={handleOpenItem}
            onOpenCatalog={handleOpenCatalog}
          />
        ) : activeTab === 'categorias' ? (
          <CategoriesScreen
            onOpenCatalog={handleOpenCatalog}
            onNavigateTab={handleNavigateTab}
          />
        ) : activeTab === 'favoritos' ? (
          <WishlistListsScreen
            onOpenList={handleOpenWishlist}
            onNavigateTab={handleNavigateTab}
            onOpenCatalog={handleOpenCatalog}
          />
        ) : activeTab === 'carrito' ? (
          <CartScreen
            onNavigateTab={handleNavigateTab}
            onOpenItem={handleOpenItem}
            onOpenCatalog={handleOpenCatalog}
          />
        ) : activeTab === 'mas' ? (
          <MoreScreen
            activeSub={null}
            onOpenSub={handleOpenMoreSub}
            onBack={goBack}
            onNavigateTab={handleNavigateTab}
            onOpenCatalog={handleOpenCatalog}
            onOpenItem={handleOpenItem}
          />
        ) : (
          <PlaceholderScreen tabKey={activeTab} onGoHome={() => resetToTab('inicio')} />
        )}
      </View>
      <WishlistPickerModal
        visible={Boolean(wishlistPickerItem)}
        item={wishlistPickerItem}
        mode="save"
        onClose={closeWishlistPicker}
        onChanged={refreshUserData}
        showToast={showToast}
      />
      <ToastBanner toast={toast} onDismiss={hideToast} />
      <BottomTabBar
        activeTab={activeTab}
        onSelectTab={resetToTab}
        cartCount={cartCount}
      />
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <StoreProvider>
        <MainApp />
      </StoreProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  content: { flex: 1 },
});
