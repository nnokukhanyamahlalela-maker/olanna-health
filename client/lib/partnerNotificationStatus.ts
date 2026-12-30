import { getApiUrl } from "./query-client";
import { getDeviceId } from "./deviceId";

export interface PartnerNotificationStatus {
  linked: boolean;
  /** True only when the partner accepted from their own device. */
  consented: boolean;
}

/** Primary user's view of the partner link. Null when it can't be confirmed. */
export async function fetchPartnerNotificationStatus(): Promise<PartnerNotificationStatus | null> {
  try {
    const res = await fetch(new URL("/api/partner/status", getApiUrl()), {
      headers: { "x-device-id": await getDeviceId() },
    });
    if (!res.ok) return null;
    const data = await res.json();
    const linked = data.status === "linked";
    return { linked, consented: linked && data.notificationConsent === true };
  } catch {
    return null;
  }
}
