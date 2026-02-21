import React, {useEffect} from 'react';
import {GestureHandlerRootView} from 'react-native-gesture-handler';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {StyleSheet} from 'react-native';
import AppNavigator from './src/navigation/AppNavigator';
import {useAddonStore} from './src/store/addonStore';
import {useSettingsStore} from './src/store/settingsStore';
import {useLibraryStore} from './src/store/libraryStore';

export default function App() {
  const {load: loadAddons} = useAddonStore();
  const {load: loadSettings} = useSettingsStore();
  const {load: loadLibrary} = useLibraryStore();

  useEffect(() => {
    loadAddons();
    loadSettings();
    loadLibrary();
  }, [loadAddons, loadSettings, loadLibrary]);

  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <AppNavigator />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {flex: 1},
});
