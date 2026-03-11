import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Help templates for remaining 24 pages
const helpTemplates = [
  {
    templateId: 'deal-detail',
    pageId: 'deal-detail',
    title: 'Deal Details & Management',
    description: 'View and manage individual deal information including borrower details, property info, and deal status.',
    tips: '["Review all deal details before moving to next stage", "Update borrower information as it changes", "Track all deal communications in notes", "Monitor document submission deadlines"]',
    shortcuts: '["View documents", "Update status", "Add notes"]',
    relatedResources: '[{"title": "Deals", "url": "/deals"}, {"title": "Documents", "url": "/documents"}, {"title": "Lead Details", "url": "/lead-detail"}]',
    videoUrl: 'https://example.com/videos/deal-detail',
    videoTitle: 'Deal Details Management',
    documentationUrl: 'https://docs.example.com/origination/deal-detail'
  },
  {
    templateId: 'deal-create',
    pageId: 'deal-create',
    title: 'Creating New Deals',
    description: 'Create new deals from leads with automatic borrower and property information transfer.',
    tips: '["Verify all lead information before creating deal", "Set appropriate deal type and loan amount", "Assign deal to appropriate team member", "Set clear document collection deadlines"]',
    shortcuts: '["Select from leads", "Quick create"]',
    relatedResources: '[{"title": "Deals", "url": "/deals"}, {"title": "Leads", "url": "/leads"}]',
    videoUrl: 'https://example.com/videos/deal-create',
    videoTitle: 'Creating New Deals',
    documentationUrl: 'https://docs.example.com/origination/deal-create'
  },
  {
    templateId: 'lead-detail',
    pageId: 'lead-detail',
    title: 'Lead Details & Tracking',
    description: 'View comprehensive lead information including contact details, loan requirements, and lead history.',
    tips: '["Keep lead contact information current", "Document all lead interactions", "Update lead status regularly", "Set follow-up reminders for inactive leads"]',
    shortcuts: '["Convert to deal", "Add note", "Schedule follow-up"]',
    relatedResources: '[{"title": "Leads", "url": "/leads"}, {"title": "Deals", "url": "/deals"}]',
    videoUrl: 'https://example.com/videos/lead-detail',
    videoTitle: 'Lead Details & Tracking',
    documentationUrl: 'https://docs.example.com/origination/lead-detail'
  },
  {
    templateId: 'loan-detail',
    pageId: 'loan-detail',
    title: 'Individual Loan Management',
    description: 'Manage individual loan accounts including payments, escrow, and borrower communications.',
    tips: '["Record all payments promptly", "Monitor payment due dates", "Update escrow information regularly", "Maintain clear borrower communication"]',
    shortcuts: '["Record payment", "View history", "Send message"]',
    relatedResources: '[{"title": "Loans", "url": "/loans"}, {"title": "Collections", "url": "/collections"}, {"title": "Documents", "url": "/documents"}]',
    videoUrl: 'https://example.com/videos/loan-detail',
    videoTitle: 'Individual Loan Management',
    documentationUrl: 'https://docs.example.com/servicing/loan-detail'
  },
  {
    templateId: 'delinquent-loans',
    pageId: 'delinquent-loans',
    title: 'Delinquent Loan Management',
    description: 'Monitor and manage delinquent loans with compliance tracking and collection workflows.',
    tips: '["Review delinquent loans daily", "Initiate collection activities promptly", "Document all collection attempts", "Follow FDCPA guidelines strictly"]',
    shortcuts: '["Start collection", "View history", "Schedule follow-up"]',
    relatedResources: '[{"title": "Loans", "url": "/loans"}, {"title": "Collections", "url": "/collections"}]',
    videoUrl: 'https://example.com/videos/delinquent-loans',
    videoTitle: 'Delinquent Loan Management',
    documentationUrl: 'https://docs.example.com/servicing/delinquent-loans'
  },
  {
    templateId: 'tenant-config',
    pageId: 'tenant-config',
    title: 'Tenant Configuration',
    description: 'Configure tenant-specific settings including company information, products, and operational parameters.',
    tips: '["Review settings quarterly", "Update company information when changes occur", "Configure products based on lending strategy", "Set appropriate thresholds and limits"]',
    shortcuts: '["Edit company info", "Manage products", "Set thresholds"]',
    relatedResources: '[{"title": "Users", "url": "/users"}, {"title": "Roles", "url": "/roles"}]',
    videoUrl: 'https://example.com/videos/tenant-config',
    videoTitle: 'Tenant Configuration',
    documentationUrl: 'https://docs.example.com/admin/tenant-config'
  },
  {
    templateId: 'roles',
    pageId: 'roles',
    title: 'Role & Permission Management',
    description: 'Create and manage user roles with granular permission controls for different organizational functions.',
    tips: '["Define roles based on job responsibilities", "Review permissions quarterly", "Document role changes", "Test permissions after updates"]',
    shortcuts: '["Create role", "Edit permissions", "Assign users"]',
    relatedResources: '[{"title": "Users", "url": "/users"}, {"title": "Tenant Config", "url": "/tenant-config"}]',
    videoUrl: 'https://example.com/videos/roles',
    videoTitle: 'Role & Permission Management',
    documentationUrl: 'https://docs.example.com/admin/roles'
  },
  {
    templateId: 'e-sign-queue',
    pageId: 'e-sign-queue',
    title: 'E-Sign Queue Management',
    description: 'Manage electronic signature workflows and track document signing status.',
    tips: '["Monitor signing status daily", "Send reminders for unsigned documents", "Track signature completion rates", "Archive completed signatures"]',
    shortcuts: '["Send for signature", "View status", "Resend reminder"]',
    relatedResources: '[{"title": "Documents", "url": "/documents"}, {"title": "Deals", "url": "/deals"}]',
    videoUrl: 'https://example.com/videos/e-sign-queue',
    videoTitle: 'E-Sign Queue Management',
    documentationUrl: 'https://docs.example.com/documents/e-sign'
  },
  {
    templateId: 'payoff-requests',
    pageId: 'payoff-requests',
    title: 'Payoff Request Management',
    description: 'Process and track loan payoff requests with accurate payoff calculations.',
    tips: '["Process payoff requests promptly", "Verify payoff calculations", "Confirm payment receipt", "Update loan status after payoff"]',
    shortcuts: '["Create payoff quote", "View history", "Confirm payment"]',
    relatedResources: '[{"title": "Loans", "url": "/loans"}, {"title": "Collections", "url": "/collections"}]',
    videoUrl: 'https://example.com/videos/payoff-requests',
    videoTitle: 'Payoff Request Management',
    documentationUrl: 'https://docs.example.com/servicing/payoff'
  },
  {
    templateId: 'fee-analytics',
    pageId: 'fee-analytics',
    title: 'Fee Analytics & Reporting',
    description: 'Track and analyze fee collection with detailed reporting and trend analysis.',
    tips: '["Review fee analytics monthly", "Identify fee collection trends", "Monitor fee compliance", "Export reports for stakeholders"]',
    shortcuts: '["View trends", "Export data", "Filter by period"]',
    relatedResources: '[{"title": "Reports", "url": "/reports"}, {"title": "Dashboard", "url": "/dashboard"}]',
    videoUrl: 'https://example.com/videos/fee-analytics',
    videoTitle: 'Fee Analytics & Reporting',
    documentationUrl: 'https://docs.example.com/analytics/fees'
  },
  {
    templateId: 'reminder-analytics',
    pageId: 'reminder-analytics',
    title: 'Reminder Analytics & Tracking',
    description: 'Monitor reminder and notification delivery with engagement metrics.',
    tips: '["Review reminder delivery rates", "Analyze engagement metrics", "Optimize reminder timing", "Track response rates"]',
    shortcuts: '["View delivery status", "Export analytics", "Filter by type"]',
    relatedResources: '[{"title": "Reports", "url": "/reports"}, {"title": "Dashboard", "url": "/dashboard"}]',
    videoUrl: 'https://example.com/videos/reminder-analytics',
    videoTitle: 'Reminder Analytics & Tracking',
    documentationUrl: 'https://docs.example.com/analytics/reminders'
  },
  {
    templateId: 'funds',
    pageId: 'funds',
    title: 'Fund Management',
    description: 'Manage investment funds with investor tracking and fund performance monitoring.',
    tips: '["Track fund performance regularly", "Monitor investor communications", "Update fund status", "Maintain investor reporting"]',
    shortcuts: '["View performance", "Add investor", "Generate report"]',
    relatedResources: '[{"title": "Investors", "url": "/investors"}, {"title": "Reports", "url": "/reports"}]',
    videoUrl: 'https://example.com/videos/funds',
    videoTitle: 'Fund Management',
    documentationUrl: 'https://docs.example.com/fund-management/funds'
  },
  {
    templateId: 'investors',
    pageId: 'investors',
    title: 'Investor Management',
    description: 'Manage investor accounts and track investment performance and distributions.',
    tips: '["Keep investor information current", "Track investment performance", "Process distributions promptly", "Maintain investor communication"]',
    shortcuts: '["View performance", "Process distribution", "Send statement"]',
    relatedResources: '[{"title": "Funds", "url": "/funds"}, {"title": "Reports", "url": "/reports"}]',
    videoUrl: 'https://example.com/videos/investors',
    videoTitle: 'Investor Management',
    documentationUrl: 'https://docs.example.com/fund-management/investors'
  },
  {
    templateId: 'brokers',
    pageId: 'brokers',
    title: 'Broker Management',
    description: 'Manage broker relationships and track broker-originated deals.',
    tips: '["Maintain accurate broker information", "Track broker submissions", "Process broker payments", "Monitor broker compliance"]',
    shortcuts: '["View submissions", "Process payment", "Send communication"]',
    relatedResources: '[{"title": "Deals", "url": "/deals"}, {"title": "Reports", "url": "/reports"}]',
    videoUrl: 'https://example.com/videos/brokers',
    videoTitle: 'Broker Management',
    documentationUrl: 'https://docs.example.com/broker-management/brokers'
  },
  {
    templateId: 'compliance-chatbot',
    pageId: 'compliance-chatbot',
    title: 'Compliance Chatbot Assistant',
    description: 'AI-powered compliance assistant for regulatory guidance and documentation requirements.',
    tips: '["Use chatbot for compliance questions", "Review AI recommendations", "Document compliance decisions", "Escalate complex issues to compliance team"]',
    shortcuts: '["Ask question", "View recommendations", "Export guidance"]',
    relatedResources: '[{"title": "Tenant Config", "url": "/tenant-config"}, {"title": "Users", "url": "/users"}]',
    videoUrl: 'https://example.com/videos/compliance-chatbot',
    videoTitle: 'Compliance Chatbot Assistant',
    documentationUrl: 'https://docs.example.com/compliance/chatbot'
  },
  {
    templateId: 'document-analysis',
    pageId: 'document-analysis',
    title: 'Document Analysis',
    description: 'AI-powered document analysis for automatic extraction and validation of loan documents.',
    tips: '["Upload documents for analysis", "Review extracted data", "Verify accuracy", "Use for compliance verification"]',
    shortcuts: '["Upload document", "View analysis", "Export data"]',
    relatedResources: '[{"title": "Documents", "url": "/documents"}, {"title": "Deals", "url": "/deals"}]',
    videoUrl: 'https://example.com/videos/document-analysis',
    videoTitle: 'Document Analysis',
    documentationUrl: 'https://docs.example.com/documents/analysis'
  },
  {
    templateId: 'llm-monitoring',
    pageId: 'llm-monitoring',
    title: 'LLM Monitoring Dashboard',
    description: 'Monitor AI/LLM performance metrics and usage across the platform.',
    tips: '["Review AI performance metrics", "Monitor usage trends", "Analyze accuracy rates", "Optimize AI configurations"]',
    shortcuts: '["View metrics", "Export report", "Filter by date"]',
    relatedResources: '[{"title": "Dashboard", "url": "/dashboard"}, {"title": "Reports", "url": "/reports"}]',
    videoUrl: 'https://example.com/videos/llm-monitoring',
    videoTitle: 'LLM Monitoring Dashboard',
    documentationUrl: 'https://docs.example.com/admin/llm-monitoring'
  },
  {
    templateId: 'broker-portal-app',
    pageId: 'broker-portal-app',
    title: 'Broker Portal Application',
    description: 'Broker-facing portal for deal submissions and status tracking.',
    tips: '["Submit deals through portal", "Track submission status", "Upload required documents", "Monitor deal progress"]',
    shortcuts: '["New submission", "View status", "Upload documents"]',
    relatedResources: '[{"title": "Brokers", "url": "/brokers"}, {"title": "Deals", "url": "/deals"}]',
    videoUrl: 'https://example.com/videos/broker-portal',
    videoTitle: 'Broker Portal Application',
    documentationUrl: 'https://docs.example.com/broker-management/portal'
  },
  {
    templateId: 'broker-detail',
    pageId: 'broker-detail',
    title: 'Broker Details & Performance',
    description: 'View detailed broker information and performance metrics.',
    tips: '["Review broker performance", "Track submission history", "Monitor compliance", "Manage broker communications"]',
    shortcuts: '["View submissions", "Process payment", "Send message"]',
    relatedResources: '[{"title": "Brokers", "url": "/brokers"}, {"title": "Deals", "url": "/deals"}]',
    videoUrl: 'https://example.com/videos/broker-detail',
    videoTitle: 'Broker Details & Performance',
    documentationUrl: 'https://docs.example.com/broker-management/detail'
  },
  {
    templateId: 'broker-submissions',
    pageId: 'broker-submissions',
    title: 'Broker Submissions Management',
    description: 'Manage and track all broker deal submissions.',
    tips: '["Review submissions promptly", "Request missing documents", "Update submission status", "Process approvals efficiently"]',
    shortcuts: '["View submissions", "Request documents", "Approve deal"]',
    relatedResources: '[{"title": "Brokers", "url": "/brokers"}, {"title": "Deals", "url": "/deals"}]',
    videoUrl: 'https://example.com/videos/broker-submissions',
    videoTitle: 'Broker Submissions Management',
    documentationUrl: 'https://docs.example.com/broker-management/submissions'
  },
  {
    templateId: 'borrower-portal-branding',
    pageId: 'borrower-portal-branding',
    title: 'Borrower Portal Branding',
    description: 'Configure borrower portal appearance and branding settings.',
    tips: '["Maintain consistent branding", "Update portal regularly", "Test portal appearance", "Monitor borrower feedback"]',
    shortcuts: '["Edit branding", "Upload logo", "Preview portal"]',
    relatedResources: '[{"title": "Tenant Config", "url": "/tenant-config"}, {"title": "Users", "url": "/users"}]',
    videoUrl: 'https://example.com/videos/borrower-portal-branding',
    videoTitle: 'Borrower Portal Branding',
    documentationUrl: 'https://docs.example.com/borrower-management/branding'
  },
  {
    templateId: 'collections',
    pageId: 'collections',
    title: 'Collections Management',
    description: 'Manage delinquent accounts and collection activities with compliance tracking.',
    tips: '["Follow FDCPA guidelines", "Document collection attempts", "Offer payment arrangements", "Monitor compliance"]',
    shortcuts: '["Start collection", "View history", "Schedule follow-up"]',
    relatedResources: '[{"title": "Loans", "url": "/loans"}, {"title": "Delinquent Loans", "url": "/delinquent-loans"}]',
    videoUrl: 'https://example.com/videos/collections',
    videoTitle: 'Collections Management',
    documentationUrl: 'https://docs.example.com/servicing/collections'
  },
  {
    templateId: 'brokerages',
    pageId: 'brokerages',
    title: 'Brokerage Management',
    description: 'Manage brokerage firm relationships and track brokerage-originated deals.',
    tips: '["Maintain brokerage information", "Track submissions", "Process payments", "Monitor compliance"]',
    shortcuts: '["View submissions", "Process payment", "Send communication"]',
    relatedResources: '[{"title": "Brokers", "url": "/brokers"}, {"title": "Deals", "url": "/deals"}]',
    videoUrl: 'https://example.com/videos/brokerages',
    videoTitle: 'Brokerage Management',
    documentationUrl: 'https://docs.example.com/broker-management/brokerages'
  }
];

// Generate SQL INSERT statements
const sqlStatements = helpTemplates.map(template => {
  return `INSERT INTO help_content_management (tenantId, templateId, pageId, title, description, tips, shortcuts, relatedResources, videoUrl, videoTitle, documentationUrl, isActive, createdAt, updatedAt)
SELECT id, '${template.templateId}', '${template.pageId}', '${template.title}', '${template.description}', '${template.tips.replace(/'/g, "\\'")}', '${template.shortcuts.replace(/'/g, "\\'")}', '${template.relatedResources.replace(/'/g, "\\'")}', '${template.videoUrl}', '${template.videoTitle}', '${template.documentationUrl}', true, NOW(), NOW()
FROM tenants LIMIT 1;`;
});

const sqlPath = path.join(__dirname, 'seedHelpTemplatesRemaining24.sql');
fs.writeFileSync(sqlPath, sqlStatements.join('\n'), 'utf-8');

console.log(`✅ Generated SQL INSERT statements for ${helpTemplates.length} help templates`);
console.log(`📁 SQL file saved to: ${sqlPath}`);
console.log(`\n📊 Templates prepared for insertion:`);
helpTemplates.forEach(t => {
  console.log(`  - ${t.pageId}: ${t.title}`);
});
