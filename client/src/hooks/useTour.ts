/**
 * useTour — Shepherd.js-powered interactive guided tours.
 *
 * Each tour definition maps a tour ID to an array of step configs.
 * Steps reference DOM elements by CSS selector; if the element is not
 * found the step attaches to the center of the viewport instead.
 *
 * Usage:
 *   const { startTour } = useTour();
 *   startTour("dashboard-tour");
 */
import { useCallback } from "react";
import Shepherd from "shepherd.js";
import "shepherd.js/dist/css/shepherd.css";

export type TourStep = {
  /** CSS selector for the element to highlight. Omit for a centered modal. */
  attachTo?: { element: string; on: "top" | "bottom" | "left" | "right" | "auto" };
  title: string;
  text: string;
  /** Whether to show a "Next" button (default true). Last step always shows "Done". */
  showNext?: boolean;
};

type TourDefinition = {
  storageKey: string;
  steps: TourStep[];
};

// ─── Tour Step Definitions ────────────────────────────────────────────────────

const TOUR_DEFINITIONS: Record<string, TourDefinition> = {
  "dashboard-tour": {
    storageKey: "tour_dashboard_completed",
    steps: [
      {
        title: "Welcome to your Dashboard 🏠",
        text: "This is your central command centre. Let's take a quick 60-second tour of the key areas.",
      },
      {
        attachTo: { element: "[data-tour='kpi-cards']", on: "bottom" },
        title: "KPI Cards",
        text: "These four cards show Total AUM, Pipeline Deals, Delinquent Loans, and Fund Investors at a glance. Click any card to drill into the full list.",
      },
      {
        attachTo: { element: "[data-tour='portfolio-chart']", on: "top" },
        title: "Portfolio Chart",
        text: "The chart visualises your loan portfolio by status over time. Use the date range picker to zoom in or out.",
      },
      {
        attachTo: { element: "[data-tour='activity-feed']", on: "left" },
        title: "Activity Feed",
        text: "Recent events across all deals and loans appear here in real time — comments, status changes, and document uploads.",
      },
      {
        attachTo: { element: "[data-tour='quick-actions']", on: "bottom" },
        title: "Quick Actions",
        text: "Use these shortcuts to create a new lead, deal, or loan without leaving the dashboard.",
      },
    ],
  },
  "leads-tour": {
    storageKey: "tour_leads_completed",
    steps: [
      {
        title: "Lead Management 👤",
        text: "Leads are the starting point of your lending pipeline. Let's walk through how to capture and qualify them.",
      },
      {
        attachTo: { element: "[data-tour='leads-table']", on: "bottom" },
        title: "Leads Table",
        text: "All incoming leads are listed here. Sort by status, date, or loan amount. Click any row to open the lead detail panel.",
      },
      {
        attachTo: { element: "[data-tour='lead-filters']", on: "bottom" },
        title: "Filters & Search",
        text: "Use the filter bar to narrow by status, source, or assigned broker. The search box matches borrower name, email, or property address.",
      },
      {
        attachTo: { element: "[data-tour='new-lead-btn']", on: "bottom" },
        title: "Creating a New Lead",
        text: "Click 'New Lead' to open the intake form. Fill in borrower details, loan amount, and property info — then submit to add it to the pipeline.",
      },
    ],
  },
  "deals-tour": {
    storageKey: "tour_deals_completed",
    steps: [
      {
        title: "Deal Pipeline 📋",
        text: "Deals move through structured stages from application to settlement. This tour covers the pipeline view and key actions.",
      },
      {
        attachTo: { element: "[data-tour='deal-pipeline']", on: "bottom" },
        title: "Pipeline Board",
        text: "Each column represents a deal stage. Drag cards between columns to advance a deal, or click a card to open the full detail view.",
      },
      {
        attachTo: { element: "[data-tour='deal-filters']", on: "bottom" },
        title: "Filtering Deals",
        text: "Filter by stage, broker, loan type, or date range. The active filter count badge shows how many filters are applied.",
      },
      {
        attachTo: { element: "[data-tour='deal-conditions']", on: "right" },
        title: "Conditions Checklist",
        text: "Each deal has a conditions checklist. Tick items off as they are satisfied — the deal cannot advance until all mandatory conditions are met.",
      },
      {
        attachTo: { element: "[data-tour='deal-documents']", on: "right" },
        title: "Document Workspace",
        text: "Upload, tag, and version-control all deal documents here. Drag files directly onto the panel to upload.",
      },
      {
        attachTo: { element: "[data-tour='deal-timeline']", on: "right" },
        title: "Deal Timeline",
        text: "Every status change, note, and document upload is logged here automatically. Use the timeline to audit the full history of a deal.",
      },
      {
        attachTo: { element: "[data-tour='deal-notes']", on: "right" },
        title: "Internal Notes",
        text: "Add private notes visible only to your team. Notes are timestamped and linked to the author — ideal for credit committee commentary.",
      },
    ],
  },
  "deal-structuring-tour": {
    storageKey: "tour_structuring_completed",
    steps: [
      {
        title: "Deal Structuring & Risk 📊",
        text: "The structuring panel uses AI to suggest optimal loan terms and flag risk factors. Let's explore it.",
      },
      {
        attachTo: { element: "[data-tour='ai-structuring-panel']", on: "left" },
        title: "AI Structuring Panel",
        text: "Enter the borrower's financials and property details, then click 'Analyse' to get an AI-generated term sheet with LVR, rate, and fee recommendations.",
      },
      {
        attachTo: { element: "[data-tour='risk-score']", on: "bottom" },
        title: "Risk Score",
        text: "The risk score (0–100) aggregates credit, property, and market factors. Hover over any factor to see its individual contribution.",
      },
      {
        attachTo: { element: "[data-tour='comparison-chart']", on: "top" },
        title: "Scenario Comparison",
        text: "Run multiple scenarios side-by-side to compare different LVR, rate, or term combinations before presenting to the credit committee.",
      },
      {
        attachTo: { element: "[data-tour='export-term-sheet']", on: "bottom" },
        title: "Export Term Sheet",
        text: "Click 'Export' to download a branded PDF term sheet ready to send to the borrower.",
      },
    ],
  },
  "workspace-tour": {
    storageKey: "tour_workspace_completed",
    steps: [
      {
        title: "Workspace & Documents 📁",
        text: "The workspace is where all deal documents live. Let's see how to upload, organise, and track them.",
      },
      {
        attachTo: { element: "[data-tour='document-list']", on: "bottom" },
        title: "Document List",
        text: "All uploaded files appear here with their type, upload date, and status. Click a file name to preview or download.",
      },
      {
        attachTo: { element: "[data-tour='upload-zone']", on: "top" },
        title: "Upload Zone",
        text: "Drag files here or click 'Upload' to select from your computer. Supported formats: PDF, DOCX, XLSX, PNG, JPG.",
      },
      {
        attachTo: { element: "[data-tour='document-tags']", on: "right" },
        title: "Tags & Categories",
        text: "Tag documents by type (e.g., Valuation, ID, Contract) so they are easy to find during due diligence.",
      },
    ],
  },
  "servicing-tour": {
    storageKey: "tour_servicing_completed",
    steps: [
      {
        title: "Loan Servicing 💰",
        text: "Once a deal settles it becomes an active loan. This tour covers payment tracking, delinquency management, and statements.",
      },
      {
        attachTo: { element: "[data-tour='loan-list']", on: "bottom" },
        title: "Active Loans",
        text: "All settled loans are listed here with their outstanding balance, next payment date, and status badge.",
      },
      {
        attachTo: { element: "[data-tour='payment-schedule']", on: "right" },
        title: "Payment Schedule",
        text: "The schedule shows every payment due date and amount. Overdue payments are highlighted in red.",
      },
      {
        attachTo: { element: "[data-tour='record-payment']", on: "bottom" },
        title: "Recording a Payment",
        text: "Click 'Record Payment' to log a received payment. The outstanding balance and next due date update automatically.",
      },
    ],
  },
  "admin-users-tour": {
    storageKey: "tour_admin_users_completed",
    steps: [
      {
        title: "User & Team Management 👥",
        text: "Admins can invite team members, assign roles, and control access. Let's walk through the key screens.",
      },
      {
        attachTo: { element: "[data-tour='user-table']", on: "bottom" },
        title: "User Table",
        text: "All platform users are listed here with their role, last login, and status. Click a row to edit their profile or change their role.",
      },
      {
        attachTo: { element: "[data-tour='invite-user-btn']", on: "bottom" },
        title: "Inviting a User",
        text: "Click 'Invite User' to send an email invitation. Choose their role (Admin, Broker, or Viewer) before sending.",
      },
      {
        attachTo: { element: "[data-tour='role-permissions']", on: "right" },
        title: "Role Permissions",
        text: "Each role has a different permission set. Admins can manage everything; Brokers can manage their own deals; Viewers have read-only access.",
      },
    ],
  },
  "admin-reports-tour": {
    storageKey: "tour_admin_reports_completed",
    steps: [
      {
        title: "Reports & Analytics 📈",
        text: "Generate portfolio reports, KPI dashboards, and export data for your investors or board.",
      },
      {
        attachTo: { element: "[data-tour='reports-list']", on: "bottom" },
        title: "Report Library",
        text: "Pre-built reports are listed here. Click any report to open it with the latest data, or schedule it to run automatically.",
      },
      {
        attachTo: { element: "[data-tour='date-range-picker']", on: "bottom" },
        title: "Date Range",
        text: "Adjust the date range to filter all report data. Changes apply instantly across all charts and tables.",
      },
      {
        attachTo: { element: "[data-tour='export-report-btn']", on: "bottom" },
        title: "Exporting",
        text: "Export any report as PDF or CSV. PDF exports include your company branding and are ready to share.",
      },
    ],
  },
  "admin-automation-tour": {
    storageKey: "tour_admin_automation_completed",
    steps: [
      {
        title: "Automation & Workflows ⚙️",
        text: "Automate repetitive tasks with trigger-based workflows. Let's see how to create and manage them.",
      },
      {
        attachTo: { element: "[data-tour='automation-list']", on: "bottom" },
        title: "Automation Rules",
        text: "All active automation rules are listed here. Toggle the switch to enable or disable a rule without deleting it.",
      },
      {
        attachTo: { element: "[data-tour='new-automation-btn']", on: "bottom" },
        title: "Creating a Rule",
        text: "Click 'New Rule' to open the rule builder. Choose a trigger (e.g., 'Deal stage changes to Approved') and one or more actions (e.g., 'Send email to borrower').",
      },
      {
        attachTo: { element: "[data-tour='automation-log']", on: "top" },
        title: "Execution Log",
        text: "Every time a rule fires, an entry is added to the log with the timestamp, trigger, and result. Use this to debug unexpected behaviour.",
      },
    ],
  },
  "investor-portal-tour": {
    storageKey: "tour_investor_portal_completed",
    steps: [
      {
        title: "Investor Portal Setup 🏦",
        text: "The investor portal gives your LPs a read-only view of their fund positions and capital calls. Let's configure it.",
      },
      {
        attachTo: { element: "[data-tour='portal-settings']", on: "bottom" },
        title: "Portal Settings",
        text: "Configure your portal's branding, welcome message, and which funds are visible to investors.",
      },
      {
        attachTo: { element: "[data-tour='capital-calls']", on: "right" },
        title: "Capital Calls",
        text: "Issue capital calls from here. Investors receive an email notification with the amount due and payment instructions.",
      },
      {
        attachTo: { element: "[data-tour='fund-reporting']", on: "top" },
        title: "Fund Reporting",
        text: "Upload quarterly reports and financial statements. Investors can download them from their portal dashboard.",
      },
    ],
  },
};

