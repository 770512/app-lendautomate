
INSERT INTO help_content_management (
  page_id, title, description, sections, related_pages, 
  video_url, documentation_url, is_active, created_at, updated_at
) VALUES (
  'dashboard',
  'Executive Dashboard',
  'High-level overview of key business metrics and portfolio performance.',
  '[{"title":"Dashboard Overview","content":"Your dashboard displays real-time metrics for your entire portfolio: Total AUM (Assets Under Management), active deals in pipeline, delinquent loans, and fund investor counts. These metrics update automatically as transactions occur.","tips":[]},{"title":"Key Metrics Cards","content":"Each metric card shows current status with trend indicators. Green indicates positive trends, red indicates concerns. Click any card to drill down into detailed views for that metric category.","tips":[]},{"title":"Quick Actions","content":"Use Quick Actions to create new leads, start new deals, or access frequently used features. These shortcuts save time on common tasks.","tips":[]},{"title":"Tips for Dashboard Use","tips":["Check your dashboard daily to stay informed","Investigate any red trend indicators immediately","Use metric cards to drill down into problem areas","Set up custom alerts for critical metrics"]}]',
  '["leads","deals","loans","reports"]',
  'https://example.com/videos/dashboard-overview',
  'https://docs.example.com/getting-started/dashboard',
  true,
  NOW(),
  NOW()
);

INSERT INTO help_content_management (
  page_id, title, description, sections, related_pages, 
  video_url, documentation_url, is_active, created_at, updated_at
) VALUES (
  'leads',
  'Managing Leads',
  'Create, track, and manage borrower leads throughout the origination process.',
  '[{"title":"Lead Overview","content":"The Leads page displays all borrower inquiries and applications. Each lead shows borrower name, loan amount, property details, and current status. Use filters to focus on specific lead statuses or loan types.","tips":[]},{"title":"Creating New Leads","content":"Click \'New Lead\' to start the intake process. Enter borrower contact information, desired loan amount, property address, and loan type. The system validates all entries and provides real-time feedback.","tips":[]},{"title":"Lead Qualification","content":"Qualify leads by reviewing their financial information and comparing against your lending criteria. The system highlights any potential issues that may affect approval.","tips":[]},{"title":"Converting to Deals","content":"Once a lead is qualified and ready to proceed, convert it to a formal deal. This moves the lead into your underwriting pipeline and triggers document collection workflows.","tips":[]},{"title":"Tips for Lead Management","tips":["Update lead status regularly to keep team informed","Qualify leads within 48 hours of intake","Set follow-up reminders for leads needing more information","Archive rejected leads for compliance records"]}]',
  '["deals","lead-detail","lead-intake"]',
  'https://example.com/videos/managing-leads',
  'https://docs.example.com/origination/leads',
  true,
  NOW(),
  NOW()
);

INSERT INTO help_content_management (
  page_id, title, description, sections, related_pages, 
  video_url, documentation_url, is_active, created_at, updated_at
) VALUES (
  'deals',
  'Deal Management',
  'Manage loan deals from creation through closing with comprehensive tracking.',
  '[{"title":"Deal Pipeline","content":"View all deals organized by stage: Application, Processing, Underwriting, Approval, Clear to Close, Closing, and Funded. Each stage shows the number of deals and average time in stage.","tips":[]},{"title":"Deal Stages Explained","content":"Application: Initial deal creation. Processing: Document collection and verification. Underwriting: Credit and property analysis. Approval: Final underwriting decision. Clear to Close: Final preparations. Closing: Loan closing and funding. Funded: Loan completed and in servicing.","tips":[]},{"title":"Deal Status Tracking","content":"Each deal shows current status, days in current stage, and next required action. Red indicators show deals that are delayed or have compliance issues.","tips":[]},{"title":"Bulk Actions","content":"Select multiple deals to perform bulk actions: update status, assign to team members, or export data. This saves time when managing multiple deals.","tips":[]},{"title":"Tips for Deal Management","tips":["Review deals daily to identify bottlenecks","Address compliance issues immediately","Keep borrower communication current","Document all deal changes for audit trail"]}]',
  '["leads","deal-detail","deal-create","documents"]',
  'https://example.com/videos/deal-management',
  'https://docs.example.com/origination/deals',
  true,
  NOW(),
  NOW()
);

