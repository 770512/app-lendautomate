-- Insert help templates for top 24 most-used pages
-- Dashboard
INSERT INTO help_content_management (tenantId, templateId, pageId, title, description, tips, shortcuts, relatedResources, videoUrl, videoTitle, documentationUrl, isActive)
SELECT id, 'dashboard', 'dashboard', 'Executive Dashboard', 'High-level overview of key business metrics and portfolio performance.', 
  JSON_ARRAY('Check your dashboard daily to stay informed', 'Investigate any red trend indicators immediately', 'Use metric cards to drill down into problem areas', 'Set up custom alerts for critical metrics'),
  JSON_ARRAY('Ctrl+D: Go to Dashboard', 'Click metric cards to drill down'),
  JSON_ARRAY(JSON_OBJECT('title', 'Leads', 'url', '/leads'), JSON_OBJECT('title', 'Deals', 'url', '/deals'), JSON_OBJECT('title', 'Loans', 'url', '/loans'), JSON_OBJECT('title', 'Reports', 'url', '/reports')),
  'https://example.com/videos/dashboard-overview',
  'Dashboard Overview',
  'https://docs.example.com/getting-started/dashboard',
  true
FROM tenants LIMIT 1;

-- Leads
INSERT INTO help_content_management (tenantId, templateId, pageId, title, description, tips, shortcuts, relatedResources, videoUrl, videoTitle, documentationUrl, isActive)
SELECT id, 'leads', 'leads', 'Managing Leads', 'Create, track, and manage borrower leads throughout the origination process.',
  JSON_ARRAY('Update lead status regularly to keep team informed', 'Qualify leads within 48 hours of intake', 'Set follow-up reminders for leads needing more information', 'Archive rejected leads for compliance records'),
  JSON_ARRAY('Ctrl+N: New Lead', 'Filter by status'),
  JSON_ARRAY(JSON_OBJECT('title', 'Deals', 'url', '/deals'), JSON_OBJECT('title', 'Lead Details', 'url', '/lead-detail')),
  'https://example.com/videos/managing-leads',
  'Managing Leads',
  'https://docs.example.com/origination/leads',
  true
FROM tenants LIMIT 1;

-- Deals
INSERT INTO help_content_management (tenantId, templateId, pageId, title, description, tips, shortcuts, relatedResources, videoUrl, videoTitle, documentationUrl, isActive)
SELECT id, 'deals', 'deals', 'Deal Management', 'Manage loan deals from creation through closing with comprehensive tracking.',
  JSON_ARRAY('Review deals daily to identify bottlenecks', 'Address compliance issues immediately', 'Keep borrower communication current', 'Document all deal changes for audit trail'),
  JSON_ARRAY('Ctrl+D: New Deal', 'Filter by stage'),
  JSON_ARRAY(JSON_OBJECT('title', 'Leads', 'url', '/leads'), JSON_OBJECT('title', 'Deal Details', 'url', '/deal-detail'), JSON_OBJECT('title', 'Documents', 'url', '/documents')),
  'https://example.com/videos/deal-management',
  'Deal Management',
  'https://docs.example.com/origination/deals',
  true
FROM tenants LIMIT 1;

-- Loans
INSERT INTO help_content_management (tenantId, templateId, pageId, title, description, tips, shortcuts, relatedResources, videoUrl, videoTitle, documentationUrl, isActive)
SELECT id, 'loans', 'loans', 'Loan Servicing', 'Manage active loans including payments, escrow, and borrower communication.',
  JSON_ARRAY('Record payments promptly to keep records current', 'Review delinquent loans daily', 'Update escrow balances when tax/insurance bills arrive', 'Communicate escrow adjustments to borrowers clearly'),
  JSON_ARRAY('Ctrl+L: New Payment', 'Filter by payment status'),
  JSON_ARRAY(JSON_OBJECT('title', 'Loan Details', 'url', '/loan-detail'), JSON_OBJECT('title', 'Collections', 'url', '/collections'), JSON_OBJECT('title', 'Delinquent Loans', 'url', '/delinquent-loans')),
  'https://example.com/videos/loan-servicing',
  'Loan Servicing',
  'https://docs.example.com/servicing/loans',
  true
FROM tenants LIMIT 1;

-- Collections
INSERT INTO help_content_management (tenantId, templateId, pageId, title, description, tips, shortcuts, relatedResources, videoUrl, videoTitle, documentationUrl, isActive)
SELECT id, 'collections', 'collections', 'Collections Management', 'Manage delinquent accounts and collection activities with compliance tracking.',
  JSON_ARRAY('Follow FDCPA guidelines for all collection activities', 'Document all collection attempts with dates and outcomes', 'Offer payment arrangements to facilitate resolution', 'Monitor payment arrangements for compliance'),
  JSON_ARRAY('Ctrl+C: New Collection', 'Filter by delinquency days'),
  JSON_ARRAY(JSON_OBJECT('title', 'Loans', 'url', '/loans'), JSON_OBJECT('title', 'Delinquent Loans', 'url', '/delinquent-loans')),
  'https://example.com/videos/collections',
  'Collections Management',
  'https://docs.example.com/servicing/collections',
  true
