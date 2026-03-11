# Help Section Integration Guide

This guide explains how to add contextual help sections to any page in the Mortgage Automator application using the pre-built `HelpSection` component and template system.

## Overview

The help section system provides contextual guidance to users on every page. It includes:

- **HelpSection Component** (`client/src/components/HelpSection.tsx`) - Reusable UI component
- **useHelpTemplate Hook** (`client/src/hooks/useHelpTemplate.ts`) - Template retrieval and management
- **30+ Pre-built Templates** - Ready-to-use help content for all page types
- **Template Mapping** - Automatic template selection based on page type

## Quick Start (3 Steps)

### Step 1: Import the Hook

Add this import at the top of your page component:

```tsx
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
```

### Step 2: Get the Template

Inside your component function, call the hook with the page type:

```tsx
export default function Leads() {
  const helpTemplate = useHelpTemplate('leads');
  
  // ... rest of component
}
```

### Step 3: Render the Component

Add the HelpSection component at the top of your JSX return statement:

```tsx
return (
  <div className="w-full space-y-6">
    {helpTemplate && <HelpSection {...helpTemplate} />}
    
    {/* Rest of your page content */}
  </div>
);
```

## Available Templates

The system includes pre-built templates for all major page types:

| Template | Pages | Description |
|----------|-------|-------------|
| `leads` | Leads, LeadDetail, LeadIntake | Lead management and intake guidance |
| `deals` | Deals, DealDetail, DealCreate | Deal origination and workspace |
| `loans` | Loans, LoanDetail, PayoffRequests, DelinquentLoans | Loan servicing and payments |
| `funds` | Funds, FundDetail | Fund management and investor relations |
| `investors` | Investors, InvestorPortal, InvestorPortalDashboard | Investor portal and dashboards |
| `borrowers` | BorrowerPortal, BorrowerMessages | Borrower portal and messaging |
| `brokers` | Brokers, BrokerDetail, CommissionLedger | Broker management and commissions |
| `compliance` | ComplianceChatbot, DocumentAnalysis | AI compliance tools |
| `analytics` | Reports, Analytics, PerformanceAnalyticsDashboard | Reporting and analytics |
| `admin` | Users, Roles, TenantConfig, AuditLog | Admin and configuration |
| `default` | All other pages | General guidance for unmapped pages |

## Template Structure

Each template includes:

```tsx
{
  title: string;           // Main heading
  subtitle?: string;       // Optional subheading
  description: string;     // Main help text
  tips?: string[];         // Quick tips (3-5 items)
  shortcuts?: string[];    // Keyboard shortcuts
  relatedPages?: string[]; // Links to related pages
  videoUrl?: string;       // Optional video tutorial
}
```

## Full Integration Example

Here's a complete example for integrating help into the Leads page:

```tsx
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';
import { Card } from '@/components/ui/card';

export default function Leads() {
  const helpTemplate = useHelpTemplate('leads');
  
  return (
    <div className="w-full space-y-6 p-6">
      {/* Help Section - Always at the top */}
      {helpTemplate && <HelpSection {...helpTemplate} />}
      
      {/* Page Title */}
      <div>
        <h1 className="text-3xl font-bold">Leads</h1>
        <p className="text-muted-foreground mt-1">
          Manage and track mortgage leads through your pipeline
        </p>
      </div>
      
      {/* Rest of page content */}
      <Card>
        {/* Your page content here */}
      </Card>
    </div>
  );
}
```

## Custom Templates

To create a custom template for a page not in the predefined list:

```tsx
const customTemplate = {
  title: 'Custom Page Title',
  subtitle: 'Optional subtitle',
  description: 'Detailed help text explaining the page purpose and main features.',
  tips: [
    'Tip 1: First helpful tip',
    'Tip 2: Second helpful tip',
    'Tip 3: Third helpful tip',
  ],
  shortcuts: [
    'Ctrl+N: Create new item',
    'Ctrl+S: Save changes',
  ],
  relatedPages: ['Related Page 1', 'Related Page 2'],
};

// Then use it:
{customTemplate && <HelpSection {...customTemplate} />}
```

