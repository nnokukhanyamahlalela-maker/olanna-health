import React from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";

export type SummaryCell = {
  label: string;
  value: string;
  detail?: string;
  accent?: string;
};

type DashboardHealthSummaryProps = {
  cells: SummaryCell[];
  onPress: () => void;
  highlightLabel: string;
  highlightValue: string;
  loading: boolean;
  error?: string | null;
};

const SECTION_TITLES = [
  "Cycle overview",
  "Mood & energy",
  "Recent symptoms",
  "Health screenings",
] as const;

export function DashboardHealthSummary({
  cells,
  onPress,
  highlightLabel,
  highlightValue,
  loading,
  error,
}: DashboardHealthSummaryProps) {
  const { width } = useWindowDimensions();
  const compact = width <= 340;
  const visibleCells = cells.slice(0, 4);

  const accessibilityLabel = loading
    ? "Health summary, loading"
    : [
        "Health summary",
        `${highlightLabel}: ${highlightValue}`,
        ...visibleCells.map((cell, index) =>
          `${SECTION_TITLES[index]}: ${[
            cell.label !== SECTION_TITLES[index] ? cell.label : null,
            cell.value,
            cell.detail,
          ].filter(Boolean).join(", ")}`,
        ),
        "Tap to view details",
      ].join(". ");

  return (
    <Pressable
      onPress={onPress}
      testID="dashboard-health-summary"
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ busy: loading }}
      style={({ pressed }) => [
        styles.surface,
        compact && styles.surfaceCompact,
        pressed && !loading && styles.pressed,
      ]}
    >
      <View style={styles.highlight}>
        <View style={styles.highlightCopy}>
          <Text style={styles.highlightEyebrow} numberOfLines={1}>
            Health summary
          </Text>
          {loading ? (
            <View style={styles.highlightSkeleton} />
          ) : (
            <>
              <Text style={styles.highlightValue} numberOfLines={1}>
                {highlightValue}
              </Text>
              <Text style={styles.cellLabel} numberOfLines={1}>
                {highlightLabel} · View full summary
              </Text>
            </>
          )}
        </View>
        <View style={styles.arrowWrap} accessible={false}>
          <Text style={styles.arrow}>›</Text>
        </View>
      </View>

      <View style={styles.grid}>
        {SECTION_TITLES.map((title, index) => {
          const cell = visibleCells[index];
          return (
            <View
              key={title}
              style={[styles.cell, compact && styles.cellCompact]}
              accessible={false}
            >
              <Text style={styles.sectionTitle} numberOfLines={1}>
                {title}
              </Text>
              {loading || !cell ? (
                <View style={styles.valueSkeleton} />
              ) : (
                <>
                  <Text
                    style={[
                      styles.value,
                      { color: cell.accent || "#26215C" },
                    ]}
                    numberOfLines={1}
                  >
                    {cell.value}
                  </Text>
                  {cell.label !== title && (
                    <Text style={styles.cellLabel} numberOfLines={1}>
                      {cell.label}
                    </Text>
                  )}
                  {!!cell.detail && (
                    <Text style={styles.detail} numberOfLines={1}>
                      {cell.detail}
                    </Text>
                  )}
                </>
              )}
            </View>
          );
        })}
      </View>
      {error ? (
        <Text style={styles.loadError} accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  surface: {
    width: "100%",
    minHeight: 196,
    paddingHorizontal: 17,
    paddingTop: 15,
    paddingBottom: 13,
    borderRadius: 22,
    backgroundColor: "#FFF4E6",
    borderWidth: 1,
    borderColor: "#E9DDCF",
  },
  surfaceCompact: {
    paddingHorizontal: 14,
    paddingTop: 13,
    paddingBottom: 12,
    minHeight: 190,
  },
  pressed: {
    opacity: 0.84,
  },
  highlight: {
    minHeight: 54,
    paddingBottom: 11,
    borderBottomWidth: 1,
    borderBottomColor: "#E4D8E2",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  highlightCopy: {
    flex: 1,
    minWidth: 0,
  },
  highlightEyebrow: {
    color: "#6B6591",
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1.15,
    textTransform: "uppercase",
    marginBottom: 3,
  },
  highlightValue: {
    color: "#26215C",
    fontSize: 18,
    lineHeight: 22,
    fontWeight: "800",
    letterSpacing: -0.35,
  },
  highlightSkeleton: {
    width: "52%",
    height: 17,
    borderRadius: 4,
    backgroundColor: "#E6DDEA",
  },
  arrowWrap: {
    width: 42,
    height: 44,
    alignItems: "flex-end",
    justifyContent: "center",
    paddingRight: 2,
  },
  arrow: {
    color: "#6B6591",
    fontSize: 30,
    lineHeight: 32,
    fontWeight: "400",
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    paddingTop: 10,
  },
  cell: {
    width: "50%",
    minHeight: 52,
    paddingRight: 8,
    paddingTop: 3,
    paddingBottom: 5,
  },
  cellCompact: {
    minHeight: 50,
    paddingRight: 5,
    paddingTop: 2,
    paddingBottom: 4,
  },
  sectionTitle: {
    color: "#6B6591",
    fontSize: 10,
    lineHeight: 13,
    fontWeight: "700",
    letterSpacing: 0.15,
    marginBottom: 3,
  },
  value: {
    fontSize: 14,
    lineHeight: 18,
    fontWeight: "800",
    letterSpacing: -0.15,
  },
  cellLabel: {
    color: "#6B6591",
    fontSize: 10,
    lineHeight: 13,
    marginTop: 1,
  },
  detail: {
    color: "#6B6591",
    fontSize: 10,
    lineHeight: 13,
    marginTop: 1,
  },
  valueSkeleton: {
    width: "72%",
    height: 14,
    marginTop: 2,
    borderRadius: 4,
    backgroundColor: "#E6DDEA",
  },
  loadError: {
    color: "#A13E24",
    fontSize: 12,
    lineHeight: 16,
    marginTop: 6,
  },
});

export default DashboardHealthSummary;
