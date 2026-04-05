# Mortgage Automator - User Types & Login Guide

**Last Updated:** April 3, 2026  
**Platform:** Lend Automate - Private Lending Platform  
**Authentication Method:** Manus OAuth

---

## Overview

The Mortgage Automator platform supports multiple user types across different organizational roles and access levels. Users authenticate through the Manus OAuth system, which handles secure login and session management.

---

## User Roles & Access Levels

### 1. **Super Admin** (Platform-Level)
**Role Code:** `super_admin`  
**Access Level:** CRITICAL  
**Scope:** Entire platform across all tenants

#### Capabilities
- Access to Super Admin dashboard
- Tenant management (create, suspend, activate)
- User management across all tenants
- Platform configuration
- Subscription and billing management
- System job monitoring
- Audit log access
- Feature flag management
- Platform-wide analytics and reporting

#### Seeded Super Admin Users
| User ID | Name | Email | Tenant | Status |
|---------|------|-------|--------|--------|
| 4 | Vivek Ghai (Owner) | vivghai@gmail.com | Vivek Ghai Capital (1) | Active |
| 30001 | Platform Admin | admin@lendautomate.com | System | Active |

#### How to Access Super Admin
1. Navigate to: `https://app.lendautomate.com/login`
2. Click "Login with Manus"
3. Authenticate with Manus credentials
4. If assigned super_admin role, you'll see "Super Admin" option in sidebar
5. Click "Super Admin" → "Tenant Directory" to manage all tenants

---

### 2. **Admin** (Tenant-Level)
**Role Code:** `admin`  
**Access Level:** HIGH  
**Scope:** Single tenant organization

#### Capabilities
- Full access to all modules within tenant
- User management (create, edit, deactivate users)
- Role and permission management
- Tenant configuration and branding
- Audit logs and compliance reporting
- Subscription and billing for tenant
- Feature flag management for tenant
- All operational modules (Deals, Loans, Collections, etc.)

#### Seeded Admin Users (by Tenant)

| Tenant | Admin Name | Email | Status |
|--------|-----------|-------|--------|
| Vivek Ghai Capital (1) | Vivek Ghai | vivghai@gmail.com | Active |
| Meridian Private Lending (2) | Meridian Admin | admin@meridian.com | Active |
| Apex Bridge Finance (3) | Apex Admin | admin@apexbridge.com | Active |
| Summit Capital Group (4) | Summit Admin | admin@summitcap.com | Active |
| Alpha Mortgage Solutions (5) | Alpha Admin | admin@alphamort.com | Suspended |

#### How to Access as Admin
1. Navigate to: `https://app.lendautomate.com/login`
2. Click "Login with Manus"
3. Authenticate with your Manus credentials
4. You'll be directed to your tenant's dashboard
5. Click your profile icon (top-right) → "Admin Settings" to access admin features

---

### 3. **User** (Operational Staff)
**Role Code:** `user`  
**Access Level:** MEDIUM  
**Scope:** Single tenant, role-based permissions

#### Capabilities (Varies by Custom Role)
- Deal management (view, create, edit deals)
- Loan servicing (view, manage loans)
- Lead management (view, qualify, convert leads)
- Collections management (view, manage cases)
- Investor relations (view, manage capital calls)
- Document management
- Task management
- Analytics and reporting (limited)
- Notifications and communications

#### Typical User Roles
| Role | Responsibilities | Modules |
|------|------------------|---------|
| **Loan Officer (LO)** | Lead qualification, deal creation, borrower communication | Leads, Deals, Tasks, Investor Portal |
| **Underwriter (UW)** | Deal underwriting, credit analysis, condition satisfaction | Deals, Credit Bureau, Underwriting, Documents |
| **Collections Agent** | Delinquent account management, payment plans, activity logging | Collections, Loans, Tasks, Communications |
| **Operations Manager** | Workflow oversight, reporting, compliance | Dashboard, Reports, Audit Logs, Automation |
| **Investor Relations** | Capital calls, investor communications, fund management | Funds, Investors, Capital Calls, Syndication |
| **Compliance Officer** | HMDA reporting, disclosures, regulatory compliance | HMDA, Disclosures, Tax Forms, Audit Logs |
| **Accountant** | Payment processing, reconciliation, financial reporting | Payments, Draws, Escrow, QB Integration |
| **Support Staff** | Help desk, borrower support, general inquiries | Support Inbox, Borrower Portal, Help System |

#### Seeded Demo Users (Tenant 1: Vivek Ghai Capital)

