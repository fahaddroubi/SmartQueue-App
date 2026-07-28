import React, { useEffect, useRef } from 'react';
// Added Platform to the core imports line to stop the web crash
import { View, Text, StyleSheet, Dimensions, Animated, Vibration, Platform } from 'react-native';
import { Svg, Circle } from 'react-native-svg';
import * as Notifications from 'expo-notifications';

const { width } = Dimensions.get('window');
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

export default function TicketStatus({ userTicket, queueData }: any) {
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current; // Stabilized default value
  
  const size = width * 0.75;
  const strokeWidth = 15;
  const radius = (size - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;

  // 1. DEPARTMENT-SPECIFIC LOGIC
  const myDeptPrefix = userTicket ? userTicket.charAt(0) : '';
  const deptQueue = queueData?.waitingList?.filter((item: any) => 
    item?.ticketNumber?.startsWith(myDeptPrefix)
  ) || [];

  const peopleInFront = deptQueue.findIndex(
    (item: any) => item?.ticketNumber === userTicket
  );

  const isBeingCalled = queueData?.nowServing?.ticket === userTicket;
  
  const estimatedMins = isBeingCalled ? 0 : (peopleInFront + 1) * 5; 

  // 2. ENTRANCE & LIVE STATE ANIMATIONS
  useEffect(() => {
    if (isBeingCalled) {
      // Pulse animation to make the ticket glow when called
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 0.4, duration: 800, useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 1, duration: 800, useNativeDriver: true })
        ])
      ).start();

      // Native Device Safety Shield
      if (Platform.OS !== 'web') {
        Vibration.vibrate([0, 500, 200, 500]);
        sendLocalNotification();
      } else {
        console.log("Ticket called on Web Runtime: ", userTicket);
      }
    } else {
      pulseAnim.setValue(1); // Reset to solid state if not called
    }
  }, [isBeingCalled]);

  const sendLocalNotification = async () => {
    try {
      await Notifications.scheduleNotificationAsync({
        content: {
          title: "You're Next! 🔔",
          body: `Ticket ${userTicket}, please proceed to Counter ${queueData?.nowServing?.counter || '1'}.`,
          sound: true,
        },
        trigger: null,
      });
    } catch (err) {
      console.log("Notification failed to send", err);
    }
  };

  return (
    <Animated.View style={[styles.container, { opacity: fadeAnim }]}>
      <View style={styles.circleWrapper}>
        <Svg width={size} height={size} style={styles.svgRotate}>
          {/* Background Track */}
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke="#F1F5F9"
            strokeWidth={strokeWidth}
            fill="none"
          />
          {/* Live Progress Circle */}
          <AnimatedCircle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={isBeingCalled ? "#2A9D8F" : "#1DA1B2"}
            strokeWidth={strokeWidth}
            fill="none"
            strokeDasharray={`${circumference} ${circumference}`}
            strokeDashoffset={circumference * (Math.min(estimatedMins, 30) / 30)} 
            strokeLinecap="round"
            style={{ opacity: pulseAnim }}
          />
        </Svg>
        
        <View style={styles.textOverlay}>
          <Text style={styles.ticketSub}>{isBeingCalled ? "NOW SERVING" : "YOUR TICKET"}</Text>
          <Text style={[styles.ticketMain, isBeingCalled && { color: '#2A9D8F' }]}>{userTicket || "—"}</Text>
          
          {!isBeingCalled && (
            <View style={styles.timerRow}>
              <Text style={styles.timerVal}>{estimatedMins}</Text>
              <Text style={styles.timerUnit}>mins left</Text>
            </View>
          )}
        </View>
      </View>

      <View style={[styles.infoCard, isBeingCalled && styles.infoCardActive]}>
        <Text style={[styles.infoText, isBeingCalled && styles.infoTextActive]}>
          {isBeingCalled 
            ? `Please proceed to Counter ${queueData?.nowServing?.counter || '1'} immediately!` 
            : `There are ${peopleInFront < 0 ? 0 : peopleInFront} students ahead of you in this queue.`}
        </Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', justifyContent: 'center', padding: 20 },
  circleWrapper: { width: width * 0.75, height: width * 0.75, justifyContent: 'center', alignItems: 'center' },
  svgRotate: { transform: [{ rotate: '-90deg' }] }, 
  textOverlay: { position: 'absolute', alignItems: 'center' },
  ticketSub: { color: '#94A3B8', fontSize: 13, fontWeight: '700', letterSpacing: 2 },
  ticketMain: { color: '#0A1D37', fontSize: 60, fontWeight: '900', marginVertical: 2 },
  timerRow: { flexDirection: 'row', alignItems: 'baseline', backgroundColor: '#E0F2F1', paddingHorizontal: 12, paddingVertical: 4, borderRadius: 15 },
  timerVal: { color: '#1DA1B2', fontSize: 20, fontWeight: '800' },
  timerUnit: { color: '#1DA1B2', marginLeft: 4, fontSize: 12, fontWeight: '600' },
  infoCard: { marginTop: 40, backgroundColor: '#F8F9FA', padding: 22, borderRadius: 25, width: width * 0.85, borderWidth: 1, borderColor: '#E2E8F0' },
  infoCardActive: { backgroundColor: '#2A9D8F', borderColor: '#2A9D8F' },
  infoText: { textAlign: 'center', color: '#475569', fontWeight: '600', fontSize: 15, lineHeight: 22 },
  infoTextActive: { color: '#FFFFFF' }
});