import React, { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StoreProvider, useStore } from './src/context/StoreContext';
import HomeScreen from './src/screens/HomeScreen';
import CatalogScreen from './src/screens/CatalogScreen';
import ItemDetailScreen from './src/screens/ItemDetailScreen';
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
  const [catalogFilters, setCatalogFilters] = useState(null);
  const [selectedItem, setSelectedItem] = useState(null);
  const [selectedWishlistId, setSelectedWishlistId] = useState(null);
  const { cartCount, toast, hideToast } = useStore();

  const handleNavigateTab = useCallback((tab, options) => {
    setSelectedItem(null);
    setSelectedWishlistId(null);
    setCatalogFilters(null);
    if (tab === 'mas' && options?.openAuth) setOpenAuthOnMas(true);
    setActiveTab(tab);
  }, []);

  const clearInitialAuth = useCallback(() => setOpenAuthOnMas(false), []);

  const handleOpenItem = useCallback((item) => {
    if (!item?.id || !item?.tipo) return;
    setSelectedItem({ tipo: item.tipo, id: item.id });
  }, []);

  const handleOpenCatalog = useCallback((filters = {}) => {
    setSelectedItem(null);
    setSelectedWishlistId(null);
    setCatalogFilters({ ...filters });
  }, []);

  const handleOpenWishlist = useCallback((id) => {
    setSelectedItem(null);
    setSelectedWishlistId(id);
  }, []);

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <View style={styles.content}>
        {selectedItem ? (
          <ItemDetailScreen
            tipo={selectedItem.tipo}
            id={selectedItem.id}
            onBack={() => setSelectedItem(null)}
            onSelectItem={handleOpenItem}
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
            initialShowAuth={openAuthOnMas}
            onClearInitialAuth={clearInitialAuth}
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
