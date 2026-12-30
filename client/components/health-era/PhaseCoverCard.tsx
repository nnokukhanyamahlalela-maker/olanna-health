import React from "react";
import { Feather } from "@expo/vector-icons";
import { StyleSheet, Text, View } from "react-native";
import { Fonts } from "@/constants/theme";
import { neutral } from "@/constants/colors";
import { SpringPressable } from "./HealthUI";

interface Props {
  name: string;
  subtitle: string;
  color: string;
  background: string;
  current: boolean;
  onPress: () => void;
}

export function PhaseCoverCard({
  name,
  subtitle,
  color,
  background,
  current,
  onPress,
}: Props) {
  return (
    <SpringPressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${name} phase details${current ? ", currently estimated" : ""}`}
      style={[
        styles.card,
        {
          backgroundColor: background,
          borderColor: current ? color : background,
          borderWidth: current ? 3 : 1,
          overflow: current ? "visible" : "hidden",
          boxShadow: current ? `0px 0px 10px ${color}55` : undefined,
        },
      ]}
    >
      <View pointerEvents="none" style={styles.doodle}>
        <Feather name="star" size={20} color={color} />
        <View style={[styles.squiggle, { borderColor: color }]} />
        <View style={[styles.dot, { backgroundColor: color }]} />
      </View>
      <View style={[styles.orb, { backgroundColor: color }]} />
      {current ? <Text style={styles.current}>CURRENT ESTIMATE</Text> : null}
      <Text style={styles.name}>{name}</Text>
      <Text style={styles.subtitle}>{subtitle}</Text>
      <View style={[styles.arrow, { backgroundColor: background }]}>
        <Feather name="arrow-up-right" size={16} color={neutral.textInverse} />
      </View>
    </SpringPressable>
  );
}

const styles = StyleSheet.create({
  card: {
    width: 204,
    height: 204,
    borderRadius: 26,
    padding: 17,
    marginRight: 12,
    overflow: "hidden",
    justifyContent: "flex-end",
  },
  doodle: { position: "absolute", left: 20, top: 20, width: 70, height: 66 },
  squiggle: {
    position: "absolute",
    top: 26,
    left: 28,
    width: 34,
    height: 15,
    borderTopWidth: 2,
    borderRadius: 18,
    transform: [{ rotate: "-16deg" }],
  },
  dot: {
    position: "absolute",
    right: 0,
    top: 6,
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  orb: {
    position: "absolute",
    width: 80,
    height: 80,
    borderRadius: 40,
    right: 11,
    top: 17,
    opacity: 0.24,
  },
  current: {
    color: neutral.textInverse,
    fontFamily: Fonts.bodySemibold,
    fontSize: 10,
    letterSpacing: 0.6,
    marginBottom: 7,
  },
  name: {
    color: neutral.textInverse,
    fontFamily: Fonts.heading,
    fontSize: 17,
    lineHeight: 24,
  },
  subtitle: {
    color: neutral.textInverse,
    fontFamily: Fonts.body,
    fontSize: 12,
    marginTop: 3,
  },
  arrow: {
    position: "absolute",
    top: 13,
    right: 13,
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
});