INSERT INTO help_content_management (
  page_id, title, description, sections, related_pages, 
  video_url, documentation_url, is_active, created_at, updated_at
) VALUES (
  'deal-detail',
  'Deal Details & Management',
  'Comprehensive view of individual deal with all documents and status tracking.',
  '[{"title":"Deal Summary","content":"View complete deal information: borrower details, loan terms, property information, and current stage. This is your central hub for managing individual deals.","tips":[]},{"title":"Document Management","content":"Upload, download, and organize all deal documents. The system tracks document versions and maintains an audit trail. Required documents are highlighted in red until uploaded.","tips":[]},{"title":"Compliance Status","content":"Review compliance checks for the deal. Green checkmarks indicate compliance; yellow or red flags require attention before proceeding to next stage.","tips":[]},{"title":"Communication & Notes","content":"Add internal notes and track borrower communication. All entries are timestamped and attributed to the user who made them, creating a complete audit trail.","tips":[]},{"title":"Tips for Deal Details","tips":["Review compliance status before advancing stages","Keep document checklist current","Document all borrower communications","Update deal notes regularly for team awareness"]}]',
  '["deals","documents","deal-create"]',
  'https://example.com/videos/deal-details',
  'https://docs.example.com/origination/deal-details',
  true,
  NOW(),
  NOW()
);

INSERT INTO help_content_management (
  page_id, title, description, sections, related_pages, 
  video_url, documentation_url, is_active, created_at, updated_at
) VALUES (
  'loans',
  'Loan Servicing',
  'Manage active loans including payments, escrow, and borrower communication.',
  '[{"title":"Loan Portfolio View","content":"View all active loans with key information: borrower name, outstanding balance, next payment due date, and payment status. Use filters to focus on specific loan types or payment statuses.","tips":[]},{"title":"Recording Payments","content":"Record loan payments including principal, interest, and escrow amounts. The system automatically updates the loan balance and calculates the next payment date.","tips":[]},{"title":"Payment Status Indicators","content":"Green indicates current payments, yellow indicates upcoming payments, red indicates delinquent payments. Use these indicators to prioritize collection activities.","tips":[]},{"title":"Escrow Management","content":"Track escrow accounts for taxes and insurance. The system calculates escrow balances and alerts you when adjustments are needed based on tax and insurance bills.","tips":[]},{"title":"Tips for Loan Servicing","tips":["Record payments promptly to keep records current","Review delinquent loans daily","Update escrow balances when tax/insurance bills arrive","Communicate escrow adjustments to borrowers clearly"]}]',
  '["loan-detail","collections","delinquent-loans","payoff-requests"]',
  'https://example.com/videos/loan-servicing',
  'https://docs.example.com/servicing/loans',
  true,
  NOW(),
  NOW()
);

INSERT INTO help_content_management (
  page_id, title, description, sections, related_pages, 
  video_url, documentation_url, is_active, created_at, updated_at
) VALUES (
  'loan-detail',
  'Individual Loan Management',
  'Detailed view of a single loan with payment history and communication.',
  '[{"title":"Loan Summary","content":"View complete loan details: original amount, current balance, interest rate, payment schedule, and borrower information. This page is your central hub for managing individual loans.","tips":[]},{"title":"Payment History","content":"View all payments recorded against the loan including dates, amounts, and payment methods. The system maintains a complete audit trail of all transactions.","tips":[]},{"title":"Next Payment Information","content":"See the next payment due date, amount due, and payment address. Share this information with borrowers or use it for payment reminders.","tips":[]},{"title":"Borrower Communication","content":"Track all communication with the borrower including calls, emails, and letters. Document all important conversations for compliance.","tips":[]},{"title":"Tips for Loan Management","tips":["Review payment history for discrepancies","Keep borrower contact information current","Document all borrower interactions","Monitor loan balance for accuracy"]}]',
  '["loans","collections","payoff-requests"]',
  'https://example.com/videos/loan-details',
  'https://docs.example.com/servicing/loan-details',
  true,
  NOW(),
  NOW()
);

