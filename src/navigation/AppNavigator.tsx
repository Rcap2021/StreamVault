import React from 'react';
import {NavigationContainer} from '@react-navigation/native';
import {createStackNavigator} from '@react-navigation/stack';
import {RootStackParamList} from './types';
import {colors} from '../utils/colors';
import TabNavigator from './TabNavigator';
import DetailScreen from '../screens/DetailScreen';
import PlayerScreen from '../screens/PlayerScreen';
import SettingsScreen from '../screens/SettingsScreen';
import SearchScreen from '../screens/SearchScreen';
import AddonBrowseScreen from '../screens/AddonBrowseScreen';

const Stack = createStackNavigator<RootStackParamList>();

const linking = {
  prefixes: ['streamvault://', 'stremio://'],
  config: {
    screens: {
      Main: '',
      Detail: 'detail/:type/:id',
      Player: 'player/:type/:id',
    },
  },
};

export default function AppNavigator() {
  return (
    <NavigationContainer linking={linking}>
      <Stack.Navigator
        screenOptions={{
          headerShown: false,
          cardStyle: {backgroundColor: colors.background},
          animationEnabled: true,
        }}>
        <Stack.Screen name="Main" component={TabNavigator} />
        <Stack.Screen
          name="Detail"
          component={DetailScreen}
          options={{presentation: 'card'}}
        />
        <Stack.Screen
          name="Player"
          component={PlayerScreen}
          options={{
            presentation: 'fullScreenModal',
            gestureEnabled: false,
          }}
        />
        <Stack.Screen name="Settings" component={SettingsScreen} />
        <Stack.Screen name="Search" component={SearchScreen} />
        <Stack.Screen name="AddonBrowse" component={AddonBrowseScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
