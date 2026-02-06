import React, { useEffect, useMemo, useState } from 'react';
import {
  BackHandler,
  Dimensions,
  Image,
  Pressable,
  Text,
  View,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';

import MessageBottom from '../../components/messageBottom';
import Messages from '../../components/messages';
import { images } from '../../constants/images';
import { screenMap } from '../../constants/screenMap';
import { getUser } from '../../storage/userStorage';
import type { BackendUser, UserListItem } from '../../api/user';
import { useChatSelectionStore } from '../../components/MessageList';

type RouteParams = {
  otherUser?: UserListItem; // passed from MessageList (mobile)
};

function displayName(u?: Partial<UserListItem>) {
  if (!u) return '';
  return u.username || `${u.firstname || ''} ${u.lastname || ''}`.trim() || 'User';
}

export default function Message_Screen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const params = (route.params || {}) as RouteParams;

  // Tablet mode fallback (selected user stored)
  const { selectedUser } = useChatSelectionStore();

  const [me, setMe] = useState<BackendUser | null>(null);
  const [dimensions, setDimensions] = useState({
    width: Dimensions.get('window').width,
    height: Dimensions.get('window').height,
  });

  // Prefer explicit route params (mobile), else fallback to store (tablet)
  const other = useMemo<UserListItem | null>(() => {
    return (params.otherUser as UserListItem) || selectedUser || null;
  }, [params.otherUser, selectedUser]);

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
    (async () => {
      const u = await getUser();
      setMe(u);
    })().catch(() => setMe(null));
  }, []);

  const BASE_WIDTH = 430;
  const BASE_HEIGHT = 932;
  const TABLET_WIDTH = 834;
  const TABLET_HEIGHT = 1194;

  const isTablet = dimensions.width >= 600 || dimensions.height >= 1000;
  const currentBaseWidth = isTablet ? TABLET_WIDTH : BASE_WIDTH;
  const currentBaseHeight = isTablet ? TABLET_HEIGHT : BASE_HEIGHT;

  const scaleWidth = (size: number) => (dimensions.width / currentBaseWidth) * size;
  const scaleHeight = (size: number) => (dimensions.height / currentBaseHeight) * size;

  const headerName = displayName(other || undefined);
  const headerImage = other?.image ? { uri: other.image } : images.oval;

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: '#232323' }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      {/* Title Bar */}
      <View
        style={{
          paddingTop: isTablet ? scaleHeight(4) : scaleHeight(60),
          backgroundColor: isTablet ? '#F6F5FA' : '#232323',
          paddingBottom: isTablet ? scaleHeight(5) : scaleHeight(20),
          borderTopRightRadius: isTablet ? 30 : 0,
          overflow: 'hidden',
        }}
      >
        <View
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            paddingHorizontal: scaleWidth(20),
          }}
        >
          {!isTablet ? (
            <>
              <Pressable onPress={() => navigation.goBack()}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                  <Image
                    source={images.backk}
                    style={{ width: 14, height: 14, tintColor: '#D9FD00' }}
                  />
                  <Text style={{ color: '#D9FD00', fontSize: 16 }}>Chats</Text>
                </View>
              </Pressable>

              <View style={{ flexDirection: 'column', alignItems: 'center' }}>
                {/* ✅ FIX: navigate to InfoScreen WITH other user */}
                <Pressable
                  onPress={() => {
                    if (!other) return; // no selected chat
                    navigation.navigate(screenMap.infoScreen, { user: other });
                  }}
                >
                  <Text style={{ color: '#FFFFFF', fontSize: 16 }} numberOfLines={1}>
                    {headerName || 'Chat'}
                  </Text>
                  <Text style={{ color: '#787878', fontSize: 12 }}>
                    {other ? 'Online/Last seen' : 'Select a chat'}
                  </Text>
                </Pressable>
              </View>

              <Image source={headerImage} style={{ width: 34, height: 34 }} />
            </>
          ) : (
            <>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
                <Pressable
                  onPress={() => {
                    if (!other) return;
                    navigation.navigate(screenMap.infoScreen, { user: other });
                  }}
                >
                  <Image source={headerImage} style={{ width: 52, height: 52 }} />
                </Pressable>

                <View style={{ flexDirection: 'column', alignItems: 'flex-start' }}>
                  <Pressable
                    onPress={() => {
                      if (!other) return;
                      navigation.navigate(screenMap.infoScreen, { user: other });
                    }}
                  >
                    <Text style={{ color: '#000000', fontSize: 16 }} numberOfLines={1}>
                      {headerName || 'Chat'}
                    </Text>
                    <Text style={{ color: '#037EE5', fontSize: 12 }}>Online</Text>
                  </Pressable>
                </View>
              </View>

              <Image
                source={images.telephone}
                style={{ width: 17, height: 17, tintColor: '#037EE5' }}
              />
            </>
          )}
        </View>
      </View>

      {/* Messages Area */}
      <View style={{ flex: 1, backgroundColor: '#FFFFFF' }}>
        <View style={{ paddingTop: 10 }}>
          <Text
            style={{
              marginTop: 10,
              alignSelf: 'center',
              color: '#787878',
              fontSize: 10,
            }}
          >
            {new Date().toLocaleDateString()}
          </Text>

          {me?._id && other?.userid ? (
            <Messages myId={me._id} otherId={other.userid} />
          ) : (
            <View style={{ padding: 20 }}>
              <Text style={{ color: '#787878', textAlign: 'center' }}>
                {me?._id ? 'Select a chat to view messages.' : 'Please login / create a user first.'}
              </Text>
            </View>
          )}
        </View>

        <MessageBottom />
      </View>
    </KeyboardAvoidingView>
  );
}
