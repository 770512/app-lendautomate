/**
 * PublicIntakeForm.tsx — Sprint 77 + Sprint 78-R
 *
 * Public-facing intake form page for unauthenticated borrowers.
 * Accessible at /forms/:token (token-based) OR /apply/:slug (slug-based).
 *
 * Sprint 78-R: Added /apply/:slug route support via getPublicFormBySlug.
 *
 * Uses:
 *   - trpc.intakeForms.getPublicForm (publicProcedure) to load form by token
 *   - trpc.intakeForms.getPublicFormBySlug (publicProcedure) to load form by slug
 *   - trpc.intakeForms.submitPublicForm (publicProcedure) to submit answers
 *
 * On successful submission, shows the form's successMessage or a default thank-you.
 */
import { useState } from "react";
import { useRoute } from "wouter";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { CheckCircle2, Loader2 } from "lucide-react";

// ── PublicIntakeForm component ────────────────────────────────────────────────
export default function PublicIntakeForm() {
  // Sprint 78-R: support both /forms/:token and /apply/:slug
  const [, tokenParams] = useRoute("/forms/:token");
  const [, slugParams] = useRoute("/apply/:slug");
  const token = tokenParams?.token ?? "";
  const formSlug = slugParams?.slug ?? "";

  // Form answer state: fieldId (string) → value (string)
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);

  // Load form by token (Sprint 77)
  const tokenQuery = trpc.intakeForms.getPublicForm.useQuery(
    { token },
    { enabled: !!token }
  );

  // Sprint 78-R: Load form by slug via getPublicFormBySlug
  const slugQuery = trpc.intakeForms.getPublicFormBySlug.useQuery(
    { slug: formSlug },
    { enabled: !!formSlug && !token }
  );

  const { data: formData, isLoading, error } = token ? tokenQuery : slugQuery;

  // Submit answers via submitPublicForm (publicProcedure — no auth)
  const submitPublicForm = trpc.intakeForms.submitPublicForm.useMutation({
    onSuccess: () => setSubmitted(true),
    onError: (e) => alert(e.message),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedToken = token || (formData as any)?.publicToken || "";
    submitPublicForm.mutate({ token: resolvedToken, answers, slug: formSlug || undefined });
  };

  const setAnswer = (fieldId: number, value: string) => {
    setAnswers((prev) => ({ ...prev, [String(fieldId)]: value }));
  };

  // ── Render states ─────────────────────────────────────────────────────────────
  if (!token && !formSlug) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <p className="text-muted-foreground">Invalid form link.</p>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (error || !formData) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <p className="text-destructive">Form not found or no longer available.</p>
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <Card className="w-full max-w-md text-center">
          <CardContent className="pt-8 pb-8 space-y-4">
            <CheckCircle2 className="h-12 w-12 text-green-500 mx-auto" />
            <h2 className="text-xl font-semibold">Thank you!</h2>
            <p className="text-muted-foreground">
              {formData.successMessage ?? "Your application has been submitted. We'll be in touch soon."}
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const fields = formData.fields ?? [];
  // Sprint 82: Extract branding from API response
  const logoUrl = (formData as any).logoUrl as string | null;
  const brandColor = (formData as any).brandColor as string | null;

  return (
    <div
      className="min-h-screen flex items-start justify-center p-4 pt-12"
      style={{ background: brandColor ? `${brandColor}10` : undefined }}
    >
      <Card className="w-full max-w-lg">
        <CardHeader>
          {/* Sprint 82: Show tenant logo when available */}
          {logoUrl && (
            <div className="mb-3 flex justify-center">
              <img
                src={logoUrl}
                alt="Lender logo"
                className="h-12 object-contain"
                style={{ maxWidth: "160px" }}
              />
            </div>
          )}
          <CardTitle
            className="text-2xl"
            style={brandColor ? { color: brandColor } : undefined}
          >
            {formData.title}
          </CardTitle>
          {formData.description && (
            <CardDescription>{formData.description}</CardDescription>
          )}
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-5">
            {fields.map((field) => {
              const fieldId = field.id;
              const value = answers[String(fieldId)] ?? "";
              const parsedOptions: string[] = field.options
                ? (() => { try { return JSON.parse(field.options); } catch { return []; } })()
                : [];

              return (
                <div key={fieldId} className="space-y-1.5">
                  <Label htmlFor={`field-${fieldId}`}>
                    {field.label}
                    {field.required && <span className="text-destructive ml-1">*</span>}
                  </Label>
                  {field.helpText && (
                    <p className="text-xs text-muted-foreground">{field.helpText}</p>
                  )}

                  {/* Render input based on fieldType */}
                  {field.fieldType === "textarea" ? (
                    <Textarea
                      id={`field-${fieldId}`}
                      placeholder={field.placeholder ?? ""}
                      value={value}
                      onChange={(e) => setAnswer(fieldId, e.target.value)}
                      required={field.required}
                    />
                  ) : field.fieldType === "select" ? (
                    <Select
                      value={value}
                      onValueChange={(v) => setAnswer(fieldId, v)}
                      required={field.required}
                    >
                      <SelectTrigger id={`field-${fieldId}`}>
                        <SelectValue placeholder={field.placeholder ?? "Select…"} />
                      </SelectTrigger>
                      <SelectContent>
                        {parsedOptions.map((opt) => (
                          <SelectItem key={opt} value={opt}>{opt}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ) : field.fieldType === "checkbox" ? (
                    <div className="flex items-center gap-2">
                      <Checkbox
                        id={`field-${fieldId}`}
                        checked={value === "true"}
                        onCheckedChange={(checked) => setAnswer(fieldId, checked ? "true" : "false")}
                      />
                      <Label htmlFor={`field-${fieldId}`} className="font-normal">
                        {field.placeholder ?? field.label}
                      </Label>
                    </div>
                  ) : field.fieldType === "file" ? (
                    <Input
                      id={`field-${fieldId}`}
                      type="file"
                      accept="*/*"
                      required={field.required}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) setAnswer(fieldId, file.name);
                      }}
                    />
                  ) : (
                    <Input
                      id={`field-${fieldId}`}
                      type={field.fieldType === "email" ? "email"
                        : field.fieldType === "phone" ? "tel"
                        : field.fieldType === "number" ? "number"
                        : field.fieldType === "date" ? "date"
                        : "text"}
                      placeholder={field.placeholder ?? ""}
                      value={value}
                      onChange={(e) => setAnswer(fieldId, e.target.value)}
                      required={field.required}
                    />
                  )}
                </div>
              );
            })}

            <Button
              type="submit"
              className="w-full"
              style={brandColor ? { backgroundColor: brandColor, borderColor: brandColor } : undefined}
              disabled={submitPublicForm.isPending}
            >
              {submitPublicForm.isPending ? (
                <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Submitting…</>
              ) : (
                formData.submitButtonLabel ?? "Submit Application"
              )}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
