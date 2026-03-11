/**
 * Help Template Injector
 * Applies contextual help templates to pages based on their type and purpose
 */

export const HELP_TEMPLATE_MAPPING: Record<string, string> = {
  // Leads Management
  "leads": "leads_overview",
  "lead-detail": "lead_detail",
  "lead-create": "lead_creation",
  "lead-import": "lead_bulk_import",

  // Deals Management
  "deals": "deals_overview",
  "deal-detail": "deal_detail",
  "deal-create": "deal_creation",
  "deal-underwriting": "deal_underwriting",
  "deal-documents": "deal_documents",

  // Funds Management
  "funds": "funds_overview",
  "fund-detail": "fund_detail",
  "fund-create": "fund_creation",
  "fund-investors": "fund_investors",
  "fund-performance": "fund_performance",

  // Compliance
  "compliance-chatbot": "compliance_chatbot",
  "compliance-documents": "compliance_documents",
  "compliance-reports": "compliance_reports",
  "compliance-audit": "compliance_audit",

  // Borrower Portal
  "borrower-portal": "borrower_portal",
  "borrower-applications": "borrower_applications",
  "borrower-documents": "borrower_documents",
  "borrower-messages": "borrower_messages",

  // Investor Portal
  "investor-portal": "investor_portal",
  "investor-investments": "investor_investments",
  "investor-distributions": "investor_distributions",
  "investor-documents": "investor_documents",

  // Admin
  "admin-users": "admin_users",
  "admin-roles": "admin_roles",
  "admin-audit-log": "admin_audit_log",
  "admin-settings": "admin_settings",
  "admin-llm-monitoring": "admin_llm_monitoring",

  // Broker Management
  "brokers": "brokers_overview",
  "broker-detail": "broker_detail",
  "broker-commissions": "broker_commissions",
  "broker-performance": "broker_performance",

  // Loan Management
  "loans": "loans_overview",
  "loan-detail": "loan_detail",
  "loan-servicing": "loan_servicing",
  "loan-payments": "loan_payments",

  // Analytics
  "analytics-dashboard": "analytics_dashboard",
  "analytics-reports": "analytics_reports",
  "analytics-export": "analytics_export",

  // Delinquency
  "delinquent-loans": "delinquent_loans",
  "delinquency-actions": "delinquency_actions",
  "delinquency-reports": "delinquency_reports",
};

