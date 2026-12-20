import React, { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import type { NavigateTabOptions, TabKey } from './src/types';
import { StoreProvider, useStore } from './src/context/StoreContext';
import HomeScreen from './src/screens/HomeScreen';
import PlaceholderScreen from './src/screens/PlaceholderScreen';
import MoreScreen from './src/screens/MoreScreen';
import BottomTabBar from './src/components/BottomTabBar';
import ToastBanner from './src/components/ToastBanner';
import { COLORS } from './src/theme/colors';

function MainApp() {
  const [activeTab, setActiveTab] = useState<TabKey>('inicio');
  const [openAuthOnMas, setOpenAuthOnMas] = useState<boolean>(false);
  const { cartCount, toast, hideToast } = useStore();

  const handleNavigateTab = useCallback((tab: TabKey, options?: NavigateTabOptions) => {
    if (tab === 'mas' && options?.openAuth) {
      setOpenAuthOnMas(true);
    }
    setActiveTab(tab);
  }, []);

  const clearInitialAuth = useCallback(() => {
    setOpenAuthOnMas(false);
  }, []);

  return (
    <View style={styles.root}>
      <StatusBar style="light" />

      <View style={styles.content}>
        {activeTab === 'inicio' ? (
          <HomeScreen onNavigateTab={handleNavigateTab} />
        ) : activeTab === 'mas' ? (
          <MoreScreen
            onNavigateTab={handleNavigateTab}
            initialShowAuth={openAuthOnMas}
            onClearInitialAuth={clearInitialAuth}
          />
        ) : (
          <PlaceholderScreen
            tabKey={activeTab}
            onGoHome={() => handleNavigateTab('inicio')}
          />
        )}
      </View>

      <ToastBanner toast={toast} onDismiss={hideToast} />

      <BottomTabBar
        activeTab={activeTab}
        onSelectTab={(tab) => handleNavigateTab(tab)}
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
  root: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  content: {
    flex: 1,
  },
});
