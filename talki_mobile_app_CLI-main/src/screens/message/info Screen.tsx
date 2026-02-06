import {
  View,
  Modal,
  Text,
  Dimensions,
  StyleSheet,
  Animated,
  BackHandler,
  Image,
  Pressable,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Switch,
} from 'react-native';
import React, { useEffect, useMemo, useState } from 'react';
import { useNavigation, useRoute } from '@react-navigation/native';

import { images } from '../../constants/images';
import { screenMap } from '../../constants/screenMap';

import { getUser as getStoredUser } from '../../storage/userStorage';
import {
  type BackendUser,
  type UserListItem,
  getUserByUsername,
  blockUser,
} from '../../api/user';

type RouteParams = {
  user?: BackendUser | UserListItem; // passed from Message_Screen (other user)
  username?: string; // optional
};

function truncateMiddle(str: string, left = 10, right = 6) {
  if (!str) return '';
  if (str.length <= left + right + 3) return str;
  return `${str.slice(0, left)}...${str.slice(-right)}`;
}

function isHttpUrl(s?: string) {
  return !!s && (s.startsWith('http://') || s.startsWith('https://'));
}

function pickId(u: BackendUser | UserListItem | null): string {
  if (!u) return '';
  return (u as any)._id || (u as any).userid || '';
}

function pickUsername(u: BackendUser | UserListItem | null): string {
  if (!u) return '';
  return (u as any).username || '';
}

function pickDisplayName(u: BackendUser | UserListItem | null): string {
  if (!u) return '';
  const first = (u as any).firstname || '';
  const last = (u as any).lastname || '';
  const full = `${first} ${last}`.trim();
  return full || (u as any).username || 'User';
}

function pickWallet(u: BackendUser | UserListItem | null): string {
  if (!u) return '';
  return (u as any).walletAddress || '';
}

function pickWalletName(u: BackendUser | UserListItem | null): string {
  if (!u) return '';
  return (u as any).walletName || '';
}

function pickBio(u: BackendUser | UserListItem | null): string {
  if (!u) return '';
  return (u as any).bio || '';
}

function pickImage(u: BackendUser | UserListItem | null): any {
  const img = u ? (u as any).image : '';
  if (img && isHttpUrl(img)) return { uri: img };
  return images.oval;
}

