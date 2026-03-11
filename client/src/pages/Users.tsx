import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { useLocalAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { PageHelpButton } from "@/components/PageHelpButton";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { UserPlus, Search, MoreVertical, Shield, UserX, RefreshCw, Loader2, Users as UsersIcon, ShieldCheck, ShieldOff, Mail, Send, Upload, CheckCircle, XCircle, Bell, BellOff, Download } from "lucide-react"
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";

const createUserSchema = z.object({
  name: z.string().min(1, "Name is required"),
  email: z.string().email("Valid email required"),
  password: z.string().min(8, "Min 8 characters"),
  phone: z.string().optional(),
  roleId: z.string().optional(),
});
type CreateUserForm = z.infer<typeof createUserSchema>;

const inviteUserSchema = z.object({
  name: z.string().min(1, "Name is required"),
  email: z.string().email("Valid email required"),
  role: z.enum(["user", "admin"]).default("user"),
});
type InviteUserForm = z.infer<typeof inviteUserSchema>;

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    active: "bg-green-100 text-green-800 border-green-200",
    inactive: "bg-gray-100 text-gray-600 border-gray-200",
    pending: "bg-yellow-100 text-yellow-800 border-yellow-200",
  };
  return <Badge variant="outline" className={`text-xs ${map[status] ?? ""}`}>{status}</Badge>;
}

function getInitials(name: string | null) {
  if (!name) return "?";
  return name.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2);
}

