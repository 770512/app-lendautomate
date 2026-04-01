import { useState } from "react";
import { useLocation } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import {
  Building2, User, Users, DollarSign, FileText, ChevronRight, ChevronLeft,
  CheckCircle2, Loader2, Calculator
} from "lucide-react"
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;
import { useLocalAuth } from "@/contexts/AuthContext";
import { AIScoreDisplay } from "@/components/AIScoreDisplay";
import { PageHelpButton } from "@/components/PageHelpButton";

const STEPS = [
  { id: 1, title: "Borrower", description: "Borrower information", icon: User },
  { id: 2, title: "Property", description: "Property details", icon: Building2 },
  { id: 3, title: "Loan Terms", description: "Loan structure", icon: DollarSign },
  { id: 4, title: "Review", description: "Confirm & create", icon: FileText },
];

const schema = z.object({
  borrowerFirstName: z.string().min(1, "First name is required"),
  borrowerLastName: z.string().min(1, "Last name is required"),
  borrowerEmail: z.string().email("Invalid email").optional().or(z.literal("")),
  borrowerPhone: z.string().optional(),
  borrowerCompany: z.string().optional(),
  coBorrowerName: z.string().optional(),
  propertyAddress: z.string().optional(),
  propertyCity: z.string().optional(),
  propertyState: z.string().optional(),
  propertyZip: z.string().optional(),
  propertyType: z.string().optional(),
  propertyValue: z.string().optional(),
  productType: z.string().min(1, "Product type is required"),
  loanPurpose: z.string().optional(),
  loanAmount: z.string().min(1, "Loan amount is required"),
  interestRate: z.string().optional(),
  termMonths: z.coerce.number().int().positive().optional(),
  ltv: z.string().optional(),
  arv: z.string().optional(),
  originationFeePercent: z.string().optional(),
  processingFee: z.string().optional(),
  paymentType: z.enum(["interest_only", "amortizing", "balloon"]).optional(),
  prepaymentPenalty: z.boolean().optional(),
  currency: z.enum(["USD", "CAD"]).optional(),
  constructionBudget: z.string().optional(),
  rehabBudget: z.string().optional(),
  creditScore: z.coerce.number().int().min(300).max(850).optional(),
  targetCloseDate: z.string().optional(),
  seedDefaults: z.boolean().optional(),
});

type FormData = z.infer<typeof schema>;

const PRODUCT_DEFAULTS: Record<string, { rate: string; term: number; paymentType: "interest_only" | "amortizing" | "balloon" }> = {
  bridge:       { rate: "10.00", term: 12,  paymentType: "interest_only" },
  construction: { rate: "11.00", term: 18,  paymentType: "interest_only" },
  rehab:        { rate: "11.50", term: 12,  paymentType: "interest_only" },
  commercial:   { rate: "9.50",  term: 60,  paymentType: "amortizing"    },
};

const US_STATES = ["AL","AK","AZ","AR","CA","CO","CT","DE","FL","GA","HI","ID","IL","IN","IA","KS","KY","LA","ME","MD","MA","MI","MN","MS","MO","MT","NE","NV","NH","NJ","NM","NY","NC","ND","OH","OK","OR","PA","RI","SC","SD","TN","TX","UT","VT","VA","WA","WV","WI","WY"];

