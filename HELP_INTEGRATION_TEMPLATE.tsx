/**
 * Help Section Integration Template
 * 
 * Copy this template and customize for your page.
 * Replace [PAGE_NAME] with your actual page name
 * Replace [TEMPLATE_TYPE] with the appropriate template type
 */

import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';

/**
 * Example: Leads Page Integration
 */
export default function [PAGE_NAME]() {
  // Step 1: Get the help template for this page
  // Available templates: 'leads', 'deals', 'loans', 'funds', 'investors', 
  // 'borrowers', 'brokers', 'compliance', 'analytics', 'admin', 'default'
  const helpTemplate = useHelpTemplate('[TEMPLATE_TYPE]');

  return (
    <div className="w-full space-y-6 p-6">
      {/* Step 2: Render the help section at the top of your page */}
      {helpTemplate && <HelpSection {...helpTemplate} />}

      {/* Your existing page content goes below */}
      <div>
        <h1 className="text-3xl font-bold">[Page Title]</h1>
        <p className="text-muted-foreground mt-1">
          [Page description]
        </p>
      </div>

      {/* Rest of your page content */}
    </div>
  );
}

/**
 * INTEGRATION CHECKLIST:
 * 
 * [ ] 1. Import the hook: import { useHelpTemplate } from '@/hooks/useHelpTemplate';
 * [ ] 2. Import the component: import { HelpSection } from '@/components/HelpSection';
 * [ ] 3. Call the hook inside your component: const helpTemplate = useHelpTemplate('[TEMPLATE_TYPE]');
 * [ ] 4. Add the component to your JSX: {helpTemplate && <HelpSection {...helpTemplate} />}
 * [ ] 5. Test the page in the browser
 * [ ] 6. Verify help section appears at the top
 * [ ] 7. Check that it's collapsible and displays correctly
 * [ ] 8. Test on mobile devices
 * [ ] 9. Verify theme colors are applied correctly
 * [ ] 10. Commit changes to git
 */

/**
 * TEMPLATE TYPE REFERENCE:
 * 
 * 'leads'       → Leads, LeadDetail, LeadIntake
 * 'deals'       → Deals, DealDetail, DealCreate
 * 'loans'       → Loans, LoanDetail, PayoffRequests, DelinquentLoans
 * 'funds'       → Funds, FundDetail
 * 'investors'   → Investors, InvestorPortal, InvestorPortalDashboard
 * 'borrowers'   → BorrowerPortal, BorrowerMessages
 * 'brokers'     → Brokers, BrokerDetail, CommissionLedger
 * 'compliance'  → ComplianceChatbot, DocumentAnalysis
 * 'analytics'   → Reports, Analytics, PerformanceAnalyticsDashboard
 * 'admin'       → Users, Roles, TenantConfig, AuditLog, LLMMonitoringDashboard
 * 'default'     → Any other page type
 */

/**
 * EXAMPLE IMPLEMENTATIONS:
 * 
 * For Leads page:
 * const helpTemplate = useHelpTemplate('leads');
 * 
 * For Deals page:
 * const helpTemplate = useHelpTemplate('deals');
 * 
 * For Loans page:
 * const helpTemplate = useHelpTemplate('loans');
 * 
 * For custom pages without a template:
 * const helpTemplate = useHelpTemplate('default');
 */

/**
 * CUSTOM TEMPLATE EXAMPLE:
 * 
 * If you need a custom template not in the predefined list:
 * 
 * const customHelpTemplate = {
 *   title: 'Custom Page Help',
 *   subtitle: 'Optional subtitle',
 *   description: 'Detailed explanation of this page and its features.',
 *   tips: [
 *     'Tip 1: First helpful tip',
 *     'Tip 2: Second helpful tip',
 *     'Tip 3: Third helpful tip',
 *   ],
 *   shortcuts: [
 *     'Ctrl+N: Create new',
 *     'Ctrl+S: Save',
 *   ],
 *   relatedPages: ['Related Page 1', 'Related Page 2'],
 * };
 * 
 * Then use it:
 * {customHelpTemplate && <HelpSection {...customHelpTemplate} />}
 */

/**
 * TROUBLESHOOTING:
 * 
 * Q: Help section not showing?
 * A: 1. Verify imports are correct
 *    2. Check template name is valid
 *    3. Ensure HelpSection is in your JSX
 *    4. Check browser console for errors
 * 
 * Q: Styling looks wrong?
 * A: 1. Verify theme CSS variables are defined
 *    2. Check Tailwind CSS is configured
 *    3. Ensure your page uses standard layout
 * 
 * Q: Template not found?
 * A: The system falls back to 'default' template
 *    Use the TEMPLATE_TYPE_REFERENCE above to find the right template
 */
