// This file can be replaced during build by using the `fileReplacements` array.
// `ng build --prod` replaces `environment.ts` with `environment.prod.ts`.
// The list of file replacements can be found in `angular.json`.

export const environment = {
  production: false,
  apiUrl: 'https://tms.wicesupplychain.com/api/',
  /** Firebase Web config — ใส่ค่าจาก Firebase Console > Project settings > Your apps */
  firebase: {
    apiKey: 'AIzaSyAACDDfu4fjm5WDPLHSur3FmmHthmGYM5k',
    authDomain: 'wice-epod.firebaseapp.com',
    projectId: 'wice-epod',
    storageBucket: 'wice-epod.firebasestorage.app',
    messagingSenderId: '132359989109',
    appId: '1:132359989109:web:a742bac1d662ce8bb7d53c',
    /** Web Push certificates (VAPID) จาก Cloud Messaging > Web Push certificates */
    vapidKey: 'BMdjQWW59xI64mOD19sRP5epE1g7BN1WrfJpayHSRo4xWgiVULbw9rMqzdsRDi2twYREbaVqVhB3mKp-c3yY3LY',
  },
};

/*
 * For easier debugging in development mode, you can import the following file
 * to ignore zone related error stack frames such as `zone.run`, `zoneDelegate.invokeTask`.
 *
 * This import should be commented out in production mode because it will have a negative impact
 * on performance if an error is thrown.
 */
// import 'zone.js/dist/zone-error';  // Included with Angular CLI.
