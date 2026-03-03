# Phase 3: Frontend Development - Investor Reporting UI

## Overview

Phase 3 focuses on building the user-facing frontend interfaces for the investor reporting feature. With the database schema (Phase 1) and backend APIs (Phase 2) complete, we now build the React components for investors to view statements, admins to generate reports, and fund managers to track distributions and capital calls.

## Completed Prerequisites

### Phase 1: Database Schema ✅
- 5 tables created with 21 indexes
- Test data populated (5 statements, 2 metrics, 2 schedules, 2 distributions, 2 capital calls)

### Phase 2: Backend APIs ✅
- 12 tRPC procedures implemented
- All procedures registered in appRouter
- Unit tests ready for execution

## Phase 3 Deliverables

### 1. Investor Statement Portal

**Location**: `/client/src/pages/InvestorStatementPortal.tsx`

**Features**:
- View list of all statements for investor's funds
- Filter by fund, date range, status
- Download statement as PDF
- View statement details with distributions and capital calls
- Mark statement as viewed (tracking)
- Email statement to investor

**Components**:
- `StatementList` - Table with sorting/filtering
- `StatementDetail` - Full statement view with related records
- `StatementDownload` - PDF generation and download
- `StatementEmail` - Email delivery interface

**Data Flow**:
```
InvestorStatementPortal
├── useQuery(investorReporting.getStatementHistory)
├── StatementList
│   ├── Filter controls
│   ├── Statement table
│   └── Pagination
├── StatementDetail (modal)
│   ├── Statement summary
│   ├── Distributions table
│   ├── Capital calls table
│   └── Download/Email buttons
└── Loading/Error states
```

**UI Mockup**:
```
┌─────────────────────────────────────────┐
│ Investor Statement Portal               │
├─────────────────────────────────────────┤
│ Filter: [Fund ▼] [Date Range ▼] [Status ▼] │
├─────────────────────────────────────────┤
│ Date      | Fund       | Period    | NAV      │
├─────────────────────────────────────────┤
│ 2026-02-28| Fund Alpha | Feb 2026  | $450,000 │
│ 2026-01-31| Fund Alpha | Jan 2026  | $440,000 │
│ 2026-02-28| Fund Beta  | Feb 2026  | $360,000 │
└─────────────────────────────────────────┘
```

### 2. Admin Statement Generation Interface

**Location**: `/client/src/pages/AdminStatementGeneration.tsx`

**Features**:
- Select fund and statement period
- Choose investors to include
- Preview statement data
- Generate statements (batch)
- Schedule recurring statements
- View generation history

**Components**:
- `GenerationForm` - Fund/period selection
- `InvestorSelector` - Multi-select investor list
- `PreviewTable` - Show data before generation
- `ScheduleManager` - Set up recurring schedules
- `GenerationHistory` - View past generations

**Data Flow**:
```
AdminStatementGeneration
├── useQuery(investorReporting.getScheduledStatements)
├── GenerationForm
│   ├── Fund selector
│   ├── Date range picker
│   └── Investor multi-select
├── PreviewTable
│   └── Shows statement data for selected investors
├── useMutation(investorReporting.generateBatchStatements)
├── ScheduleManager
│   ├── Frequency selector
│   └── useMutation(investorReporting.scheduleRecurringStatements)
└── GenerationHistory
    └── useQuery(investorReporting.getScheduledStatements)
```

**UI Mockup**:
```
┌──────────────────────────────────────────┐
│ Generate Investor Statements             │
├──────────────────────────────────────────┤
│ Fund: [Fund Alpha ▼]                     │
│ Period: [Feb 2026 ▼]                     │
│ Investors: [☑ Investor 1]                │
│            [☑ Investor 2]                │
│            [☐ Investor 3]                │
├──────────────────────────────────────────┤
│ [Preview] [Generate] [Schedule]          │
├──────────────────────────────────────────┤
│ Generation History                       │
│ 2026-02-28 | Fund Alpha | 3 statements   │
│ 2026-01-31 | Fund Alpha | 3 statements   │
└──────────────────────────────────────────┘
```

