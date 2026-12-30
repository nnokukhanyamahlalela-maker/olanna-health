import React, { useState, useCallback } from "react";
import {
  View,
  ScrollView,
  StyleSheet,
  Pressable,
  TextInput,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useHeaderHeight } from "@react-navigation/elements";
import { useNavigation, useFocusEffect } from "@react-navigation/native";
import { Feather } from "@expo/vector-icons";
import DateTimePicker from "@react-native-community/datetimepicker";

import { ThemedText } from "@/components/ThemedText";
import { ThemedView } from "@/components/ThemedView";
import { Button } from "@/components/Button";
import { Lotus } from "@/components/Lotus";
import { AppGradient } from "@/components/AppGradient";
import { GlassSurface } from "@/components/GlassSurface";
import { useTheme } from "@/hooks/useTheme";
import { Spacing, BorderRadius, Fonts } from "@/constants/theme";
import { storage } from "@/lib/storage";
import { parseDateString } from "@/utils/dateUtils";
import { PredictionInfo } from "@/components/PredictionInfo";
import { estimatedCountdown, formatPredictionRange, PREDICTION_NOTE } from "@/utils/predictionCopy";

const BRAND_PINK = "#F6A9D2";

interface CalculationResult {
  nextPeriod: Date;
  nextPeriodEnd: Date;
  ovulationDate: Date;
  fertileWindowStart: Date;
  fertileWindowEnd: Date;
  daysUntilPeriod: number;
  daysUntilOvulation: number;
}

function addDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

