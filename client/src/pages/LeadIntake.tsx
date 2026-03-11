import { useState } from "react";
import { useForm, SubmitHandler } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { useLocation } from "wouter";
import {
  Building2, User, Phone, Mail, DollarSign, MapPin,
  TrendingUp, Tag, ChevronRight, ChevronLeft, CheckCircle2, Loader2
} from "lucide-react"
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;

const schema = z.object({
  firstName: z.string().min(1, "First name is required").max(100),
  lastName: z.string().min(1, "Last name is required").max(100),
  email: z.string().email("Invalid email address").optional().or(z.literal("")),
  phone: z.string().max(30).optional(),
  companyName: z.string().max(200).optional(),
  loanPurpose: z.string().optional(),
  productType: z.enum(["bridge", "construction", "rehab", "commercial"]).optional(),
  requestedAmount: z.string().optional(),
  propertyAddress: z.string().optional(),
  propertyType: z.string().optional(),
  propertyValue: z.string().optional(),
  creditScore: z.string().optional(),
  source: z.enum(["website", "referral", "broker", "direct", "social", "email_campaign", "phone", "other"]),
  referredBy: z.string().max(200).optional(),
  priority: z.enum(["low", "medium", "high", "urgent"]),
  notes: z.string().optional(),
});

type FormData = z.infer<typeof schema>;

const STEPS = [
  { id: 1, title: "Borrower Info", icon: User },
  { id: 2, title: "Loan Request", icon: DollarSign },
  { id: 3, title: "Property Details", icon: Building2 },
  { id: 4, title: "Lead Details", icon: Tag },
];

const PRODUCT_TYPES = [
  { value: "bridge", label: "Bridge Loan" },
  { value: "construction", label: "Construction Loan" },
  { value: "rehab", label: "Rehab Loan" },
  { value: "commercial", label: "Commercial Loan" },
];

const PROPERTY_TYPES = [
  "Single Family Residence (SFR)",
  "Multi-Family (2-4 units)",
  "Multi-Family (5+ units)",
  "Commercial",
  "Mixed-Use",
  "Land / Lot",
  "Industrial",
  "Retail",
  "Office",
  "Other",
];

const LOAN_PURPOSES = [
  "Purchase",
  "Refinance",
  "Cash-Out Refinance",
  "Construction",
  "Renovation / Rehab",
  "Bridge",
  "Other",
];

