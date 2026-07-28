import React, { useState, useEffect, useRef } from 'react';
import { 
  Text, 
  View, 
  StyleSheet, 
  TouchableOpacity, 
  Alert, 
  ActivityIndicator, 
  Modal, 
  Animated,
  Easing,
  Dimensions,
  Platform,
  KeyboardAvoidingView
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';

import { db, auth } from "../firebaseConfig";
// ADDED: getDoc to fetch user profiles
import { doc, arrayUnion, runTransaction, getDoc } from "firebase/firestore"; 

const { width, height } = Dimensions.get("window");
const VIEWFINDER_SIZE = 280;

const C = {
  teal: "#1DA1B2",
  tealLight: "#F0FDFD",
  tealDark: "#0B7A87",     
  navy: "#0A1D37",
  navyLight: "#162E50",
  red: "#E63946",
  white: "#FFFFFF",
  slate: "#F8FAFC",
  border: "#E2E8F0",
  textMuted: "#64748B",
  textSecondary: "#475569",
  emerald: "#10B981",
};

const SERVICES = [
  { id: 'R', name: 'Registration', icon: 'person-add' },
  { id: 'P', name: 'Payments', icon: 'card' },
  { id: 'S', name: 'Support', icon: 'help-buoy' }
];

export default function ScannerScreen() {
  const [permission, requestPermission] = useCameraPermissions();
  const [scanned, setScanned] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [manualModalVisible, setManualModalVisible] = useState(false);
  
  const router = useRouter();
  const scanLineAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(scanLineAnim, {
          toValue: VIEWFINDER_SIZE - 4,
          duration: 2000,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(scanLineAnim, {
          toValue: 0,
          duration: 2000,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        })
      ])
    );
    loop.start();
    return () => loop.stop();
  }, []);

  if (!permission) return <View style={styles.container} />;

  if (!permission.granted) {
    return (
      <SafeAreaView style={styles.permissionContainer}>
        <View style={styles.permissionIconCircle}>
          <Ionicons name="camera" size={40} color={C.teal} />
        </View>
        <Text style={styles.permissionTitle}>Camera Access</Text>
        <Text style={styles.permissionMessage}>
          Tanzeem needs access to your camera to scan desk QR codes and secure your place in the queue.
        </Text>
        <TouchableOpacity onPress={requestPermission} style={styles.permissionBtn} activeOpacity={0.8}>
          <Text style={styles.permissionBtnText}>Enable Camera</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => router.replace('/(tabs)')} style={styles.cancelLink}>
          <Text style={styles.cancelLinkText}>Maybe Later</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  const joinQueueData = async (serviceName: string) => {
    const cleanedServiceName = serviceName.trim();
    if (!cleanedServiceName) {
      Alert.alert("Invalid Entry", "Please provide a structural service identifier name.");
      return;
    }

    const currentUserId = auth.currentUser?.uid;
    if (!currentUserId) {
      Alert.alert("Authentication Error", "You must be signed in to join a dynamic queue system.");
      setScanned(false);
      return;
    }

    setIsUpdating(true);
    try {
      // --- START OF RESILIENT NAME FETCHER ---
      let resolvedName = auth.currentUser?.displayName;

      // If Auth profile is blank, deeply search the Firestore database for their profile
      if (!resolvedName || resolvedName.trim() === "") {
        try {
          // Assuming your user profiles are stored in a "users" collection
          const userProfile = await getDoc(doc(db, "users", currentUserId));
          if (userProfile.exists()) {
            const userData = userProfile.data();
            // Try every possible field name you might have used during Sign-Up
            resolvedName = userData.name || userData.fullName || userData.studentName || userData.displayName;
          }
        } catch (err) {
          console.log("Could not fetch secondary user profile.");
        }
      }

      // Final safety net if they completely bypassed entering a name anywhere
      const finalStudentName = resolvedName || "Guest Student";
      // --- END OF RESILIENT NAME FETCHER ---

      const countersRef = doc(db, "queue", "counters");
      const queueRef = doc(db, "queue", "current_status");

      const prefix = cleanedServiceName.charAt(0).toUpperCase() || "T";
      const counterKey = cleanedServiceName.replace(/\s+/g, '_').toLowerCase();

      await runTransaction(db, async (transaction) => {
        const counterDoc = await transaction.get(countersRef);
        let currentCount = 1;

        if (counterDoc.exists() && counterDoc.data()[counterKey]) {
          currentCount = counterDoc.data()[counterKey] + 1;
        }

        const ticketNumber = `${prefix}-${String(currentCount).padStart(3, '0')}`;

        transaction.set(countersRef, {
          [counterKey]: currentCount
        }, { merge: true });

        transaction.update(queueRef, {
          waitingList: arrayUnion({
            ticketId: Math.random().toString(36).substring(2, 9).toUpperCase(),
            ticketNumber: ticketNumber, 
            userId: currentUserId, 
            studentName: finalStudentName, // Pushing the aggressively searched name!
            serviceName: cleanedServiceName,
            joinedAt: new Date().toISOString(),
            status: "waiting"
          })
        });
      });

      setManualModalVisible(false);

      Alert.alert("Check-In Successful", `You have been added to the ${cleanedServiceName} queue.`, [
        { text: "View Ticket", onPress: () => router.replace('/ticket') }
      ]);
    } catch (error) {
      console.error("Firebase Production Write Error:", error);
      Alert.alert("Connection Failed", "Could not synchronize ticket deployment. Please check network state.");
      setScanned(false);
    } finally {
      setIsUpdating(false);
    }
  };

  const handleBarCodeScanned = ({ data }: { data: string }) => {
    if (scanned || isUpdating || manualModalVisible) return;
    
    const rawData = data.trim();
    const VALID_PREFIX = "tanzeem-desk:";
    
    if (!rawData.startsWith(VALID_PREFIX)) {
      setScanned(true); 
      Alert.alert(
        "Unrecognized QR Code",
        "This QR code does not belong to the Tanzeem queue system. Please scan an official university desk code.",
        [
          { text: "Scan Again", onPress: () => setScanned(false) }
        ]
      );
      return;
    }

    const extractedService = rawData.replace(VALID_PREFIX, '').trim();

    const isValidService = SERVICES.some(service => service.name === extractedService);
    
    if (!isValidService) {
      setScanned(true); 
      Alert.alert(
        "Invalid Service",
        `The station "${extractedService}" is not currently recognized by the system.`,
        [
          { text: "Scan Again", onPress: () => setScanned(false) }
        ]
      );
      return;
    }

    setScanned(true);
    joinQueueData(extractedService);
  };

  return (
    <View style={styles.container}>
      <CameraView
        style={StyleSheet.absoluteFillObject}
        facing="back"
        onBarcodeScanned={scanned ? undefined : handleBarCodeScanned}
      />

      <View style={styles.overlayWrapper}>
        <View style={styles.overlayDim} />
        <View style={styles.overlayMiddleRow}>
          <View style={styles.overlayDim} />
          
          <View style={styles.viewfinderCutout}>
            <View style={[styles.corner, styles.topLeft]} />
            <View style={[styles.corner, styles.topRight]} />
            <View style={[styles.corner, styles.bottomLeft]} />
            <View style={[styles.corner, styles.bottomRight]} />
            
            {(!isUpdating && !scanned) ? (
              <Animated.View 
                style={[
                  styles.laserLine, 
                  { transform: [{ translateY: scanLineAnim }] }
                ]} 
              />
            ) : null}

            {isUpdating ? (
              <View style={styles.updatingOverlay}>
                <ActivityIndicator size="large" color={C.teal} />
                <Text style={styles.updatingText}>Securing Position...</Text>
              </View>
            ) : null}
          </View>
          
          <View style={styles.overlayDim} />
        </View>
        <View style={styles.overlayDim} />
      </View>

      <SafeAreaView style={styles.uiLayer}>
        <View style={styles.header}>
          <TouchableOpacity 
            style={styles.backBtn}
            onPress={() => router.replace('/(tabs)')}
          >
            <Ionicons name="close" size={26} color={C.white} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Scan to Join</Text>
          <View style={{ width: 44 }} />
        </View>

        <View style={styles.instructionPill}>
          <Ionicons name="scan-outline" size={16} color={C.white} style={{ marginRight: 8 }} />
          <Text style={styles.instructionText}>
            Align desk QR code within the frame
          </Text>
        </View>

        <View style={styles.bottomSheet}>
          <View style={styles.sheetHandle} />
          
          <View style={styles.statusRow}>
            <View style={styles.statusIndicator}>
              <View style={styles.pulseDot} />
              <Text style={styles.statusText}>Scanner Active</Text>
            </View>
            <Ionicons name="shield-checkmark" size={18} color={C.emerald} />
          </View>

          <TouchableOpacity 
            style={styles.manualEntryBtn}
            onPress={() => setManualModalVisible(true)}
            activeOpacity={0.7}
          >
            <View style={styles.manualIconCircle}>
              <Ionicons name="list" size={20} color={C.teal} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.manualEntryTitle}>Choose Service</Text>
              <Text style={styles.manualEntrySub}>Camera not working? Select desk</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={C.textMuted} />
          </TouchableOpacity>
        </View>
      </SafeAreaView>

      <Modal
        animationType="slide"
        transparent={true}
        visible={manualModalVisible}
        onRequestClose={() => setManualModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Destination</Text>
              <TouchableOpacity 
                onPress={() => setManualModalVisible(false)} 
                disabled={isUpdating}
              >
                <Ionicons name="close-circle" size={28} color={C.border} />
              </TouchableOpacity>
            </View>
            
            <Text style={styles.modalSubtitle}>
              Tap the service you wish to join to immediately secure your place in the queue.
            </Text>
            
            <View style={styles.servicesList}>
              {SERVICES.map((service) => (
                <TouchableOpacity
                  key={service.id}
                  style={[styles.serviceOption, isUpdating && { opacity: 0.5 }]}
                  onPress={() => joinQueueData(service.name)}
                  disabled={isUpdating}
                  activeOpacity={0.7}
                >
                  <View style={styles.serviceIconBox}>
                    <Ionicons name={service.icon as any} size={22} color={C.tealDark} />
                  </View>
                  <Text style={styles.serviceOptionText}>{service.name}</Text>
                  <Ionicons name="arrow-forward" size={20} color={C.textMuted} />
                </TouchableOpacity>
              ))}
            </View>

            {isUpdating ? (
              <View style={styles.modalLoadingContainer}>
                <ActivityIndicator color={C.teal} />
                <Text style={styles.modalLoadingText}>Joining Queue...</Text>
              </View>
            ) : null}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { 
    flex: 1, 
    backgroundColor: '#000' 
  },
  permissionContainer: {
    flex: 1,
    backgroundColor: C.slate,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 30,
  },
  permissionIconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: C.tealLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
  },
  permissionTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: C.navy,
    marginBottom: 12,
  },
  permissionMessage: {
    fontSize: 15,
    textAlign: 'center',
    color: C.textSecondary,
    lineHeight: 22,
    marginBottom: 32,
  },
  permissionBtn: {
    backgroundColor: C.teal,
    width: '100%',
    paddingVertical: 16,
    borderRadius: 16,
    alignItems: 'center',
    elevation: 2,
    shadowColor: C.teal,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
  },
  permissionBtnText: {
    color: C.white,
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  cancelLink: {
    marginTop: 20,
    padding: 10,
  },
  cancelLinkText: {
    color: C.textMuted,
    fontSize: 15,
    fontWeight: '600',
  },
  overlayWrapper: {
    ...StyleSheet.absoluteFillObject,
  },
  overlayDim: {
    flex: 1,
    backgroundColor: 'rgba(10, 29, 55, 0.75)',
  },
  overlayMiddleRow: {
    flexDirection: 'row',
    height: VIEWFINDER_SIZE,
  },
  viewfinderCutout: {
    width: VIEWFINDER_SIZE,
    height: VIEWFINDER_SIZE,
    backgroundColor: 'transparent',
    position: 'relative',
  },
  corner: { 
    position: 'absolute', 
    width: 40, 
    height: 40, 
    borderColor: C.teal, 
    borderWidth: 5 
  },
  topLeft: { top: 0, left: 0, borderRightWidth: 0, borderBottomWidth: 0, borderTopLeftRadius: 12 },
  topRight: { top: 0, right: 0, borderLeftWidth: 0, borderBottomWidth: 0, borderTopRightRadius: 12 },
  bottomLeft: { bottom: 0, left: 0, borderRightWidth: 0, borderTopWidth: 0, borderBottomLeftRadius: 12 },
  bottomRight: { bottom: 0, right: 0, borderLeftWidth: 0, borderTopWidth: 0, borderBottomRightRadius: 12 },
  laserLine: {
    position: 'absolute',
    top: 0,
    left: 10,
    right: 10,
    height: 3,
    backgroundColor: C.teal,
    borderRadius: 1.5,
    shadowColor: C.teal,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 10,
    elevation: 5,
  },
  updatingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(10, 29, 55, 0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 12,
  },
  updatingText: {
    color: C.white,
    marginTop: 12,
    fontSize: 14,
    fontWeight: '600',
  },
  uiLayer: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'space-between',
    zIndex: 2,
  },
  header: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'android' ? 20 : 10,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: { 
    color: C.white, 
    fontSize: 18, 
    fontWeight: '700',
    letterSpacing: 0.5, 
  },
  instructionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    backgroundColor: 'rgba(0,0,0,0.6)',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 30,
    marginBottom: 'auto',
    marginTop: 40,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  instructionText: {
    color: C.white,
    fontSize: 14,
    fontWeight: '500',
  },
  bottomSheet: { 
    backgroundColor: C.white, 
    padding: 24, 
    paddingBottom: Platform.OS === 'ios' ? 40 : 24,
    borderTopLeftRadius: 32, 
    borderTopRightRadius: 32, 
    alignItems: 'center', 
    elevation: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -10 },
    shadowOpacity: 0.1,
    shadowRadius: 20,
  },
  sheetHandle: {
    width: 40,
    height: 5,
    backgroundColor: C.border,
    borderRadius: 2.5,
    marginBottom: 20,
  },
  statusRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    width: '100%',
    backgroundColor: C.slate,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 16,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: C.border,
  },
  statusIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  pulseDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: C.emerald,
    marginRight: 8,
  },
  statusText: {
    fontSize: 14,
    fontWeight: '700',
    color: C.navy,
  },
  manualEntryBtn: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    width: '100%', 
    padding: 16, 
    borderRadius: 20,
    backgroundColor: C.white,
    borderWidth: 1,
    borderColor: C.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 8,
    elevation: 2,
  },
  manualIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: C.tealLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  manualEntryTitle: { 
    color: C.navy, 
    fontSize: 16, 
    fontWeight: '700',
    marginBottom: 2,
  },
  manualEntrySub: {
    color: C.textMuted,
    fontSize: 12,
    fontWeight: '500',
  },
  modalOverlay: { 
    flex: 1, 
    backgroundColor: 'rgba(10, 29, 55, 0.7)', 
    justifyContent: 'flex-end', 
  },
  modalContent: { 
    backgroundColor: C.white, 
    borderTopLeftRadius: 32, 
    borderTopRightRadius: 32, 
    padding: 30, 
    paddingBottom: Platform.OS === 'ios' ? 40 : 30,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  modalTitle: { 
    fontSize: 22, 
    fontWeight: '800', 
    color: C.navy, 
  },
  modalSubtitle: { 
    fontSize: 14, 
    color: C.textSecondary, 
    marginBottom: 24, 
    lineHeight: 20,
  },
  servicesList: {
    gap: 12,
  },
  serviceOption: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.slate,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: C.border,
  },
  serviceIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: C.white,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
  },
  serviceOptionText: {
    flex: 1,
    fontSize: 16,
    fontWeight: '700',
    color: C.navy,
  },
  modalLoadingContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 20,
    gap: 10,
  },
  modalLoadingText: {
    color: C.teal,
    fontWeight: '600',
    fontSize: 14,
  },
});