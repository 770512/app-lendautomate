# Mortgage Automator - Help Documentation

## Quick Start Guides

### Getting Started (5 minutes)

Welcome to Mortgage Automator! This guide will help you get up and running in just 5 minutes.

**Step 1: Login to Your Account**
- Navigate to the login page
- Enter your email address and password
- Click "Sign In"
- You'll be redirected to the dashboard

**Step 2: Explore the Dashboard**
- The dashboard shows key metrics: Total AUM, Pipeline Deals, Delinquent Loans, Fund Investors
- Use the sidebar navigation to access different modules
- Click "New Lead" to start your first lead

**Step 3: Create Your First Lead**
- Click "New Lead" in the dashboard or sidebar
- Fill in the borrower information (name, email, phone)
- Enter loan request details (amount, purpose, property type)
- Click "Submit" to create the lead

**Step 4: Convert to Deal**
- Open the lead you just created
- Click "Convert to Deal" button
- Fill in additional loan terms
- Click "Create Deal"

**Step 5: View Your Deal**
- Navigate to "Deals" in the sidebar
- Click on your newly created deal
- Explore the deal workspace tabs (Overview, Conditions, Documents, Notes, Timeline)

---

## Feature Guides

### Lead Management

**Creating a Lead**
1. Click "Leads" in the sidebar navigation
2. Click "New Lead" button
3. Fill in the lead intake form:
   - **Borrower Information**: Name, email, phone, company
   - **Loan Request**: Amount, purpose, property type, estimated LTV
   - **Source**: How did this lead come to you? (Referral, Website, Broker, etc.)
   - **Priority**: Set lead priority (High, Medium, Low)
4. Click "Submit" to create the lead
5. The lead will appear in your pipeline with "New" status

**Managing Leads**
- **Kanban View**: Drag leads between pipeline stages (New → Qualified → Approved → Funded)
- **Table View**: Sort by any column, filter by status/priority/assigned officer
- **Assign Lead**: Click on a lead, then "Assign to" to assign to a loan officer
- **Add Notes**: Click "Add Note" to add internal notes and comments
- **Log Activity**: Track calls, emails, and meetings with the borrower

**Converting to Deal**
- When a lead is qualified, click "Convert to Deal"
- This creates a formal deal record with full workspace
- The lead status changes to "Converted"
- You can now add conditions, documents, and manage the deal workflow

---

### Deal Management

**Creating a Deal**
1. Navigate to "Deals" in the sidebar
2. Click "New Deal" or convert a lead
3. Fill in loan details:
   - **Loan Type**: Bridge, Construction, Rehab, Commercial
   - **Loan Amount**: Principal amount
   - **Interest Rate**: Annual percentage rate
   - **Term**: Loan duration in months
   - **LTV**: Loan-to-value ratio
4. Click "Create Deal"

**Deal Workspace Tabs**

**Overview Tab**
- View all deal details at a glance
- Edit loan terms (click pencil icon)
- View deal status and stage
- See assigned loan officer and underwriter
- Quick actions: Assign, Update Stage, Add Condition, Upload Document

**Conditions Tab**
- View all loan conditions (PTD, PTC, PTP)
- Add new conditions: Click "Add Condition"
- Update condition status:
  - **Pending**: Condition not yet satisfied
  - **Satisfied**: Condition has been met
  - **Waived**: Condition has been waived
- Assign conditions to specific team members

**Documents Tab**
- Upload required documents
- Track document status (Pending, Received, Reviewed, Approved, Rejected, Waived)
- Download documents for review
- Add notes to documents
- Approve or reject documents

**Notes Tab**
- Add deal notes for internal communication
- Pin important notes to the top
- View all notes chronologically
- Delete your own notes

**Timeline Tab**
- View complete deal activity history
- See all changes made to the deal
- Track who made changes and when
- Understand deal progression through stages

---

### Deal Structuring & Risk Analysis

**Accessing Deal Structuring**
1. Open a deal from the Deals list
2. Click "Deal Structuring" tab
3. You'll see the current deal structure and risk analysis

