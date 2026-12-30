import React from "react";
import { Modal, ScrollView, StyleSheet, Text, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Fonts } from "@/constants/theme";
import { phase as phaseTokens } from "@/constants/colors";
import type { Phase } from "@/constants/phaseConfig";
import { SpringPressable, useHealthTheme } from "./HealthUI";

const titles: Record<Phase, string> = {
  menstrual: "Menstrual",
  follicular: "Follicular",
  ovulation: "Ovulatory",
  luteal: "Luteal",
  late: "Luteal",
};

const accentFor = (phase: Phase) =>
  phase === "ovulation"
    ? phaseTokens.ovulatory.front
    : phase === "late"
      ? phaseTokens.luteal.front
      : phaseTokens[phase].front;

export function PhaseDetailModal({
  phase,
  onClose,
}: {
  phase: Phase | null;
  onClose: () => void;
}) {
  const theme = useHealthTheme();
  const insets = useSafeAreaInsets();
  const accent = phase ? accentFor(phase) : theme.primary;
  return (
    <Modal
      visible={phase !== null}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <View
        style={[
          styles.scrim,
          { paddingTop: insets.top, paddingBottom: insets.bottom },
        ]}
      >
        <View
          style={[styles.sheet, { backgroundColor: theme.backgroundDefault }]}
        >
          <View style={styles.header}>
            <View style={[styles.mark, { backgroundColor: accent }]} />
            <View style={styles.headerText}>
              <Text style={[styles.eyebrow, { color: theme.primary }]}>
                A PHASE NOTE
              </Text>
              <Text style={[styles.title, { color: theme.text }]}>
                {phase ? titles[phase] : "Cycle phase"}
              </Text>
            </View>
            <SpringPressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close phase details"
              style={styles.close}
            >
              <Feather name="x" size={20} color={theme.text} />
            </SpringPressable>
          </View>
          <ScrollView
            contentContainerStyle={styles.content}
            showsVerticalScrollIndicator={false}
          >
            <Text style={[styles.copy, { color: theme.text }]}>
              {phase ? titles[phase] : "Cycle phases"} is one of four broad
              labels used to describe a cycle. The timing and experience can
              vary from person to person and from cycle to cycle.
            </Text>
            <Text style={[styles.copy, { color: theme.textSecondary }]}>
              This label does not predict how you will feel. Your own saved
              experience matters most.
            </Text>
            <Text style={[styles.safety, { color: theme.text }]}>
              Phase estimates are not contraception.
            </Text>
          </ScrollView>
          <SpringPressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Done reading phase details"
            style={[styles.done, { backgroundColor: theme.primary }]}
          >
            <Text style={[styles.doneText, { color: theme.buttonText }]}>
              Got it
            </Text>
          </SpringPressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, justifyContent: "flex-end", paddingHorizontal: 14 },
  sheet: {
    maxHeight: "92%",
    minHeight: 360,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    padding: 22,
  },
  header: { flexDirection: "row", alignItems: "center", gap: 12 },
  mark: { width: 12, height: 48, borderRadius: 8 },
  headerText: { flex: 1 },
  eyebrow: { fontFamily: Fonts.bodySemibold, fontSize: 10, letterSpacing: 1 },
  title: { fontFamily: Fonts.heading, fontSize: 25, marginTop: 4 },
  close: {
    minWidth: 44,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  content: { paddingVertical: 24, gap: 18 },
  copy: { fontFamily: Fonts.body, fontSize: 16, lineHeight: 25 },
  safety: {
    fontFamily: Fonts.bodySemibold,
    fontSize: 14,
    lineHeight: 21,
    marginTop: 3,
  },
  done: {
    minHeight: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  doneText: { fontFamily: Fonts.bodySemibold, fontSize: 14 },
});
