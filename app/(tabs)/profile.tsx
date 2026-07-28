import React, { useEffect, useState } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  TouchableOpacity, 
  ActivityIndicator, 
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  Alert,
  StatusBar,
  ScrollView
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { auth, db } from '../../firebaseConfig';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { useRouter } from 'expo-router';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { LinearGradient } from 'expo-linear-gradient';

// ── Premium Colour Tokens ──────────
const C = {
  teal: "#1DA1B2",
  tealLight: "#F0FDFD",
  tealDark: "#0B7A87",     
  navy: "#0A1D37",
  navyLight: "#122847",
  red: "#E63946",
  white: "#FFFFFF",
  slate: "#F8FAFC",
  border: "#E2E8F0",
  textMain: "#0A1D37",
  textMuted: "#94A3B8",
  textSecondary: "#475569",
};

export default function ProfileScreen() {
  const [userData, setUserData] = useState<any>(null);
  const [isGuest, setIsGuest] = useState(false);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  // Edit Modal State
  const [isEditModalVisible, setIsEditModalVisible] = useState(false);
  const [editName, setEditName] = useState('');
  const [editMajor, setEditMajor] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        if (user.isAnonymous) {
          setIsGuest(true);
          setUserData(null);
          setLoading(false);
        } else {
          try {
            const docRef = doc(db, "users", user.uid);
            const docSnap = await getDoc(docRef);
            if (docSnap.exists()) {
              setUserData(docSnap.data());
            }
          } catch (error) {
            console.error("Error fetching profile:", error);
          } finally {
            setLoading(false); 
          }
        }
      } else {
        setLoading(false);
        router.replace('/login'); 
      }
    });
    
    return () => unsubscribe();
  }, []);

  const handleLogout = async () => {
    Alert.alert(
      "Secure Logout",
      "Are you sure you want to end your current session?",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Logout", style: "destructive", onPress: async () => {
          try {
            setLoading(true);
            await signOut(auth);
            router.replace('/login');
          } catch (error) {
            console.error("Logout Error:", error);
            setLoading(false);
          }
        }}
      ]
    );
  };

  const openEditModal = () => {
    if (isGuest) {
      Alert.alert("Guest Mode", "Profile customization requires a registered student account.");
      return;
    }
    setEditName(userData?.fullName || '');
    setEditMajor(userData?.major || '');
    setIsEditModalVisible(true);
  };

  const handleSaveProfile = async () => {
    if (!editName.trim() || !editMajor.trim()) {
      Alert.alert("Missing Fields", "Please provide both your name and major.");
      return;
    }

    const user = auth.currentUser;
    if (!user) return;

    try {
      setIsSaving(true);
      const userRef = doc(db, "users", user.uid);
      await updateDoc(userRef, {
        fullName: editName.trim(),
        major: editMajor.trim()
      });

      setUserData((prev: any) => ({
        ...prev,
        fullName: editName.trim(),
        major: editMajor.trim()
      }));

      setIsEditModalVisible(false);
    } catch (error) {
      console.error("Error updating profile:", error);
      Alert.alert("Error", "Could not synchronize changes with the server.");
    } finally {
      setIsSaving(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={C.teal} />
      </View>
    );
  }

  const displayName = isGuest ? "Guest Access" : (userData?.fullName || "Student Name");
  const displayMajor = isGuest ? "Temporary Session" : (userData?.major || "Undeclared Major");
  const displayId = isGuest ? "GUEST-000" : (userData?.studentId || "PENDING-ID");

  return (
    <View style={styles.mainContainer}>
      <StatusBar translucent backgroundColor="transparent" barStyle="light-content" />
      
      {/* ── Background Header Layer (Absolutely Positioned) ── */}
      <LinearGradient colors={[C.navy, C.navyLight]} style={styles.headerBackground}>
        <SafeAreaView edges={['top']} style={styles.safeAreaHeader}>
          <Text style={styles.headerTitle}>Digital Pass</Text>
        </SafeAreaView>
      </LinearGradient>

      {/* ── Foreground Content Layer ── */}
      <ScrollView 
        style={styles.scrollViewStyle}
        contentContainerStyle={styles.scrollContent} 
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        {/* ── Floating ID Card ── */}
        <View style={styles.floatingCard}>
          <View style={styles.cardAccent} />
          
          <View style={styles.avatarWrapper}>
            <View style={styles.avatarInner}>
              <Ionicons name="person" size={54} color={C.teal} />
            </View>
          </View>

          <View style={styles.cardDetails}>
            <Text style={styles.nameText}>{displayName}</Text>
            <Text style={styles.majorText}>{displayMajor}</Text>
            
            <View style={styles.idChip}>
              <Ionicons name="barcode-outline" size={16} color={C.navy} style={{marginRight: 6}} />
              <Text style={styles.idChipText}>{displayId}</Text>
            </View>
          </View>
        </View>

        {/* ── Settings Menu ── */}
        <View style={styles.menuSection}>
          <Text style={styles.sectionHeader}>Account Settings</Text>

          <TouchableOpacity 
            style={[styles.menuRow, isGuest && styles.menuRowDisabled]} 
            onPress={openEditModal} 
            activeOpacity={0.7}
            disabled={isGuest}
          >
            <View style={[styles.iconBox, { backgroundColor: C.tealLight }]}>
              <Ionicons name="create" size={20} color={C.tealDark} />
            </View>
            <View style={styles.menuTextContainer}>
              <Text style={styles.menuTitle}>Edit Identity</Text>
              <Text style={styles.menuSub}>Update your name and major</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={C.border} />
          </TouchableOpacity>

          <TouchableOpacity style={styles.menuRow} onPress={() => {}} activeOpacity={0.7}>
            <View style={[styles.iconBox, { backgroundColor: '#FFF7ED' }]}>
              <Ionicons name="notifications" size={20} color="#EA580C" />
            </View>
            <View style={styles.menuTextContainer}>
              <Text style={styles.menuTitle}>Notifications</Text>
              <Text style={styles.menuSub}>Queue alerts and updates</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={C.border} />
          </TouchableOpacity>

          <TouchableOpacity style={styles.menuRow} onPress={handleLogout} activeOpacity={0.7}>
            <View style={[styles.iconBox, { backgroundColor: '#FEF2F2' }]}>
              <Ionicons name="log-out" size={20} color={C.red} />
            </View>
            <View style={styles.menuTextContainer}>
              <Text style={[styles.menuTitle, { color: C.red }]}>End Session</Text>
              <Text style={styles.menuSub}>Securely log out of Tanzeem</Text>
            </View>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* ── Edit Profile Modal ── */}
      <Modal
        visible={isEditModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setIsEditModalVisible(false)}
      >
        <KeyboardAvoidingView 
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Update Identity</Text>
              <TouchableOpacity onPress={() => setIsEditModalVisible(false)} disabled={isSaving}>
                <Ionicons name="close-circle" size={28} color={C.textMuted} />
              </TouchableOpacity>
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>Full Legal Name</Text>
              <View style={styles.inputWrapper}>
                <Ionicons name="id-card-outline" size={20} color={C.textMuted} style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  value={editName}
                  onChangeText={setEditName}
                  placeholder="e.g. Wael Mohammed"
                  placeholderTextColor={C.textMuted}
                  editable={!isSaving}
                />
              </View>
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>Academic Major</Text>
              <View style={styles.inputWrapper}>
                <Ionicons name="school-outline" size={20} color={C.textMuted} style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  value={editMajor}
                  onChangeText={setEditMajor}
                  placeholder="e.g. Software Engineering"
                  placeholderTextColor={C.textMuted}
                  editable={!isSaving}
                />
              </View>
            </View>

            <TouchableOpacity 
              style={[styles.saveBtn, isSaving && styles.saveBtnDisabled]} 
              onPress={handleSaveProfile}
              disabled={isSaving}
              activeOpacity={0.8}
            >
              {isSaving ? (
                <ActivityIndicator color={C.white} size="small" />
              ) : (
                <Text style={styles.saveBtnText}>Confirm Changes</Text>
              )}
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>

    </View>
  );
}

