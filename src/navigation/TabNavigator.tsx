import React from 'react';
import {StyleSheet, TouchableOpacity, View} from 'react-native';
import {createBottomTabNavigator} from '@react-navigation/bottom-tabs';
import {BottomTabBarProps} from '@react-navigation/bottom-tabs';
import {useNavigation} from '@react-navigation/native';
import {StackNavigationProp} from '@react-navigation/stack';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import {RootStackParamList, BottomTabParamList} from './types';
import {colors} from '../utils/colors';
import {SIDEBAR_W} from '../utils/dimensions';
import SearchScreen from '../screens/SearchScreen';
import DiscoverScreen from '../screens/DiscoverScreen';
import LibraryScreen from '../screens/LibraryScreen';
import AddonsScreen from '../screens/AddonsScreen';

const Tab = createBottomTabNavigator<BottomTabParamList>();

const TAB_ICONS: Record<
  string,
  {focused: string; unfocused: string; label: string}
> = {
  Discover: {focused: 'compass', unfocused: 'compass-outline', label: 'Discover'},
  Search: {focused: 'magnify', unfocused: 'magnify', label: 'Search'},
  Library: {focused: 'bookmark', unfocused: 'bookmark-outline', label: 'Library'},
  Addons: {focused: 'puzzle', unfocused: 'puzzle-outline', label: 'Addons'},
};

function SideTabBar({state, descriptors, navigation}: BottomTabBarProps) {
  const rootNav = useNavigation<StackNavigationProp<RootStackParamList>>();

  return (
    <View style={styles.sidebar}>
      {/* App logo */}
      <View style={styles.logoContainer}>
        <Icon name="play-circle" size={30} color={colors.primary} />
      </View>

      <View style={styles.divider} />

      {/* Tab buttons */}
      {state.routes.map((route, index) => {
        const isFocused = state.index === index;
        const iconSet = TAB_ICONS[route.name];
        const color = isFocused ? colors.primary : colors.textMuted;

        const onPress = () => {
          const event = navigation.emit({
            type: 'tabPress',
            target: route.key,
            canPreventDefault: true,
          });
          if (!isFocused && !event.defaultPrevented) {
            navigation.navigate(route.name as keyof BottomTabParamList);
          }
        };

        return (
          <TouchableOpacity
            key={route.key}
            style={[styles.tabBtn, isFocused && styles.tabBtnActive]}
            onPress={onPress}
            activeOpacity={0.7}>
            {/* Active indicator bar */}
            {isFocused && <View style={styles.activeBar} />}
            <Icon
              name={isFocused ? iconSet.focused : iconSet.unfocused}
              size={24}
              color={color}
            />
          </TouchableOpacity>
        );
      })}

      {/* Push settings to bottom */}
      <View style={styles.spacer} />

      {/* Settings button */}
      <TouchableOpacity
        style={styles.tabBtn}
        onPress={() => rootNav.navigate('Settings')}
        activeOpacity={0.7}>
        <Icon name="cog-outline" size={24} color={colors.textMuted} />
      </TouchableOpacity>

      <View style={styles.bottomPad} />
    </View>
  );
}

export default function TabNavigator() {
  return (
    <Tab.Navigator
      tabBar={props => <SideTabBar {...props} />}
      sceneContainerStyle={{marginLeft: SIDEBAR_W}}
      screenOptions={{headerShown: false}}>
      <Tab.Screen name="Discover" component={DiscoverScreen} />
      <Tab.Screen name="Search" component={SearchScreen} />
      <Tab.Screen name="Library" component={LibraryScreen} />
      <Tab.Screen name="Addons" component={AddonsScreen} />
    </Tab.Navigator>
  );
}

const styles = StyleSheet.create({
  sidebar: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: SIDEBAR_W,
    backgroundColor: colors.tabBar,
    borderRightWidth: 0.5,
    borderRightColor: colors.border,
    alignItems: 'center',
    paddingTop: 42,
    zIndex: 100,
    elevation: 24,
    shadowColor: '#000',
    shadowOffset: {width: 3, height: 0},
    shadowOpacity: 0.35,
    shadowRadius: 8,
  },
  logoContainer: {
    width: SIDEBAR_W,
    height: 52,
    justifyContent: 'center',
    alignItems: 'center',
  },
  divider: {
    width: 32,
    height: 1,
    backgroundColor: colors.border,
    marginBottom: 8,
  },
  tabBtn: {
    width: SIDEBAR_W,
    height: 54,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  tabBtnActive: {
    backgroundColor: colors.primary + '1A',
  },
  activeBar: {
    position: 'absolute',
    left: 0,
    top: 10,
    bottom: 10,
    width: 3,
    borderRadius: 2,
    backgroundColor: colors.primary,
  },
  spacer: {flex: 1},
  bottomPad: {height: 24},
});
