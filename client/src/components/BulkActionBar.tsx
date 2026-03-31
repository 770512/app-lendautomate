import { X } from "lucide-react";
import { Button } from "@/components/ui/button";

interface BulkAction {
  label: string;
  icon?: React.ReactNode;
  onClick: () => void;
  variant?: "default" | "destructive" | "outline" | "secondary";
  disabled?: boolean;
}

interface BulkActionBarProps {
  selectedCount: number;
  actions: BulkAction[];
  onClear: () => void;
  entityLabel?: string;
}

export function BulkActionBar({
  selectedCount,
  actions,
  onClear,
  entityLabel = "item",
}: BulkActionBarProps) {
  if (selectedCount === 0) return null;

  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 bg-background border border-border shadow-lg rounded-full px-4 py-2.5 animate-in slide-in-from-bottom-4 duration-200">
      <span className="text-sm font-medium text-foreground whitespace-nowrap">
        {selectedCount} {entityLabel}{selectedCount !== 1 ? "s" : ""} selected
      </span>
      <div className="w-px h-4 bg-border" />
      <div className="flex items-center gap-2">
        {actions.map((action, i) => (
          <Button
            key={i}
            size="sm"
            variant={action.variant ?? "outline"}
            onClick={action.onClick}
            disabled={action.disabled}
            className="h-7 text-xs gap-1.5 rounded-full"
          >
            {action.icon}
            {action.label}
          </Button>
        ))}
      </div>
      <div className="w-px h-4 bg-border" />
      <button
        onClick={onClear}
        className="text-muted-foreground hover:text-foreground transition-colors"
        title="Clear selection"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
