import React from "react";
import { Pressable, Text, StyleSheet, ViewStyle, View } from "react-native";
import { DS } from "@/constants/designSystem";

type Props = {
  label: string;
  active?: boolean;
  onPress?: () => void;
  style?: ViewStyle;
};

export function GlassPill({ label, active = false, onPress, style }: Props) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [{ opacity: pressed ? 0.9 : 1 }, style]}>
      <View
        style={[
          styles.pill,
          {
            backgroundColor: active ? DS.colors.accent : DS.colors.gradient.lilac,
            borderColor: active ? DS.colors.accent : "#D7CBE3",
          },
        ]}
      >
        <Text style={[styles.text, { color: active ? DS.colors.white : DS.colors.subtext }]}>
          {label}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: DS.radii.pill,
    borderWidth: 1,
  },
  text: {
    fontSize: 13,
    fontWeight: "600",
    letterSpacing: 0.2,
  },
});
