import React, { useCallback, useMemo, useRef, useState } from "react";
import {
  BackHandler,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { LannaMascot } from "@/components/LannaMascot";
import { storage, type DailyLog, type UserProfile } from "@/lib/storage";
import { getDailyCheckIns, getSymptomLogs } from "@/lib/symptomStorage";
import {
  appendHealthNote,
  buildHealthEraData,
  healthDateKey,
  type HealthEraData,
} from "@/lib/healthEra";
import { getPhaseForDay, type Phase } from "@/constants/phaseConfig";
import { phase as phaseTokens } from "@/constants/colors";
import { Fonts } from "@/constants/theme";
import { RootStackParamList } from "@/navigation/RootStackNavigator";
import { useLotusCycle } from "@/hooks/useLotusCycle";
import {
  HealthSkeleton,
  InsightHeroCard,
  PhaseCoverCard,
  PhaseDetailModal,
  SleepCard,
  SpringPressable,
  StoryCircle,
  StoryViewer,
  TrackerRow,
  useHealthTheme,
} from "@/components/health-era";

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;
type Section = "All" | "Sleep" | "Mood" | "Patterns" | "Trackers";

const initialData: HealthEraData = {
  sleep: { days: [], average: null, goal: 7.5, loggedNights: 0 },
  pattern: {
    count: 0,
    title: "Your patterns are taking shape",
    note: "",
    monthLabel: "",
    noteSaved: false,
  },
  mood: { value: null, detail: "Your next check-in starts the story." },
};

const phaseCards = [
  {
    key: "menstrual",
    title: "Menstrual Moon",
    subtitle: "Rest and release",
    background: phaseTokens.menstrual.bg,
    color: phaseTokens.menstrual.back,
    phase: "menstrual" as Phase,
  },
  {
    key: "follicular",
    title: "Follicular Glow-up",
    subtitle: "Growth and renewal",
    background: phaseTokens.follicular.bg,
    color: phaseTokens.follicular.back,
    phase: "follicular" as Phase,
  },
  {
    key: "ovulatory",
    title: "Ovulatory Main Character",
    subtitle: "Radiance and expression",
    background: phaseTokens.ovulatory.bg,
    color: phaseTokens.ovulatory.back,
    phase: "ovulation" as Phase,
  },
  {
    key: "luteal",
    title: "Luteal Cozy Mode",
    subtitle: "Boundaries and reflection",
    background: phaseTokens.luteal.bg,
    color: phaseTokens.luteal.back,
    phase: "luteal" as Phase,
  },
];
const sections: Section[] = ["All", "Sleep", "Mood", "Patterns", "Trackers"];

function validDate(value?: string) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const parsed = new Date(year, month - 1, day, 12);
  return (
    parsed.getFullYear() === year &&
    parsed.getMonth() === month - 1 &&
    parsed.getDate() === day
  );
}

