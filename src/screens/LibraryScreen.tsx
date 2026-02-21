import React, {useState} from 'react';
import {
  FlatList,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {StackNavigationProp} from '@react-navigation/stack';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import {RootStackParamList} from '../navigation/types';
import {useLibraryStore, LibraryItem} from '../store/libraryStore';
import {colors, typography} from '../utils/colors';
import Card from '../components/common/Card';
import {MetaPreview} from '../api/addonTypes';

type Nav = StackNavigationProp<RootStackParamList>;
type Section = 'continue' | 'watchlist' | 'favorites' | 'history';

const SECTIONS: {key: Section; label: string; icon: string}[] = [
  {key: 'continue', label: 'Continue Watching', icon: 'play-circle'},
  {key: 'watchlist', label: 'Watchlist', icon: 'bookmark'},
  {key: 'favorites', label: 'Favorites', icon: 'star'},
  {key: 'history', label: 'History', icon: 'history'},
];

function libraryItemToMeta(item: LibraryItem): MetaPreview {
  return {
    id: item.id,
    type: item.type,
    name: item.name,
    poster: item.poster,
  };
}

export default function LibraryScreen() {
  const navigation = useNavigation<Nav>();
  const [activeSection, setActiveSection] = useState<Section>('continue');
  const {watchlist, favorites, history} = useLibraryStore();

  const continueWatching = history.filter(
    i => i.watchProgress !== undefined && i.watchProgress > 0.02 && i.watchProgress < 0.95,
  );

  const getItems = (): LibraryItem[] => {
    switch (activeSection) {
      case 'continue': return continueWatching;
      case 'watchlist': return watchlist;
      case 'favorites': return favorites;
      case 'history': return history;
    }
  };

  const items = getItems();

  const goToDetail = (item: MetaPreview) => {
    navigation.navigate('Detail', {
      id: item.id,
      type: item.type,
      name: item.name,
      poster: item.poster,
    });
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />

      <View style={styles.header}>
        <Text style={styles.headerTitle}>Library</Text>
      </View>

      {/* Section tabs */}
      <FlatList
        data={SECTIONS}
        horizontal
        showsHorizontalScrollIndicator={false}
        keyExtractor={s => s.key}
        contentContainerStyle={styles.sectionList}
        renderItem={({item: s}) => (
          <TouchableOpacity
            style={[styles.sectionChip, activeSection === s.key && styles.sectionChipActive]}
            onPress={() => setActiveSection(s.key)}>
            <Icon
              name={s.icon}
              size={14}
              color={activeSection === s.key ? colors.textPrimary : colors.textMuted}
            />
            <Text
              style={[
                styles.sectionText,
                activeSection === s.key && styles.sectionTextActive,
              ]}>
              {s.label}
            </Text>
          </TouchableOpacity>
        )}
      />

      {items.length === 0 ? (
        <View style={styles.emptyState}>
          <Icon
            name={SECTIONS.find(s => s.key === activeSection)?.icon ?? 'bookmark'}
            size={64}
            color={colors.textMuted}
          />
          <Text style={styles.emptyTitle}>Nothing here yet</Text>
          <Text style={styles.emptyText}>
            {activeSection === 'continue'
              ? 'Start watching something to see it here.'
              : activeSection === 'watchlist'
              ? 'Add movies and shows to your watchlist.'
              : activeSection === 'favorites'
              ? 'Mark your favorite content.'
              : 'Your watch history will appear here.'}
          </Text>
        </View>
      ) : (
        <FlatList
          data={items}
          numColumns={3}
          keyExtractor={i => i.id}
          contentContainerStyle={styles.grid}
          columnWrapperStyle={styles.row}
          renderItem={({item}) => (
            <View style={styles.cardWrapper}>
              <Card
                item={libraryItemToMeta(item)}
                onPress={goToDetail}
                size="small"
              />
              {activeSection === 'continue' && item.watchProgress && (
                <View style={styles.progressBar}>
                  <View
                    style={[
                      styles.progressFill,
                      {width: `${item.watchProgress * 100}%`},
                    ]}
                  />
                </View>
              )}
            </View>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: colors.background},
  header: {
    paddingHorizontal: 16,
    paddingTop: 48,
    paddingBottom: 12,
  },
  headerTitle: {...typography.title, color: colors.textPrimary},
  sectionList: {
    paddingHorizontal: 16,
    paddingBottom: 16,
    gap: 8,
  },
  sectionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: colors.surfaceLight,
    marginRight: 8,
  },
  sectionChipActive: {backgroundColor: colors.primary},
  sectionText: {...typography.caption, color: colors.textMuted},
  sectionTextActive: {color: colors.textPrimary, fontWeight: '600'},
  grid: {paddingHorizontal: 16, paddingBottom: 20},
  row: {justifyContent: 'space-between', marginBottom: 12},
  cardWrapper: {position: 'relative'},
  progressBar: {
    height: 3,
    backgroundColor: colors.border,
    borderRadius: 2,
    marginTop: -3,
  },
  progressFill: {
    height: '100%',
    backgroundColor: colors.primary,
    borderRadius: 2,
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 40,
    gap: 12,
  },
  emptyTitle: {...typography.title, color: colors.textSecondary},
  emptyText: {
    ...typography.body,
    color: colors.textMuted,
    textAlign: 'center',
    lineHeight: 22,
  },
});
