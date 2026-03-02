# LendAutomate v1.0 - User Guide

**Document Version:** 1.0  
**Release Date:** March 2, 2026  
**Status:** Final  
**Prepared By:** Product Team

---

## Table of Contents

1. Getting Started
2. User Roles & Permissions
3. Lead Management
4. Deal Origination
5. Underwriting
6. Fund Management
7. Investor Portal
8. Notifications & Preferences
9. Admin Functions
10. Troubleshooting

---

## 1. Getting Started

### 1.1 Accessing LendAutomate

LendAutomate is accessed through a web browser at your organization's custom domain:

```
https://yourcompany.lendautomate.com
```

### 1.2 Logging In

1. Navigate to the login page
2. Enter your email address
3. Enter your password
4. Click "Sign In"
5. You will be redirected to your dashboard

**Forgot Password?** Click "Forgot Password" on the login page and follow the email instructions to reset your password.

### 1.3 Your Dashboard

After logging in, you'll see your personalized dashboard based on your role:

- **Loan Officers:** Lead and deal pipeline
- **Underwriters:** Deals awaiting review
- **Fund Managers:** Fund performance and investor updates
- **Investors:** Portfolio summary and fund details
- **Admins:** System overview and management tools

### 1.4 Navigation

The main navigation menu is located on the left side of the screen. Click the menu icon (☰) to expand/collapse it. Key sections include:

- **Dashboard:** Your personalized overview
- **Leads:** Lead management and pipeline
- **Deals:** Deal origination and tracking
- **Funds:** Fund management (for fund managers)
- **Portfolio:** Investment portfolio (for investors)
- **Settings:** User preferences and account settings
- **Admin:** System administration (for admins)

---

## 2. User Roles & Permissions

LendAutomate supports 10 different user roles, each with specific permissions:

### 2.1 Loan Officer
**Responsibilities:** Sourcing and qualifying leads, converting to deals

**Permissions:**
- Create and manage leads
- View lead pipeline
- Convert leads to deals
- Manage assigned deals
- Add notes and activities to leads
- View fund performance

### 2.2 Underwriter
**Responsibilities:** Reviewing deals and making approval decisions

**Permissions:**
- View assigned deals
- Review underwriting documents
- Add underwriting conditions
- Approve or deny deals
- Manage conditions
- View deal history

### 2.3 Fund Manager
**Responsibilities:** Managing funds and investor relationships

**Permissions:**
- Create and manage funds
- Add investors to funds
- View fund performance
- Generate fund reports
- Manage fund documents
- View all deals in fund

### 2.4 Investor
**Responsibilities:** Monitoring investments and receiving updates

**Permissions:**
- View invested funds
- View portfolio performance
- Receive notifications
- Download fund documents
- Manage notification preferences
- View distribution history

### 2.5 Admin
**Responsibilities:** System administration and configuration

**Permissions:**
- Manage users and roles
- Configure system settings
- View audit logs
- Manage fund products
- View analytics
- Generate reports

---

## 3. Lead Management

### 3.1 Creating a New Lead

1. Click **Leads** in the main navigation
2. Click **+ New Lead** button
3. Fill in the lead form:
   - **Borrower Name:** Full name of borrower
   - **Email:** Borrower email address
   - **Phone:** Borrower phone number
   - **Loan Amount:** Requested loan amount
   - **Loan Type:** Select from Bridge, Construction, Rehab, Commercial
   - **Property Type:** Type of property (Single Family, Multi-Family, Commercial, etc.)
   - **Property Address:** Full property address
   - **Source:** How you found this lead
4. Click **Create Lead**
5. The lead will be created in "New" status

### 3.2 Viewing Lead Details

1. Click **Leads** in the main navigation
2. Click on a lead name to view details
3. The lead detail page shows:
   - **Borrower Information:** Contact details and loan request
   - **Activity Timeline:** All interactions with the lead
   - **Notes:** Internal notes and comments
   - **Status:** Current lead status
   - **Assigned To:** Which loan officer is managing this lead

### 3.3 Updating Lead Information

1. Open a lead detail page
2. Click **Edit** button
3. Update the fields you want to change
4. Click **Save Changes**
5. Changes are recorded in the activity timeline

### 3.4 Adding Notes to a Lead

