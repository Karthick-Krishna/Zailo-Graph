import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, setPersistence, browserLocalPersistence } from 'firebase/auth';
import { getFirestore, initializeFirestore, type Firestore } from 'firebase/firestore';
import { getDatabase, type Database } from 'firebase/database';
import { getAnalytics, isSupported } from 'firebase/analytics';

export const firebaseConfig = {
  apiKey: "AIzaSyCFhUPxs5Akkg-2OQgWMcjJrKFLlPgt_Dg",
  authDomain: "zailograph.firebaseapp.com",
  databaseURL: "https://zailograph-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "zailograph",
  storageBucket: "zailograph.firebasestorage.app",
  messagingSenderId: "137959145864",
  appId: "1:137959145864:web:2994360a1d4e4b642bba3d",
  measurementId: "G-TXEYD5NJJZ"
};

export const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

export const auth = getAuth(app);

let firestoreInstance: Firestore;
try {
  firestoreInstance = initializeFirestore(app, {
    experimentalAutoDetectLongPolling: true,
  });
} catch {
  firestoreInstance = getFirestore(app);
}
export const db = firestoreInstance;

let rtdbInstance: Database | null = null;
try {
  rtdbInstance = getDatabase(app);
} catch {
  rtdbInstance = null;
}
export const rtdb = rtdbInstance;

if (typeof window !== 'undefined') {
  setPersistence(auth, browserLocalPersistence).catch((err) => {
    console.warn('Firebase persistence initialization warning:', err);
  });
}

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({
  prompt: 'select_account'
});

export let analytics: ReturnType<typeof getAnalytics> | null = null;
if (typeof window !== 'undefined') {
  isSupported().then((supported: boolean) => {
    if (supported) {
      analytics = getAnalytics(app);
    }
  }).catch(() => {});
}