| User ID | Name | Email | Role | Responsibilities |
|---------|------|-------|------|------------------|
| 100 | Michael Torres | m.torres@example.com | Loan Officer | Lead qualification, deal origination |
| 101 | Sarah Nguyen | s.nguyen@example.com | Underwriter | Deal underwriting, credit analysis |
| 102 | David Patel | d.patel@example.com | Collections Agent | Collections management, payment plans |
| 103 | Lisa Chen | l.chen@example.com | Operations Manager | Workflow oversight, reporting |
| 104 | Robert Williams | r.williams@example.com | Investor Relations | Capital calls, investor communications |

#### How to Access as User
1. Navigate to: `https://app.lendautomate.com/login`
2. Click "Login with Manus"
3. Authenticate with your Manus credentials
4. You'll be directed to the Dashboard
5. Use sidebar navigation to access modules based on your role permissions

---

## Tenant Organizations (Multi-Tenant Setup)

The platform supports multiple independent lending organizations. Each tenant has its own users, data, and configuration.

### Seeded Tenants

| Tenant ID | Name | Subdomain | Status | Country | Currency | Subscription |
|-----------|------|-----------|--------|---------|----------|--------------|
| 1 | Vivek Ghai Capital | vivekghai | Active | AU | AUD | Enterprise |
| 2 | Meridian Private Lending | meridian | Active | AU | AUD | Professional |
| 3 | Apex Bridge Finance | apexbridge | Trial | AU | AUD | Starter |
| 4 | Summit Capital Group | summitcap | Active | AU | AUD | Professional |
| 5 | Alpha Mortgage Solutions | alphamort | Suspended | AU | AUD | Starter |

### Accessing Different Tenants

**For Super Admin:**
1. Go to Super Admin → Tenant Directory
2. Click on tenant name to view/manage
3. Click "Login as Tenant Admin" to switch context

**For Tenant Users:**
- Users are automatically scoped to their assigned tenant
- Cannot access other tenants' data
- Tenant switching requires logout and re-login with different credentials

---

## Portal Access Points

### Main Platform
- **URL:** `https://app.lendautomate.com`
- **Users:** All internal staff (Admins, Loan Officers, Underwriters, etc.)
- **Authentication:** Manus OAuth
- **Features:** Full operational platform

### Borrower Portal
- **URL:** `https://app.lendautomate.com/borrower-portal`
- **Users:** Loan borrowers
- **Authentication:** Manus OAuth (borrower account)
- **Features:** Loan information, payment setup, document access, messaging

### Investor Portal
- **URL:** `https://app.lendautomate.com/investor-portal`
- **Users:** Fund investors
- **Authentication:** Manus OAuth (investor account)
- **Features:** Fund performance, capital calls, distributions, documents

### Broker Portal
- **URL:** `https://app.lendautomate.com/broker-portal`
- **Users:** Loan brokers
- **Authentication:** Manus OAuth (broker account)
- **Features:** Deal submissions, commission tracking, borrower access

---

## Login Process

### Step-by-Step Login Flow

1. **Navigate to Login Page**
   - Go to `https://app.lendautomate.com/login`
   - Or `https://app.lendautomate.com/borrower-portal` for borrower access
   - Or `https://app.lendautomate.com/investor-portal` for investor access

2. **Click "Login with Manus"**
   - This redirects to Manus OAuth provider
   - Manus handles credential verification

3. **Enter Manus Credentials**
   - Email address
   - Password
   - Multi-factor authentication (if enabled)

4. **Authorize Application**
   - Manus asks for permission to share user info
   - Click "Authorize" to proceed

5. **Redirected to Dashboard**
   - System checks user role and permissions
   - Displays appropriate dashboard and navigation
   - Session cookie is set for future requests

### Session Management

- **Session Duration:** 480 minutes (8 hours) by default
- **Idle Timeout:** Automatic logout after inactivity
- **Remember Me:** Optional persistent login (30 days)
- **Logout:** Click profile icon → "Logout"

---

## Account Creation & User Invitations

### For Admins: Inviting New Users

1. Go to **Admin Settings** → **Users**
2. Click **"Invite User"** button
3. Enter user details:
   - Email address
   - Full name
   - Role (Loan Officer, Underwriter, etc.)
   - Permissions/access level
4. Click **"Send Invitation"**
5. User receives email with invitation link
6. User clicks link and authenticates with Manus
7. Account is created and linked to tenant

### For Super Admins: Creating New Tenants

1. Go to **Super Admin** → **Tenant Directory**
2. Click **"Create New Tenant"**
3. Enter tenant details:
   - Organization name
   - Subdomain
   - Country
   - Currency
   - Admin email
4. Click **"Create"**
5. Tenant is created with admin user
6. Admin receives welcome email with setup instructions

---

