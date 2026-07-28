import { useEffect, useState } from 'react';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from '../firebaseConfig';

export default function AppEntryGatepoint() {
  const router = useRouter();
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    // Delay slightly to ensure Expo Router's navigation tree is fully mounted
    const timer = setTimeout(() => setIsReady(true), 100);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!isReady) return;

    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user) {
        // Explicitly target the group layout route to break the index loop
        router.replace('/(tabs)');
      } else {
        router.replace('/login');
      }
    });

    return () => unsubscribe();
  }, [isReady]);

  return (
    <View style={styles.loadingContainer}>
      <ActivityIndicator size="large" color="#1DA1B2" />
    </View>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
  },
});