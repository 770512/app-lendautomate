import { useState, useEffect } from "react";
import { useLocation, useSearch } from "wouter";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Building2, Lock, FileText } from "lucide-react";
import { toast } from "sonner";

export default function BorrowerLogin() {
  const [, navigate] = useLocation();
  const search = useSearch();
  const [loanNumber, setLoanNumber] = useState(() => {
    const params = new URLSearchParams(search);
    return params.get("loan") ?? "";
  });
  const [lastName, setLastName] = useState("");

  // If a loan param arrives after mount (e.g. navigation), sync it
  useEffect(() => {
    const params = new URLSearchParams(search);
    const loan = params.get("loan");
    if (loan) setLoanNumber(loan);
  }, [search]);

  const { data: tenant } = trpc.borrower.getDefaultTenant.useQuery();

  const loginMutation = trpc.borrower.login.useMutation({
    onSuccess: ({ token }) => {
      localStorage.setItem("borrower_token", token);
      navigate("/borrower/portal");
    },
    onError: (e) => toast.error(e.message),
  });

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!tenant?.id) {
      toast.error("Portal not configured. Please contact your lender.");
      return;
    }
    if (!loanNumber.trim() || !lastName.trim()) {
      toast.error("Please enter both your loan number and last name.");
      return;
    }
    loginMutation.mutate({ loanNumber: loanNumber.trim(), lastName: lastName.trim(), tenantId: tenant.id });
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6">
        {/* Logo / Header */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-teal-500/20 border border-teal-500/30 mb-2">
            <Building2 className="h-7 w-7 text-teal-400" />
          </div>
          <h1 className="text-2xl font-bold text-white">
            {tenant?.name ?? "Borrower Portal"}
          </h1>
          <p className="text-slate-400 text-sm">Access your loan information securely</p>
        </div>

        {/* Login Card */}
        <Card className="bg-slate-800/60 border-slate-700 backdrop-blur-sm">
          <CardHeader className="pb-4">
            <CardTitle className="text-white text-lg flex items-center gap-2">
              <Lock className="h-4 w-4 text-teal-400" />
              Sign In
            </CardTitle>
            <CardDescription className="text-slate-400">
              Enter your loan number and last name to access your account.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <Label className="text-slate-300">Loan Number</Label>
                <Input
                  className="mt-1 bg-slate-700/50 border-slate-600 text-white placeholder:text-slate-500 focus:border-teal-500"
                  placeholder="e.g. LN-2024-001"
                  value={loanNumber}
                  onChange={e => setLoanNumber(e.target.value.toUpperCase())}
                  autoComplete="off"
                />
              </div>
              <div>
                <Label className="text-slate-300">Last Name</Label>
                <Input
                  className="mt-1 bg-slate-700/50 border-slate-600 text-white placeholder:text-slate-500 focus:border-teal-500"
                  placeholder="Your last name"
                  value={lastName}
                  onChange={e => setLastName(e.target.value)}
                  autoComplete="family-name"
                />
              </div>
              <Button
                type="submit"
                className="w-full bg-teal-600 hover:bg-teal-500 text-white mt-2"
                disabled={loginMutation.isPending}
              >
                {loginMutation.isPending ? "Signing in..." : "Access My Loan"}
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Info note */}
        <div className="flex items-start gap-2 text-slate-500 text-xs px-1">
          <FileText className="h-3.5 w-3.5 mt-0.5 shrink-0" />
          <p>This portal provides read-only access to your loan details. For questions or payments, contact your lender directly.</p>
        </div>
      </div>
    </div>
  );
}
