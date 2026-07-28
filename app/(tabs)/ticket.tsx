import React, { useEffect, useState, useRef } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, TouchableOpacity, Alert, Vibration } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { auth, db } from '../../firebaseConfig';
import { doc, onSnapshot, updateDoc } from 'firebase/firestore';
import { Audio } from 'expo-av';
import * as Notifications from 'expo-notifications';

Notifications.setNotificationHandler({
  handleNotification: async ()  => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

interface Ticket {
  ticketId?: string;
  ticketNumber?: string; 
  ticket?: string;       
  userId?: string;
  studentId?: string;    
  serviceName?: string;
  service?: string;      
  status: 'waiting' | 'serving' | 'completed' | 'left';
  timestamp?: number;
  counter?: string;      
}

export default function TicketScreen() {
  const [loading, setLoading] = useState(true);
  const [myTicket, setMyTicket] = useState<Ticket | null>(null);
  const [entireList, setEntireList] = useState<Ticket[]>([]);
  const [peopleAhead, setPeopleAhead] = useState(0);
  const router = useRouter();

  const alertTriggered = useRef(false);
  const soundRef = useRef<Audio.Sound | null>(null);
  const dismissedTicketRef = useRef<string | null>(null);

  const AVG_TIME_PER_PERSON = 5; 

  useEffect(() => {
    Notifications.requestPermissionsAsync();
    const queueRef = doc(db, "queue", "current_status");

    const unsubscribe = onSnapshot(queueRef, (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.data();
        const list: Ticket[] = data.waitingList || [];
        const servingList: any[] = data.servingList || []; 
        const nowServing = data.nowServing; 
        const currentUserId = auth.currentUser?.uid;

        setEntireList(list);

        if (currentUserId) {
          // Identify potential matching tickets
          const isNowServing = nowServing && (nowServing.studentId === currentUserId || nowServing.userId === currentUserId);
          const myIndexInWaiting = list.findIndex((t) => t.userId === currentUserId || t.studentId === currentUserId);
          const matchingWaitingTicket = myIndexInWaiting !== -1 ? list[myIndexInWaiting] : null;
          const matchingServingTicket = servingList.find((t) => t.studentId === currentUserId || t.userId === currentUserId);

          let activeTicket = null;

          // PRIORITY 1: Actively being served RIGHT NOW
          if (isNowServing && nowServing.status === 'serving') {
            activeTicket = {
              ...nowServing,
              userId: currentUserId,
              studentId: nowServing.studentId || currentUserId,
              serviceName: nowServing.service || nowServing.serviceName || "Registration",
              status: 'serving',
              counter: nowServing.counter || "01",
              ticketNumber: nowServing.ticket || nowServing.ticketNumber || "R-000"
            };
          } else if (matchingServingTicket && matchingServingTicket.status === 'serving') {
            activeTicket = {
              ...matchingServingTicket,
              userId: currentUserId,
              studentId: matchingServingTicket.studentId || currentUserId,
              serviceName: matchingServingTicket.service || matchingServingTicket.serviceName || "Registration",
              status: 'serving',
              counter: matchingServingTicket.counter || "01",
              ticketNumber: matchingServingTicket.ticket || matchingServingTicket.ticketNumber || "R-000"
            };
          }
          // PRIORITY 2: Waiting in line (Overrides any old 'finished' ghost tickets)
          else if (matchingWaitingTicket) {
            activeTicket = {
              ...matchingWaitingTicket,
              serviceName: matchingWaitingTicket.serviceName || matchingWaitingTicket.service || "Registration",
              ticketNumber: matchingWaitingTicket.ticketNumber || matchingWaitingTicket.ticket || "R-000",
              status: 'waiting'
            };
            const ahead = list.slice(0, myIndexInWaiting).filter((t) => t.status === "waiting").length;
            setPeopleAhead(ahead);
          }
          // PRIORITY 3: Just finished service (Hasn't queued again, hasn't dismissed it)
          else if (isNowServing && nowServing.status === 'finished') {
            const ticketNum = nowServing.ticket || nowServing.ticketNumber || "R-000";
            if (dismissedTicketRef.current !== ticketNum) {
              activeTicket = {
                ...nowServing,
                status: 'completed',
                serviceName: nowServing.service || nowServing.serviceName || "Registration",
                counter: nowServing.counter || "01",
                ticketNumber: ticketNum
              };
            }
          } else if (matchingServingTicket && matchingServingTicket.status === 'finished') {
            const ticketNum = matchingServingTicket.ticket || matchingServingTicket.ticketNumber || "R-000";
            if (dismissedTicketRef.current !== ticketNum) {
              activeTicket = {
                ...matchingServingTicket,
                status: 'completed',
                serviceName: matchingServingTicket.service || matchingServingTicket.serviceName || "Registration",
                counter: matchingServingTicket.counter || "01",
                ticketNumber: ticketNum
              };
            }
          }

          // Handle Notifications based on resolved active ticket
          if (activeTicket?.status === 'serving' && !alertTriggered.current) {
            triggerCallbackAlert(activeTicket.counter || "01");
            alertTriggered.current = true;
          } else if (activeTicket?.status !== 'serving') {
            alertTriggered.current = false;
          }

          setMyTicket(activeTicket);
        } else {
          setMyTicket(null);
        }
      } else {
        setMyTicket(null);
      }
      setLoading(false);
    }, (error) => {
      console.error("Real-time production queue sync failure:", error);
      setLoading(false);
    });

    return () => {
      unsubscribe();
      if (soundRef.current) {
        soundRef.current.unloadAsync();
      }
    };
  }, []);

  const triggerCallbackAlert = async (counterStation: string) => {
    Vibration.vibrate([0, 500, 200, 500]);
    await Notifications.scheduleNotificationAsync({
      content: {
        title: "Your Turn Has Arrived! 🎉",
        body: `Please proceed immediately to Station ${counterStation}.`,
        sound: true,
      },
      trigger: null,
    });
  };

  const handleLeaveQueue = async () => {
    const currentUserId = auth.currentUser?.uid;
    if (!currentUserId) return;

    Alert.alert(
      "Leave Queue",
      "Are you sure you want to cancel your spot in this queue?",
      [
        { text: "No", style: "cancel" },
        { 
          text: "Yes, Leave", 
          style: "destructive",
          onPress: async () => {
            try {
              setLoading(true);
              const queueRef = doc(db, "queue", "current_status");
              
              // FILTER out the user's ticket completely instead of just changing its status
              const updatedWaitingList = entireList.filter((ticket) => {
                const isMatch = ticket.userId === currentUserId || ticket.studentId === currentUserId;
                // If it's this user's waiting ticket, return false to permanently remove it
                if (isMatch && ticket.status === "waiting") {
                  return false; 
                }
                return true; // Keep everyone else's tickets in the array
              });

              await updateDoc(queueRef, { waitingList: updatedWaitingList });
              
              setMyTicket(null); // Clear local state
              router.replace('/(tabs)'); // Send them home
            } catch (err) {
              Alert.alert("Network Error", "Could not contact server to remove your ticket.");
            } finally {
              setLoading(false);
            }
          }
        }
      ]
    );
  };

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#1DA1B2" />
      </View>
    );
  }

  // Render Completed State Screen
  if (myTicket && myTicket.status === 'completed') {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.completedContainer}>
          <View style={styles.successCircle}>
            <Ionicons name="checkmark-circle" size={90} color="#10B981" />
          </View>
          <Text style={styles.completedTitle}>Service Completed</Text>
          <Text style={styles.completedSub}>
            Your session at the {myTicket.serviceName || "Service"} desk has concluded.
          </Text>
          <TouchableOpacity 
            style={styles.scanNowBtn} 
            onPress={() => {
              if (myTicket.ticketNumber) {
                dismissedTicketRef.current = myTicket.ticketNumber;
              }
              setMyTicket(null); 
              router.replace('/(tabs)');
            }}
          >
            <Text style={styles.scanNowText}>Return Home</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  if (!myTicket) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.noTicketContainer}>
          <Ionicons name="ticket-outline" size={80} color="#CBD5E1" />
          <Text style={styles.noTicketTitle}>No Active Ticket</Text>
          <Text style={styles.noTicketSub}>You are not currently holding an active placement position at any university portal line.</Text>
          <TouchableOpacity style={styles.scanNowBtn} onPress={() => router.push('/scanner')}>
            <Text style={styles.scanNowText}>Scan QR Code Now</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const isServing = myTicket.status === 'serving';
  const estimatedWaitTime = peopleAhead * AVG_TIME_PER_PERSON;

  return (
    <SafeAreaView style={[styles.container, isServing && styles.servingContainer]} edges={['top']}>
      <View style={styles.header}>
        <Text style={[styles.headerTitle, isServing && styles.servingText]}>
          {isServing ? "Proceed to Counter" : "Live Ticket Status"}
        </Text>
      </View>

      <View style={[styles.ticketCard, isServing && styles.servingCard]}>
        <View style={[styles.ticketHeader, isServing && styles.servingHeader]}>
          <Text style={[styles.serviceLabel, isServing && styles.servingLabelText]}>
            {myTicket.ticketNumber ? `TICKET ${myTicket.ticketNumber}` : "SERVICE DESK"}
          </Text>
          <Text style={styles.serviceValue} numberOfLines={1}>
            {myTicket.serviceName || "Student Services Desk"}
          </Text>
        </View>

        <View style={styles.counterBody}>
          {isServing ? (
            <View style={styles.calledStateContainer}>
              <Ionicons name="megaphone-outline" size={70} color="#10B981" />
              <Text style={styles.calledStateTitle}>Your Turn is Up!</Text>
              <View style={styles.stationBadge}>
                <Text style={styles.stationLabel}>STATION</Text>
                <Text style={styles.stationNumber}>{myTicket.counter || "1"}</Text>
              </View>
              <Text style={styles.subTextHint}>Please hand your documentation to the representative.</Text>
            </View>
          ) : (
            <>
              <View style={styles.timerCircle}>
                <Text style={styles.timeNumber}>{estimatedWaitTime === 0 ? "1-2" : estimatedWaitTime}</Text>
                <Text style={styles.timeLabel}>MINUTES LEFT</Text>
              </View>

              <View style={styles.statsRow}>
                <View style={styles.statBox}>
                  <Text style={styles.statNumber}>{peopleAhead}</Text>
                  <Text style={styles.statLabel}>Students Ahead</Text>
                </View>
                <View style={styles.statDivider} />
                <View style={styles.statBox}>
                  <Text style={styles.statNumber}>#{peopleAhead + 1}</Text>
                  <Text style={styles.statLabel}>Your Position</Text>
                </View>
              </View>
            </>
          )}
        </View>

        {!isServing && (
          <View style={styles.statusFooter}>
            <View style={styles.pulseDot} />
            <Text style={styles.statusText}>Waiting for counter callback...</Text>
          </View>
        )}
      </View>

      {!isServing && (
        <TouchableOpacity style={styles.leaveBtn} onPress={handleLeaveQueue}>
          <Ionicons name="close-circle-outline" size={20} color="#E63946" style={{ marginRight: 6 }} />
          <Text style={styles.leaveText}>Cancel & Leave Queue</Text>
        </TouchableOpacity>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC', paddingHorizontal: 25 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: { marginVertical: 20 },
  headerTitle: { fontSize: 26, fontWeight: 'bold', color: '#0A1D37' },
  
  ticketCard: { 
    backgroundColor: 'white', 
    borderRadius: 24, 
    borderWidth: 1, 
    borderColor: '#E2E8F0',
    overflow: 'hidden',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
  },
  ticketHeader: { 
    backgroundColor: '#0A1D37', 
    padding: 20, 
    alignItems: 'center' 
  },
  serviceLabel: { color: '#1DA1B2', fontSize: 12, fontWeight: '700', letterSpacing: 1.5 },
  serviceValue: { color: 'white', fontSize: 22, fontWeight: 'bold', marginTop: 4 },
  
  counterBody: { padding: 30, alignItems: 'center' },
  timerCircle: { 
    width: 160, 
    height: 160, 
    borderRadius: 80, 
    borderWidth: 6, 
    borderColor: '#F0FDFD',
    backgroundColor: '#FAFDFD',
    justifyContent: 'center', 
    alignItems: 'center',
    marginBottom: 30,
    shadowColor: '#1DA1B2',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 10
  },
  timeNumber: { fontSize: 44, fontWeight: '900', color: '#1DA1B2' },
  timeLabel: { fontSize: 11, fontWeight: '700', color: '#64748B', marginTop: 2, letterSpacing: 0.5 },
  
  statsRow: { flexDirection: 'row', alignItems: 'center', width: '100%', justifyContent: 'space-around', borderTopWidth: 1, borderTopColor: '#F1F5F9', paddingTop: 20 },
  statBox: { alignItems: 'center', flex: 1 },
  statNumber: { fontSize: 22, fontWeight: 'bold', color: '#0A1D37' },
  statLabel: { fontSize: 13, color: '#64748B', marginTop: 4 },
  statDivider: { width: 1, height: 30, backgroundColor: '#E2E8F0' },
  
  statusFooter: { flexDirection: 'row', backgroundColor: '#F8FAFC', padding: 16, justifyContent: 'center', alignItems: 'center', borderTopWidth: 1, borderTopColor: '#E2E8F0' },
  pulseDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#4CAF50', marginRight: 10 },
  statusText: { color: '#64748B', fontSize: 14, fontWeight: '500' },
  
  leaveBtn: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginTop: 25, padding: 16, borderRadius: 15, backgroundColor: '#FEF2F2', borderWidth: 1, borderColor: '#FEE2E2' },
  leaveText: { color: '#E63946', fontSize: 16, fontWeight: '700' },

  noTicketContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 20 },
  noTicketTitle: { fontSize: 22, fontWeight: 'bold', color: '#0A1D37', marginTop: 20 },
  noTicketSub: { fontSize: 15, color: '#64748B', textAlign: 'center', marginTop: 8, lineHeight: 22, paddingHorizontal: 20 },
  scanNowBtn: { backgroundColor: '#1DA1B2', paddingVertical: 16, paddingHorizontal: 32, borderRadius: 12, marginTop: 25 },
  scanNowText: { color: 'white', fontSize: 16, fontWeight: 'bold' },

  servingContainer: { backgroundColor: '#065F46' },
  servingText: { color: '#FFFFFF' },
  servingCard: { borderColor: '#047857', shadowColor: '#000', shadowOpacity: 0.15 },
  servingHeader: { backgroundColor: '#047857' },
  servingLabelText: { color: '#A7F3D0' },
  calledStateContainer: { alignItems: 'center', width: '100%' },
  calledStateTitle: { fontSize: 22, fontWeight: 'bold', color: '#065F46', marginTop: 10, marginBottom: 15 },
  stationBadge: { backgroundColor: '#F0FDF4', borderRadius: 20, paddingVertical: 12, paddingHorizontal: 40, alignItems: 'center', borderWidth: 1, borderColor: '#DCFCE7', marginBottom: 15 },
  stationLabel: { color: '#16A34A', fontSize: 12, fontWeight: '800', letterSpacing: 1.5 },
  stationNumber: { fontSize: 56, fontWeight: '900', color: '#16A34A', marginTop: -2 },
  subTextHint: { color: '#94A3B8', fontSize: 13, textAlign: 'center' },

  completedContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 20 },
  successCircle: { marginBottom: 20, shadowColor: '#10B981', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.2, shadowRadius: 10 },
  completedTitle: { fontSize: 28, fontWeight: 'bold', color: '#065F46', marginTop: 10 },
  completedSub: { fontSize: 16, color: '#64748B', textAlign: 'center', marginTop: 10, lineHeight: 24, paddingHorizontal: 20 },
});