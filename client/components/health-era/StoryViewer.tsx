import React, { useEffect, useRef, useState } from "react";
import {
  FlatList,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Fonts } from "@/constants/theme";
import { phase as phaseTokens } from "@/constants/colors";
import { LannaMascot } from "@/components/LannaMascot";
import type { Phase } from "@/constants/phaseConfig";
import type { HealthEraData } from "@/lib/healthEra";
import { SpringPressable, useHealthTheme } from "./HealthUI";

interface Story {
  title: string;
  mascot: Phase;
  body: string;
  detail: string;
  sample?: boolean;
}

const accents = [
  phaseTokens.menstrual.front,
  phaseTokens.follicular.front,
  phaseTokens.ovulatory.front,
  phaseTokens.luteal.front,
];

export function StoryViewer({
  visible,
  initialIndex,
  data,
  onClose,
}: {
  visible: boolean;
  initialIndex: number;
  data: HealthEraData;
  onClose: () => void;
}) {
  const theme = useHealthTheme();
  const insets = useSafeAreaInsets();
  const list = useRef<FlatList<Story>>(null);
  const index = useRef(initialIndex);
  const [active, setActive] = useState(initialIndex);
  const { width } = useWindowDimensions();
  const stories: Story[] = [
    {
      title: "Sleep, as logged",
      mascot: "menstrual",
      body:
        data.sleep.average === null
          ? "No sleep hours are saved yet. Your story starts whenever you choose to log."
          : `Your logged nights averaged ${data.sleep.average.toFixed(1)} hours this week.`,
      detail: `${data.sleep.loggedNights} of 7 nights have saved sleep hours.`,
    },
    {
      title: "Your latest mood",
      mascot: "follicular",
      body: data.mood.value
        ? `Your latest saved mood is ${data.mood.value.toLowerCase()}.`
        : "No mood has been saved yet. There is no rush to fill in the story.",
      detail: data.mood.detail,
    },
    {
      title: "Patterns, from your logs",
      mascot: "ovulation",
      body: data.pattern.count
        ? data.pattern.title
        : "No fatigue and cravings co-occurrences found in this month’s saved logs.",
      detail: data.pattern.count
        ? "Based on distinct dates in your saved symptom logs."
        : "Log symptoms to explore patterns over time.",
    },
    {
      title: "Check-up snapshot",
      mascot: "luteal",
      body: "SAMPLE · Not saved readings",
      detail:
        "The blood pressure and waist-circumference text is sample content. No check-up readings are connected or stored here.",
      sample: true,
    },
  ];

  useEffect(() => {
    if (!visible) return;
    index.current = initialIndex;
    setActive(initialIndex);
    requestAnimationFrame(() =>
      list.current?.scrollToIndex({ index: initialIndex, animated: false }),
    );
  }, [visible, initialIndex]);

  const advance = (nextIndex: number) => {
    if (nextIndex >= stories.length) {
      onClose();
      return;
    }
    const next = Math.max(0, nextIndex);
    index.current = next;
    setActive(next);
    list.current?.scrollToIndex({ index: next, animated: true });
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={onClose}
      presentationStyle="fullScreen"
      statusBarTranslucent
    >
      <View style={[styles.root, { backgroundColor: theme.backgroundDefault }]}>
        <View style={[styles.topBar, { paddingTop: insets.top + 8 }]}>
          <View
            accessibilityRole="progressbar"
            accessibilityLabel={`Story ${active + 1} of ${stories.length}`}
            style={styles.progressRow}
          >
            {stories.map((story, storyIndex) => (
              <View
                key={story.title}
                style={[styles.track, { backgroundColor: theme.border }]}
              >
                <View
                  style={[
                    styles.progress,
                    {
                      width: storyIndex <= active ? "100%" : "0%",
                      backgroundColor: accents[storyIndex],
                    },
                  ]}
                />
              </View>
            ))}
          </View>
          <SpringPressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Close stories"
            style={styles.closeButton}
          >
            <Feather name="x" size={22} color={theme.text} />
          </SpringPressable>
        </View>
        <FlatList
          ref={list}
          data={stories}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          initialScrollIndex={initialIndex}
          getItemLayout={(_, itemIndex) => ({
            length: width,
            offset: width * itemIndex,
            index: itemIndex,
          })}
          keyExtractor={(story) => story.title}
          onMomentumScrollEnd={(event) => {
            const next = Math.round(event.nativeEvent.contentOffset.x / width);
            index.current = next;
            setActive(next);
          }}
          renderItem={({ item }) => (
            <SpringPressable
              onPress={() => advance(index.current + 1)}
              accessibilityRole="button"
              accessibilityLabel={`Story ${item.title}. Tap to continue.`}
              style={[styles.pagePress, { width }]}
            >
              <ScrollView
                contentContainerStyle={[
                  styles.storyContent,
                  {
                    paddingTop: 18,
                    paddingBottom: Math.max(insets.bottom + 94, 112),
                  },
                ]}
                showsVerticalScrollIndicator={false}
                nestedScrollEnabled
              >
                <LannaMascot phase={item.mascot} size={94} />
                <Text style={[styles.eyebrow, { color: theme.primary }]}>
                  YOUR HEALTH ERA
                </Text>
                <Text style={[styles.storyTitle, { color: theme.text }]}>
                  {item.title}
                </Text>
                <Text style={[styles.storyBody, { color: theme.text }]}>
                  {item.body}
                </Text>
                <Text
                  style={[styles.storyDetail, { color: theme.textSecondary }]}
                >
                  {item.detail}
                </Text>
                {item.sample ? (
                  <Text
                    style={[
                      styles.sampleTag,
                      { color: theme.primary, borderColor: theme.primary },
                    ]}
                  >
                    SAMPLE · NOT SAVED READINGS
                  </Text>
                ) : null}
                <Text style={[styles.tapHint, { color: theme.textSecondary }]}>
                  Tap to continue
                </Text>
              </ScrollView>
            </SpringPressable>
          )}
        />
        <View
          style={[
            styles.controls,
            { paddingBottom: Math.max(insets.bottom + 10, 24) },
          ]}
        >
          <SpringPressable
            onPress={() => advance(active - 1)}
            disabled={active === 0}
            accessibilityRole="button"
            accessibilityLabel="Previous story"
            style={[
              styles.navButton,
              { borderColor: theme.border, opacity: active === 0 ? 0.45 : 1 },
            ]}
          >
            <Feather name="arrow-left" size={18} color={theme.text} />
            <Text style={[styles.navText, { color: theme.text }]}>
              Previous
            </Text>
          </SpringPressable>
          <SpringPressable
            onPress={() => advance(active + 1)}
            accessibilityRole="button"
            accessibilityLabel={
              active === stories.length - 1 ? "Finish stories" : "Next story"
            }
            style={[styles.navButton, { backgroundColor: theme.primary }]}
          >
            <Text style={[styles.navText, { color: theme.buttonText }]}>
              {active === stories.length - 1 ? "Done" : "Next"}
            </Text>
            <Feather name="arrow-right" size={18} color={theme.buttonText} />
          </SpringPressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    gap: 14,
  },
  progressRow: { flex: 1, flexDirection: "row", gap: 5 },
  track: { height: 4, borderRadius: 4, flex: 1, overflow: "hidden" },
  progress: { height: "100%", borderRadius: 4 },
  closeButton: {
    minWidth: 44,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  pagePress: { flex: 1 },
  storyContent: {
    flexGrow: 1,
    justifyContent: "center",
    alignItems: "flex-start",
    paddingHorizontal: 32,
  },
  eyebrow: {
    marginTop: 30,
    fontFamily: Fonts.bodySemibold,
    letterSpacing: 1.5,
    fontSize: 11,
  },
  storyTitle: {
    fontFamily: Fonts.heading,
    fontSize: 30,
    lineHeight: 38,
    marginTop: 12,
  },
  storyBody: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 18,
    lineHeight: 28,
    marginTop: 18,
  },
  storyDetail: {
    fontFamily: Fonts.body,
    fontSize: 14,
    lineHeight: 22,
    marginTop: 14,
  },
  sampleTag: {
    marginTop: 24,
    borderWidth: 1,
    borderRadius: 24,
    paddingVertical: 8,
    paddingHorizontal: 12,
    fontFamily: Fonts.bodySemibold,
    fontSize: 11,
    letterSpacing: 0.6,
  },
  tapHint: { marginTop: 30, fontFamily: Fonts.body, fontSize: 13 },
  controls: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 22,
    gap: 12,
  },
  navButton: {
    borderRadius: 24,
    minHeight: 48,
    paddingHorizontal: 17,
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    borderWidth: 1,
  },
  navText: { fontFamily: Fonts.bodySemibold, fontSize: 14 },
});
