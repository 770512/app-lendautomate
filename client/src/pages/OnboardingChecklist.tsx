import { Link } from "wouter";
import { CheckCircle2, Circle, ArrowRight, Building2, Users, LayoutGrid, Mail, CreditCard, Rocket } from "lucide-react"
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PageHelpButton } from "@/components/PageHelpButton";

const STEP_ICONS: Record<string, React.ReactNode> = {
  company: <Building2 className="w-5 h-5" />,
  invite: <Users className="w-5 h-5" />,
  modules: <LayoutGrid className="w-5 h-5" />,
  email: <Mail className="w-5 h-5" />,
  plan: <CreditCard className="w-5 h-5" />,
};

export default function OnboardingChecklist() {
  const helpTemplate = useHelpTemplate('default');
  const { data, isLoading, refetch } = trpc.onboarding.getChecklistStatus.useQuery(undefined, {
    refetchOnWindowFocus: true,
  });

  const steps = data?.steps ?? [];
  const completedCount = steps.filter(s => s.done).length;
  const totalCount = steps.length;
  const progressPct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
  const allDone = data?.allDone ?? false;

  return (
    <div className="p-6 max-w-3xl mx-auto space-y-6">
      {helpTemplate && <HelpSection {...helpTemplate} />}
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Setup Checklist</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Complete these steps to get your platform fully configured and ready for your team.
          </p>
        </div>
        <PageHelpButton />
      </div>

      {/* Progress bar */}
      <div className="rounded-xl border border-border bg-card p-5 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium text-foreground">
            {completedCount} of {totalCount} steps completed
          </span>
          <Badge variant={allDone ? "default" : "secondary"} className={allDone ? "bg-emerald-600 text-white" : ""}>
            {allDone ? "All done!" : `${progressPct}%`}
          </Badge>
        </div>
        <div className="w-full bg-muted rounded-full h-2.5 overflow-hidden">
          <div
            className="h-2.5 rounded-full transition-all duration-500"
            style={{
              width: `${progressPct}%`,
              background: allDone ? "#10b981" : "hsl(var(--primary))",
            }}
          />
        </div>
        {allDone && (
          <div className="flex items-center gap-2 pt-1 text-emerald-400 text-sm font-medium">
            <Rocket className="w-4 h-4" />
            Your platform is fully configured and ready to use!
          </div>
        )}
      </div>

      {/* Steps */}
      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4, 5].map(i => (
            <div key={i} className="rounded-xl border border-border bg-card p-5 animate-pulse h-20" />
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          {steps.map((step, idx) => (
            <div
              key={step.id}
              className={`rounded-xl border p-5 flex items-start gap-4 transition-colors ${
                step.done
                  ? "border-emerald-800/40 bg-emerald-950/20"
                  : "border-border bg-card hover:border-primary/40"
              }`}
            >
              {/* Step number / check */}
              <div className="flex-shrink-0 mt-0.5">
                {step.done ? (
                  <CheckCircle2 className="w-6 h-6 text-emerald-400" />
                ) : (
                  <div className="w-6 h-6 rounded-full border-2 border-muted-foreground/40 flex items-center justify-center text-xs font-bold text-muted-foreground">
                    {idx + 1}
                  </div>
                )}
              </div>

              {/* Icon + content */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <span className={`${step.done ? "text-emerald-400" : "text-muted-foreground"}`}>
                    {STEP_ICONS[step.id] ?? <Circle className="w-5 h-5" />}
                  </span>
                  <span className={`font-semibold text-sm ${step.done ? "text-emerald-300 line-through decoration-emerald-600" : "text-foreground"}`}>
                    {step.label}
                  </span>
                  {step.done && (
                    <Badge className="bg-emerald-700/40 text-emerald-300 text-xs border-0 ml-1">Done</Badge>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">{step.description}</p>
              </div>

              {/* Action button */}
              {!step.done && (
                <div className="flex-shrink-0">
                  <Link href={step.href}>
                    <Button size="sm" variant="outline" className="gap-1.5 text-xs">
                      Configure
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Button>
                  </Link>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Refresh */}
      <div className="flex justify-end">
        <Button variant="ghost" size="sm" onClick={() => refetch()} className="text-xs text-muted-foreground">
          Refresh status
        </Button>
      </div>
    </div>
  );
}
