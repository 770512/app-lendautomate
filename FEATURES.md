# Mortgage Automator - Feature Documentation

**Version:** 1.0.0  
**Last Updated:** March 4, 2026

---

## 📋 Table of Contents

1. [Core Lending Features](#core-lending-features)
2. [Approval Performance Suite](#approval-performance-suite)
3. [Portal Features](#portal-features)
4. [Integration Features](#integration-features)
5. [Analytics & Reporting](#analytics--reporting)

---

## 🏦 Core Lending Features

### Lead Management

**Purpose:** Capture and qualify mortgage leads

**Key Features:**
- Lead intake form with 4-step wizard
- Automatic LTV calculation
- Lead assignment to loan officers
- Activity logging (calls, emails, meetings)
- Note-taking with pinning
- Lead status tracking (new, qualified, approved, rejected, converted)
- Lead source tracking (referral, website, broker, etc.)
- Priority assignment (low, medium, high, urgent)

**User Roles:**
- Loan Officer - Can create, view, and manage leads
- Loan Manager - Can view team leads and reassign
- Admin - Full access to all leads

**Workflow:**
```
New Lead → Qualification → Approval → Deal Conversion
```

**Database Tables:**
- `leads` - Lead records
- `lead_activities` - Activity log
- `lead_notes` - Notes and comments

---

### Deal Origination

**Purpose:** Manage loan deals through underwriting and approval

**Key Features:**
- Deal creation from qualified leads
- Loan term sheet management
- Support for 4 loan products (Bridge, Construction, Rehab, Commercial)
- Conditions tracking (PTD, PTC, PTP)
- Document checklist with status management
- Deal timeline with activity audit trail
- Stage-based workflow (Intake → Underwriting → Approval → Funding)
- Automatic loan number generation (LN-YEAR-TENANT-RANDOM)

**Loan Products:**
1. **Bridge Loans** - Short-term bridge financing
   - Typical Term: 6-24 months
   - LTV: 60-80%
   - Interest Rate: 7-10%

2. **Construction Loans** - New construction financing
   - Typical Term: 12-36 months
   - LTV: 60-75%
   - Interest Rate: 6-9%

3. **Rehab Loans** - Property renovation financing
   - Typical Term: 6-24 months
   - LTV: 65-80%
   - Interest Rate: 7-10%

4. **Commercial Loans** - Commercial property financing
   - Typical Term: 24-60 months
   - LTV: 60-75%
   - Interest Rate: 5-8%

**Conditions Types:**
- **PTD** (Prior to Delivery) - Conditions before loan closing
- **PTC** (Prior to Closing) - Conditions before closing
- **PTP** (Prior to Payout) - Conditions before payout

**Document Types:**
- Income Verification (Pay Stubs, Tax Returns)
- Asset Verification (Bank Statements, Investment Accounts)
- Credit Report
- Appraisal
- Title Report
- Insurance
- Other

**Deal Stages:**
1. **Intake** - Initial deal creation
2. **Underwriting** - Underwriter review and conditions
3. **Approval** - Final approval decision
4. **Funding** - Loan funding
5. **Funded** - Loan funded and active

**Database Tables:**
- `deals` - Deal records
- `deal_conditions` - Conditions tracking
- `deal_documents` - Document management
- `deal_timeline` - Activity timeline
- `deal_notes` - Deal notes

---

### Loan Servicing

**Purpose:** Manage loan payments, schedules, and accounting

**Key Features:**
- Loan activation with automatic schedule generation
- Payment posting with full allocation logic
- Amortization schedule (Interest-Only and Fully Amortizing)
- Double-entry ledger accounting
- Interest accrual calculation
- Late fee and NSF fee assessment
- Payoff quote calculation
- Monthly statement generation
- Payment reversal capability
- Fee management (waive, assess)

**Payment Allocation Waterfall:**
1. Late fees
2. NSF fees
3. Interest accrual
4. Interest due
5. Principal due

**Schedule Types:**
1. **Interest-Only (IO)**
   - Monthly payment = Principal × Annual Rate / 12
   - Principal due at maturity
   - Example: $500K @ 8.5% for 24 months = $3,541.67/month

2. **Fully Amortizing**
   - Monthly payment = P × [r(1+r)^n] / [(1+r)^n - 1]
   - Principal and interest paid over loan term
   - Example: $500K @ 8.5% for 24 months = $22,291.67/month

**Fee Types:**
- Late Fee - Assessed when payment is overdue
- NSF Fee - Assessed for returned payments
- Prepayment Penalty - Optional prepayment fee
- Origination Fee - Upfront loan fee

**Database Tables:**
- `loans` - Loan records
- `loan_schedule` - Amortization schedule
- `payment_transactions` - Payment records
- `payment_ledger` - Double-entry ledger
- `loan_fees` - Fee records
- `reserves` - Reserve accounts

---

### Fund Management

**Purpose:** Manage investor funds and capital allocation

**Key Features:**
- Fund creation and configuration
- Capital call management
- Investor allocation tracking
- Distribution processing
- Fund performance analytics
- Investor notifications

**Fund Statuses:**
- **Open** - Accepting new capital
- **Closed** - No new capital accepted
- **Liquidating** - Returning capital to investors
- **Liquidated** - Fund closed

**Capital Call Process:**
1. Fund manager creates capital call
2. Investors notified of capital requirement
3. Investors submit capital
4. Capital allocated to loans
5. Capital call closed

**Distribution Process:**
1. Loan payments received
2. Distributions calculated
3. Investors notified
4. Distributions paid
5. Distribution recorded

**Database Tables:**
- `funds` - Fund records
- `capital_calls` - Capital call records
- `distributions` - Distribution records
- `investor_allocations` - Investor allocations

---

## 🚀 Approval Performance Suite

### Feature 1: Approval Performance Leaderboards

**Purpose:** Drive healthy competition and recognize top performers

**Key Capabilities:**
- Real-time rankings by bonus earned, quality score, and approval speed
- Monthly and quarterly competition views
- Achievement badges and performance milestones
- Trend analysis showing performance trajectory
- Officer comparison metrics

**Metrics Tracked:**
1. **Bonus Earned** - Total bonus amount
2. **Quality Score** - Loan quality rating (0-100)
3. **Approval Speed** - Average approval time (days)
4. **Error Rate** - Percentage of loans with errors
5. **Customer Satisfaction** - Borrower satisfaction rating

**Achievement Badges:**
- 🏆 Top Performer - Highest bonus earned
- ⭐ Quality Champion - Highest quality score
- ⚡ Speed Demon - Fastest approval time
- 💯 Perfect Record - Zero errors
- 😊 Customer Favorite - Highest satisfaction

**Leaderboard Periods:**
- Daily - Top performers today
- Weekly - Top performers this week
- Monthly - Top performers this month
- Quarterly - Top performers this quarter
- Annual - Top performers this year

**User Interface:**
- Leaderboard dashboard with rankings
- Officer profile with detailed metrics
- Trend charts showing performance over time
- Comparison view for multiple officers
- Badge display and achievement history

**Database Tables:**
- `approval_leaderboards` - Leaderboard snapshots
- `approval_metrics` - Officer performance metrics
- `achievement_badges` - Badge assignments

---

### Feature 2: Quality Training Recommendations

**Purpose:** Provide personalized development paths based on performance gaps

**Key Capabilities:**
- Automatic detection of weakness areas
- Personalized training recommendations
- Training enrollment and completion tracking
- Impact analysis showing improvement post-training
- Recommended training resources by weakness

**Weakness Areas Detected:**
1. **Approval Speed** - Officers taking too long to approve
2. **Quality Score** - Officers with low quality ratings
3. **Error Rate** - Officers making mistakes
4. **Customer Satisfaction** - Officers with low satisfaction ratings
5. **Compliance** - Officers missing compliance requirements

**Training Recommendations:**
- Video courses
- Webinars
- Documentation
- One-on-one coaching
- Peer mentoring
- Certification programs

**Training Effectiveness Metrics:**
- Pre-training baseline score
- Post-training score
- Improvement percentage
- Time to improvement
- ROI calculation

**Training Enrollment Workflow:**
1. System generates recommendations
2. Officer reviews recommendations
3. Officer enrolls in training
4. Officer completes training
5. System tracks improvement
6. Manager reviews results

**Database Tables:**
- `training_recommendations` - Generated recommendations
- `training_enrollments` - Officer training enrollment
- `training_completion` - Training completion records
- `training_effectiveness` - Pre/post performance metrics

---

### Feature 3: Bonus Dispute Resolution

**Purpose:** Transparent bonus calculation with officer appeal capability

**Key Capabilities:**
- Officer dispute submission with detailed reasoning
- Manager review workflow with approval/rejection
- Appeal escalation process
- Complete audit trail of all disputes
- Bonus recalculation capability
- Dispute analytics and trends

**Dispute Types:**
1. **Calculation Error** - Incorrect bonus calculation
2. **Missing Bonus** - Bonus not included
3. **Incorrect Metric** - Metric value incorrect
4. **Policy Question** - Question about bonus policy
5. **Other** - Other dispute reason

**Dispute Workflow:**
1. Officer files dispute with details
2. Manager notified of dispute
3. Manager reviews dispute
4. Manager approves/rejects dispute
5. If rejected, officer can appeal
6. Appeal reviewed by higher authority
7. Final decision made
8. Bonus recalculated if needed
9. Officer notified of outcome

**Dispute Status:**
- **Submitted** - Dispute submitted, awaiting review
- **Under Review** - Manager reviewing dispute
- **Approved** - Dispute approved, bonus recalculated
- **Rejected** - Dispute rejected
- **Appealed** - Appeal submitted
- **Resolved** - Dispute resolved

**Audit Trail:**
- All comments and decisions logged
- Timestamps for all actions
- User attribution for all changes
- Bonus recalculation history
- Final decision documentation

**Database Tables:**
- `bonus_disputes` - Dispute records
- `dispute_comments` - Manager/officer comments
- `dispute_audit_trail` - Complete audit log
- `bonus_recalculations` - Recalculation records

---

### Feature 4: Approval Performance Analytics Dashboard

**Purpose:** Predictive analytics for proactive manager coaching

**Key Capabilities:**
- Predictive modeling showing officers likely to improve
- Configurable coaching intervention settings
- 90-day improvement forecasts
- Intervention impact analysis
- Trend analysis with anomaly detection
- Manager coaching recommendations

**Predictive Indicators:**
- Declining performance trend
- Specific weakness areas
- Peer comparison (below average)
- Training history
- Previous intervention success

**Coaching Interventions:**
1. **Speed Training** - Improve approval turnaround time
2. **Quality Training** - Improve loan quality
3. **Compliance Training** - Improve compliance
4. **Customer Service** - Improve customer satisfaction
5. **Mentorship** - Pair with top performer
6. **One-on-One Coaching** - Direct manager coaching

**Intervention Effectiveness:**
- Pre-intervention baseline
- Post-intervention results
- Success rate (% improvement)
- Time to improvement
- Cost-benefit analysis

**90-Day Forecast:**
- Predicted performance trajectory
- Likelihood of improvement
- Recommended interventions
- Expected ROI
- Confidence level

**Dashboard Visualizations:**
- Performance trend chart
- Peer comparison chart
- Intervention impact chart
- Forecast chart
- Heatmap of weakness areas

**Database Tables:**
- `performance_analytics` - Analytics snapshots
- `coaching_interventions` - Intervention records
- `intervention_settings` - Configuration

---

### Feature 5: Peer Learning & Mentorship Program

**Purpose:** Structured knowledge transfer between top performers and struggling officers

**Key Capabilities:**
- AI-powered mentor-mentee matching
- Session tracking with knowledge transfer scoring
- Mentorship effectiveness metrics
- ROI calculation for mentorship programs
- Feedback collection and analysis
- Mentor performance recognition

**Matching Algorithm:**
- Mentor selection based on:
  - High performance in mentee's weakness area
  - Availability and willingness
  - Compatibility factors
  - Geographic proximity (if applicable)
  - Similar loan product experience

**Mentorship Program Structure:**
- **Duration:** 4-12 weeks
- **Frequency:** 1-2 sessions per week
- **Session Length:** 30-60 minutes
- **Topics:** Based on mentee's weakness areas
- **Deliverables:** Session notes, action items, feedback

**Session Types:**
1. **Knowledge Transfer** - Mentor shares expertise
2. **Case Review** - Review specific loans together
3. **Skill Practice** - Practice specific skills
4. **Problem Solving** - Work through challenges
5. **Feedback Session** - Provide and receive feedback

**Knowledge Transfer Scoring:**
- Pre-session assessment
- Post-session assessment
- Knowledge gain calculation
- Application in real work
- Long-term retention

**Mentorship Effectiveness Metrics:**
- Mentee performance improvement
- Mentor satisfaction
- Mentee satisfaction
- Knowledge retention
- Application to work
- ROI calculation

**Program Outcomes:**
- Mentee performance improvement (target: 15-25%)
- Mentor recognition and rewards
- Knowledge documentation
- Best practices sharing
- Program ROI

**Database Tables:**
- `mentorship_programs` - Program records
- `mentorship_sessions` - Individual sessions
- `mentorship_feedback` - Session feedback
- `mentorship_metrics` - Effectiveness metrics

---

### Feature 6: Bonus Payout Automation

**Purpose:** Automated payroll processing with tax compliance

**Key Capabilities:**
- Automated bonus payroll batch processing
- Real-time tax calculations
- W2 tax record generation
- Payroll integration hooks
- Tax filing status tracking
- Compliance audit trail

**Tax Calculations:**
- **Federal Income Tax:** 22% (standard rate)
- **FICA Tax (Social Security):** 6.2% (up to wage base)
- **FICA Tax (Medicare):** 1.45% (no wage base limit)
- **State Income Tax:** Varies by state (default 5%)
- **Local Tax:** Optional by jurisdiction

**Tax Example:**
```
Gross Bonus: $5,000
Federal Tax (22%): $1,100
FICA (7.65%): $382.50
State Tax (5%): $250
Total Tax: $1,732.50
Net Bonus: $3,267.50
```

**Payroll Batch Workflow:**
1. Create payroll batch
2. Add bonus items
3. Review tax calculations
4. Manager approval
5. Process batch
6. Generate W2 records
7. Payroll integration
8. Compliance tracking

**Batch Status:**
- **Draft** - Batch created, items being added
- **Ready for Review** - All items added, ready for manager review
- **Approved** - Manager approved batch
- **Processing** - Batch being processed
- **Processed** - Batch completed
- **Paid** - Bonuses paid to officers

**W2 Tax Records:**
- Officer name and SSN
- Year and tax period
- Gross bonus amount
- Federal tax withheld
- State tax withheld
- FICA tax withheld
- Total tax withheld
- Net amount paid

**Tax Filing Status:**
- **Not Filed** - W2s not yet filed
- **Filed** - W2s filed with IRS
- **Delivered** - W2s delivered to officers
- **Confirmed** - Officers confirmed receipt
- **Archived** - Records archived

**Compliance Audit Trail:**
- All batch modifications logged
- Approval chain documented
- Tax calculation verification
- W2 delivery confirmation
- Officer acknowledgment

**Database Tables:**
- `bonus_payroll_batches` - Batch records
- `bonus_payroll_items` - Individual items
- `w2_tax_records` - W2 records
- `tax_filing_records` - Filing status

---

## 🌐 Portal Features

### Borrower Portal

**Features:**
- Loan status visibility
- Payment history and upcoming payments
- Document access and requests
- Payment posting capability
- Account information management
- Notification preferences

### Broker Portal

**Features:**
- Deal submission workflow
- Commission tracking and disputes
- Deal status visibility
- Document management
- Performance analytics

### Investor Portal

**Features:**
- Fund performance tracking
- Capital call and distribution notifications
- Document access
- Customizable notification preferences
- Performance analytics

---

## 🔗 Integration Features

### Email Delivery

**Capabilities:**
- Email campaign management
- Bounce rate tracking
- Open rate tracking
- Click rate tracking
- Delivery status monitoring

### Automation Engine

**Capabilities:**
- Workflow automation rules
- Scheduled task execution
- Event-based triggers
- Action templates
- Audit logging

### Webhook Integration

**Capabilities:**
- Webhook signature verification
- Event delivery tracking
- Retry logic
- Delivery status monitoring

---

## 📊 Analytics & Reporting

### Dashboards

1. **Executive Dashboard**
   - Portfolio overview
   - Key metrics
   - Performance trends
   - Risk indicators

2. **Loan Officer Dashboard**
   - Personal performance
   - Pipeline status
   - Activity tracking
   - Bonus tracking

3. **Manager Dashboard**
   - Team performance
   - Pipeline management
   - Performance analytics
   - Coaching recommendations

4. **Admin Dashboard**
   - System health
   - User activity
   - Configuration management
   - Audit logs

### Reports

1. **Performance Reports**
   - Officer performance
   - Team performance
   - Leaderboards
   - Trends and forecasts

2. **Financial Reports**
   - Loan portfolio
   - Payment status
   - Fee collection
   - Fund performance

3. **Compliance Reports**
   - Audit trail
   - Regulatory compliance
   - Data security
   - Access logs

---

**Last Updated:** March 4, 2026  
**Version:** 1.0.0
