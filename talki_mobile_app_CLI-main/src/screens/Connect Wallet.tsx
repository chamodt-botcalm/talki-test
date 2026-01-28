import React, { useEffect, useRef, useState, useMemo } from 'react';
import {
  Animated,
  BackHandler,
  Dimensions,
  Text,
  View,
  Pressable,
  Alert,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useAppKit, useAccount, useWalletInfo } from '@reown/appkit-react-native';

import { screenMap } from '../constants/screenMap';
import { getFCMToken } from '../services/fcmService';
import { newUser } from '../api/user';
import { useAppDispatch } from '../store/hooks';
import { setUser } from '../store/userSlice';
import { saveUser } from '../storage/userStorage';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

type RootStackParamList = {
  [key: string]: undefined;
};

export default function ConnectWallet() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  const { open } = useAppKit();
  const { address, isConnected } = useAccount();
  const { walletInfo } = useWalletInfo();

  const walletName = useMemo(() => {
    const name = (walletInfo?.name || walletInfo?.id || 'walletconnect').toString();
    return name.toLowerCase();
  }, [walletInfo]);

  const dispatch = useAppDispatch();

  const lastHandledAddressRef = useRef<string | null>(null);

  const [dimensions, setDimensions] = useState({
    width: Dimensions.get('window').width,
    height: Dimensions.get('window').height,
  });

  const slideAnim = useState(new Animated.Value(dimensions.height))[0];

  useEffect(() => {
    const subscription = Dimensions.addEventListener('change', ({ window }) => {
      setDimensions({
        width: window.width,
        height: window.height,
      });
    });

    return () => {
      subscription?.remove?.();
    };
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

  useEffect(() => {
    if (isConnected && address) {
      if (lastHandledAddressRef.current === address) return;
      lastHandledAddressRef.current = address;

      handleWalletConnected(address);
    } else {
      lastHandledAddressRef.current = null;
    }
  }, [isConnected, address]);

  const handleWalletConnected = async (walletAddress: string) => {
    try {
      const fcmToken = await getFCMToken();

      const user = await newUser({
        walletId: walletAddress,
        walletName: walletName, // ✅ dynamic wallet name
        token: fcmToken,
      });

      await saveUser(user);
      dispatch(setUser(user));

      if (user.profileSetup === 1) {
        navigation.navigate(screenMap.mainTabs);
      } else {
        navigation.navigate(screenMap.userAccount);
      }
    } catch (error) {
      console.error('Wallet connection error:', error);
      Alert.alert('Error', 'Failed to connect wallet. Please try again.');
    }
  };

  const handleConnectWallet = () => {
    open();
  };

  const BASE_WIDTH = 430;
  const BASE_HEIGHT = 932;

  const scaleWidth = (size: number) => (dimensions.width / BASE_WIDTH) * size;
  const scaleHeight = (size: number) => (dimensions.height / BASE_HEIGHT) * size;

  return (
    <View style={{ backgroundColor: '#232323', height: '100%', width: '100%' }}>
      <Animated.View
        style={{
          position: 'absolute',
          bottom: 0,
          height: scaleHeight(814),
          width: '100%',
          backgroundColor: '#FFFFFF',
          borderTopLeftRadius: 30,
          borderTopRightRadius: 30,
          transform: [{ translateY: slideAnim }],
        }}
      >
        <View style={{ flexDirection: 'column', alignItems: 'center', marginTop: scaleHeight(53) }}>
          <Text style={{ fontSize: 40, fontWeight: 'bold', fontFamily: 'Inter' }}>Welcome</Text>

          <Text style={{ fontSize: 14, fontWeight: '500', fontFamily: 'Inter', marginBottom: 90 }}>
            Connect Your Wallet
          </Text>
        </View>

        <Pressable
          onPress={handleConnectWallet}
          style={{
            alignSelf: 'center',
            backgroundColor: '#007AFF',
            paddingHorizontal: scaleWidth(40),
            paddingVertical: scaleHeight(15),
            borderRadius: 10,
            marginBottom: scaleHeight(30),
          }}
        >
          <Text style={{ color: 'white', fontSize: 16, fontWeight: '600', fontFamily: 'Inter' }}>
            Connect Wallet
          </Text>
        </Pressable>
      </Animated.View>
    </View>
  );
}
