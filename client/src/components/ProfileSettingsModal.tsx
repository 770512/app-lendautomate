import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";
import { User, Briefcase, Shield, TrendingUp, CheckCircle2, RefreshCw, Loader2 } from "lucide-react";
import { trpc } from "@/lib/trpc";

interface ProfileSettingsModalProps {
  open: boolean;
  onClose: () => void;
  userName?: string;
  userEmail?: string;
  userRole?: string;
}

const ROLE_OPTIONS = [
  {
    id: "loan_officer",
    label: "Loan Officer",
    description: "Originate deals, manage leads, and structure loans",
    icon: Briefcase,
    color: "bg-blue-50 border-blue-200 hover:bg-blue-100",
    badgeColor: "bg-blue-100 text-blue-800",
    accentColor: "text-blue-600",
    features: ["Deal Origination", "Lead Management", "Loan Structuring", "Document Collection"],
  },
  {
    id: "admin",
    label: "Platform Admin",
    description: "Manage users, configure platform settings, and oversee operations",
    icon: Shield,
    color: "bg-purple-50 border-purple-200 hover:bg-purple-100",
    badgeColor: "bg-purple-100 text-purple-800",
    accentColor: "text-purple-600",
    features: ["User Management", "Platform Configuration", "Audit Logs", "Reporting & Analytics"],
  },
  {
    id: "investor",
    label: "Fund Manager / Investor",
    description: "Manage funds, track investments, and monitor portfolio performance",
    icon: TrendingUp,
    color: "bg-green-50 border-green-200 hover:bg-green-100",
    badgeColor: "bg-green-100 text-green-800",
    accentColor: "text-green-600",
    features: ["Fund Management", "Capital Calls", "Investor Portal", "Portfolio Analytics"],
  },
];

export function ProfileSettingsModal({ open, onClose, userName, userEmail, userRole }: ProfileSettingsModalProps) {
  // Seed initial value from localStorage (fast) — overridden by server value once loaded
  const localRole = typeof window !== "undefined" ? (localStorage.getItem("onboarding_role") ?? "loan_officer") : "loan_officer";
  const [selectedRole, setSelectedRole] = useState<string>(localRole);
  const [serverRole, setServerRole] = useState<string>(localRole);
  const [saving, setSaving] = useState(false);

  // Fetch persisted role from server when modal opens
  const { data: myRoleData, isLoading: roleLoading } = trpc.onboarding.getMyRole.useQuery(undefined, {
    enabled: open,
    staleTime: 0,
  });

  // Once server data arrives, override the local selection
  useEffect(() => {
    if (myRoleData?.onboardingRole) {
      setSelectedRole(myRoleData.onboardingRole);
      setServerRole(myRoleData.onboardingRole);
      localStorage.setItem("onboarding_role", myRoleData.onboardingRole);
    }
  }, [myRoleData]);

  const updateRoleMutation = trpc.onboarding.updateRole.useMutation();

  const handleSaveRole = async () => {
    setSaving(true);
    try {
      // Persist to server (cross-device)
      await updateRoleMutation.mutateAsync({ role: selectedRole });
      // Keep localStorage in sync for instant reads
      localStorage.setItem("onboarding_role", selectedRole);
      localStorage.setItem("role_updated_at", new Date().toISOString());
      setServerRole(selectedRole);
      toast.success(`Role updated to ${ROLE_OPTIONS.find((r) => r.id === selectedRole)?.label ?? selectedRole}. Your tour recommendations have been updated.`);
      onClose();
    } catch {
      toast.error("Failed to save role. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const handleResetOnboarding = () => {
    localStorage.removeItem("onboarding_completed");
    localStorage.removeItem("onboarding_role");
    localStorage.removeItem("onboarding_completed_at");
    toast.success("Onboarding reset! Reload the page to restart the setup wizard.");
    onClose();
  };

  const currentRoleOption = ROLE_OPTIONS.find((r) => r.id === selectedRole);
  const isDirty = selectedRole !== serverRole;

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-lg w-full mx-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg">
            <User className="w-5 h-5 text-primary" />
            Profile Settings
          </DialogTitle>
          <DialogDescription>
            Manage your profile preferences and role configuration.
          </DialogDescription>
        </DialogHeader>

        {/* User Info */}
        <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
          <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-primary font-semibold text-sm">
            {(userName ?? "U").split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2)}
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-medium text-sm truncate">{userName ?? "User"}</p>
            <p className="text-xs text-muted-foreground truncate">{userEmail ?? ""}</p>
          </div>
          {userRole && (
            <Badge variant="outline" className="text-xs capitalize shrink-0">
              {userRole}
            </Badge>
          )}
        </div>

        <Separator />

        {/* Role Selector */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h4 className="text-sm font-semibold">Your Role</h4>
              <p className="text-xs text-muted-foreground mt-0.5">
                Choose your role to personalise your tour recommendations and module defaults.
              </p>
            </div>
            {roleLoading && <Loader2 className="w-4 h-4 animate-spin text-muted-foreground shrink-0" />}
          </div>
          <div className="space-y-2">
            {ROLE_OPTIONS.map((role) => {
              const Icon = role.icon;
              const isSelected = selectedRole === role.id;
              return (
                <button
                  key={role.id}
                  onClick={() => setSelectedRole(role.id)}
                  className={`w-full text-left p-3 rounded-lg border-2 transition-all ${isSelected ? role.color + " border-current" : "bg-background border-border hover:bg-muted/50"}`}
                >
                  <div className="flex items-start gap-3">
                    <div className={`mt-0.5 ${isSelected ? role.accentColor : "text-muted-foreground"}`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className={`text-sm font-medium ${isSelected ? role.accentColor : ""}`}>{role.label}</span>
                        {isSelected && <CheckCircle2 className={`w-3.5 h-3.5 ${role.accentColor}`} />}
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5">{role.description}</p>
                      {isSelected && (
                        <div className="flex flex-wrap gap-1 mt-2">
                          {role.features.map((f) => (
                            <span key={f} className={`text-xs px-1.5 py-0.5 rounded ${role.badgeColor}`}>{f}</span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Current tour recommendations */}
        {currentRoleOption && (
          <div className="p-3 rounded-lg bg-muted/30 text-xs text-muted-foreground">
            <span className="font-medium text-foreground">Recommended tours for {currentRoleOption.label}: </span>
            {currentRoleOption.features.join(", ")}
          </div>
        )}

        <Separator />

        {/* Reset Onboarding */}
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium">Reset Onboarding</p>
            <p className="text-xs text-muted-foreground">Restart the setup wizard from the beginning</p>
          </div>
          <Button variant="outline" size="sm" onClick={handleResetOnboarding} className="gap-1.5 shrink-0">
            <RefreshCw className="w-3.5 h-3.5" />
            Reset
          </Button>
        </div>

        {/* Actions */}
        <div className="flex gap-2 justify-end pt-1">
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={handleSaveRole} disabled={saving || !isDirty}>
            {saving ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
                Saving…
              </>
            ) : "Save Changes"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
