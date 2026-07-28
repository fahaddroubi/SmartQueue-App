import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { 
  initializeAuth, 
  getReactNativePersistence, 
  browserLocalPersistence, 
  getAuth 
} from "firebase/auth";
import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

const firebaseConfig = {
  apiKey: "AIzaSyAwTU33iL84aBn-2z2d6PhpEzvr6Z7u7tM",
  authDomain: "tanzeem-6649e.firebaseapp.com",
  projectId: "tanzeem-6649e",
  storageBucket: "tanzeem-6649e.firebasestorage.app",
  messagingSenderId: "384336950271",
  appId: "1:384336950271:web:d11894c01c3ebc102aedca"
};

const app = initializeApp(firebaseConfig);

export const db = getFirestore(app);

// FIXED: Adaptive routing check determines whether to serve browser or mobile storage engine
export const auth = initializeAuth(app, {
  persistence: Platform.OS === 'web' 
    ? browserLocalPersistence 
    : getReactNativePersistence(AsyncStorage)
});