import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  ActivityIndicator,
  Animated,
  Dimensions,
  FlatList,
  Linking,
  Modal,
  PanResponder,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import Video, {OnLoadData, OnProgressData} from 'react-native-video';
import {RouteProp, useNavigation, useRoute} from '@react-navigation/native';
import {StackNavigationProp} from '@react-navigation/stack';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import {RootStackParamList} from '../navigation/types';
import {SubtitleTrack} from '../api/addonTypes';
import {addonManager} from '../api/addonManager';
import {colors} from '../utils/colors';
import {formatEpisodeLabel} from '../utils/formatters';

type Nav = StackNavigationProp<RootStackParamList>;
type Route = RouteProp<RootStackParamList, 'Player'>;

const {width: SW, height: SH} = Dimensions.get('window');
const HIDE_CONTROLS_DELAY = 4000;

const SPEEDS = [0.5, 0.75, 1.0, 1.25, 1.5, 2.0];

function detectSubType(url: string): string {
  if (url.includes('.vtt') || url.includes('vtt')) return 'text/vtt';
  return 'application/x-subrip';
}

export default function PlayerScreen() {
  const navigation = useNavigation<Nav>();
  const route = useRoute<Route>();
  const {id, type, stream, name, season, episode} = route.params;

  const [paused, setPaused] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [buffering, setBuffering] = useState(true);
  const [showControls, setShowControls] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [speedIdx, setSpeedIdx] = useState(2); // default 1.0x

  // Subtitles
  const [subtitles, setSubtitles] = useState<SubtitleTrack[]>([]);
  const [selectedSubIdx, setSelectedSubIdx] = useState<number | null>(null); // null = off
  const [showSubPicker, setShowSubPicker] = useState(false);
  const [loadingSubs, setLoadingSubs] = useState(false);

  const controlsOpacity = useRef(new Animated.Value(1)).current;
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const videoRef = useRef<Video>(null);
  const progressBarWidth = useRef(SW - 140);

  const streamUrl = stream.url ?? '';
  const epLabel = formatEpisodeLabel(season, episode);
  const title = epLabel ? `${name}  ·  ${epLabel}` : name;
  const playbackRate = SPEEDS[speedIdx];

  // Load subtitles
  useEffect(() => {
    if (!id || !type) return;
    setLoadingSubs(true);
    addonManager
      .getSubtitlesFromAll(type, id)
      .then(subs => {
        setSubtitles(subs);
        // Auto-select English if available
        const enIdx = subs.findIndex(s =>
          s.lang?.toLowerCase().startsWith('en'),
        );
        if (enIdx !== -1) setSelectedSubIdx(enIdx);
      })
      .catch(() => {})
      .finally(() => setLoadingSubs(false));
  }, [id, type]);

  const showControlsTemporarily = useCallback(() => {
    Animated.timing(controlsOpacity, {
      toValue: 1,
      duration: 180,
      useNativeDriver: true,
    }).start();
    setShowControls(true);
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => {
      if (!paused) {
        Animated.timing(controlsOpacity, {
          toValue: 0,
          duration: 350,
          useNativeDriver: true,
        }).start(() => setShowControls(false));
      }
    }, HIDE_CONTROLS_DELAY);
  }, [controlsOpacity, paused]);

  useEffect(() => {
    showControlsTemporarily();
    return () => {
      if (hideTimer.current) clearTimeout(hideTimer.current);
    };
  }, [showControlsTemporarily]);

  const togglePause = useCallback(() => {
    setPaused(p => !p);
    showControlsTemporarily();
  }, [showControlsTemporarily]);

  const seek = useCallback(
    (seconds: number) => {
      const newTime = Math.max(0, Math.min(currentTime + seconds, duration));
      videoRef.current?.seek(newTime);
      setCurrentTime(newTime);
      showControlsTemporarily();
    },
    [currentTime, duration, showControlsTemporarily],
  );

  const seekToRatio = useCallback(
    (ratio: number) => {
      const newTime = Math.max(0, Math.min(ratio * duration, duration));
      videoRef.current?.seek(newTime);
      setCurrentTime(newTime);
      showControlsTemporarily();
    },
    [duration, showControlsTemporarily],
  );

  const onLoad = useCallback((data: OnLoadData) => {
    setDuration(data.duration);
    setBuffering(false);
  }, []);

  const onProgress = useCallback((data: OnProgressData) => {
    setCurrentTime(data.currentTime);
  }, []);

  const formatTime = (s: number): string => {
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = Math.floor(s % 60);
    if (h > 0)
      return `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
    return `${m}:${String(sec).padStart(2, '0')}`;
  };

  const progress = duration > 0 ? currentTime / duration : 0;

  const cycleSpeed = () => {
    setSpeedIdx(i => (i + 1) % SPEEDS.length);
    showControlsTemporarily();
  };

  // Progress bar pan responder
  const progressPan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderGrant: e => {
        const ratio = Math.max(
          0,
          Math.min(e.nativeEvent.locationX / progressBarWidth.current, 1),
        );
        seekToRatio(ratio);
      },
      onPanResponderMove: e => {
        const ratio = Math.max(
          0,
          Math.min(e.nativeEvent.locationX / progressBarWidth.current, 1),
        );
        seekToRatio(ratio);
      },
    }),
  ).current;

  // Build textTracks for Video
  const textTracks = subtitles.map(s => ({
    title: s.label || s.lang || 'Unknown',
    language: s.lang || 'und',
    type: detectSubType(s.url),
    uri: s.url,
  }));

  // Use index-based selection — more reliable than language matching on Android/ExoPlayer
  const selectedTextTrack =
    selectedSubIdx !== null && subtitles[selectedSubIdx]
      ? {type: 'index' as const, value: selectedSubIdx}
      : {type: 'disabled' as const};

  if (!streamUrl) {
    return (
      <View style={styles.errorContainer}>
        <Icon name="movie-off" size={64} color={colors.textMuted} />
        <Text style={styles.errorText}>No playable stream URL</Text>
        <TouchableOpacity
          style={styles.goBackBtn}
          onPress={() => navigation.goBack()}>
          <Text style={styles.goBackText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar hidden />

      <TouchableWithoutFeedback onPress={showControlsTemporarily}>
        <View style={styles.videoContainer}>
          <Video
            ref={videoRef}
            source={{uri: streamUrl}}
            style={styles.video}
            resizeMode="contain"
            paused={paused}
            rate={playbackRate}
            onLoad={onLoad}
            onProgress={onProgress}
            onBuffer={({isBuffering}) => setBuffering(isBuffering)}
            onError={e => setError(e.error?.errorString ?? 'Playback error')}
            progressUpdateInterval={500}
            playInBackground={false}
            ignoreSilentSwitch="ignore"
            textTracks={textTracks as any}
            selectedTextTrack={selectedTextTrack as any}
          />

          {/* Buffering spinner */}
          {buffering && !error && (
            <View style={styles.overlay}>
              <ActivityIndicator size="large" color={colors.primary} />
              <Text style={styles.bufferingText}>Buffering…</Text>
            </View>
          )}

          {/* Error */}
          {error && (
            <View style={styles.overlay}>
              <Icon name="alert-circle-outline" size={60} color={colors.error} />
              <Text style={styles.errorOverlayText}>{error}</Text>
              <View style={styles.errorBtns}>
                <TouchableOpacity
                  style={styles.retryBtn}
                  onPress={() => setError(null)}>
                  <Icon name="refresh" size={16} color="#fff" />
                  <Text style={styles.retryText}>Retry</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.extBtn}
                  onPress={() => Linking.openURL(streamUrl).catch(() => {})}>
                  <Icon name="open-in-new" size={16} color={colors.textPrimary} />
                  <Text style={styles.extBtnText}>External Player</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* ── Controls overlay ── */}
          <Animated.View
            style={[styles.controls, {opacity: controlsOpacity}]}
            pointerEvents={showControls ? 'box-none' : 'none'}>

            {/* TOP BAR */}
            <View style={styles.topBar}>
              <TouchableOpacity
                onPress={() => navigation.goBack()}
                style={styles.iconBtn}>
                <Icon name="arrow-left" size={28} color="#fff" />
              </TouchableOpacity>

              <View style={styles.titleBlock}>
                <Text style={styles.titleText} numberOfLines={1}>
                  {title}
                </Text>
              </View>

              <View style={styles.topRight}>
                {/* Subtitle button */}
                <TouchableOpacity
                  style={[
                    styles.iconBtn,
                    selectedSubIdx !== null && styles.iconBtnActive,
                  ]}
                  onPress={() => setShowSubPicker(true)}>
                  {loadingSubs ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <Icon
                      name="closed-caption"
                      size={24}
                      color={selectedSubIdx !== null ? colors.primary : '#fff'}
                    />
                  )}
                </TouchableOpacity>

                {/* Speed */}
                <TouchableOpacity onPress={cycleSpeed} style={styles.speedBtn}>
                  <Text style={styles.speedText}>{playbackRate}×</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* CENTER CONTROLS */}
            <View style={styles.centerRow}>
              <TouchableOpacity onPress={() => seek(-30)} style={styles.seekBtn}>
                <Icon name="rewind-30" size={44} color="#fff" />
                <Text style={styles.seekLabel}>30s</Text>
              </TouchableOpacity>

              <TouchableOpacity onPress={togglePause} style={styles.playBtn}>
                <Icon
                  name={paused ? 'play' : 'pause'}
                  size={52}
                  color="#fff"
                />
              </TouchableOpacity>

              <TouchableOpacity onPress={() => seek(30)} style={styles.seekBtn}>
                <Icon name="fast-forward-30" size={44} color="#fff" />
                <Text style={styles.seekLabel}>30s</Text>
              </TouchableOpacity>
            </View>

            {/* BOTTOM BAR */}
            <View style={styles.bottomBar}>
              <Text style={styles.timeText}>{formatTime(currentTime)}</Text>

              {/* Progress bar */}
              <View
                style={styles.progressTrack}
                {...progressPan.panHandlers}
                onLayout={e =>
                  (progressBarWidth.current = e.nativeEvent.layout.width)
                }>
                {/* Buffer background */}
                <View style={styles.progressBg} />
                {/* Filled */}
                <View
                  style={[
                    styles.progressFill,
                    {width: `${progress * 100}%`},
                  ]}
                />
                {/* Knob */}
                <View
                  style={[
                    styles.progressKnob,
                    {left: `${progress * 100}%`},
                  ]}
                />
              </View>

              <Text style={styles.timeText}>{formatTime(duration)}</Text>
            </View>
          </Animated.View>
        </View>
      </TouchableWithoutFeedback>

      {/* ── Persistent CC button — always visible regardless of controls ── */}
      {!error && (
        <TouchableOpacity
          style={[
            styles.persistentCC,
            selectedSubIdx !== null && styles.persistentCCActive,
          ]}
          onPress={() => {
            setShowSubPicker(true);
            showControlsTemporarily();
          }}
          activeOpacity={0.75}>
          {loadingSubs ? (
            <ActivityIndicator size="small" color="rgba(255,255,255,0.8)" />
          ) : (
            <Icon
              name="closed-caption"
              size={19}
              color={
                selectedSubIdx !== null ? colors.primary : 'rgba(255,255,255,0.75)'
              }
            />
          )}
        </TouchableOpacity>
      )}

      {/* ── Subtitle Picker Modal ── */}
      <Modal
        visible={showSubPicker}
        transparent
        animationType="slide"
        onRequestClose={() => setShowSubPicker(false)}>
        <TouchableWithoutFeedback onPress={() => setShowSubPicker(false)}>
          <View style={styles.subBackdrop}>
            <TouchableWithoutFeedback>
              <View style={styles.subSheet}>
                <View style={styles.subHandle} />
                <Text style={styles.subTitle}>Subtitles</Text>

                <FlatList
                  data={[{url: '', lang: 'off', label: 'Off'}, ...subtitles]}
                  keyExtractor={(_, i) => String(i)}
                  renderItem={({item, index}) => {
                    const isOff = item.lang === 'off';
                    const activeIdx = isOff ? null : index - 1;
                    const isActive = isOff
                      ? selectedSubIdx === null
                      : selectedSubIdx === activeIdx;

                    return (
                      <TouchableOpacity
                        style={[styles.subRow, isActive && styles.subRowActive]}
                        onPress={() => {
                          setSelectedSubIdx(isOff ? null : activeIdx);
                          setShowSubPicker(false);
                        }}>
                        <Icon
                          name={isOff ? 'closed-caption-outline' : 'closed-caption'}
                          size={20}
                          color={isActive ? colors.primary : colors.textSecondary}
                        />
                        <View style={styles.subRowInfo}>
                          <Text
                            style={[
                              styles.subLang,
                              isActive && {color: colors.primary},
                            ]}>
                            {item.label ||
                              (item.lang && item.lang.toUpperCase()) ||
                              'Unknown'}
                          </Text>
                        </View>
                        {isActive && (
                          <Icon
                            name="check"
                            size={18}
                            color={colors.primary}
                          />
                        )}
                      </TouchableOpacity>
                    );
                  }}
                />
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: '#000'},
  videoContainer: {flex: 1},
  video: {width: SW, height: SH},

  overlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.6)',
    gap: 14,
  },
  bufferingText: {color: 'rgba(255,255,255,0.8)', fontSize: 15, marginTop: 6},
  errorOverlayText: {
    color: colors.error,
    fontSize: 14,
    textAlign: 'center',
    paddingHorizontal: 40,
  },
  errorBtns: {flexDirection: 'row', gap: 12, marginTop: 6},
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.primary,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
  },
  retryText: {color: '#fff', fontWeight: '700'},
  extBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.12)',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  extBtnText: {color: '#fff', fontWeight: '600'},

  // Controls
  controls: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.3)',
    justifyContent: 'space-between',
  },

  // Top bar
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingTop: 14,
    paddingBottom: 8,
    backgroundColor: 'rgba(0,0,0,0.4)',
    gap: 8,
  },
  iconBtn: {
    padding: 8,
    borderRadius: 8,
  },
  iconBtnActive: {
    backgroundColor: 'rgba(108,79,240,0.25)',
  },
  titleBlock: {flex: 1},
  titleText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
    textShadowColor: 'rgba(0,0,0,0.8)',
    textShadowOffset: {width: 0, height: 1},
    textShadowRadius: 4,
  },
  topRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  speedBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  speedText: {color: '#fff', fontWeight: '700', fontSize: 13},

  // Center
  centerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 48,
  },
  seekBtn: {
    alignItems: 'center',
    gap: 2,
    padding: 8,
  },
  seekLabel: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 10,
    fontWeight: '600',
  },
  playBtn: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.3)',
    justifyContent: 'center',
    alignItems: 'center',
  },

  // Bottom bar
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 28,
    paddingTop: 8,
    gap: 10,
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  timeText: {
    color: 'rgba(255,255,255,0.9)',
    fontSize: 13,
    fontWeight: '600',
    minWidth: 46,
    textAlign: 'center',
  },
  progressTrack: {
    flex: 1,
    height: 20,
    justifyContent: 'center',
  },
  progressBg: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
  progressFill: {
    position: 'absolute',
    left: 0,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.primary,
  },
  progressKnob: {
    position: 'absolute',
    top: 3,
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#fff',
    marginLeft: -7,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 1},
    shadowOpacity: 0.5,
    shadowRadius: 2,
  },

  // Error / no stream
  errorContainer: {
    flex: 1,
    backgroundColor: colors.background,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 16,
  },
  errorText: {color: colors.textSecondary, fontSize: 16},
  goBackBtn: {
    backgroundColor: colors.primary,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  goBackText: {color: '#fff', fontWeight: '700'},

  // Subtitle modal
  subBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  subSheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingBottom: 32,
    maxHeight: SH * 0.6,
  },
  subHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.border,
    alignSelf: 'center',
    marginVertical: 12,
  },
  subTitle: {
    color: colors.textPrimary,
    fontSize: 17,
    fontWeight: '700',
    paddingHorizontal: 20,
    marginBottom: 12,
  },
  subRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
    gap: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  subRowActive: {
    backgroundColor: colors.primary + '18',
  },
  subRowInfo: {flex: 1},
  subLang: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: '500',
  },

  // Persistent CC button — always visible, bottom-right corner
  persistentCC: {
    position: 'absolute',
    bottom: 36,
    right: 14,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
    zIndex: 50,
    elevation: 12,
  },
  persistentCCActive: {
    backgroundColor: 'rgba(108,79,240,0.5)',
    borderColor: colors.primary + '90',
  },
});