export default function Users() {
  const helpTemplate = useHelpTemplate('admin');
  const { localUser } = useLocalAuth();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [bulkInviteOpen, setBulkInviteOpen] = useState(false);
  const [csvText, setCsvText] = useState("");
  const [bulkResults, setBulkResults] = useState<{ email: string; status: "sent" | "skipped"; reason?: string }[] | null>(null);
  const [assignRoleOpen, setAssignRoleOpen] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState<number | null>(null);
  const [selectedRoleId, setSelectedRoleId] = useState<string>("");

  const tenantId = localUser?.tenantId ?? 1;

  const { data: usersData, isLoading, refetch } = trpc.users.list.useQuery(
    { page, limit: 20, search: search || undefined },
    { enabled: !!localUser }
  );

  const { data: roles } = trpc.roles.list.useQuery({ tenantId }, { enabled: !!localUser });

  const utils = trpc.useUtils();

  const createUser = trpc.users.create.useMutation({
    onSuccess: () => {
      toast.success("User created successfully");
      setCreateOpen(false);
      utils.users.list.invalidate();
      utils.onboarding.getChecklistStatus.invalidate();
      reset();
    },
    onError: (e) => toast.error(e.message),
  });

  const sendInvite = trpc.onboarding.inviteUser.useMutation({
    onSuccess: () => {
      toast.success("Invitation email sent successfully");
      setInviteOpen(false);
      utils.users.list.invalidate();
      utils.onboarding.getChecklistStatus.invalidate();
      inviteReset();
    },
    onError: (e) => toast.error(e.message),
  });

  const disableUser = trpc.users.disable.useMutation({
    onSuccess: () => { toast.success("User disabled"); utils.users.list.invalidate(); },
    onError: (e) => toast.error(e.message),
  });

  const changeRole = trpc.users.changeRole.useMutation({
    onSuccess: (_, vars) => {
      toast.success(`User is now ${vars.role === "admin" ? "an Admin" : "a standard User"}`);
      utils.users.list.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });

  const assignRole = trpc.users.assignRole.useMutation({
    onSuccess: () => { toast.success("Role assigned"); setAssignRoleOpen(false); },
    onError: (e) => toast.error(e.message),
  });

  const bulkInvite = trpc.onboarding.bulkInviteUsers.useMutation({
    onSuccess: (data) => {
      setBulkResults(data.results);
      utils.users.list.invalidate();
      utils.onboarding.getChecklistStatus.invalidate();
      toast.success(`Sent ${data.sent} invite${data.sent !== 1 ? "s" : ""}${data.skipped > 0 ? `, skipped ${data.skipped}` : ""}`);
    },
    onError: (e) => toast.error(e.message),
  });

  const updateNotifPrefs = trpc.users.updateNotificationPrefs.useMutation({
    onSuccess: () => { toast.success("Notification preference updated"); refetch(); },
    onError: (e) => toast.error(e.message),
  });
  const sendReminder = trpc.onboarding.sendInviteReminder.useMutation({
    onSuccess: (data) => {
      if (data.emailSent) {
        toast.success("Reminder email sent successfully");
      } else {
        toast.info("Reminder not sent — check email configuration.");
      }
    },
    onError: (e) => toast.error(e.message),
  });

  const downloadCsvTemplate = () => {
    const lines = ["Name,Email,Role", "Alice Smith,alice@company.com,user", "Bob Jones,bob@company.com,admin", "Carol White,carol@company.com,user"];
    const blob = new Blob([lines.join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "invite-users-template.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const resendInvite = trpc.onboarding.resendInvite.useMutation({
    onSuccess: (data) => {
      if (data.emailSent) {
        toast.success("Invite email resent successfully");
      } else {
        toast.info("Invite link generated. Email not sent — configure email in Super Admin → Configuration.");
      }
      utils.users.list.invalidate();
      utils.onboarding.getChecklistStatus.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });

  const { register, handleSubmit, reset, formState: { errors } } = useForm<CreateUserForm>({
    resolver: zodResolver(createUserSchema),
  });

  const { register: inviteRegister, handleSubmit: inviteHandleSubmit, reset: inviteReset, formState: { errors: inviteErrors }, setValue: inviteSetValue } = useForm<InviteUserForm>({
    resolver: zodResolver(inviteUserSchema) as any,
    defaultValues: { role: "user" },
  });

  const onCreateUser = (data: CreateUserForm) => {
    createUser.mutate({
      name: data.name,
      email: data.email,
      password: data.password,
      phone: data.phone,
      roleId: data.roleId ? Number(data.roleId) : undefined,
    });
  };

  const onInviteUser = (data: InviteUserForm) => {
    sendInvite.mutate({
      name: data.name,
      email: data.email,
      role: data.role,
      origin: window.location.origin,
    });
  };

  const parseCsv = (text: string) => {
    const lines = text.trim().split("\n").filter(Boolean);
    const results: { name: string; email: string; role: "user" | "admin" }[] = [];
    for (const line of lines) {
      const parts = line.split(",").map(p => p.trim());
      if (parts.length < 2) continue;
      const name = parts[0].replace(/^"|"$/g, "");
      const email = parts[1].replace(/^"|"$/g, "");
      const role = (parts[2]?.toLowerCase().replace(/^"|"$/g, "") === "admin" ? "admin" : "user") as "user" | "admin";
      if (name && email.includes("@")) results.push({ name, email, role });
    }
    return results;
  };

  const onBulkInvite = () => {
    const invites = parseCsv(csvText);
    if (invites.length === 0) { toast.error("No valid rows found. Format: Name, Email, Role"); return; }
    if (invites.length > 100) { toast.error("Maximum 100 invites per batch"); return; }
    bulkInvite.mutate({ invites, origin: window.location.origin });
  };

  const handleAssignRole = () => {
    if (!selectedUserId || !selectedRoleId) return;
    assignRole.mutate({ userId: selectedUserId, roleId: Number(selectedRoleId) });
  };

  const users = usersData?.data ?? [];
  const total = usersData?.total ?? 0;

  return (
    <div className="space-y-6">
      {helpTemplate && <HelpSection {...helpTemplate} />}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">User Management</h1>
          <p className="text-muted-foreground text-sm mt-0.5">{total} users in this tenant</p>
        </div>
        <div className="flex items-center gap-2">
          <PageHelpButton />

          {/* Bulk Import Users Dialog */}
          <Dialog open={bulkInviteOpen} onOpenChange={(open) => { setBulkInviteOpen(open); if (!open) { setCsvText(""); setBulkResults(null); } }}>
            <DialogTrigger asChild>
              <Button variant="outline"><Upload className="w-4 h-4 mr-2" />Import Users</Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-lg">
              <DialogHeader>
                <DialogTitle>Bulk Invite via CSV</DialogTitle>
                <DialogDescription>
                  Paste a CSV list of users to invite. One row per line, format: <code className="text-xs bg-muted px-1 rounded">Name, Email, Role</code> (role is optional, defaults to &quot;user&quot;).
                </DialogDescription>
                <button type="button" onClick={downloadCsvTemplate} className="inline-flex items-center gap-1 text-xs text-primary hover:underline underline-offset-2 mt-1">
                  <Download className="w-3 h-3" />Download template
                </button>
              </DialogHeader>
              {bulkResults ? (
                <div className="space-y-3 py-2">
                  <p className="text-sm font-medium">Results</p>
                  <div className="max-h-60 overflow-y-auto space-y-1.5">
                    {bulkResults.map((r) => (
                      <div key={r.email} className="flex items-center gap-2 text-sm">
                        {r.status === "sent" ? <CheckCircle className="w-4 h-4 text-green-500 shrink-0" /> : <XCircle className="w-4 h-4 text-amber-500 shrink-0" />}
                        <span className="flex-1 truncate">{r.email}</span>
                        <span className="text-xs text-muted-foreground">{r.status === "sent" ? "Invite sent" : r.reason ?? "Skipped"}</span>
                      </div>
                    ))}
                  </div>
                  <DialogFooter>
                    <Button onClick={() => { setBulkResults(null); setCsvText(""); setBulkInviteOpen(false); }}>Done</Button>
                  </DialogFooter>
                </div>
              ) : (
                <div className="space-y-3 py-2">
                  <Textarea
                    placeholder={`Alice Smith, alice@company.com, admin\nBob Jones, bob@company.com, user\nCarol White, carol@company.com`}
                    className="font-mono text-xs min-h-[160px]"
                    value={csvText}
                    onChange={(e) => setCsvText(e.target.value)}
                  />
                  <p className="text-xs text-muted-foreground">
                    {parseCsv(csvText).length > 0 ? `${parseCsv(csvText).length} valid row${parseCsv(csvText).length !== 1 ? "s" : ""} detected` : "Paste CSV rows above"}
                  </p>
                  <DialogFooter>
                    <Button type="button" variant="outline" onClick={() => setBulkInviteOpen(false)}>Cancel</Button>
                    <Button onClick={onBulkInvite} disabled={bulkInvite.isPending || parseCsv(csvText).length === 0}>
                      {bulkInvite.isPending ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Sending...</> : <><Send className="w-4 h-4 mr-2" />Send {parseCsv(csvText).length > 0 ? parseCsv(csvText).length : ""} Invite{parseCsv(csvText).length !== 1 ? "s" : ""}</>}
                    </Button>
                  </DialogFooter>
                </div>
              )}
            </DialogContent>
          </Dialog>

          {/* Invite User Dialog */}
          <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
            <DialogTrigger asChild>
              <Button variant="outline"><Send className="w-4 h-4 mr-2" />Invite User</Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md">
              <DialogHeader>
                <DialogTitle>Invite Team Member</DialogTitle>
                <DialogDescription>
                  Send an email invitation with a secure link to set up their account.
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={inviteHandleSubmit(onInviteUser)} className="space-y-4 py-2">
                <div className="space-y-1.5">
                  <Label>Full Name</Label>
                  <Input placeholder="Jane Smith" {...inviteRegister("name")} />
                  {inviteErrors.name && <p className="text-xs text-destructive">{inviteErrors.name.message}</p>}
                </div>
                <div className="space-y-1.5">
                  <Label>Email Address</Label>
                  <Input type="email" placeholder="jane@company.com" {...inviteRegister("email")} />
                  {inviteErrors.email && <p className="text-xs text-destructive">{inviteErrors.email.message}</p>}
                </div>
                <div className="space-y-1.5">
                  <Label>Role</Label>
                  <Select defaultValue="user" onValueChange={(v) => inviteSetValue("role", v as "user" | "admin")}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select role" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="user">User</SelectItem>
                      <SelectItem value="admin">Admin</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <p className="text-xs text-muted-foreground">
                  The invitee will receive an email with a link to set their password. The link expires in 7 days.
                </p>
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => setInviteOpen(false)}>Cancel</Button>
                  <Button type="submit" disabled={sendInvite.isPending}>
                    {sendInvite.isPending ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Sending...</> : <><Mail className="w-4 h-4 mr-2" />Send Invite</>}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>

          {/* Add User Dialog */}
          <Dialog open={createOpen} onOpenChange={setCreateOpen}>
            <DialogTrigger asChild>
              <Button><UserPlus className="w-4 h-4 mr-2" />Add User</Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md">
              <DialogHeader>
                <DialogTitle>Create New User</DialogTitle>
                <DialogDescription>Add a new user with a password directly</DialogDescription>
              </DialogHeader>
              <form onSubmit={handleSubmit(onCreateUser)} className="space-y-4 py-2">
                <div className="space-y-1.5">
                  <Label>Full Name</Label>
                  <Input placeholder="John Smith" {...register("name")} />
                  {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
                </div>
                <div className="space-y-1.5">
                  <Label>Email Address</Label>
                  <Input type="email" placeholder="john@company.com" {...register("email")} />
                  {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
                </div>
                <div className="space-y-1.5">
                  <Label>Password</Label>
                  <Input type="password" placeholder="Min. 8 characters" {...register("password")} />
                  {errors.password && <p className="text-xs text-destructive">{errors.password.message}</p>}
                </div>
                <div className="space-y-1.5">
                  <Label>Phone (optional)</Label>
                  <Input placeholder="+1 (555) 000-0000" {...register("phone")} />
                </div>
                <div className="space-y-1.5">
                  <Label>Assign Role (optional)</Label>
                  <Select onValueChange={(v) => {}}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select a role" />
                    </SelectTrigger>
                    <SelectContent>
                      {roles?.map((r) => (
                        <SelectItem key={r.id} value={String(r.id)}>{r.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
                  <Button type="submit" disabled={createUser.isPending}>
                    {createUser.isPending ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Creating...</> : "Create User"}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Filters */}
      <Card className="border shadow-sm">
        <CardContent className="p-4">
          <div className="flex gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input placeholder="Search by name or email..." className="pl-9" value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
            </div>
            <Button variant="outline" size="icon" onClick={() => refetch()}>
              <RefreshCw className="w-4 h-4" />
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Table */}
      <Card className="border shadow-sm">
        <CardContent className="p-0">
          {isLoading ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
            </div>
          ) : users.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <UsersIcon className="w-10 h-10 text-muted-foreground/40 mb-3" />
              <p className="font-medium text-muted-foreground">No users found</p>
              <p className="text-sm text-muted-foreground/70 mt-1">Create your first user to get started</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>User</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Invite Sent</TableHead>
                  <TableHead>Invite Expiry</TableHead>
                  <TableHead>Last Sign In</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead className="w-10"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.map((user) => (
                  <TableRow key={user.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <Avatar className="w-8 h-8">
                          <AvatarFallback className="text-xs bg-primary/10 text-primary font-semibold">
                            {getInitials(user.name)}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <p className="font-medium text-sm">{user.name ?? "—"}</p>
                          <p className="text-xs text-muted-foreground">{user.email ?? "—"}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="secondary"
                        className={`text-xs ${
                          user.role === "admin"
                            ? "bg-purple-100 text-purple-800 border-purple-200"
                            : "bg-gray-100 text-gray-700 border-gray-200"
                        }`}
                      >
                        {user.role === "admin" ? "Admin" : "User"}
                      </Badge>
                    </TableCell>
                    <TableCell><StatusBadge status={user.status} /></TableCell>
                    {/* Invite Sent column */}
                    <TableCell className="text-sm text-muted-foreground">
                      {user.invitedAt
                        ? new Date(user.invitedAt).toLocaleDateString()
                        : <span className="italic text-xs">—</span>}
                    </TableCell>
                    {/* Invite Expiry column */}
                    <TableCell>
                      {user.status === "pending" && user.inviteTokenExpiresAt ? (
                        (() => {
                          const expiresAt = new Date(user.inviteTokenExpiresAt);
                          const isExpired = expiresAt < new Date();
                          const daysLeft = Math.ceil((expiresAt.getTime() - Date.now()) / 86_400_000);
                          return (
                            <div className="flex flex-col gap-0.5">
                              <span className={`text-xs font-medium ${isExpired ? "text-red-500" : "text-amber-600"}`}>
                                {isExpired ? "Expired" : `Expires in ${daysLeft}d`}
                              </span>
                              <span className="text-xs text-muted-foreground">{expiresAt.toLocaleDateString()}</span>
                            </div>
                          );
                        })()
                      ) : user.status === "pending" ? (
                        <span className="text-xs text-muted-foreground italic">Not sent</span>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {user.lastSignedIn ? new Date(user.lastSignedIn).toLocaleDateString() : "Never"}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {new Date(user.createdAt).toLocaleDateString()}
                    </TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8">
                            <MoreVertical className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => { setSelectedUserId(user.id); setAssignRoleOpen(true); }}>
                            <Shield className="w-4 h-4 mr-2" />Assign Role
                          </DropdownMenuItem>
                          {localUser?.role === "admin" && user.id !== localUser?.id && (
                            <DropdownMenuItem
                              onClick={() => changeRole.mutate({ id: user.id, role: user.role === "admin" ? "user" : "admin" })}
                              disabled={changeRole.isPending}
                            >
                              {user.role === "admin"
                                ? <><ShieldOff className="w-4 h-4 mr-2" />Demote to User</>
                                : <><ShieldCheck className="w-4 h-4 mr-2" />Promote to Admin</>}
                            </DropdownMenuItem>
                          )}
                          {user.status === "pending" && (
                            <DropdownMenuItem
                              onClick={() => resendInvite.mutate({ userId: user.id, origin: window.location.origin })}
                              disabled={resendInvite.isPending}
                            >
                              <Mail className="w-4 h-4 mr-2" />Resend Invite
                            </DropdownMenuItem>
                          )}
                          {user.status === "pending" && user.invitedAt && (
                            <DropdownMenuItem
                              onClick={() => sendReminder.mutate({ userId: user.id, origin: window.location.origin })}
                              disabled={sendReminder.isPending}
                            >
                              <Bell className="w-4 h-4 mr-2" />Send Reminder
                            </DropdownMenuItem>
                          )}
                          {user.id === localUser?.id && (
                            <>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                onClick={() => updateNotifPrefs.mutate({ drawEmailNotificationsEnabled: !(user.drawEmailNotificationsEnabled ?? true) })}
                                disabled={updateNotifPrefs.isPending}
                              >
                                {(user.drawEmailNotificationsEnabled ?? true)
                                  ? <><BellOff className="w-4 h-4 mr-2" />Mute Draw Emails</>
                                  : <><Bell className="w-4 h-4 mr-2" />Enable Draw Emails</>}
                              </DropdownMenuItem>
                            </>
                          )}
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            className="text-destructive"
                            onClick={() => disableUser.mutate({ id: user.id })}
                            disabled={user.id === localUser?.id}
                          >
                            <UserX className="w-4 h-4 mr-2" />Disable User
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Pagination */}
      {total > 20 && (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>Showing {(page - 1) * 20 + 1}–{Math.min(page * 20, total)} of {total}</span>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={page === 1} onClick={() => setPage(p => p - 1)}>Previous</Button>
            <Button variant="outline" size="sm" disabled={page * 20 >= total} onClick={() => setPage(p => p + 1)}>Next</Button>
          </div>
        </div>
      )}

      {/* Assign Role Dialog */}
      <Dialog open={assignRoleOpen} onOpenChange={setAssignRoleOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Assign Role</DialogTitle>
            <DialogDescription>Select a role to assign to this user</DialogDescription>
          </DialogHeader>
          <div className="py-2">
            <Select value={selectedRoleId} onValueChange={setSelectedRoleId}>
              <SelectTrigger>
                <SelectValue placeholder="Select a role" />
              </SelectTrigger>
              <SelectContent>
                {roles?.map((r) => (
                  <SelectItem key={r.id} value={String(r.id)}>
                    <div>
                      <span className="font-medium">{r.name}</span>
                      {r.description && <span className="text-muted-foreground ml-2 text-xs">— {r.description}</span>}
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAssignRoleOpen(false)}>Cancel</Button>
            <Button onClick={handleAssignRole} disabled={!selectedRoleId || assignRole.isPending}>
              {assignRole.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Assign"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