### 3. Distribution Tracking Dashboard

**Location**: `/client/src/pages/DistributionTrackingDashboard.tsx`

**Features**:
- View all distributions by fund and period
- Track payment status (pending, sent, received)
- Update payment status
- Filter by status, fund, date range
- Export distribution report
- Send distribution notifications

**Components**:
- `DistributionTable` - All distributions with status
- `StatusUpdater` - Update payment status
- `DistributionFilter` - Filter controls
- `DistributionReport` - Export/download functionality

**Data Flow**:
```
DistributionTrackingDashboard
├── useQuery(investorReporting.getStatements)
├── DistributionFilter
│   ├── Fund selector
│   ├── Date range
│   └── Status filter
├── DistributionTable
│   ├── Investor name
│   ├── Amount
│   ├── Payment method
│   ├── Status
│   └── Action buttons
├── useMutation(investorReporting.updateDistributionStatus)
└── Export functionality
```

**UI Mockup**:
```
┌────────────────────────────────────────────┐
│ Distribution Tracking                      │
├────────────────────────────────────────────┤
│ Filter: [Fund ▼] [Date ▼] [Status ▼]     │
├────────────────────────────────────────────┤
│ Investor   | Amount    | Method | Status   │
├────────────────────────────────────────────┤
│ Investor 1 | $50,000   | ACH    | Sent     │
│ Investor 2 | $75,000   | Wire   | Pending  │
│ Investor 3 | $60,000   | Check  | Received │
├────────────────────────────────────────────┤
│ [Export] [Send Notifications]              │
└────────────────────────────────────────────┘
```

### 4. Capital Call Management Interface

**Location**: `/client/src/pages/CapitalCallManagement.tsx`

**Features**:
- View all capital calls by fund
- Track payment status (pending, paid, overdue)
- Record capital call payments
- Update payment status
- Send capital call reminders
- View payment history

**Components**:
- `CapitalCallTable` - All capital calls with status
- `PaymentRecorder` - Record capital call payments
- `ReminderSender` - Send payment reminders
- `CapitalCallFilter` - Filter controls

**Data Flow**:
```
CapitalCallManagement
├── useQuery(investorReporting.getStatements)
├── CapitalCallFilter
│   ├── Fund selector
│   ├── Date range
│   └── Status filter
├── CapitalCallTable
│   ├── Investor name
│   ├── Amount
│   ├── Due date
│   ├── Payment status
│   └── Action buttons
├── useMutation(investorReporting.updateCapitalCallStatus)
└── Reminder functionality
```

**UI Mockup**:
```
┌────────────────────────────────────────────┐
│ Capital Call Management                    │
├────────────────────────────────────────────┤
│ Filter: [Fund ▼] [Date ▼] [Status ▼]     │
├────────────────────────────────────────────┤
│ Investor   | Amount    | Due Date | Status  │
├────────────────────────────────────────────┤
│ Investor 1 | $100,000  | 2026-03-31| Pending│
│ Investor 2 | $50,000   | 2026-03-15| Paid   │
│ Investor 3 | $75,000   | 2026-03-31| Overdue│
├────────────────────────────────────────────┤
│ [Record Payment] [Send Reminders]          │
└────────────────────────────────────────────┘
```

### 5. Fund Performance Dashboard

**Location**: `/client/src/pages/FundPerformanceDashboard.tsx`

**Features**:
- View fund-level performance metrics
- Display key metrics (NAV, IRR, total return)
- Show loan statistics (originated, active, matured, defaulted)
- Display interest and fee earned
- Compare funds side-by-side
- Export performance report

**Components**:
- `PerformanceMetrics` - Key metrics display
- `LoanStatistics` - Loan count and status
- `PerformanceChart` - Historical performance
- `FundComparison` - Compare multiple funds

