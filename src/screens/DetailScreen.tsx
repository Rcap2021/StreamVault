import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {RouteProp, useNavigation, useRoute} from '@react-navigation/native';
import {StackNavigationProp} from '@react-navigation/stack';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import {RootStackParamList} from '../navigation/types';
import {addonManager} from '../api/addonManager';
import {
  AddonManifest,
  AddonStreamResult,
  MetaDetail,
  Stream,
  Video,
} from '../api/addonTypes';
import {colors, typography} from '../utils/colors';
import {useLibraryStore} from '../store/libraryStore';
import {useSettingsStore} from '../store/settingsStore';
import {createDebridService} from '../utils/debridService';
import DetailHero from '../components/detail/DetailHero';
import EpisodeList from '../components/detail/EpisodeList';
import StreamItem from '../components/detail/StreamItem';
import CastRow from '../components/detail/CastRow';
import LoadingSpinner from '../components/common/LoadingSpinner';

type Nav = StackNavigationProp<RootStackParamList>;
type Route = RouteProp<RootStackParamList, 'Detail'>;

type Tab = 'overview' | 'streams' | 'episodes';

export default function DetailScreen() {
  const navigation = useNavigation<Nav>();
  const route = useRoute<Route>();
  const {id, type, name: routeName, poster: routePoster} = route.params;

  const [meta, setMeta] = useState<MetaDetail | null>(null);
  const [streamResults, setStreamResults] = useState<AddonStreamResult[]>([]);
  const [metaLoading, setMetaLoading] = useState(true);
  const [streamsLoading, setStreamsLoading] = useState(true);
  const [resolvingStream, setResolvingStream] = useState(false);
  const [activeTab, setActiveTab] = useState<Tab>('overview');
  const [selectedEpisode, setSelectedEpisode] = useState<Video | null>(null);

  const {addToWatchlist, removeFromWatchlist, toggleFavorite, getItem} =
    useLibraryStore();
  const libraryItem = getItem(id);
  const {debridProvider, realDebridKey, allDebridKey} = useSettingsStore();

  useEffect(() => {
    setMetaLoading(true);
    addonManager
      .getMetaFromFirst(type, id)
      .then(m => {
        setMeta(m);
        setMetaLoading(false);
        if (m?.type === 'series' && m.videos && m.videos.length > 0) {
          setActiveTab('episodes');
        }
      })
      .catch(() => setMetaLoading(false));

    addonManager
      .getStreamsFromAll(type, id)
      .then(results => {
        setStreamResults(results);
        setStreamsLoading(false);
      })
      .catch(() => setStreamsLoading(false));
  }, [id, type]);

  const handlePlayStream = useCallback(
    async (stream: Stream, addon: AddonManifest) => {
      // Direct URL — play immediately
      if (stream.url) {
        navigation.navigate('Player', {
          id,
          type,
          name: meta?.name ?? routeName ?? '',
          stream,
          poster: meta?.poster ?? routePoster,
        });
        return;
      }

      // Torrent stream (infoHash only) — needs debrid or external app
      if (stream.infoHash) {
        const apiKey =
          debridProvider === 'realdebrid'
            ? realDebridKey
            : debridProvider === 'alldebrid'
            ? allDebridKey
            : '';

        const debrid = createDebridService({
          provider: debridProvider,
          apiKey,
        });

        if (debrid && apiKey) {
          // Resolve infoHash → direct URL via debrid
          setResolvingStream(true);
          try {
            const resolvedUrl = await debrid.resolveStream(
              stream.infoHash,
              stream.fileIdx,
            );
            setResolvingStream(false);
            navigation.navigate('Player', {
              id,
              type,
              name: meta?.name ?? routeName ?? '',
              stream: {...stream, url: resolvedUrl},
              poster: meta?.poster ?? routePoster,
            });
          } catch (e) {
            setResolvingStream(false);
            Alert.alert(
              'Debrid Error',
              `Could not resolve stream: ${String(e)}`,
            );
          }
          return;
        }

        // No debrid configured
        Alert.alert(
          'Debrid Required',
          'This is a torrent stream. To play it, configure a debrid service (Real-Debrid or AllDebrid) in Settings.\n\nDebrid services cache torrents and give you instant direct links.',
          [
            {text: 'Cancel', style: 'cancel'},
            {
              text: 'Open Settings',
              onPress: () => navigation.navigate('Settings'),
            },
          ],
        );
        return;
      }

      // External-only stream
      Alert.alert('External Stream', 'This stream requires an external app.', [
        {text: 'OK'},
      ]);
    },
    [
      id,
      type,
      meta,
      routeName,
      routePoster,
      navigation,
      debridProvider,
      realDebridKey,
      allDebridKey,
    ],
  );

  const handlePlayEpisode = useCallback(
    (video: Video, stream: Stream, addon: AddonManifest) => {
      navigation.navigate('Player', {
        id,
        type,
        name: meta?.name ?? routeName ?? '',
        stream,
        videoId: video.id,
        season: video.season,
        episode: video.episode,
        poster: meta?.poster ?? routePoster,
      });
    },
    [id, type, meta, routeName, routePoster, navigation],
  );

  const allStreams = streamResults.flatMap(r =>
    r.streams.map(s => ({stream: s, addon: r.addon})),
  );

  const tabs: {key: Tab; label: string}[] = [
    {key: 'overview', label: 'Overview'},
    ...(type === 'series' ? [{key: 'episodes' as Tab, label: 'Episodes'}] : []),
    {key: 'streams', label: `Streams${allStreams.length > 0 ? ` (${allStreams.length})` : ''}`},
  ];

  if (metaLoading) return <LoadingSpinner fullScreen />;

  const displayName = meta?.name ?? routeName ?? '';
  const displayPoster = meta?.poster ?? routePoster;

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />

      {/* Back button floating */}
      <TouchableOpacity
        style={styles.backBtn}
        onPress={() => navigation.goBack()}>
        <Icon name="arrow-left" size={22} color={colors.textPrimary} />
      </TouchableOpacity>

      {/* Debrid resolving overlay */}
      {resolvingStream && (
        <View style={styles.resolvingOverlay}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.resolvingText}>Resolving stream via debrid…</Text>
        </View>
      )}

      <ScrollView showsVerticalScrollIndicator={false}>
        {meta ? (
          <DetailHero
            meta={meta}
            isInWatchlist={libraryItem?.isWatchlist ?? false}
            isFavorite={libraryItem?.isFavorite ?? false}
            onAddToWatchlist={() => {
              if (libraryItem?.isWatchlist) {
                removeFromWatchlist(id);
              } else {
                addToWatchlist({
                  id,
                  type,
                  name: displayName,
                  poster: displayPoster,
                });
              }
            }}
            onToggleFavorite={() => toggleFavorite(id)}
            onPressPlay={
              type === 'movie' && allStreams.length > 0
                ? () => handlePlayStream(allStreams[0].stream, allStreams[0].addon)
                : undefined
            }
          />
        ) : (
          <View style={styles.noMeta}>
            <Text style={styles.noMetaTitle}>{displayName}</Text>
          </View>
        )}

        {/* Tab bar */}
        <View style={styles.tabs}>
          {tabs.map(tab => (
            <TouchableOpacity
              key={tab.key}
              style={[styles.tab, activeTab === tab.key && styles.tabActive]}
              onPress={() => setActiveTab(tab.key)}>
              <Text
                style={[
                  styles.tabText,
                  activeTab === tab.key && styles.tabTextActive,
                ]}>
                {tab.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Tab content */}
        {activeTab === 'overview' && meta && (
          <View>
            <CastRow cast={meta.cast} director={meta.director} />
            {meta.awards && (
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Awards</Text>
                <Text style={styles.infoValue}>{meta.awards}</Text>
              </View>
            )}
            {meta.country && (
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Country</Text>
                <Text style={styles.infoValue}>{meta.country}</Text>
              </View>
            )}
            {meta.language && (
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Language</Text>
                <Text style={styles.infoValue}>{meta.language}</Text>
              </View>
            )}
          </View>
        )}

        {activeTab === 'episodes' && meta?.videos && meta.videos.length > 0 && (
          <EpisodeList
            videos={meta.videos}
            currentVideoId={selectedEpisode?.id}
            onSelectEpisode={async video => {
              setSelectedEpisode(video);
              const episodeStreams = await addonManager.getStreamsFromAll(
                type,
                video.id,
              );
              const first = episodeStreams.find(r => r.streams.length > 0);
              if (first) {
                handlePlayEpisode(video, first.streams[0], first.addon);
              } else {
                Alert.alert('No streams', 'No streams found for this episode.');
              }
            }}
          />
        )}

        {activeTab === 'streams' && (
          <View style={styles.streamList}>
            {streamsLoading ? (
              <LoadingSpinner />
            ) : allStreams.length === 0 ? (
              <View style={styles.noStreams}>
                <Icon name="movie-off" size={48} color={colors.textMuted} />
                <Text style={styles.noStreamsText}>
                  No streams found. Install a stream addon like Torrentio.
                </Text>
              </View>
            ) : (
              allStreams.map(({stream, addon}, idx) => (
                <StreamItem
                  key={`${addon.id}-${idx}`}
                  stream={stream}
                  addon={addon}
                  onPress={() => handlePlayStream(stream, addon)}
                />
              ))
            )}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: colors.background},
  backBtn: {
    position: 'absolute',
    top: 44,
    left: 16,
    zIndex: 10,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  noMeta: {padding: 80, alignItems: 'center'},
  noMetaTitle: {...typography.title, color: colors.textPrimary},
  tabs: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    marginBottom: 16,
  },
  tab: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
    marginRight: 4,
  },
  tabActive: {borderBottomColor: colors.primary},
  tabText: {...typography.body, color: colors.textMuted},
  tabTextActive: {color: colors.primary, fontWeight: '600'},
  streamList: {paddingHorizontal: 16, paddingBottom: 20},
  noStreams: {
    alignItems: 'center',
    paddingVertical: 40,
    gap: 12,
    paddingHorizontal: 24,
  },
  noStreamsText: {
    ...typography.body,
    color: colors.textMuted,
    textAlign: 'center',
    lineHeight: 22,
  },
  infoRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 8,
    gap: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  infoLabel: {
    ...typography.caption,
    color: colors.textMuted,
    width: 80,
    textTransform: 'uppercase',
    fontWeight: '600',
  },
  infoValue: {...typography.body, color: colors.textSecondary, flex: 1},
  resolvingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 100,
    gap: 16,
  },
  resolvingText: {
    ...typography.subtitle,
    color: colors.textPrimary,
  },
});
