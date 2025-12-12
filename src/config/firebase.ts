import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

// ==================== FIREBASE CONFIGURATION ====================
// IMPORTANTE: Substitua esses valores pelas suas credenciais do Firebase Console
const firebaseConfig = {
  apiKey: "AIzaSyATfaCCDkGRIp0ZV69DuTW7fGw3PYl4G2I",
  authDomain: "clinica-web-mvp.firebaseapp.com",
  projectId: "clinica-web-mvp",
  storageBucket: "clinica-web-mvp.firebasestorage.app",
  messagingSenderId: "369803766404",
  appId: "1:369803766404:web:a3be254b0f387ed2e870d1",
};
// ==================== FIM DA CONFIGURAÇÃO ====================

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Firebase Authentication and get a reference to the service
export const auth = getAuth(app);

// Initialize Cloud Firestore and get a reference to the service
export const db = getFirestore(app);

export default app;
