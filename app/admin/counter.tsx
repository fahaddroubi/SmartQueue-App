import React, { useState, useEffect, useRef } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  TouchableOpacity, 
  Alert, 
  ScrollView, 
  SafeAreaView, 
  Dimensions, 
  Platform 
} from 'react-native';
import { db } from "../../firebaseConfig";
import { doc, onSnapshot, updateDoc, arrayRemove, Timestamp, collection, addDoc, serverTimestamp } from "firebase/firestore";
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

const { width } = Dimensions.get('window');

const DEPARTMENTS = [
  { id: 'R', name: 'Registration', color: '#1DA1B2', icon: 'person-add' },
  { id: 'P', name: 'Payments', color: '#F4A261', icon: 'card' },
  { id: 'S', name: 'Support', color: '#2A9D8F', icon: 'help-buoy' }
];

export default function AdminDashboard() {
  const [queueData, setQueueData] = useState<any>(null);
  const [selectedDept, setSelectedDept] = useState<any>(null);
  const [selectedCounter, setSelectedCounter] = useState<string | null>(null);
  const [elapsedTime, setElapsedTime] = useState(0);
  
  const timerRef = useRef<any>(null);

  useEffect(() => {
    const unsubscribe = onSnapshot(doc(db, "queue", "current_status"), (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        setQueueData(data);
        
        if (data.nowServing?.startTime && data.nowServing?.counter === selectedCounter) {
          const start = data.nowServing.startTime.toDate ? data.nowServing.startTime.toDate() : new Date(data.nowServing.startTime);
          startTimer(start);
        } else {
          stopTimer();
        }
      }
    });
    return () => {
        unsubscribe();
        stopTimer();
    };
  }, [selectedCounter]);

  const startTimer = (startTime: Date) => {
    stopTimer();
    timerRef.current = setInterval(() => {
      const now = new Date();
      const diff = Math.floor((now.getTime() - startTime.getTime()) / 1000);
      setElapsedTime(diff > 0 ? diff : 0);
    }, 1000);
  };

  const stopTimer = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
    setElapsedTime(0);
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  const getDeptQueue = () => {
    if (!selectedDept || !queueData?.waitingList) return [];
    
    return queueData.waitingList.filter((item: any) => {
      const matchesTicket = item.ticketNumber?.startsWith(selectedDept.id);
      const matchesService = item.serviceName?.toLowerCase().includes(selectedDept.name.toLowerCase());
      return matchesTicket || matchesService;
    });
  };

  const callNext = async () => {
    if (!selectedDept || !selectedCounter) return;

    const deptQueue = getDeptQueue();

    if (deptQueue.length === 0) {
      Platform.OS === 'web' ? console.log("Queue Empty") : Alert.alert("Queue Empty", "No students are currently waiting.");
      return;
    }

    const nextStudent = deptQueue[0];
    
    const displayTicket = nextStudent.ticketNumber || `${selectedDept.id}-${(nextStudent.ticketId || nextStudent.id || '000').substring(0,4).toUpperCase()}`;

    try {
      await updateDoc(doc(db, "queue", "current_status"), {
        nowServing: {
          // 1. Spread all original properties to preserve the student's Auth UID (uid / userId)
          ...nextStudent, 
          ticket: displayTicket,
          // 2. Map identifiers safely so both the database properties and fallbacks align
          studentId: nextStudent.studentId || nextStudent.id || nextStudent.ticketId || "Guest ID", 
          uid: nextStudent.uid || nextStudent.userId || nextStudent.id || "",
          userId: nextStudent.userId || nextStudent.uid || nextStudent.id || "",
          counter: selectedCounter,
          studentName: nextStudent.studentName || "Guest Student",
          service: nextStudent.serviceName || selectedDept.name,
          deptId: selectedDept.id,
          startTime: Timestamp.now(), 
          status: "serving" 
        },
        waitingList: arrayRemove(nextStudent)
      });
    } catch (e) {
      console.error(e);
      Alert.alert("Error", "Could not call next student. Check connection.");
    }
  };