function formatDate(date: Date): string {
  return date.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

function dateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function getDaysUntil(date: Date): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(date);
  target.setHours(0, 0, 0, 0);
  return Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export default function CycleCalculatorScreen() {
  const { theme, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();
  const navigation = useNavigation();

  const [lastPeriodDate, setLastPeriodDate] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [cycleLength, setCycleLength] = useState("28");
  const [periodLength, setPeriodLength] = useState("5");
  const [result, setResult] = useState<CalculationResult | null>(null);

  useFocusEffect(
    useCallback(() => {
      const loadProfile = async () => {
        const profile = await storage.getUserProfile();
        if (profile) {
          setLastPeriodDate(parseDateString(profile.lastPeriodStart));
          setCycleLength(String(profile.cycleLength));
          setPeriodLength(String(profile.periodLength));
        }
      };
      loadProfile();
    }, [])
  );

  const calculate = () => {
    const cycleDays = parseInt(cycleLength) || 28;
    const ovulationDay = cycleDays - 14;
    
    const nextPeriod = addDays(lastPeriodDate, cycleDays);
    const ovulationDate = addDays(lastPeriodDate, ovulationDay);
    const fertileWindowStart = addDays(ovulationDate, -5);
    const fertileWindowEnd = addDays(ovulationDate, 1);

    setResult({
      nextPeriod,
      nextPeriodEnd: addDays(nextPeriod, Math.max(1, parseInt(periodLength) || 5) - 1),
      ovulationDate,
      fertileWindowStart,
      fertileWindowEnd,
      daysUntilPeriod: getDaysUntil(nextPeriod),
      daysUntilOvulation: getDaysUntil(ovulationDate),
    });
  };

  const handleDateChange = (event: any, selectedDate?: Date) => {
    setShowDatePicker(false);
    if (selectedDate) {
      setLastPeriodDate(selectedDate);
    }
  };

  return (
    <AppGradient style={styles.container}>
      <ScrollView
        contentContainerStyle={{
          paddingTop: headerHeight + Spacing.lg,
          paddingBottom: insets.bottom + Spacing.xl,
          paddingHorizontal: Spacing.lg,
        }}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.intro}>
          <View style={styles.lotusHeader}>
            <Lotus phase="ovulation" size={60} color={BRAND_PINK} />
          </View>
          <ThemedText type="h2" style={styles.title}>
            Cycle Calculator
          </ThemedText>
          <ThemedText type="body" style={[styles.subtitle, { color: theme.textSecondary }]}>
            Estimate your next period and fertile window based on your cycle
          </ThemedText>
        </View>

        <GlassSurface style={styles.inputCard}>
          <View style={styles.inputRow}>
            <ThemedText type="body" style={styles.inputLabel}>Last Period Start</ThemedText>
            <Pressable
              onPress={() => setShowDatePicker(true)}
              style={[styles.dateButton, { backgroundColor: isDark ? "rgba(42,23,48,0.35)" : "rgba(255,255,255,0.25)", borderWidth: StyleSheet.hairlineWidth, borderColor: isDark ? "rgba(255,255,255,0.10)" : "rgba(255,255,255,0.40)" }]}
            >
              <Feather name="calendar" size={18} color={theme.text} />
              <ThemedText type="body">
                {lastPeriodDate.toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })}
              </ThemedText>
            </Pressable>
          </View>

          {showDatePicker ? (
            <DateTimePicker
              value={lastPeriodDate}
              mode="date"
              display="spinner"
              onChange={handleDateChange}
              maximumDate={new Date()}
            />
          ) : null}

          <View style={styles.inputRow}>
            <ThemedText type="body" style={styles.inputLabel}>Average Cycle Length</ThemedText>
            <View style={styles.numberInputRow}>
              <TextInput
                value={cycleLength}
                onChangeText={setCycleLength}
                keyboardType="number-pad"
                style={[
                  styles.numberInput,
                  {
                    backgroundColor: isDark ? "rgba(42,23,48,0.35)" : "rgba(255,255,255,0.25)",
                    color: theme.text,
                    borderWidth: StyleSheet.hairlineWidth,
                    borderColor: isDark ? "rgba(255,255,255,0.10)" : "rgba(255,255,255,0.40)",
                  },
                ]}
                maxLength={2}
              />
              <ThemedText type="caption" style={{ color: theme.textSecondary }}>days</ThemedText>
            </View>
          </View>

          <View style={styles.inputRow}>
            <ThemedText type="body" style={styles.inputLabel}>Period Length</ThemedText>
            <View style={styles.numberInputRow}>
              <TextInput
                value={periodLength}
                onChangeText={setPeriodLength}
                keyboardType="number-pad"
                style={[
                  styles.numberInput,
                  {
                    backgroundColor: isDark ? "rgba(42,23,48,0.35)" : "rgba(255,255,255,0.25)",
                    color: theme.text,
                    borderWidth: StyleSheet.hairlineWidth,
                    borderColor: isDark ? "rgba(255,255,255,0.10)" : "rgba(255,255,255,0.40)",
                  },
                ]}
                maxLength={2}
              />
              <ThemedText type="caption" style={{ color: theme.textSecondary }}>days</ThemedText>
            </View>
          </View>

          <Button onPress={calculate} style={styles.calculateButton}>
            Calculate
          </Button>
        </GlassSurface>

        {result ? (
          <View style={styles.resultsSection}>
            <View style={{ flexDirection: "row", alignItems: "center" }}>
              <ThemedText type="h3" style={styles.resultsTitle}>Your Estimates</ThemedText>
              <PredictionInfo />
            </View>
            
            <GlassSurface style={styles.resultCard}>
              <View style={styles.resultIcon}>
                <Lotus phase="menstrual" size={36} color={BRAND_PINK} />
              </View>
              <View style={styles.resultContent}>
                <View style={{ flexDirection: "row", alignItems: "center" }}>
                  <ThemedText type="caption" style={{ color: theme.textSecondary, flexShrink: 1 }}>
                    Estimated next period
                  </ThemedText>
                  <PredictionInfo />
                </View>
                <ThemedText type="h3">{formatPredictionRange(dateKey(result.nextPeriod), dateKey(result.nextPeriodEnd))}</ThemedText>
                <ThemedText type="small" style={{ color: theme.textSecondary }}>
                  {estimatedCountdown(result.daysUntilPeriod)}
                </ThemedText>
              </View>
            </GlassSurface>

            <GlassSurface style={styles.resultCard}>
              <View style={styles.resultIcon}>
                <Lotus phase="ovulation" size={36} color="#C9A24D" />
              </View>
              <View style={styles.resultContent}>
                <View style={{ flexDirection: "row", alignItems: "center" }}>
                  <ThemedText type="caption" style={{ color: theme.textSecondary, flexShrink: 1 }}>
                    Estimated ovulation
                  </ThemedText>
                  <PredictionInfo />
                </View>
                <ThemedText type="h3">{formatPredictionRange(dateKey(result.ovulationDate))}</ThemedText>
                <ThemedText type="small" style={{ color: theme.textSecondary }}>
                  {result.daysUntilOvulation < 0
                    ? "The estimated date has passed"
                    : result.daysUntilOvulation === 0
                    ? "May occur around today"
                    : `May occur in about ${result.daysUntilOvulation} days`}
                </ThemedText>
              </View>
            </GlassSurface>

            <GlassSurface style={styles.resultCard}>
              <View style={styles.resultIcon}>
                <Lotus phase="follicular" size={36} color="#A8BFA5" />
              </View>
              <View style={styles.resultContent}>
                <View style={{ flexDirection: "row", alignItems: "center" }}>
                  <ThemedText type="caption" style={{ color: theme.textSecondary, flexShrink: 1 }}>
                    Estimated fertile window
                  </ThemedText>
                  <PredictionInfo />
                </View>
                <ThemedText type="h3">
                  {formatPredictionRange(dateKey(result.fertileWindowStart), dateKey(result.fertileWindowEnd))}
                </ThemedText>
                <ThemedText type="small" style={{ color: theme.textSecondary }}>
                  Timing may vary from cycle to cycle
                </ThemedText>
              </View>
            </GlassSurface>

            <GlassSurface style={styles.infoBox}>
              <Feather name="info" size={18} color={theme.textSecondary} />
              <ThemedText type="small" style={{ color: theme.textSecondary, flex: 1 }}>
                {PREDICTION_NOTE}
              </ThemedText>
            </GlassSurface>
          </View>
        ) : null}
      </ScrollView>
    </AppGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  intro: {
    alignItems: "center",
    marginBottom: Spacing.xl,
  },
  lotusHeader: {
    marginBottom: Spacing.md,
  },
  title: {
    textAlign: "center",
    marginBottom: Spacing.xs,
  },
  subtitle: {
    textAlign: "center",
    maxWidth: 280,
  },
  inputCard: {
    borderRadius: BorderRadius.xl,
    padding: Spacing.lg,
    marginBottom: Spacing.xl,
  },
  inputRow: {
    marginBottom: Spacing.lg,
  },
  inputLabel: {
    marginBottom: Spacing.sm,
    fontWeight: "500",
  },
  dateButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
    borderRadius: BorderRadius.lg,
  },
  numberInputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
  },
  numberInput: {
    width: 60,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.md,
    fontSize: 16,
    fontFamily: Fonts.body,
    textAlign: "center",
  },
  calculateButton: {
    marginTop: Spacing.md,
  },
  resultsSection: {
    gap: Spacing.md,
  },
  resultsTitle: {
    marginBottom: Spacing.sm,
  },
  resultCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: Spacing.lg,
    borderRadius: BorderRadius.xl,
    gap: Spacing.md,
  },
  resultIcon: {
    width: 50,
    alignItems: "center",
  },
  resultContent: {
    flex: 1,
    gap: 2,
  },
  infoBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: Spacing.sm,
    padding: Spacing.md,
    borderRadius: BorderRadius.lg,
    marginTop: Spacing.md,
  },
});