export const HELP_CONTENT: Record<string, { title: string; description: string; tips: string[] }> = {
  leads_overview: {
    title: "Leads Management",
    description: "Manage and track potential borrower leads. Import, qualify, and convert leads into loan applications.",
    tips: [
      "Use bulk import to add multiple leads at once",
      "Set lead status to track progress through the pipeline",
      "Use filters to find leads by source or qualification status",
      "Assign leads to specific loan officers for follow-up",
    ],
  },
  lead_detail: {
    title: "Lead Details",
    description: "View and edit individual lead information including contact details, financial profile, and application status.",
    tips: [
      "Update lead status as it progresses through qualification",
      "Add notes to track communication and follow-ups",
      "View attached documents and financial statements",
      "Convert qualified leads to formal applications",
    ],
  },
  lead_creation: {
    title: "Create New Lead",
    description: "Add a new borrower lead to the system with basic contact and financial information.",
    tips: [
      "Fill in all required fields marked with an asterisk (*)",
      "Add a phone number and email for contact",
      "Specify the loan type and estimated amount",
      "Save and assign to a loan officer immediately",
    ],
  },
  lead_bulk_import: {
    title: "Bulk Lead Import",
    description: "Import multiple leads from a CSV or Excel file to save time on data entry.",
    tips: [
      "Prepare your file with columns: Name, Email, Phone, Loan Type, Amount",
      "Ensure all required fields are populated",
      "Review the preview before confirming import",
      "Duplicates will be flagged for manual review",
    ],
  },
  deals_overview: {
    title: "Deals Management",
    description: "Track loan origination deals from creation through funding and servicing.",
    tips: [
      "Monitor deal status through each stage of the pipeline",
      "Use the dashboard to track underwriting progress",
      "Set deal milestones and track completion",
      "View funding status and expected close dates",
    ],
  },
  deal_detail: {
    title: "Deal Details",
    description: "View comprehensive deal information including borrower profile, loan terms, and underwriting status.",
    tips: [
      "Review all borrower documentation before approval",
      "Check compliance requirements are met",
      "Monitor underwriting timeline and deadlines",
      "Track all deal communications in the activity log",
    ],
  },
  deal_creation: {
    title: "Create New Deal",
    description: "Initiate a new loan origination deal by converting a qualified lead.",
    tips: [
      "Start with a qualified lead in the system",
      "Enter loan terms and borrower preferences",
      "Assign underwriter and compliance reviewer",
      "Set target close date and funding timeline",
    ],
  },
  deal_underwriting: {
    title: "Deal Underwriting",
    description: "Review and approve loan deals through the underwriting process.",
    tips: [
      "Review all required documentation",
      "Run credit and background checks",
      "Verify income and employment",
      "Document all underwriting decisions",
    ],
  },
  deal_documents: {
    title: "Deal Documents",
    description: "Manage all documents associated with a loan deal including applications, disclosures, and closing documents.",
    tips: [
      "Ensure all required disclosures are provided",
      "Track document signing status",
      "Store documents securely for compliance",
      "Generate closing packages automatically",
    ],
  },
  funds_overview: {
    title: "Funds Management",
    description: "Manage investment funds and track investor commitments, capital calls, and distributions.",
    tips: [
      "Monitor fund performance and NAV",
      "Track investor commitments and capital calls",
      "Manage fund distributions and reporting",
      "View fund-level analytics and metrics",
    ],
  },
  fund_detail: {
    title: "Fund Details",
    description: "View detailed information about a specific fund including performance, investors, and holdings.",
    tips: [
      "Review fund performance metrics and returns",
      "View investor list and commitment amounts",
      "Track capital calls and distributions",
      "Access fund documents and reports",
    ],
  },
  fund_creation: {
    title: "Create New Fund",
    description: "Set up a new investment fund with terms, target size, and investor requirements.",
    tips: [
      "Define fund strategy and investment criteria",
      "Set minimum investment and investor requirements",
      "Configure fee structure and carry",
      "Set up reporting schedule and investor communications",
    ],
  },
  fund_investors: {
    title: "Fund Investors",
    description: "Manage fund investors, track commitments, and process capital calls and distributions.",
    tips: [
      "Add new investors and their commitment amounts",
      "Track capital call status and payments",
      "Process distributions and generate statements",
      "Manage investor communications and reporting",
    ],
  },
  fund_performance: {
    title: "Fund Performance",
    description: "View fund performance metrics, returns, and analytics.",
    tips: [
      "Monitor fund NAV and performance metrics",
      "Compare performance to benchmarks",
      "Track IRR and cash-on-cash returns",
      "Generate performance reports for investors",
    ],
  },
  compliance_chatbot: {
    title: "Compliance Chatbot",
    description: "Get instant answers to compliance questions using AI-powered assistance.",
    tips: [
      "Ask questions about TRID, ECOA, and other regulations",
      "Get guidance on disclosure requirements",
      "Learn about fair lending practices",
      "Get help with compliance documentation",
    ],
  },
  compliance_documents: {
    title: "Compliance Documents",
    description: "Manage compliance-related documents and disclosures.",
    tips: [
      "Ensure all required disclosures are provided",
      "Track document delivery and acknowledgment",
      "Maintain compliance document archive",
      "Generate compliance reports",
    ],
  },
  compliance_reports: {
    title: "Compliance Reports",
    description: "Generate and view compliance reports for audits and regulatory filings.",
    tips: [
      "Generate reports by date range and deal type",
      "Export reports for regulatory submission",
      "Track compliance metrics and trends",
      "Maintain audit trail of all reports",
    ],
  },
  compliance_audit: {
    title: "Compliance Audit",
    description: "Conduct compliance audits and track remediation of any issues.",
    tips: [
      "Run automated compliance checks",
      "Review audit findings and recommendations",
      "Track remediation actions and deadlines",
      "Document compliance improvements",
    ],
  },
  borrower_portal: {
    title: "Borrower Portal",
    description: "Access the borrower portal to view applications and manage loan documents.",
    tips: [
      "Log in with your email and password",
      "View application status and next steps",
      "Upload required documents",
      "Contact your loan officer with questions",
    ],
  },
  borrower_applications: {
    title: "Borrower Applications",
    description: "Manage borrower loan applications and track status.",
    tips: [
      "Review application completeness",
      "Request missing documentation",
      "Update application status",
      "Communicate with borrower about progress",
    ],
  },
  borrower_documents: {
    title: "Borrower Documents",
    description: "Manage documents uploaded by borrowers for their applications.",
    tips: [
      "Request specific documents from borrowers",
      "Review uploaded documents for completeness",
      "Download documents for underwriting",
      "Track document expiration dates",
    ],
  },
  borrower_messages: {
    title: "Borrower Messages",
    description: "Communicate with borrowers through secure messaging.",
    tips: [
      "Send messages about application status",
      "Request additional information or documents",
      "Provide updates on loan progress",
      "Maintain communication history",
    ],
  },
  investor_portal: {
    title: "Investor Portal",
    description: "Access the investor portal to view fund investments and performance.",
    tips: [
      "Log in with your email and OTP code",
      "View your investments and allocation",
      "Track distributions and capital calls",
      "Download statements and reports",
    ],
  },
  investor_investments: {
    title: "Investor Investments",
    description: "View details about your fund investments and performance.",
    tips: [
      "See your investment amount and allocation",
      "Track investment performance and returns",
      "View capital call history",
      "Download investment statements",
    ],
  },
  investor_distributions: {
    title: "Investor Distributions",
    description: "View distribution history and upcoming payments.",
    tips: [
      "See distribution history by fund",
      "Track distribution amounts and dates",
      "Download distribution statements",
      "View tax reporting information",
    ],
  },
  investor_documents: {
    title: "Investor Documents",
    description: "Access fund documents and investor reports.",
    tips: [
      "Download fund prospectus and agreements",
      "Access investor reports and statements",
      "View compliance documents",
      "Download tax documents",
    ],
  },
  admin_users: {
    title: "User Management",
    description: "Manage system users and their access permissions.",
    tips: [
      "Add new users and assign roles",
      "Update user permissions and access levels",
      "Deactivate users who no longer need access",
      "Track user activity and login history",
    ],
  },
  admin_roles: {
    title: "Role Management",
    description: "Create and manage user roles and permissions.",
    tips: [
      "Define custom roles for your organization",
      "Assign specific permissions to roles",
      "Review role assignments regularly",
      "Document role responsibilities",
    ],
  },
  admin_audit_log: {
    title: "Audit Log",
    description: "View system activity and changes for compliance and security.",
    tips: [
      "Search audit log by user, date, or action",
      "Review sensitive data access",
      "Track system changes and modifications",
      "Export audit logs for compliance",
    ],
  },
  admin_settings: {
    title: "System Settings",
    description: "Configure system-wide settings and preferences.",
    tips: [
      "Update company information and branding",
      "Configure email and notification settings",
      "Set up integrations with external systems",
      "Manage API keys and access tokens",
    ],
  },
  admin_llm_monitoring: {
    title: "LLM Monitoring Dashboard",
    description: "Monitor AI/LLM usage, costs, and performance metrics.",
    tips: [
      "Track Groq vs Forge provider usage and costs",
      "Monitor rate limit status and alerts",
      "Review A/B test comparisons and recommendations",
      "Optimize provider selection for cost savings",
    ],
  },
  brokers_overview: {
    title: "Broker Management",
    description: "Manage broker relationships and track performance.",
    tips: [
      "Add and manage broker profiles",
      "Track broker performance metrics",
      "Manage broker commissions and payments",
      "View broker deal pipeline",
    ],
  },
  broker_detail: {
    title: "Broker Details",
    description: "View detailed information about a specific broker.",
    tips: [
      "Review broker profile and contact information",
      "View broker deal history and performance",
      "Track commission calculations",
      "Manage broker communications",
    ],
  },
  broker_commissions: {
    title: "Broker Commissions",
    description: "Calculate and manage broker commission payments.",
    tips: [
      "Review commission calculations by deal",
      "Track commission payment status",
      "Generate commission statements",
      "Process commission payments",
    ],
  },
  broker_performance: {
    title: "Broker Performance",
    description: "Analyze broker performance and productivity metrics.",
    tips: [
      "View deals closed by broker",
      "Track average deal size and volume",
      "Monitor commission earnings",
      "Compare broker performance metrics",
    ],
  },
  loans_overview: {
    title: "Loan Management",
    description: "Manage and track all loans in the portfolio.",
    tips: [
      "View loan status and key metrics",
      "Track loan performance and payments",
      "Monitor loan aging and delinquency",
      "Generate loan reports and analytics",
    ],
  },
  loan_detail: {
    title: "Loan Details",
    description: "View comprehensive loan information and transaction history.",
    tips: [
      "Review loan terms and borrower information",
      "Track payment history and status",
      "View loan documents and disclosures",
      "Monitor loan performance metrics",
    ],
  },
  loan_servicing: {
    title: "Loan Servicing",
    description: "Manage loan servicing operations including payments and collections.",
    tips: [
      "Process loan payments and adjustments",
      "Track escrow accounts and tax/insurance",
      "Manage loan modifications and refinances",
      "Handle borrower inquiries and disputes",
    ],
  },
  loan_payments: {
    title: "Loan Payments",
    description: "Track and process loan payments.",
    tips: [
      "Record payment receipts and apply to loans",
      "Track payment history and aging",
      "Generate payment statements",
      "Process late payments and collections",
    ],
  },
  analytics_dashboard: {
    title: "Analytics Dashboard",
    description: "View key metrics and analytics about your business.",
    tips: [
      "Monitor pipeline and conversion metrics",
      "Track fund performance and returns",
      "View loan portfolio analytics",
      "Analyze broker and loan officer performance",
    ],
  },
  analytics_reports: {
    title: "Analytics Reports",
    description: "Generate detailed reports for business analysis.",
    tips: [
      "Generate reports by date range and criteria",
      "Export reports to Excel or PDF",
      "Schedule recurring reports",
      "Share reports with stakeholders",
    ],
  },
  analytics_export: {
    title: "Data Export",
    description: "Export data for external analysis and reporting.",
    tips: [
      "Select data to export by date and criteria",
      "Choose export format (CSV, Excel, PDF)",
      "Schedule recurring exports",
      "Download and analyze exported data",
    ],
  },
  delinquent_loans: {
    title: "Delinquent Loans",
    description: "Monitor and manage delinquent loans.",
    tips: [
      "View delinquent loans by age and amount",
      "Track collection activity and status",
      "Generate delinquency reports",
      "Manage loan modifications and workout plans",
    ],
  },
  delinquency_actions: {
    title: "Delinquency Actions",
    description: "Take action on delinquent loans including collections and legal proceedings.",
    tips: [
      "Log collection calls and communications",
      "Track payment arrangements and plans",
      "Manage legal proceedings and foreclosures",
      "Document all collection activities",
    ],
  },
  delinquency_reports: {
    title: "Delinquency Reports",
    description: "Generate reports on delinquent loans and collection performance.",
    tips: [
      "Generate aging analysis reports",
      "Track collection rates and recovery",
      "Monitor legal proceedings status",
      "Analyze delinquency trends",
    ],
  },
};

/**
 * Get help content for a specific page
 */
export function getHelpContent(pageKey: string) {
  const templateKey = HELP_TEMPLATE_MAPPING[pageKey];
  if (!templateKey) return null;
  return HELP_CONTENT[templateKey] || null;
}

/**
 * Get all pages that are missing help templates
 */
export function getMissingHelpPages(allPages: string[]): string[] {
  return allPages.filter((page) => !HELP_TEMPLATE_MAPPING[page]);
}

/**
 * Get coverage statistics
 */
export function getHelpCoverageStats(allPages: string[]) {
  const missing = getMissingHelpPages(allPages);
  const covered = allPages.length - missing.length;

  return {
    totalPages: allPages.length,
    coveredPages: covered,
    missingPages: missing.length,
    coveragePercentage: ((covered / allPages.length) * 100).toFixed(1),
    missingPagesList: missing,
  };
}
