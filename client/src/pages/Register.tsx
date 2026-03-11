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
import { Building2, AlertCircle, Loader2, CheckCircle2 } from "lucide-react"
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;

const registerSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  email: z.string().email("Enter a valid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  confirmPassword: z.string(),
}).refine((d) => d.password === d.confirmPassword, { message: "Passwords do not match", path: ["confirmPassword"] });

type RegisterForm = z.infer<typeof registerSchema>;

export default function Register() {
  const helpTemplate = useHelpTemplate('auth');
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
    <div className="min-h-screen bg-gradient-to-br from-[oklch(0.18_0.04_240)] via-[oklch(0.22_0.05_240)] to-[oklch(0.28_0.07_240)] flex items-center justify-center p-4">
      {helpTemplate && <HelpSection {...helpTemplate} />}
      <div className="absolute inset-0 opacity-5 pointer-events-none"
        style={{ backgroundImage: "radial-gradient(circle at 2px 2px, white 1px, transparent 0)", backgroundSize: "40px 40px" }} />

      <div className="w-full max-w-md relative z-10">
        <div className="text-center mb-8">
          <img
            src="https://files.manuscdn.com/user_upload_by_module/session_file/310519663269621235/kWbkvqGOPjUUPbrf.png"
            alt="LendAutomate"
            className="h-16 w-auto object-contain mx-auto"
          />
        </div>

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
  );
}
