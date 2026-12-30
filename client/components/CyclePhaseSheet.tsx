import React from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LannaMascot } from "@/components/LannaMascot";
import { PredictionInfo } from "@/components/PredictionInfo";
import { getCyclePhaseDetails } from "@/utils/cyclePhaseDetails";
import type { CyclePrediction } from "@/types/cycle";

interface CyclePhaseSheetProps {
  visible: boolean;
  onDismiss: () => void;
  prediction: CyclePrediction | null;
}

export function CyclePhaseSheet({
  visible,
  onDismiss,
  prediction,
}: CyclePhaseSheetProps) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const details = getCyclePhaseDetails(prediction);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onDismiss}
      statusBarTranslucent
    >
      <View style={styles.overlay}>
        <Pressable
          style={styles.scrim}
          onPress={onDismiss}
          accessibilityLabel="Dismiss cycle phase details"
          accessibilityRole="button"
        />
        <View
          accessibilityViewIsModal
          testID="cycle-phase-sheet"
          style={[
            styles.sheet,
            {
              maxHeight: Math.max(260, height - insets.top - 8),
              paddingBottom: Math.max(insets.bottom, 12) + 16,
            },
          ]}
        >
          <View style={styles.handle} />
          <View style={styles.header}>
            <View style={styles.headerCopy}>
              <Text style={styles.eyebrow}>YOUR CYCLE, TODAY</Text>
              <Text style={styles.title}>A little more about your cycle</Text>
            </View>
            <Pressable
              onPress={onDismiss}
              style={styles.closeButton}
              accessibilityRole="button"
              accessibilityLabel="Close cycle phase details"
              hitSlop={8}
            >
              <Feather name="x" size={20} color="#26215C" />
            </Pressable>
          </View>

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {details ? (
              <>
                <View style={styles.phaseCard}>
                  <View style={styles.phaseCopy}>
                    <Text style={styles.dayLabel}>CURRENT CYCLE DAY</Text>
                    <Text style={styles.dayValue}>Day {details.day}</Text>
                    <Text style={styles.phaseName}>{details.phaseName} phase</Text>
                  </View>
                  <LannaMascot phase={details.phase} size={72} />
                </View>
                <Text style={styles.context}>
                  Based on your logged dates and an estimated phase. Cycle timing varies, and this cannot confirm ovulation.
                </Text>
                <Text style={styles.explanation}>{details.explanation}</Text>
                <View style={styles.nextCard}>
                  <View style={styles.nextHeading}>
                    <Text style={styles.sectionTitle}>What to expect next</Text>
                    <PredictionInfo color="#6B6591" />
                  </View>
                  <Text style={styles.nextCopy}>{details.next}</Text>
                </View>
              </>
            ) : (
              <View style={styles.emptyCard}>
                <View style={styles.emptyMark}>
                  <Feather name="calendar" size={22} color="#0F6E56" />
                </View>
                <Text style={styles.emptyTitle}>Your cycle details aren’t available yet</Text>
                <Text style={styles.emptyCopy}>
                  Add your last period date to see an estimated cycle day and phase here.
                </Text>
                <Text style={styles.context}>
                  Cycle phases and ovulation timing are estimates based on logged dates.
                </Text>
              </View>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(0,0,0,0.35)",
  },
  scrim: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  sheet: {
    backgroundColor: "#FAF8F3",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 12,
    paddingHorizontal: 22,
  },
  handle: {
    alignSelf: "center",
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: "rgba(38,33,92,0.18)",
    marginBottom: 18,
  },
  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    marginBottom: 16,
  },
  headerCopy: {
    flex: 1,
    gap: 5,
  },
  eyebrow: {
    color: "#6B6591",
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1,
  },
  title: {
    color: "#26215C",
    fontSize: 21,
    lineHeight: 27,
    fontWeight: "700",
  },
  closeButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#E8E0F4",
  },
  scroll: {
    flexShrink: 1,
  },
  scrollContent: {
    gap: 14,
    paddingBottom: 4,
  },
  phaseCard: {
    minHeight: 112,
    borderRadius: 20,
    backgroundColor: "#E8E0F4",
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  phaseCopy: {
    flex: 1,
    gap: 2,
  },
  dayLabel: {
    color: "#6B6591",
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.8,
  },
  dayValue: {
    color: "#172A46",
    fontSize: 28,
    lineHeight: 34,
    fontWeight: "800",
  },
  phaseName: {
    color: "#0F6E56",
    fontSize: 14,
    fontWeight: "700",
  },
  context: {
    color: "#6B6591",
    fontSize: 12,
    lineHeight: 18,
  },
  explanation: {
    color: "#26215C",
    fontSize: 16,
    lineHeight: 24,
    fontWeight: "500",
  },
  nextCard: {
    borderRadius: 18,
    backgroundColor: "#FFF4E6",
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 8,
  },
  nextHeading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  sectionTitle: {
    color: "#26215C",
    fontSize: 15,
    fontWeight: "700",
  },
  nextCopy: {
    color: "#52617A",
    fontSize: 14,
    lineHeight: 21,
  },
  emptyCard: {
    borderRadius: 20,
    backgroundColor: "#FFF4E6",
    padding: 20,
    gap: 12,
  },
  emptyMark: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#E8E0F4",
  },
  emptyTitle: {
    color: "#26215C",
    fontSize: 18,
    lineHeight: 24,
    fontWeight: "700",
  },
  emptyCopy: {
    color: "#52617A",
    fontSize: 14,
    lineHeight: 21,
  },
});
