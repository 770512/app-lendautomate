import { useState } from "react";
import { Keyboard } from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

// ─── Shortcut data ────────────────────────────────────────────────────────────
const SHORTCUTS: { key: string; label: string; category: string }[] = [
  // Navigation
  { key: "?", label: "Open Help & Guide", category: "Navigation" },
  { key: "N", label: "New Lead", category: "Navigation" },
  { key: "D", label: "New Deal", category: "Navigation" },
  { key: "L", label: "Go to Loans", category: "Navigation" },
  { key: "F", label: "Go to Funds", category: "Navigation" },
  // General
  { key: "Esc", label: "Close panel / dialog", category: "General" },
];

const CATEGORIES = [...new Set(SHORTCUTS.map((s) => s.category))];

// ─── Key Badge ────────────────────────────────────────────────────────────────
function KeyBadge({ k }: { k: string }) {
  return (
    <kbd className="inline-flex items-center justify-center min-w-[28px] h-6 px-1.5 rounded border border-border bg-muted text-muted-foreground text-[11px] font-mono font-semibold shadow-sm">
      {k}
    </kbd>
  );
}

// ─── ShortcutCheatSheet ───────────────────────────────────────────────────────
interface ShortcutCheatSheetProps {
  /** Optional extra CSS classes for the trigger button */
  className?: string;
}

export function ShortcutCheatSheet({ className = "" }: ShortcutCheatSheetProps) {
  const [open, setOpen] = useState(false);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          title="Keyboard shortcuts"
          aria-label="Show keyboard shortcuts"
          className={`flex items-center justify-center w-8 h-8 rounded-md text-muted-foreground hover:text-foreground hover:bg-accent transition-colors ${className}`}
        >
          <Keyboard className="w-4 h-4" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        side="bottom"
        align="end"
        className="w-72 p-0 overflow-hidden"
        sideOffset={8}
      >
        {/* Header */}
        <div className="px-4 py-3 border-b bg-muted/40">
          <p className="text-sm font-semibold text-foreground">Keyboard Shortcuts</p>
          <p className="text-xs text-muted-foreground mt-0.5">
            Press <KeyBadge k="?" /> anywhere (outside a text field) to open Help.
          </p>
        </div>

        {/* Shortcut list */}
        <div className="px-2 py-2 space-y-3">
          {CATEGORIES.map((cat) => (
            <div key={cat}>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/60 px-2 mb-1">
                {cat}
              </p>
              <div className="space-y-0.5">
                {SHORTCUTS.filter((s) => s.category === cat).map((s) => (
                  <div
                    key={s.key}
                    className="flex items-center justify-between px-2 py-1.5 rounded-md hover:bg-accent/50 transition-colors"
                  >
                    <span className="text-sm text-foreground">{s.label}</span>
                    <KeyBadge k={s.key} />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Footer hint */}
        <div className="px-4 py-2.5 border-t bg-muted/20">
          <p className="text-[11px] text-muted-foreground/70 text-center">
            Shortcuts are disabled when a text field is focused.
          </p>
        </div>
      </PopoverContent>
    </Popover>
  );
}

export default ShortcutCheatSheet;