INSERT INTO help_content_management (
  page_id, title, description, sections, related_pages, 
  video_url, documentation_url, is_active, created_at, updated_at
) VALUES (
  'delinquent-loans',
  'Delinquent Loan Management',
  'Track and manage loans that are past due with collection strategies.',
  '[{"title":"Delinquency Overview","content":"View all delinquent loans organized by days past due: 30 days, 60 days, 90+ days. The system highlights high-risk accounts requiring immediate attention.","tips":[]},{"title":"Collection Strategy","content":"For each delinquent loan, the system recommends collection actions based on delinquency age and borrower profile. Follow these recommendations to maximize collection success.","tips":[]},{"title":"Recording Collection Activities","content":"Document all collection attempts: calls, letters, and payment arrangements. The system tracks all activities and maintains compliance documentation.","tips":[]},{"title":"Resolution Outcomes","content":"Track how delinquent accounts are resolved: payment received, payment arrangement made, loan modified, or charged off. Maintain detailed records for compliance.","tips":[]},{"title":"Tips for Delinquent Loan Management","tips":["Contact borrowers within 5 days of delinquency","Offer payment arrangements to facilitate resolution","Document all collection attempts","Escalate to legal if payment arrangements fail"]}]',
  '["loans","collections","loan-detail"]',
  'https://example.com/videos/delinquent-loans',
  'https://docs.example.com/servicing/delinquent-loans',
  true,
  NOW(),
  NOW()
);

INSERT INTO help_content_management (
  page_id, title, description, sections, related_pages, 
  video_url, documentation_url, is_active, created_at, updated_at
) VALUES (
  'collections',
  'Collections Management',
  'Manage delinquent accounts and collection activities with compliance tracking.',
  '[{"title":"Collections Dashboard","content":"View all accounts in collections with delinquency status, collection stage, and contact history. Prioritize accounts by days delinquent for maximum recovery.","tips":[]},{"title":"Collection Activities","content":"Record collection calls, letters, and payment arrangements. The system tracks all activities and maintains compliance documentation automatically.","tips":[]},{"title":"Compliance Requirements","content":"The system ensures all collection activities comply with FDCPA and other applicable regulations. Review compliance alerts before contacting borrowers.","tips":[]},{"title":"Payment Arrangements","content":"Create and track payment arrangements with delinquent borrowers. The system monitors arrangement compliance and alerts you if payments are missed.","tips":[]},{"title":"Tips for Collections","tips":["Follow FDCPA guidelines for all collection activities","Document all collection attempts with dates and outcomes","Offer payment arrangements to facilitate resolution","Monitor payment arrangements for compliance"]}]',
  '["loans","delinquent-loans","loan-detail"]',
  'https://example.com/videos/collections',
  'https://docs.example.com/servicing/collections',
  true,
  NOW(),
  NOW()
);

INSERT INTO help_content_management (
  page_id, title, description, sections, related_pages, 
  video_url, documentation_url, is_active, created_at, updated_at
) VALUES (
  'documents',
  'Document Management',
  'Organize and manage all loan documents with version control and audit trails.',
  '[{"title":"Document Organization","content":"All documents are organized by deal or loan. Each document shows upload date, file type, and file size. Documents are searchable by name and type.","tips":[]},{"title":"Uploading Documents","content":"Click \'Upload\' to add documents. The system accepts PDF, Word, Excel, and image files. Ensure documents are clear and legible for best results.","tips":[]},{"title":"Version Control","content":"The system tracks all document versions. When you upload a new version of a document, the old version is archived but remains accessible for historical reference.","tips":[]},{"title":"Document Access","content":"Control who can access each document based on user roles and permissions. Sensitive documents can be restricted to specific team members.","tips":[]},{"title":"Tips for Document Management","tips":["Keep documents organized by type","Use clear file names for easy searching","Upload documents promptly to avoid delays","Archive old versions for compliance"]}]',
  '["deals","loans","deal-detail"]',
  'https://example.com/videos/document-management',
  'https://docs.example.com/documents',
  true,
  NOW(),
  NOW()
);

INSERT INTO help_content_management (
  page_id, title, description, sections, related_pages, 
  video_url, documentation_url, is_active, created_at, updated_at
) VALUES (
  'users',
  'User Management',
  'Create and manage user accounts with role-based access control.',
  '[{"title":"User Administration","content":"Add new users to the system by entering their name, email, and assigning roles. The system sends an invitation email with setup instructions.","tips":[]},{"title":"User Roles","content":"Assign roles that determine what features and data each user can access. Available roles: Admin (full access), Officer (origination/servicing), Processor (data entry), Viewer (read-only).","tips":[]},{"title":"Permissions Management","content":"Control what data and features each user can access. Permissions are based on user role and can be further restricted by team or portfolio.","tips":[]},{"title":"User Deactivation","content":"Deactivate users who no longer need access. Deactivated users cannot log in but their records remain for audit purposes.","tips":[]},{"title":"Tips for User Management","tips":["Assign appropriate roles based on job responsibilities","Review user roles quarterly for accuracy","Deactivate users who leave the organization","Document role changes for audit purposes"]}]',
  '["roles","tenant-config"]',
  'https://example.com/videos/user-management',
  'https://docs.example.com/admin/users',
  true,
  NOW(),
  NOW()
);