FROM tenants LIMIT 1;

-- Documents
INSERT INTO help_content_management (tenantId, templateId, pageId, title, description, tips, shortcuts, relatedResources, videoUrl, videoTitle, documentationUrl, isActive)
SELECT id, 'documents', 'documents', 'Document Management', 'Organize and manage all loan documents with version control and audit trails.',
  JSON_ARRAY('Keep documents organized by type', 'Use clear file names for easy searching', 'Upload documents promptly to avoid delays', 'Archive old versions for compliance'),
  JSON_ARRAY('Ctrl+U: Upload Document', 'Search by name'),
  JSON_ARRAY(JSON_OBJECT('title', 'Deals', 'url', '/deals'), JSON_OBJECT('title', 'Loans', 'url', '/loans')),
  'https://example.com/videos/document-management',
  'Document Management',
  'https://docs.example.com/documents',
  true
FROM tenants LIMIT 1;

-- Users
INSERT INTO help_content_management (tenantId, templateId, pageId, title, description, tips, shortcuts, relatedResources, videoUrl, videoTitle, documentationUrl, isActive)
SELECT id, 'users', 'users', 'User Management', 'Create and manage user accounts with role-based access control.',
  JSON_ARRAY('Assign appropriate roles based on job responsibilities', 'Review user roles quarterly for accuracy', 'Deactivate users who leave the organization', 'Document role changes for audit purposes'),
  JSON_ARRAY('Ctrl+U: New User'),
  JSON_ARRAY(JSON_OBJECT('title', 'Roles', 'url', '/roles'), JSON_OBJECT('title', 'Tenant Config', 'url', '/tenant-config')),
  'https://example.com/videos/user-management',
  'User Management',
  'https://docs.example.com/admin/users',
  true
FROM tenants LIMIT 1;

-- Reports
INSERT INTO help_content_management (tenantId, templateId, pageId, title, description, tips, shortcuts, relatedResources, videoUrl, videoTitle, documentationUrl, isActive)
SELECT id, 'reports', 'reports', 'Reporting & Analytics', 'Generate comprehensive reports on portfolio performance and compliance.',
  JSON_ARRAY('Use pre-built reports for standard reporting needs', 'Create custom reports for specific analysis', 'Schedule reports for regular distribution', 'Export reports in appropriate format for audience'),
  JSON_ARRAY('Ctrl+R: New Report'),
  JSON_ARRAY(JSON_OBJECT('title', 'Dashboard', 'url', '/dashboard'), JSON_OBJECT('title', 'Analytics', 'url', '/analytics')),
  'https://example.com/videos/reports',
  'Reporting & Analytics',
  'https://docs.example.com/analytics/reports',
  true
FROM tenants LIMIT 1;

-- Help Analytics
INSERT INTO help_content_management (tenantId, templateId, pageId, title, description, tips, shortcuts, relatedResources, videoUrl, videoTitle, documentationUrl, isActive)
SELECT id, 'help-analytics', 'help-analytics', 'Help Analytics Dashboard', 'Monitor help section engagement and identify content improvement opportunities.',
  JSON_ARRAY('Review analytics monthly to identify trends', 'Focus improvements on low-engagement pages', 'Use metrics to guide help content creation', 'Share analytics with your content team'),
  JSON_ARRAY('View top pages', 'Export data'),
  JSON_ARRAY(JSON_OBJECT('title', 'Help Content Management', 'url', '/help-content-management')),
  'https://example.com/videos/help-analytics',
  'Help Analytics Dashboard',
  'https://docs.example.com/admin/help-analytics',
  true
FROM tenants LIMIT 1;

-- Help Content Management
INSERT INTO help_content_management (tenantId, templateId, pageId, title, description, tips, shortcuts, relatedResources, videoUrl, videoTitle, documentationUrl, isActive)
SELECT id, 'help-content-management', 'help-content-management', 'Help Content Management CMS', 'Create and manage help templates for all platform pages.',
  JSON_ARRAY('Keep help content concise and focused', 'Use clear language that users understand', 'Add tips and best practices to templates', 'Link related pages for better navigation'),
  JSON_ARRAY('Ctrl+N: New Template', 'Edit existing'),
  JSON_ARRAY(JSON_OBJECT('title', 'Help Analytics', 'url', '/help-analytics')),
  'https://example.com/videos/help-content-management',
  'Help Content Management CMS',
  'https://docs.example.com/admin/help-content',
  true
FROM tenants LIMIT 1;
