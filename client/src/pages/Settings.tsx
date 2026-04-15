import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { useState, useCallback } from "react";
import { toast } from "sonner";

/**
 * Validation Rules
 */
const VALIDATION_RULES = {
  name: {
    minLength: 2,
    maxLength: 100,
    pattern: /^[a-zA-Z\s'-]+$/,
    messages: {
      required: "Full name is required",
      minLength: "Name must be at least 2 characters",
      maxLength: "Name must not exceed 100 characters",
      pattern: "Name can only contain letters, spaces, hyphens, and apostrophes",
    },
  },
  email: {
    pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
    messages: {
      required: "Email is required",
      pattern: "Please enter a valid email address",
    },
  },
};

/**
 * Validation Functions
 */
const validateName = (name: string): { valid: boolean; error?: string } => {
  if (!name || name.trim().length === 0) {
    return { valid: false, error: VALIDATION_RULES.name.messages.required };
  }
  if (name.length < VALIDATION_RULES.name.minLength) {
    return { valid: false, error: VALIDATION_RULES.name.messages.minLength };
  }
  if (name.length > VALIDATION_RULES.name.maxLength) {
    return { valid: false, error: VALIDATION_RULES.name.messages.maxLength };
  }
  if (!VALIDATION_RULES.name.pattern.test(name)) {
    return { valid: false, error: VALIDATION_RULES.name.messages.pattern };
  }
  return { valid: true };
};

const validateEmail = (email: string): { valid: boolean; error?: string } => {
  if (!email || email.trim().length === 0) {
    return { valid: false, error: VALIDATION_RULES.email.messages.required };
  }
  if (!VALIDATION_RULES.email.pattern.test(email)) {
    return { valid: false, error: VALIDATION_RULES.email.messages.pattern };
  }
  return { valid: true };
};

export default function Settings() {
  const { user } = useAuth();
  const [isSaving, setIsSaving] = useState(false);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [notificationPrefs, setNotificationPrefs] = useState({
    emailNotifications: true,
    dealUpdates: true,
    loanAlerts: true,
    digestEmail: true,
  });
  const [appPreferences, setAppPreferences] = useState({
    theme: "light",
    timezone: "UTC",
    showTooltips: true,
    compactView: false,
  });

  // Fetch tenant settings
  const { data: tenantSettings, isLoading } = trpc.tenant.getSettings.useQuery();

  // Mutations
  const updateProfileMutation = trpc.auth.updateProfile.useMutation({
    onSuccess: () => {
      toast.success("Profile updated successfully");
      setFormErrors({});
    },
    onError: (error) => {
      toast.error(error.message || "Failed to update profile");
    },
  });

  const updateTenantSettingsMutation = trpc.tenant.updateSettings.useMutation({
    onSuccess: () => {
      toast.success("Settings updated successfully");
    },
    onError: (error) => {
      toast.error(error.message || "Failed to update settings");
    },
  });

  /**
   * Handle Profile Form Submission with Validation
   */
  const handleProfileUpdate = useCallback(
    async (e: React.FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      setFormErrors({});

      const formData = new FormData(e.currentTarget);
      const name = (formData.get("name") as string) || "";
      const email = (formData.get("email") as string) || "";

      // Client-side validation
      const errors: Record<string, string> = {};

      const nameValidation = validateName(name);
      if (!nameValidation.valid) {
        errors.name = nameValidation.error || "Invalid name";
      }

      const emailValidation = validateEmail(email);
      if (!emailValidation.valid) {
        errors.email = emailValidation.error || "Invalid email";
      }

      if (Object.keys(errors).length > 0) {
        setFormErrors(errors);
        toast.error("Please fix the errors in the form");
        return;
      }

      setIsSaving(true);
      try {
        await updateProfileMutation.mutateAsync({
          name: name.trim(),
          email: email.trim().toLowerCase(),
        });
      } finally {
        setIsSaving(false);
      }
    },
    [updateProfileMutation]
  );

  /**
   * Handle Notification Preferences Update
   */
  const handleNotificationUpdate = useCallback(async () => {
    setIsSaving(true);
    try {
      await updateTenantSettingsMutation.mutateAsync({
        emailNotifications: notificationPrefs.emailNotifications,
        dealUpdates: notificationPrefs.dealUpdates,
        loanAlerts: notificationPrefs.loanAlerts,
        digestEmail: notificationPrefs.digestEmail,
      });
    } finally {
      setIsSaving(false);
    }
  }, [notificationPrefs, updateTenantSettingsMutation]);

  /**
   * Handle Application Preferences Update
   */
  const handlePreferencesUpdate = useCallback(async () => {
    setIsSaving(true);
    try {
      await updateTenantSettingsMutation.mutateAsync({
        theme: appPreferences.theme,
        timezone: appPreferences.timezone,
        showTooltips: appPreferences.showTooltips,
        compactView: appPreferences.compactView,
      });
    } finally {
      setIsSaving(false);
    }
  }, [appPreferences, updateTenantSettingsMutation]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <p className="text-muted-foreground">Loading settings...</p>
      </div>
    );
  }

  return (
    <div className="container mx-auto py-8 px-4 max-w-4xl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold">Settings</h1>
        <p className="text-muted-foreground mt-2">Manage your account and application settings</p>
      </div>

      <Tabs defaultValue="profile" className="w-full">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="profile">Profile</TabsTrigger>
          <TabsTrigger value="notifications">Notifications</TabsTrigger>
          <TabsTrigger value="preferences">Preferences</TabsTrigger>
        </TabsList>

        {/* Profile Tab */}
        <TabsContent value="profile" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Profile Information</CardTitle>
              <CardDescription>Update your personal information</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleProfileUpdate} className="space-y-6">
                {/* Full Name Field */}
                <div className="space-y-2">
                  <Label htmlFor="name">
                    Full Name <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="name"
                    name="name"
                    defaultValue={user?.name || ""}
                    placeholder="Enter your full name"
                    className={formErrors.name ? "border-red-500" : ""}
                    aria-invalid={!!formErrors.name}
                    aria-describedby={formErrors.name ? "name-error" : undefined}
                  />
                  {formErrors.name && (
                    <p id="name-error" className="text-sm text-red-500 mt-1">
                      {formErrors.name}
                    </p>
                  )}
                  <p className="text-xs text-muted-foreground">
                    2-100 characters, letters and spaces only
                  </p>
                </div>

                {/* Email Field */}
                <div className="space-y-2">
                  <Label htmlFor="email">
                    Email Address <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="email"
                    name="email"
                    type="email"
                    defaultValue={user?.email || ""}
                    placeholder="Enter your email"
                    className={formErrors.email ? "border-red-500" : ""}
                    aria-invalid={!!formErrors.email}
                    aria-describedby={formErrors.email ? "email-error" : undefined}
                  />
                  {formErrors.email && (
                    <p id="email-error" className="text-sm text-red-500 mt-1">
                      {formErrors.email}
                    </p>
                  )}
                  <p className="text-xs text-muted-foreground">
                    We'll use this to send you important updates
                  </p>
                </div>

                {/* Role Field (Read-only) */}
                <div className="space-y-2">
                  <Label htmlFor="role">Role</Label>
                  <Input
                    id="role"
                    type="text"
                    value={user?.role || "User"}
                    disabled
                    placeholder="Your role"
                    className="bg-muted"
                  />
                  <p className="text-xs text-muted-foreground">
                    Contact an administrator to change your role
                  </p>
                </div>

                <Button
                  type="submit"
                  disabled={isSaving || updateProfileMutation.isPending}
                  className="w-full sm:w-auto"
                >
                  {isSaving || updateProfileMutation.isPending ? "Saving..." : "Save Changes"}
                </Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Notifications Tab */}
        <TabsContent value="notifications" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Notification Preferences</CardTitle>
              <CardDescription>Control how you receive notifications</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between py-3 border-b">
                <div>
                  <p className="font-medium">Email Notifications</p>
                  <p className="text-sm text-muted-foreground">Receive email updates about important events</p>
                </div>
                <Switch
                  checked={notificationPrefs.emailNotifications}
                  onCheckedChange={(checked) =>
                    setNotificationPrefs({ ...notificationPrefs, emailNotifications: checked })
                  }
                />
              </div>

              <div className="flex items-center justify-between py-3 border-b">
                <div>
                  <p className="font-medium">Deal Updates</p>
                  <p className="text-sm text-muted-foreground">Notify when deals change status</p>
                </div>
                <Switch
                  checked={notificationPrefs.dealUpdates}
                  onCheckedChange={(checked) =>
                    setNotificationPrefs({ ...notificationPrefs, dealUpdates: checked })
                  }
                />
              </div>

              <div className="flex items-center justify-between py-3 border-b">
                <div>
                  <p className="font-medium">Loan Alerts</p>
                  <p className="text-sm text-muted-foreground">Alert for delinquent loans and issues</p>
                </div>
                <Switch
                  checked={notificationPrefs.loanAlerts}
                  onCheckedChange={(checked) =>
                    setNotificationPrefs({ ...notificationPrefs, loanAlerts: checked })
                  }
                />
              </div>

              <div className="flex items-center justify-between py-3">
                <div>
                  <p className="font-medium">Digest Email</p>
                  <p className="text-sm text-muted-foreground">Receive daily digest of all activities</p>
                </div>
                <Switch
                  checked={notificationPrefs.digestEmail}
                  onCheckedChange={(checked) =>
                    setNotificationPrefs({ ...notificationPrefs, digestEmail: checked })
                  }
                />
              </div>

              <Button
                onClick={handleNotificationUpdate}
                disabled={isSaving || updateTenantSettingsMutation.isPending}
                className="w-full sm:w-auto"
              >
                {isSaving || updateTenantSettingsMutation.isPending ? "Saving..." : "Save Notification Preferences"}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Preferences Tab */}
        <TabsContent value="preferences" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Application Preferences</CardTitle>
              <CardDescription>Customize your application experience</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-2">
                <Label htmlFor="theme">Theme</Label>
                <select
                  id="theme"
                  className="w-full px-3 py-2 border border-input rounded-md bg-background"
                  value={appPreferences.theme}
                  onChange={(e) => setAppPreferences({ ...appPreferences, theme: e.target.value })}
                >
                  <option value="light">Light</option>
                  <option value="dark">Dark</option>
                  <option value="system">System</option>
                </select>
                <p className="text-xs text-muted-foreground">
                  Choose how the application appears
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="timezone">Timezone</Label>
                <select
                  id="timezone"
                  className="w-full px-3 py-2 border border-input rounded-md bg-background"
                  value={appPreferences.timezone}
                  onChange={(e) => setAppPreferences({ ...appPreferences, timezone: e.target.value })}
                >
                  <option value="UTC">UTC</option>
                  <option value="EST">Eastern Time</option>
                  <option value="CST">Central Time</option>
                  <option value="MST">Mountain Time</option>
                  <option value="PST">Pacific Time</option>
                </select>
                <p className="text-xs text-muted-foreground">
                  All times in the application will be displayed in this timezone
                </p>
              </div>

              <div className="flex items-center justify-between py-3 border-b">
                <div>
                  <p className="font-medium">Show Tooltips</p>
                  <p className="text-sm text-muted-foreground">Display helpful tooltips on hover</p>
                </div>
                <Switch
                  checked={appPreferences.showTooltips}
                  onCheckedChange={(checked) =>
                    setAppPreferences({ ...appPreferences, showTooltips: checked })
                  }
                />
              </div>

              <div className="flex items-center justify-between py-3">
                <div>
                  <p className="font-medium">Compact View</p>
                  <p className="text-sm text-muted-foreground">Use compact layout for tables and lists</p>
                </div>
                <Switch
                  checked={appPreferences.compactView}
                  onCheckedChange={(checked) =>
                    setAppPreferences({ ...appPreferences, compactView: checked })
                  }
                />
              </div>

              <Button
                onClick={handlePreferencesUpdate}
                disabled={isSaving || updateTenantSettingsMutation.isPending}
                className="w-full sm:w-auto"
              >
                {isSaving || updateTenantSettingsMutation.isPending ? "Saving..." : "Save Preferences"}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
