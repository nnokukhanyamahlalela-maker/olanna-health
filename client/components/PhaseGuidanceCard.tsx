import React from "react";
import { View, StyleSheet } from "react-native";
import { ThemedText } from "./ThemedText";
import { CyclePhase } from "@/components/Lotus";

interface PhaseGuidanceCardProps {
  phase: CyclePhase;
  title: string;
  body: string;
}

export function PhaseGuidanceCard({ phase, title, body }: PhaseGuidanceCardProps) {
  const CardContent = (
    <View style={styles.content}>
      <ThemedText style={styles.title}>{title}</ThemedText>
      <ThemedText style={styles.body}>{body}</ThemedText>
    </View>
  );

  return (
    <View style={[styles.container, styles.webFallback]}>
      {CardContent}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 20,
    overflow: "hidden",
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#D7CBE3",
  },
  webFallback: {
    backgroundColor: "#FFF4E6",
  },
  content: {
    padding: 20,
  },
  title: {
    fontFamily: "PlusJakartaSans_600SemiBold",
    fontSize: 16,
    color: "#172A46",
    marginBottom: 6,
  },
  body: {
    fontFamily: "PlusJakartaSans_400Regular",
    fontSize: 14,
    color: "#52617A",
    lineHeight: 20,
  },
});