const styles = StyleSheet.create({
  mainContainer: { flex: 1, backgroundColor: C.slate },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: C.slate },
  
  // ── Bulletproof Background Layer ──
  headerBackground: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 240, 
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    zIndex: 0,
  },
  safeAreaHeader: {
    alignItems: 'center',
    paddingTop: Platform.OS === 'android' ? 40 : 10,
  },
  headerTitle: {
    color: C.white,
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: 2,
    textTransform: 'uppercase',
    opacity: 0.9,
  },

  // ── Foreground Scroll Layer ──
  scrollViewStyle: {
    flex: 1,
    zIndex: 1, 
    elevation: 1,
  },
  scrollContent: {
    paddingTop: 130, // Pushes the card down perfectly over the background edge
    paddingBottom: 40,
  },

  // ── Floating ID Card ──
  floatingCard: {
    backgroundColor: C.white,
    marginHorizontal: 24,
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
    elevation: 8,
    shadowColor: C.navy,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.1,
    shadowRadius: 20,
    overflow: 'hidden',
  },
  cardAccent: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 6,
    backgroundColor: C.teal,
  },
  avatarWrapper: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: C.white,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
    elevation: 4,
    shadowColor: C.navy,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
  },
  avatarInner: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: C.tealLight,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: C.teal,
  },
  cardDetails: {
    alignItems: 'center',
    width: '100%',
  },
  nameText: {
    fontSize: 24,
    fontWeight: '800',
    color: C.navy,
    textAlign: 'center',
    marginBottom: 4,
  },
  majorText: {
    fontSize: 15,
    color: C.textSecondary,
    fontWeight: '500',
    textAlign: 'center',
    marginBottom: 20,
  },
  idChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.slate,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    borderStyle: 'dashed',
  },
  idChipText: {
    fontSize: 14,
    fontWeight: '800',
    color: C.navy,
    letterSpacing: 1,
  },

  // ── Menu Section ──
  menuSection: {
    paddingHorizontal: 24,
    marginTop: 32,
  },
  sectionHeader: {
    fontSize: 14,
    fontWeight: '700',
    color: C.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 16,
    marginLeft: 8,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.white,
    padding: 16,
    borderRadius: 20,
    marginBottom: 12,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 8,
  },
  menuRowDisabled: {
    opacity: 0.5,
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  menuTextContainer: {
    flex: 1,
  },
  menuTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: C.navy,
    marginBottom: 2,
  },
  menuSub: {
    fontSize: 13,
    color: C.textMuted,
    fontWeight: '500',
  },

  // ── Modal Styles ──
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(10, 29, 55, 0.7)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: C.white,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    padding: 30,
    paddingBottom: Platform.OS === 'ios' ? 40 : 30,
    elevation: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -10 },
    shadowOpacity: 0.1,
    shadowRadius: 20,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 28,
  },
  modalTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: C.navy,
  },
  inputContainer: {
    marginBottom: 20,
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: C.textSecondary,
    marginBottom: 8,
    marginLeft: 4,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.slate,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 16,
    paddingHorizontal: 16,
    height: 56,
  },
  inputIcon: {
    marginRight: 12,
  },
  input: {
    flex: 1,
    fontSize: 16,
    color: C.navy,
    fontWeight: '600',
  },
  saveBtn: {
    marginTop: 10,
    height: 56,
    backgroundColor: C.teal,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: C.teal,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
  },
  saveBtnDisabled: {
    opacity: 0.6,
  },
  saveBtnText: {
    color: C.white,
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 0.5,
  }
});