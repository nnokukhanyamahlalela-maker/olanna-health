import AsyncStorage from "@react-native-async-storage/async-storage";

export const DASHBOARD_INSIGHTS_EXPANDED_KEY = "@olanna_dashboard_insights_expanded";

export async function readInsightsExpanded(): Promise<boolean> {
  const value = await AsyncStorage.getItem(DASHBOARD_INSIGHTS_EXPANDED_KEY);
  if (value !== null && value !== "true" && value !== "false") {
    throw new Error("Invalid saved Insights view");
  }
  return value === "true";
}

export async function writeInsightsExpanded(expanded: boolean): Promise<void> {
  await AsyncStorage.setItem(DASHBOARD_INSIGHTS_EXPANDED_KEY, String(expanded));
}
