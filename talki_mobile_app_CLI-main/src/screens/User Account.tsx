import React, { useEffect, useState } from 'react';
import {
  Animated,
  BackHandler,
  Dimensions,
  Image,
  Text,
  TextInput,
  View,
  Alert,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { images } from '../constants/images';
import { screenMap } from '../constants/screenMap';
import Button from '../components/reusable/Button';

import { newUser, updateUser, type BackendUser } from '../api/user';
import { saveUser, getUser as getStoredUser } from '../storage/userStorage';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { setUser } from '../store/userSlice';

type RootStackParamList = {
  [key: string]: undefined;
};

type TempUser = {
  walletAddress: string | null;
  walletName: string;
  fcmtoken: string | null;
};

const TEMP_KEY = 'talki:tempUser';

async function readTempUser(): Promise<TempUser | null> {
  try {
    const raw = await AsyncStorage.getItem(TEMP_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);

    return {
      walletAddress: parsed?.walletAddress ?? null,
      walletName: String(parsed?.walletName ?? 'walletconnect'),
      fcmtoken: parsed?.fcmtoken ?? null,
    };
  } catch {
    return null;
  }
}

export default function UserAccount() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const dispatch = useAppDispatch();
  const currentUser = useAppSelector(state => state.user.user);

  const [dimensions, setDimensions] = useState({
    width: Dimensions.get('window').width,
    height: Dimensions.get('window').height,
  });

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [walletAddressPreview, setWalletAddressPreview] = useState<string>('');

  const slideAnim = useState(new Animated.Value(dimensions.height))[0];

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

  // Prefill when editing / if user already exists
  useEffect(() => {
    if (currentUser) {
      setFirstName(currentUser.firstname || '');
      setLastName(currentUser.lastname || '');
      setUsername(currentUser.username || '');
      setEmail(currentUser.bio || '');
      setWalletAddressPreview(currentUser.walletAddress || '');
    }
  }, [currentUser]);

  // If currentUser missing, show wallet preview from tempUser
  useEffect(() => {
    (async () => {
      if (currentUser?.walletAddress) return;

      const temp = await readTempUser();
      if (!temp) return;

      if (temp.walletName === 'talki' && temp.walletAddress == null) {
        setWalletAddressPreview('Will be generated');
      } else {
        setWalletAddressPreview(temp.walletAddress || '');
      }
    })();
  }, [currentUser]);

  // Base dimensions (mobile: w-430 h-932, tablet: w-834 h-1194)
  const BASE_WIDTH = 430;
  const BASE_HEIGHT = 932;
  const TABLET_WIDTH = 834;
  const TABLET_HEIGHT = 1194;

  const isTablet = dimensions.width >= 600 || dimensions.height >= 1000;

  const currentBaseWidth = isTablet ? TABLET_WIDTH : BASE_WIDTH;
  const currentBaseHeight = isTablet ? TABLET_HEIGHT : BASE_HEIGHT;

  const scaleWidth = (size: number) => (dimensions.width / currentBaseWidth) * size;
  const scaleHeight = (size: number) => (dimensions.height / currentBaseHeight) * size;

  const scale = Math.min(
    dimensions.width / currentBaseWidth,
    dimensions.height / currentBaseHeight
  );

  /**
   * ✅ IMPORTANT:
   * If redux user is missing, create user using backend /newUser
   * using temp data saved from Welcome Page (talki:tempUser).
   */
  const ensureUser = async (): Promise<BackendUser> => {
    // 1) redux already has user
    if (currentUser?._id) return currentUser;

    // 2) try stored user from AsyncStorage (talki:user)
    const stored = await getStoredUser();
    if (stored?._id) {
      dispatch(setUser(stored));
      return stored;
    }

    // 3) create user from tempUser
    const temp = await readTempUser();
    if (!temp) {
      throw new Error('Wallet info not found. Please go back and try again.');
    }

    const created = await newUser({
      walletId: temp.walletAddress ?? null,
      walletName: temp.walletName,
      token: temp.fcmtoken ?? null,
    });

    await saveUser(created);
    dispatch(setUser(created));

    // clean temp user
    await AsyncStorage.removeItem(TEMP_KEY);

    return created;
  };

  const handleDone = async () => {
    if (submitting) return;

    if (!firstName.trim() || !lastName.trim() || !username.trim()) {
      Alert.alert('Missing Info', 'Please fill in all required fields');
      return;
    }

    try {
      setSubmitting(true);

      // ✅ FIX: create/get user if missing
      const user = await ensureUser();

      // If already setup, go main
      if (user.profileSetup === 1) {
        navigation.navigate(screenMap.mainTabs);
        return;
      }

      const updatedUser = await updateUser(user._id, {
        firstname: firstName.trim(),
        lastname: lastName.trim(),
        username: username.trim(),
        bio: email.trim(),
      });

      await saveUser(updatedUser);
      dispatch(setUser(updatedUser));
      navigation.navigate(screenMap.mainTabs);
    } catch (e: any) {
      Alert.alert('Error', e?.message || 'Failed to save profile');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={{ backgroundColor: '#232323', width: '100%', height: '100%' }}>
      <Animated.View
        style={{
          position: 'absolute',
          bottom: 0,
          height: isTablet ? scaleHeight(954) : scaleHeight(814),
          width: '100%',
          backgroundColor: '#FFFFFF',
          borderTopLeftRadius: 30,
          borderTopRightRadius: 30,
          transform: [{ translateY: slideAnim }],
        }}
      >
        <View
          style={{
            position: 'absolute',
            bottom: 0,
            backgroundColor: '#FFFFFF',
            width: '100%',
            height: isTablet ? scaleHeight(954) : scaleHeight(814),
            borderTopLeftRadius: 30,
            borderTopRightRadius: 30,
          }}
        >
          <View
            style={{
              backgroundColor: '#AEAEB2',
              height: scaleHeight(5),
              width: scaleWidth(83),
              borderRadius: 6,
              alignSelf: 'center',
              marginTop: isTablet ? scaleHeight(20) : scaleHeight(11),
            }}
          />

          <View
            style={{
              flexDirection: 'column',
              alignItems: 'center',
              marginTop: isTablet ? scaleHeight(106) : scaleHeight(65),
            }}
          >
            <Image
              source={images.camera}
              style={{
                marginBottom: isTablet ? scaleHeight(67) : scaleHeight(49),
                width: isTablet ? scaleWidth(108) : scaleWidth(66),
                height: isTablet ? scaleHeight(108) : scaleHeight(66),
                resizeMode: 'contain',
              }}
            />

            {/* First Name */}
            <View style={{ alignItems: 'flex-start', marginBottom: 16 }}>
              <Text
                style={{
                  marginBottom: isTablet ? scaleHeight(4) : scaleHeight(10),
                  color: '#8C8C8C',
                }}
              >
                First Name
              </Text>
              <TextInput
                value={firstName}
                onChangeText={setFirstName}
                placeholder="Sara"
                placeholderTextColor="#A4A4A4"
                style={{
                  width: isTablet ? scaleWidth(491) : scaleWidth(371),
                  backgroundColor: '#F6F6F6',
                  borderRadius: 10,
                  borderWidth: 1,
                  borderColor: '#EEE7E7',
                  paddingLeft: isTablet ? scaleWidth(17) : scaleWidth(13),
                  paddingVertical: isTablet ? scaleHeight(14) : scaleHeight(12),
                }}
              />
            </View>

            {/* Last Name */}
            <View style={{ alignItems: 'flex-start', marginBottom: 16 }}>
              <Text
                style={{
                  marginBottom: isTablet ? scaleHeight(4) : scaleHeight(10),
                  color: '#8C8C8C',
                }}
              >
                Last Name
              </Text>
              <TextInput
                value={lastName}
                onChangeText={setLastName}
                placeholder="Singh"
                placeholderTextColor="#A4A4A4"
                style={{
                  width: isTablet ? scaleWidth(491) : scaleWidth(371),
                  backgroundColor: '#F6F6F6',
                  borderRadius: 10,
                  borderWidth: 1,
                  borderColor: '#EEE7E7',
                  paddingLeft: isTablet ? scaleWidth(17) : scaleWidth(13),
                  paddingVertical: isTablet ? scaleHeight(14) : scaleHeight(12),
                }}
              />
            </View>

            {/* Email */}
            <View style={{ alignItems: 'flex-start', marginBottom: 16 }}>
              <Text
                style={{
                  marginBottom: isTablet ? scaleHeight(4) : scaleHeight(10),
                  color: '#8C8C8C',
                }}
              >
                Email
              </Text>
              <TextInput
                value={email}
                onChangeText={setEmail}
                placeholder="Email"
                placeholderTextColor="#A4A4A4"
                style={{
                  width: isTablet ? scaleWidth(491) : scaleWidth(371),
                  backgroundColor: '#F6F6F6',
                  borderRadius: 10,
                  borderWidth: 1,
                  borderColor: '#EEE7E7',
                  paddingLeft: isTablet ? scaleWidth(17) : scaleWidth(13),
                  paddingVertical: isTablet ? scaleHeight(14) : scaleHeight(12),
                }}
              />
            </View>

            {/* Username */}
            <View style={{ alignItems: 'flex-start', marginBottom: 16 }}>
              <Text
                style={{
                  marginBottom: isTablet ? scaleHeight(4) : scaleHeight(10),
                  color: '#8C8C8C',
                }}
              >
                Username
              </Text>
              <TextInput
                value={username}
                onChangeText={setUsername}
                placeholder="Username"
                placeholderTextColor="#A4A4A4"
                autoCapitalize="none"
                style={{
                  width: isTablet ? scaleWidth(491) : scaleWidth(371),
                  backgroundColor: '#F6F6F6',
                  borderRadius: 10,
                  borderWidth: 1,
                  borderColor: '#EEE7E7',
                  paddingLeft: isTablet ? scaleWidth(17) : scaleWidth(13),
                  paddingVertical: isTablet ? scaleHeight(14) : scaleHeight(12),
                }}
              />
            </View>

            {/* Wallet Address */}
            <View style={{ alignItems: 'flex-start', marginBottom: 16 }}>
              <Text
                style={{
                  marginBottom: isTablet ? scaleHeight(4) : scaleHeight(10),
                  color: '#8C8C8C',
                }}
              >
                Wallet Address
              </Text>
              <TextInput
                value={currentUser?.walletAddress || walletAddressPreview || ''}
                editable={false}
                placeholder="0x..."
                placeholderTextColor="#A4A4A4"
                style={{
                  width: isTablet ? scaleWidth(491) : scaleWidth(371),
                  backgroundColor: '#F0F0F0',
                  borderRadius: 10,
                  borderWidth: 1,
                  borderColor: '#EEE7E7',
                  paddingLeft: isTablet ? scaleWidth(17) : scaleWidth(13),
                  paddingVertical: isTablet ? scaleHeight(14) : scaleHeight(12),
                  color: '#666',
                }}
              />
            </View>
          </View>

          <Button
            style={{
              position: 'absolute',
              bottom: isTablet ? scaleHeight(116) : scaleHeight(80),
              left: isTablet
                ? (dimensions.width - scaleWidth(490)) / 2
                : (dimensions.width - scaleWidth(371)) / 2,
            }}
            width={isTablet ? scaleWidth(490) : scaleWidth(371)}
            height={isTablet ? scaleHeight(73) : scaleHeight(60)}
            fontSize={scale * 20}
            disabled={submitting}
            onPress={handleDone}
          >
            {submitting ? 'Saving...' : 'Done'}
          </Button>
        </View>
      </Animated.View>
    </View>
  );
}
