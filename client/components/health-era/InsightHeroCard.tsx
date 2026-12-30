import React from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { Fonts } from "@/constants/theme";
import type { HealthEraData } from "@/lib/healthEra";
import { SpringPressable, useHealthTheme } from "./HealthUI";

interface Props {
  data: HealthEraData;
  onSave: () => void;
  saving: boolean;
  saved: boolean;
  saveError: boolean;
  onExplore: () => void;
}

export function InsightHeroCard({
  data,
  onSave,
  saving,
  saved,
  saveError,
  onExplore,
}: Props) {
  const theme = useHealthTheme();
  const exists = data.pattern.count > 0;
  return (
    <View style={[styles.card, { backgroundColor: theme.cardAccentSoft }]}>
      <View style={styles.heroTop}>
        <View style={[styles.sparkIcon, { backgroundColor: theme.primary }]}>
          <Feather name="activity" size={18} color={theme.buttonText} />
        </View>
        <Text style={[styles.overline, { color: theme.primary }]}>
          {exists ? "A PATTERN IN YOUR LOGS" : "YOUR PATTERNS"}
        </Text>
      </View>
      <Text style={[styles.title, { color: theme.text }]}>
        {exists ? data.pattern.title : "Your patterns are taking shape"}
      </Text>
      <Text style={[styles.body, { color: theme.textSecondary }]}>
        {exists
          ? `${data.pattern.monthLabel} · ${data.pattern.count} distinct ${data.pattern.count === 1 ? "day" : "days"} in saved logs.`
          : "No fatigue + cravings co-occurrences found in this month’s saved logs."}
      </Text>
      {exists ? (
        <>
          <Text style={[styles.mention, { color: theme.text }]}>
            Worth mentioning at your next check-up.
          </Text>
          <SpringPressable
            onPress={onSave}
            disabled={saving || saved}
            accessibilityRole="button"
            accessibilityLabel={
              saved
                ? "Saved to your notes"
                : saving
                  ? "Saving note"
                  : "Add pattern to doctor notes"
            }
            style={[
              styles.action,
              {
                backgroundColor: theme.primary,
                opacity: saving || saved ? 0.75 : 1,
              },
            ]}
          >
            {saving ? (
              <ActivityIndicator color={theme.buttonText} />
            ) : (
              <Feather
                name={saved ? "check" : "plus"}
                size={17}
                color={theme.buttonText}
              />
            )}
            <Text style={[styles.actionText, { color: theme.buttonText }]}>
              {saving
                ? "Saving…"
                : saved
                  ? "Saved to your notes"
                  : "Add to doctor notes"}
            </Text>
          </SpringPressable>
        </>
      ) : (
        <>
          <Text style={[styles.body, { color: theme.textSecondary }]}>
            Future patterns may be worth mentioning at your next check-up.
          </Text>
          <SpringPressable
            onPress={onExplore}
            accessibilityRole="button"
            accessibilityLabel="Log symptoms to explore patterns"
            style={[styles.action, { backgroundColor: theme.primary }]}
          >
            <Text style={[styles.actionText, { color: theme.buttonText }]}>
              Log symptoms
            </Text>
            <Feather name="arrow-right" size={17} color={theme.buttonText} />
          </SpringPressable>
        </>
      )}
      {saveError ? (
        <Text
          accessibilityRole="alert"
          style={[styles.error, { color: theme.error }]}
        >
          Couldn’t save just now. Try again.
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 28, padding: 22, gap: 10 },
  heroTop: { flexDirection: "row", alignItems: "center", gap: 10 },
  sparkIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  overline: { fontFamily: Fonts.bodySemibold, fontSize: 11, letterSpacing: 1 },
  title: {
    fontFamily: Fonts.heading,
    fontSize: 23,
    lineHeight: 30,
    marginTop: 5,
  },
  body: { fontFamily: Fonts.body, fontSize: 14, lineHeight: 21 },
  mention: { fontFamily: Fonts.bodySemibold, fontSize: 14, lineHeight: 21 },
  action: {
    minHeight: 48,
    borderRadius: 24,
    paddingHorizontal: 17,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    alignSelf: "flex-start",
    marginTop: 4,
  },
  actionText: { fontFamily: Fonts.bodySemibold, fontSize: 13 },
  error: { fontFamily: Fonts.body, fontSize: 13 },
});