INSERT INTO help_content_management (
  page_id, title, description, sections, related_pages, 
  video_url, documentation_url, is_active, created_at, updated_at
) VALUES (
  'reports',
  'Reporting & Analytics',
  'Generate comprehensive reports on portfolio performance and compliance.',
  '[{"title":"Report Types","content":"Generate various reports: origination reports (pipeline, conversion rates), servicing reports (payment status, delinquency), compliance reports, and investor reports.","tips":[]},{"title":"Running Reports","content":"Select a report type, set date range and filters, then click \'Generate\'. Reports display in your browser and can be exported as PDF or Excel.","tips":[]},{"title":"Report Customization","content":"Customize reports with filters (loan type, status, date range) and metrics (count, average, total). Save custom report configurations for future use.","tips":[]},{"title":"Scheduled Reports","content":"Schedule reports to run automatically and be delivered via email. Set up daily, weekly, or monthly reports for regular distribution to stakeholders.","tips":[]},{"title":"Tips for Reporting","tips":["Use pre-built reports for standard reporting needs","Create custom reports for specific analysis","Schedule reports for regular distribution","Export reports in appropriate format for audience"]}]',
  '["dashboard","analytics"]',
  'https://example.com/videos/reports',
  'https://docs.example.com/analytics/reports',
  true,
  NOW(),
  NOW()
);

INSERT INTO help_content_management (
  page_id, title, description, sections, related_pages, 
  video_url, documentation_url, is_active, created_at, updated_at
) VALUES (
  'tenant-config',
  'Tenant Configuration',
  'Configure system settings for your organization including products and workflows.',
  '[{"title":"Organization Settings","content":"Configure basic organization information: company name, logo, contact details, and branding. These settings appear throughout the system.","tips":[]},{"title":"Product Configuration","content":"Define loan products your organization offers: loan types, terms, rates, and eligibility criteria. The system uses these definitions for deal validation.","tips":[]},{"title":"Workflow Configuration","content":"Customize workflows to match your business processes. Define deal stages, required documents, and approval workflows.","tips":[]},{"title":"Integration Settings","content":"Configure integrations with external systems: email providers, document signing services, and data feeds.","tips":[]},{"title":"Tips for Configuration","tips":["Keep organization information current","Update products when offerings change","Test workflows thoroughly before implementation","Document all configuration changes"]}]',
  '["users","roles"]',
  'https://example.com/videos/tenant-config',
  'https://docs.example.com/admin/configuration',
  true,
  NOW(),
  NOW()
);

INSERT INTO help_content_management (
  page_id, title, description, sections, related_pages, 
  video_url, documentation_url, is_active, created_at, updated_at
) VALUES (
  'roles',
  'Role & Permission Management',
  'Configure roles and permissions to control user access.',
  '[{"title":"Understanding Roles","content":"Roles define what features and data users can access. Standard roles: Admin (full access), Officer (origination/servicing), Processor (data entry), Viewer (read-only).","tips":[]},{"title":"Permission Configuration","content":"Configure permissions for each role: which modules they can access, what actions they can perform, and what data they can view.","tips":[]},{"title":"Custom Roles","content":"Create custom roles for specific business needs. Custom roles inherit from standard roles and can be further customized.","tips":[]},{"title":"Role Assignment","content":"Assign roles to users based on their job responsibilities. Users can have multiple roles if needed.","tips":[]},{"title":"Tips for Role Management","tips":["Use standard roles when possible","Follow principle of least privilege","Review permissions quarterly","Document custom role requirements"]}]',
  '["users","tenant-config"]',
  'https://example.com/videos/role-management',
  'https://docs.example.com/admin/roles',
  true,
  NOW(),
  NOW()
);

