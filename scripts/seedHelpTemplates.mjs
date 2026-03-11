import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Help templates for top 25 most-used pages
const helpTemplates = [
  {
    templateId: 'dashboard',
    pageId: 'dashboard',
    title: 'Executive Dashboard',
    description: 'High-level overview of key business metrics and portfolio performance.',
    tips: JSON.stringify(['Check your dashboard daily to stay informed', 'Investigate any red trend indicators immediately', 'Use metric cards to drill down into problem areas', 'Set up custom alerts for critical metrics']),
    shortcuts: JSON.stringify(['Ctrl+D: Go to Dashboard', 'Click metric cards to drill down']),
    relatedResources: JSON.stringify([{title: 'Leads', url: '/leads'}, {title: 'Deals', url: '/deals'}, {title: 'Loans', url: '/loans'}, {title: 'Reports', url: '/reports'}]),
    videoUrl: 'https://example.com/videos/dashboard-overview',
    videoTitle: 'Dashboard Overview',
    documentationUrl: 'https://docs.example.com/getting-started/dashboard'
  },
  {
    templateId: 'leads',
    pageId: 'leads',
    title: 'Managing Leads',
    description: 'Create, track, and manage borrower leads throughout the origination process.',
    tips: JSON.stringify(['Update lead status regularly to keep team informed', 'Qualify leads within 48 hours of intake', 'Set follow-up reminders for leads needing more information', 'Archive rejected leads for compliance records']),
    shortcuts: JSON.stringify(['Ctrl+N: New Lead', 'Filter by status']),
    relatedResources: JSON.stringify([{title: 'Deals', url: '/deals'}, {title: 'Lead Details', url: '/lead-detail'}]),
    videoUrl: 'https://example.com/videos/managing-leads',
    videoTitle: 'Managing Leads',
    documentationUrl: 'https://docs.example.com/origination/leads'
  },
  {
    templateId: 'deals',
    pageId: 'deals',
    title: 'Deal Management',
    description: 'Manage loan deals from creation through closing with comprehensive tracking.',
    tips: JSON.stringify(['Review deals daily to identify bottlenecks', 'Address compliance issues immediately', 'Keep borrower communication current', 'Document all deal changes for audit trail']),
    shortcuts: JSON.stringify(['Ctrl+D: New Deal', 'Filter by stage']),
    relatedResources: JSON.stringify([{title: 'Leads', url: '/leads'}, {title: 'Deal Details', url: '/deal-detail'}, {title: 'Documents', url: '/documents'}]),
    videoUrl: 'https://example.com/videos/deal-management',
    videoTitle: 'Deal Management',
    documentationUrl: 'https://docs.example.com/origination/deals'
  },
  {
    templateId: 'loans',
    pageId: 'loans',
    title: 'Loan Servicing',
    description: 'Manage active loans including payments, escrow, and borrower communication.',
    tips: JSON.stringify(['Record payments promptly to keep records current', 'Review delinquent loans daily', 'Update escrow balances when tax/insurance bills arrive', 'Communicate escrow adjustments to borrowers clearly']),
    shortcuts: JSON.stringify(['Ctrl+L: New Payment', 'Filter by payment status']),
    relatedResources: JSON.stringify([{title: 'Loan Details', url: '/loan-detail'}, {title: 'Collections', url: '/collections'}, {title: 'Delinquent Loans', url: '/delinquent-loans'}]),
    videoUrl: 'https://example.com/videos/loan-servicing',
    videoTitle: 'Loan Servicing',
    documentationUrl: 'https://docs.example.com/servicing/loans'
  },
  {
    templateId: 'collections',
    pageId: 'collections',
    title: 'Collections Management',
    description: 'Manage delinquent accounts and collection activities with compliance tracking.',
    tips: JSON.stringify(['Follow FDCPA guidelines for all collection activities', 'Document all collection attempts with dates and outcomes', 'Offer payment arrangements to facilitate resolution', 'Monitor payment arrangements for compliance']),
    shortcuts: JSON.stringify(['Ctrl+C: New Collection', 'Filter by delinquency days']),
    relatedResources: JSON.stringify([{title: 'Loans', url: '/loans'}, {title: 'Delinquent Loans', url: '/delinquent-loans'}]),
    videoUrl: 'https://example.com/videos/collections',
    videoTitle: 'Collections Management',
    documentationUrl: 'https://docs.example.com/servicing/collections'
  },
  {
    templateId: 'documents',
    pageId: 'documents',
    title: 'Document Management',
    description: 'Organize and manage all loan documents with version control and audit trails.',
    tips: JSON.stringify(['Keep documents organized by type', 'Use clear file names for easy searching', 'Upload documents promptly to avoid delays', 'Archive old versions for compliance']),
    shortcuts: JSON.stringify(['Ctrl+U: Upload Document', 'Search by name']),
    relatedResources: JSON.stringify([{title: 'Deals', url: '/deals'}, {title: 'Loans', url: '/loans'}]),
    videoUrl: 'https://example.com/videos/document-management',
    videoTitle: 'Document Management',
    documentationUrl: 'https://docs.example.com/documents'
  },
  {
    templateId: 'users',
    pageId: 'users',
    title: 'User Management',
    description: 'Create and manage user accounts with role-based access control.',
    tips: JSON.stringify(['Assign appropriate roles based on job responsibilities', 'Review user roles quarterly for accuracy', 'Deactivate users who leave the organization', 'Document role changes for audit purposes']),
    shortcuts: JSON.stringify(['Ctrl+U: New User']),
    relatedResources: JSON.stringify([{title: 'Roles', url: '/roles'}, {title: 'Tenant Config', url: '/tenant-config'}]),
    videoUrl: 'https://example.com/videos/user-management',
    videoTitle: 'User Management',
    documentationUrl: 'https://docs.example.com/admin/users'
  },
  {
    templateId: 'reports',
    pageId: 'reports',
    title: 'Reporting & Analytics',
    description: 'Generate comprehensive reports on portfolio performance and compliance.',
    tips: JSON.stringify(['Use pre-built reports for standard reporting needs', 'Create custom reports for specific analysis', 'Schedule reports for regular distribution', 'Export reports in appropriate format for audience']),
    shortcuts: JSON.stringify(['Ctrl+R: New Report']),
    relatedResources: JSON.stringify([{title: 'Dashboard', url: '/dashboard'}, {title: 'Analytics', url: '/analytics'}]),
    videoUrl: 'https://example.com/videos/reports',
    videoTitle: 'Reporting & Analytics',
    documentationUrl: 'https://docs.example.com/analytics/reports'
  },
  {
    templateId: 'help-analytics',
    pageId: 'help-analytics',
    title: 'Help Analytics Dashboard',
    description: 'Monitor help section engagement and identify content improvement opportunities.',
    tips: JSON.stringify(['Review analytics monthly to identify trends', 'Focus improvements on low-engagement pages', 'Use metrics to guide help content creation', 'Share analytics with your content team']),
    shortcuts: JSON.stringify(['View top pages', 'Export data']),
    relatedResources: JSON.stringify([{title: 'Help Content Management', url: '/help-content-management'}]),
    videoUrl: 'https://example.com/videos/help-analytics',
    videoTitle: 'Help Analytics Dashboard',
    documentationUrl: 'https://docs.example.com/admin/help-analytics'
  },
  {
    templateId: 'help-content-management',
    pageId: 'help-content-management',
    title: 'Help Content Management CMS',
    description: 'Create and manage help templates for all platform pages.',
    tips: JSON.stringify(['Keep help content concise and focused', 'Use clear language that users understand', 'Add tips and best practices to templates', 'Link related pages for better navigation']),
    shortcuts: JSON.stringify(['Ctrl+N: New Template', 'Edit existing']),
    relatedResources: JSON.stringify([{title: 'Help Analytics', url: '/help-analytics'}]),
    videoUrl: 'https://example.com/videos/help-content-management',
    videoTitle: 'Help Content Management CMS',
    documentationUrl: 'https://docs.example.com/admin/help-content'
  }
];

