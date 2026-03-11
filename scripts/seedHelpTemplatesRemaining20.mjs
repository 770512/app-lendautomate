import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Help templates for remaining 20 most-critical pages
const helpTemplates = [
  {
    templateId: 'dashboard',
    pageId: 'dashboard',
    title: 'Dashboard Overview',
    description: 'Main dashboard showing key metrics, recent activities, and quick actions for loan origination and servicing.',
    tips: '["Review key metrics daily", "Monitor pending actions", "Track deal pipeline", "Check system alerts"]',
    shortcuts: '["View metrics", "New deal", "View reports"]',
    relatedResources: '[{"title": "Reports", "url": "/reports"}, {"title": "Deals", "url": "/deals"}]',
    videoUrl: 'https://example.com/videos/dashboard',
    videoTitle: 'Dashboard Overview',
    documentationUrl: 'https://docs.example.com/getting-started/dashboard'
  },
  {
    templateId: 'leads',
    pageId: 'leads',
    title: 'Lead Management',
    description: 'Manage all loan leads with filtering, sorting, and bulk actions for efficient pipeline management.',
    tips: '["Sort by date or status", "Use filters for quick searches", "Bulk convert qualified leads", "Track lead source"]',
    shortcuts: '["New lead", "Filter leads", "Convert to deal"]',
    relatedResources: '[{"title": "Deals", "url": "/deals"}, {"title": "Lead Detail", "url": "/lead-detail"}]',
    videoUrl: 'https://example.com/videos/leads',
    videoTitle: 'Lead Management',
    documentationUrl: 'https://docs.example.com/origination/leads'
  },
  {
    templateId: 'deals',
    pageId: 'deals',
    title: 'Deal Management',
    description: 'Manage all deals with status tracking, document management, and deal lifecycle workflows.',
    tips: '["Track deal status", "Monitor document submission", "Update borrower information", "Process approvals"]',
    shortcuts: '["New deal", "View details", "Update status"]',
    relatedResources: '[{"title": "Leads", "url": "/leads"}, {"title": "Deal Detail", "url": "/deal-detail"}]',
    videoUrl: 'https://example.com/videos/deals',
    videoTitle: 'Deal Management',
    documentationUrl: 'https://docs.example.com/origination/deals'
  },
  {
    templateId: 'loans',
    pageId: 'loans',
    title: 'Loan Portfolio Management',
    description: 'Manage all active loans with payment tracking, escrow management, and borrower communications.',
    tips: '["Monitor payment schedules", "Track escrow accounts", "Record payments promptly", "Send borrower statements"]',
    shortcuts: '["Record payment", "View history", "Send statement"]',
    relatedResources: '[{"title": "Collections", "url": "/collections"}, {"title": "Loan Detail", "url": "/loan-detail"}]',
    videoUrl: 'https://example.com/videos/loans',
    videoTitle: 'Loan Portfolio Management',
    documentationUrl: 'https://docs.example.com/servicing/loans'
  },
  {
    templateId: 'reports',
    pageId: 'reports',
    title: 'Reporting & Analytics',
    description: 'Generate comprehensive reports on deal pipeline, loan performance, and operational metrics.',
    tips: '["Run reports monthly", "Export for stakeholders", "Track trends", "Monitor KPIs"]',
    shortcuts: '["Generate report", "Export data", "Schedule report"]',
    relatedResources: '[{"title": "Dashboard", "url": "/dashboard"}, {"title": "Analytics", "url": "/analytics"}]',
    videoUrl: 'https://example.com/videos/reports',
    videoTitle: 'Reporting & Analytics',
    documentationUrl: 'https://docs.example.com/analytics/reports'
  },
  {
    templateId: 'users',
    pageId: 'users',
    title: 'User Management',
    description: 'Create and manage user accounts with role-based access control and permission management.',
    tips: '["Assign appropriate roles", "Review permissions quarterly", "Deactivate unused accounts", "Monitor user activity"]',
    shortcuts: '["Create user", "Edit permissions", "Reset password"]',
    relatedResources: '[{"title": "Roles", "url": "/roles"}, {"title": "Tenant Config", "url": "/tenant-config"}]',
    videoUrl: 'https://example.com/videos/users',
    videoTitle: 'User Management',
    documentationUrl: 'https://docs.example.com/admin/users'
  },
  {
    templateId: 'documents',
    pageId: 'documents',
    title: 'Document Management',
    description: 'Upload, organize, and manage loan documents with version control and e-signature integration.',
    tips: '["Organize documents by deal", "Track document status", "Use e-signature for efficiency", "Archive completed deals"]',
    shortcuts: '["Upload document", "Send for signature", "Download"]',
    relatedResources: '[{"title": "Deals", "url": "/deals"}, {"title": "E-Sign Queue", "url": "/e-sign-queue"}]',
    videoUrl: 'https://example.com/videos/documents',
    videoTitle: 'Document Management',
    documentationUrl: 'https://docs.example.com/documents/management'
  },
  {
    templateId: 'investor-portal',
    pageId: 'investor-portal',
    title: 'Investor Portal',
    description: 'Self-service portal for investors to view fund performance, distributions, and account statements.',
    tips: '["Review performance regularly", "Download statements", "Track distributions", "Update contact info"]',
    shortcuts: '["View performance", "Download statement", "View distributions"]',
    relatedResources: '[{"title": "Funds", "url": "/funds"}, {"title": "Investors", "url": "/investors"}]',
    videoUrl: 'https://example.com/videos/investor-portal',
    videoTitle: 'Investor Portal',
    documentationUrl: 'https://docs.example.com/fund-management/investor-portal'
  },
  {
    templateId: 'borrower-portal',
    pageId: 'borrower-portal',
    title: 'Borrower Portal',
    description: 'Self-service portal for borrowers to view loan status, make payments, and submit documents.',
    tips: '["Make payments online", "Upload documents", "View loan status", "Download statements"]',
    shortcuts: '["Make payment", "Upload document", "View status"]',
    relatedResources: '[{"title": "Loans", "url": "/loans"}, {"title": "Documents", "url": "/documents"}]',
    videoUrl: 'https://example.com/videos/borrower-portal',
    videoTitle: 'Borrower Portal',
    documentationUrl: 'https://docs.example.com/borrower-management/portal'
  },
  {
    templateId: 'fund-detail',
    pageId: 'fund-detail',
    title: 'Fund Details & Performance',
    description: 'View detailed fund information including investor list, performance metrics, and distribution history.',
    tips: '["Monitor fund performance", "Track investor communications", "Process distributions", "Generate reports"]',
    shortcuts: '["View performance", "Add investor", "Process distribution"]',
    relatedResources: '[{"title": "Funds", "url": "/funds"}, {"title": "Investors", "url": "/investors"}]',
    videoUrl: 'https://example.com/videos/fund-detail',
    videoTitle: 'Fund Details & Performance',
    documentationUrl: 'https://docs.example.com/fund-management/fund-detail'
  },
  {
    templateId: 'tax-forms',
    pageId: 'tax-forms',
    title: 'Tax Forms & Reporting',
    description: 'Generate and manage tax forms (1099, K-1) for investors and borrowers with compliance tracking.',
    tips: '["Generate forms annually", "Track filing deadlines", "Maintain compliance", "Archive for audit"]',
    shortcuts: '["Generate form", "Download", "Email to recipient"]',
    relatedResources: '[{"title": "Investors", "url": "/investors"}, {"title": "Reports", "url": "/reports"}]',
    videoUrl: 'https://example.com/videos/tax-forms',
    videoTitle: 'Tax Forms & Reporting',
    documentationUrl: 'https://docs.example.com/compliance/tax-forms'
  },
  {
    templateId: 'delinquent-loans',
    pageId: 'delinquent-loans',
    title: 'Delinquent Loan Tracking',
    description: 'Monitor and manage delinquent loans with collection workflows and compliance tracking.',
    tips: '["Review daily", "Initiate collections promptly", "Document attempts", "Follow FDCPA guidelines"]',
    shortcuts: '["Start collection", "View history", "Schedule follow-up"]',
    relatedResources: '[{"title": "Loans", "url": "/loans"}, {"title": "Collections", "url": "/collections"}]',
    videoUrl: 'https://example.com/videos/delinquent-loans',
    videoTitle: 'Delinquent Loan Tracking',
    documentationUrl: 'https://docs.example.com/servicing/delinquent-loans'
  },
  {
    templateId: 'bonus-payout',
    pageId: 'bonus-payout',
    title: 'Bonus & Payout Management',
    description: 'Calculate and process bonuses and payouts for brokers and team members based on deal performance.',
    tips: '["Review calculations", "Process payments", "Track history", "Generate reports"]',
    shortcuts: '["Calculate bonus", "Process payout", "View history"]',
    relatedResources: '[{"title": "Brokers", "url": "/brokers"}, {"title": "Reports", "url": "/reports"}]',
    videoUrl: 'https://example.com/videos/bonus-payout',
    videoTitle: 'Bonus & Payout Management',
    documentationUrl: 'https://docs.example.com/operations/bonus-payout'
  },
  {
    templateId: 'pipeline-analytics',
    pageId: 'pipeline-analytics',
    title: 'Pipeline Analytics',
    description: 'Analyze deal pipeline with stage distribution, conversion rates, and forecasting.',
    tips: '["Monitor conversion rates", "Identify bottlenecks", "Track pipeline value", "Forecast revenue"]',
    shortcuts: '["View trends", "Export data", "Filter by period"]',
    relatedResources: '[{"title": "Deals", "url": "/deals"}, {"title": "Reports", "url": "/reports"}]',
    videoUrl: 'https://example.com/videos/pipeline-analytics',
    videoTitle: 'Pipeline Analytics',
    documentationUrl: 'https://docs.example.com/analytics/pipeline'
  },
  {
    templateId: 'performance-analytics',
    pageId: 'performance-analytics',
    title: 'Performance Analytics',
    description: 'Track team and individual performance metrics including deal count, approval rates, and cycle times.',
    tips: '["Review metrics monthly", "Identify top performers", "Track trends", "Set goals"]',
    shortcuts: '["View metrics", "Export report", "Filter by period"]',
    relatedResources: '[{"title": "Reports", "url": "/reports"}, {"title": "Dashboard", "url": "/dashboard"}]',
    videoUrl: 'https://example.com/videos/performance-analytics',
    videoTitle: 'Performance Analytics',
    documentationUrl: 'https://docs.example.com/analytics/performance'
  },
  {
    templateId: 'broker-portal-dashboard',
    pageId: 'broker-portal-dashboard',
    title: 'Broker Portal Dashboard',
    description: 'Broker-facing dashboard for submitting deals, tracking status, and viewing performance.',
    tips: '["Submit deals regularly", "Track submission status", "Monitor performance", "Upload documents"]',
    shortcuts: '["New submission", "View status", "Upload document"]',
    relatedResources: '[{"title": "Brokers", "url": "/brokers"}, {"title": "Deals", "url": "/deals"}]',
    videoUrl: 'https://example.com/videos/broker-portal-dashboard',
    videoTitle: 'Broker Portal Dashboard',
    documentationUrl: 'https://docs.example.com/broker-management/portal-dashboard'
  },
  {
    templateId: 'settings',
    pageId: 'settings',
    title: 'Settings & Configuration',
    description: 'Configure system settings including company information, notification preferences, and integrations.',
    tips: '["Review settings quarterly", "Update company info", "Configure notifications", "Test integrations"]',
    shortcuts: '["Edit settings", "Update profile", "Configure notifications"]',
    relatedResources: '[{"title": "Tenant Config", "url": "/tenant-config"}, {"title": "Users", "url": "/users"}]',
    videoUrl: 'https://example.com/videos/settings',
    videoTitle: 'Settings & Configuration',
    documentationUrl: 'https://docs.example.com/admin/settings'
  },
  {
    templateId: 'notifications',
    pageId: 'notifications',
    title: 'Notification Center',
    description: 'Manage and view all system notifications including alerts, reminders, and status updates.',
    tips: '["Check notifications daily", "Configure preferences", "Set up alerts", "Archive old notifications"]',
    shortcuts: '["View all", "Mark as read", "Configure"]',
    relatedResources: '[{"title": "Settings", "url": "/settings"}, {"title": "Dashboard", "url": "/dashboard"}]',
    videoUrl: 'https://example.com/videos/notifications',
    videoTitle: 'Notification Center',
    documentationUrl: 'https://docs.example.com/getting-started/notifications'
  },
  {
    templateId: 'audit-log',
    pageId: 'audit-log',
    title: 'Audit Log & Compliance',
    description: 'View system audit logs for compliance and security tracking with detailed activity history.',
    tips: '["Review logs regularly", "Track user activity", "Monitor changes", "Export for compliance"]',
    shortcuts: '["View logs", "Filter by date", "Export"]',
    relatedResources: '[{"title": "Settings", "url": "/settings"}, {"title": "Users", "url": "/users"}]',
    videoUrl: 'https://example.com/videos/audit-log',
    videoTitle: 'Audit Log & Compliance',
    documentationUrl: 'https://docs.example.com/compliance/audit-log'
  },
  {
    templateId: 'help-analytics',
    pageId: 'help-analytics',
    title: 'Help Analytics Dashboard',
    description: 'Track help section engagement metrics to identify documentation gaps and optimize content.',
    tips: '["Review engagement metrics", "Identify high-traffic pages", "Optimize help content", "Export reports"]',
    shortcuts: '["View metrics", "Export data", "Filter by period"]',
    relatedResources: '[{"title": "Help Content Management", "url": "/help-content-management"}, {"title": "Dashboard", "url": "/dashboard"}]',
    videoUrl: 'https://example.com/videos/help-analytics',
    videoTitle: 'Help Analytics Dashboard',
    documentationUrl: 'https://docs.example.com/admin/help-analytics'
  },
  {
    templateId: 'help-content-management',
    pageId: 'help-content-management',
    title: 'Help Content Management CMS',
    description: 'Create and manage help templates for all pages without requiring code changes.',
    tips: '["Add templates for high-traffic pages", "Include video links", "Add related resources", "Update regularly"]',
    shortcuts: '["Create template", "Edit template", "Delete template"]',
    relatedResources: '[{"title": "Help Analytics", "url": "/help-analytics"}, {"title": "Settings", "url": "/settings"}]',
    videoUrl: 'https://example.com/videos/help-content-management',
    videoTitle: 'Help Content Management CMS',
    documentationUrl: 'https://docs.example.com/admin/help-cms'
  }
];

// Generate SQL INSERT statements
const sqlStatements = helpTemplates.map(template => {
  return `INSERT INTO help_content_management (tenantId, templateId, pageId, title, description, tips, shortcuts, relatedResources, videoUrl, videoTitle, documentationUrl, isActive, createdAt, updatedAt)
SELECT id, '${template.templateId}', '${template.pageId}', '${template.title}', '${template.description}', '${template.tips.replace(/'/g, "\\'")}', '${template.shortcuts.replace(/'/g, "\\'")}', '${template.relatedResources.replace(/'/g, "\\'")}', '${template.videoUrl}', '${template.videoTitle}', '${template.documentationUrl}', true, NOW(), NOW()
FROM tenants LIMIT 1;`;
});

const sqlPath = path.join(__dirname, 'seedHelpTemplatesRemaining20.sql');
fs.writeFileSync(sqlPath, sqlStatements.join('\n'), 'utf-8');

console.log(`✅ Generated SQL INSERT statements for ${helpTemplates.length} help templates`);
console.log(`📁 SQL file saved to: ${sqlPath}`);
console.log(`\n📊 Templates prepared for insertion:`);
helpTemplates.forEach(t => {
  console.log(`  - ${t.pageId}: ${t.title}`);
});
