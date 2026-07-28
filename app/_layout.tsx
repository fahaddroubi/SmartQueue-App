import { Stack } from 'expo-router';
import { StatusBar } from 'react-native';

export default function RootLayout() {
  return (
    <>
      {/* Universal status bar setup for the entire app context */}
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
      
      <Stack
        screenOptions={{
          headerShown: false, // Disables standard top native bars globally
          animation: 'slide_from_right', // Smooth modern screen transitions
        }}
      >
        {/* 1. Gatekeeper / Auth Verification Entry point */}
        <Stack.Screen name="index" />

        {/* 2. Authentication Screens */}
        <Stack.Screen name="login" />
        <Stack.Screen name="signup" />

        {/* 3. The Standalone Full-screen Camera Layer */}
        <Stack.Screen 
          name="scanner" 
          options={{
            animation: 'fade_from_bottom', // Specialized camera appearance animation
          }}
        />

        {/* 4. The Nested Tab Bar Sub-directory Container */}
        <Stack.Screen name="(tabs)" />
      </Stack>
    </>
  );
}