const finishService = async () => {
    if (!queueData?.nowServing || !selectedDept) return;

    try {
      const session = queueData.nowServing;

      // Ensure we have a valid identifier for the user
      // Prioritize the long UID (uid or userId), fall back to the short ID if necessary
      const correctUid = session.uid || session.userId || session.studentId;

      if (correctUid) {
        await addDoc(collection(db, "history"), {
          // Pass the long UID here so your history screen finds it
          studentId: correctUid, 
          
          // Keep these for reference
          studentName: session.studentName || "Guest Student",
          ticketNumber: session.ticket,
          serviceName: selectedDept.name,
          counter: selectedCounter,
          duration: formatTime(elapsedTime),
          completedAt: serverTimestamp()
        });
      }

      await updateDoc(doc(db, "queue", "current_status"), {
        "nowServing.status": "finished"
      });
      
      stopTimer();
    } catch (e) {
      console.error("Error finishing service:", e);
      Alert.alert("Error", "Failed to save history.");
    }
  };

  if (!selectedDept || !selectedCounter) {
    return (
      <SafeAreaView style={styles.setupContainer}>
        <Text style={styles.brandTitle}>TANZEEM <Text style={{fontWeight: '300'}}>TERMINAL</Text></Text>
        <View style={styles.setupCard}>
          {!selectedDept ? (
            <>
              <Text style={styles.setupHeading}>Select Department</Text>
              <Text style={styles.setupSubheading}>Choose your operational sector</Text>
              {DEPARTMENTS.map(dept => (
                <TouchableOpacity key={dept.id} style={styles.deptCard} onPress={() => setSelectedDept(dept)}>
                  <View style={[styles.iconWrapper, { backgroundColor: `${dept.color}15` }]}>
                    <Ionicons name={dept.icon as any} size={24} color={dept.color} />
                  </View>
                  <Text style={styles.deptCardText}>{dept.name}</Text>
                  <Ionicons name="chevron-forward" size={20} color="#CBD5E1" />
                </TouchableOpacity>
              ))}
            </>
          ) : (
            <>
              <Text style={styles.setupHeading}>Assign Counter</Text>
              <Text style={styles.setupSubheading}>Select your physical desk number</Text>
              <View style={styles.counterGrid}>
                {["01", "02", "03", "04"].map(num => (
                  <TouchableOpacity 
                    key={num} 
                    style={[styles.counterCircle, { borderColor: selectedDept.color }]} 
                    onPress={() => setSelectedCounter(num)}
                  >
                    <Text style={[styles.counterCircleText, { color: selectedDept.color }]}>{num}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <TouchableOpacity onPress={() => setSelectedDept(null)} style={styles.backLink}>
                <Ionicons name="arrow-back" size={16} color="#64748B" style={{marginRight: 6}} />
                <Text style={styles.backLinkText}>Change Department</Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      </SafeAreaView>
    );
  }

  const isServingHere = queueData?.nowServing?.counter === selectedCounter && 
                        queueData?.nowServing?.deptId === selectedDept.id &&
                        queueData?.nowServing?.status !== "finished";

  const activeQueue = getDeptQueue();

  return (
    <View style={styles.mainContainer}>
      <LinearGradient colors={['#0A1D37', '#112D4E']} style={styles.topBar}>
        <SafeAreaView>
          <View style={styles.headerContent}>
            <View>
              <View style={styles.deptBadge}>
                <View style={[styles.deptDot, { backgroundColor: selectedDept.color }]} />
                <Text style={styles.headerSubtitle}>{selectedDept.name}</Text>
              </View>
              <Text style={styles.headerTitle}>Station {selectedCounter}</Text>
            </View>
            <TouchableOpacity style={styles.logoutBtn} onPress={() => {stopTimer(); setSelectedCounter(null); setSelectedDept(null);}}>
              <Ionicons name="power" size={22} color="#F43F5E" />
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      </LinearGradient>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        <View style={[styles.glassCard, isServingHere && styles.activeGlassCard]}>
          <View style={styles.cardHeader}>
            <Text style={[styles.cardStatus, { color: isServingHere ? selectedDept.color : "#94A3B8" }]}>
                {isServingHere ? "CURRENTLY SERVING" : "TERMINAL IDLE"}
            </Text>
            {isServingHere && (
              <View style={styles.timerBadge}>
                <Ionicons name="time" size={14} color={selectedDept.color} />
                <Text style={[styles.timerText, { color: selectedDept.color }]}>{formatTime(elapsedTime)}</Text>
              </View>
            )}
          </View>
          
          <Text style={[styles.mainTicket, !isServingHere && { color: '#E2E8F0' }]}>
            {isServingHere ? queueData.nowServing.ticket : "---"}
          </Text>
          <Text style={styles.studentLabel}>
            {isServingHere ? queueData.nowServing.studentName : "Ready for next student"}
          </Text>
          
          <View style={styles.actionArea}>
            {isServingHere ? (
              <TouchableOpacity 
                style={[styles.primaryBtn, { backgroundColor: '#2A9D8F' }]} 
                onPress={finishService}
                activeOpacity={0.8}
              >
                <Text style={styles.primaryBtnText}>COMPLETE SERVICE</Text>
                <Ionicons name="checkmark-done-circle" size={24} color="white" />
              </TouchableOpacity>
            ) : (
              <TouchableOpacity 
                style={[
                  styles.primaryBtn, 
                  activeQueue.length === 0 ? styles.disabledBtn : { backgroundColor: '#0A1D37' }
                ]} 
                onPress={callNext}
                activeOpacity={0.8}
                disabled={activeQueue.length === 0}
              >
                <Text style={[styles.primaryBtnText, activeQueue.length === 0 && { color: '#94A3B8' }]}>
                  CALL NEXT STUDENT
                </Text>
                <Ionicons name="megaphone" size={20} color={activeQueue.length === 0 ? "#94A3B8" : "white"} />
              </TouchableOpacity>
            )}
          </View>
        </View>

        <View style={styles.listHeader}>
          <Text style={styles.sectionTitle}>Waiting List</Text>
          <View style={styles.countBadge}>
            <Text style={styles.countText}>{activeQueue.length}</Text>
          </View>
        </View>

        {activeQueue.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="cafe-outline" size={48} color="#CBD5E1" />
            <Text style={styles.emptyStateText}>Queue is currently empty</Text>
            <Text style={styles.emptyStateSubtext}>Take a quick breather!</Text>
          </View>
        ) : (
          activeQueue.map((item: any, idx: number) => {
            const displayTicket = item.ticketNumber || `${selectedDept.id}-${(item.ticketId || item.id || '00').substring(0,4).toUpperCase()}`;
            const displayName = item.studentName || "Guest Student";

            return (
              <View key={item.id || idx} style={styles.queueItem}>
                <View style={[styles.prefixBadge, { backgroundColor: selectedDept.color }]}>
                  <Text style={styles.prefixText}>{displayTicket}</Text>
                </View>
                <View style={styles.itemInfo}>
                  <Text style={styles.itemName}>{displayName}</Text>
                  <Text style={styles.itemSub}>{item.serviceName || selectedDept.name}</Text>
                </View>
                <Ionicons name="chevron-forward" size={16} color="#E2E8F0" />
              </View>
            );
          })
        )}
        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  mainContainer: { flex: 1, backgroundColor: '#F8FAFC' },
  setupContainer: { flex: 1, backgroundColor: '#0A1D37', justifyContent: 'center', alignItems: 'center' },
  brandTitle: { color: 'white', fontSize: 26, fontWeight: '800', letterSpacing: 5, marginBottom: 40 },
  setupCard: { width: width * 0.9, backgroundColor: 'white', borderRadius: 32, padding: 30, elevation: 15, shadowColor: '#000', shadowOffset: { width: 0, height: 15 }, shadowOpacity: 0.2, shadowRadius: 30 },
  setupHeading: { fontSize: 22, fontWeight: '800', color: '#0A1D37', textAlign: 'center' },
  setupSubheading: { fontSize: 14, color: '#64748B', textAlign: 'center', marginBottom: 25, marginTop: 5 },
  deptCard: { flexDirection: 'row', alignItems: 'center', padding: 16, backgroundColor: '#F8FAFC', borderRadius: 20, marginBottom: 12, borderWidth: 1, borderColor: '#F1F5F9' },
  iconWrapper: { width: 44, height: 44, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
  deptCardText: { flex: 1, marginLeft: 15, fontSize: 16, fontWeight: '700', color: '#1E293B' },
  counterGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 15 },
  counterCircle: { width: 65, height: 65, borderRadius: 32.5, justifyContent: 'center', alignItems: 'center', borderWidth: 2.5, backgroundColor: '#F8FAFC' },
  counterCircleText: { fontWeight: '800', fontSize: 22 },
  backLink: { marginTop: 30, flexDirection: 'row', justifyContent: 'center', alignItems: 'center' },
  backLinkText: { color: '#64748B', fontSize: 15, fontWeight: '600' },
  topBar: { paddingBottom: 25, borderBottomLeftRadius: 40, borderBottomRightRadius: 40, elevation: 10, shadowColor: '#0A1D37', shadowOffset: { width: 0, height: 5 }, shadowOpacity: 0.3, shadowRadius: 15 },
  headerContent: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 25, paddingTop: 15 },
  deptBadge: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.1)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, marginBottom: 8, alignSelf: 'flex-start' },
  deptDot: { width: 8, height: 8, borderRadius: 4, marginRight: 8 },
  headerSubtitle: { color: 'white', fontSize: 12, fontWeight: '700', letterSpacing: 1 },
  headerTitle: { color: 'white', fontSize: 32, fontWeight: '800' },
  logoutBtn: { backgroundColor: 'rgba(244, 63, 94, 0.15)', padding: 12, borderRadius: 16 },
  content: { padding: 20, marginTop: -10 },
  glassCard: { backgroundColor: 'white', borderRadius: 32, padding: 25, marginBottom: 25, elevation: 8, shadowColor: '#000', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.05, shadowRadius: 20, borderWidth: 1, borderColor: '#F1F5F9' },
  activeGlassCard: { borderColor: '#E2E8F0', shadowOpacity: 0.1 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  cardStatus: { fontSize: 13, fontWeight: '800', letterSpacing: 1.5 },
  timerBadge: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#F8FAFC', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, borderWidth: 1, borderColor: '#F1F5F9' },
  timerText: { marginLeft: 6, fontWeight: '800', fontSize: 14 },
  mainTicket: { fontSize: 72, fontWeight: '900', color: '#0A1D37', textAlign: 'center', letterSpacing: -2 },
  studentLabel: { textAlign: 'center', color: '#64748B', fontSize: 16, fontWeight: '500', marginBottom: 30, marginTop: 5 },
  actionArea: { width: '100%', alignItems: 'center' },
  primaryBtn: { width: '100%', padding: 20, borderRadius: 24, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 12, elevation: 4, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.2, shadowRadius: 8 },
  disabledBtn: { backgroundColor: '#F1F5F9', elevation: 0, shadowOpacity: 0 },
  primaryBtnText: { color: 'white', fontSize: 16, fontWeight: '800', letterSpacing: 1 },
  listHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 15, paddingHorizontal: 5 },
  sectionTitle: { fontSize: 20, fontWeight: '800', color: '#0A1D37' },
  countBadge: { backgroundColor: '#E2E8F0', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  countText: { color: '#475569', fontWeight: '800', fontSize: 14 },
  queueItem: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'white', padding: 16, borderRadius: 20, marginBottom: 12, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.03, shadowRadius: 8, elevation: 2 },
  prefixBadge: { paddingHorizontal: 14, height: 44, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  prefixText: { color: 'white', fontWeight: '900', fontSize: 15 },
  itemInfo: { flex: 1, marginLeft: 15 },
  itemName: { fontSize: 16, fontWeight: '700', color: '#1E293B', marginBottom: 2 },
  itemSub: { fontSize: 13, color: '#94A3B8', fontWeight: '500' },
  emptyState: { alignItems: 'center', justifyContent: 'center', paddingVertical: 40, backgroundColor: 'white', borderRadius: 24, borderWidth: 1, borderColor: '#F1F5F9', borderStyle: 'dashed' },
  emptyStateText: { fontSize: 16, fontWeight: '700', color: '#94A3B8', marginTop: 15 },
  emptyStateSubtext: { fontSize: 14, color: '#CBD5E1', marginTop: 5 }
});