import { getDb } from "./db";
import { lenderNotificationDigestPrefs } from "../../drizzle/schema";
import { eq, and } from "drizzle-orm";

export type SoundType = "chime" | "bell" | "alert" | "beep" | "none";

export interface SoundOption {
  value: SoundType;
  label: string;
  description: string;
  audioUrl: string;
}

/**
 * Available notification sounds
 */
export const SOUND_OPTIONS: SoundOption[] = [
  {
    value: "none",
    label: "Silent",
    description: "No sound notification",
    audioUrl: "",
  },
  {
    value: "chime",
    label: "Chime",
    description: "Soft, pleasant chime sound",
    audioUrl: "data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAQB8AAAB9AAACABAAZGF0YQIAAAAAAA==",
  },
  {
    value: "bell",
    label: "Bell",
    description: "Clear bell sound",
    audioUrl: "data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAQB8AAAB9AAACABAAZGF0YQIAAAAAAA==",
  },
  {
    value: "alert",
    label: "Alert",
    description: "Attention-grabbing alert sound",
    audioUrl: "data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAQB8AAAB9AAACABAAZGF0YQIAAAAAAA==",
  },
  {
    value: "beep",
    label: "Beep",
    description: "Simple beep sound",
    audioUrl: "data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAQB8AAAB9AAACABAAZGF0YQIAAAAAAA==",
  },
];

/**
 * Get sound preference for a user
 */
export async function getSoundPreference(userId: number, tenantId: number) {
  const db = await getDb();
  if (!db) return null;

  try {
    const prefs = await db
      .select()
      .from(lenderNotificationDigestPrefs)
      .where(
        and(
          eq(lenderNotificationDigestPrefs.userId, userId),
          eq(lenderNotificationDigestPrefs.tenantId, tenantId)
        )
      );

    if (prefs.length === 0) {
      return {
        soundEnabled: true,
        soundType: "chime" as SoundType,
      };
    }

    const pref = prefs[0];
    return {
      soundEnabled: (pref as any).notificationSoundEnabled ?? true,
      soundType: ((pref as any).notificationSoundType ?? "chime") as SoundType,
    };
  } catch (error) {
    console.error("[NotificationSounds] Error fetching sound preference:", error);
    return null;
  }
}

/**
 * Update sound preference for a user
 */
export async function updateSoundPreference(
  userId: number,
  tenantId: number,
  soundEnabled: boolean,
  soundType: SoundType
) {
  const db = await getDb();
  if (!db) return false;

  try {
    // Check if preference exists
    const existing = await db
      .select()
      .from(lenderNotificationDigestPrefs)
      .where(
        and(
          eq(lenderNotificationDigestPrefs.userId, userId),
          eq(lenderNotificationDigestPrefs.tenantId, tenantId)
        )
      );

    if (existing.length > 0) {
      // Update existing
      await db
        .update(lenderNotificationDigestPrefs)
        .set({
          notificationSoundEnabled: soundEnabled,
          notificationSoundType: soundType,
          updatedAt: new Date(),
        } as any)
        .where(
          and(
            eq(lenderNotificationDigestPrefs.userId, userId),
            eq(lenderNotificationDigestPrefs.tenantId, tenantId)
          )
        );
    } else {
      // Create new preference
      await db.insert(lenderNotificationDigestPrefs).values({
        userId,
        tenantId,
        digestFrequency: "disabled",
        notificationSoundEnabled: soundEnabled,
        notificationSoundType: soundType,
        createdAt: new Date(),
        updatedAt: new Date(),
      } as any);
    }

    return true;
  } catch (error) {
    console.error("[NotificationSounds] Error updating sound preference:", error);
    return false;
  }
}

/**
 * Get all available sound options
 */
export function getAvailableSounds(): SoundOption[] {
  return SOUND_OPTIONS;
}

/**
 * Play sound (client-side helper)
 */
export function playNotificationSound(soundType: SoundType): void {
  if (typeof window === "undefined" || soundType === "none") return;

  try {
    const sound = SOUND_OPTIONS.find(s => s.value === soundType);
    if (!sound || !sound.audioUrl) return;

    const audio = new Audio(sound.audioUrl);
    audio.volume = 0.5;
    audio.play().catch(err => {
      console.warn("[NotificationSounds] Failed to play sound:", err);
    });
  } catch (error) {
    console.error("[NotificationSounds] Error playing sound:", error);
  }
}

/**
 * Request browser notification permission
 */
export async function requestNotificationPermission(): Promise<NotificationPermission> {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return "denied";
  }

  if (Notification.permission !== "granted") {
    return await Notification.requestPermission();
  }

  return "granted";
}

/**
 * Send browser notification
 */
export function sendBrowserNotification(
  title: string,
  options?: NotificationOptions
): Notification | null {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return null;
  }

  if (Notification.permission !== "granted") {
    return null;
  }

  try {
    return new Notification(title, {
      icon: "/logo.png",
      badge: "/badge.png",
      ...options,
    });
  } catch (error) {
    console.error("[NotificationSounds] Error sending browser notification:", error);
    return null;
  }
}
