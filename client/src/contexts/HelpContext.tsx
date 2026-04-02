import { createContext, useContext, useState, useCallback, ReactNode } from "react";

// The most recent version in the CHANGELOG (keep in sync with HelpPanel.tsx CHANGELOG)
export const LATEST_CHANGELOG_VERSION = "v1.4.0";
const LS_LAST_SEEN_KEY = "whats_new_last_seen_version";
const PINNED_SECTIONS_KEY = "help_panel_pinned_sections";

function getPinnedCount(): number {
  try {
    const raw = localStorage.getItem(PINNED_SECTIONS_KEY);
    if (!raw) return 0;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.length : 0;
  } catch {
    return 0;
  }
}

// Version order from oldest to newest
const VERSION_ORDER = ["v1.0.0", "v1.1.0", "v1.2.0", "v1.3.0", "v1.4.0"];
// How many changelog entries each version introduced
const VERSION_ENTRY_COUNTS: Record<string, number> = {
  "v1.4.0": 3,
  "v1.3.0": 3,
  "v1.2.0": 3,
  "v1.1.0": 2,
  "v1.0.0": 1,
};

function getUnreadCount(): number {
  try {
    const seen = localStorage.getItem(LS_LAST_SEEN_KEY);
    if (!seen) {
      // First visit — count all entries in the latest version as unread
      return VERSION_ENTRY_COUNTS[LATEST_CHANGELOG_VERSION] ?? 0;
    }
    if (seen === LATEST_CHANGELOG_VERSION) return 0;
    const seenIdx = VERSION_ORDER.indexOf(seen);
    if (seenIdx < 0) return VERSION_ENTRY_COUNTS[LATEST_CHANGELOG_VERSION] ?? 0;
    // Sum entries for all versions newer than the last-seen version
    return VERSION_ORDER.slice(seenIdx + 1).reduce(
      (sum, v) => sum + (VERSION_ENTRY_COUNTS[v] ?? 0),
      0
    );
  } catch {
    return 0;
  }
}

interface HelpContextValue {
  helpOpen: boolean;
  unreadCount: number;
  pinnedCount: number;
  refreshPinnedCount: () => void;
  /** The section title to auto-expand when the panel opens (from deep-link ?section= param) */
  initialSection: string | null;
  openHelp: () => void;
  /** Open the help panel and auto-expand a specific section by title */
  openHelpWithSection: (section: string) => void;
  closeHelp: () => void;
  markChangelogRead: () => void;
}

const HelpContext = createContext<HelpContextValue | null>(null);

export function HelpProvider({ children }: { children: ReactNode }) {
  const [helpOpen, setHelpOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(() => getUnreadCount());
  const [pinnedCount, setPinnedCount] = useState(() => getPinnedCount());
  const [initialSection, setInitialSection] = useState<string | null>(null);

  const refreshPinnedCount = useCallback(() => {
    setPinnedCount(getPinnedCount());
  }, []);

  const markChangelogRead = useCallback(() => {
    try {
      localStorage.setItem(LS_LAST_SEEN_KEY, LATEST_CHANGELOG_VERSION);
    } catch { /* ignore */ }
    setUnreadCount(0);
  }, []);

  const openHelp = useCallback(() => {
    setInitialSection(null);
    setHelpOpen(true);
  }, []);

  const openHelpWithSection = useCallback((section: string) => {
    setInitialSection(section);
    setHelpOpen(true);
  }, []);

  const closeHelp = useCallback(() => {
    setHelpOpen(false);
    setInitialSection(null);
  }, []);

  return (
    <HelpContext.Provider
      value={{
        helpOpen,
        unreadCount,
        pinnedCount,
        refreshPinnedCount,
        initialSection,
        openHelp,
        openHelpWithSection,
        closeHelp,
        markChangelogRead,
      }}
    >
      {children}
    </HelpContext.Provider>
  );
}

export function useHelp(): HelpContextValue {
  const ctx = useContext(HelpContext);
  if (!ctx) throw new Error("useHelp must be used within HelpProvider");
  return ctx;
}
