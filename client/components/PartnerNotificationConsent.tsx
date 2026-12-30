/**
 * Partner notification consent, both sides:
 *  - the primary user's toggle explains the updates before turning on
 *  - the partner accepts (or withdraws) on their own device
 */

import React, { useCallback, useState } from "react";
import { View, StyleSheet, Modal, Pressable, ScrollView } from "react-native";
import { useFocusEffect, useNavigation } from "@react-navigation/native";

import { ThemedText } from "@/components/ThemedText";
import { GlassSurface } from "@/components/GlassSurface";
import { useTheme } from "@/hooks/useTheme";
import { NavySurfaceProvider } from "@/contexts/SurfaceToneContext";
import { Spacing, BorderRadius } from "@/constants/theme";
import {
  fetchPartnerNotificationStatus,
  PartnerNotificationStatus,
} from "@/lib/partnerNotificationStatus";

// Brand terracotta for primary actions, matching the Partner Mode screen.
const ACTION = "#D85A30";

const WHAT_IS_SENT =
  "Occasional notifications about cycle phase changes, with supportive tips. They only use what is shared on the Partner Dashboard, never symptom logs, pain records or notes.";

function ActionButton({ label, onPress, primary, testID }: {
  label: string;
  onPress: () => void;
  primary?: boolean;
  testID?: string;
}) {
  const { theme } = useTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { borderColor: primary ? ACTION : theme.border, backgroundColor: primary ? ACTION : "transparent", opacity: pressed ? 0.8 : 1 },
      ]}
    >
      <ThemedText type="body" style={{ color: primary ? "#fff" : theme.text, fontWeight: "600" }}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

/** Primary user's toggle: description, change handler and confirmation modal. */
export function usePartnerNotificationToggle(enabled: boolean, onChange: (value: boolean) => void) {
  const { theme } = useTheme();
  const navigation = useNavigation<any>();
  const [status, setStatus] = useState<PartnerNotificationStatus | null>(null);
  const [checking, setChecking] = useState(true);
  const [visible, setVisible] = useState(false);

  const refresh = useCallback(async () => {
    setChecking(true);
    setStatus(await fetchPartnerNotificationStatus());
    setChecking(false);
  }, []);

  useFocusEffect(useCallback(() => { refresh(); }, [refresh]));

  const onToggle = (value: boolean) => {
    if (!value) {
      onChange(false);
      return;
    }
    setVisible(true);
    refresh();
  };

  let description = "Updates for your partner. Sent only if they also agree.";
  if (enabled && !checking) {
    if (!status) description = "Couldn't check your partner's consent. Nothing is sent without it.";
    else if (!status.linked) description = "No partner linked. Nothing will be sent.";
    else if (!status.consented) description = "Waiting for your partner to accept. Nothing is sent until then.";
    else description = "Your partner has accepted.";
  }

  let note = "Checking your partner link…";
  if (!checking) {
    if (!status) note = "We couldn't check your partner link. Check your connection and try again.";
    else if (!status.linked) note = "Link a partner first. They then need to accept on their own phone.";
    else if (!status.consented) note = "Nothing is sent until your partner accepts in Partner Dashboard on their own phone.";
    else note = "Your partner has already accepted on their own phone.";
  }

  const close = () => setVisible(false);

  const modal = (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close}>
      {/* The card is light, even when opened from a navy screen. */}
      <NavySurfaceProvider onNavy={false}>
        <View style={styles.overlay}>
          <View style={[styles.modalCard, { backgroundColor: theme.backgroundDefault }]}>
            <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ gap: Spacing.md }}>
              <ThemedText type="h4">Partner notifications</ThemedText>
              <ThemedText type="body">Your partner would receive: {WHAT_IS_SENT}</ThemedText>
              <ThemedText type="small" style={{ color: theme.textSecondary }}>{note}</ThemedText>
            </ScrollView>
            {!checking && status?.linked ? (
              <ActionButton
                primary
                testID="button-confirm-partner-notifications"
                label="Turn on"
                onPress={() => { close(); onChange(true); }}
              />
            ) : null}
            {!checking && status && !status.linked ? (
              <ActionButton
                primary
                label="Set up Partner Mode"
                onPress={() => { close(); navigation.navigate("PartnerSettings"); }}
              />
            ) : null}
            {!checking && !status ? <ActionButton primary label="Try again" onPress={refresh} /> : null}
            <ActionButton label="Cancel" onPress={close} />
          </View>
        </View>
      </NavySurfaceProvider>
    </Modal>
  );

  return { description, onToggle, modal };
}

/** Partner's own consent card, shown on their Partner Dashboard. */
export function PartnerNotificationConsentCard({ consented, onChange }: {
  consented: boolean;
  onChange: (consent: boolean) => Promise<void>;
}) {
  const { theme } = useTheme();
  const [saving, setSaving] = useState(false);

  const change = async () => {
    if (saving) return;
    setSaving(true);
    await onChange(!consented);
    setSaving(false);
  };

  return (
    <GlassSurface style={styles.consentCard}>
      <ThemedText type="h4">Partner notifications</ThemedText>
      <ThemedText type="body">{WHAT_IS_SENT}</ThemedText>
      <ThemedText type="small" style={{ color: theme.textSecondary }}>
        {consented
          ? "You've accepted. You can turn this off at any time."
          : "Nothing is sent to you unless you accept."}
      </ThemedText>
      <ActionButton
        primary={!consented}
        testID="button-partner-notification-consent"
        label={saving ? "Saving…" : consented ? "Turn off" : "Accept notifications"}
        onPress={change}
      />
    </GlassSurface>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.55)",
    justifyContent: "center",
    padding: Spacing.lg,
  },
  modalCard: {
    borderRadius: BorderRadius.xl,
    padding: Spacing.xl,
    gap: Spacing.md,
    maxHeight: "90%",
  },
  consentCard: { gap: Spacing.sm, marginTop: Spacing.lg },
  button: {
    alignItems: "center",
    paddingVertical: 13,
    borderRadius: BorderRadius.lg,
    borderWidth: 1.5,
  },
});
