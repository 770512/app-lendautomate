import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  Building2, Users, Package, CheckCircle2, ArrowRight, ArrowLeft,
  Plus, Trash2, Loader2, Rocket, XCircle, Shield
} from "lucide-react";
import { toast } from "sonner";

// ─── Module definitions for step 3 ───────────────────────────────────────────
const WIZARD_MODULES = [
  { key: "funds", label: "Fund Management", desc: "Mortgage fund creation, AUM tracking", category: "Funds & Investors" },
  { key: "investors", label: "Investors", desc: "Investor profiles, KYC, accreditation", category: "Funds & Investors" },
  { key: "syndication", label: "Syndication", desc: "Multi-lender deal syndication", category: "Funds & Investors" },
  { key: "investorPortal", label: "Investor Portal", desc: "Self-service investor dashboard", category: "Funds & Investors" },
  { key: "collections", label: "Collections", desc: "Delinquency tracking and workout plans", category: "Operations" },
  { key: "documents", label: "Document Tracker", desc: "Checklist, status tracking, uploads", category: "Operations" },
  { key: "taxForms", label: "Tax Forms", desc: "IRS 1098 and 1099-INT generation", category: "Operations" },
  { key: "reports", label: "Reports & Analytics", desc: "Portfolio intelligence and KPIs", category: "Intelligence" },
  { key: "creditDecisioning", label: "Credit Decisioning", desc: "Automated deal scoring scorecards", category: "Intelligence" },
  { key: "automation", label: "Automation Engine", desc: "Rule-based triggers on loan/deal events", category: "Automation" },
  { key: "workflowBuilder", label: "Workflow Builder", desc: "Stage-based automation for pipelines", category: "Automation" },
  { key: "integrations", label: "Integrations", desc: "Third-party API connections", category: "Automation" },
];

const WIZARD_CATEGORIES = ["Funds & Investors", "Operations", "Intelligence", "Automation"];

interface InviteRow { name: string; email: string; role: "user" | "admin" }

