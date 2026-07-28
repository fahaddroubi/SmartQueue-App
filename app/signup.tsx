import React, { useState } from 'react';
import { 
  StyleSheet, Text, View, TextInput, TouchableOpacity, KeyboardAvoidingView, 
  Platform, ScrollView, Alert, ActivityIndicator, Modal, Pressable, StatusBar
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context'; 
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { auth, db } from '../firebaseConfig';
import { createUserWithEmailAndPassword } from 'firebase/auth';
import { doc, setDoc } from 'firebase/firestore';

export default function SignUpScreen() {
  const [name, setName] = useState('');
  const [studentId, setStudentId] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [major, setMajor] = useState('Select Major');
  const [modalVisible, setModalVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const [isEmailValid, setIsEmailValid] = useState(true);
  const [focusedInput, setFocusedInput] = useState('');
  
  const BRAND_COLOR = "#1DA1B2";
  const majors = ["Software Engineering", "Computer Science", "Cybersecurity", "Business Admin"];
  const router = useRouter();

  const handleEmailChange = (text: string) => {
    setEmail(text);
    const uniEmailRegex = /^[a-zA-Z0-9._%+-]+@stu\.meu\.edu\.jo$/;
    setIsEmailValid(text.length === 0 || uniEmailRegex.test(text.toLowerCase().trim()));
  };

  const handleSignUp = async () => {
    if (password !== confirmPassword) return Alert.alert("Error", "Passwords do not match.");
    if (!isEmailValid || email === '') return Alert.alert("Error", "Please enter a valid university email.");
    if (major === 'Select Major') return Alert.alert("Error", "Please select your major.");

    setLoading(true);
    try {
      const { user } = await createUserWithEmailAndPassword(auth, email.toLowerCase().trim(), password);
      await setDoc(doc(db, "users", user.uid), {
        fullName: name.trim(), studentId: studentId.trim() || "N/A",
        email: email.toLowerCase().trim(), major, role: "student", createdAt: new Date().toISOString(),
      });
      router.replace('/(tabs)'); 
    } catch (error: any) {
      Alert.alert("Sign Up Failed", error.message);
    } finally {
      setLoading(false);
    }
  };

  const renderInput = (id: string, icon: any, placeholder: string, value: string, onChange: (t: string) => void, secure = false, keyboard = 'default') => (
    <View style={[styles.inputWrapper, focusedInput === id && { borderColor: BRAND_COLOR }]}>
      <Ionicons name={icon} size={20} color={focusedInput === id ? BRAND_COLOR : "#9CA3AF"} style={styles.inputIcon} />
      <TextInput 
        style={styles.inputField} 
        placeholder={placeholder} 
        placeholderTextColor="#9CA3AF"
        value={value} 
        onChangeText={onChange} 
        secureTextEntry={secure}
        keyboardType={keyboard as any}
        autoCapitalize="none"
        onFocus={() => setFocusedInput(id)}
        onBlur={() => setFocusedInput('')}
      />
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />
      <View style={styles.navHeader}>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={24} color="#0A1D37" />
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.inner} showsVerticalScrollIndicator={false}>
          <Text style={styles.title}>Create Account</Text>
          <Text style={styles.subtitle}>Join Tanzeem to manage your campus time.</Text>

          <View style={styles.form}>
            {renderInput("name", "person-outline", "Full Name", name, setName)}
            {renderInput("id", "id-card-outline", "Student ID (Optional)", studentId, setStudentId, false, "number-pad")}
            
            <TouchableOpacity style={[styles.dropdown, focusedInput === 'major' && { borderColor: BRAND_COLOR }]} onPress={() => { setFocusedInput('major'); setModalVisible(true); }}>
              <View style={{flexDirection: 'row', alignItems: 'center'}}>
                <Ionicons name="school-outline" size={20} color={focusedInput === 'major' ? BRAND_COLOR : "#9CA3AF"} style={styles.inputIcon} />
                <Text style={{ color: major === 'Select Major' ? '#9CA3AF' : '#111827', fontSize: 16 }}>{major}</Text>
              </View>
              <Ionicons name="chevron-down" size={20} color={focusedInput === 'major' ? BRAND_COLOR : "#9CA3AF"} />
            </TouchableOpacity>

            <View style={[styles.inputWrapper, !isEmailValid && styles.inputError, focusedInput === 'email' && isEmailValid && { borderColor: BRAND_COLOR }]}>
              <Ionicons name="mail-outline" size={20} color={!isEmailValid ? "#EF4444" : (focusedInput === 'email' ? BRAND_COLOR : "#9CA3AF")} style={styles.inputIcon} />
              <TextInput style={styles.inputField} placeholder="student@stu.meu.edu.jo" placeholderTextColor="#9CA3AF" value={email} onChangeText={handleEmailChange} keyboardType="email-address" autoCapitalize="none" onFocus={() => setFocusedInput('email')} onBlur={() => setFocusedInput('')} />
            </View>
            
            {renderInput("pass", "lock-closed-outline", "Password", password, setPassword, true)}
            {renderInput("confirm", "lock-closed-outline", "Confirm Password", confirmPassword, setConfirmPassword, true)}

            <TouchableOpacity style={styles.button} onPress={handleSignUp} disabled={loading}>
              {loading ? <ActivityIndicator color="#FFF" /> : <Text style={styles.buttonText}>Sign Up</Text>}
            </TouchableOpacity>

            <TouchableOpacity style={styles.loginLink} onPress={() => router.push('/login')}>
              <Text style={styles.loginText}>Already have an account? <Text style={{ color: BRAND_COLOR, fontWeight: 'bold' }}>Login</Text></Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <Modal visible={modalVisible} transparent animationType="slide">
        <Pressable style={styles.overlay} onPress={() => { setFocusedInput(''); setModalVisible(false); }}>
          <View style={styles.modalView}>
            <Text style={styles.modalTitle}>Select Major</Text>
            {majors.map(m => (
              <TouchableOpacity key={m} style={styles.option} onPress={() => { setMajor(m); setModalVisible(false); setFocusedInput(''); }}>
                <Text style={styles.optionText}>{m}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF' },
  navHeader: { paddingHorizontal: 24, paddingTop: 10 },
  backButton: { width: 45, height: 45, borderRadius: 12, backgroundColor: '#F9FAFB', justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: '#E5E7EB' },
  inner: { padding: 24, paddingTop: 20 },
  title: { fontSize: 36, fontWeight: '800', color: '#0A1D37' },
  subtitle: { fontSize: 16, color: '#6B7280', marginTop: 8, marginBottom: 32 },
  form: { gap: 16 },
  inputWrapper: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#F9FAFB', borderRadius: 16, paddingHorizontal: 16, borderWidth: 1, borderColor: '#E5E7EB' },
  inputIcon: { marginRight: 12 },
  inputField: { flex: 1, paddingVertical: 18, fontSize: 16, color: '#111827' },
  dropdown: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#F9FAFB', borderRadius: 16, padding: 18, borderWidth: 1, borderColor: '#E5E7EB' },
  inputError: { borderColor: '#EF4444', backgroundColor: '#FEF2F2' },
  button: { backgroundColor: '#0A1D37', height: 58, borderRadius: 16, justifyContent: 'center', alignItems: 'center', marginTop: 12, elevation: 5, shadowColor: '#0A1D37', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.2, shadowRadius: 8 },
  buttonText: { color: '#FFF', fontSize: 17, fontWeight: '700' },
  loginLink: { alignItems: 'center', marginTop: 20 },
  loginText: { color: '#6B7280', fontSize: 15 },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalView: { backgroundColor: '#FFF', borderTopLeftRadius: 32, borderTopRightRadius: 32, padding: 30, paddingBottom: 50 },
  modalTitle: { fontSize: 20, fontWeight: '700', marginBottom: 20, color: '#0A1D37' },
  option: { paddingVertical: 20, borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
  optionText: { fontSize: 18, color: '#374151' }
});