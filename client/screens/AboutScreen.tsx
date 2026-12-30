import React from "react";
import { View, StyleSheet, ScrollView } from "react-native";
import { useHeaderHeight } from "@react-navigation/elements";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import Animated, { FadeInDown } from "react-native-reanimated";

import { ThemedText } from "@/components/ThemedText";
import { AppGradient } from "@/components/AppGradient";
import { GlassSurface } from "@/components/GlassSurface";
import { useTheme } from "@/hooks/useTheme";
import { Spacing, BorderRadius } from "@/constants/theme";

export default function AboutScreen() {
  const { theme } = useTheme();
  const headerHeight = useHeaderHeight();
  const insets = useSafeAreaInsets();

  return (
    <AppGradient style={styles.container}>
      <ScrollView
        contentContainerStyle={{
          paddingTop: headerHeight + Spacing.lg,
          paddingBottom: insets.bottom + Spacing["2xl"],
          paddingHorizontal: Spacing.lg,
        }}
        showsVerticalScrollIndicator={false}
      >
        <Animated.View entering={FadeInDown.duration(300)}>
          <GlassSurface style={styles.heroCard} tint="prominent">
            <View style={styles.heroInner}>
              <View style={[styles.logoCircle, { backgroundColor: "rgba(194,24,91,0.1)" }]}>
                <Feather name="heart" size={32} color="#C2185B" />
              </View>
              <ThemedText type="h2" style={styles.appName}>Olanna Health</ThemedText>
              <ThemedText type="body" style={[styles.tagline, { color: theme.textSecondary }]}>
                Notice your cycle. Understand yourself.
              </ThemedText>
            </View>
          </GlassSurface>
        </Animated.View>

        <Animated.View entering={FadeInDown.duration(300).delay(100)}>
          <GlassSurface style={styles.sectionCard}>
            <ThemedText type="body" style={[styles.bodyText, { color: theme.textSecondary }]}>
              Olanna is a calm, private space to notice your cycle, track how you feel, and understand your own patterns over time.
            </ThemedText>
            <ThemedText type="body" style={[styles.bodyText, { color: theme.textSecondary }]}>
              We make everyday cycle tracking feel less clinical and more human — so you can check in with yourself without pressure or judgment.
            </ThemedText>
          </GlassSurface>
        </Animated.View>

        <Animated.View entering={FadeInDown.duration(300).delay(200)}>
          <GlassSurface style={styles.sectionCard}>
            <ThemedText type="body" style={[styles.bodyText, { color: theme.textSecondary }]}>
              Use Olanna to log periods, symptoms, mood, energy, pain, and notes in a few taps. Over time, your entries can help you spot patterns and prepare for more informed conversations with a healthcare provider.
            </ThemedText>
          </GlassSurface>
        </Animated.View>

        <Animated.View entering={FadeInDown.duration(300).delay(300)}>
          <GlassSurface style={styles.sectionCard}>
            <ThemedText type="body" style={[styles.bodyText, { color: theme.textSecondary }]}>
              Lanna, our little lotus companion, helps make each phase easier to understand. Her gentle prompts meet you where you are — whether you need rest, reassurance, energy, or a moment to reflect.
            </ThemedText>
          </GlassSurface>
        </Animated.View>

        <Animated.View entering={FadeInDown.duration(300).delay(400)}>
          <GlassSurface style={styles.sectionCard}>
            <ThemedText type="body" style={[styles.bodyText, { color: theme.textSecondary }]}>
              Your health information is personal. Olanna is designed around local-first tracking, giving you a private place to build body awareness at your own pace. Olanna is not a diagnostic tool or a replacement for professional medical care.
            </ThemedText>
          </GlassSurface>
        </Animated.View>

        <Animated.View entering={FadeInDown.duration(300).delay(500)}>
          <GlassSurface style={styles.contactCard}>
            <Feather name="mail" size={20} color="#C2185B" />
            <View style={styles.contactContent}>
              <ThemedText type="body" style={{ fontWeight: "600" }}>Get in Touch</ThemedText>
              <ThemedText type="small" style={{ color: theme.textSecondary, lineHeight: 20 }}>
                Questions, feedback, or just want to say hello? Reach us at admin@olanna.health
              </ThemedText>
            </View>
          </GlassSurface>
        </Animated.View>

        <Animated.View entering={FadeInDown.duration(300).delay(550)}>
          <ThemedText type="small" style={[styles.versionText, { color: theme.textSecondary }]}>
            Version 1.1.0
          </ThemedText>
        </Animated.View>
      </ScrollView>
    </AppGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  heroCard: {
    padding: Spacing.xl,
    borderRadius: BorderRadius.lg,
    marginBottom: Spacing.lg,
  },
  heroInner: {
    alignItems: "center",
    gap: Spacing.sm,
  },
  logoCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: Spacing.xs,
  },
  appName: {
    textAlign: "center",
  },
  tagline: {
    textAlign: "center",
    fontStyle: "italic",
    lineHeight: 22,
  },
  sectionCard: {
    padding: Spacing.lg,
    borderRadius: BorderRadius.md,
    marginBottom: Spacing.md,
  },
  bodyText: {
    lineHeight: 22,
    marginBottom: Spacing.sm,
  },
  contactCard: {
    flexDirection: "row",
    padding: Spacing.lg,
    borderRadius: BorderRadius.md,
    gap: Spacing.md,
    alignItems: "flex-start",
    marginTop: Spacing.md,
  },
  contactContent: {
    flex: 1,
    gap: Spacing.xs,
  },
  versionText: {
    textAlign: "center",
    marginTop: Spacing.lg,
    marginBottom: Spacing.md,
  },
});