1. Open a lead detail page
2. Scroll to the **Notes** section
3. Click **+ Add Note**
4. Type your note content
5. Click **Save Note**
6. Check **Pin to Top** if this is an important note

### 3.5 Changing Lead Status

1. Open a lead detail page
2. Click the **Status** dropdown
3. Select the new status:
   - **New:** Newly created lead
   - **Qualified:** Lead meets lending criteria
   - **Disqualified:** Lead does not meet criteria
   - **Converted:** Lead converted to deal
4. Click **Update Status**
5. Status change is recorded in activity timeline

### 3.6 Filtering & Searching Leads

1. Click **Leads** in the main navigation
2. Use the filter options:
   - **Status Filter:** Filter by lead status
   - **Assigned To:** Filter by assigned officer
   - **Search:** Search by name, email, or phone
3. Results update automatically
4. Click **Export** to download leads as CSV

### 3.7 Converting Lead to Deal

1. Open a qualified lead detail page
2. Click **Convert to Deal** button
3. Fill in additional deal information:
   - **Loan Amount:** Confirmed loan amount
   - **Loan Term:** Loan duration in months
   - **Interest Rate:** Proposed interest rate
4. Click **Create Deal**
5. Lead status changes to "Converted"
6. New deal is created and assigned to underwriter

---

## 4. Deal Origination

### 4.1 Creating a Deal

Deals can be created from leads or manually:

**From a Lead:**
1. Open a qualified lead
2. Click **Convert to Deal**
3. Follow the conversion process

**Manually:**
1. Click **Deals** in the main navigation
2. Click **+ New Deal** button
3. Fill in the deal form with borrower and loan details
4. Click **Create Deal**

### 4.2 Viewing Deal Pipeline

1. Click **Deals** in the main navigation
2. View deals in the pipeline organized by status:
   - **Submitted:** New deals awaiting underwriting
   - **Under Review:** Deals being underwritten
   - **Approved:** Deals approved for funding
   - **Funded:** Deals that have been funded
   - **Closed:** Completed deals

### 4.3 Managing Deal Documents

1. Open a deal detail page
2. Scroll to **Documents** section
3. Click **+ Upload Document** to add files
4. Select file from your computer
5. Document is uploaded and stored securely
6. Click document name to download

### 4.4 Tracking Deal Status

1. Open a deal detail page
2. Click **Status** dropdown
3. Select new status
4. Status change is recorded in activity timeline
5. Relevant parties are notified of status change

### 4.5 Viewing Deal Metrics

1. Click **Deals** in the main navigation
2. View summary metrics:
   - Total deals in pipeline
   - Average deal size
   - Average processing time
   - Approval rate

---

## 5. Underwriting

### 5.1 Underwriting Dashboard

1. Click **Dashboard** in the main navigation
2. View deals assigned to you for underwriting
3. Click on a deal to open underwriting review interface

### 5.2 Reviewing a Deal

1. Open a deal assigned to you
2. Review sections:
   - **Borrower Information:** Credit score, income, employment
   - **Loan Details:** Amount, term, rate, purpose
   - **Property Information:** Address, type, value, liens
   - **Documents:** Review uploaded documents
3. Check off items in the underwriting checklist
4. Add conditions if needed

### 5.3 Adding Underwriting Conditions

1. Open a deal for underwriting
2. Click **+ Add Condition** button
3. Select condition type:
   - **Document:** Request additional document
   - **Verification:** Verify information
   - **Appraisal:** Order property appraisal
   - **Insurance:** Obtain insurance quote
   - **Other:** Custom condition
4. Enter condition description
5. Set deadline for condition
6. Click **Add Condition**
7. Loan officer is notified of condition

### 5.4 Approving a Deal

1. Open a deal for underwriting
2. Review all information and conditions
3. Click **Approve Deal** button
4. Enter approval comments
5. Click **Confirm Approval**
6. Deal status changes to "Approved"
7. Loan officer and fund manager are notified

### 5.5 Denying a Deal

1. Open a deal for underwriting
2. Click **Deny Deal** button
3. Enter detailed denial reason
4. Click **Confirm Denial**
5. Deal status changes to "Denied"
6. Loan officer is notified with reason

---

## 6. Fund Management

### 6.1 Creating a Fund

