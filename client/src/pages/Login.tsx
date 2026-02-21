import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { trpc } from "@/lib/trpc";
import { useLocalAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Building2, Lock, Mail, AlertCircle, Loader2 } from "lucide-react";
import { getLoginUrl } from "@/const";

const loginSchema = z.object({
  email: z.string().email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

type LoginForm = z.infer<typeof loginSchema>;

export default function Login() {
  const [, navigate] = useLocation();
  const { setLocalAuth, localUser } = useLocalAuth();
  const [error, setError] = useState<string | null>(null);

  // If already logged in via email/password, redirect immediately
  useEffect(() => {
    if (localUser) navigate("/dashboard");
  }, [localUser, navigate]);

  // Check OAuth session cookie — if already logged in via Manus OAuth, redirect
  const meQuery = trpc.auth.me.useQuery(undefined, {
    retry: false,
    refetchOnWindowFocus: false,
    enabled: !localUser,
  });
  useEffect(() => {
    if (meQuery.data) navigate("/dashboard");
  }, [meQuery.data, navigate]);

  const loginMutation = trpc.auth.login.useMutation({
    onSuccess: (data) => {
      setLocalAuth(data.user as { id: number; name: string | null; email: string | null; role: string; tenantId: number | null }, data.accessToken, data.refreshToken);
      navigate("/dashboard");
    },
    onError: (err) => {
      setError(err.message);
    },
  });

  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = (data: LoginForm) => {
    setError(null);
    loginMutation.mutate(data);
  };

  return (
    <div className="min-h-screen bg-[oklch(0.97_0.005_240)] flex">
      {/* Left branding panel */}
      <div className="hidden lg:flex lg:w-1/2 xl:w-2/5 flex-col items-center justify-center bg-white border-r border-[oklch(0.90_0.006_240)] p-12">
        <img
          src="https://files.manuscdn.com/user_upload_by_module/session_file/310519663269621235/qdeGheTcSdlOUMxU.png"
          alt="LendAutomate"
          className="h-20 w-auto object-contain mb-10"
        />
        <div className="max-w-xs text-center space-y-4">
          <h2 className="text-2xl font-bold text-[oklch(0.22_0.04_240)]" style={{ fontFamily: "var(--font-heading)" }}>Private Lending, Automated</h2>
          <p className="text-[oklch(0.45_0.02_240)] text-sm leading-relaxed">Manage leads, deals, loans, funds, and investor relations — all in one platform built for private lenders.</p>
        </div>
        <div className="mt-12 grid grid-cols-2 gap-4 w-full max-w-xs">
          {[{label:"Deal Pipeline",desc:"Track every stage"},{label:"Loan Servicing",desc:"Payments & ledger"},{label:"Fund Management",desc:"Capital & distributions"},{label:"Investor Portal",desc:"Self-serve access"}].map(f=>(
            <div key={f.label} className="bg-[oklch(0.97_0.005_240)] rounded-xl p-3 border border-[oklch(0.90_0.006_240)]">
              <p className="text-xs font-semibold text-[oklch(0.28_0.07_240)]">{f.label}</p>
              <p className="text-[10px] text-[oklch(0.52_0.02_240)] mt-0.5">{f.desc}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Right login panel */}
      <div className="flex-1 flex flex-col items-center justify-center p-6">
        {/* Mobile logo */}
        <div className="lg:hidden text-center mb-8">
          <img
            src="https://files.manuscdn.com/user_upload_by_module/session_file/310519663269621235/qdeGheTcSdlOUMxU.png"
            alt="LendAutomate"
            className="h-14 w-auto object-contain mx-auto"
          />
        </div>
      <div className="w-full max-w-md">

        <Card className="border-0 shadow-2xl">
          <CardHeader className="pb-4">
            <CardTitle className="text-xl">Sign in to your account</CardTitle>
            <CardDescription>Enter your credentials to access the platform</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              {error && (
                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="email">Email address</Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="email"
                    type="email"
                    placeholder="you@company.com"
                    className="pl-9"
                    autoComplete="email"
                    {...register("email")}
                  />
                </div>
                {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="password">Password</Label>
                  <a href="/forgot-password" className="text-xs text-primary hover:underline">Forgot password?</a>
                </div>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="password"
                    type="password"
                    placeholder="••••••••"
                    className="pl-9"
                    autoComplete="current-password"
                    {...register("password")}
                  />
                </div>
                {errors.password && <p className="text-xs text-destructive">{errors.password.message}</p>}
              </div>

              <Button
                type="submit"
                className="w-full"
                disabled={isSubmitting || loginMutation.isPending}
              >
                {(isSubmitting || loginMutation.isPending) ? (
                  <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Signing in...</>
                ) : "Sign in"}
              </Button>
            </form>

            {/* Manus OAuth login */}
            <div className="mt-4">
              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <span className="w-full border-t" />
                </div>
                <div className="relative flex justify-center text-xs uppercase">
                  <span className="bg-background px-2 text-muted-foreground">Or</span>
                </div>
              </div>
              <Button
                type="button"
                variant="outline"
                className="w-full mt-4"
                onClick={() => { window.location.href = getLoginUrl(); }}
              >
                <Building2 className="mr-2 h-4 w-4" />
                Sign in with Manus
              </Button>
            </div>

            <div className="mt-6 pt-6 border-t text-center">
              <p className="text-xs text-muted-foreground">
                Don't have an account?{" "}
                <a href="/register" className="text-primary hover:underline font-medium">Create account</a>
              </p>
            </div>
          </CardContent>
        </Card>

        <p className="text-center text-muted-foreground text-xs mt-6">
          © {new Date().getFullYear()} LendAutomate. All rights reserved.
        </p>
      </div>
      </div>
    </div>
  );
}
