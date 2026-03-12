import { TourStep } from '@/components/GuidedTour';

export const dashboardTour: TourStep[] = [
  {
    id: 'dashboard-welcome',
    title: 'Welcome to Mortgage Automator',
    description: 'This is your dashboard - your command center for managing loans and deals. Let\'s take a quick tour to show you around.',
    position: 'bottom',
  },
  {
    id: 'dashboard-metrics',
    title: 'Key Metrics',
    description: 'These cards show your portfolio at a glance: Total AUM, Pipeline Deals, Delinquent Loans, and Fund Investors. Click "View details" to drill down.',
    target: '[data-tour="metrics"]',
    position: 'bottom',
  },
  {
    id: 'dashboard-pending',
    title: 'Pending Items',
    description: 'Track pending submissions, capital calls, and other action items here. These require your attention.',
    target: '[data-tour="pending"]',
    position: 'bottom',
  },
  {
    id: 'dashboard-quick-actions',
    title: 'Quick Actions',
    description: 'Create a new lead or deal with one click. These are your most common actions.',
    target: '[data-tour="quick-actions"]',
    position: 'top',
  },
  {
    id: 'dashboard-workload',
    title: 'Your Workload',
    description: 'See open deals and pipeline items assigned to you. Click to jump to a specific deal.',
    target: '[data-tour="workload"]',
    position: 'top',
  },
  {
    id: 'dashboard-sidebar',
    title: 'Main Navigation',
    description: 'Use the sidebar to navigate between modules: Leads, Deals, Servicing, and more. Your role determines which sections you see.',
    target: '[data-tour="sidebar"]',
    position: 'right',
  },
  {
    id: 'dashboard-help',
    title: 'Get Help Anytime',
    description: 'Click the "?" icon in the header to access help, guides, and video tutorials. You can also restart this tour anytime.',
    target: '[data-tour="help-button"]',
    position: 'bottom',
  },
];

export const leadManagementTour: TourStep[] = [
  {
    id: 'leads-intro',
    title: 'Lead Management',
    description: 'Manage your loan pipeline here. Create leads, track their progress, and convert qualified leads to deals.',
    position: 'bottom',
  },
  {
    id: 'leads-new-button',
    title: 'Create a New Lead',
    description: 'Click here to start the lead intake form. You\'ll enter borrower information and loan request details.',
    target: '[data-tour="new-lead-button"]',
    position: 'bottom',
  },
  {
    id: 'leads-kanban',
    title: 'Pipeline View',
    description: 'Drag leads between stages: New → Qualified → Approved → Funded. This is a visual way to manage your pipeline.',
    target: '[data-tour="kanban-view"]',
    position: 'bottom',
  },
  {
    id: 'leads-table',
    title: 'Table View',
    description: 'Switch to table view for detailed information. Sort by any column or filter by status, priority, or assigned officer.',
    target: '[data-tour="table-view"]',
    position: 'bottom',
  },
  {
    id: 'leads-search',
    title: 'Search Leads',
    description: 'Quickly find a lead by name, email, or loan number. Use filters to narrow down your search.',
    target: '[data-tour="search-leads"]',
    position: 'bottom',
  },
  {
    id: 'leads-convert',
    title: 'Convert to Deal',
    description: 'When a lead is qualified, click "Convert to Deal" to create a formal deal record with full workspace.',
    target: '[data-tour="convert-button"]',
    position: 'top',
  },
];

export const dealStructuringTour: TourStep[] = [
  {
    id: 'structuring-intro',
    title: 'Deal Structuring & Risk Analysis',
    description: 'Analyze your deal and explore alternative loan structures to optimize for approval odds, default risk, and LTV.',
    position: 'bottom',
  },
  {
    id: 'structuring-current',
    title: 'Current Structure',
    description: 'This shows your current deal structure with key metrics: Default Probability, Approval Odds, and LTV.',
    target: '[data-tour="current-structure"]',
    position: 'bottom',
  },
  {
    id: 'structuring-charts',
    title: 'Comparison Charts',
    description: 'These interactive charts show how alternative structures compare. Hover over data points for details.',
    target: '[data-tour="comparison-charts"]',
    position: 'top',
  },
  {
    id: 'structuring-default-chart',
    title: 'Default Probability',
    description: 'This chart shows current vs. optimized default probability for each structure. Lower is better.',
    target: '[data-tour="default-chart"]',
    position: 'top',
  },
  {
    id: 'structuring-approval-chart',
    title: 'Approval Odds vs. LTV',
    description: 'This dual-axis chart shows the trade-off between approval likelihood and loan-to-value ratio.',
    target: '[data-tour="approval-chart"]',
    position: 'top',
  },
  {
    id: 'structuring-radar',
    title: 'Multi-Metric Comparison',
    description: 'This radar chart compares all metrics across structures. Each colored polygon represents a different structure.',
    target: '[data-tour="radar-chart"]',
    position: 'top',
  },
  {
    id: 'structuring-insights',
    title: 'Key Insights',
    description: 'These insights highlight the best structure for each metric. Use them to guide your decision.',
    target: '[data-tour="key-insights"]',
    position: 'top',
  },
];

