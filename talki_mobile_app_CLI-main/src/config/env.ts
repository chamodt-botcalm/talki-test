import { Platform } from 'react-native';

/**
 * ✅ Talki API / Socket base URL
 *
 * The backend runs on your PC/Laptop. Your phone/emulator must reach it over the network.
 *
 * Quick guide:
 * - Android Emulator:  http://10.0.2.2:3001
 * - iOS Simulator:    http://localhost:3001
 * - Real Device:      http://YOUR_PC_LAN_IP:3001  (PC and phone must be on same Wi‑Fi)
 */

export const API_PORT = 3001;

// 🔥 CHANGE THIS when using a physical phone
export const REAL_DEVICE_HOST = '10.16.153.227';

const ANDROID_EMULATOR_HOST = '10.0.2.2';
const IOS_SIMULATOR_HOST = 'localhost';

// Set to true if you are running the app on a real phone.
// If you're on an emulator/simulator, keep this false.
export const USE_REAL_DEVICE = true;

const SIMULATOR_HOST = Platform.OS === 'android' ? ANDROID_EMULATOR_HOST : IOS_SIMULATOR_HOST;
const DEV_HOST = USE_REAL_DEVICE ? REAL_DEVICE_HOST : SIMULATOR_HOST;

const DEV_BASE_URL = `http://${DEV_HOST}:${API_PORT}`;
const PROD_BASE_URL = 'https://talki-server-obb94.ondigitalocean.app';

export const API_BASE_URL = __DEV__ ? DEV_BASE_URL : PROD_BASE_URL;
export const API_TIMEOUT_MS = 10000;

// Socket.io is hosted on the same origin in this backend
export const SOCKET_URL = API_BASE_URL;
