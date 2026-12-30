import React, { useState } from "react";
import { Modal, Pressable, StyleSheet, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { ThemedText } from "./ThemedText";
import { useTheme } from "@/hooks/useTheme";
import { BorderRadius, Spacing } from "@/constants/theme";
import { LOGGED_DAYS_NOTE } from "@/utils/loggedDays";

export function LoggedDaysInfo() {
  const { theme } = useTheme();
  const [visible, setVisible] = useState(false);
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="About days logged"
        onPress={() => setVisible(true)}
        style={styles.icon}
        hitSlop={14}
      >
        <Feather name="info" size={13} color="#52617A" />
      </Pressable>
      <Modal visible={visible} transparent animationType="fade" onRequestClose={() => setVisible(false)}>
        <View style={styles.overlay}>
          <Pressable
            style={StyleSheet.absoluteFill}
            accessibilityLabel="Close days logged information"
            onPress={() => setVisible(false)}
          />
          <View accessibilityViewIsModal style={[styles.note, { backgroundColor: theme.backgroundDefault }]}>
            <ThemedText type="h4">Total days logged</ThemedText>
            <ThemedText type="body">{LOGGED_DAYS_NOTE}</ThemedText>
            <ThemedText type="small">
              Each date counts once, across all cycles. This is not your current cycle day.
            </ThemedText>
            <Pressable accessibilityRole="button" onPress={() => setVisible(false)} style={styles.close}>
              <ThemedText type="body" style={{ fontWeight: "700" }}>Got it</ThemedText>
            </Pressable>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  icon: { width: 16, height: 16, alignItems: "center", justifyContent: "center" },
  overlay: { flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: "rgba(0,0,0,0.5)", padding: Spacing.xl },
  note: { width: "100%", maxWidth: 400, borderRadius: BorderRadius.lg, padding: Spacing.xl, gap: Spacing.md },
  close: { alignSelf: "flex-end", padding: Spacing.sm },
});