// ─── Shepherd.js Tour Runner ──────────────────────────────────────────────────

function buildShepherdTour(
  tourId: string,
  definition: TourDefinition,
  onComplete: () => void
): Shepherd.Tour {
  const tour = new Shepherd.Tour({
    useModalOverlay: true,
    defaultStepOptions: {
      cancelIcon: { enabled: true },
      classes: "shepherd-theme-custom",
      scrollTo: { behavior: "smooth", block: "center" },
    },
  });

  definition.steps.forEach((step, index) => {
    const isLast = index === definition.steps.length - 1;
    const buttons: Shepherd.Step.StepOptionsButton[] = [];

    if (index > 0) {
      buttons.push({
        text: "← Back",
        classes: "shepherd-button-secondary",
        action() {
          tour.back();
        },
      });
    }

    if (!isLast) {
      buttons.push({
        text: "Next →",
        classes: "shepherd-button-primary",
        action() {
          tour.next();
        },
      });
    } else {
      buttons.push({
        text: "✓ Done",
        classes: "shepherd-button-primary",
        action() {
          tour.complete();
        },
      });
    }

    const stepOptions: Shepherd.Step.StepOptions = {
      id: `${tourId}-step-${index}`,
      title: step.title,
      text: step.text,
      buttons,
    };

    if (step.attachTo) {
      // Only attach if the element exists in the DOM
      const el = document.querySelector(step.attachTo.element);
      if (el) {
        stepOptions.attachTo = step.attachTo;
      }
    }

    tour.addStep(stepOptions);
  });

  tour.on("complete", () => {
    localStorage.setItem(definition.storageKey, "true");
    onComplete();
  });

  tour.on("cancel", () => {
    // Mark as partially completed so the user can restart
    localStorage.setItem(definition.storageKey, "false");
  });

  return tour;
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

export function useTour() {
  const startTour = useCallback(
    (tourId: string, onComplete?: () => void) => {
      const definition = TOUR_DEFINITIONS[tourId];
      if (!definition) {
        console.warn(`[useTour] No definition found for tour: ${tourId}`);
        return;
      }

      const tour = buildShepherdTour(tourId, definition, () => {
        onComplete?.();
      });

      tour.start();
    },
    []
  );

  return { startTour };
}
