/**
 * Help content for Loan Modification pages
 */

export const loanModificationHelpContent = {
  modifications: {
    title: 'Loan Modifications Help',
    sections: [
      {
        heading: 'Overview',
        content: 'Manage loan modifications including rate changes, term extensions, forbearance, and deferment. Track all modifications through the approval workflow and monitor investor communications.',
      },
      {
        heading: 'Creating a New Modification',
        content: 'Click "New Modification" to create a modification request. Select the modification type (rate change, term extension, payment modification, forbearance, deferment, refinance, or restructure). Fill in the original and new terms, provide a reason for the modification, and set the effective date. Submit for approval.',
      },
      {
        heading: 'Modification Types',
        content: `
• Rate Change: Adjust the interest rate on the loan
• Term Extension: Extend the loan term (amortization period)
• Payment Modification: Change the monthly payment amount
• Forbearance: Temporarily suspend or reduce payments
• Deferment: Postpone payments to a later date
• Refinance: Replace with a new loan
• Restructure: Modify multiple terms simultaneously
        `,
      },
      {
        heading: 'Approval Workflow',
        content: 'Modifications go through a workflow: Draft → Pending Approval → Approved/Rejected → Active → Completed. Admins can review, approve, or reject pending modifications. Once approved, modifications become active on the effective date.',
      },
      {
        heading: 'Investor Notifications',
        content: 'Send notifications to investors about modifications. Notifications include modification details, new terms, and effective date. Track notification delivery status and investor acknowledgment.',
      },
      {
        heading: 'Documents',
        content: 'Upload and manage modification documents including modification agreements, investor consent forms, and approval letters. All documents are tracked with upload date and user information.',
      },
      {
        heading: 'Audit Trail',
        content: 'View complete audit trail of all modifications including creation, status changes, approvals, rejections, and investor communications. Audit trail is available for compliance and reporting.',
      },
      {
        heading: 'Tips',
        content: `
• Always provide clear reason for modifications
• Ensure effective date is realistic for implementation
• Notify investors promptly about approved modifications
• Keep modification documents organized and accessible
• Review audit trail regularly for compliance
        `,
      },
    ],
  },

  refinancing: {
    title: 'Refinancing Help',
    sections: [
      {
        heading: 'Overview',
        content: 'Manage loan refinancing transactions. Track new loan creation, payoff of original loan, and associated fees and savings.',
      },
      {
        heading: 'Creating a Refinancing Transaction',
        content: 'Click "New Refinancing" to create a refinancing transaction. Select the original loan, enter new loan terms (interest rate, term, monthly payment). System automatically calculates interest savings and fees. Submit for processing.',
      },
      {
        heading: 'Refinancing Metrics',
        content: `
• Interest Savings: Total interest saved over life of loan
• Monthly Savings: Difference in monthly payment
• Fees: Refinancing costs and closing costs
• Break-even Point: Months to recover refinancing costs
• New Loan Amount: Amount to be financed
        `,
      },
      {
        heading: 'Investor Impact',
        content: 'Refinancing transactions may affect investor returns. System calculates impact on investor distributions and prepayment schedules. Notify investors of refinancing and any changes to their expected returns.',
      },
      {
        heading: 'Documentation',
        content: 'Upload refinancing documents including new promissory note, deed of trust, appraisal, and closing disclosure. All documents are tracked and available for audit.',
      },
      {
        heading: 'Tips',
        content: `
• Compare interest rates and terms before refinancing
• Consider break-even point before proceeding
• Notify investors promptly about refinancing
• Track all refinancing costs and fees
• Monitor prepayment schedules after refinancing
        `,
      },
    ],
  },

  restructuring: {
    title: 'Restructuring Plans Help',
    sections: [
      {
        heading: 'Overview',
        content: 'Create and manage loan restructuring plans including forbearance, deferment, and customized payment plans. Track payments and monitor plan compliance.',
      },
      {
        heading: 'Plan Types',
        content: `
• Forbearance: Temporarily suspend or reduce payments for specified period
• Deferment: Postpone payments to later date with or without interest accrual
• Payment Plan: Custom payment schedule with adjusted amounts and timing
        `,
      },
      {
        heading: 'Creating a Restructuring Plan',
        content: 'Click "New Plan" to create a restructuring plan. Select plan type, set start date and duration, define payment schedule. For forbearance/deferment, specify suspension period. For payment plans, define individual payment amounts and dates. Submit for approval.',
      },
      {
        heading: 'Payment Tracking',
        content: 'Track all payments made under restructuring plan. Record payment date, amount, and method. System tracks plan compliance and alerts if payments are missed or late.',
      },
      {
        heading: 'Plan Modifications',
        content: 'Modify existing restructuring plans if borrower circumstances change. Update payment amounts, dates, or plan duration. Document reason for modification and notify borrower and investors.',
      },
      {
        heading: 'Investor Communications',
        content: 'Send restructuring plan details to investors. Include plan terms, payment schedule, and expected timeline. Track investor acknowledgment and concerns.',
      },
      {
        heading: 'Tips',
        content: `
• Clearly define plan terms and payment schedule
• Track all payments carefully for compliance
• Communicate regularly with borrower and investors
• Document any plan modifications
• Monitor plan completion and transition to regular payments
        `,
      },
    ],
  },

  workflow: {
    title: 'Modification Workflow Help',
    sections: [
      {
        heading: 'Overview',
        content: 'Admin dashboard for reviewing, approving, and rejecting loan modifications. Monitor pending approvals and track modification status.',
      },
      {
        heading: 'Pending Modifications',
        content: 'View all modifications awaiting approval. Sort by creation date, modification type, or borrower. Click on modification to view details and approve/reject.',
      },
      {
        heading: 'Approval Process',
        content: `
1. Review modification details and supporting documents
2. Verify terms are reasonable and compliant
3. Check investor impact and notifications
4. Approve or reject modification
5. Add comments/notes for audit trail
6. System notifies borrower and investors of decision
        `,
      },
      {
        heading: 'Rejection Reasons',
        content: `
• Terms not compliant with fund guidelines
• Insufficient documentation
• Investor concerns or objections
• Borrower financial issues
• Market conditions not favorable
• Other (specify in comments)
        `,
      },
      {
        heading: 'Metrics',
        content: `
• Total Modifications: All modifications created
• Pending Approval: Modifications awaiting decision
• Approved: Approved modifications
• Rejected: Rejected modifications
• Average Approval Time: Time from submission to decision
        `,
      },
      {
        heading: 'Workflow Status Indicators',
        content: `
• Red Badge: Modifications pending > 7 days
• Yellow Badge: Modifications pending 3-7 days
• Green Badge: Recently approved modifications
• Gray Badge: Completed or archived modifications
        `,
      },
      {
        heading: 'Tips',
        content: `
• Review pending modifications regularly
• Provide clear approval/rejection reasons
• Communicate decisions promptly to borrowers
• Document all approval decisions for audit
• Monitor approval metrics for process improvement
        `,
      },
    ],
  },
};