export const dealWorkspaceTour: TourStep[] = [
  {
    id: 'deal-intro',
    title: 'Deal Workspace',
    description: 'This is your central hub for managing a deal. Use the tabs to organize information and track progress.',
    position: 'bottom',
  },
  {
    id: 'deal-overview',
    title: 'Overview Tab',
    description: 'See all deal details at a glance. Edit loan terms, view assignments, and take quick actions.',
    target: '[data-tour="overview-tab"]',
    position: 'bottom',
  },
  {
    id: 'deal-conditions',
    title: 'Conditions Tab',
    description: 'Track loan conditions (PTD, PTC, PTP). Mark as satisfied, waived, or pending. Assign to team members.',
    target: '[data-tour="conditions-tab"]',
    position: 'bottom',
  },
  {
    id: 'deal-documents',
    title: 'Documents Tab',
    description: 'Upload required documents, track status, and request e-signatures. Organize all deal paperwork here.',
    target: '[data-tour="documents-tab"]',
    position: 'bottom',
  },
  {
    id: 'deal-notes',
    title: 'Notes Tab',
    description: 'Add internal notes for your team. Pin important notes to keep them visible. All notes are timestamped.',
    target: '[data-tour="notes-tab"]',
    position: 'bottom',
  },
  {
    id: 'deal-timeline',
    title: 'Timeline Tab',
    description: 'See the complete history of changes to this deal. Track who made changes and when.',
    target: '[data-tour="timeline-tab"]',
    position: 'bottom',
  },
  {
    id: 'deal-stage',
    title: 'Deal Stage',
    description: 'Move deals through stages: New → Qualified → Approved → Funded → Active. Click the stage dropdown to change.',
    target: '[data-tour="stage-selector"]',
    position: 'bottom',
  },
];

export const loanServicingTour: TourStep[] = [
  {
    id: 'servicing-intro',
    title: 'Loan Servicing',
    description: 'Manage active loans here. Post payments, view schedules, track balances, and generate statements.',
    position: 'bottom',
  },
  {
    id: 'servicing-list',
    title: 'Loans List',
    description: 'View all loans by status: Active, Matured, Paid Off, Defaulted. Click on a loan to open the servicing workspace.',
    target: '[data-tour="loans-list"]',
    position: 'bottom',
  },
  {
    id: 'servicing-overview',
    title: 'Loan Overview',
    description: 'See current balance, next payment date, and payment history. This is your loan snapshot.',
    target: '[data-tour="loan-overview"]',
    position: 'bottom',
  },
  {
    id: 'servicing-schedule',
    title: 'Payment Schedule',
    description: 'View the amortization schedule. See due dates, principal/interest breakdown, and payment status.',
    target: '[data-tour="schedule-tab"]',
    position: 'bottom',
  },
  {
    id: 'servicing-post-payment',
    title: 'Post Payment',
    description: 'Click here to record a payment. Enter amount, method, date, and reference. Payments are automatically allocated.',
    target: '[data-tour="post-payment-button"]',
    position: 'bottom',
  },
  {
    id: 'servicing-ledger',
    title: 'Payment Ledger',
    description: 'View the double-entry ledger showing all transactions and running balance. This is your audit trail.',
    target: '[data-tour="ledger-tab"]',
    position: 'bottom',
  },
  {
    id: 'servicing-payoff',
    title: 'Payoff Quote',
    description: 'Generate a payoff quote for any date. Includes remaining principal, accrued interest, and fees.',
    target: '[data-tour="payoff-button"]',
    position: 'bottom',
  },
];

export const documentManagementTour: TourStep[] = [
  {
    id: 'docs-intro',
    title: 'Document Management',
    description: 'Upload, track, and manage all deal documents. Request e-signatures and track approval status.',
    position: 'bottom',
  },
  {
    id: 'docs-upload',
    title: 'Upload Documents',
    description: 'Click "Upload Document" to add files. Select document type, upload file, and add notes.',
    target: '[data-tour="upload-button"]',
    position: 'bottom',
  },
  {
    id: 'docs-status',
    title: 'Document Status',
    description: 'Track document status: Pending, Received, Reviewed, Approved, Rejected, or Waived. Update status as needed.',
    target: '[data-tour="status-column"]',
    position: 'bottom',
  },
  {
    id: 'docs-esign',
    title: 'Request E-Signature',
    description: 'Click "Request Signature" to send documents for e-signature. Track signature status automatically.',
    target: '[data-tour="esign-button"]',
    position: 'bottom',
  },
  {
    id: 'docs-notes',
    title: 'Add Notes',
    description: 'Add notes to documents for internal communication. Include review comments or approval notes.',
    target: '[data-tour="notes-button"]',
    position: 'bottom',
  },
];

export const onboardingSteps = [
  {
    id: 'dashboard',
    title: 'Dashboard Overview',
    description: 'Learn how to navigate the dashboard and understand key metrics.',
    icon: '📊',
    action: 'tour' as const,
    tourSteps: dashboardTour,
  },
  {
    id: 'leads',
    title: 'Lead Management',
    description: 'Create and manage leads through your pipeline.',
    icon: '👥',
    action: 'tour' as const,
    tourSteps: leadManagementTour,
  },
  {
    id: 'structuring',
    title: 'Deal Structuring',
    description: 'Analyze deals and explore alternative structures.',
    icon: '📈',
    action: 'tour' as const,
    tourSteps: dealStructuringTour,
  },
  {
    id: 'deals',
    title: 'Deal Workspace',
    description: 'Manage deals through conditions, documents, and notes.',
    icon: '📋',
    action: 'tour' as const,
    tourSteps: dealWorkspaceTour,
  },
  {
    id: 'servicing',
    title: 'Loan Servicing',
    description: 'Post payments, track schedules, and manage active loans.',
    icon: '💰',
    action: 'tour' as const,
    tourSteps: loanServicingTour,
  },
  {
    id: 'documents',
    title: 'Document Management',
    description: 'Upload documents and request e-signatures.',
    icon: '📄',
    action: 'tour' as const,
    tourSteps: documentManagementTour,
  },
];
