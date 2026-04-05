import React, { useState } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Copy, ExternalLink, CheckCircle, AlertCircle } from 'lucide-react';
import { toast } from 'sonner';

interface IntegrationGuide {
  id: string;
  title: string;
  description: string;
  category: 'crm' | 'accounting' | 'investor';
  icon: string;
  steps: {
    title: string;
    description: string;
    code?: string;
  }[];
  requirements: string[];
  troubleshooting: {
    issue: string;
    solution: string;
  }[];
  externalLink?: string;
}

const guides: IntegrationGuide[] = [
  {
    id: 'salesforce-sync',
    title: 'Salesforce CRM Sync',
    description: 'Automatically sync deals and borrower information with Salesforce',
    category: 'crm',
    icon: '🔵',
    steps: [
      {
        title: 'Create Salesforce Connected App',
        description: 'Go to Setup → Apps → App Manager → New Connected App. Fill in the details and enable OAuth.',
      },
      {
        title: 'Get OAuth Credentials',
        description: 'Copy your Client ID and Client Secret from the Connected App settings.',
      },
      {
        title: 'Configure Integration',
        description: 'Go to Admin Settings → Integrations → Salesforce and paste your credentials.',
        code: `curl -X POST https://api.lendautomate.com/v1/integrations/salesforce \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "clientId": "YOUR_CLIENT_ID",
    "clientSecret": "YOUR_CLIENT_SECRET",
    "instanceUrl": "https://your-instance.salesforce.com"
  }'`,
      },
      {
        title: 'Enable Sync',
        description: 'Toggle on "Sync Deals" and "Sync Borrowers" to start automatic synchronization.',
      },
      {
        title: 'Verify Connection',
        description: 'Click "Test Connection" to verify the integration is working correctly.',
      },
    ],
    requirements: [
      'Salesforce account with admin access',
      'API enabled in your Salesforce org',
      'OAuth credentials (Client ID & Secret)',
    ],
    troubleshooting: [
      {
        issue: 'Connection refused error',
        solution: 'Verify your Salesforce instance URL is correct and includes https://',
      },
      {
        issue: 'Invalid credentials error',
        solution: 'Ensure your Client ID and Secret are correct. Regenerate if necessary.',
      },
      {
        issue: 'Deals not syncing',
        solution: 'Check that "Sync Deals" is enabled and your API key has sufficient permissions.',
      },
    ],
    externalLink: 'https://developer.salesforce.com/docs/atlas.en-us.api_rest.meta/api_rest/',
  },
  {
    id: 'hubspot-sync',
    title: 'HubSpot CRM Sync',
    description: 'Connect your deals and contacts with HubSpot for unified customer view',
    category: 'crm',
    icon: '🟠',
    steps: [
      {
        title: 'Create Private App in HubSpot',
        description: 'Go to Settings → Integrations → Private Apps → Create app. Name it "Lend Automate".',
      },
      {
        title: 'Set Scopes',
        description: 'Enable scopes: crm.objects.contacts.read, crm.objects.deals.read/write, crm.objects.companies.read',
      },
      {
        title: 'Generate Access Token',
        description: 'Click "Create app" and copy your private access token.',
        code: `curl -X POST https://api.lendautomate.com/v1/integrations/hubspot \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "accessToken": "pat-YOUR_HUBSPOT_TOKEN"
  }'`,
      },
      {
        title: 'Configure in Lend Automate',
        description: 'Paste your HubSpot access token in Admin Settings → Integrations → HubSpot.',
      },
      {
        title: 'Map Fields',
        description: 'Configure field mapping between Lend Automate and HubSpot properties.',
      },
    ],
    requirements: [
      'HubSpot account with admin access',
      'Private app with required scopes',
      'Access token (keep this secret!)',
    ],
    troubleshooting: [
      {
        issue: 'Invalid token error',
        solution: 'Verify the token is still valid. Regenerate if it has expired.',
      },
      {
        issue: 'Insufficient permissions',
        solution: 'Ensure your private app has all required scopes enabled.',
      },
      {
        issue: 'Contacts not syncing',
        solution: 'Check field mapping is configured correctly in the integration settings.',
      },
    ],
    externalLink: 'https://developers.hubspot.com/docs/api/overview',
  },
  {
    id: 'quickbooks-sync',
    title: 'QuickBooks Online Sync',
    description: 'Sync loan payments and invoices with QuickBooks for automated accounting',
    category: 'accounting',
    icon: '📊',
    steps: [
      {
        title: 'Create QuickBooks App',
        description: 'Go to developer.intuit.com → Create app → Select QuickBooks Online.',
      },
      {
        title: 'Get OAuth Credentials',
        description: 'Copy your Client ID, Client Secret, and Realm ID from app settings.',
      },
      {
        title: 'Authorize Connection',
        description: 'Click "Connect to QuickBooks" in Admin Settings and authorize the app.',
        code: `curl -X POST https://api.lendautomate.com/v1/integrations/quickbooks/authorize \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "clientId": "YOUR_CLIENT_ID",
    "clientSecret": "YOUR_CLIENT_SECRET",
    "realmId": "YOUR_REALM_ID"
  }'`,
      },
      {
        title: 'Configure Sync Settings',
        description: 'Choose which transactions to sync: Payments, Invoices, or both.',
      },
      {
        title: 'Test Sync',
        description: 'Record a test payment and verify it appears in QuickBooks.',
      },
    ],
    requirements: [
      'QuickBooks Online subscription',
      'Developer account at developer.intuit.com',
      'OAuth credentials',
      'Admin access to QuickBooks company',
    ],
    troubleshooting: [
      {
        issue: 'Authorization failed',
        solution: 'Ensure you have admin access to the QuickBooks company and try again.',
      },
      {
        issue: 'Payments not syncing',
        solution: 'Verify sync is enabled and check QuickBooks company settings allow API access.',
      },
      {
        issue: 'Invalid Realm ID',
        solution: 'Get the correct Realm ID from your QuickBooks app settings.',
      },
    ],
    externalLink: 'https://developer.intuit.com/app/developer/qbo/docs/develop/explore-the-quickbooks-online-api',
  },
  {
    id: 'investor-reporting',
    title: 'Automated Investor Reporting',
    description: 'Generate and email monthly investor reports automatically',
    category: 'investor',
    icon: '📈',
    steps: [
      {
        title: 'Create Report Template',
        description: 'Go to Admin → Doc Templates → Create "Monthly Investor Report" template.',
      },
      {
        title: 'Configure Email Recipients',
        description: 'Set up investor email list in Admin Settings → Investor Reporting.',
      },
      {
        title: 'Set Report Schedule',
        description: 'Choose frequency (monthly, quarterly) and send day.',
        code: `curl -X POST https://api.lendautomate.com/v1/investor-reporting/schedule \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "frequency": "monthly",
    "dayOfMonth": 1,
    "templateId": "tpl_monthly_report",
    "recipients": ["investor1@example.com", "investor2@example.com"]
  }'`,
      },
      {
        title: 'Configure Report Sections',
        description: 'Choose which data to include: Portfolio Summary, Fund Performance, Capital Calls.',
      },
      {
        title: 'Test Report Generation',
        description: 'Click "Send Test Report" to verify the report looks correct.',
      },
    ],
    requirements: [
      'Admin access to Lend Automate',
      'Report template created',
      'Investor email addresses',
      'Email service configured (Resend)',
    ],
    troubleshooting: [
      {
        issue: 'Reports not sending',
        solution: 'Check that email service is configured and recipients are valid.',
      },
      {
        issue: 'Missing data in report',
        solution: 'Verify all required fields are populated in the template.',
      },
      {
        issue: 'Formatting issues',
        solution: 'Test the template with sample data before enabling automation.',
      },
    ],
  },
];

