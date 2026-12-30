import React, { useEffect, useRef } from "react";
import {
  AccessibilityInfo,
  Animated,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { Fonts } from "@/constants/theme";
import type { HealthEraData } from "@/lib/healthEra";
import { SpringPressable, useHealthTheme } from "./HealthUI";

export function SleepCard({ data }: { data: HealthEraData["sleep"] }) {
  const theme = useHealthTheme();
  const bars = useRef<Animated.Value[]>([]);
  if (bars.current.length !== data.days.length)
    bars.current = data.days.map(() => new Animated.Value(0));

  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled().then((reduced) => {
      if (!active) return;
      if (reduced) bars.current.forEach((value) => value.setValue(1));
      else
        Animated.stagger(
          55,
          bars.current.map((value) =>
            Animated.spring(value, {
              toValue: 1,
              useNativeDriver: true,
              speed: 15,
              bounciness: 5,
            }),
          ),
        ).start();
    });
    return () => {
      active = false;
    };
  }, [data.days]);

  const max = Math.max(
    data.goal,
    ...data.days.flatMap((day) => (day.hours === null ? [] : [day.hours])),
    1,
  );
  let caption = "";
  if (data.average !== null) {
    const gap = data.goal - data.average;
    if (gap > 0 && gap <= 0.6)
      caption = `Almost at your ${data.goal.toFixed(1)} goal, bestie.`;
    else if (gap === 0)
      caption = `Right at your ${data.goal.toFixed(1)} reference goal, bestie.`;
    else if (gap > 0)
      caption = `Your logged average is ${gap.toFixed(1)} hours below the ${data.goal.toFixed(1)}-hour reference goal.`;
    else
      caption = `Your logged average is ${Math.abs(gap).toFixed(1)} hours above the ${data.goal.toFixed(1)}-hour reference goal.`;
  }

  return (
    <View style={[styles.card, { backgroundColor: theme.cardBackground }]}>
      {data.average === null ? (
        <>
          <View style={styles.headline}>
            <Feather name="moon" size={22} color={theme.primary} />
            <Text style={[styles.title, { color: theme.text }]}>
              Sleep, when you log it
            </Text>
          </View>
          <Text style={[styles.body, { color: theme.textSecondary }]}>
            No sleep hours are saved for this week yet. Sleep-hour entry is not
            available in Check-in.
          </Text>
        </>
      ) : (
        <>
          <View style={styles.headline}>
            <Text style={[styles.number, { color: theme.text }]}>
              {data.average.toFixed(1)}
            </Text>
            <Text style={[styles.unit, { color: theme.text }]}>hrs</Text>
            <View style={{ flex: 1 }} />
            <Feather name="moon" size={23} color={theme.primary} />
          </View>
          <Text style={[styles.body, { color: theme.textSecondary }]}>
            {caption}
          </Text>
          <View
            style={styles.chart}
            accessibilityLabel="Saved sleep hours per day; missing dates are blank and the baseline is zero"
          >
            {data.days.map((day, index) => {
              const height: `${number}%` =
                day.hours === null
                  ? "0%"
                  : `${day.hours === 0 ? 0 : (day.hours / max) * 100}%`;
              const bestNight = day.hours !== null && day.hours >= data.goal;
              return (
                <View key={day.date} style={styles.column}>
                  <Text style={[styles.value, { color: theme.text }]}>
                    {day.hours === null ? "—" : day.hours.toFixed(1)}
                  </Text>
                  <View
                    style={[
                      styles.barTrack,
                      { backgroundColor: theme.backgroundSecondary },
                    ]}
                  >
                    <Animated.View
                      style={[
                        styles.barFill,
                        {
                          height,
                          backgroundColor: bestNight
                            ? theme.primary
                            : theme.tertiary,
                          transform: [
                            {
                              scaleY:
                                bars.current[index]?.interpolate({
                                  inputRange: [0, 1],
                                  outputRange: [0.01, 1],
                                }) ?? 1,
                            },
                          ],
                        },
                      ]}
                    />
                  </View>
                  <Text style={[styles.day, { color: theme.text }]}>
                    {day.label}
                  </Text>
                </View>
              );
            })}
          </View>
          <Text style={[styles.caption, { color: theme.textSecondary }]}>
            {data.loggedNights} logged{" "}
            {data.loggedNights === 1 ? "night" : "nights"} · saved hours only
          </Text>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 27, padding: 20, gap: 9 },
  headline: { flexDirection: "row", alignItems: "center", gap: 8 },
  title: { fontFamily: Fonts.heading, fontSize: 18 },
  number: { fontFamily: Fonts.numericBold, fontSize: 40, lineHeight: 48 },
  unit: { fontFamily: Fonts.bodySemibold, fontSize: 16, marginTop: 9 },
  body: { fontFamily: Fonts.body, fontSize: 14, lineHeight: 21 },
  chart: {
    flexDirection: "row",
    height: 136,
    gap: 8,
    alignItems: "flex-end",
    marginTop: 10,
  },
  column: {
    flex: 1,
    height: "100%",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 6,
  },
  value: { fontFamily: Fonts.numeric, fontSize: 11, height: 16 },
  barTrack: {
    width: "72%",
    flex: 1,
    maxHeight: 94,
    borderRadius: 12,
    justifyContent: "flex-end",
    overflow: "hidden",
  },
  barFill: { width: "100%", borderRadius: 12 },
  day: { fontFamily: Fonts.bodySemibold, fontSize: 12 },
  caption: {
    fontFamily: Fonts.body,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 3,
  },
});