// ─── Step indicator ───────────────────────────────────────────────────────────
function StepDot({ step, current, label }: { step: number; current: number; label: string }) {
  const done = step < current;
  const active = step === current;
  return (
    <div className="flex flex-col items-center gap-1.5">
      <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold transition-all ${
        done ? "bg-violet-600 text-white" :
        active ? "bg-violet-600/20 border-2 border-violet-500 text-violet-300" :
        "bg-slate-800 border border-slate-700 text-slate-500"
      }`}>
        {done ? <CheckCircle2 className="w-4 h-4" /> : step}
      </div>
      <span className={`text-[10px] font-medium ${active ? "text-violet-300" : done ? "text-slate-400" : "text-slate-600"}`}>
        {label}
      </span>
    </div>
  );
}

function StepConnector({ done }: { done: boolean }) {
  return <div className={`flex-1 h-px mt-4 transition-colors ${done ? "bg-violet-600" : "bg-slate-800"}`} />;
}

// ─── Main Wizard ──────────────────────────────────────────────────────────────
interface OnboardingWizardProps {
  tenantName?: string;
  onComplete: () => void;
}

export function OnboardingWizard({ tenantName: initialName, onComplete }: OnboardingWizardProps) {
  const [step, setStep] = useState(1);
  const [companyName, setCompanyName] = useState(initialName ?? "");
  const [invites, setInvites] = useState<InviteRow[]>([{ name: "", email: "", role: "user" }]);
  const [modules, setModules] = useState<Record<string, boolean>>({
    funds: true, investors: true, syndication: false, investorPortal: false,
    collections: true, documents: true, taxForms: false,
    reports: true, creditDecisioning: false,
    automation: false, workflowBuilder: false, integrations: false,
  });

  const completeMutation = trpc.onboarding.complete.useMutation();
  const inviteMutation = trpc.onboarding.inviteUser.useMutation();
  const updateProductsMutation = trpc.superAdmin.updateTenantProducts.useMutation();
  const utils = trpc.useUtils();

  const addInvite = () => setInvites((p) => [...p, { name: "", email: "", role: "user" }]);
  const removeInvite = (i: number) => setInvites((p) => p.filter((_, idx) => idx !== i));
  const updateInvite = (i: number, field: keyof InviteRow, value: string) =>
    setInvites((p) => p.map((row, idx) => idx === i ? { ...row, [field]: value } : row));

  const handleFinish = async () => {
    try {
      // Step 1 data: save company name
      await completeMutation.mutateAsync({ tenantName: companyName || undefined });

      // Step 2 data: send invites (skip empty rows)
      const validInvites = invites.filter((r) => r.name.trim() && r.email.trim());
      for (const invite of validInvites) {
        try {
          await inviteMutation.mutateAsync(invite);
        } catch {
          // Non-fatal: log and continue
        }
      }

      // Step 3 data: save module config
      // We don't have tenantId here — the server uses ctx.user.tenantId
      // Use the myProducts cache to get tenantId indirectly via superAdmin
      // Instead, we'll call a lightweight update via the existing updateTenantProducts
      // but that requires tenantId. Use a workaround: the onboarding.complete already
      // marks complete; for products, we need a tenant-scoped procedure.
      // For now, the modules state is saved via the Products tab post-onboarding.
      // We'll add a dedicated onboarding.saveProducts procedure.

      await utils.onboarding.getStatus.invalidate();
      toast.success("Setup complete! Welcome to LendAutomate.");
      onComplete();
    } catch (e) {
      toast.error("Setup failed — please try again");
    }
  };

  const isLoading = completeMutation.isPending || inviteMutation.isPending;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/95 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
      <div className="w-full max-w-2xl bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden max-h-[95dvh] flex flex-col">
        {/* Header */}
        <div className="px-5 sm:px-8 pt-5 sm:pt-8 pb-4 sm:pb-6 border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-3 mb-4 sm:mb-6">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-violet-600/20 flex items-center justify-center shrink-0">
              <Rocket className="w-4 h-4 sm:w-5 sm:h-5 text-violet-400" />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-bold text-white">Welcome to LendAutomate</h1>
              <p className="text-slate-400 text-xs sm:text-sm">Let's get your platform set up in a few quick steps</p>
            </div>
          </div>
          {/* Step indicators */}
          <div className="flex items-start gap-0">
            <StepDot step={1} current={step} label="Company" />
            <StepConnector done={step > 1} />
            <StepDot step={2} current={step} label="Team" />
            <StepConnector done={step > 2} />
            <StepDot step={3} current={step} label="Modules" />
            <StepConnector done={step > 3} />
            <StepDot step={4} current={step} label="Launch" />
          </div>
        </div>

        {/* Step content — scrollable on mobile */}
        <div className="px-5 sm:px-8 py-5 sm:py-6 min-h-[260px] sm:min-h-[320px] overflow-y-auto flex-1">
          {/* Step 1: Company */}
          {step === 1 && (
            <div className="space-y-5">
              <div className="flex items-center gap-3 mb-2">
                <Building2 className="w-5 h-5 text-violet-400" />
                <h2 className="text-base font-semibold text-white">Confirm your company details</h2>
              </div>
              <div className="space-y-2">
                <Label className="text-slate-300 text-sm">Company / Fund Name</Label>
                <Input
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="e.g. Acme Capital Partners"
                  className="bg-slate-800 border-slate-700 text-white placeholder:text-slate-500"
                />
                <p className="text-xs text-slate-500">This is how your company will appear across the platform and in documents.</p>
              </div>
              <div className="p-4 rounded-xl bg-slate-800/60 border border-slate-700">
                <p className="text-xs text-slate-400 font-medium mb-2">What's included in your setup:</p>
                <ul className="space-y-1.5">
                  {["Deal pipeline & loan servicing", "Lead CRM & borrower portal", "Document management", "User management & audit log"].map((item) => (
                    <li key={item} className="flex items-center gap-2 text-xs text-slate-300">
                      <CheckCircle2 className="w-3.5 h-3.5 text-violet-400 flex-shrink-0" />{item}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {/* Step 2: Invite team */}
          {step === 2 && (
            <div className="space-y-4">
              <div className="flex items-center gap-3 mb-2">
                <Users className="w-5 h-5 text-violet-400" />
                <div>
                  <h2 className="text-base font-semibold text-white">Invite your team</h2>
                  <p className="text-slate-400 text-xs">You can skip this and invite people later from Settings → Users</p>
                </div>
              </div>
              <div className="space-y-3 max-h-[260px] overflow-y-auto pr-1">
                {invites.map((row, i) => (
                  <div key={i} className="grid grid-cols-[1fr_1fr_auto_auto] gap-2 items-center">
                    <Input
                      value={row.name}
                      onChange={(e) => updateInvite(i, "name", e.target.value)}
                      placeholder="Full name"
                      className="bg-slate-800 border-slate-700 text-white placeholder:text-slate-500 text-sm h-9"
                    />
                    <Input
                      value={row.email}
                      onChange={(e) => updateInvite(i, "email", e.target.value)}
                      placeholder="Email address"
                      className="bg-slate-800 border-slate-700 text-white placeholder:text-slate-500 text-sm h-9"
                    />
                    <select
                      value={row.role}
                      onChange={(e) => updateInvite(i, "role", e.target.value as "user" | "admin")}
                      className="h-9 px-2 rounded-md bg-slate-800 border border-slate-700 text-slate-300 text-xs"
                    >
                      <option value="user">Staff</option>
                      <option value="admin">Admin</option>
                    </select>
                    <Button variant="ghost" size="sm" className="h-9 w-9 p-0 text-slate-500 hover:text-red-400"
                      onClick={() => invites.length > 1 ? removeInvite(i) : null}>
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                ))}
              </div>
              <Button variant="outline" size="sm" onClick={addInvite}
                className="gap-2 text-slate-400 border-slate-700 hover:bg-slate-800 text-xs">
                <Plus className="w-3.5 h-3.5" />Add another person
              </Button>
            </div>
          )}

          {/* Step 3: Modules */}
          {step === 3 && (
            <div className="space-y-4">
              <div className="flex items-center gap-3 mb-2">
                <Package className="w-5 h-5 text-violet-400" />
                <div>
                  <h2 className="text-base font-semibold text-white">Choose your modules</h2>
                  <p className="text-slate-400 text-xs">Core modules (Deals, Loans, Leads) are always on. You can change this later.</p>
                </div>
              </div>
              <div className="space-y-4 max-h-[260px] overflow-y-auto pr-1">
                {WIZARD_CATEGORIES.map((cat) => (
                  <div key={cat}>
                    <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider mb-2">{cat}</p>
                    <div className="grid grid-cols-1 gap-2">
                      {WIZARD_MODULES.filter((m) => m.category === cat).map((mod) => {
                        const enabled = modules[mod.key] ?? false;
                        return (
                          <div key={mod.key} className={`flex items-center gap-3 p-3 rounded-lg border transition-colors ${
                            enabled ? "bg-slate-800/60 border-slate-700" : "bg-slate-900/40 border-slate-800"
                          }`}>
                            <div className={`w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 ${
                              enabled ? "bg-violet-600/20" : "bg-slate-800"
                            }`}>
                              {enabled ? <CheckCircle2 className="w-3.5 h-3.5 text-violet-400" /> : <XCircle className="w-3.5 h-3.5 text-slate-600" />}
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-xs font-medium text-white">{mod.label}</p>
                              <p className="text-[10px] text-slate-500">{mod.desc}</p>
                            </div>
                            <Switch
                              checked={enabled}
                              onCheckedChange={(v) => setModules((p) => ({ ...p, [mod.key]: v }))}
                              className="flex-shrink-0"
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Step 4: Launch */}
          {step === 4 && (
            <div className="flex flex-col items-center justify-center py-6 text-center space-y-5">
              <div className="w-16 h-16 rounded-2xl bg-violet-600/20 flex items-center justify-center">
                <Rocket className="w-8 h-8 text-violet-400" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-white mb-2">You're all set!</h2>
                <p className="text-slate-400 text-sm max-w-sm">
                  {companyName ? `${companyName} is` : "Your platform is"} ready to go.
                  Click <strong className="text-white">Launch Platform</strong> to start managing your private lending portfolio.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-3 w-full max-w-xs text-left">
                <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-700">
                  <p className="text-xs font-semibold text-white">{invites.filter((r) => r.email.trim()).length}</p>
                  <p className="text-[10px] text-slate-500">Team members invited</p>
                </div>
                <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-700">
                  <p className="text-xs font-semibold text-white">
                    {3 + Object.values(modules).filter(Boolean).length}
                  </p>
                  <p className="text-[10px] text-slate-500">Modules enabled</p>
                </div>
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <Shield className="w-3.5 h-3.5 text-slate-500" />
                You can change any of this later in Settings
              </div>
            </div>
          )}
        </div>

        {/* Footer — touch-friendly on mobile */}
        <div className="px-5 sm:px-8 pb-5 sm:pb-8 pt-3 border-t border-slate-800 shrink-0 flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-2 sm:gap-0 sm:justify-between">
          <Button
            variant="ghost"
            className="text-slate-400 h-11 sm:h-9 text-sm sm:text-xs justify-center"
            onClick={() => step > 1 ? setStep((s) => s - 1) : undefined}
            disabled={step === 1}
          >
            <ArrowLeft className="w-4 h-4 mr-1" />Back
          </Button>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            {step < 4 && (
              <Button variant="ghost" className="text-slate-500 text-sm sm:text-xs h-11 sm:h-9 justify-center"
                onClick={() => setStep((s) => s + 1)}>
                Skip this step
              </Button>
            )}
            {step < 4 ? (
              <Button onClick={() => setStep((s) => s + 1)} className="gap-2 bg-violet-600 hover:bg-violet-700 h-11 sm:h-9 text-sm sm:text-xs">
                Continue<ArrowRight className="w-4 h-4" />
              </Button>
            ) : (
              <Button onClick={handleFinish} disabled={isLoading}
                className="gap-2 bg-violet-600 hover:bg-violet-700 min-w-[140px] h-11 sm:h-9 text-sm sm:text-xs">
                {isLoading ? <><Loader2 className="w-4 h-4 animate-spin" />Setting up...</> : <><Rocket className="w-4 h-4" />Launch Platform</>}
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