1. Click **Funds** in the main navigation
2. Click **+ New Fund** button
3. Fill in fund details:
   - **Fund Name:** Name of the fund
   - **Target Amount:** Total capital target
   - **Description:** Fund strategy and objectives
   - **Manager:** Select fund manager
4. Click **Create Fund**
5. Fund is created in "Formation" status

### 6.2 Viewing Fund Details

1. Click **Funds** in the main navigation
2. Click on a fund name
3. Fund detail page shows:
   - **Fund Metrics:** Target, committed, funded, deployed amounts
   - **Performance:** IRR, MOIC, distributions
   - **Investors:** List of fund investors
   - **Deals:** Deals in fund portfolio
   - **Documents:** Fund documents (PPM, LPA, statements)

### 6.3 Adding Investors to a Fund

1. Open a fund detail page
2. Click **+ Add Investor** button
3. Select investor from list or create new
4. Enter commitment amount
5. Click **Add Investor**
6. Investor is added to fund with "Committed" status
7. Investor receives notification

### 6.4 Uploading Fund Documents

1. Open a fund detail page
2. Click **Documents** section
3. Click **+ Upload Document**
4. Select document type (PPM, LPA, Statement, etc.)
5. Upload file from computer
6. Document is stored and accessible to investors

### 6.5 Viewing Fund Performance

1. Open a fund detail page
2. View performance metrics:
   - **IRR:** Internal rate of return
   - **MOIC:** Multiple on invested capital
   - **Distributions:** Total distributions to investors
   - **NAV:** Net asset value
3. Click **Performance Chart** to view trends over time

---

## 7. Investor Portal

### 7.1 Accessing Your Portfolio

1. Log in to LendAutomate
2. Click **Portfolio** in the main navigation
3. View your portfolio summary:
   - **Total Committed:** Total capital committed
   - **Total Funded:** Capital that has been deployed
   - **Total Value:** Current value of investments
   - **Total Return:** Realized and unrealized gains

### 7.2 Viewing Fund Details

1. Click **Portfolio** in the main navigation
2. Click on a fund to view details
3. Fund detail page shows:
   - **Fund Information:** Manager, strategy, inception date
   - **Performance:** Current return, IRR, MOIC
   - **Deals:** Deals in fund portfolio
   - **Distributions:** Distribution history
   - **Documents:** Fund documents to download

### 7.3 Downloading Fund Documents

1. Open a fund detail page
2. Click **Documents** section
3. Click document name to download
4. Documents include: PPM, LPA, monthly statements, annual reports

### 7.4 Snooping Fund Alerts

1. Open a fund detail page
2. Click **Snooze Alerts** dropdown
3. Select snooze duration:
   - **7 Days:** Snooze for 7 days
   - **30 Days:** Snooze for 30 days
   - **Custom:** Select custom end date
4. Click **Snooze**
5. Alerts are paused until snooze period ends
6. Click **Resume Alerts** to resume immediately

### 7.5 Snoozing All Funds

1. Click **Portfolio** in the main navigation
2. Click **Snooze All Funds** dropdown at top
3. Select duration (7 days or 30 days)
4. Click **Snooze All**
5. All fund alerts are snoozed
6. Status indicator shows "All snoozed until [date]"

---

## 8. Notifications & Preferences

### 8.1 Viewing Notifications

1. Click the **Notification Bell** icon in the top right
2. View recent notifications
3. Click notification to view details
4. Click **Mark as Read** to mark notification as read
5. Click **Delete** to remove notification

### 8.2 Notification Center

1. Click **Notifications** in the main navigation
2. View all notifications with filters:
   - **Unread:** Show only unread notifications
   - **Type:** Filter by notification type
   - **Date:** Filter by date range
3. Click notification to view details

### 8.3 Updating Notification Preferences

1. Click **Settings** in the main navigation
2. Click **Notification Preferences**
3. Configure preferences:
   - **Email Notifications:** Enable/disable email alerts
   - **Digest Email:** Select frequency (daily, weekly, none)
   - **Push Notifications:** Enable/disable in-app notifications
   - **Sound Alerts:** Enable/disable notification sounds
4. Click **Save Preferences**

### 8.4 Managing Fund-Specific Preferences

1. Click **Portfolio** in the main navigation
2. Click on a fund
3. Click **Notification Settings** button
4. Configure per-fund preferences:
   - **Frequency:** Real-time, daily digest, weekly digest, none
   - **Sound:** Enable/disable sound for this fund
   - **Email:** Enable/disable email for this fund
