import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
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
import BottomTabBar from './src/components/BottomTabBar';
import ToastBanner from './src/components/ToastBanner';
import { COLORS } from './src/theme/colors';

function MainApp() {
  const [activeTab, setActiveTab] = useState('inicio');
  const [openAuthOnMas, setOpenAuthOnMas] = useState(false);
  const [openMessagesOnMas, setOpenMessagesOnMas] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [catalogFilters, setCatalogFilters] = useState(null);
  const [selectedItem, setSelectedItem] = useState(null);
  const [quoteInitialItem, setQuoteInitialItem] = useState(undefined); // undefined = cerrado | objeto/null = abierto
  const [selectedWishlistId, setSelectedWishlistId] = useState(null);
  const { user, cartCount, toast, hideToast, showToast, setOpenNotificationsHandler } = useStore();

  const handleNavigateTab = useCallback((tab, options) => {
    setShowNotifications(false);
    setSelectedItem(null);
    setQuoteInitialItem(undefined);
    setSelectedWishlistId(null);
    setCatalogFilters(null);
    if (tab === 'mas' && options?.openAuth) setOpenAuthOnMas(true);
    if (tab === 'mas' && options?.openMessages) setOpenMessagesOnMas(true);
    setActiveTab(tab);
  }, []);

  const clearInitialAuth = useCallback(() => setOpenAuthOnMas(false), []);
  const clearInitialMessages = useCallback(() => setOpenMessagesOnMas(false), []);

  useEffect(() => {
    setOpenNotificationsHandler(() => {
      if (!user) {
        showToast('Inicia sesión para ver tus notificaciones', 'info');
        handleNavigateTab('mas', { openAuth: true });
        return;
      }
      setShowNotifications(true);
    });
    return () => setOpenNotificationsHandler(null);
  }, [handleNavigateTab, setOpenNotificationsHandler, showToast, user]);

  const handleOpenItem = useCallback((item) => {
    if (!item?.id || !item?.tipo) return;
    setShowNotifications(false);
    setQuoteInitialItem(undefined);
    setSelectedItem({ tipo: item.tipo, id: item.id });
  }, []);

  const handleRequestQuote = useCallback((item) => {
    setShowNotifications(false);
    setQuoteInitialItem(item ?? null);
  }, []);

  const handleOpenCatalog = useCallback((filters = {}) => {
    setShowNotifications(false);
    setSelectedItem(null);
    setQuoteInitialItem(undefined);
    setSelectedWishlistId(null);
    setCatalogFilters({ ...filters });
  }, []);

  const handleOpenWishlist = useCallback((id) => {
    setShowNotifications(false);
    setSelectedItem(null);
    setQuoteInitialItem(undefined);
    setSelectedWishlistId(id);
  }, []);

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <View style={styles.content}>
        {showNotifications ? (
          <NotificationsScreen
            onBack={() => setShowNotifications(false)}
            onSearchCatalog={handleOpenCatalog}
            onOpenItem={handleOpenItem}
            onOpenMessages={() => handleNavigateTab('mas', { openMessages: true })}
          />
        ) : quoteInitialItem !== undefined ? (
          <NewQuoteScreen
            initialItem={quoteInitialItem}
            onBack={() => setQuoteInitialItem(undefined)}
            onSuccess={() => setQuoteInitialItem(undefined)}
            onNavigateAuth={() => handleNavigateTab('mas', { openAuth: true })}
          />
        ) : selectedItem ? (
          <ItemDetailScreen
            tipo={selectedItem.tipo}
            id={selectedItem.id}
            onBack={() => setSelectedItem(null)}
            onSelectItem={handleOpenItem}
            onRequestQuote={handleRequestQuote}
            onNavigateAuth={() => handleNavigateTab('mas', { openAuth: true })}
          />
        ) : catalogFilters !== null ? (
          <CatalogScreen
            initialFilters={catalogFilters}
            onOpenItem={handleOpenItem}
            onNavigateTab={handleNavigateTab}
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
          selectedWishlistId !== null ? (
            <WishlistScreen
              listaId={selectedWishlistId}
              onBack={() => setSelectedWishlistId(null)}
              onNavigateTab={handleNavigateTab}
              onOpenCatalog={handleOpenCatalog}
              onOpenItem={handleOpenItem}
            />
          ) : (
            <WishlistListsScreen
              onOpenList={handleOpenWishlist}
              onNavigateTab={handleNavigateTab}
              onOpenCatalog={handleOpenCatalog}
            />
          )
        ) : activeTab === 'carrito' ? (
          <CartScreen onNavigateTab={handleNavigateTab} onOpenItem={handleOpenItem} onOpenCatalog={handleOpenCatalog} />
        ) : activeTab === 'mas' ? (
          <MoreScreen
            onNavigateTab={handleNavigateTab}
            onOpenCatalog={handleOpenCatalog}
            onOpenItem={handleOpenItem}
            initialShowAuth={openAuthOnMas}
            onClearInitialAuth={clearInitialAuth}
            initialShowMessages={openMessagesOnMas}
            onClearInitialMessages={clearInitialMessages}
          />
        ) : (
          <PlaceholderScreen tabKey={activeTab} onGoHome={() => handleNavigateTab('inicio')} />
        )}
      </View>
      <ToastBanner toast={toast} onDismiss={hideToast} />
      <BottomTabBar activeTab={activeTab} onSelectTab={handleNavigateTab} cartCount={cartCount} />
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
