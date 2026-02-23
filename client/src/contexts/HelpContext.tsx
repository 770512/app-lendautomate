import { createContext, useContext, useState, ReactNode } from "react";

interface HelpContextValue {
  helpOpen: boolean;
  openHelp: () => void;
  closeHelp: () => void;
}

const HelpContext = createContext<HelpContextValue | null>(null);

export function HelpProvider({ children }: { children: ReactNode }) {
  const [helpOpen, setHelpOpen] = useState(false);
  return (
    <HelpContext.Provider value={{ helpOpen, openHelp: () => setHelpOpen(true), closeHelp: () => setHelpOpen(false) }}>
      {children}
    </HelpContext.Provider>
  );
}

export function useHelp(): HelpContextValue {
  const ctx = useContext(HelpContext);
  if (!ctx) throw new Error("useHelp must be used within HelpProvider");
  return ctx;
}