const InfoScreen = () => {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const params = (route.params || {}) as RouteParams;

  const [visible, setVisible] = useState(false);

  const [dimensions, setDimensions] = useState({
    width: Dimensions.get('window').width,
    height: Dimensions.get('window').height,
  });

  const slideAnim = useState(new Animated.Value(dimensions.height))[0];

  const [me, setMe] = useState<BackendUser | null>(null);
  const [target, setTarget] = useState<BackendUser | UserListItem | null>(null);
  const [loading, setLoading] = useState(true);

  // for block/unblock (optional)
  const [blockLoading, setBlockLoading] = useState(false);
  const [isBlocked, setIsBlocked] = useState(false);

  // keep UI options state (NOT backend-driven, but UI preserved)
  const [notifications, setNotifications] = useState(true);

  // Responsive base dimensions
  const BASE_WIDTH = 430;
  const BASE_HEIGHT = 932;
  const TABLET_WIDTH = 834;
  const TABLET_HEIGHT = 1194;

  const isTablet = dimensions.width >= 600 || dimensions.height >= 1000;
  const currentBaseWidth = isTablet ? TABLET_WIDTH : BASE_WIDTH;
  const currentBaseHeight = isTablet ? TABLET_HEIGHT : BASE_HEIGHT;

  const scaleWidth = (size: number) => (dimensions.width / currentBaseWidth) * size;
  const scaleHeight = (size: number) => (dimensions.height / currentBaseHeight) * size;

  useEffect(() => {
    const subscription = Dimensions.addEventListener('change', ({ window }) => {
      setDimensions({ width: window.width, height: window.height });
    });
    return () => subscription?.remove?.();
  }, []);

  useEffect(() => {
    const backAction = () => {
      navigation.goBack();
      return true;
    };
    const backHandler = BackHandler.addEventListener('hardwareBackPress', backAction);
    return () => backHandler.remove();
  }, [navigation]);

  useEffect(() => {
    Animated.timing(slideAnim, {
      toValue: 0,
      duration: 500,
      useNativeDriver: true,
    }).start();
  }, [slideAnim]);

  // ✅ Load me + choose target = params.user (other) OR params.username OR me
  useEffect(() => {
    let mounted = true;

    (async () => {
      try {
        setLoading(true);

        const stored = await getStoredUser();
        if (!mounted) return;
        setMe(stored);

        if (params.user) {
          setTarget(params.user);

          // if list provided has block flags
          const b = (params.user as any).blockbyme ?? (params.user as any).blocked;
          if (typeof b === 'boolean') setIsBlocked(b);

          return;
        }

        if (params.username) {
          const u = await getUserByUsername(params.username);
          if (!mounted) return;
          setTarget(u);
          return;
        }

        // fallback: show me
        setTarget(stored);
      } catch {
        if (!mounted) return;
        setTarget(null);
      } finally {
        if (!mounted) return;
        setLoading(false);
      }
    })();

    return () => {
      mounted = false;
    };
  }, [params.user, params.username]);

  // ✅ Refresh target from backend using username (keeps info accurate)
  useEffect(() => {
    let mounted = true;

    (async () => {
      try {
        const uname = pickUsername(target);
        if (!uname) return;

        const refreshed = await getUserByUsername(uname);
        if (!mounted) return;

        if (refreshed) {
          setTarget(refreshed);
          const b = (refreshed as any).blockbyme ?? (refreshed as any).blocked;
          if (typeof b === 'boolean') setIsBlocked(b);

          // If backend user has notifications setting, use it (optional)
          if (typeof (refreshed as any).notifications === 'boolean') {
            setNotifications((refreshed as any).notifications);
          }
        }
      } catch {
        // ignore
      }
    })();

    return () => {
      mounted = false;
    };
  }, [pickUsername(target)]);

  const meId = useMemo(() => (me ? me._id : ''), [me]);
  const targetId = useMemo(() => pickId(target), [target]);

  const viewingSelf = useMemo(() => {
    if (!meId || !targetId) return false;
    return String(meId) === String(targetId);
  }, [meId, targetId]);

  const titleName = pickDisplayName(target);
  const username = pickUsername(target);
  const bio = pickBio(target);
  const wallet = pickWallet(target);
  const walletName = pickWalletName(target);
  const avatarSource = pickImage(target);

  const styles = StyleSheet.create({
    modalBackground: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.5)',
      justifyContent: 'flex-end',
      alignItems: 'center',
    },
    modalBox: {
      width: scaleWidth(280),
      backgroundColor: 'white',
      borderRadius: 12,
      padding: scaleWidth(20),
      alignItems: 'center',
    },
    modalTitle: {
      fontSize: 18,
      fontWeight: '600',
      marginBottom: scaleHeight(15),
      textAlign: 'center',
    },
  });

  const divider = (
    <View
      style={{
        borderBottomColor: '#C6C6C8',
        borderBottomWidth: 1,
        width: isTablet ? scaleWidth(735) : scaleWidth(380),
        alignSelf: 'center',
      }}
    />
  );

  const row = (label: string, onPress?: () => void, right?: React.ReactNode, danger = false) => {
    return (
      <Pressable
        disabled={!onPress}
        onPress={onPress}
        style={{
          paddingVertical: isTablet ? scaleHeight(18) : scaleHeight(14),
          paddingHorizontal: isTablet ? scaleWidth(34) : scaleWidth(18),
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <Text style={{ color: danger ? '#FE3B30' : '#037EE5', fontSize: 16 }}>{label}</Text>
        {right ? right : null}
      </Pressable>
    );
  };

  const onToggleBlock = async () => {
    if (!meId || !targetId) return;
    if (viewingSelf) return;

    try {
      setBlockLoading(true);
      const next = !isBlocked;
      await blockUser(meId, targetId, next);
      setIsBlocked(next);
    } catch (e: any) {
      Alert.alert('Failed', e?.message || 'Could not update block status');
    } finally {
      setBlockLoading(false);
    }
  };

  return (
    <View style={{ backgroundColor: '#232323', flex: 1, height: '100%' }}>
      {/* Top Bar */}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingHorizontal: scaleWidth(14),
          marginTop: scaleHeight(73),
        }}
      >
        <Pressable
          onPress={() => (isTablet ? navigation.navigate(screenMap.chatScreen) : navigation.goBack())}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: scaleWidth(9) }}>
            <Image
              source={images.backk}
              style={{
                width: scaleWidth(14),
                height: scaleHeight(14),
                tintColor: '#D9FD00',
                resizeMode: 'contain',
              }}
            />
            <Text style={{ color: '#D9FD00', fontSize: 18 }}>Back</Text>
          </View>
        </Pressable>

        <Text style={{ color: '#D9FD00', fontSize: 18 }}>Info</Text>

        {/* Edit only for self */}
        {viewingSelf ? (
          <Pressable onPress={() => navigation.navigate(screenMap.infoEdit)}>
            <Text style={{ color: '#D9FD00', fontSize: 18 }}>Edit</Text>
          </Pressable>
        ) : (
          <View style={{ width: scaleWidth(40) }} />
        )}
      </View>

      {/* Sheet */}
      <Animated.View
        style={{
          backgroundColor: '#FFFFFF',
          height: isTablet ? '90%' : scaleHeight(811),
          width: '100%',
          position: 'absolute',
          bottom: 0,
          borderTopLeftRadius: 30,
          borderTopRightRadius: 30,
          overflow: 'hidden',
          transform: [{ translateY: slideAnim }],
        }}
      >
        {loading ? (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
            <ActivityIndicator />
            <Text style={{ marginTop: 10, color: '#787878' }}>Loading info...</Text>
          </View>
        ) : (
          <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
            {/* Pull bar */}
            <View
              style={{
                backgroundColor: '#AEAEB2',
                width: scaleWidth(63),
                height: scaleHeight(6),
                borderRadius: 6,
                position: 'absolute',
                left: (dimensions.width - scaleWidth(63)) / 2,
                top: scaleWidth(11),
              }}
            />

            {/* Header */}
            <View
              style={{
                marginTop: scaleHeight(40),
                height: scaleHeight(92),
                width: '100%',
                backgroundColor: '#F6F6F6',
                justifyContent: 'center',
                borderBottomColor: '#C6C6C8',
                borderBottomWidth: 1,
              }}
            >
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  paddingHorizontal: 30,
                  justifyContent: 'space-between',
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: scaleWidth(30) }}>
                  <Image
                    source={avatarSource}
                    style={{
                      width: scaleWidth(66),
                      height: scaleHeight(66),
                      resizeMode: 'cover',
                      borderRadius: 40,
                    }}
                  />
                  <View style={{ flexDirection: 'column' }}>
                    <Text style={{ fontSize: 19 }} numberOfLines={1}>
                      {titleName || 'User'}
                    </Text>
                    <Text style={{ color: '#037EE5', fontSize: 15 }}>
                      {viewingSelf ? 'Your profile' : 'Contact'}
                    </Text>
                  </View>
                </View>

                <TouchableOpacity onPress={() => setVisible(true)}>
                  <Image
                    source={images.telephone}
                    style={{
                      width: scaleWidth(22),
                      height: scaleHeight(22),
                      tintColor: '#037EE5',
                      resizeMode: 'contain',
                    }}
                  />
                </TouchableOpacity>
              </View>
            </View>

            {/* Wallet Name */}
            <View style={{ backgroundColor: isTablet ? '#F6F6F6' : 'transparent', marginTop: isTablet ? scaleHeight(20) : 0 }}>
              <View style={{ marginLeft: isTablet ? scaleWidth(34) : scaleWidth(18), marginTop: scaleHeight(10) }}>
                <View style={{ flexDirection: 'column', paddingVertical: isTablet ? scaleHeight(16) : scaleHeight(12) }}>
                  <Text>Wallet</Text>
                  <Text style={{ color: '#00B12C' }}>{wallet ? truncateMiddle(wallet, 12, 8) : '-'}</Text>
                </View>
              </View>
              {divider}
            </View>

            {/* Wallet Address */}
            <View style={{ backgroundColor: isTablet ? '#F6F6F6' : 'transparent' }}>
              <View style={{ marginLeft: isTablet ? scaleWidth(34) : scaleWidth(18) }}>
                <View style={{ flexDirection: 'column', paddingVertical: isTablet ? scaleHeight(16) : scaleHeight(12) }}>
                  <Text>Wallet #</Text>
                  <Text style={{ color: '#037EE5' }}>{wallet ? truncateMiddle(wallet, 12, 8) : '-'}</Text>
                </View>
              </View>
              {divider}
            </View>

            {/* Bio */}
            <View style={{ backgroundColor: isTablet ? '#F6F6F6' : 'transparent' }}>
              <View style={{ marginLeft: isTablet ? scaleWidth(34) : scaleWidth(18) }}>
                <View style={{ flexDirection: 'column', paddingVertical: isTablet ? scaleHeight(16) : scaleHeight(12) }}>
                  <Text>Bio</Text>
                  <Text numberOfLines={3}>{bio || '-'}</Text>
                </View>
              </View>
              {divider}
            </View>

            {/* Username */}
            <View>
              <View style={{ marginLeft: isTablet ? scaleWidth(22) : scaleWidth(18), marginTop: isTablet ? scaleHeight(24) : scaleHeight(16) }}>
                <View style={{ flexDirection: 'column', paddingVertical: isTablet ? scaleHeight(16) : scaleHeight(12) }}>
                  <Text>username</Text>
                  <Text style={{ color: '#037EE5' }}>{username ? `@${username}` : '-'}</Text>
                </View>
              </View>
              {divider}
            </View>

            {/* ✅ UI options restored (as requested) */}
            <View style={{ marginTop: scaleHeight(8) }}>
              {/* Send Message */}
              {row('Send Message', () => navigation.goBack())}
              {divider}

              {/* Share Wallet */}
              {row('Share Wallet', () => {
                // keep UI; you can later integrate Share API here
              })}
              {divider}

              {/* Start Secret chat */}
              {row('Start Secret chat', () => {
                // keep UI; feature placeholder
              })}
              {divider}

              {/* Shared Media */}
              {row('Shared Media', () => {
                // keep UI; you can navigate to a media screen later
              }, <Text style={{ color: '#8E8E93', fontSize: 14 }}>{'>'}</Text>)}
              {divider}

              {/* Notifications */}
              <View
                style={{
                  paddingVertical: isTablet ? scaleHeight(18) : scaleHeight(14),
                  paddingHorizontal: isTablet ? scaleWidth(34) : scaleWidth(18),
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <Text style={{ color: '#037EE5', fontSize: 16 }}>Notifications</Text>
                <Switch value={notifications} onValueChange={setNotifications} />
              </View>
              {divider}

              {/* Group In Common */}
              {row('Group In Common', () => {
                // keep UI; placeholder
              }, <Text style={{ color: '#8E8E93', fontSize: 14 }}>{'>'}</Text>)}
              {divider}
            </View>

            {/* Block user (only if viewing other user) */}
            {!viewingSelf && (
              <View style={{ marginTop: scaleHeight(18), backgroundColor: '#F6F6F6' }}>
                <Pressable
                  disabled={blockLoading}
                  onPress={onToggleBlock}
                  style={{
                    paddingVertical: isTablet ? scaleHeight(18) : scaleHeight(14),
                    paddingHorizontal: isTablet ? scaleWidth(34) : scaleWidth(18),
                  }}
                >
                  <Text style={{ color: '#FE3B30', fontSize: 16 }}>
                    {blockLoading ? 'Please wait...' : isBlocked ? 'Unblock User' : 'Block User'}
                  </Text>
                </Pressable>
              </View>
            )}
          </ScrollView>
        )}
      </Animated.View>

      {/* Call Modal (kept same structure) */}
      <Modal
        visible={visible}
        animationType="slide"
        transparent
        onRequestClose={() => setVisible(false)}
      >
        <View style={styles.modalBackground}>
          <View style={styles.modalBox}>
            <TouchableOpacity onPress={() => navigation.navigate(screenMap.videoRinging)}>
              <Text style={styles.modalTitle}>Video Call Ringing</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => navigation.navigate(screenMap.audioRinging)}>
              <Text style={styles.modalTitle}>Audio Call Ringing</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => navigation.navigate(screenMap.incomingVideoCall)}>
              <Text style={styles.modalTitle}>Incoming Video Call</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => navigation.navigate(screenMap.incomingAudioCall)}>
              <Text style={styles.modalTitle}>Incoming Audio Calling</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => navigation.navigate(screenMap.videoCallAnswer)}>
              <Text style={styles.modalTitle}>Video Call Answer</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => navigation.navigate(screenMap.audioCallAnswer)}>
              <Text style={styles.modalTitle}>Audio Call Answer</Text>
            </TouchableOpacity>

            <Pressable onPress={() => setVisible(false)} style={{ marginTop: 10 }}>
              <Text style={{ color: '#037EE5', fontWeight: '600' }}>Close</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
};

export default InfoScreen;
