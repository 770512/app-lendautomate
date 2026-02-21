import { useState } from "react";
import { useLocation } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Building2, AlertCircle, Loader2, CheckCircle2 } from "lucide-react";

const registerSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  email: z.string().email("Enter a valid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  confirmPassword: z.string(),
}).refine((d) => d.password === d.confirmPassword, { message: "Passwords do not match", path: ["confirmPassword"] });

type RegisterForm = z.infer<typeof registerSchema>;

export default function Register() {
  const [, navigate] = useLocation();
  const [success, setSuccess] = useState(false);

  const registerMutation = trpc.auth.register.useMutation({
    onSuccess: (data) => {
      setSuccess(true);
      // Store isAdmin flag to show contextual message
      if (data.isAdmin) {
        sessionStorage.setItem("firstAdminRegistered", "true");
      }
    },
  });

  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
  });

  const onSubmit = (data: RegisterForm) => {
    registerMutation.mutate({ name: data.name, email: data.email, password: data.password });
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

      {/* Right register panel */}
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
            <CardTitle className="text-xl">Create your account</CardTitle>
            <CardDescription>Set up your administrator account to get started</CardDescription>
          </CardHeader>
          <CardContent>
            {success ? (
              <div className="text-center py-6 space-y-4">
                <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-green-100">
                  <CheckCircle2 className="w-7 h-7 text-green-600" />
                </div>
                <div>
                  <p className="font-semibold text-foreground">Account created successfully!</p>
                  {registerMutation.data?.isAdmin ? (
                    <div className="mt-2 p-3 bg-blue-50 rounded-lg text-left">
                      <p className="text-sm font-medium text-blue-800">You are the first user — Admin access granted</p>
                      <p className="text-xs text-blue-600 mt-1">A default tenant and loan products have been set up for you. Sign in to access the full admin dashboard.</p>
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground mt-1">You can now sign in to your account.</p>
                  )}
                </div>
                <Button className="w-full" onClick={() => navigate("/login")}>Sign in now</Button>
              </div>
            ) : (
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                {registerMutation.error && (
                  <Alert variant="destructive">
                    <AlertCircle className="h-4 w-4" />
                    <AlertDescription>{registerMutation.error.message}</AlertDescription>
                  </Alert>
                )}

                <div className="space-y-1.5">
                  <Label htmlFor="name">Full name</Label>
                  <Input id="name" placeholder="John Smith" {...register("name")} />
                  {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="email">Email address</Label>
                  <Input id="email" type="email" placeholder="you@company.com" {...register("email")} />
                  {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="password">Password</Label>
                  <Input id="password" type="password" placeholder="Min. 8 characters" {...register("password")} />
                  {errors.password && <p className="text-xs text-destructive">{errors.password.message}</p>}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="confirmPassword">Confirm password</Label>
                  <Input id="confirmPassword" type="password" placeholder="Repeat your password" {...register("confirmPassword")} />
                  {errors.confirmPassword && <p className="text-xs text-destructive">{errors.confirmPassword.message}</p>}
                </div>

                <Button type="submit" className="w-full" disabled={isSubmitting || registerMutation.isPending}>
                  {(isSubmitting || registerMutation.isPending) ? (
                    <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Creating account...</>
                  ) : "Create account"}
                </Button>
              </form>
            )}

            {!success && (
              <div className="mt-6 pt-6 border-t text-center">
                <p className="text-xs text-muted-foreground">
                  Already have an account?{" "}
                  <a href="/login" className="text-primary hover:underline font-medium">Sign in</a>
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
      </div>
    </div>
  );
}