INSERT INTO help_content_management (
  page_id, title, description, sections, related_pages, 
  video_url, documentation_url, is_active, created_at, updated_at
) VALUES (
  'lead-detail',
  'Lead Details & Tracking',
  'Comprehensive view of individual lead information and communication history.',
  '[{"title":"Lead Information","content":"View all lead details: contact information, loan requirements, property details, and communication history. Keep this information updated for accurate tracking.","tips":[]},{"title":"Lead Qualification","content":"Use the qualification checklist to determine if a lead meets your lending criteria. The system provides guidance on required documentation and next steps.","tips":[]},{"title":"Converting to Deal","content":"Once a lead is qualified, convert it to a deal to begin formal loan origination. The system preserves all lead information in the deal record.","tips":[]},{"title":"Lead History","content":"View complete history of all interactions with the lead: calls, emails, status changes, and notes. This creates a complete audit trail.","tips":[]},{"title":"Tips for Lead Tracking","tips":["Update lead information as you learn more","Track all communication attempts","Document reasons for lead rejection or conversion","Follow up with borderline leads after 30 days"]}]',
  '["leads","deals","deal-create"]',
  'https://example.com/videos/lead-details',
  'https://docs.example.com/origination/lead-details',
  true,
  NOW(),
  NOW()
);

INSERT INTO help_content_management (
  page_id, title, description, sections, related_pages, 
  video_url, documentation_url, is_active, created_at, updated_at
) VALUES (
  'deal-create',
  'Creating New Deals',
  'Step-by-step guide to creating new loan deals with required information.',
  '[{"title":"Deal Information","content":"Enter loan amount, property address, loan term, and interest rate. The system calculates key metrics automatically.","tips":[]},{"title":"Borrower Information","content":"Verify or update borrower contact information, employment details, and financial data. This information is used for compliance checks.","tips":[]},{"title":"Property Information","content":"Enter property address, property type, and estimated value. The system validates property information and flags any discrepancies.","tips":[]},{"title":"Document Upload","content":"Upload all required documents: pay stubs, tax returns, bank statements, credit report, and appraisal. The system validates document types.","tips":[]},{"title":"Tips for Deal Creation","tips":["Double-check loan amounts for accuracy","Ensure property address matches the appraisal","Upload documents promptly to avoid delays","Set realistic closing dates"]}]',
  '["deals","deal-detail","documents"]',
  'https://example.com/videos/creating-deals',
  'https://docs.example.com/origination/deal-creation',
  true,
  NOW(),
  NOW()
);

INSERT INTO help_content_management (
  page_id, title, description, sections, related_pages, 
  video_url, documentation_url, is_active, created_at, updated_at
) VALUES (
  'compliance-chatbot',
  'Compliance Chatbot Assistant',
  'AI-powered assistant for compliance questions and document analysis.',
  '[{"title":"Getting Started","content":"The Compliance Chatbot uses AI to answer your compliance questions and analyze documents for regulatory compliance. Type your question or upload a document.","tips":[]},{"title":"Asking Questions","content":"Ask specific compliance questions about regulations, disclosure requirements, or procedures. The AI provides guidance based on current regulatory requirements.","tips":[]},{"title":"Document Analysis","content":"Upload loan documents, disclosures, or compliance files. The AI analyzes them against regulatory requirements and flags potential issues.","tips":[]},{"title":"Compliance Guidance","content":"The chatbot provides real-time compliance guidance to help you stay compliant with applicable regulations.","tips":[]},{"title":"Tips for Chatbot Use","tips":["Ask specific questions for best results","Upload documents for automated analysis","Review AI recommendations with your compliance team","Escalate complex issues to your compliance team"]}]',
  '["compliance-metrics","regulatory-reporting"]',
  'https://example.com/videos/compliance-chatbot',
  'https://docs.example.com/compliance/chatbot',
  true,
  NOW(),
  NOW()
);

INSERT INTO help_content_management (
  page_id, title, description, sections, related_pages, 
  video_url, documentation_url, is_active, created_at, updated_at
) VALUES (
  'help-analytics',
  'Help Analytics Dashboard',
  'Monitor help section engagement and identify content improvement opportunities.',
  '[{"title":"Analytics Overview","content":"View key metrics about help section usage: total views, engagement rate, most-viewed pages, and average time spent. Use these metrics to identify popular and underutilized help content.","tips":[]},{"title":"Engagement Metrics","content":"Track how users interact with help sections: views, expands, clicks, and searches. These metrics indicate which help content is most valuable to users.","tips":[]},{"title":"Top Pages","content":"See which pages have the most help section views. This indicates which features users need the most help with.","tips":[]},{"title":"Export Analytics","content":"Export analytics data as CSV for further analysis or reporting. Use this data to guide help content improvements.","tips":[]},{"title":"Tips for Analytics","tips":["Review analytics monthly to identify trends","Focus improvements on low-engagement pages","Use metrics to guide help content creation","Share analytics with your content team"]}]',
  '["help-content-management"]',
  'https://example.com/videos/help-analytics',
  'https://docs.example.com/admin/help-analytics',
  true,
  NOW(),
  NOW()
);