**Understanding Risk Analysis**
- **Default Probability**: Estimated probability of loan default
- **Approval Odds**: Likelihood of deal approval by underwriting
- **LTV (Loan-to-Value)**: Ratio of loan amount to property value
- **DSCR (Debt Service Coverage Ratio)**: Ability to service debt from income

**Viewing Alternative Structures**
- The system automatically generates alternative loan structures
- Each structure shows different combinations of terms and conditions
- Compare structures using the interactive charts:
  - **Default Probability Chart**: See how each structure affects default risk
  - **Approval Odds vs. LTV Chart**: Understand trade-offs between approval and LTV
  - **Multi-Metric Radar Chart**: Compare all metrics across structures

**Selecting a Structure**
- Review the "Key Insights" section for recommendations
- Click on a structure to see detailed analysis
- Click "Apply Structure" to use that structure for the deal

---

### Loan Servicing

**Activating a Loan**
1. Navigate to "Servicing" → "Loans"
2. Find the funded deal
3. Click "Activate as Loan"
4. The system generates an amortization schedule automatically
5. Loan status changes to "Active"

**Posting Payments**
1. Open an active loan
2. Click "Post Payment" button
3. Enter payment details:
   - **Amount**: Payment amount
   - **Payment Method**: Check, ACH, Wire, etc.
   - **Payment Date**: When payment was received
   - **Reference**: Check number or transaction ID
4. Click "Post Payment"
5. Payment is allocated: Fees → Interest → Principal

**Viewing Payment Schedule**
1. Open a loan
2. Click "Schedule" tab
3. View amortization schedule with:
   - **Due Date**: When payment is due
   - **Principal Due**: Principal portion
   - **Interest Due**: Interest portion
   - **Total Due**: Total payment amount
   - **Status**: Paid, Due, Upcoming

**Generating Payoff Quote**
1. Open a loan
2. Click "Payoff Quote" button
3. Select the payoff date
4. System calculates:
   - Remaining principal
   - Accrued interest
   - Any fees
   - Total payoff amount

---

### Document Management

**Uploading Documents**
1. Open a deal
2. Click "Documents" tab
3. Click "Upload Document"
4. Select document type (Appraisal, Title, Income Verification, etc.)
5. Upload file
6. Add optional notes
7. Click "Upload"

**Managing Document Status**
- **Pending**: Document uploaded, awaiting review
- **Received**: Document received from borrower
- **Reviewed**: Document has been reviewed
- **Approved**: Document approved by underwriter
- **Rejected**: Document rejected, needs resubmission
- **Waived**: Document requirement waived

**Requesting E-Signature**
1. Open a document
2. Click "Request Signature"
3. Add borrower email
4. Document is sent for e-signature
5. Track signature status in the document record

---

## FAQ

**Q: How do I reset my password?**
A: Click "Forgot Password" on the login page, enter your email, and follow the reset link sent to your email.

**Q: Can I assign multiple people to a deal?**
A: Yes. Each deal can have a Loan Officer, Underwriter, and Closer assigned. Click "Assign" to change assignments.

**Q: What's the difference between PTD, PTC, and PTP?**
A: 
- **PTD** (Prior to Disbursal): Must be satisfied before loan funds are disbursed
- **PTC** (Prior to Closing): Must be satisfied before deal closes
- **PTP** (Prior to Payment): Must be satisfied before first payment is due

**Q: How is the default probability calculated?**
A: Default probability is calculated based on:
- Loan-to-value ratio
- Borrower credit score
- Debt service coverage ratio
- Property type and location
- Market conditions

**Q: Can I undo a payment posting?**
A: Yes. Open the loan, click "Payment History", find the payment, and click "Reverse Payment".

**Q: How do I export deal data?**
A: Click the export icon in the Deals list. You can export to CSV or PDF format.

**Q: What happens if a payment is late?**
A: Late fees are automatically assessed based on your fee configuration. You can waive fees if needed.

**Q: How do I track deal progress?**
A: Use the Timeline tab to see all deal activity, or use the Pipeline view to see deals by stage.

