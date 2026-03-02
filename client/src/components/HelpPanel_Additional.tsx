// Additional help sections to be merged into HelpPanel.tsx HELP_CONTENT object

export const ADDITIONAL_HELP_SECTIONS = {
  "/esign-queue": {
    pageTitle: "E-Sign Queue",
    summary: "Manage documents pending electronic signature from borrowers and co-signers.",
    sections: [
      {
        title: "Queue Overview",
        content: "Shows all documents awaiting e-signature. Each row displays the document name, borrower, deal, and status (pending, signed, rejected, expired).",
      },
      {
        title: "Sending for Signature",
        content: "Click 'Send for Signature' on any document to trigger an email to the borrower with a secure link. The borrower signs using DocuSign or similar provider without leaving their email.",
      },
      {
        title: "Tracking Status",
        content: "Monitor real-time status: Pending (waiting for signature), Signed (all parties signed), Rejected (borrower declined), Expired (link expired after 30 days). Resend expired documents with a new link.",
      },
      {
        title: "Bulk Actions",
        content: "Select multiple documents to send, resend, or cancel in bulk. Use filters to find documents by deal, borrower, or status.",
      },
    ],
    tips: [
      "Set document signing order before sending — primary borrower must sign first.",
      "Expired signatures automatically re-queue after 30 days; resend the link immediately.",
      "Track signature audit trails in the Document History for compliance.",
    ],
  },

  "/reminder-analytics": {
    pageTitle: "Reminder Analytics",
    summary: "Track the performance and effectiveness of automated reminders sent to borrowers.",
    sections: [
      {
        title: "Overview Metrics",
        content: "View total reminders sent, open rates, click-through rates, and response rates. Compare performance across reminder types (payment due, late payment, document request).",
      },
      {
        title: "Reminder Types",
        content: "Payment Due: Sent 5 days before payment is due. Late Payment: Sent 1 day after due date. Document Request: Sent when documents are requested from borrower.",
      },
      {
        title: "Performance Trends",
        content: "Line chart shows reminder volume and open rates over time. Identify which reminder types have the highest engagement and adjust timing accordingly.",
      },
      {
        title: "Borrower Segments",
        content: "Filter by borrower segment (new, repeat, high-value, at-risk) to see how different groups respond to reminders. Customize messaging per segment.",
      },
    ],
    tips: [
      "Higher open rates correlate with earlier send times — test 8 AM vs 2 PM sends.",
      "Payment reminders sent 5 days early have 40% higher payment rates than 1-day reminders.",
      "Personalize reminder text with borrower name and specific loan details for better engagement.",
    ],
  },

  "/fee-analytics": {
    pageTitle: "Fee Analytics",
    summary: "Analyze fee revenue, collection rates, and profitability by fee type and loan product.",
    sections: [
      {
        title: "Fee Revenue Dashboard",
        content: "Total fees charged, collected, and outstanding. Breakdown by fee type (origination, servicing, late payment, prepayment penalty) and loan product.",
      },
      {
        title: "Collection Rates",
        content: "Percentage of fees actually collected vs. charged. Identify which fee types have collection issues and adjust collection workflows.",
      },
      {
        title: "Profitability by Product",
        content: "Compare net revenue (fees minus servicing costs) by loan product. Identify your most profitable products and focus origination efforts there.",
      },
      {
        title: "Trend Analysis",
        content: "Line chart shows fee revenue trends over time. Spot seasonal patterns and adjust fee schedules proactively.",
      },
    ],
    tips: [
      "Late payment fees have the highest collection rates — consider increasing these for delinquent loans.",
      "Prepayment penalties reduce early payoffs by 15% on average — use strategically on short-term loans.",
      "Review fee collection rates quarterly and adjust collection procedures for underperforming fee types.",
    ],
  },

  "/super-admin": {
    pageTitle: "Super Admin",
    summary: "Platform-wide administration and monitoring for multi-tenant deployments.",
    sections: [
      {
        title: "Tenant Management",
        content: "Create, edit, and monitor all tenants. Set subscription tier, feature flags, and API rate limits. Monitor usage and billing.",
      },
      {
        title: "System Monitoring",
        content: "Real-time system health: API response times, database performance, webhook delivery status, and error rates. Set up alerts for degraded performance.",
      },
      {
        title: "User Management",
        content: "Manage all users across all tenants. Reset passwords, enable/disable accounts, and assign roles. Monitor login activity and suspicious access.",
      },
      {
        title: "Audit Logs",
        content: "Comprehensive audit trail of all platform changes: tenant creation, user role changes, feature flag updates, and API key rotations.",
      },
    ],
    tips: [
      "Monitor tenant API usage weekly to identify runaway integrations or bugs.",
      "Set up alerts for failed webhook deliveries — these often indicate integration issues.",
      "Review audit logs monthly for compliance and security audits.",
    ],
  },

  "/borrower-portal": {
    pageTitle: "Borrower Portal",
    summary: "Self-service portal for borrowers to view loans, make payments, and submit documents.",
    sections: [
      {
        title: "Loan Dashboard",
        content: "View all active loans with current balance, next payment due date, and payment history. Click any loan for detailed amortization schedule.",
      },
      {
        title: "Make a Payment",
        content: "Pay online using ACH, credit card, or wire transfer. Set up automatic recurring payments. View payment history and receipts.",
      },
      {
        title: "Documents",
        content: "Download loan documents, disclosures, and statements. Upload requested documents directly. Track document status in real time.",
      },
      {
        title: "Support",
        content: "Submit support tickets and track responses. View FAQs and contact information for your loan officer.",
      },
    ],
    tips: [
      "Enable automatic payments to reduce late payments by 25%.",
      "Borrowers who log in monthly have 40% lower delinquency rates.",
      "Provide 24/7 access to statements to reduce support inquiries.",
    ],
  },

  "/broker-submissions": {
    pageTitle: "Broker Submissions",
    summary: "Manage loan submissions from external brokers and wholesale partners.",
    sections: [
      {
        title: "Submission Queue",
        content: "View all incoming broker submissions. Each shows broker name, borrower, loan amount, and submission status (new, reviewing, approved, rejected).",
      },
      {
        title: "Review Workflow",
        content: "Click a submission to review borrower info, property details, and requested loan terms. Add internal notes and assign to an underwriter.",
      },
      {
        title: "Approval & Rejection",
        content: "Approve submissions to convert them to formal deals. Reject with detailed feedback sent back to broker. Track approval rates by broker.",
      },
      {
        title: "Broker Performance",
        content: "Dashboard shows approval rates, average processing time, and deal quality by broker. Use to identify top performers and underperformers.",
      },
    ],
    tips: [
      "Set SLA targets for submission review (e.g., 24 hours) and track compliance.",
      "Brokers with 80%+ approval rates may be good candidates for higher volume.",
      "Provide feedback to brokers on rejected submissions to improve future quality.",
    ],
  },

  "/commissions": {
    pageTitle: "Commissions",
    summary: "Calculate and manage commission payments to brokers and loan officers.",
    sections: [
      {
        title: "Commission Structure",
        content: "Define commission rates by loan product, broker tier, and loan officer. Support tiered commissions based on volume or performance.",
      },
      {
        title: "Automatic Calculation",
        content: "Commissions are calculated automatically when deals are funded. View calculated amounts before approval and make manual adjustments if needed.",
      },
      {
        title: "Payment Processing",
        content: "Batch process commission payments monthly or quarterly. Export payment files for ACH or check processing. Track payment history.",
      },
      {
        title: "Reporting",
        content: "Commission reports by broker, loan officer, and time period. Identify top earners and commission trends.",
      },
    ],
    tips: [
      "Tiered commissions incentivize brokers to increase volume — consider 0.5% base + 0.25% bonus at $1M volume.",
      "Process commissions within 5 days of funding to maintain broker satisfaction.",
      "Review commission rates quarterly to stay competitive with market rates.",
    ],
  },

  "/email-analytics": {
    pageTitle: "Email Analytics",
    summary: "Track email campaign performance including delivery, open, and click rates.",
    sections: [
      {
        title: "Campaign Overview",
        content: "View all email campaigns with delivery status, open rates, click rates, and bounce rates. Filter by campaign type (digest, reminder, announcement).",
      },
      {
        title: "Delivery Tracking",
        content: "Real-time delivery status: Sent, Delivered, Bounced (hard/soft), Complained. Investigate delivery failures and adjust sending practices.",
      },
      {
        title: "Engagement Metrics",
        content: "Open rate (% who opened email), Click rate (% who clicked a link), Unsubscribe rate. Compare metrics across campaigns and time periods.",
      },
      {
        title: "Bounce Analysis",
        content: "Hard bounces (invalid addresses) vs. soft bounces (temporary issues). Remove hard bounces from mailing lists. Retry soft bounces.",
      },
    ],
    tips: [
      "Subject lines with personalization (borrower name) have 20% higher open rates.",
      "Emails sent Tuesday-Thursday have 15% higher open rates than Monday or Friday.",
      "Hard bounce rates above 2% indicate data quality issues — audit your mailing lists.",
    ],
  },
};
