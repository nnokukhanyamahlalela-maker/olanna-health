import { beforeEach, describe, expect, it, vi } from "vitest";

const { get, status } = vi.hoisted(() => ({ get: vi.fn(), status: vi.fn() }));
vi.mock("@react-native-async-storage/async-storage", () => ({ default: {} }));
vi.mock("../notificationService", () => ({}));
vi.mock("../notificationSettings", () => ({ notificationSettingsStorage: { get } }));
vi.mock("../partnerNotificationStatus", () => ({ fetchPartnerNotificationStatus: status }));

import { canSendPartnerNotifications } from "../notificationScheduler";

describe("canSendPartnerNotifications", () => {
  beforeEach(() => {
    get.mockReset();
    status.mockReset();
  });

  it.each([
    [true, { linked: true, consented: true }, true],
    [false, { linked: true, consented: true }, false],
    [true, { linked: true, consented: false }, false],
    [true, { linked: false, consented: false }, false],
    [true, null, false],
  ])("toggle %s with partner status %j gives %s", async (partnerMode, partner, expected) => {
    get.mockResolvedValue({ partnerMode });
    status.mockResolvedValue(partner);
    expect(await canSendPartnerNotifications()).toBe(expected);
  });
});