export default function LeadIntake() {
  const helpTemplate = useHelpTemplate('leads');
  const [step, setStep] = useState(1);
  const [submitted, setSubmitted] = useState(false);
  const [, navigate] = useLocation();

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
    trigger,
  } = useForm<FormData, unknown, FormData>({
    resolver: zodResolver(schema),
    defaultValues: { source: "direct", priority: "medium" },
  });

  const createLead = trpc.leads.create.useMutation({
    onSuccess: (data) => {
      setSubmitted(true);
      toast.success("Lead created successfully!");
    },
    onError: (err) => {
      toast.error(err.message || "Failed to create lead");
    },
  });

  const nextStep = async () => {
    const fieldsToValidate: (keyof FormData)[][] = [
      ["firstName", "lastName", "email", "phone"],
      ["loanPurpose", "productType", "requestedAmount"],
      ["propertyAddress", "propertyType", "propertyValue", "creditScore"],
      ["source", "priority"],
    ];
    const valid = await trigger(fieldsToValidate[step - 1]);
    if (valid) setStep((s) => Math.min(s + 1, 4));
  };

  const onSubmit: SubmitHandler<FormData> = (data) => {
    createLead.mutate({
      firstName: data.firstName,
      lastName: data.lastName,
      email: data.email || undefined,
      phone: data.phone || undefined,
      companyName: data.companyName || undefined,
      loanPurpose: data.loanPurpose || undefined,
      productType: data.productType,
      requestedAmount: data.requestedAmount ? parseFloat(data.requestedAmount) : undefined,
      propertyAddress: data.propertyAddress || undefined,
      propertyType: data.propertyType || undefined,
      propertyValue: data.propertyValue ? parseFloat(data.propertyValue) : undefined,
      creditScore: data.creditScore ? parseInt(data.creditScore) : undefined,
      source: data.source,
      referredBy: data.referredBy || undefined,
      priority: data.priority,
      notes: data.notes || undefined,
    });
  };

  if (submitted) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-6">
        {helpTemplate && <HelpSection {...helpTemplate} />}
      <Card className="max-w-md w-full text-center shadow-lg">
          <CardContent className="pt-10 pb-8 px-8">
            <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <CheckCircle2 className="w-8 h-8 text-green-600" />
            </div>
            <h2 className="text-2xl font-bold text-foreground mb-2">Lead Created!</h2>
            <p className="text-muted-foreground mb-6">
              The lead has been added to your pipeline and is ready for follow-up.
            </p>
            <div className="flex gap-3 justify-center">
              <Button variant="outline" onClick={() => { setSubmitted(false); setStep(1); }}>
                Add Another Lead
              </Button>
              <Button onClick={() => navigate("/leads")}>
                View All Leads
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="border-b bg-card px-6 py-4">
        <div className="max-w-3xl mx-auto flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-foreground">New Lead</h1>
            <p className="text-sm text-muted-foreground">Add a new borrower lead to your pipeline</p>
          </div>
          <Button variant="ghost" onClick={() => navigate("/leads")}>Cancel</Button>
        </div>
      </div>

      {/* Step Progress */}
      <div className="border-b bg-card/50 px-6 py-4">
        <div className="max-w-3xl mx-auto">
          <div className="flex items-center gap-2">
            {STEPS.map((s, idx) => {
              const Icon = s.icon;
              const isActive = s.id === step;
              const isDone = s.id < step;
              return (
                <div key={s.id} className="flex items-center gap-2 flex-1">
                  <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-medium transition-all
                    ${isActive ? "bg-primary text-primary-foreground" : isDone ? "bg-green-100 text-green-700" : "bg-muted text-muted-foreground"}`}>
                    <Icon className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">{s.title}</span>
                    <span className="sm:hidden">{s.id}</span>
                  </div>
                  {idx < STEPS.length - 1 && (
                    <div className={`flex-1 h-0.5 ${isDone ? "bg-green-300" : "bg-border"}`} />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Form */}
      <div className="max-w-3xl mx-auto px-6 py-8">
        <form onSubmit={handleSubmit(onSubmit)}>
          {/* Step 1: Borrower Info */}
          {step === 1 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <User className="w-5 h-5 text-primary" />
                  Borrower Information
                </CardTitle>
                <CardDescription>Enter the borrower's contact details</CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="firstName">First Name <span className="text-destructive">*</span></Label>
                    <Input id="firstName" placeholder="John" {...register("firstName")} />
                    {errors.firstName && <p className="text-xs text-destructive">{errors.firstName.message}</p>}
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="lastName">Last Name <span className="text-destructive">*</span></Label>
                    <Input id="lastName" placeholder="Smith" {...register("lastName")} />
                    {errors.lastName && <p className="text-xs text-destructive">{errors.lastName.message}</p>}
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="email">
                    <Mail className="w-3.5 h-3.5 inline mr-1" />
                    Email Address
                  </Label>
                  <Input id="email" type="email" placeholder="john@example.com" {...register("email")} />
                  {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="phone">
                    <Phone className="w-3.5 h-3.5 inline mr-1" />
                    Phone Number
                  </Label>
                  <Input id="phone" placeholder="+1 (555) 000-0000" {...register("phone")} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="companyName">
                    <Building2 className="w-3.5 h-3.5 inline mr-1" />
                    Company / Entity Name
                  </Label>
                  <Input id="companyName" placeholder="ABC Holdings LLC" {...register("companyName")} />
                </div>
              </CardContent>
            </Card>
          )}

          {/* Step 2: Loan Request */}
          {step === 2 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <DollarSign className="w-5 h-5 text-primary" />
                  Loan Request
                </CardTitle>
                <CardDescription>Details about the loan being requested</CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="space-y-1.5">
                  <Label>Loan Purpose</Label>
                  <Select onValueChange={(v) => setValue("loanPurpose", v)}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select loan purpose" />
                    </SelectTrigger>
                    <SelectContent>
                      {LOAN_PURPOSES.map((p) => (
                        <SelectItem key={p} value={p}>{p}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Loan Product</Label>
                  <Select onValueChange={(v) => setValue("productType", v as any)}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select product type" />
                    </SelectTrigger>
                    <SelectContent>
                      {PRODUCT_TYPES.map((p) => (
                        <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="requestedAmount">
                    <DollarSign className="w-3.5 h-3.5 inline mr-1" />
                    Requested Loan Amount
                  </Label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">$</span>
                    <Input
                      id="requestedAmount"
                      type="number"
                      placeholder="500,000"
                      className="pl-7"
                      {...register("requestedAmount")}
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="creditScore">
                    <TrendingUp className="w-3.5 h-3.5 inline mr-1" />
                    Credit Score (FICO)
                  </Label>
                  <Input
                    id="creditScore"
                    type="number"
                    placeholder="720"
                    min={300}
                    max={850}
                    {...register("creditScore")}
                  />
                  {errors.creditScore && <p className="text-xs text-destructive">{errors.creditScore.message}</p>}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Step 3: Property Details */}
          {step === 3 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <MapPin className="w-5 h-5 text-primary" />
                  Property Details
                </CardTitle>
                <CardDescription>Information about the subject property</CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="space-y-1.5">
                  <Label htmlFor="propertyAddress">Property Address</Label>
                  <Input id="propertyAddress" placeholder="123 Main St, Los Angeles, CA 90001" {...register("propertyAddress")} />
                </div>
                <div className="space-y-1.5">
                  <Label>Property Type</Label>
                  <Select onValueChange={(v) => setValue("propertyType", v)}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select property type" />
                    </SelectTrigger>
                    <SelectContent>
                      {PROPERTY_TYPES.map((p) => (
                        <SelectItem key={p} value={p}>{p}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="propertyValue">Estimated Property Value</Label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">$</span>
                    <Input
                      id="propertyValue"
                      type="number"
                      placeholder="750,000"
                      className="pl-7"
                      {...register("propertyValue")}
                    />
                  </div>
                </div>
                {/* LTV Preview */}
                {watch("requestedAmount") && watch("propertyValue") && (
                  <div className="bg-muted/50 rounded-lg p-4 flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">Estimated LTV</span>
                    <Badge variant="outline" className="text-base font-semibold">
                      {((parseFloat(watch("requestedAmount") || "0") / parseFloat(watch("propertyValue") || "1")) * 100).toFixed(1)}%
                    </Badge>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Step 4: Lead Details */}
          {step === 4 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Tag className="w-5 h-5 text-primary" />
                  Lead Details
                </CardTitle>
                <CardDescription>Source, priority, and additional notes</CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label>Lead Source</Label>
                    <Select defaultValue="direct" onValueChange={(v) => setValue("source", v as any)}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {[
                          { value: "website", label: "Website" },
                          { value: "referral", label: "Referral" },
                          { value: "broker", label: "Broker" },
                          { value: "direct", label: "Direct" },
                          { value: "social", label: "Social Media" },
                          { value: "email_campaign", label: "Email Campaign" },
                          { value: "phone", label: "Phone" },
                          { value: "other", label: "Other" },
                        ].map((s) => (
                          <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Priority</Label>
                    <Select defaultValue="medium" onValueChange={(v) => setValue("priority", v as any)}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {[
                          { value: "low", label: "Low" },
                          { value: "medium", label: "Medium" },
                          { value: "high", label: "High" },
                          { value: "urgent", label: "Urgent" },
                        ].map((p) => (
                          <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="referredBy">Referred By</Label>
                  <Input id="referredBy" placeholder="Name of referral source" {...register("referredBy")} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="notes">Internal Notes</Label>
                  <Textarea
                    id="notes"
                    placeholder="Any additional context about this lead..."
                    rows={4}
                    {...register("notes")}
                  />
                </div>
              </CardContent>
            </Card>
          )}

          {/* Navigation */}
          <div className="flex items-center justify-between mt-6">
            <Button
              type="button"
              variant="outline"
              onClick={() => setStep((s) => Math.max(s - 1, 1))}
              disabled={step === 1}
            >
              <ChevronLeft className="w-4 h-4 mr-1" /> Back
            </Button>
            <span className="text-sm text-muted-foreground">Step {step} of {STEPS.length}</span>
            {step < 4 ? (
              <Button type="button" onClick={nextStep}>
                Next <ChevronRight className="w-4 h-4 ml-1" />
              </Button>
            ) : (
              <Button type="submit" disabled={createLead.isPending}>
                {createLead.isPending ? (
                  <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Creating...</>
                ) : (
                  <><CheckCircle2 className="w-4 h-4 mr-2" /> Create Lead</>
                )}
              </Button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
