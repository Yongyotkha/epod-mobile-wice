// iOS-specific environment settings
export const environment = {
  production: true,
  platform: 'ios',
  apiUrl: 'https://api.example.com',
  bundleId: 'com.yourcompany.app.ios',
  iosSpecific: {
    enableWKWebView: true,
    useNativeStatusBar: true
  },
  firebase: {
    apiKey: 'AIzaSyAACDDfu4fjm5WDPLHSur3FmmHthmGYM5k',
    authDomain: 'wice-epod.firebaseapp.com',
    projectId: 'wice-epod',
    storageBucket: 'wice-epod.firebasestorage.app',
    messagingSenderId: '132359989109',
    appId: '1:132359989109:web:a742bac1d662ce8bb7d53c',
    vapidKey: 'BMdjQWW59xI64mOD19sRP5epE1g7BN1WrfJpayHSRo4xWgiVULbw9rMqzdsRDi2twYREbaVqVhB3mKp-c3yY3LY',
  },
};