## HelpSection Component Props

The `HelpSection` component accepts the following props:

```tsx
interface HelpSectionProps {
  title: string;
  subtitle?: string;
  description: string;
  tips?: string[];
  shortcuts?: string[];
  relatedPages?: string[];
  videoUrl?: string;
  collapsible?: boolean;  // Default: true
  defaultOpen?: boolean;  // Default: false
}
```

## Styling

The HelpSection component automatically uses your theme colors and spacing. It includes:

- **Responsive Design** - Works on mobile, tablet, and desktop
- **Dark/Light Mode Support** - Automatically adapts to theme
- **Accessible** - WCAG 2.1 AA compliant
- **Collapsible** - Users can minimize help sections to save space

## Best Practices

1. **Always place at the top** - Help sections should appear before main content
2. **Keep descriptions concise** - Use 1-2 sentences for the main description
3. **Use bullet points for tips** - Keep tips short (under 100 characters each)
4. **Link related pages** - Help users navigate to related functionality
5. **Update templates** - Keep help content current as features evolve
6. **Test on mobile** - Ensure help sections display properly on all devices

## Pages Ready for Integration (20 Priority Pages)

These pages should be prioritized for help section integration:

1. **Leads.tsx** - Template: `leads`
2. **LeadDetail.tsx** - Template: `leads`
3. **Deals.tsx** - Template: `deals`
4. **DealDetail.tsx** - Template: `deals`
5. **DealCreate.tsx** - Template: `deals`
6. **Funds.tsx** - Template: `funds`
7. **FundDetail.tsx** - Template: `funds`
8. **Loans.tsx** - Template: `loans`
9. **LoanDetail.tsx** - Template: `loans`
10. **Investors.tsx** - Template: `investors`
11. **InvestorPortal.tsx** - Template: `investors`
12. **BorrowerPortal.tsx** - Template: `borrowers`
13. **Brokers.tsx** - Template: `brokers`
14. **Reports.tsx** - Template: `analytics`
15. **Users.tsx** - Template: `admin`
16. **Roles.tsx** - Template: `admin`
17. **TenantConfig.tsx** - Template: `admin`
18. **ComplianceChatbot.tsx** - Template: `compliance`
19. **DocumentAnalysis.tsx** - Template: `compliance`
20. **LLMMonitoringDashboard.tsx** - Template: `admin`

## Troubleshooting

### Help section not showing?

1. Verify the hook import is correct
2. Check that the template name matches the available templates
3. Ensure HelpSection component is imported
4. Check browser console for errors

### Template not found?

The system falls back to the `default` template. To use a specific template, verify the template name in the `useHelpTemplate` hook.

### Styling issues?

- Ensure your page uses the standard layout structure
- Check that theme CSS variables are defined in `client/src/index.css`
- Verify Tailwind CSS is properly configured

## File Locations

- **Component**: `client/src/components/HelpSection.tsx`
- **Hook**: `client/src/hooks/useHelpTemplate.ts`
- **Templates**: Defined in `useHelpTemplate.ts` (HELP_TEMPLATES constant)
- **Guide**: This file (`HELP_INTEGRATION_GUIDE.md`)

## Support

For questions or issues with help section integration:

1. Check this guide for common scenarios
2. Review the HelpSection component code for available props
3. Examine existing integrated pages for examples
4. Refer to the template definitions in `useHelpTemplate.ts`

## Next Steps

1. **Integrate on priority pages** - Use the 20-page list above as a starting point
2. **Gather user feedback** - Ask users if help content is helpful
3. **Iterate templates** - Update help content based on user feedback
4. **Add video tutorials** - Link to video tutorials in help sections
5. **Expand to all pages** - Gradually add help sections to remaining pages

---

**Last Updated**: March 2026  
**Version**: 1.0  
**Maintained By**: Development Team