**Data Flow**:
```
FundPerformanceDashboard
├── useQuery(investorReporting.getFundMetrics)
├── PerformanceMetrics
│   ├── NAV display
│   ├── Total return
│   ├── IRR
│   └── Capital contributed/distributed
├── LoanStatistics
│   ├── Originated count
│   ├── Active count
│   ├── Matured count
│   └── Defaulted count
├── PerformanceChart
│   └── Historical NAV and return
└── Export functionality
```

**UI Mockup**:
```
┌────────────────────────────────────────────┐
│ Fund Performance Dashboard                 │
├────────────────────────────────────────────┤
│ Fund Alpha - As of 2026-02-28              │
├────────────────────────────────────────────┤
│ NAV: $4.5M    | IRR: 10.2%   | Return: 12.5%│
│ Capital: $5M  | Distributed: $1M           │
├────────────────────────────────────────────┤
│ Loans: 50 originated | 35 active | 12 matured │
│ Interest Earned: $250K | Fees: $50K        │
├────────────────────────────────────────────┤
│ [Performance Chart] [Export]               │
└────────────────────────────────────────────┘
```

## Implementation Timeline

### Week 1: Core Components (Days 1-5)
- **Day 1-2**: Build InvestorStatementPortal
  - StatementList component with filtering
  - StatementDetail modal
  - PDF download functionality
  
- **Day 3-4**: Build AdminStatementGeneration
  - GenerationForm with fund/period selection
  - InvestorSelector multi-select
  - PreviewTable
  
- **Day 5**: Integration testing
  - Test statement retrieval
  - Test batch generation
  - Test filtering/sorting

### Week 2: Tracking Interfaces (Days 6-10)
- **Day 6-7**: Build DistributionTrackingDashboard
  - DistributionTable with status
  - StatusUpdater modal
  - Export functionality
  
- **Day 8-9**: Build CapitalCallManagement
  - CapitalCallTable
  - PaymentRecorder
  - ReminderSender
  
- **Day 10**: Integration testing
  - Test status updates
  - Test payment recording
  - Test notifications

### Week 3: Analytics & Polish (Days 11-15)
- **Day 11-12**: Build FundPerformanceDashboard
  - PerformanceMetrics display
  - LoanStatistics
  - PerformanceChart with Chart.js
  
- **Day 13-14**: UI/UX Polish
  - Responsive design
  - Accessibility improvements
  - Loading states and error handling
  
- **Day 15**: Final testing and documentation
  - E2E testing
  - User acceptance testing
  - Documentation

## Technology Stack

### Frontend
- **React 19** - UI framework
- **TypeScript** - Type safety
- **Tailwind CSS 4** - Styling
- **shadcn/ui** - Component library
- **tRPC** - Type-safe API calls
- **Chart.js** - Performance charts
- **jsPDF** - PDF generation
- **date-fns** - Date manipulation

### State Management
- **React Query** - Data fetching (via tRPC)
- **React Context** - Local state
- **Zustand** (optional) - Complex state

### Testing
- **Vitest** - Unit tests
- **React Testing Library** - Component tests
- **Playwright** - E2E tests

## File Structure

```
client/src/
├── pages/
│   ├── InvestorStatementPortal.tsx
│   ├── AdminStatementGeneration.tsx
│   ├── DistributionTrackingDashboard.tsx
│   ├── CapitalCallManagement.tsx
│   └── FundPerformanceDashboard.tsx
├── components/
│   ├── investor-reporting/
│   │   ├── StatementList.tsx
│   │   ├── StatementDetail.tsx
│   │   ├── StatementDownload.tsx
│   │   ├── DistributionTable.tsx
│   │   ├── CapitalCallTable.tsx
│   │   ├── PerformanceMetrics.tsx
│   │   └── PerformanceChart.tsx
│   └── ...
├── hooks/
│   ├── useStatements.ts
│   ├── useDistributions.ts
│   ├── useCapitalCalls.ts
│   └── useFundMetrics.ts
└── lib/
    ├── investor-reporting.ts
    └── pdf-generator.ts
```