**Q: Can I create custom deal stages?**
A: Contact your administrator to add custom stages. Standard stages are: New, Qualified, Approved, Funded, Active, Matured, Paid Off, Defaulted.

**Q: How do I generate a monthly statement?**
A: Open a loan, click "Statements", select the month, and click "Generate Statement".

---

## Troubleshooting

**Issue: I can't log in**
- Verify your email address is correct
- Check that CAPS LOCK is off
- Click "Forgot Password" to reset your password
- Contact support if you still can't log in

**Issue: Deal not appearing in list**
- Refresh the page (F5 or Cmd+R)
- Check if you have permission to view the deal
- Filter by "All Statuses" to ensure you're not filtering out your deal
- Contact your administrator if you should have access

**Issue: Payment posting failed**
- Verify the payment amount is valid (greater than 0)
- Check that the loan is in "Active" status
- Ensure the payment date is not in the future
- Try again or contact support

**Issue: Document upload failed**
- Check file size (maximum 50MB)
- Verify file format is supported (PDF, DOC, DOCX, XLS, XLSX, JPG, PNG)
- Try uploading again
- Contact support if issue persists

**Issue: Can't see other users' deals**
- Check your permissions (ask your administrator)
- Deals are filtered by tenant and role
- You can only see deals assigned to you or your team
- Contact your administrator to expand your access

**Issue: Loan schedule looks incorrect**
- Verify loan terms (amount, rate, term) are correct
- Check that the loan type is correct (Interest-only vs. Amortizing)
- Regenerate the schedule if terms were changed
- Contact support if the calculation is still incorrect

---

## Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| `?` | Open help menu |
| `Ctrl+K` / `Cmd+K` | Open command palette |
| `Ctrl+/` / `Cmd+/` | Toggle sidebar |
| `Ctrl+L` / `Cmd+L` | Focus search |
| `Esc` | Close modals and dialogs |
| `Enter` | Submit forms |
| `Tab` | Navigate between fields |

---

## Glossary

**Amortization**: The process of paying off a loan through regular payments over time.

**DSCR (Debt Service Coverage Ratio)**: A measure of a borrower's ability to service debt from income. Calculated as: Net Operating Income / Total Debt Service.

**LTV (Loan-to-Value)**: The ratio of the loan amount to the property value. Example: $80,000 loan on a $100,000 property = 80% LTV.

**PTD (Prior to Disbursal)**: Conditions that must be satisfied before loan funds are disbursed.

**PTC (Prior to Closing)**: Conditions that must be satisfied before the deal closes.

**PTP (Prior to Payment)**: Conditions that must be satisfied before the first payment is due.

**Underwriting**: The process of evaluating and approving loan applications.

**Origination**: The process of creating a new loan.

**Servicing**: The process of managing an active loan (collecting payments, tracking balances, etc.).

**Payoff Quote**: The total amount needed to pay off a loan as of a specific date.

---

## Getting Help

**In-App Help**
- Click the "?" icon in the header to open this help center
- Use the search bar to find specific topics
- Click "Start Tour" to see guided walkthroughs

**Contact Support**
- Email: support@lendautomate.com
- Phone: 1-800-LEND-AUTO
- Chat: Click the chat icon in the bottom right corner

**Report a Bug**
- Click "Report Issue" in the help menu
- Describe the problem and steps to reproduce
- Include screenshots if possible
- Our team will investigate and follow up

---

## Video Tutorials

**Platform Overview** (2 minutes)
- Introduction to Mortgage Automator
- Dashboard overview
- Navigation basics

**Creating Your First Lead** (3 minutes)
- Lead intake form walkthrough
- Converting leads to deals
- Managing lead pipeline

**Deal Structuring** (4 minutes)
- Understanding deal structures
- Comparing alternatives
- Risk analysis charts

**Loan Servicing** (3 minutes)
- Activating loans
- Posting payments
- Viewing schedules

**Document Management** (2 minutes)
- Uploading documents
- Requesting signatures
- Tracking status

---

Last Updated: March 12, 2026