export default function DealCreate() {
  const helpTemplate = useHelpTemplate('deals');
  const [, navigate] = useLocation();
  const [step, setStep] = useState(1);
  const [borrowerId, setBorrowerId] = useState<string | null>(null);

  const { register, handleSubmit, watch, setValue, getValues, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema) as any,
    defaultValues: {
      productType: "bridge",
      paymentType: "interest_only",
      currency: "USD",
      prepaymentPenalty: false,
      seedDefaults: true,
      interestRate: "10.00",
      termMonths: 12,
    },
  });

  const { localUser } = useLocalAuth();
  const tenantId = localUser?.tenantId ?? 1;
  const { data: customProducts } = trpc.loanProducts.list.useQuery({ tenantId });
  const { data: staffList = [] } = trpc.deals.getStaff.useQuery();
  const [assignedLO, setAssignedLO] = useState<number | undefined>(undefined);
  const [assignedUW, setAssignedUW] = useState<number | undefined>(undefined);
  const [assignedBroker, setAssignedBroker] = useState<number | undefined>(undefined);
  const { data: brokersData } = trpc.broker.listBrokers.useQuery({ page: 1, limit: 100, status: "active" });
  const brokerList = (brokersData?.data ?? []) as any[];
  const createDeal = trpc.deals.create.useMutation({
    onSuccess: (data) => {
      toast.success(`Deal created! Loan #${data.loanNumber}`);
      navigate(`/deals/${data.dealId}`);
    },
    onError: (err) => toast.error(err.message),
  });

  const productType = watch("productType");
  const loanAmount = watch("loanAmount");
  const propertyValue = watch("propertyValue");
  const { data: feeDefaultsList } = trpc.productFeeDefaults.list.useQuery(
    { productCode: productType },
    { enabled: !!productType }
  );
  const feeDefaultCount = (feeDefaultsList ?? []).length;
  const interestRate = watch("interestRate");
  const termMonths = watch("termMonths");
  const paymentType = watch("paymentType");
  const seedDefaults = watch("seedDefaults");

  // Auto-fill defaults when product type changes
  const handleProductChange = (val: string) => {
    setValue("productType", val as any);
    const defaults = PRODUCT_DEFAULTS[val];
    if (defaults) {
      setValue("interestRate", defaults.rate);
      setValue("termMonths", defaults.term);
      setValue("paymentType", defaults.paymentType);
    }
  };

  // Live LTV calculation
  const computedLtv = loanAmount && propertyValue
    ? ((parseFloat(loanAmount) / parseFloat(propertyValue)) * 100).toFixed(2)
    : null;

  // Monthly payment estimate
  const monthlyPayment = (() => {
    const p = parseFloat(loanAmount || "0");
    const r = parseFloat(interestRate || "0") / 100 / 12;
    const n = termMonths || 12;
    if (!p || !r) return null;
    if (paymentType === "interest_only") return (p * r).toFixed(2);
    if (paymentType === "amortizing" && r > 0) {
      return ((p * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1)).toFixed(2);
    }
    return null;
  })();

  const onSubmit = (data: FormData) => {
    if (computedLtv) data.ltv = computedLtv;
    createDeal.mutate({ ...data, assignedLO, assignedUW, assignedBroker } as any);
  };

  const handleCreateDeal = () => {
    const data = getValues();
    if (!data.borrowerFirstName || !data.borrowerLastName) {
      toast.error("Borrower first and last name are required");
      setStep(1);
      return;
    }
    if (!data.loanAmount) {
      toast.error("Loan amount is required");
      setStep(3);
      return;
    }
    if (computedLtv) data.ltv = computedLtv;
    // Sanitize empty string fields to undefined to avoid type errors
    const sanitized = Object.fromEntries(
      Object.entries(data).map(([k, v]) => [k, v === '' ? undefined : v])
    ) as FormData;
    createDeal.mutate({ ...sanitized, assignedLO, assignedUW, assignedBroker } as any);
  };

  const nextStep = () => setStep(s => Math.min(s + 1, 4));
  const prevStep = () => setStep(s => Math.max(s - 1, 1));

  return (
    <div className="max-w-3xl mx-auto py-8 px-4">{/* Header */}
      <div className="mb-8">
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-2xl font-bold text-foreground">New Loan Application</h1>
          <PageHelpButton />
        </div>
        <p className="text-muted-foreground mt-1">Create a new deal and origination workspace</p>
      </div>

      {/* Step Indicator */}
      <div className="flex items-center mb-8">
        {STEPS.map((s, idx) => {
          const Icon = s.icon;
          const isActive = step === s.id;
          const isDone = step > s.id;
          return (
            <div key={s.id} className="flex items-center flex-1">
              <div className="flex flex-col items-center">
                <div className={`w-10 h-10 rounded-full flex items-center justify-center border-2 transition-colors ${
                  isDone ? "bg-primary border-primary text-primary-foreground"
                  : isActive ? "border-primary text-primary bg-primary/10"
                  : "border-muted text-muted-foreground"
                }`}>
                  {isDone ? <CheckCircle2 className="w-5 h-5" /> : <Icon className="w-5 h-5" />}
                </div>
                <span className={`text-xs mt-1 font-medium ${isActive ? "text-primary" : isDone ? "text-primary" : "text-muted-foreground"}`}>
                  {s.title}
                </span>
              </div>
              {idx < STEPS.length - 1 && (
                <div className={`flex-1 h-0.5 mx-2 mb-4 ${isDone ? "bg-primary" : "bg-muted"}`} />
              )}
            </div>
          );
        })}
      </div>

        <form onSubmit={handleSubmit(onSubmit as any)}>
        {/* Step 1: Borrower */}
        {step === 1 && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><User className="w-5 h-5 text-primary" /> Borrower Information</CardTitle>
              <CardDescription>Primary borrower and co-borrower details</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>First Name *</Label>
                  <Input {...register("borrowerFirstName")} placeholder="John" className="mt-1" />
                  {errors.borrowerFirstName && <p className="text-destructive text-xs mt-1">{errors.borrowerFirstName.message}</p>}
                </div>
                <div>
                  <Label>Last Name *</Label>
                  <Input {...register("borrowerLastName")} placeholder="Smith" className="mt-1" />
                  {errors.borrowerLastName && <p className="text-destructive text-xs mt-1">{errors.borrowerLastName.message}</p>}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Email</Label>
                  <Input {...register("borrowerEmail")} type="email" placeholder="john@example.com" className="mt-1" />
                  {errors.borrowerEmail && <p className="text-destructive text-xs mt-1">{errors.borrowerEmail.message}</p>}
                </div>
                <div>
                  <Label>Phone</Label>
                  <Input {...register("borrowerPhone")} placeholder="+1 (555) 000-0000" className="mt-1" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Company / Entity</Label>
                  <Input {...register("borrowerCompany")} placeholder="ABC Holdings LLC" className="mt-1" />
                </div>
                <div>
                  <Label>Credit Score</Label>
                  <Input {...register("creditScore")} type="number" placeholder="720" min={300} max={850} className="mt-1" />
                </div>
              </div>
              <div>
                <Label>Co-Borrower Name</Label>
                <Input {...register("coBorrowerName")} placeholder="Jane Smith" className="mt-1" />
              </div>
            </CardContent>
          </Card>
        )}

        {/* Step 2: Property */}
        {step === 2 && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Building2 className="w-5 h-5 text-primary" /> Property Details</CardTitle>
              <CardDescription>Subject property information</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label>Property Address</Label>
                <Input {...register("propertyAddress")} placeholder="123 Main Street" className="mt-1" />
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div className="col-span-1">
                  <Label>City</Label>
                  <Input {...register("propertyCity")} placeholder="Los Angeles" className="mt-1" />
                </div>
                <div>
                  <Label>State</Label>
                  <Select onValueChange={v => setValue("propertyState", v)}>
                    <SelectTrigger className="mt-1"><SelectValue placeholder="State" /></SelectTrigger>
                    <SelectContent>
                      {US_STATES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>ZIP</Label>
                  <Input {...register("propertyZip")} placeholder="90001" className="mt-1" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Property Type</Label>
                  <Select onValueChange={v => setValue("propertyType", v)}>
                    <SelectTrigger className="mt-1"><SelectValue placeholder="Select type" /></SelectTrigger>
                    <SelectContent>
                      {["Single Family", "Multi-Family (2-4)", "Multi-Family (5+)", "Condo", "Townhouse", "Commercial", "Mixed Use", "Land", "Industrial", "Retail", "Office"].map(t => (
                        <SelectItem key={t} value={t}>{t}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Estimated Property Value ($)</Label>
                  <Input {...register("propertyValue")} type="number" placeholder="500000" className="mt-1" />
                </div>
              </div>
              {productType === "construction" && (
                <div>
                  <Label>Construction Budget ($)</Label>
                  <Input {...register("constructionBudget")} type="number" placeholder="150000" className="mt-1" />
                </div>
              )}
              {productType === "rehab" && (
                <div>
                  <Label>Rehab Budget ($)</Label>
                  <Input {...register("rehabBudget")} type="number" placeholder="75000" className="mt-1" />
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Step 3: Loan Terms */}
        {step === 3 && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><DollarSign className="w-5 h-5 text-primary" /> Loan Terms</CardTitle>
              <CardDescription>Loan structure and pricing</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Product Type *</Label>
                  <Select value={productType} onValueChange={handleProductChange}>
                    <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="bridge">Bridge Loan</SelectItem>
                      <SelectItem value="construction">Construction Loan</SelectItem>
                      <SelectItem value="rehab">Rehab Loan</SelectItem>
                      <SelectItem value="commercial">Commercial Loan</SelectItem>
                      {(customProducts ?? []).filter(p => p.isEnabled).map(p => (
                        <SelectItem key={p.code} value={p.code}>{p.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Loan Purpose</Label>
                  <Select onValueChange={v => setValue("loanPurpose", v)}>
                    <SelectTrigger className="mt-1"><SelectValue placeholder="Select purpose" /></SelectTrigger>
                    <SelectContent>
                      {["Purchase", "Refinance", "Cash-Out Refinance", "Construction", "Bridge", "Fix & Flip"].map(p => (
                        <SelectItem key={p} value={p}>{p}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Loan Amount ($) *</Label>
                  <Input {...register("loanAmount")} type="number" placeholder="350000" className="mt-1" />
                  {errors.loanAmount && <p className="text-destructive text-xs mt-1">{errors.loanAmount.message}</p>}
                </div>
                <div>
                  <Label>Interest Rate (%)</Label>
                  <Input {...register("interestRate")} type="number" step="0.25" placeholder="10.00" className="mt-1" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Term (Months)</Label>
                  <Input {...register("termMonths")} type="number" placeholder="12" className="mt-1" />
                </div>
                <div>
                  <Label>Payment Type</Label>
                  <Select value={paymentType} onValueChange={v => setValue("paymentType", v as any)}>
                    <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="interest_only">Interest Only</SelectItem>
                      <SelectItem value="amortizing">Amortizing</SelectItem>
                      <SelectItem value="balloon">Balloon</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Origination Fee (%)</Label>
                  <Input {...register("originationFeePercent")} type="number" step="0.25" placeholder="2.00" className="mt-1" />
                </div>
                <div>
                  <Label>Processing Fee ($)</Label>
                  <Input {...register("processingFee")} type="number" placeholder="995" className="mt-1" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Target Close Date</Label>
                  <Input {...register("targetCloseDate")} type="date" className="mt-1" />
                </div>
                <div>
                  <Label>Currency</Label>
                  <Select value={watch("currency")} onValueChange={v => setValue("currency", v as any)}>
                    <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="USD">USD — US Dollar</SelectItem>
                      <SelectItem value="CAD">CAD — Canadian Dollar</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Live Calculations */}
              {(computedLtv || monthlyPayment) && (
                <div className="bg-muted/50 rounded-lg p-4 mt-2">
                  <div className="flex items-center gap-2 mb-3">
                    <Calculator className="w-4 h-4 text-primary" />
                    <span className="text-sm font-semibold">Live Calculations</span>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    {computedLtv && (
                      <div>
                        <p className="text-xs text-muted-foreground">Loan-to-Value (LTV)</p>
                        <p className={`text-lg font-bold ${parseFloat(computedLtv) > 75 ? "text-destructive" : "text-green-600"}`}>
                          {computedLtv}%
                        </p>
                      </div>
                    )}
                    {monthlyPayment && (
                      <div>
                        <p className="text-xs text-muted-foreground">Est. Monthly Payment</p>
                        <p className="text-lg font-bold text-primary">
                          ${parseFloat(monthlyPayment).toLocaleString()}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Team Assignment */}
              {staffList.length > 0 && (
                <div className="grid grid-cols-2 gap-4 pt-2">
                  <div>
                    <Label className="flex items-center gap-1.5"><Users className="w-3.5 h-3.5" /> Assign Loan Officer</Label>
                    <Select value={assignedLO ? String(assignedLO) : "unassigned"} onValueChange={v => setAssignedLO(v === "unassigned" ? undefined : Number(v))}>
                      <SelectTrigger className="mt-1"><SelectValue placeholder="Select LO" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="unassigned">— Unassigned —</SelectItem>
                        {staffList.map(u => (
                          <SelectItem key={u.id} value={String(u.id)}>
                            {u.name || u.email}
                            {u.role === "admin" && <span className="ml-1 text-xs text-muted-foreground">(Admin)</span>}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label className="flex items-center gap-1.5"><Users className="w-3.5 h-3.5" /> Assign Underwriter</Label>
                    <Select value={assignedUW ? String(assignedUW) : "unassigned"} onValueChange={v => setAssignedUW(v === "unassigned" ? undefined : Number(v))}>
                      <SelectTrigger className="mt-1"><SelectValue placeholder="Select UW" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="unassigned">— Unassigned —</SelectItem>
                        {staffList.map(u => (
                          <SelectItem key={u.id} value={String(u.id)}>
                            {u.name || u.email}
                            {u.role === "admin" && <span className="ml-1 text-xs text-muted-foreground">(Admin)</span>}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              )}

              {/* Broker Assignment */}
              {brokerList.length > 0 && (
                <div className="pt-1">
                  <Label className="flex items-center gap-1.5"><Users className="w-3.5 h-3.5" /> Assign Broker <span className="text-xs text-muted-foreground font-normal">(optional)</span></Label>
                  <Select value={assignedBroker ? String(assignedBroker) : "none"} onValueChange={v => setAssignedBroker(v === "none" ? undefined : Number(v))}>
                    <SelectTrigger className="mt-1 max-w-xs"><SelectValue placeholder="No broker" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">— No broker —</SelectItem>
                      {brokerList.map((b: any) => (
                        <SelectItem key={b.id} value={String(b.id)}>
                          {b.firstName} {b.lastName}
                          {b.brokerageName && <span className="ml-1 text-xs text-muted-foreground">({b.brokerageName})</span>}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
              <div className="flex items-center gap-3 pt-2">
                <Switch
                  checked={seedDefaults ?? true}
                  onCheckedChange={v => setValue("seedDefaults", v)}
                />
                <div>
                  <p className="text-sm font-medium">Auto-seed document checklist & conditions</p>
                  <p className="text-xs text-muted-foreground">Pre-populate standard documents and conditions for {productType} loans</p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Step 4: Review */}
        {step === 4 && (
          <div className="space-y-6">
            {/* AI Score Display */}
            {borrowerId && (
              <AIScoreDisplay
                borrowerId={borrowerId}
                loanAmount={parseFloat(watch("loanAmount") || "0")}
                loanTerm={watch("termMonths") || 12}
                loanType={watch("productType") || "bridge"}
                propertyValue={watch("propertyValue") ? parseFloat(watch("propertyValue")) : undefined}
              />
            )}
            
            <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><FileText className="w-5 h-5 text-primary" /> Review & Create</CardTitle>
              <CardDescription>Confirm loan details before creating the workspace</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-6">
                <div>
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Borrower</p>
                  <p className="font-medium">{watch("borrowerFirstName")} {watch("borrowerLastName")}</p>
                  {watch("borrowerEmail") && <p className="text-sm text-muted-foreground">{watch("borrowerEmail")}</p>}
                  {watch("borrowerCompany") && <p className="text-sm text-muted-foreground">{watch("borrowerCompany")}</p>}
                </div>
                <div>
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Property</p>
                  {watch("propertyAddress") ? (
                    <>
                      <p className="font-medium">{watch("propertyAddress")}</p>
                      <p className="text-sm text-muted-foreground">{watch("propertyCity")}, {watch("propertyState")} {watch("propertyZip")}</p>
                    </>
                  ) : <p className="text-sm text-muted-foreground">Not specified</p>}
                </div>
              </div>
              <Separator />
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1">Product</p>
                  <Badge variant="outline" className="capitalize">{watch("productType")}</Badge>
                </div>
                <div>
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1">Loan Amount</p>
                  <p className="font-semibold text-primary">${parseFloat(watch("loanAmount") || "0").toLocaleString()}</p>
                </div>
                <div>
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1">Rate / Term</p>
                  <p className="font-medium">{watch("interestRate")}% / {watch("termMonths")} mo</p>
                </div>
              </div>
              {computedLtv && (
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1">LTV</p>
                    <p className={`font-semibold ${parseFloat(computedLtv) > 75 ? "text-destructive" : "text-green-600"}`}>{computedLtv}%</p>
                  </div>
                  {monthlyPayment && (
                    <div>
                      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1">Monthly Payment</p>
                      <p className="font-medium">${parseFloat(monthlyPayment).toLocaleString()}</p>
                    </div>
                  )}
                </div>
              )}
              <Separator />
              <div className="flex items-center gap-2 text-sm">
                {seedDefaults ? (
                  <><CheckCircle2 className="w-4 h-4 text-green-500" /> Standard document checklist and conditions will be auto-created</>
                ) : (
                  <span className="text-muted-foreground">Document checklist and conditions will not be auto-created</span>
                )}
              </div>
              {seedDefaults && feeDefaultCount > 0 && (
                <div className="flex items-center gap-2 text-sm">
                  <Calculator className="w-4 h-4 text-blue-500" />
                  <span className="text-blue-700">
                    <strong>{feeDefaultCount} fee default{feeDefaultCount !== 1 ? "s" : ""}</strong> will be seeded from the <span className="capitalize">{productType}</span> product template
                    {loanAmount ? (
                      <> — estimated total: <strong>${(feeDefaultsList ?? []).reduce((sum, fd) => {
                        const loan = parseFloat(loanAmount) || 0;
                        return sum + (fd.feeType === "percent" ? (loan * parseFloat(String(fd.feeValue))) / 100 : parseFloat(String(fd.feeValue)));
                      }, 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong></>
                    ) : null}
                  </span>
                </div>
              )}
              {seedDefaults && feeDefaultCount === 0 && (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Calculator className="w-4 h-4" />
                  No fee defaults configured for the <span className="capitalize ml-1">{productType}</span> product — fees can be added manually after creation.
                   </div>
              )}
            </CardContent>
          </Card>
          </div>
        )}

        {/* Navigation Buttons */}
        <div className="flex justify-between mt-6">
          <div>
            {step > 1 && (
              <Button type="button" variant="outline" onClick={prevStep}>
                <ChevronLeft className="w-4 h-4 mr-1" /> Back
              </Button>
            )}
          </div>
          <div className="flex gap-3">
            <Button type="button" variant="ghost" onClick={() => navigate("/deals")}>Cancel</Button>
            {step < 4 ? (
              <Button type="button" onClick={nextStep}>
                Next <ChevronRight className="w-4 h-4 ml-1" />
              </Button>
            ) : (
              <Button type="button" onClick={handleCreateDeal} disabled={createDeal.isPending}>
                {createDeal.isPending ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Creating...</> : "Create Deal"}
              </Button>
            )}
          </div>
        </div>
      </form>
    </div>
  );
}
