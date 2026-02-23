import { HelpCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useHelp } from "@/contexts/HelpContext";

/**
 * A small "?" button intended for page headers.
 * Clicking it opens the HelpPanel (which auto-detects the current page path
 * and shows the relevant contextual help content).
 */
export function PageHelpButton({ className = "" }: { className?: string }) {
  const { openHelp } = useHelp();
  return (
    <Button
      variant="outline"
      size="sm"
      onClick={openHelp}
      className={`gap-1.5 text-muted-foreground hover:text-foreground ${className}`}
      title="Open page help"
    >
      <HelpCircle className="w-4 h-4" />
      <span className="hidden sm:inline">Help</span>
    </Button>
  );
}
