import React from "react";
import { act, create } from "react-test-renderer";
import { describe, expect, it, vi } from "vitest";
import { PREDICTION_NOTE } from "../utils/predictionCopy";

vi.mock("react-native", () => ({
  View: "View",
  Pressable: "Pressable",
  Modal: ({ visible, children, ...props }: any) => React.createElement("Modal", props, visible ? children : null),
  StyleSheet: { create: (styles: any) => styles, absoluteFill: {} },
}));
vi.mock("@expo/vector-icons", () => ({ Feather: "Icon" }));
vi.mock("../hooks/useTheme", () => ({
  useTheme: () => ({ theme: { textSecondary: "#6B6591", backgroundDefault: "#FFF4E6" } }),
}));
vi.mock("../components/ThemedText", () => ({
  ThemedText: ({ children, ...props }: any) => React.createElement("Text", props, children),
}));
import { PredictionInfo } from "../components/PredictionInfo";

describe("prediction info disclosure", () => {
  it("opens the exact note, closes it, and supports reopening and Android back", async () => {
    (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
    let renderer: ReturnType<typeof create>;
    await act(async () => { renderer = create(<PredictionInfo />); });
    const noteIsVisible = () => renderer!.root.findAll((node) => node.type === "Text" && node.children.includes(PREDICTION_NOTE)).length > 0;
    expect(noteIsVisible()).toBe(false);
    const open = () => renderer!.root.findAllByType("Pressable" as any)
      .find((node) => node.props.accessibilityLabel === "About cycle predictions")!.props.onPress();
    await act(async () => open());
    expect(noteIsVisible()).toBe(true);
    const gotIt = renderer!.root.findAllByType("Pressable" as any)
      .find((node) => node.findAll((child) => child.type === "Text" && child.children.includes("Got it")).length > 0)!;
    await act(async () => gotIt.props.onPress());
    expect(noteIsVisible()).toBe(false);
    await act(async () => open());
    await act(async () => renderer!.root.findByType("Modal" as any).props.onRequestClose());
    expect(noteIsVisible()).toBe(false);
    await act(async () => renderer!.unmount());
  });
});