INSERT INTO help_content_management (
  page_id, title, description, sections, related_pages, 
  video_url, documentation_url, is_active, created_at, updated_at
) VALUES (
  'help-content-management',
  'Help Content Management CMS',
  'Create and manage help templates for all platform pages.',
  '[{"title":"Content Management","content":"Create, edit, and delete help templates for platform pages. Each template includes title, description, sections, tips, and related pages.","tips":[]},{"title":"Creating Templates","content":"Click \'Create Template\' and enter page information. Add multiple sections with detailed content and tips. Link related pages for better navigation.","tips":[]},{"title":"Editing Templates","content":"Edit existing templates to update content, add new sections, or improve clarity. Changes are saved immediately and appear in the help section.","tips":[]},{"title":"Managing Resources","content":"Add video URLs and documentation links to templates. These resources provide additional help for users who need more detailed information.","tips":[]},{"title":"Tips for Content Management","tips":["Keep help content concise and focused","Use clear language that users understand","Add tips and best practices to templates","Link related pages for better navigation"]}]',
  '["help-analytics"]',
  'https://example.com/videos/help-content-management',
  'https://docs.example.com/admin/help-content',
  true,
  NOW(),
  NOW()
);

INSERT INTO help_content_management (
  page_id, title, description, sections, related_pages, 
  video_url, documentation_url, is_active, created_at, updated_at
) VALUES (
  'e-sign-queue',
  'E-Sign Queue Management',
  'Manage documents pending electronic signature with status tracking.',
  '[{"title":"E-Sign Queue Overview","content":"View all documents waiting for borrower signatures. Each document shows status, recipient, and deadline. Prioritize documents by deadline.","tips":[]},{"title":"Sending Documents","content":"Select documents to send for signature. The system generates signature links and sends them to borrowers via email.","tips":[]},{"title":"Tracking Status","content":"Monitor signature status: pending, viewed, signed, or expired. The system tracks when documents are viewed and signed.","tips":[]},{"title":"Resending Documents","content":"Resend signature requests to borrowers who haven\'t signed. The system tracks all resend attempts.","tips":[]},{"title":"Tips for E-Sign Management","tips":["Send documents promptly to avoid delays","Follow up on unsigned documents","Track signature deadlines carefully","Archive signed documents for compliance"]}]',
  '["documents","deals"]',
  'https://example.com/videos/e-sign-queue',
  'https://docs.example.com/documents/e-sign',
  true,
  NOW(),
  NOW()
);

INSERT INTO help_content_management (
  page_id, title, description, sections, related_pages, 
  video_url, documentation_url, is_active, created_at, updated_at
) VALUES (
  'payoff-requests',
  'Payoff Request Management',
  'Process and track loan payoff requests from borrowers.',
  '[{"title":"Payoff Request Overview","content":"View all payoff requests with status, payoff amount, and deadline. Prioritize requests by deadline to ensure timely processing.","tips":[]},{"title":"Processing Requests","content":"Calculate payoff amounts including principal, interest, and fees. Generate payoff statements for borrowers.","tips":[]},{"title":"Recording Payoffs","content":"Record payoff payments and close the loan. The system updates all loan records and generates final statements.","tips":[]},{"title":"Tracking Status","content":"Track payoff status: pending, calculated, statement sent, payment received, or closed.","tips":[]},{"title":"Tips for Payoff Management","tips":["Process payoff requests promptly","Calculate accurate payoff amounts","Send payoff statements quickly","Close loans immediately after payoff"]}]',
  '["loans","loan-detail"]',
  'https://example.com/videos/payoff-requests',
  'https://docs.example.com/servicing/payoff-requests',
  true,
  NOW(),
  NOW()
);