5. Click **Save Settings**

### 8.5 Testing Notification Sound

1. Click **Settings** in the main navigation
2. Click **Notification Preferences**
3. Scroll to **Sound Settings**
4. Click **Test Sound** button
5. Sample notification sound plays
6. Select different sound options to test

---

## 9. Admin Functions

### 9.1 User Management

1. Click **Admin** in the main navigation
2. Click **Users** tab
3. View all users in your organization
4. Click **+ Add User** to create new user
5. Fill in user details:
   - **Email:** User email address
   - **Name:** Full name
   - **Role:** Select user role
   - **Department:** User department
6. Click **Create User**
7. User receives invitation email

### 9.2 Managing User Roles

1. Click **Admin** in the main navigation
2. Click **Users** tab
3. Click on a user to edit
4. Click **Change Role** button
5. Select new role from dropdown
6. Click **Update Role**
7. User's permissions are updated immediately

### 9.3 Disabling User Accounts

1. Click **Admin** in the main navigation
2. Click **Users** tab
3. Click on a user to edit
4. Click **Disable Account** button
5. Confirm the action
6. User can no longer log in
7. Click **Enable Account** to reactivate

### 9.4 System Settings

1. Click **Admin** in the main navigation
2. Click **Settings** tab
3. Configure system settings:
   - **Organization Name:** Your company name
   - **Logo:** Upload company logo
   - **Email Settings:** Configure email sender
   - **Loan Products:** Manage loan types and rates
   - **Fee Configuration:** Set up fees

### 9.5 Viewing Audit Logs

1. Click **Admin** in the main navigation
2. Click **Audit Logs** tab
3. View all system changes:
   - **User:** Who made the change
   - **Action:** What was changed
   - **Entity:** What was changed
   - **Date/Time:** When the change occurred
4. Click **Filter** to search logs
5. Click **Export** to download logs as CSV

### 9.6 Email Analytics Dashboard

1. Click **Admin** in the main navigation
2. Click **Email Analytics** tab
3. View email campaign metrics:
   - **Summary Cards:** Total sent, bounce rate, open rate, click rate
   - **Delivery Trend Chart:** Email volume over time
   - **Campaign Type Distribution:** Breakdown by campaign type
   - **Campaigns Table:** List of all campaigns with metrics
4. Use date range picker to filter by time period
5. Click **Export CSV** to download campaign data

---

## 10. Troubleshooting

### 10.1 Can't Log In

**Problem:** I forgot my password

**Solution:**
1. Click **Forgot Password** on login page
2. Enter your email address
3. Check your email for password reset link
4. Click link and enter new password
5. Log in with new password

**Problem:** Account is locked

**Solution:**
1. After 5 failed login attempts, account is locked for 15 minutes
2. Wait 15 minutes and try again
3. Contact admin if you need immediate access

### 10.2 Permission Errors

**Problem:** I can't access a feature

**Solution:**
1. Check your user role (click your profile icon)
2. The feature may require a different role
3. Contact your admin to request role change
4. Admin can update your role in User Management

### 10.3 Document Upload Issues

**Problem:** Document won't upload

**Solution:**
1. Check file size (max 50MB)
2. Check file format (PDF, DOC, DOCX, XLS, XLSX, JPG, PNG)
3. Try uploading again
4. Clear browser cache and try again
5. Contact support if issue persists

### 10.4 Notification Issues

**Problem:** I'm not receiving notifications

**Solution:**
1. Check notification preferences (Settings → Notifications)
2. Ensure notifications are enabled
3. Check email spam folder for digest emails
4. Verify browser allows notifications (if using push)
5. Contact support if issue persists

### 10.5 Performance Issues

**Problem:** Application is slow

**Solution:**
1. Clear browser cache (Ctrl+Shift+Delete)
2. Close unnecessary browser tabs
3. Try using a different browser
4. Check your internet connection
5. Contact support if issue persists

### 10.6 Contact Support

For technical issues not covered in this guide:

1. Click **Help** in the main navigation
2. Click **Contact Support**
3. Describe your issue
4. Submit your request
5. Support team will respond within 24 hours

---

## 11. Document Control

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | Mar 2, 2026 | Product Team | Initial release |

---

**End of User Guide**