## Navigation Integration

Add to `/client/src/App.tsx`:

```typescript
// In DashboardLayout sidebar
<SidebarItem
  icon={<FileText />}
  label="Investor Reporting"
  items={[
    { label: "Statements", href: "/investor-reporting/statements" },
    { label: "Generate", href: "/investor-reporting/generate" },
    { label: "Distributions", href: "/investor-reporting/distributions" },
    { label: "Capital Calls", href: "/investor-reporting/capital-calls" },
    { label: "Fund Performance", href: "/investor-reporting/performance" },
  ]}
/>
```

## Key Features by User Role

### Investor
- ✅ View statements
- ✅ Download statements as PDF
- ✅ View distributions
- ✅ View capital calls
- ✅ Track payment status

### Fund Manager
- ✅ Generate statements (batch)
- ✅ Schedule recurring statements
- ✅ Track distributions
- ✅ Record capital call payments
- ✅ Send reminders
- ✅ View fund performance

### Admin
- ✅ All fund manager features
- ✅ Multi-fund management
- ✅ User access control
- ✅ System-wide reporting

## Success Criteria

Phase 3 is complete when:
- ✅ All 5 main components built and tested
- ✅ All tRPC procedures consumed correctly
- ✅ Responsive design (mobile, tablet, desktop)
- ✅ Accessibility (WCAG 2.1 AA)
- ✅ Performance optimized (< 2s load time)
- ✅ Error handling implemented
- ✅ Loading states visible
- ✅ PDF generation working
- ✅ Email notifications working
- ✅ Unit tests passing (> 80% coverage)

## Performance Targets

- **Statement List Load**: < 1 second
- **Statement Detail Load**: < 500ms
- **PDF Generation**: < 3 seconds
- **Batch Generation**: 100 statements/minute
- **Dashboard Metrics**: < 500ms

## Accessibility Requirements

- WCAG 2.1 AA compliance
- Keyboard navigation
- Screen reader support
- Color contrast ratios
- Focus indicators
- Error messages

## Next Steps

1. **Approve Phase 3 Plan** - Get stakeholder sign-off
2. **Set up Development Environment** - Ensure all dependencies installed
3. **Create Component Stubs** - Set up file structure
4. **Begin Day 1 Development** - Start with InvestorStatementPortal
5. **Daily Standups** - Track progress and blockers

## Estimated Effort

- **Development**: 60-70 hours
- **Testing**: 15-20 hours
- **Documentation**: 5-10 hours
- **Total**: 80-100 hours (2-2.5 weeks)

## Budget

- **Development**: $24,000 - $28,000 (@ $400/hour)
- **QA/Testing**: $6,000 - $8,000
- **Documentation**: $2,000 - $4,000
- **Total**: $32,000 - $40,000

## Risk Mitigation

| Risk | Probability | Impact | Mitigation |
|------|-------------|--------|-----------|
| TypeScript compilation issues | Medium | High | Increase Node heap size, split large files |
| PDF generation performance | Low | Medium | Use server-side PDF generation |
| Large dataset rendering | Medium | Medium | Implement pagination and virtualization |
| Browser compatibility | Low | Medium | Test on Chrome, Firefox, Safari, Edge |
| Mobile responsiveness | Medium | Medium | Mobile-first design approach |

## Support Resources

- API Documentation: `/docs/PHASE_2_BACKEND_IMPLEMENTATION.md`
- Database Schema: `/docs/PHASE_1_DEVELOPMENT_GUIDE.md`
- Component Library: shadcn/ui docs
- Chart.js: https://www.chartjs.org/docs/latest/
- tRPC: https://trpc.io/docs

---

**Phase 3 Status**: 🚀 READY TO START
**Estimated Start**: March 18, 2026
**Estimated Completion**: April 2, 2026
