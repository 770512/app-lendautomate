import { useState } from "react";
import { useLocation } from "wouter";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { HelpCircle, Search, BookOpen, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";

// ─── Help Content Database ────────────────────────────────────────────────────

type HelpSection = {
  title: string;
  content: string;
};

type PageHelp = {
  pageTitle: string;
  summary: string;
  sections: HelpSection[];
  tips?: string[];
};

const HELP_CONTENT: Record<string, PageHelp> = {
  "/dashboard": {
    pageTitle: "Dashboard",
    summary: "Your central command center — see the health of your entire lending portfolio at a glance.",
    sections: [
      {
        title: "KPI Cards",
        content:
          "The four cards at the top show Total AUM (assets under management across all active loans and funds), Pipeline Deals (deals currently in origination stages), Delinquent Loans (loans past due), and Fund Investors (total investors across all funds). Click any card to navigate directly to the relevant list.",
      },
      {
        title: "Quick Actions",
        content:
          "Use the Quick Actions grid to jump to the most common tasks: New Lead, New Deal, Loans, Funds, Investors, and Audit Log. These shortcuts are always visible so you can start any workflow without navigating the sidebar.",
      },
      {
        title: "Portfolio Breakdown",
        content:
          "The donut chart on the right shows your loan portfolio split by status (active, paid off, defaulted, etc.). Hover over a segment to see the exact count and dollar amount. This updates in real time as loans change status.",
      },
      {
        title: "Portfolio Summary",
        content:
          "Below the chart you will find aggregate totals: Loan Portfolio (total outstanding principal), Fund AUM (capital deployed through funds), and Committed Capital (investor commitments not yet drawn). These figures are calculated from live data.",
      },
      {
        title: "Recent Activity",
        content:
          "The activity feed at the bottom shows the latest events across the platform — new deals created, stage changes, loan payments received, and investor subscriptions. Each entry links to the relevant record.",
      },
    ],
    tips: [
      "Bookmark /dashboard as your home page for the fastest daily overview.",
      "The Delinquent Loans KPI turns red when any loan is past due — click it immediately to review.",
      "AUM is calculated from funded loans only; pipeline deals are not included.",
    ],
  },

  "/leads": {
    pageTitle: "Leads",
    summary: "Manage your inbound borrower inquiries before they become formal deals.",
    sections: [
      {
        title: "Lead List",
        content:
          "The table shows all leads assigned to your tenant. Each row displays the borrower name, loan amount requested, product type, status, source, and the date the lead was created. Click any row to open the full lead detail.",
      },
      {
        title: "Creating a New Lead",
        content:
          "Click 'New Lead' in the top-right corner. Fill in the borrower's contact information, the requested loan amount, product type, and source (referral, website, broker, etc.). You can also add internal notes. Leads do not require a property address — that is collected when the lead is converted to a deal.",
      },
      {
        title: "Lead Statuses",
        content:
          "Leads move through: New → Contacted → Qualified → Converted (to a deal) or Disqualified. Update the status from the lead detail page. Only Qualified leads can be converted to deals.",
      },
      {
        title: "Filtering and Search",
        content:
          "Use the search bar to find leads by borrower name or email. Use the Status and Source dropdowns to narrow the list. The table is sorted by creation date (newest first) by default.",
      },
      {
        title: "Converting a Lead to a Deal",
        content:
          "Open the lead detail page and click 'Convert to Deal'. The borrower information is pre-filled in the deal creation form. Review and complete the property and loan details, then submit.",
      },
    ],
    tips: [
      "Set a follow-up reminder by adding a note with a date — the team will see it in the lead detail.",
      "Disqualified leads are kept for reporting; they do not count against your pipeline.",
      "Use the Source filter to measure which channels produce the most qualified leads.",
    ],
  },

  "/leads/new": {
    pageTitle: "New Lead",
    summary: "Capture a new borrower inquiry quickly with just the essential contact and loan details.",
    sections: [
      {
        title: "Required Fields",
        content:
          "First Name, Last Name, and Loan Amount are the only required fields. Everything else — email, phone, product type, source, and notes — is optional but strongly recommended for follow-up.",
      },
      {
        title: "Product Type",
        content:
          "Select the loan product the borrower is inquiring about: Bridge, Construction, Rehab, or Commercial. If you have defined custom products in Tenant Configuration, they will also appear here.",
      },
      {
        title: "Source",
        content:
          "Record where this lead came from: Direct, Referral, Broker, Website, or Other. This data feeds the Lead Source report so you can measure channel performance.",
      },
      {
        title: "Notes",
        content:
          "Use the Notes field to capture anything the borrower mentioned during the initial call — urgency, specific property details, credit concerns, etc. These notes are visible on the lead detail page.",
      },
    ],
    tips: [
      "Even a minimal lead (name + amount) is better than no record — you can fill in details later.",
      "If the borrower already has a property in mind, add the address in the notes for faster deal creation later.",
    ],
  },

  "/deals": {
    pageTitle: "Deals",
    summary: "Track every loan origination from application through to funding.",
    sections: [
      {
        title: "Deal Pipeline",
        content:
          "The pipeline bar at the top shows how many deals are in each stage: Application, Processing, Underwriting, Approved, Closing, Funded, Withdrawn, and Declined. Click a stage badge to filter the table to that stage.",
      },
      {
        title: "Deal Table",
        content:
          "Each row shows the loan number, borrower name, property address, product type, loan amount, LTV, stage, assigned loan officer, and creation date. Click a row to open the full deal detail.",
      },
      {
        title: "Filtering",
        content:
          "Filter deals by Stage, Product Type, and Assigned LO using the dropdowns above the table. Use the search bar to find deals by loan number, borrower name, or property address.",
      },
      {
        title: "Stage Badges",
        content:
          "Each stage has a colour-coded badge: blue for Application/Processing, amber for Underwriting, green for Approved/Closing/Funded, red for Withdrawn/Declined. This gives you an instant visual read of pipeline health.",
      },
    ],
    tips: [
      "Use the 'Underwriting' filter to see all deals waiting for credit review.",
      "Loan numbers are auto-generated in the format LN-YYYY-TenantID-XXXXXX.",
      "Funded deals are automatically converted to active loans — no manual step required.",
    ],
  },

  "/deals/new": {
    pageTitle: "New Deal",
    summary: "Create a formal loan origination record with full borrower, property, and loan details.",
    sections: [
      {
        title: "Borrower Information",
        content:
          "Enter the primary borrower's first name, last name, email, phone, and company (if applicable). For co-borrowers, use the Co-Borrower Name field. All contact fields are used for automated notifications.",
      },
      {
        title: "Property Details",
        content:
          "Enter the full property address (street, city, state, zip), property type (SFR, Multi-Family, Commercial, Land, etc.), and the as-is property value. The LTV is calculated automatically from the loan amount and property value.",
      },
      {
        title: "Loan Parameters",
        content:
          "Select the product type, enter the loan amount, interest rate, term (months), and payment type (Interest Only or Amortizing). For construction and rehab loans, also enter the construction/rehab budget and number of draws.",
      },
      {
        title: "Fees",
        content:
          "Enter the origination fee as a percentage (e.g. 2 for 2%). The dollar amount is calculated automatically. If you have defined fee defaults for the selected product in Tenant Configuration, they will be pre-populated.",
      },
      {
        title: "Seed Defaults",
        content:
          "The 'Seed default documents and conditions' checkbox (checked by default) automatically creates the standard document checklist and PTD/PTC conditions for the selected product when the deal is saved. Uncheck this only if you are creating a deal that does not need the standard checklist.",
      },
      {
        title: "Assigned Loan Officer",
        content:
          "Select the loan officer responsible for this deal. The LO receives notifications for stage changes and condition updates. You can reassign at any time from the deal detail page.",
      },
    ],
    tips: [
      "LTV is shown in real time as you type the loan amount and property value.",
      "For bridge loans, the ARV (After Repair Value) and ARV LTV fields become available — fill these in for accurate underwriting.",
      "You can always edit any field after the deal is created from the deal detail Overview tab.",
    ],
  },

  "/loans": {
    pageTitle: "Loans",
    summary: "Manage all active and historical loans in your servicing portfolio.",
    sections: [
      {
        title: "Loan List",
        content:
          "The table shows all loans with their loan number, borrower, property, product, outstanding balance, interest rate, maturity date, payment type, and status. Click any row to open the full loan detail.",
      },
      {
        title: "Loan Statuses",
        content:
          "Active: loan is current and performing. Delinquent: one or more payments are past due. Matured: the loan has reached its maturity date. Paid Off: the loan has been fully repaid. Defaulted: the loan is in default.",
      },
      {
        title: "Filtering",
        content:
          "Filter by Status, Product Type, and Assigned LO. Use the search bar to find loans by loan number, borrower name, or property address.",
      },
      {
        title: "Payment Tracking",
        content:
          "Each loan tracks the next payment due date and amount. Loans with missed payments automatically move to Delinquent status. Use the Loan Detail page to record payments and view the full payment history.",
      },
    ],
    tips: [
      "The Delinquent Loans page in the sidebar is a pre-filtered view of this list — use it for daily delinquency review.",
      "Maturing Soon shows loans within 90 days of maturity — proactively reach out to borrowers for extension or payoff.",
    ],
  },

  "/loans/delinquent": {
    pageTitle: "Delinquent Loans",
    summary: "A focused view of all loans with missed or overdue payments requiring immediate attention.",
    sections: [
      {
        title: "What Appears Here",
        content:
          "Any loan where the next payment due date has passed and no payment has been recorded appears in this list. The Days Past Due column shows how long the loan has been delinquent.",
      },
      {
        title: "Taking Action",
        content:
          "Click a loan to open its detail page. From there you can record a payment, add a note about borrower contact, or update the loan status. You can also initiate a payoff request from the loan detail.",
      },
      {
        title: "Delinquency Buckets",
        content:
          "Loans are colour-coded by severity: 1–30 days (amber), 31–60 days (orange), 60+ days (red). This helps you prioritise outreach.",
      },
    ],
    tips: [
      "Add a note every time you contact a delinquent borrower — this creates an audit trail.",
      "If a borrower has made a payment that has not been recorded, record it immediately to remove the loan from this list.",
    ],
  },

  "/loans/maturing": {
    pageTitle: "Maturing Soon",
    summary: "Loans approaching their maturity date within the next 90 days.",
    sections: [
      {
        title: "Why This Matters",
        content:
          "Private lending loans typically have short terms (6–24 months). A loan that matures without a payoff or extension becomes a matured/defaulted loan. This page gives you advance warning to act.",
      },
      {
        title: "Actions to Take",
        content:
          "For each maturing loan: contact the borrower to confirm payoff or extension intent, create a Payoff Request if they are paying off, or initiate a loan modification/extension from the Loan Detail page.",
      },
      {
        title: "Days to Maturity",
        content:
          "The Days to Maturity column is colour-coded: green (60–90 days), amber (30–60 days), red (under 30 days). Sort by this column to work the most urgent loans first.",
      },
    ],
    tips: [
      "Set a calendar reminder 90 days before maturity for each new loan you fund.",
      "Extensions require a new term agreement — update the maturity date in the Loan Detail after the extension is signed.",
    ],
  },

  "/loans/payoff-requests": {
    pageTitle: "Payoff Requests",
    summary: "Track and process borrower requests for loan payoff statements and final payoffs.",
    sections: [
      {
        title: "Creating a Payoff Request",
        content:
          "From a Loan Detail page, click 'Request Payoff'. Enter the requested payoff date and any per diem interest rate adjustments. The system calculates the payoff amount including outstanding principal, accrued interest, and any prepayment penalties.",
      },
      {
        title: "Payoff Statement",
        content:
          "Once created, the payoff statement shows the total amount due as of the requested date, broken down by principal, interest, fees, and penalties. This can be shared with the borrower or their title company.",
      },
      {
        title: "Processing the Payoff",
        content:
          "When funds are received, mark the payoff request as 'Completed'. This automatically updates the loan status to 'Paid Off' and removes it from the active portfolio.",
      },
    ],
    tips: [
      "Always confirm the payoff date with the borrower's title company — per diem interest changes daily.",
      "Completed payoffs are archived and remain searchable for audit purposes.",
    ],
  },

  "/funds": {
    pageTitle: "Funds",
    summary: "Manage your private lending funds — pools of investor capital deployed into loans.",
    sections: [
      {
        title: "Fund List",
        content:
          "Each fund card shows the fund name, type (mortgage fund, bridge fund, etc.), total committed capital, deployed capital, available capital, number of investors, and target return. Click a fund to open its detail.",
      },
      {
        title: "Creating a Fund",
        content:
          "Click 'New Fund'. Enter the fund name, type, target size, minimum investment, management fee, and target return. You can also set the fund's open/close dates and a description for investor-facing materials.",
      },
      {
        title: "Fund Detail",
        content:
          "The fund detail page shows the full investor roster with their subscription amounts, the loans funded from this pool, and the fund's financial summary (committed vs deployed vs available capital).",
      },
      {
        title: "Deploying Capital",
        content:
          "Capital is deployed when a loan is linked to a fund. From the Loan Detail page, you can associate a loan with one or more funds. The fund's deployed capital updates automatically.",
      },
    ],
    tips: [
      "Keep fund descriptions up to date — they are visible to investors in the Investor Portal.",
      "Monitor the Available Capital column to know when a fund needs additional investor subscriptions.",
    ],
  },

  "/investors": {
    pageTitle: "Investors",
    summary: "Manage your investor relationships, KYC records, and fund subscriptions.",
    sections: [
      {
        title: "Investor List",
        content:
          "The table shows all investors with their name, type (individual, entity, IRA, etc.), total committed capital across all funds, KYC status, and accreditation status. Click a row to open the investor detail.",
      },
      {
        title: "Adding an Investor",
        content:
          "Click 'New Investor'. Enter the investor's name, type, contact information, and tax ID. You can also upload KYC documents (ID, accreditation letter, subscription agreement) from the investor detail page.",
      },
      {
        title: "KYC Status",
        content:
          "Investors must be KYC-verified before they can subscribe to a fund. KYC statuses are: Pending, Under Review, Approved, and Rejected. Update the status from the investor detail page after reviewing documents.",
      },
      {
        title: "Fund Subscriptions",
        content:
          "From the investor detail page, you can add a fund subscription — select the fund, enter the commitment amount, and set the subscription date. The fund's committed capital updates automatically.",
      },
    ],
    tips: [
      "Keep accreditation expiry dates tracked — accreditation letters typically expire annually.",
      "Use the KYC Status filter to find investors pending review before they can subscribe.",
    ],
  },

  "/investor-portal": {
    pageTitle: "Investor Portal",
    summary: "A self-service view for investors to see their fund positions and returns.",
    sections: [
      {
        title: "What Investors See",
        content:
          "The Investor Portal shows each investor their total committed capital, current portfolio value, distributions received, and a breakdown by fund. It is designed to be shared with investors as a read-only dashboard.",
      },
      {
        title: "Access Control",
        content:
          "Investors access the portal via a separate login at /borrower/login (or a dedicated investor login URL). Their view is scoped to their own subscriptions only — they cannot see other investors' data.",
      },
    ],
    tips: [
      "Share the investor portal URL with investors after their KYC is approved.",
      "Distributions and returns shown here are based on the data you enter in the Fund Detail page.",
    ],
  },

  "/reports": {
    pageTitle: "Reports",
    summary: "Analytics and reporting across origination, servicing, and fund performance.",
    sections: [
      {
        title: "Origination Reports",
        content:
          "Track deal volume by stage, product type, loan officer, and time period. The Pipeline Velocity report shows average days spent in each stage — useful for identifying bottlenecks.",
      },
      {
        title: "Servicing Reports",
        content:
          "Monitor portfolio performance: delinquency rates, average LTV, weighted average interest rate, and loan maturity schedule. Export to CSV for external analysis.",
      },
      {
        title: "Fund Reports",
        content:
          "Review fund performance: committed vs deployed capital, investor count, average subscription size, and target vs actual returns.",
      },
      {
        title: "Lead Source Report",
        content:
          "See which lead sources (referral, broker, website, etc.) produce the most qualified leads and funded deals. Use this to allocate your marketing budget.",
      },
    ],
    tips: [
      "Use the date range picker to compare performance across quarters.",
      "Export any report to CSV for use in Excel or your accounting system.",
    ],
  },

  "/automation": {
    pageTitle: "Automation",
    summary: "Configure automated workflows and notifications for your lending operations.",
    sections: [
      {
        title: "Workflow Triggers",
        content:
          "Automations are triggered by events: deal stage changes, condition status updates, payment due dates, loan maturity dates, and new lead creation. Each trigger can fire one or more actions.",
      },
      {
        title: "Actions",
        content:
          "Available actions include: send email notification, create a task, update a field, add a timeline entry, and send an internal alert. Actions can be targeted at the assigned LO, the borrower, or a specific team member.",
      },
      {
        title: "Creating an Automation",
        content:
          "Click 'New Automation'. Select the trigger event, set any conditions (e.g. only fire when stage = Underwriting), then add one or more actions. Give the automation a descriptive name and enable it.",
      },
      {
        title: "Testing",
        content:
          "Use the 'Test' button to simulate the trigger and verify the actions fire correctly before enabling the automation in production.",
      },
    ],
    tips: [
      "Start with a simple automation: send an email to the LO when a deal enters Underwriting.",
      "Disable automations before making bulk data changes to avoid flooding inboxes.",
    ],
  },

  "/audit": {
    pageTitle: "Audit Log",
    summary: "A complete, tamper-proof record of every action taken in the platform.",
    sections: [
      {
        title: "What Is Logged",
        content:
          "Every create, update, and delete action is logged with the user who performed it, the timestamp, the affected record, and the before/after values. This includes deal stage changes, condition updates, loan payments, user management, and configuration changes.",
      },
      {
        title: "Filtering",
        content:
          "Filter by user, action type (create/update/delete), entity type (deal, loan, user, etc.), and date range. Use the search bar to find logs related to a specific record ID or user name.",
      },
      {
        title: "Compliance Use",
        content:
          "The audit log is designed to satisfy regulatory and investor due diligence requirements. It cannot be edited or deleted by any user, including administrators.",
      },
    ],
    tips: [
      "If something looks wrong in a deal or loan, check the audit log first — it will show exactly who changed what and when.",
      "Export the audit log to CSV for external compliance reporting.",
    ],
  },

  "/users": {
    pageTitle: "Users",
    summary: "Manage staff accounts, roles, and access levels for your lending team.",
    sections: [
      {
        title: "User List",
        content:
          "The table shows all users in your tenant with their name, email, role, tenant assignment, and last sign-in date. Click a row to edit the user's details.",
      },
      {
        title: "Roles",
        content:
          "Users have one of two system roles: Admin (full access to all features including configuration and user management) or User (access to origination and servicing features, no configuration access). Custom roles can be defined in the Roles page.",
      },
      {
        title: "Inviting a New User",
        content:
          "Click 'New User'. Enter the user's name, email, and assign a role. The user will receive an invitation email with a link to set their password and complete registration.",
      },
      {
        title: "Deactivating a User",
        content:
          "To remove a user's access, change their role to 'Inactive' or delete their account. Deleted users are retained in the audit log for compliance purposes.",
      },
    ],
    tips: [
      "Assign the Admin role only to users who need to manage configuration and other users.",
      "Loan Officers should have the User role — they can manage deals and loans but cannot change platform settings.",
    ],
  },

  "/roles": {
    pageTitle: "Roles",
    summary: "Define custom permission sets that can be assigned to users.",
    sections: [
      {
        title: "System Roles vs Custom Roles",
        content:
          "The Admin and User roles are built-in and cannot be deleted. You can create custom roles with specific permission combinations for specialised team members (e.g. a Read-Only Auditor role).",
      },
      {
        title: "Permissions",
        content:
          "Permissions are grouped by module: Leads, Deals, Loans, Funds, Investors, Reports, Users, and Configuration. Each module has Read, Write, and Delete permissions that can be toggled independently.",
      },
      {
        title: "Assigning Roles",
        content:
          "Assign a custom role to a user from the Users page. A user can have one system role and one custom role simultaneously.",
      },
    ],
    tips: [
      "Create a 'Loan Officer' custom role with full Leads/Deals/Loans access but no Users or Configuration access.",
      "Create a 'Read-Only' role for investors or auditors who need to view data without making changes.",
    ],
  },

  "/tenants": {
    pageTitle: "Tenant Configuration",
    summary: "Configure your lending platform — products, fees, eligibility rules, notifications, and branding.",
    sections: [
      {
        title: "General Settings",
        content:
          "Set your company name, primary contact email, timezone, and currency. These settings affect how data is displayed across the platform and what appears on borrower-facing documents.",
      },
      {
        title: "Products Tab",
        content:
          "Configure the built-in loan products (Bridge, Construction, Rehab, Commercial) with their default rates, terms, and LTV limits. Use the Custom Loan Products section to define additional product types specific to your business. Each custom product can have its own document templates, condition templates, eligibility rules, and fee defaults.",
      },
      {
        title: "Custom Products",
        content:
          "Click 'New Product' to define a custom loan product. Set the name, code, category, rate range, term range, LTV limit, and fee defaults. Use the Templates button to define the document checklist and conditions that are automatically created when a deal uses this product. Use the Eligibility button to set product-specific underwriting criteria.",
      },
      {
        title: "Document Templates",
        content:
          "In the Templates dialog, add documents to the checklist (e.g. Appraisal Report, Title Commitment, Insurance Binder). Set each document as Required or Optional and assign a type. Drag the grip handle to reorder. Use 'Import CSV' to bulk-import from a spreadsheet with columns: Name, Type, Required (true/false), Sort Order (optional).",
      },
      {
        title: "Condition Templates",
        content:
          "In the Templates dialog, add PTD (Prior to Draw), PTC (Prior to Closing), or PTP (Prior to Funding) conditions. Set priority (High/Medium/Low). Drag to reorder. Import from CSV with columns: Title, Type, Priority, Sort Order (optional).",
      },
      {
        title: "Copy Templates",
        content:
          "Use the 'Copy templates from…' panel at the top of the Templates dialog to clone the entire document and condition list from another custom product as a starting point.",
      },
      {
        title: "Fee Defaults",
        content:
          "Click the Fee Defaults button on a product card to define default fees (origination, processing, doc prep, etc.) that are automatically seeded into the Fees section when a deal is created with this product.",
      },
      {
        title: "Eligibility Rules",
        content:
          "Click the Eligibility button on a product card to set per-product underwriting limits: maximum LTV, minimum credit score, loan amount range, minimum DSCR, maximum term, and insurance requirements. These are checked when a deal transitions to Underwriting.",
      },
      {
        title: "Fees Tab",
        content:
          "Configure the default fee schedule for your tenant: origination fee percentage, processing fee, doc prep fee, and any other recurring fees. These are used as fallback defaults when a product does not have its own fee defaults.",
      },
      {
        title: "Settings Tab",
        content:
          "Configure tenant-wide eligibility rules (max LTV, min credit score, etc.) that apply to all products unless overridden by a product-specific rule. Also configure email notification preferences for deal events.",
      },
    ],
    tips: [
      "Set up your custom products before creating any deals — this ensures the right templates and fees are seeded automatically.",
      "The per-product eligibility rules override the tenant-wide rules for deals using that product.",
      "Use the usage stat on each product card to see how many active deals are using it before disabling a product.",
    ],
  },

  "/borrower/portal": {
    pageTitle: "Borrower Portal",
    summary: "A self-service portal where borrowers can check their loan status and upload documents.",
    sections: [
      {
        title: "Borrower Access",
        content:
          "Borrowers access the portal at /borrower/login using their email address. They can view their active loans, see outstanding conditions and required documents, and upload files directly.",
      },
      {
        title: "Document Upload",
        content:
          "Borrowers can upload documents against specific document requests on their loan. Uploaded files are immediately visible to the loan officer in the Deal Detail or Loan Detail page.",
      },
      {
        title: "Loan Status",
        content:
          "Borrowers can see their loan's current stage, outstanding conditions, and next steps. They cannot see internal notes or audit logs.",
      },
    ],
    tips: [
      "Share the borrower portal URL with borrowers after the deal is created to reduce inbound document requests.",
      "Borrowers only see their own loans — there is no cross-borrower data exposure.",
    ],
  },
};

// Fallback for pages not explicitly listed
const DEFAULT_HELP: PageHelp = {
  pageTitle: "Help",
  summary: "Welcome to Lend Automate — a comprehensive private lending platform.",
  sections: [
    {
      title: "Getting Started",
      content:
        "Use the sidebar to navigate between modules. Start with Leads to capture borrower inquiries, then convert them to Deals for formal origination. Funded deals automatically become Loans in the servicing module.",
    },
    {
      title: "Key Workflow",
      content:
        "Lead → Deal (Application → Processing → Underwriting → Approved → Closing → Funded) → Loan (Active → Paid Off). Each stage has its own document and condition checklist.",
    },
    {
      title: "Getting Help",
      content:
        "Click the ? button in the sidebar footer on any page to open context-sensitive help for that page. The help panel shows a summary, detailed section explanations, and pro tips.",
    },
  ],
};

// ─── Route Matching ───────────────────────────────────────────────────────────

function getHelpForPath(path: string): PageHelp {
  // Exact match first
  if (HELP_CONTENT[path]) return HELP_CONTENT[path];
  // Pattern matches
  if (path.startsWith("/leads/") && path !== "/leads/new") return {
    ...HELP_CONTENT["/leads"],
    pageTitle: "Lead Detail",
    summary: "Review and manage a single borrower lead — update status, add notes, and convert to a deal.",
    sections: [
      {
        title: "Lead Information",
        content: "The top section shows all borrower contact details and loan request information. Click the Edit button to update any field.",
      },
      {
        title: "Status Updates",
        content: "Change the lead status using the Status dropdown: New, Contacted, Qualified, Converted, or Disqualified. Only Qualified leads can be converted to deals.",
      },
      {
        title: "Notes & Timeline",
        content: "Add notes to record every borrower interaction. Notes appear in the timeline in reverse chronological order and are visible to all team members.",
      },
      {
        title: "Converting to a Deal",
        content: "Click 'Convert to Deal' to create a formal deal from this lead. Borrower information is pre-filled. Complete the property and loan details to finish.",
      },
    ],
  };
  if (path.startsWith("/deals/") && path !== "/deals/new") return {
    ...HELP_CONTENT["/deals"],
    pageTitle: "Deal Detail",
    summary: "The full origination record for a single loan — manage documents, conditions, stage, and all deal data.",
    sections: [
      {
        title: "Overview Tab",
        content: "Shows all deal fields: borrower info, property details, loan parameters, and assigned team. Click Edit to update any field. The LTV and ARV LTV are calculated automatically.",
      },
      {
        title: "Stage Management",
        content: "Use the Stage dropdown in the header to advance the deal. Stage transitions are validated — you cannot skip stages. Moving to Underwriting triggers the eligibility check.",
      },
      {
        title: "Product Eligibility Banner",
        content: "If the deal's loan parameters violate the per-product eligibility rules, an amber banner appears listing each violation. Click 'Mark Resolved' on each item once the issue is addressed.",
      },
      {
        title: "Documents Tab",
        content: "Shows the document checklist for this deal. Upload files against each document request, mark documents as Approved or Waived, and add review notes.",
      },
      {
        title: "Conditions Tab",
        content: "Shows all PTD, PTC, and PTP conditions. Mark conditions as Satisfied or Waived. Add new conditions manually. Conditions auto-generated by the eligibility check are tagged [Product Rule].",
      },
      {
        title: "Timeline Tab",
        content: "A chronological log of all events on this deal — stage changes, document uploads, condition updates, and notes. Automatically populated; you can also add manual entries.",
      },
      {
        title: "Notes Tab",
        content: "Internal notes visible only to your team. Add notes for any borrower communication, underwriting observations, or follow-up reminders.",
      },
    ],
  };
  if (path.startsWith("/loans/") && !path.includes("delinquent") && !path.includes("maturing") && !path.includes("payoff")) return {
    ...HELP_CONTENT["/loans"],
    pageTitle: "Loan Detail",
    summary: "The full servicing record for an active loan — track payments, manage conditions, and monitor performance.",
    sections: [
      {
        title: "Loan Summary",
        content: "Shows outstanding principal, accrued interest, next payment due, and loan status. The payment schedule is calculated from the original loan terms.",
      },
      {
        title: "Recording Payments",
        content: "Click 'Record Payment' to log a payment received. Enter the payment date, amount, and type (regular, partial, late). The outstanding balance updates automatically.",
      },
      {
        title: "Draw Management",
        content: "For construction and rehab loans, use the Draws tab to record construction draws. Each draw reduces the available construction budget and increases the outstanding balance.",
      },
      {
        title: "Payoff Request",
        content: "Click 'Request Payoff' to generate a payoff statement. Enter the requested payoff date and the system calculates the total amount due including per diem interest.",
      },
    ],
  };
  if (path.startsWith("/funds/")) return {
    ...HELP_CONTENT["/funds"],
    pageTitle: "Fund Detail",
    summary: "Manage a single fund — investors, capital deployment, and performance metrics.",
    sections: [
      {
        title: "Fund Summary",
        content: "Shows total committed capital, deployed capital, available capital, number of investors, and target return. These figures update automatically as subscriptions and loans are added.",
      },
      {
        title: "Investor Roster",
        content: "The Investors tab lists all subscribers with their commitment amount, subscription date, and KYC status. Click an investor to open their full profile.",
      },
      {
        title: "Linked Loans",
        content: "The Loans tab shows all loans funded from this pool. The deployed capital figure is the sum of all linked loan balances.",
      },
    ],
  };
  return DEFAULT_HELP;
}

// ─── Component ────────────────────────────────────────────────────────────────

interface HelpPanelProps {
  open: boolean;
  onClose: () => void;
}

export function HelpPanel({ open, onClose }: HelpPanelProps) {
  const [location] = useLocation();
  const [search, setSearch] = useState("");
  const help = getHelpForPath(location);

  const filteredSections = search.trim()
    ? help.sections.filter(
        (s) =>
          s.title.toLowerCase().includes(search.toLowerCase()) ||
          s.content.toLowerCase().includes(search.toLowerCase())
      )
    : help.sections;

  return (
    <Sheet open={open} onOpenChange={(v) => !v && onClose()}>
      <SheetContent side="right" className="w-full sm:max-w-md p-0 flex flex-col">
        {/* Header */}
        <SheetHeader className="px-5 pt-5 pb-4 border-b shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
              <BookOpen className="w-4 h-4 text-primary" />
            </div>
            <div>
              <SheetTitle className="text-base leading-tight">{help.pageTitle}</SheetTitle>
              <p className="text-xs text-muted-foreground mt-0.5">Page Guide</p>
            </div>
          </div>
          <p className="text-sm text-muted-foreground mt-2 leading-relaxed">{help.summary}</p>
        </SheetHeader>

        {/* Search */}
        <div className="px-5 py-3 border-b shrink-0">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
            <Input
              placeholder="Search this guide…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8 h-8 text-sm"
            />
          </div>
        </div>

        {/* Content */}
        <ScrollArea className="flex-1 px-5 py-4">
          {filteredSections.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">No results for "{search}"</p>
          ) : (
            <Accordion type="multiple" defaultValue={[filteredSections[0]?.title]} className="space-y-1">
              {filteredSections.map((section) => (
                <AccordionItem
                  key={section.title}
                  value={section.title}
                  className="border rounded-lg px-3 data-[state=open]:bg-muted/30"
                >
                  <AccordionTrigger className="text-sm font-medium py-3 hover:no-underline">
                    <span className="flex items-center gap-2">
                      <ChevronRight className="w-3.5 h-3.5 text-primary shrink-0 transition-transform duration-200 [[data-state=open]_&]:rotate-90" />
                      {section.title}
                    </span>
                  </AccordionTrigger>
                  <AccordionContent className="text-sm text-muted-foreground leading-relaxed pb-3 pt-0">
                    {section.content}
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          )}

          {/* Tips */}
          {!search && help.tips && help.tips.length > 0 && (
            <div className="mt-5 rounded-lg bg-primary/5 border border-primary/15 p-4">
              <p className="text-xs font-semibold text-primary mb-2 uppercase tracking-wide">Pro Tips</p>
              <ul className="space-y-2">
                {help.tips.map((tip, i) => (
                  <li key={i} className="flex items-start gap-2 text-xs text-muted-foreground">
                    <span className="mt-0.5 w-4 h-4 rounded-full bg-primary/15 text-primary flex items-center justify-center text-[10px] font-bold shrink-0">
                      {i + 1}
                    </span>
                    {tip}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="h-6" />
        </ScrollArea>

        {/* Footer */}
        <div className="px-5 py-3 border-t shrink-0 flex items-center justify-between">
          <Badge variant="outline" className="text-xs text-muted-foreground">
            {help.sections.length} sections
          </Badge>
          <Button variant="ghost" size="sm" className="text-xs h-7" onClick={onClose}>
            Close
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

// ─── Trigger Button ───────────────────────────────────────────────────────────

interface HelpButtonProps {
  onClick: () => void;
  className?: string;
}

export function HelpButton({ onClick, className = "" }: HelpButtonProps) {
  return (
    <button
      onClick={onClick}
      title="Open page help"
      className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-sidebar-foreground/60 hover:text-sidebar-foreground hover:bg-sidebar-accent transition-colors w-full ${className}`}
    >
      <HelpCircle className="w-4 h-4 shrink-0" />
      <span>Help & Guide</span>
    </button>
  );
}
