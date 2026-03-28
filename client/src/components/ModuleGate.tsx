/**
 * ModuleGate
 * Route-level wrapper that checks whether the current tenant has a given module
 * enabled. If the module is locked, renders <UpgradePrompt> instead of the
 * page content. If still loading, renders the provided skeleton (or a spinner).
 */
import React from "react";
import { useModuleAccess, type ModuleKey } from "@/hooks/useModuleAccess";
import { UpgradePrompt } from "@/components/UpgradePrompt";
import { Loader2 } from "lucide-react";

interface ModuleGateProps {
  moduleKey: ModuleKey;
  children: React.ReactNode;
  skeleton?: React.ReactNode;
}

export function ModuleGate({ moduleKey, children, skeleton }: ModuleGateProps) {
  const { hasModule, isLoading } = useModuleAccess(moduleKey);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        {skeleton ?? <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />}
      </div>
    );
  }

  if (!hasModule) {
    return <UpgradePrompt module={moduleKey} />;
  }

  return <>{children}</>;
}
