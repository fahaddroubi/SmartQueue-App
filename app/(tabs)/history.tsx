import React, { useEffect, useState } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  FlatList, 
  ActivityIndicator, 
  Image, 
  StatusBar,
  Platform,
  TouchableOpacity
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

// Firebase Imports
import { db, auth } from "../../firebaseConfig";
import { collection, query, where, getDocs, orderBy } from "firebase/firestore";

interface HistoryItem {
  id: string;
  date: string;
  time: string;
  counter: string;
  service: string;
  ticket: string;
  duration: string;
}

// ── Premium Colour Tokens ──────────
const C = {
  teal: "#1DA1B2",
  tealLight: "#F0FDFD",
  tealDark: "#0B7A87",     
  navy: "#0A1D37",
  navyLight: "#122847",
  white: "#FFFFFF",
  slate: "#F8FAFC",
  border: "#E2E8F0",
  textMain: "#0A1D37",
  textMuted: "#94A3B8",
  textSecondary: "#475569",
};

export default function HistoryScreen() {
  const [historyData, setHistoryData] = useState<HistoryItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchHistory = async () => {
      const user = auth.currentUser;
      if (!user) {
        setLoading(false);
        return;
      }

      try {
        const historyRef = collection(db, "history");
        const q = query(
          historyRef, 
          where("studentId", "==", user.uid),
          orderBy("completedAt", "desc")
        );

        const querySnapshot = await getDocs(q);
        const fetchedHistory = querySnapshot.docs.map(doc => {
          const data = doc.data();
          const dateObj = data.completedAt?.toDate ? data.completedAt.toDate() : null;
          
          return {
            id: doc.id,
            date: dateObj ? dateObj.toLocaleDateString('en-GB') : "--/--/--",
            time: dateObj ? dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : "--:--",
            counter: data.counter || "-",
            service: data.serviceName || "General Service",
            ticket: data.ticketNumber || "T-000",
            duration: data.duration || "0:00"
          };
        });

        setHistoryData(fetchedHistory);
      } catch (error) {
        console.error("Error fetching history:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchHistory();
  }, []);

  const renderHistoryItem = ({ item }: { item: HistoryItem }) => (
    <View style={styles.historyCard}>
      {/* Structural left status bar for visual alignment */}
      <View style={styles.cardStatusIndicator} />
      
      <View style={styles.cardMainContent}>
        <View style={styles.cardHeader}>
          <View style={styles.serviceInfo}>
            <View style={styles.iconBackground}>
              <Ionicons name="checkmark-circle" size={22} color={C.teal} />
            </View>
            <View style={styles.textContainer}>
              <Text style={styles.serviceName} numberOfLines={1}>{item.service}</Text>
              <Text style={styles.dateTimeText}>{item.date}  •  {item.time}</Text>
            </View>
          </View>
          
          <View style={styles.ticketBadge}>
            <Text style={styles.ticketText}>{item.ticket}</Text>
          </View>
        </View>

        <View style={styles.cardDivider} />

        <View style={styles.cardFooter}>
          <View style={styles.footerDetail}>
            <View style={[styles.miniIconBox, { backgroundColor: C.slate }]}>
              <Ionicons name="business" size={14} color={C.textSecondary} />
            </View>
            <Text style={styles.footerLabel}>Counter {item.counter}</Text>
          </View>
          
          <View style={styles.footerDetail}>
            <View style={[styles.miniIconBox, { backgroundColor: C.slate }]}>
              <Ionicons name="time" size={14} color={C.textSecondary} />
            </View>
            <Text style={styles.footerLabel}>Served in {item.duration}</Text>
          </View>
        </View>
      </View>
    </View>
  );

  return (
    <View style={styles.mainContainer}>
      <StatusBar translucent backgroundColor="transparent" barStyle="light-content" />
      
      {/* ── Brand Gradient Header Block ── */}
      <LinearGradient colors={[C.navy, C.navyLight]} style={styles.headerGradient}>
        <SafeAreaView edges={['top']} style={styles.safeAreaHeader}>
          <Image 
            source={require('../../assets/images/logo.png')} 
            style={styles.logoImage}
            resizeMode="contain"
          />
          <Text style={styles.screenTitle}>Visit History</Text>
        </SafeAreaView>
      </LinearGradient>

      {/* ── Main Log/List Layer ── */}
      {loading ? (
        <View style={styles.centerLoader}>
          <ActivityIndicator size="large" color={C.teal} />
          <Text style={styles.loaderText}>Retrieving logged sessions...</Text>
        </View>
      ) : (
        <FlatList
          data={historyData}
          renderItem={renderHistoryItem}
          keyExtractor={item => item.id}
          contentContainerStyle={styles.listPadding}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <View style={styles.emptyIconCircle}>
                <Ionicons name="receipt-outline" size={48} color={C.textMuted} />
              </View>
              <Text style={styles.emptyTitle}>Logbook Empty</Text>
              <Text style={styles.emptySubtitle}>Your securely completed queuing sessions will be archived here.</Text>
            </View>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  mainContainer: { 
    flex: 1, 
    backgroundColor: C.slate 
  },
  
  // ── Header Layout ──
  headerGradient: {
    paddingBottom: 24,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    elevation: 8,
    shadowColor: C.navy,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
  },
  safeAreaHeader: {
    alignItems: 'center',
    paddingTop: Platform.OS === 'android' ? 40 : 10,
  },
  logoImage: {
    width: 250,
    height: 110,
    marginBottom: 4,
    tintColor: C.white, // Standard premium white execution for logos over dark backgrounds
  },
  screenTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: C.white,
    letterSpacing: 2,
    textTransform: 'uppercase',
    opacity: 0.8,
    marginTop: 4,
  },

  // ── List Layout ──
  listPadding: {
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 40,
  },

  // ── Premium Ticket Slip Cards ──
  historyCard: {
    backgroundColor: C.white,
    borderRadius: 20,
    marginBottom: 16,
    flexDirection: 'row',
    overflow: 'hidden',
    elevation: 4,
    shadowColor: C.navy,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.04,
    shadowRadius: 12,
  },
  cardStatusIndicator: {
    width: 6,
    backgroundColor: C.teal,
  },
  cardMainContent: {
    flex: 1,
    padding: 18,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  serviceInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    paddingRight: 8,
  },
  iconBackground: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: C.tealLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  textContainer: {
    flex: 1,
  },
  serviceName: {
    fontSize: 16,
    fontWeight: '700',
    color: C.navy,
    marginBottom: 3,
  },
  dateTimeText: {
    fontSize: 12,
    color: C.textMuted,
    fontWeight: '600',
  },
  ticketBadge: {
    backgroundColor: C.slate,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
  },
  ticketText: {
    fontSize: 14,
    fontWeight: '800',
    color: C.navy,
    letterSpacing: 0.5,
  },
  cardDivider: {
    height: 1,
    backgroundColor: C.slate,
    marginVertical: 16,
    borderStyle: 'dashed', // Mimics an official cut-off receipt line
    borderRadius: 1,
    borderWidth: 1,
    borderColor: C.border,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 24,
  },
  footerDetail: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  miniIconBox: {
    width: 24,
    height: 24,
    borderRadius: 6,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
  },
  footerLabel: {
    fontSize: 13,
    color: C.textSecondary,
    fontWeight: '600',
  },

  // ── States Layout ──
  centerLoader: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingBottom: 60,
  },
  loaderText: {
    marginTop: 12,
    color: C.textSecondary,
    fontSize: 14,
    fontWeight: '500',
  },
  emptyContainer: {
    alignItems: 'center',
    marginTop: 60,
    paddingHorizontal: 32,
  },
  emptyIconCircle: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: C.white,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.02,
    shadowRadius: 8,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: C.navy,
  },
  emptySubtitle: {
    fontSize: 14,
    color: C.textMuted,
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 22,
    fontWeight: '500',
  },
});