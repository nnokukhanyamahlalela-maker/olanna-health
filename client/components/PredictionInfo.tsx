import React, { useState } from "react";
import { Modal, Pressable, StyleSheet, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { ThemedText } from "./ThemedText";
import { useTheme } from "@/hooks/useTheme";
import { BorderRadius, Spacing } from "@/constants/theme";
import { PREDICTION_NOTE } from "@/utils/predictionCopy";

/** Shared disclosure for all displayed period, fertile-window and ovulation estimates. */
export function PredictionInfo({ color }: { color?: string }) {
  const { theme } = useTheme();
  const [visible, setVisible] = useState(false);
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="About cycle predictions"
        accessibilityHint="Opens information about prediction estimates and contraception"
        onPress={() => setVisible(true)}
        style={styles.icon}
        hitSlop={10}
      >
        <Feather name="info" size={14} color={color ?? theme.textSecondary} />
      </Pressable>
      <Modal
        visible={visible}
        transparent
        animationType="fade"
        onRequestClose={() => setVisible(false)}
      >
        <View style={styles.overlay}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setVisible(false)}
            accessibilityLabel="Close prediction information"
          />
          <View
            accessibilityViewIsModal
            style={[styles.note, { backgroundColor: theme.backgroundDefault }]}
          >
            <ThemedText type="h4">About predictions</ThemedText>
            <ThemedText type="body">{PREDICTION_NOTE}</ThemedText>
            <Pressable
              accessibilityRole="button"
              onPress={() => setVisible(false)}
              style={styles.close}
            >
              <ThemedText type="body" style={{ fontWeight: "700" }}>Got it</ThemedText>
            </Pressable>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  icon: { width: 24, height: 24, alignItems: "center", justifyContent: "center" },
  overlay: { flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: "rgba(0,0,0,0.5)", padding: Spacing.xl },
  note: { width: "100%", maxWidth: 400, borderRadius: BorderRadius.lg, padding: Spacing.xl, gap: Spacing.md },
  close: { alignSelf: "flex-end", padding: Spacing.sm },
});
