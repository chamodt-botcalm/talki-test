import { newUser } from '../api/user';

/**
 * Talki backend updates the FCM token on the /newUser endpoint
 * (it upserts the user by walletName + walletAddress and overwrites fcmtoken).
 */
export const updateFCMToken = async (walletId: string, walletName: string, fcmToken: string | null) => {
  try {
    const user = await newUser({
      walletId,
      walletName,
      token: fcmToken,
    });
    return user;
  } catch (error) {
    console.error('Failed to update FCM token:', error);
    throw error;
  }
};