export default function IntegrationGuides() {
  const [selectedGuide, setSelectedGuide] = useState<IntegrationGuide>(guides[0]);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const copyCode = (code: string, id: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(id);
    toast.success('Code copied to clipboard');
    setTimeout(() => setCopiedCode(null), 2000);
  };

  const categories = [
    { id: 'crm', label: 'CRM Integrations' },
    { id: 'accounting', label: 'Accounting Software' },
    { id: 'investor', label: 'Investor Reporting' },
  ];

  const filteredGuides = guides.filter(g => g.category === selectedGuide.category);

  return (
    <div className="w-full max-w-6xl mx-auto p-6 space-y-8">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold">Integration Guides</h1>
        <p className="text-muted-foreground">
          Step-by-step guides for integrating Lend Automate with popular business tools
        </p>
      </div>

      <Tabs defaultValue="crm" className="w-full">
        <TabsList className="grid w-full grid-cols-3">
          {categories.map(cat => (
            <TabsTrigger key={cat.id} value={cat.id}>
              {cat.label}
            </TabsTrigger>
          ))}
        </TabsList>

        {categories.map(category => (
          <TabsContent key={category.id} value={category.id} className="space-y-6 mt-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {guides
                .filter(g => g.category === category.id)
                .map(guide => (
                  <Card
                    key={guide.id}
                    className={`p-4 cursor-pointer transition ${
                      selectedGuide.id === guide.id
                        ? 'border-blue-500 bg-blue-50'
                        : 'hover:border-gray-400'
                    }`}
                    onClick={() => setSelectedGuide(guide)}
                  >
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <span className="text-2xl">{guide.icon}</span>
                        <h3 className="font-semibold">{guide.title}</h3>
                      </div>
                      <p className="text-sm text-muted-foreground">{guide.description}</p>
                      <Button variant="outline" size="sm" className="w-full mt-2">
                        View Guide
                      </Button>
                    </div>
                  </Card>
                ))}
            </div>

            {/* Selected Guide Details */}
            {selectedGuide.category === category.id && (
              <Card className="p-6 space-y-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <span className="text-4xl">{selectedGuide.icon}</span>
                    <div>
                      <h2 className="text-2xl font-bold">{selectedGuide.title}</h2>
                      <p className="text-muted-foreground">{selectedGuide.description}</p>
                    </div>
                  </div>
                  {selectedGuide.externalLink && (
                    <Button
                      variant="outline"
                      onClick={() => window.open(selectedGuide.externalLink, '_blank')}
                    >
                      <ExternalLink className="w-4 h-4 mr-2" />
                      Official Docs
                    </Button>
                  )}
                </div>

                {/* Requirements */}
                <div className="space-y-3">
                  <h3 className="font-semibold flex items-center gap-2">
                    <CheckCircle className="w-5 h-5 text-green-600" />
                    Requirements
                  </h3>
                  <ul className="space-y-2">
                    {selectedGuide.requirements.map((req, idx) => (
                      <li key={idx} className="flex gap-2 text-sm">
                        <span className="text-green-600 font-bold">✓</span>
                        <span>{req}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Steps */}
                <div className="space-y-4">
                  <h3 className="font-semibold">Setup Steps</h3>
                  {selectedGuide.steps.map((step, idx) => (
                    <div key={idx} className="space-y-2 pb-4 border-b last:border-b-0">
                      <div className="flex items-start gap-3">
                        <div className="flex-shrink-0 w-8 h-8 bg-blue-100 text-blue-700 rounded-full flex items-center justify-center font-semibold text-sm">
                          {idx + 1}
                        </div>
                        <div className="flex-1">
                          <h4 className="font-semibold">{step.title}</h4>
                          <p className="text-sm text-muted-foreground mt-1">{step.description}</p>
                        </div>
                      </div>
                      {step.code && (
                        <div className="ml-11 space-y-2">
                          <div className="bg-slate-900 text-slate-100 p-3 rounded overflow-auto">
                            <pre className="text-xs font-mono whitespace-pre-wrap break-words">
                              {step.code}
                            </pre>
                          </div>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => copyCode(step.code!, `step-${idx}`)}
                          >
                            <Copy className="w-3 h-3 mr-1" />
                            {copiedCode === `step-${idx}` ? 'Copied!' : 'Copy Code'}
                          </Button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {/* Troubleshooting */}
                <div className="space-y-3 bg-amber-50 p-4 rounded-lg border border-amber-200">
                  <h3 className="font-semibold flex items-center gap-2">
                    <AlertCircle className="w-5 h-5 text-amber-600" />
                    Troubleshooting
                  </h3>
                  <div className="space-y-3">
                    {selectedGuide.troubleshooting.map((item, idx) => (
                      <div key={idx} className="space-y-1">
                        <p className="font-semibold text-sm text-amber-900">❌ {item.issue}</p>
                        <p className="text-sm text-amber-800">✓ {item.solution}</p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Support */}
                <div className="bg-blue-50 p-4 rounded-lg border border-blue-200 space-y-2">
                  <p className="font-semibold text-sm">Need Help?</p>
                  <p className="text-sm text-muted-foreground">
                    Contact our support team at{' '}
                    <a href="mailto:support@lendautomate.com" className="text-blue-600 hover:underline">
                      support@lendautomate.com
                    </a>
                  </p>
                </div>
              </Card>
            )}
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}