export default function HealthScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<NavigationProp>();
  const theme = useHealthTheme();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [viewData, setViewData] = useState<HealthEraData>(initialData);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [saveState, setSaveState] = useState<
    "idle" | "saving" | "saved" | "error"
  >("idle");
  const [storyIndex, setStoryIndex] = useState<number | null>(null);
  const [selectedPhase, setSelectedPhase] = useState<Phase | null>(null);
  const [activeSection, setActiveSection] = useState<Section>("All");
  const scroll = useRef<ScrollView>(null);
  const positions = useRef<Record<string, number>>({});
  const chipHeight = useRef(0);
  const focused = useRef(false);
  const requestVersion = useRef(0);
  const { data: cycleData } = useLotusCycle(profile?.id ?? "");

  const loadData = useCallback(async (refresh = false) => {
    const request = ++requestVersion.current;
    if (refresh) setRefreshing(true);
    setLoadError("");
    try {
      const [nextProfile, dailyLogs, symptomLogs, checkIns] = await Promise.all(
        [
          storage.getUserProfile(),
          storage.getDailyLogs(),
          getSymptomLogs(),
          getDailyCheckIns(),
        ],
      );
      if (!focused.current || request !== requestVersion.current) return;
      setProfile(nextProfile);
      setViewData(buildHealthEraData({ dailyLogs, symptomLogs, checkIns }));
      setSaveState("idle");
      setLoading(false);
    } catch {
      if (!focused.current || request !== requestVersion.current) return;
      setLoadError(
        "Couldn’t read your saved health data. Please try again.",
      );
      setLoading(false);
    } finally {
      if (focused.current && request === requestVersion.current)
        setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      focused.current = true;
      setLoading(true);
      void loadData();
      return () => {
        focused.current = false;
        requestVersion.current += 1;
      };
    }, [loadData]),
  );

  useFocusEffect(
    useCallback(() => {
      if (storyIndex === null) return undefined;
      const subscription = BackHandler.addEventListener(
        "hardwareBackPress",
        () => {
          setStoryIndex(null);
          return true;
        },
      );
      return () => subscription.remove();
    }, [storyIndex]),
  );

  const currentPhase = useMemo<Phase | null>(() => {
    const actual = cycleData as
      | (typeof cycleData & { currentCycleDay?: number })
      | null;
    if (
      !validDate(profile?.lastPeriodStart) ||
      !actual ||
      typeof actual.currentCycleDay !== "number" ||
      !Number.isFinite(actual.currentCycleDay) ||
      actual.currentCycleDay < 1
    )
      return null;
    if (!profile?.cycleLength || !profile.periodLength) return null;
    return getPhaseForDay(
      actual.currentCycleDay,
      profile.cycleLength,
      profile.periodLength,
    );
  }, [cycleData, profile]);

  const navigate = (route: "Supplements" | "Medications" | "GutHealth") => {
    navigation.navigate(route);
  };
  const openCheckIn = () =>
    navigation.navigate("Main", { screen: "CheckInTab", params: { screen: "CheckIn" } });

  const saveDoctorNote = async () => {
    if (
      viewData.pattern.count <= 0 ||
      saveState === "saving" ||
      saveState === "saved"
    )
      return;
    setSaveState("saving");
    try {
      const logs = await storage.getDailyLogs();
      const today = healthDateKey(new Date());
      const existing = logs.find((log: DailyLog) => log.date === today);
      await storage.addDailyLog(
        appendHealthNote(existing, viewData.pattern.note),
      );
      if (focused.current) setSaveState("saved");
    } catch {
      if (focused.current) setSaveState("error");
    }
  };

  const jumpTo = (section: Section) => {
    setActiveSection(section);
    if (section === "All") {
      scroll.current?.scrollTo({ y: 0, animated: true });
      return;
    }
    const measuredY = positions.current[section] ?? 0;
    scroll.current?.scrollTo({
      y: Math.max(0, measuredY - chipHeight.current),
      animated: true,
    });
  };

  const openPhaseDetails = (phase: Phase) => setSelectedPhase(phase);
  const mascotPhase = currentPhase ?? "follicular";

  return (
    <View style={[styles.root, { backgroundColor: theme.backgroundDefault }]}>
      <ScrollView
        ref={scroll}
        stickyHeaderIndices={[1]}
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 30 },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadData(true)}
            tintColor={theme.primary}
          />
        }
      >
        <View style={styles.header}>
          <LannaMascot phase={mascotPhase} size={54} />
          <View style={styles.headerCopy}>
            <Text style={[styles.title, { color: theme.text }]}>
              Your Health Era
            </Text>
            <Text
              style={[styles.headerCaption, { color: theme.textSecondary }]}
            >
              A little space for your own story.
            </Text>
          </View>
          <Feather name="star" size={19} color={theme.primary} />
        </View>

        <View
          onLayout={(event) => {
            chipHeight.current = event.nativeEvent.layout.height;
          }}
          style={[
            styles.stickyPills,
            {
              backgroundColor: theme.backgroundDefault,
              borderBottomColor: theme.border,
            },
          ]}
        >
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.pillRow}
          >
            {sections.map((section) => (
              <SpringPressable
                key={section}
                onPress={() => jumpTo(section)}
                accessibilityRole="button"
                accessibilityState={{ selected: activeSection === section }}
                style={[
                  styles.pill,
                  {
                    backgroundColor:
                      activeSection === section
                        ? theme.primary
                        : theme.cardBackground,
                    borderColor:
                      activeSection === section ? theme.primary : theme.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.pillText,
                    {
                      color:
                        activeSection === section
                          ? theme.buttonText
                          : theme.text,
                    },
                  ]}
                >
                  {section}
                </Text>
              </SpringPressable>
            ))}
          </ScrollView>
        </View>

        {loading ? (
          <HealthSkeleton />
        ) : loadError ? (
          <View style={styles.errorBox}>
            <Text
              accessibilityRole="alert"
              style={[styles.sectionTitle, { color: theme.text }]}
            >
              {loadError}
            </Text>
            <SpringPressable
              onPress={() => loadData()}
              accessibilityRole="button"
              style={[styles.retry, { backgroundColor: theme.primary }]}
            >
              <Text
                style={{
                  color: theme.buttonText,
                  fontFamily: Fonts.bodySemibold,
                }}
              >
                Try again
              </Text>
            </SpringPressable>
          </View>
        ) : (
          <>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.stories}
            >
              {["Sleep", "Mood", "Patterns", "Check-up"].map((name, index) => (
                <StoryCircle
                  key={name}
                  label={name}
                  onPress={() => setStoryIndex(index)}
                />
              ))}
            </ScrollView>

            <View
              onLayout={(event) => {
                positions.current.Patterns = event.nativeEvent.layout.y;
              }}
              style={styles.section}
            >
              <Text style={[styles.sectionTitle, { color: theme.text }]}>
                One thing worth keeping
              </Text>
              <InsightHeroCard
                data={viewData}
                onSave={saveDoctorNote}
                saving={saveState === "saving"}
                saved={saveState === "saved" || viewData.pattern.noteSaved}
                saveError={saveState === "error"}
                onExplore={openCheckIn}
              />
            </View>

            <View
              style={[
                styles.sampleCard,
                {
                  backgroundColor: theme.cardBackground,
                  borderColor: theme.border,
                },
              ]}
            >
              <View style={styles.sampleHeader}>
                <View
                  style={[
                    styles.sampleIcon,
                    { backgroundColor: theme.backgroundSecondary },
                  ]}
                >
                  <Feather name="clipboard" size={19} color={theme.primary} />
                </View>
                <Text style={[styles.sampleTag, { color: theme.text }]}>
                  SAMPLE · NOT SAVED READINGS
                </Text>
              </View>
              <Text style={[styles.sampleTitle, { color: theme.text }]}>
                Quarterly health check
              </Text>
              <Text style={[styles.body, { color: theme.textSecondary }]}>
                Blood pressure and waist circumference.
              </Text>
              <Text style={[styles.body, { color: theme.textSecondary }]}>
                Example: last logged 4 months ago.
              </Text>
              <Text style={[styles.body, { color: theme.textSecondary }]}>
                Continue to your daily Check-in.
              </Text>
              <SpringPressable
                onPress={openCheckIn}
                accessibilityRole="button"
                accessibilityLabel="Open existing daily Check-in"
                style={[styles.secondaryAction, { borderColor: theme.primary }]}
              >
                <Text style={[styles.actionText, { color: theme.primary }]}>
                  Log it
                </Text>
                <Feather name="arrow-right" size={16} color={theme.primary} />
              </SpringPressable>
            </View>

            <View
              onLayout={(event) => {
                positions.current.Sleep = event.nativeEvent.layout.y;
              }}
              style={styles.section}
            >
              <Text style={[styles.sectionTitle, { color: theme.text }]}>
                Sleep this week
              </Text>
              <SleepCard data={viewData.sleep} />
            </View>

            <View
              onLayout={(event) => {
                positions.current.Mood = event.nativeEvent.layout.y;
              }}
              style={styles.section}
            >
              <View style={styles.sectionHeading}>
                <View style={styles.headingCopy}>
                  <Text style={[styles.sectionTitle, { color: theme.text }]}>
                    Mood across your cycle
                  </Text>
                  <Text style={[styles.body, { color: theme.textSecondary }]}>
                    Four phase chapters, not predictions.
                  </Text>
                </View>
                <LannaMascot phase={currentPhase ?? "luteal"} size={42} />
              </View>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.phaseList}
              >
                {phaseCards.map((item) => (
                  <PhaseCoverCard
                    key={item.key}
                    name={item.title}
                    subtitle={item.subtitle}
                    color={item.color}
                    background={item.background}
                    current={currentPhase === item.phase || (currentPhase === "late" && item.phase === "luteal")}
                    onPress={() => openPhaseDetails(item.phase)}
                  />
                ))}
              </ScrollView>
              {!currentPhase ? (
                <Text style={[styles.caption, { color: theme.textSecondary }]}>
                  Current phase is unknown until saved cycle dates and cycle
                  data are available.
                </Text>
              ) : null}
              <Text style={[styles.caption, { color: theme.textSecondary }]}>
                Phase estimates are not contraception.
              </Text>
            </View>

            <View
              onLayout={(event) => {
                positions.current.Trackers = event.nativeEvent.layout.y;
              }}
              style={styles.section}
            >
              <Text style={[styles.sectionTitle, { color: theme.text }]}>
                More trackers
              </Text>
              <TrackerRow
                label="Supplements"
                icon="plus-circle"
                onPress={() => navigate("Supplements")}
              />
              <TrackerRow
                label="Medications"
                icon="edit-3"
                onPress={() => navigate("Medications")}
              />
              <TrackerRow
                label="Gut Health"
                icon="wind"
                onPress={() => navigate("GutHealth")}
              />
            </View>
            <Text style={[styles.footer, { color: theme.textSecondary }]}>
              Your logs are yours. Add only what feels useful.
            </Text>
          </>
        )}
      </ScrollView>

      <StoryViewer
        visible={storyIndex !== null}
        initialIndex={storyIndex ?? 0}
        data={viewData}
        onClose={() => setStoryIndex(null)}
      />
      <PhaseDetailModal
        phase={selectedPhase}
        onClose={() => setSelectedPhase(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingHorizontal: 20, gap: 20 },
  header: {
    minHeight: 64,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  headerCopy: { flex: 1 },
  title: { fontFamily: Fonts.heading, fontSize: 23, lineHeight: 29 },
  headerCaption: { fontFamily: Fonts.body, fontSize: 12, marginTop: 2 },
  stickyPills: {
    marginHorizontal: -20,
    borderBottomWidth: 1,
    paddingVertical: 7,
    zIndex: 2,
  },
  pillRow: { paddingHorizontal: 20, gap: 8 },
  pill: {
    minHeight: 44,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderRadius: 22,
    justifyContent: "center",
  },
  pillText: { fontFamily: Fonts.bodySemibold, fontSize: 12 },
  stories: { paddingHorizontal: 4, paddingTop: 2, gap: 12 },
  section: { gap: 12 },
  sectionTitle: { fontFamily: Fonts.heading, fontSize: 18, lineHeight: 25 },
  sectionHeading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  headingCopy: { flex: 1 },
  body: { fontFamily: Fonts.body, fontSize: 13, lineHeight: 20 },
  sampleCard: { borderRadius: 27, borderWidth: 1, padding: 19, gap: 8 },
  sampleHeader: { flexDirection: "row", alignItems: "center", gap: 10 },
  sampleIcon: {
    width: 40,
    height: 40,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
  },
  sampleTag: {
    fontFamily: Fonts.bodySemibold,
    fontSize: 11,
    letterSpacing: 0.7,
  },
  sampleTitle: { fontFamily: Fonts.heading, fontSize: 19 },
  secondaryAction: {
    minHeight: 46,
    borderRadius: 23,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 16,
    alignSelf: "flex-start",
    marginTop: 3,
  },
  actionText: { fontFamily: Fonts.bodySemibold, fontSize: 13 },
  phaseList: { paddingRight: 20, paddingVertical: 8 },
  caption: { fontFamily: Fonts.body, fontSize: 12, lineHeight: 18 },
  footer: {
    textAlign: "center",
    fontFamily: Fonts.body,
    fontSize: 12,
    marginTop: 4,
  },
  errorBox: {
    minHeight: 180,
    justifyContent: "center",
    alignItems: "flex-start",
    gap: 14,
    paddingHorizontal: 6,
  },
  retry: {
    minHeight: 46,
    paddingHorizontal: 20,
    borderRadius: 23,
    justifyContent: "center",
  },
});