## Feature Access by User Type

### Deal Management Module
| Feature | Super Admin | Tenant Admin | Loan Officer | Underwriter | Collections | Operations |
|---------|------------|-------------|--------------|-------------|------------|-----------|
| View Deals | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Create Deal | ✓ | ✓ | ✓ | ✗ | ✗ | ✗ |
| Edit Deal | ✓ | ✓ | ✓ | ✓ | ✗ | ✗ |
| Approve Deal | ✓ | ✓ | ✗ | ✓ | ✗ | ✗ |
| Fund Deal | ✓ | ✓ | ✗ | ✗ | ✗ | ✓ |
| Export Deals | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |

### Loan Servicing Module
| Feature | Super Admin | Tenant Admin | Loan Officer | Underwriter | Collections | Operations |
|---------|------------|-------------|--------------|-------------|------------|-----------|
| View Loans | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Record Payment | ✓ | ✓ | ✗ | ✗ | ✓ | ✓ |
| Create Modification | ✓ | ✓ | ✓ | ✓ | ✓ | ✗ |
| Approve Modification | ✓ | ✓ | ✗ | ✓ | ✗ | ✗ |
| View Collections | ✓ | ✓ | ✗ | ✗ | ✓ | ✓ |
| Manage Collections | ✓ | ✓ | ✗ | ✗ | ✓ | ✗ |

### Investor Relations Module
| Feature | Super Admin | Tenant Admin | Investor Relations | Operations |
|---------|------------|-------------|-------------------|-----------|
| View Funds | ✓ | ✓ | ✓ | ✓ |
| Create Fund | ✓ | ✓ | ✗ | ✗ |
| Manage Investors | ✓ | ✓ | ✓ | ✗ |
| Create Capital Call | ✓ | ✓ | ✓ | ✗ |
| View Capital Call Responses | ✓ | ✓ | ✓ | ✓ |
| Process Capital Call Payments | ✓ | ✓ | ✗ | ✓ |

### Admin & Compliance Module
| Feature | Super Admin | Tenant Admin | Compliance Officer | Operations |
|---------|------------|-------------|-------------------|-----------|
| View Audit Logs | ✓ | ✓ | ✓ | ✓ |
| Export Audit Logs | ✓ | ✓ | ✓ | ✗ |
| View HMDA Reports | ✓ | ✓ | ✓ | ✓ |
| Generate HMDA Export | ✓ | ✓ | ✓ | ✗ |
| Manage Users | ✓ | ✓ | ✗ | ✗ |
| Manage Roles | ✓ | ✓ | ✗ | ✗ |
| View Platform Config | ✓ | ✗ | ✗ | ✗ |

---

## Testing User Scenarios

### Scenario 1: Complete Deal Lifecycle
**Users Needed:** Loan Officer, Underwriter, Operations Manager

**Flow:**
1. **Loan Officer** creates new deal from lead
2. **Underwriter** reviews and approves deal
3. **Operations Manager** funds deal
4. **Loan Officer** monitors deal progress

**Test Users:**
- Loan Officer: michael.torres@example.com
- Underwriter: sarah.nguyen@example.com
- Operations Manager: lisa.chen@example.com

### Scenario 2: Collections Management
**Users Needed:** Collections Agent, Operations Manager

**Flow:**
1. **Collections Agent** views delinquent loans
2. **Collections Agent** creates collection case
3. **Collections Agent** logs activities and payment plans
4. **Operations Manager** monitors collections metrics

**Test Users:**
- Collections Agent: david.patel@example.com
- Operations Manager: lisa.chen@example.com

### Scenario 3: Investor Relations
**Users Needed:** Investor Relations Manager, Operations Manager

**Flow:**
1. **Investor Relations** creates capital call
2. **Investor Relations** sends notifications to investors
3. Investors respond via Investor Portal
4. **Operations Manager** processes payments

**Test Users:**
- Investor Relations: robert.williams@example.com
- Operations Manager: lisa.chen@example.com

### Scenario 4: Compliance & Reporting
**Users Needed:** Compliance Officer, Admin

**Flow:**
1. **Compliance Officer** generates HMDA report
2. **Compliance Officer** reviews audit logs
3. **Admin** approves compliance report
4. **Admin** exports for regulatory submission

**Test Users:**
- Compliance Officer: (Create custom user with compliance role)
- Admin: vivghai@gmail.com

---

## Troubleshooting Login Issues

### Issue: "Invalid Credentials"
**Cause:** Incorrect Manus password  
**Solution:** 
1. Click "Forgot Password" on Manus login page
2. Enter email address
3. Follow password reset link in email
4. Set new password
5. Try login again

