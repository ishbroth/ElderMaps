import type { CapacitorConfig } from '@capacitor/cli';

// The app wraps the built website (dist/). The appId is registered on App Store Connect as com.eldermaps.app and cannot be changed.
const config: CapacitorConfig = {
  appId: 'com.eldermaps.app',
  appName: 'ElderMaps',
  webDir: 'dist',
  backgroundColor: '#0b0d10',
  server: {
    // Android serves the pages from https://localhost; iOS from capacitor://localhost (both are allowed by the server's CORS list and the Maps key)
    androidScheme: 'https',
  },
  ios: { contentInset: 'never', backgroundColor: '#0b0d10' },
  android: {
    backgroundColor: '#0b0d10', adjustMarginsForEdgeToEdge: 'force',
    // keeps position updates coming after five minutes in the background (needed by background discovery)
    useLegacyBridge: true,
  },
  plugins: {
    // web requests go through the phone's own networking: Android throttles the web view's requests after five minutes in the background, and the
    // discoveries found while the phone is in a pocket have to reach the server
    CapacitorHttp: { enabled: true },
    LocalNotifications: { iconColor: '#c9a24a' },
    SplashScreen: { launchAutoHide: false, backgroundColor: '#000000', showSpinner: false },
  },
};

export default config;