// Generate SQL INSERT statements
const sqlStatements = helpTemplates.map(template => {
  return `INSERT INTO help_content_management (tenantId, templateId, pageId, title, description, tips, shortcuts, relatedResources, videoUrl, videoTitle, documentationUrl, isActive, createdAt, updatedAt)
SELECT id, '${template.templateId}', '${template.pageId}', '${template.title}', '${template.description}', '${template.tips.replace(/'/g, "\\'")}', '${template.shortcuts.replace(/'/g, "\\'")}', '${template.relatedResources.replace(/'/g, "\\'")}', '${template.videoUrl}', '${template.videoTitle}', '${template.documentationUrl}', true, NOW(), NOW()
FROM tenants LIMIT 1;`;
});

const sqlPath = path.join(__dirname, 'seedHelpTemplates.sql');
fs.writeFileSync(sqlPath, sqlStatements.join('\n'), 'utf-8');

console.log(`✅ Generated SQL INSERT statements for ${helpTemplates.length} help templates`);
console.log(`📁 SQL file saved to: ${sqlPath}`);
console.log(`\n📊 Templates prepared for insertion:`);
helpTemplates.forEach(t => {
  console.log(`  - ${t.pageId}: ${t.title}`);
});
console.log(`\n📝 To insert templates, run:`);
console.log(`   mysql -u user -p database < ${sqlPath}`);