### Issue: "User Not Found"
**Cause:** Account hasn't been created or invited yet  
**Solution:**
1. Contact your Tenant Admin
2. Request user invitation
3. Check email for invitation link
4. Complete account setup

### Issue: "Access Denied"
**Cause:** User role lacks permissions for requested feature  
**Solution:**
1. Contact your Tenant Admin
2. Request role upgrade or permission change
3. Admin updates your role in Users settings
4. Logout and login again to refresh permissions

### Issue: "Session Expired"
**Cause:** Idle timeout or session invalidation  
**Solution:**
1. Click "Login" button
2. Re-authenticate with Manus
3. Session will be restored

### Issue: "Cannot Access Other Tenant"
**Cause:** Multi-tenant isolation - users are scoped to single tenant  
**Solution:**
1. Logout completely
2. Login with credentials for other tenant
3. Or request Super Admin to grant cross-tenant access (if needed)

---

## Security Best Practices

### For All Users
- ✓ Never share your login credentials
- ✓ Use strong, unique passwords
- ✓ Enable multi-factor authentication (if available)
- ✓ Logout when leaving your computer
- ✓ Use HTTPS only (never HTTP)
- ✓ Clear browser cache after logout
- ✓ Report suspicious activity to admins

### For Admins
- ✓ Regularly review user access logs
- ✓ Deactivate unused accounts promptly
- ✓ Audit role assignments quarterly
- ✓ Use strong passwords for admin accounts
- ✓ Enable MFA for all admin accounts
- ✓ Monitor failed login attempts
- ✓ Document user access changes

### For Super Admins
- ✓ Maintain separate super admin account (not for daily use)
- ✓ Use hardware security key for authentication
- ✓ Review platform audit logs weekly
- ✓ Monitor tenant activity and usage
- ✓ Backup and test disaster recovery
- ✓ Maintain change logs for platform config
- ✓ Conduct security audits quarterly

---

## API Access & Integrations

### For Developers: API Authentication
- **Method:** Bearer token (JWT)
- **Endpoint:** `https://api.lendautomate.com/v1`
- **Header:** `Authorization: Bearer {token}`
- **Token Generation:** Via Admin Settings → API Keys

### Third-Party Integrations
- **Stripe:** Payment processing
- **Plaid:** Bank account linking
- **QuickBooks:** Accounting integration
- **DocuSign:** E-signature
- **Twilio:** SMS notifications
- **Resend:** Email delivery

---

## Support & Help

### Getting Help
1. **In-App Help:** Click "?" icon in top-right corner
2. **Help Videos:** Admin → Help Videos section
3. **Help Search:** Use search bar to find articles
4. **Contact Support:** Support Inbox or support@lendautomate.com
5. **Documentation:** Full docs at docs.lendautomate.com

### Reporting Issues
1. Describe the issue and steps to reproduce
2. Include screenshots if applicable
3. Note your user role and tenant
4. Submit via Support Inbox or email
5. Support team will respond within 24 hours

---

## Summary

| User Type | Access Level | Scope | Primary Modules | Login URL |
|-----------|--------------|-------|-----------------|-----------|
| **Super Admin** | Critical | Platform | Tenant Mgmt, Users, Config | app.lendautomate.com |
| **Tenant Admin** | High | Single Tenant | All modules + Admin | app.lendautomate.com |
| **Loan Officer** | Medium | Tenant | Deals, Leads, Tasks | app.lendautomate.com |
| **Underwriter** | Medium | Tenant | Deals, Credit, Underwriting | app.lendautomate.com |
| **Collections Agent** | Medium | Tenant | Collections, Loans | app.lendautomate.com |
| **Investor Relations** | Medium | Tenant | Funds, Investors, Capital Calls | app.lendautomate.com |
| **Borrower** | Low | Own Loan | Loan Info, Payments, Docs | app.lendautomate.com/borrower-portal |
| **Investor** | Low | Own Fund | Fund Info, Capital Calls, Distributions | app.lendautomate.com/investor-portal |
| **Broker** | Low | Submissions | Deal Submissions, Commission | app.lendautomate.com/broker-portal |

---

## Next Steps

1. **Choose Your User Type** - Select the role that matches your responsibilities
2. **Request Credentials** - Contact your Tenant Admin for login details
3. **Complete Login** - Follow the login process above
4. **Review Permissions** - Check which modules you can access
5. **Explore Features** - Use the sidebar to navigate available features
6. **Watch Tutorials** - View help videos for your role
7. **Contact Support** - Reach out if you have questions

---

**Document Version:** 1.0  
**Last Updated:** April 3, 2026  
**Maintained By:** Lend Automate Support Team