INSERT INTO help_content_management (
  page_id, title, description, sections, related_pages, 
  video_url, documentation_url, is_active, created_at, updated_at
) VALUES (
  'fee-analytics',
  'Fee Analytics & Reporting',
  'Track and analyze fees collected across your portfolio.',
  '[{"title":"Fee Overview","content":"View total fees collected by type: origination fees, servicing fees, late fees, and other charges. Track fee trends over time.","tips":[]},{"title":"Fee Breakdown","content":"See fees broken down by loan, deal, or time period. Identify which loans and deals generate the most revenue.","tips":[]},{"title":"Fee Trends","content":"View fee trends over time to identify seasonal patterns or changes in fee collection.","tips":[]},{"title":"Fee Reporting","content":"Generate fee reports for accounting and investor reporting. Export data for further analysis.","tips":[]},{"title":"Tips for Fee Analytics","tips":["Review fee analytics monthly","Investigate unusual fee patterns","Use analytics to guide pricing decisions","Share analytics with accounting team"]}]',
  '["reports","dashboard"]',
  'https://example.com/videos/fee-analytics',
  'https://docs.example.com/analytics/fees',
  true,
  NOW(),
  NOW()
);

INSERT INTO help_content_management (
  page_id, title, description, sections, related_pages, 
  video_url, documentation_url, is_active, created_at, updated_at
) VALUES (
  'reminder-analytics',
  'Reminder Analytics & Tracking',
  'Monitor reminder and notification delivery with success metrics.',
  '[{"title":"Reminder Overview","content":"View all reminders sent: payment reminders, document reminders, and deadline reminders. Track delivery status and recipient responses.","tips":[]},{"title":"Delivery Status","content":"See reminder delivery status: sent, delivered, opened, or failed. Track which reminders are most effective.","tips":[]},{"title":"Reminder Analytics","content":"View analytics on reminder effectiveness: open rates, click rates, and action rates. Use this data to improve reminder content.","tips":[]},{"title":"Reminder History","content":"View complete history of all reminders sent to borrowers. This creates an audit trail for compliance.","tips":[]},{"title":"Tips for Reminder Management","tips":["Send reminders at optimal times","Track reminder effectiveness","Improve reminder content based on analytics","Maintain reminder history for compliance"]}]',
  '["loans","deals"]',
  'https://example.com/videos/reminder-analytics',
  'https://docs.example.com/analytics/reminders',
  true,
  NOW(),
  NOW()
);

INSERT INTO help_content_management (
  page_id, title, description, sections, related_pages, 
  video_url, documentation_url, is_active, created_at, updated_at
) VALUES (
  'funds',
  'Fund Management',
  'Manage investment funds and track investor commitments.',
  '[{"title":"Fund Overview","content":"View all funds with key metrics: total committed capital, deployed capital, and fund status. Track fund performance over time.","tips":[]},{"title":"Fund Details","content":"View detailed information for each fund: investors, commitment amounts, deployment schedule, and performance metrics.","tips":[]},{"title":"Investor Management","content":"Manage fund investors: add new investors, track commitments, and monitor capital calls.","tips":[]},{"title":"Fund Performance","content":"Track fund performance: returns, yield, and risk metrics. Generate performance reports for investors.","tips":[]},{"title":"Tips for Fund Management","tips":["Monitor fund deployment regularly","Track investor commitments carefully","Generate regular performance reports","Communicate with investors promptly"]}]',
  '["fund-detail","investors"]',
  'https://example.com/videos/fund-management',
  'https://docs.example.com/funds',
  true,
  NOW(),
  NOW()
);

INSERT INTO help_content_management (
  page_id, title, description, sections, related_pages, 
  video_url, documentation_url, is_active, created_at, updated_at
) VALUES (
  'investors',
  'Investor Management',
  'Manage investor accounts, commitments, and communications.',
  '[{"title":"Investor Overview","content":"View all investors with key information: committed capital, deployed capital, and fund allocations. Track investor status and communications.","tips":[]},{"title":"Investor Details","content":"View detailed investor information: contact details, commitment amounts, investment history, and performance metrics.","tips":[]},{"title":"Capital Calls","content":"Issue capital calls to investors and track payment status. The system manages the entire capital call process.","tips":[]},{"title":"Investor Communications","content":"Track all communications with investors: emails, calls, and documents. Maintain a complete communication history.","tips":[]},{"title":"Tips for Investor Management","tips":["Keep investor information current","Communicate regularly with investors","Track capital calls carefully","Maintain investor documentation"]}]',
  '["funds","fund-detail"]',
  'https://example.com/videos/investor-management',
  'https://docs.example.com/investors',
  true,
  NOW(),
  NOW()
);