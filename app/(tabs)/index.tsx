import {
  Text,
  View,
  StyleSheet,
  TouchableWithoutFeedback,
  SafeAreaView,
  Animated,
  StatusBar,
  Dimensions,
  Image,
} from "react-native";
import { db } from "../../firebaseConfig";
import { doc, onSnapshot } from "firebase/firestore";
import { useEffect, useState, useRef } from "react";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";

const { width } = Dimensions.get("window");

// ── Premium Color Tokens ──────────
const C = {
  teal: "#1DA1B2",
  tealLight: "#F0FDFD",
  tealDark: "#0B7A87",     
  navy: "#0A1D37",
  navyLight: "#162E50",
  red: "#E63946",
  white: "#FFFFFF",
  offWhite: "#F8FAFC",
  border: "#E2E8F0",
  textMuted: "#64748B",
  textSecondary: "#475569",
  emerald: "#10B981",
  emeraldLight: "#E6F4EA",
};

export default function Index() {
  const [currentTicket, setCurrentTicket] = useState<string>("—");
  const [waitTime, setWaitTime] = useState<string>("0 mins");
  const [peopleInQueue, setPeopleInQueue] = useState<number>(0);
  const [isLoaded, setIsLoaded] = useState(false);

  const router = useRouter();

  // Animation refs
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(20)).current;
  const cardScale = useRef(new Animated.Value(1)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;

  // ── Firestore listener ──────────────────────────────────────
  useEffect(() => {
    const unsub = onSnapshot(doc(db, "queue", "current_status"), (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        
        // 1. Get the waiting list (everyone here is waiting because Admins remove them when called)
        const list = data.waitingList || [];
        setPeopleInQueue(list.length);
        
        // 2. Calculate the estimated wait time (5 mins per person)
        setWaitTime(`${list.length === 0 ? "1-2" : list.length * 5} mins`);
        
        // 3. Get the actively serving ticket from the correct Admin object
        if (data.nowServing && data.nowServing.status === "serving") {
           // Safely grab the ticket number, or fallback to the ID if the ticket is missing
           const ticketDisplay = data.nowServing.ticket || 
                                 (data.nowServing.id ? data.nowServing.id.substring(0,4).toUpperCase() : "N/A");
           setCurrentTicket(ticketDisplay);
        } else {
           setCurrentTicket("—"); // Show a dash if no one is currently being served
        }
      }
      setIsLoaded(true);
    });
    return () => unsub();
  }, []);

  // ── Entrance animations ─────────────────────────────────────
  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 500,
        useNativeDriver: true,
      }),
      Animated.spring(slideAnim, {
        toValue: 0,
        tension: 50,
        friction: 8,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  // ── Pulse animation for live dot ────────────────────────────
  useEffect(() => {
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.5,
          duration: 1200,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1200,
          useNativeDriver: true,
        }),
      ])
    );
    pulse.start();
    return () => pulse.stop();
  }, []);

  // ── Press animations for scan button ─────────────────────────
  const handlePressIn = () => {
    Animated.spring(cardScale, {
      toValue: 0.97,
      useNativeDriver: true,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(cardScale, {
      toValue: 1,
      tension: 60,
      friction: 7,
      useNativeDriver: true,
    }).start();
  };

  const handlePress = () => {
    router.push("../scanner");
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={C.white} />

      {/* ── Replaced ScrollView with a locked View ──────────── */}
      <View style={styles.pageContainer}>
        
        {/* ── Top Bar / Branding ───────────────────────────────── */}
        <Animated.View style={[styles.header, { opacity: fadeAnim }]}>
          <Image 
            source={require('../../assets/images/logo.png')} 
            style={styles.logoImage}
            resizeMode="contain"
          />
        </Animated.View>

        {/* ── Live Status Dashboard Pill ───────────────────────── */}
        <Animated.View
          style={[
            styles.liveBar,
            { opacity: fadeAnim, transform: [{ translateY: slideAnim }] },
          ]}
        >
          <View style={styles.liveIndicatorContainer}>
            <View style={styles.liveDotWrapper}>
              <Animated.View style={[styles.liveDotPulse, { transform: [{ scale: pulseAnim }] }]} />
              <View style={styles.liveDot} />
            </View>
            <Text style={styles.liveBarText}>Live</Text>
          </View>

          <View style={styles.liveStatDivider} />

          <View style={styles.statSegment}>
            <Ionicons name="ticket-outline" size={15} color={C.teal} style={styles.statIcon} />
            <View>
              <Text style={styles.liveBarLabel}>SERVING</Text>
              <Text style={styles.liveBarValue}>{currentTicket}</Text>
            </View>
          </View>

          <View style={styles.liveStatDivider} />

          <View style={styles.statSegment}>
            <Ionicons name="time-outline" size={15} color={C.teal} style={styles.statIcon} />
            <View>
              <Text style={styles.liveBarLabel}>EST. WAIT</Text>
              <Text style={styles.liveBarValue}>{waitTime}</Text>
            </View>
          </View>
        </Animated.View>

        {/* ── Modernized Hero Text ────────────────────────────── */}
        <Animated.View
          style={[
            styles.heroSection,
            { opacity: fadeAnim, transform: [{ translateY: slideAnim }] },
          ]}
        >
          <Text style={styles.heroLine1}>
            Skip the <Text style={styles.heroHighlight}>wait.</Text>
          </Text>
          <Text style={styles.heroLine1}>
            Not the <Text style={styles.heroHighlight}>service.</Text>
          </Text>
          <Text style={styles.heroSub}>
            Scan a campus QR code to secure an immediate place in queue without standing in lines.
          </Text>
        </Animated.View>

        {/* ── Premium Interactive Scan Card ───────────────────── */}
        <Animated.View 
          style={[
            styles.scanSection, 
            { opacity: fadeAnim, transform: [{ translateY: slideAnim }, { scale: cardScale }] } 
          ]}
        >
          <TouchableWithoutFeedback
            onPressIn={handlePressIn}
            onPressOut={handlePressOut}
            onPress={handlePress}
            delayPressIn={150} // Protects against accidental swipes registering as taps
          >
            <View style={styles.scanCard}>
              {/* Live Queue Occupancy Badge */}
              <View style={styles.queueChip}>
                <View style={styles.pulseInnerDot} />
                <Text style={styles.queueChipText}>
                  {peopleInQueue} {peopleInQueue === 1 ? 'person' : 'people'} waiting right now
                </Text>
              </View>

              {/* Target Alignment Graphics */}
              <View style={styles.qrGraphic}>
                <View style={[styles.corner, styles.tl]} />
                <View style={[styles.corner, styles.tr]} />
                <View style={[styles.corner, styles.bl]} />
                <View style={[styles.corner, styles.br]} />
                <Ionicons name="qr-code-outline" size={60} color={C.white} style={styles.qrIcon} />
              </View>

              {/* Clear Call To Action */}
              <View style={styles.scanCta}>
                <Text style={styles.scanCtaText}>Tap to Scan QR</Text>
                <View style={styles.scanCtaIcon}>
                  <Ionicons name="arrow-forward" size={18} color={C.navy} />
                </View>
              </View>
            </View>
          </TouchableWithoutFeedback>
        </Animated.View>

        {/* ── Value Proposition Indicators ────────────────────── */}
        <Animated.View style={[styles.infoRow, { opacity: fadeAnim }]}>
          <View style={styles.infoItem}>
            <Ionicons name="shield-checkmark" size={14} color={C.teal} />
            <Text style={styles.infoText}>Verified Check-In</Text>
          </View>
          <View style={styles.infoDot} />
          <View style={styles.infoItem}>
            <Ionicons name="flash" size={14} color={C.teal} />
            <Text style={styles.infoText}>Instant Slot</Text>
          </View>
          <View style={styles.infoDot} />
          <View style={styles.infoItem}>
            <Ionicons name="notifications" size={14} color={C.teal} />
            <Text style={styles.infoText}>Smart Alerts</Text>
          </View>
        </Animated.View>

        {/* ── Standardized Campus Badge Footer ────────────────── */}
        <Animated.View style={[styles.footer, { opacity: fadeAnim }]}>
          <View style={styles.meuBadge}>
            <View style={styles.meuDot} />
            <Text style={styles.meuText}>Middle East University</Text>
          </View>
        </Animated.View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: C.white,
  },
  pageContainer: {
    flex: 1,
    paddingBottom: 20,
  },

  // ── Header Layout ───────────────────────────────────────────
  header: {
    paddingHorizontal: 24,
    height: 70,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 8,
  },
  logoImage: {
    width: 400,
    height: 220,
  },

  // ── Unified Status Pill ─────────────────────────────────────
  liveBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginHorizontal: 24,
    marginTop: 16,
    paddingVertical: 14,
    paddingHorizontal: 16,
    backgroundColor: C.white,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: C.border,
    shadowColor: C.navy,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.04,
    shadowRadius: 12,
    elevation: 3,
  },
  liveIndicatorContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: C.emeraldLight,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
  },
  liveDotWrapper: {
    width: 10,
    height: 10,
    justifyContent: "center",
    alignItems: "center",
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: C.emerald,
    position: "absolute",
  },
  liveDotPulse: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: C.emerald,
    opacity: 0.4,
    position: "absolute",
  },
  liveBarText: {
    fontSize: 11,
    fontWeight: "800",
    color: C.emerald,
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
  statSegment: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    justifyContent: "center",
    gap: 8,
  },
  statIcon: {
    marginTop: 2,
  },
  liveStatDivider: {
    width: 1,
    height: 24,
    backgroundColor: C.border,
  },
  liveBarLabel: {
    fontSize: 9,
    color: C.textMuted,
    fontWeight: "700",
    letterSpacing: 0.5,
  },
  liveBarValue: {
    fontSize: 15,
    color: C.navy,
    fontWeight: "800",
    marginTop: -1,
  },

  // ── Typographic Hero Layout ─────────────────────────────────
  heroSection: {
    paddingHorizontal: 24,
    marginTop: 28,
    marginBottom: 16,
  },
  heroLine1: {
    fontSize: 38,
    color: C.navy,
    fontWeight: "300",
    lineHeight: 44,
    letterSpacing: -0.5,
  },
  heroHighlight: {
    color: C.teal,
    fontWeight: "800",
  },
  heroSub: {
    fontSize: 15,
    color: C.textMuted,
    lineHeight: 22,
    marginTop: 12,
    fontWeight: "400",
  },

  // ── Premium Scan Core Card ──────────────────────────────────
  scanSection: {
    paddingHorizontal: 24,
    marginVertical: 12,
  },
  scanCard: {
    backgroundColor: C.navy,
    borderRadius: 32,
    paddingVertical: 36,
    paddingHorizontal: 24,
    alignItems: "center",
    shadowColor: C.navy,
    shadowOffset: { width: 0, height: 20 },
    shadowOpacity: 0.18,
    shadowRadius: 24,
    elevation: 10,
  },
  queueChip: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: C.navyLight,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 99,
    marginBottom: 28,
    gap: 8,
  },
  pulseInnerDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: C.teal,
  },
  queueChipText: {
    fontSize: 13,
    color: C.white,
    fontWeight: "600",
    letterSpacing: 0.2,
  },
  qrGraphic: {
    width: 110,
    height: 110,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 32,
  },
  qrIcon: {
    opacity: 0.95,
  },
  corner: {
    position: "absolute",
    width: 22,
    height: 22,
    borderColor: C.teal,
  },
  tl: { top: 0, left: 0, borderTopWidth: 3.5, borderLeftWidth: 3.5, borderTopLeftRadius: 10 },
  tr: { top: 0, right: 0, borderTopWidth: 3.5, borderRightWidth: 3.5, borderTopRightRadius: 10 },
  bl: { bottom: 0, left: 0, borderBottomWidth: 3.5, borderLeftWidth: 3.5, borderBottomLeftRadius: 10 },
  br: { bottom: 0, right: 0, borderBottomWidth: 3.5, borderRightWidth: 3.5, borderBottomRightRadius: 10 },
  scanCta: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: C.navyLight,
    paddingLeft: 20,
    paddingRight: 6,
    paddingVertical: 6,
    borderRadius: 99,
    gap: 12,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.05)",
  },
  scanCtaText: {
    fontSize: 16,
    color: C.white,
    fontWeight: "700",
    letterSpacing: 0.1,
  },
  scanCtaIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: C.teal,
    justifyContent: "center",
    alignItems: "center",
  },

  // ── Bottom Trust Signals ────────────────────────────────────
  infoRow: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 16,
    gap: 10,
  },
  infoItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  infoText: {
    fontSize: 12,
    color: C.textSecondary,
    fontWeight: "600",
  },
  infoDot: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
    backgroundColor: C.border,
  },

  // ── Branding Footer ─────────────────────────────────────────
  footer: {
    marginTop: 'auto',
    alignItems: "center",
  },
  meuBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: C.offWhite,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: C.border,
  },
  meuDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: C.red,
  },
  meuText: {
    fontSize: 11,
    color: C.textSecondary,
    fontWeight: "700",
    letterSpacing: 0.6,
    textTransform: "uppercase",
  },
});