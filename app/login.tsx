import React, { useState } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, ActivityIndicator, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

// Firebase Imports
import { auth } from '../firebaseConfig';
import { signInWithEmailAndPassword, signInAnonymously } from 'firebase/auth';

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  // Handle standard student email/password sign-in
  const handleSignIn = async () => {
    if (!email.trim() || !password.trim()) {
      Alert.alert("Error", "Please fill in all credentials.");
      return;
    }

    setLoading(true);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
      router.replace('/(tabs)');
    } catch (error: any) {
      console.error("Sign In Error:", error);
      Alert.alert("Authentication Failed", error.message || "Invalid email or password.");
    } finally {
      setLoading(false);
    }
  };

  // FIXED: Handles anonymous login token generation to prevent profile.tsx component freeze loops
  const handleGuestSignIn = async () => {
    setLoading(true);
    try {
      await signInAnonymously(auth);
      router.replace('/(tabs)');
    } catch (error: any) {
      console.error("Guest Sign In Error:", error);
      Alert.alert("Error", "Could not connect as guest. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Branding Header */}
      <View style={styles.header}>
        <Text style={styles.logoText}>Tanzeem <Text style={styles.arabicLogo}>تنظيم</Text></Text>
        <View style={styles.logoUnderline} />
      </View>

      <View style={styles.form}>
        <Text style={styles.welcomeText}>Welcome Back</Text>
        
        {/* Email Input Field */}
        <View style={styles.inputGroup}>
          <Ionicons name="mail-outline" size={20} color="#1DA1B2" style={styles.inputIcon} />
          <TextInput 
            style={styles.input} 
            placeholder="University Email" 
            placeholderTextColor="#ADB5BD"
            autoCapitalize="none"
            keyboardType="email-address"
            value={email}
            onChangeText={setEmail}
            editable={!loading}
          />
        </View>

        {/* Password Input Field */}
        <View style={styles.inputGroup}>
          <Ionicons name="lock-closed-outline" size={20} color="#1DA1B2" style={styles.inputIcon} />
          <TextInput 
            style={styles.input} 
            placeholder="Password" 
            secureTextEntry 
            placeholderTextColor="#ADB5BD"
            value={password}
            onChangeText={setPassword}
            editable={!loading}
          />
        </View>

        {/* Sign In Button */}
        <TouchableOpacity 
          style={[styles.loginBtn, loading && { opacity: 0.7 }]}
          onPress={handleSignIn} 
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="white" />
          ) : (
            <Text style={styles.loginBtnText}>Sign In</Text>
          )}
        </TouchableOpacity>

        <View style={styles.dividerContainer}>
          <View style={styles.dividerLine} />
          <Text style={styles.dividerText}>OR</Text>
          <View style={styles.dividerLine} />
        </View>

        {/* Guest Access Button */}
        <TouchableOpacity 
          style={styles.guestBtn}
          onPress={handleGuestSignIn}
          disabled={loading}
        >
          <Text style={styles.guestBtnText}>Continue as Guest</Text>
        </TouchableOpacity>
        
        <Text style={styles.guestNote}>* Guest mode will not save queue history</Text>

        {/* Navigation Link to SignUp Screen */}
        <TouchableOpacity 
          style={styles.signupLinkContainer}
          onPress={() => router.push('/signup')}
          disabled={loading}
        >
          <Text style={styles.signupLinkText}>
            Don't have an account? <Text style={styles.signupHighlight}>Sign Up</Text>
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: 'white', paddingHorizontal: 30 },
  header: { alignItems: "center", marginTop: 40, marginBottom: 40 },
  logoText: { fontSize: 32, color: "#0A1D37", fontWeight: "600" },
  arabicLogo: { fontWeight: "bold" },
  logoUnderline: { width: 180, height: 4, backgroundColor: "#1DA1B2", borderRadius: 2, marginTop: 5 },
  form: { flex: 1 },
  welcomeText: { fontSize: 24, fontWeight: 'bold', color: '#0A1D37', marginBottom: 25 },
  inputGroup: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    borderWidth: 1, 
    borderColor: '#E9ECEF', 
    borderRadius: 12, 
    marginBottom: 20, 
    paddingHorizontal: 15,
    backgroundColor: '#F8F9FA'
  },
  inputIcon: { marginRight: 10 },
  input: { flex: 1, height: 50, color: '#343A40' },
  loginBtn: { backgroundColor: '#0A1D37', padding: 18, borderRadius: 12, alignItems: 'center', marginTop: 10, minHeight: 58, justifyContent: 'center' },
  loginBtnText: { color: 'white', fontSize: 18, fontWeight: 'bold' },
  dividerContainer: { flexDirection: 'row', alignItems: 'center', marginVertical: 25 },
  dividerLine: { flex: 1, height: 1, backgroundColor: '#DEE2E6' },
  dividerText: { marginHorizontal: 10, color: '#ADB5BD', fontWeight: 'bold' },
  guestBtn: { borderWidth: 2, borderColor: '#1DA1B2', padding: 18, borderRadius: 12, alignItems: 'center' },
  guestBtnText: { color: '#1DA1B2', fontSize: 18, fontWeight: 'bold' },
  guestNote: { textAlign: 'center', color: '#ADB5BD', fontSize: 12, marginTop: 10 },
  signupLinkContainer: { marginTop: 30, alignItems: 'center' },
  signupLinkText: { color: '#6C757D', fontSize: 15 },
  signupHighlight: { color: '#1DA1B2', fontWeight: 'bold' }
});