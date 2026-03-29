/**
 * seed-demo.mjs
 * Inserts realistic demo records into multiple tenants so the Super Admin
 * Tenant Directory shows activity across organisations during a demo.
 *
 * Tenants seeded:
 *   1  — Vivek Ghai Capital       (primary / owner tenant)
 *   2  — Meridian Private Lending
 *   3  — Apex Bridge Finance
 *   4  — Summit Capital Group
 *   5  — Alpha Mortgage Solutions
 *   180001 — Yieldi LLC
 *
 * Run once:  node scripts/seed-demo.mjs
 * Safe to re-run: checks for existing records before inserting.
 */
import mysql from "mysql2/promise";

// ─── Helpers ─────────────────────────────────────────────────────────────────
function daysAgo(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d;
}
function daysFromNow(n) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d;
}
function fmt(d) {
  return d.toISOString().slice(0, 19).replace("T", " ");
}

// ─── Tenant 1 data (Vivek Ghai Capital) ──────────────────────────────────────
const T1_LEADS = [
  { firstName: "Michael", lastName: "Torres",   email: "m.torres@example.com",   phone: "310-555-0101", source: "referral",  status: "qualified",      propertyAddress: "1420 Sunset Blvd",   city: "Los Angeles",   state: "CA", zip: "90028", loanAmount: 650000,   propertyValue: 900000,  productType: "bridge",       notes: "Experienced flipper, 12 prior deals." },
  { firstName: "Sarah",   lastName: "Nguyen",    email: "s.nguyen@example.com",    phone: "415-555-0202", source: "website",   status: "new",            propertyAddress: "88 Market St",       city: "San Francisco", state: "CA", zip: "94105", loanAmount: 1200000, propertyValue: 1600000, productType: "construction", notes: "Ground-up SFR, permits approved." },
  { firstName: "David",   lastName: "Patel",     email: "d.patel@example.com",     phone: "212-555-0303", source: "broker",    status: "contacted",      propertyAddress: "540 Park Ave",       city: "New York",      state: "NY", zip: "10022", loanAmount: 2500000, propertyValue: 3800000, productType: "bridge",       notes: "Multifamily value-add, 24-unit." },
  { firstName: "Lisa",    lastName: "Chen",      email: "l.chen@example.com",      phone: "312-555-0404", source: "referral",  status: "proposal_sent",  propertyAddress: "200 N Michigan Ave", city: "Chicago",       state: "IL", zip: "60601", loanAmount: 875000,  propertyValue: 1100000, productType: "rehab",        notes: "Gut rehab, 90-day timeline." },
  { firstName: "Robert",  lastName: "Williams",  email: "r.williams@example.com",  phone: "713-555-0505", source: "direct",    status: "negotiating",    propertyAddress: "3300 Main St",       city: "Houston",       state: "TX", zip: "77002", loanAmount: 420000,  propertyValue: 560000,  productType: "bridge",       notes: "Rental portfolio expansion." },
];

const T1_DEALS = [
  { loanNumber: "APP-DEMO-001", stage: "funded",         borrowerFirstName: "James",   borrowerLastName: "Thornton",  borrowerEmail: "j.thornton@example.com", borrowerPhone: "310-555-1001", propertyAddress: "1420 Sunset Blvd",       propertyCity: "Los Angeles",   propertyState: "CA", propertyZip: "90028", propertyType: "sfr",        productType: "bridge_loan",  loanPurpose: "purchase",      loanAmount: 650000,   propertyValue: 900000,  interestRate: 9.5,  termMonths: 12, ltv: 72.2, originationFee: 13000, originationFeePercent: 2.0, paymentType: "interest_only", fundedDate: fmt(daysAgo(88)) },
  { loanNumber: "APP-DEMO-002", stage: "underwriting",   borrowerFirstName: "Sarah",   borrowerLastName: "Nguyen",    borrowerEmail: "s.nguyen@example.com",   borrowerPhone: "415-555-2002", propertyAddress: "88 Market St",           propertyCity: "San Francisco", propertyState: "CA", propertyZip: "94105", propertyType: "sfr",        productType: "construction", loanPurpose: "construction",  loanAmount: 1200000, propertyValue: 1600000, interestRate: 10.25, termMonths: 18, ltv: 75.0, originationFee: 24000, originationFeePercent: 2.0, paymentType: "interest_only" },
  { loanNumber: "APP-DEMO-003", stage: "approved",       borrowerFirstName: "David",   borrowerLastName: "Patel",     borrowerEmail: "d.patel@example.com",    borrowerPhone: "212-555-3003", propertyAddress: "540 Park Ave",           propertyCity: "New York",      propertyState: "NY", propertyZip: "10022", propertyType: "multifamily", productType: "bridge_loan",  loanPurpose: "refinance",     loanAmount: 2500000, propertyValue: 3800000, interestRate: 9.0,  termMonths: 24, ltv: 65.8, originationFee: 50000, originationFeePercent: 2.0, paymentType: "interest_only" },
  { loanNumber: "APP-DEMO-004", stage: "processing",     borrowerFirstName: "Lisa",    borrowerLastName: "Chen",      borrowerEmail: "l.chen@example.com",     borrowerPhone: "312-555-4004", propertyAddress: "200 N Michigan Ave",     propertyCity: "Chicago",       propertyState: "IL", propertyZip: "60601", propertyType: "sfr",        productType: "fix_and_flip", loanPurpose: "purchase",      loanAmount: 875000,  propertyValue: 1100000, interestRate: 10.0, termMonths: 9,  ltv: 79.5, originationFee: 17500, originationFeePercent: 2.0, paymentType: "interest_only" },
  { loanNumber: "APP-DEMO-005", stage: "clear_to_close", borrowerFirstName: "Robert",  borrowerLastName: "Williams",  borrowerEmail: "r.williams@example.com", borrowerPhone: "713-555-5005", propertyAddress: "3300 Main St",           propertyCity: "Houston",       propertyState: "TX", propertyZip: "77002", propertyType: "sfr",        productType: "bridge_loan",  loanPurpose: "purchase",      loanAmount: 420000,  propertyValue: 560000,  interestRate: 9.75, termMonths: 12, ltv: 75.0, originationFee: 8400,  originationFeePercent: 2.0, paymentType: "interest_only" },
  { loanNumber: "APP-DEMO-006", stage: "funded",         borrowerFirstName: "Angela",  borrowerLastName: "Martinez",  borrowerEmail: "a.martinez@example.com", borrowerPhone: "602-555-6006", propertyAddress: "7800 E Camelback Rd",    propertyCity: "Scottsdale",    propertyState: "AZ", propertyZip: "85251", propertyType: "multifamily", productType: "bridge_loan",  loanPurpose: "purchase",      loanAmount: 3200000, propertyValue: 4500000, interestRate: 8.75, termMonths: 24, ltv: 71.1, originationFee: 64000, originationFeePercent: 2.0, paymentType: "interest_only", fundedDate: fmt(daysAgo(118)) },
  { loanNumber: "APP-DEMO-007", stage: "application",    borrowerFirstName: "Kevin",   borrowerLastName: "O'Brien",   borrowerEmail: "k.obrien@example.com",   borrowerPhone: "617-555-7007", propertyAddress: "45 Newbury St",          propertyCity: "Boston",        propertyState: "MA", propertyZip: "02116", propertyType: "commercial",  productType: "bridge_loan",  loanPurpose: "refinance",     loanAmount: 1800000, propertyValue: 2600000, interestRate: 9.25, termMonths: 18, ltv: 69.2, originationFee: 36000, originationFeePercent: 2.0, paymentType: "interest_only" },
  { loanNumber: "APP-DEMO-008", stage: "closing",        borrowerFirstName: "Priya",   borrowerLastName: "Sharma",    borrowerEmail: "p.sharma@example.com",   borrowerPhone: "206-555-8008", propertyAddress: "1200 5th Ave",           propertyCity: "Seattle",       propertyState: "WA", propertyZip: "98101", propertyType: "sfr",        productType: "fix_and_flip", loanPurpose: "purchase",      loanAmount: 580000,  propertyValue: 780000,  interestRate: 10.5, termMonths: 9,  ltv: 74.4, originationFee: 11600, originationFeePercent: 2.0, paymentType: "interest_only" },
];

const T1_LOANS_EXTRA = [
  { loanNumber: "LN-DEMO-002", borrowerFirstName: "Angela", borrowerLastName: "Martinez", borrowerEmail: "a.martinez@example.com", productType: "bridge_loan", paymentType: "interest_only", originalPrincipal: 3200000, currentPrincipal: 3120000, interestRate: 8.75, termMonths: 24, paymentFrequency: "monthly", fundedDate: fmt(daysAgo(118)), firstPaymentDate: fmt(daysAgo(88)), maturityDate: fmt(daysFromNow(606)), nextPaymentDate: fmt(daysFromNow(2)), nextPaymentAmount: 23333.33, status: "active", daysDelinquent: 0, totalInterestPaid: 56000, totalPrincipalPaid: 80000, totalFeesPaid: 64000 },
];

// ─── Multi-tenant demo data ───────────────────────────────────────────────────
// Each entry: { tenantId, prefix, deals[], loans[] }
const MULTI_TENANT_DATA = [
  {
    tenantId: 2,
    name: "Meridian Private Lending",
    prefix: "MER",
    deals: [
      { loanNumber: "MER-DEMO-001", stage: "funded",       borrowerFirstName: "Thomas",  borrowerLastName: "Grant",     borrowerEmail: "t.grant@example.com",    borrowerPhone: "404-555-1001", propertyAddress: "500 Peachtree St NE",  propertyCity: "Atlanta",       propertyState: "GA", propertyZip: "30308", propertyType: "sfr",        productType: "bridge_loan",  loanPurpose: "purchase",   loanAmount: 780000,  propertyValue: 1050000, interestRate: 9.25, termMonths: 12, ltv: 74.3, originationFee: 15600, originationFeePercent: 2.0, paymentType: "interest_only", fundedDate: fmt(daysAgo(60)) },
      { loanNumber: "MER-DEMO-002", stage: "underwriting", borrowerFirstName: "Natalie", borrowerLastName: "Brooks",    borrowerEmail: "n.brooks@example.com",   borrowerPhone: "303-555-2002", propertyAddress: "1700 Blake St",        propertyCity: "Denver",        propertyState: "CO", propertyZip: "80202", propertyType: "multifamily", productType: "bridge_loan",  loanPurpose: "refinance",  loanAmount: 1950000, propertyValue: 2800000, interestRate: 9.0,  termMonths: 18, ltv: 69.6, originationFee: 39000, originationFeePercent: 2.0, paymentType: "interest_only" },
      { loanNumber: "MER-DEMO-003", stage: "approved",     borrowerFirstName: "Marcus",  borrowerLastName: "Johnson",   borrowerEmail: "m.johnson@example.com",  borrowerPhone: "214-555-3003", propertyAddress: "2100 McKinney Ave",    propertyCity: "Dallas",        propertyState: "TX", propertyZip: "75201", propertyType: "commercial",  productType: "fix_and_flip", loanPurpose: "purchase",   loanAmount: 1100000, propertyValue: 1500000, interestRate: 10.0, termMonths: 9,  ltv: 73.3, originationFee: 22000, originationFeePercent: 2.0, paymentType: "interest_only" },
    ],
    loans: [
      { loanNumber: "LN-MER-001", borrowerFirstName: "Thomas", borrowerLastName: "Grant", borrowerEmail: "t.grant@example.com", productType: "bridge_loan", paymentType: "interest_only", originalPrincipal: 780000, currentPrincipal: 760000, interestRate: 9.25, termMonths: 12, paymentFrequency: "monthly", fundedDate: fmt(daysAgo(60)), firstPaymentDate: fmt(daysAgo(30)), maturityDate: fmt(daysFromNow(305)), nextPaymentDate: fmt(daysFromNow(5)), nextPaymentAmount: 6012.50, status: "active", daysDelinquent: 0, totalInterestPaid: 12025, totalPrincipalPaid: 20000, totalFeesPaid: 15600 },
    ],
  },
  {
    tenantId: 3,
    name: "Apex Bridge Finance",
    prefix: "APX",
    deals: [
      { loanNumber: "APX-DEMO-001", stage: "funded",       borrowerFirstName: "Elena",   borrowerLastName: "Vasquez",   borrowerEmail: "e.vasquez@example.com",  borrowerPhone: "305-555-1001", propertyAddress: "1200 Brickell Ave",    propertyCity: "Miami",         propertyState: "FL", propertyZip: "33131", propertyType: "multifamily", productType: "bridge_loan",  loanPurpose: "purchase",   loanAmount: 4200000, propertyValue: 6000000, interestRate: 8.5,  termMonths: 24, ltv: 70.0, originationFee: 84000, originationFeePercent: 2.0, paymentType: "interest_only", fundedDate: fmt(daysAgo(45)) },
      { loanNumber: "APX-DEMO-002", stage: "processing",   borrowerFirstName: "Carlos",  borrowerLastName: "Mendez",    borrowerEmail: "c.mendez@example.com",   borrowerPhone: "702-555-2002", propertyAddress: "3570 Las Vegas Blvd",  propertyCity: "Las Vegas",     propertyState: "NV", propertyZip: "89109", propertyType: "commercial",  productType: "bridge_loan",  loanPurpose: "refinance",  loanAmount: 2800000, propertyValue: 4000000, interestRate: 9.5,  termMonths: 18, ltv: 70.0, originationFee: 56000, originationFeePercent: 2.0, paymentType: "interest_only" },
      { loanNumber: "APX-DEMO-003", stage: "closing",      borrowerFirstName: "Yuki",    borrowerLastName: "Tanaka",    borrowerEmail: "y.tanaka@example.com",   borrowerPhone: "808-555-3003", propertyAddress: "2100 Kalakaua Ave",    propertyCity: "Honolulu",      propertyState: "HI", propertyZip: "96815", propertyType: "sfr",        productType: "fix_and_flip", loanPurpose: "purchase",   loanAmount: 1350000, propertyValue: 1800000, interestRate: 10.0, termMonths: 9,  ltv: 75.0, originationFee: 27000, originationFeePercent: 2.0, paymentType: "interest_only" },
    ],
    loans: [
      { loanNumber: "LN-APX-001", borrowerFirstName: "Elena", borrowerLastName: "Vasquez", borrowerEmail: "e.vasquez@example.com", productType: "bridge_loan", paymentType: "interest_only", originalPrincipal: 4200000, currentPrincipal: 4100000, interestRate: 8.5, termMonths: 24, paymentFrequency: "monthly", fundedDate: fmt(daysAgo(45)), firstPaymentDate: fmt(daysAgo(15)), maturityDate: fmt(daysFromNow(690)), nextPaymentDate: fmt(daysFromNow(15)), nextPaymentAmount: 29750, status: "active", daysDelinquent: 0, totalInterestPaid: 29750, totalPrincipalPaid: 100000, totalFeesPaid: 84000 },
    ],
  },
  {
    tenantId: 4,
    name: "Summit Capital Group",
    prefix: "SCG",
    deals: [
      { loanNumber: "SCG-DEMO-001", stage: "funded",       borrowerFirstName: "William", borrowerLastName: "Foster",    borrowerEmail: "w.foster@example.com",   borrowerPhone: "503-555-1001", propertyAddress: "900 SW 5th Ave",       propertyCity: "Portland",      propertyState: "OR", propertyZip: "97204", propertyType: "sfr",        productType: "bridge_loan",  loanPurpose: "purchase",   loanAmount: 520000,  propertyValue: 720000,  interestRate: 9.75, termMonths: 12, ltv: 72.2, originationFee: 10400, originationFeePercent: 2.0, paymentType: "interest_only", fundedDate: fmt(daysAgo(30)) },
      { loanNumber: "SCG-DEMO-002", stage: "application",  borrowerFirstName: "Olivia",  borrowerLastName: "Hartman",   borrowerEmail: "o.hartman@example.com",  borrowerPhone: "612-555-2002", propertyAddress: "100 S 5th St",         propertyCity: "Minneapolis",   propertyState: "MN", propertyZip: "55402", propertyType: "multifamily", productType: "construction", loanPurpose: "construction",loanAmount: 2100000, propertyValue: 3000000, interestRate: 10.5, termMonths: 18, ltv: 70.0, originationFee: 42000, originationFeePercent: 2.0, paymentType: "interest_only" },
    ],
    loans: [
      { loanNumber: "LN-SCG-001", borrowerFirstName: "William", borrowerLastName: "Foster", borrowerEmail: "w.foster@example.com", productType: "bridge_loan", paymentType: "interest_only", originalPrincipal: 520000, currentPrincipal: 510000, interestRate: 9.75, termMonths: 12, paymentFrequency: "monthly", fundedDate: fmt(daysAgo(30)), firstPaymentDate: fmt(daysFromNow(1)), maturityDate: fmt(daysFromNow(335)), nextPaymentDate: fmt(daysFromNow(1)), nextPaymentAmount: 4225, status: "active", daysDelinquent: 0, totalInterestPaid: 0, totalPrincipalPaid: 10000, totalFeesPaid: 10400 },
    ],
  },
  {
    tenantId: 5,
    name: "Alpha Mortgage Solutions",
    prefix: "AMS",
    deals: [
      { loanNumber: "AMS-DEMO-001", stage: "funded",       borrowerFirstName: "Grace",   borrowerLastName: "Kim",       borrowerEmail: "g.kim@example.com",      borrowerPhone: "206-555-1001", propertyAddress: "800 Pike St",          propertyCity: "Seattle",       propertyState: "WA", propertyZip: "98101", propertyType: "sfr",        productType: "bridge_loan",  loanPurpose: "purchase",   loanAmount: 890000,  propertyValue: 1200000, interestRate: 9.0,  termMonths: 12, ltv: 74.2, originationFee: 17800, originationFeePercent: 2.0, paymentType: "interest_only", fundedDate: fmt(daysAgo(75)) },
      { loanNumber: "AMS-DEMO-002", stage: "underwriting", borrowerFirstName: "Daniel",  borrowerLastName: "Reeves",    borrowerEmail: "d.reeves@example.com",   borrowerPhone: "480-555-2002", propertyAddress: "4400 N Scottsdale Rd", propertyCity: "Scottsdale",    propertyState: "AZ", propertyZip: "85251", propertyType: "commercial",  productType: "bridge_loan",  loanPurpose: "refinance",  loanAmount: 3500000, propertyValue: 5000000, interestRate: 8.75, termMonths: 24, ltv: 70.0, originationFee: 70000, originationFeePercent: 2.0, paymentType: "interest_only" },
      { loanNumber: "AMS-DEMO-003", stage: "clear_to_close", borrowerFirstName: "Sophia", borrowerLastName: "Laurent",  borrowerEmail: "s.laurent@example.com",  borrowerPhone: "504-555-3003", propertyAddress: "700 Magazine St",      propertyCity: "New Orleans",   propertyState: "LA", propertyZip: "70130", propertyType: "multifamily", productType: "fix_and_flip", loanPurpose: "purchase",   loanAmount: 1650000, propertyValue: 2200000, interestRate: 10.25,termMonths: 9,  ltv: 75.0, originationFee: 33000, originationFeePercent: 2.0, paymentType: "interest_only" },
    ],
    loans: [
      { loanNumber: "LN-AMS-001", borrowerFirstName: "Grace", borrowerLastName: "Kim", borrowerEmail: "g.kim@example.com", productType: "bridge_loan", paymentType: "interest_only", originalPrincipal: 890000, currentPrincipal: 860000, interestRate: 9.0, termMonths: 12, paymentFrequency: "monthly", fundedDate: fmt(daysAgo(75)), firstPaymentDate: fmt(daysAgo(45)), maturityDate: fmt(daysFromNow(290)), nextPaymentDate: fmt(daysFromNow(10)), nextPaymentAmount: 6675, status: "active", daysDelinquent: 0, totalInterestPaid: 20025, totalPrincipalPaid: 30000, totalFeesPaid: 17800 },
    ],
  },
  {
    tenantId: 180001,
    name: "Yieldi LLC",
    prefix: "YLD",
    deals: [
      { loanNumber: "YLD-DEMO-001", stage: "funded",       borrowerFirstName: "Aisha",   borrowerLastName: "Okafor",    borrowerEmail: "a.okafor@example.com",   borrowerPhone: "312-555-1001", propertyAddress: "233 S Wacker Dr",      propertyCity: "Chicago",       propertyState: "IL", propertyZip: "60606", propertyType: "commercial",  productType: "bridge_loan",  loanPurpose: "purchase",   loanAmount: 5500000, propertyValue: 7800000, interestRate: 8.25, termMonths: 24, ltv: 70.5, originationFee: 110000, originationFeePercent: 2.0, paymentType: "interest_only", fundedDate: fmt(daysAgo(20)) },
      { loanNumber: "YLD-DEMO-002", stage: "approved",     borrowerFirstName: "Raj",     borrowerLastName: "Krishnan",  borrowerEmail: "r.krishnan@example.com", borrowerPhone: "415-555-2002", propertyAddress: "101 California St",    propertyCity: "San Francisco", propertyState: "CA", propertyZip: "94111", propertyType: "commercial",  productType: "bridge_loan",  loanPurpose: "refinance",  loanAmount: 8200000, propertyValue: 12000000, interestRate: 8.0, termMonths: 24, ltv: 68.3, originationFee: 164000, originationFeePercent: 2.0, paymentType: "interest_only" },
      { loanNumber: "YLD-DEMO-003", stage: "underwriting", borrowerFirstName: "Mei",     borrowerLastName: "Zhang",     borrowerEmail: "m.zhang@example.com",    borrowerPhone: "646-555-3003", propertyAddress: "350 5th Ave",          propertyCity: "New York",      propertyState: "NY", propertyZip: "10118", propertyType: "multifamily", productType: "construction", loanPurpose: "construction",loanAmount: 6800000, propertyValue: 9500000, interestRate: 9.0,  termMonths: 24, ltv: 71.6, originationFee: 136000, originationFeePercent: 2.0, paymentType: "interest_only" },
      { loanNumber: "YLD-DEMO-004", stage: "processing",   borrowerFirstName: "Jordan",  borrowerLastName: "Blake",     borrowerEmail: "j.blake@example.com",    borrowerPhone: "213-555-4004", propertyAddress: "633 W 5th St",         propertyCity: "Los Angeles",   propertyState: "CA", propertyZip: "90071", propertyType: "commercial",  productType: "bridge_loan",  loanPurpose: "purchase",   loanAmount: 3900000, propertyValue: 5600000, interestRate: 9.25, termMonths: 18, ltv: 69.6, originationFee: 78000,  originationFeePercent: 2.0, paymentType: "interest_only" },
    ],
    loans: [
      { loanNumber: "LN-YLD-001", borrowerFirstName: "Aisha", borrowerLastName: "Okafor", borrowerEmail: "a.okafor@example.com", productType: "bridge_loan", paymentType: "interest_only", originalPrincipal: 5500000, currentPrincipal: 5400000, interestRate: 8.25, termMonths: 24, paymentFrequency: "monthly", fundedDate: fmt(daysAgo(20)), firstPaymentDate: fmt(daysFromNow(10)), maturityDate: fmt(daysFromNow(710)), nextPaymentDate: fmt(daysFromNow(10)), nextPaymentAmount: 37812.50, status: "active", daysDelinquent: 0, totalInterestPaid: 0, totalPrincipalPaid: 100000, totalFeesPaid: 110000 },
    ],
  },
];

// ─── Seed helpers ─────────────────────────────────────────────────────────────
async function seedTenant1(conn) {
  const TENANT_ID = 1;
  console.log(`\n🏢  Tenant ${TENANT_ID} — Vivek Ghai Capital`);

  // Leads
  const [existingLeads] = await conn.execute(
    "SELECT COUNT(*) as cnt FROM leads WHERE tenantId = ? AND email LIKE '%example.com'",
    [TENANT_ID]
  );
  if (existingLeads[0].cnt > 0) {
    console.log(`  ⏭  Leads already seeded (${existingLeads[0].cnt}), skipping.`);
  } else {
    for (const l of T1_LEADS) {
      await conn.execute(
        `INSERT INTO leads (tenantId, firstName, lastName, email, phone, source, status,
          propertyAddress, propertyType, propertyValue, requestedAmount, productType, notes, createdAt, updatedAt)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,NOW(),NOW())`,
        [TENANT_ID, l.firstName, l.lastName, l.email, l.phone, l.source, l.status,
         l.propertyAddress, "sfr", l.propertyValue, l.loanAmount, l.productType, l.notes]
      );
    }
    console.log(`  ✅  Inserted ${T1_LEADS.length} leads.`);
  }

  // Deals
  const [existingDeals] = await conn.execute(
    "SELECT COUNT(*) as cnt FROM deals WHERE tenantId = ? AND loanNumber LIKE 'APP-DEMO-%'",
    [TENANT_ID]
  );
  const dealIdMap = {};
  if (existingDeals[0].cnt > 0) {
    console.log(`  ⏭  Deals already seeded (${existingDeals[0].cnt}), loading ids.`);
    const [rows] = await conn.execute(
      "SELECT id, loanNumber FROM deals WHERE tenantId = ? AND loanNumber LIKE 'APP-DEMO-%'",
      [TENANT_ID]
    );
    rows.forEach(r => { dealIdMap[r.loanNumber] = r.id; });
  } else {
    for (const d of T1_DEALS) {
      const [res] = await conn.execute(
        `INSERT INTO deals (tenantId, loanNumber, stage,
          borrowerFirstName, borrowerLastName, borrowerEmail, borrowerPhone,
          propertyAddress, propertyCity, propertyState, propertyZip, propertyType,
          productType, loanPurpose, loanAmount, propertyValue, interestRate, termMonths, ltv,
          originationFee, originationFeePercent, paymentType, prepaymentPenalty,
          fundedDate, createdAt, updatedAt)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,NOW(),NOW())`,
        [TENANT_ID, d.loanNumber, d.stage,
         d.borrowerFirstName, d.borrowerLastName, d.borrowerEmail, d.borrowerPhone,
         d.propertyAddress, d.propertyCity, d.propertyState, d.propertyZip, d.propertyType,
         d.productType, d.loanPurpose, d.loanAmount, d.propertyValue, d.interestRate, d.termMonths, d.ltv,
         d.originationFee, d.originationFeePercent, d.paymentType, 0, d.fundedDate ?? null]
      );
      dealIdMap[d.loanNumber] = res.insertId;
    }
    console.log(`  ✅  Inserted ${T1_DEALS.length} deals.`);
  }

  // Extra loans
  const [existingExtraLoans] = await conn.execute(
    "SELECT COUNT(*) as cnt FROM loans WHERE tenantId = ? AND loanNumber LIKE 'LN-DEMO-%'",
    [TENANT_ID]
  );
  if (existingExtraLoans[0].cnt > 0) {
    console.log("  ⏭  Extra loans already seeded, skipping.");
  } else {
    const dealId = dealIdMap["APP-DEMO-006"] ?? null;
    for (const l of T1_LOANS_EXTRA) {
      await conn.execute(
        `INSERT INTO loans (tenantId, dealId, loanNumber,
          borrowerFirstName, borrowerLastName, borrowerEmail,
          productType, paymentType, originalPrincipal, currentPrincipal,
          interestRate, termMonths, paymentFrequency,
          fundedDate, firstPaymentDate, maturityDate,
          nextPaymentDate, nextPaymentAmount,
          status, daysDelinquent,
          totalInterestPaid, totalPrincipalPaid, totalFeesPaid,
          createdAt, updatedAt)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,NOW(),NOW())`,
        [TENANT_ID, dealId, l.loanNumber,
         l.borrowerFirstName, l.borrowerLastName, l.borrowerEmail,
         l.productType, l.paymentType, l.originalPrincipal, l.currentPrincipal,
         l.interestRate, l.termMonths, l.paymentFrequency,
         l.fundedDate, l.firstPaymentDate, l.maturityDate,
         l.nextPaymentDate, l.nextPaymentAmount,
         l.status, l.daysDelinquent,
         l.totalInterestPaid, l.totalPrincipalPaid, l.totalFeesPaid]
      );
    }
    console.log(`  ✅  Inserted ${T1_LOANS_EXTRA.length} extra loans.`);
  }

  // Payments
  const [existingPayments] = await conn.execute(
    "SELECT COUNT(*) as cnt FROM payment_transactions WHERE tenantId = ? AND notes LIKE 'Monthly interest%'",
    [TENANT_ID]
  );
  if (existingPayments[0].cnt > 0) {
    console.log(`  ⏭  Demo payments already seeded (${existingPayments[0].cnt}), skipping.`);
  } else {
    const [loanRows] = await conn.execute(
      "SELECT id FROM loans WHERE tenantId = ? AND loanNumber = 'LN-2025-0001' LIMIT 1",
      [TENANT_ID]
    );
    const loanId = loanRows[0]?.id ?? null;
    if (loanId) {
      const payments = [
        { amount: 2770.83, type: "interest", status: "completed", method: "wire", daysAgo: 60, note: "Monthly interest — Feb" },
        { amount: 2770.83, type: "interest", status: "completed", method: "wire", daysAgo: 30, note: "Monthly interest — Mar" },
        { amount: 2770.83, type: "interest", status: "completed", method: "ach",  daysAgo:  2, note: "Monthly interest — Apr" },
      ];
      for (const p of payments) {
        const paidAt = fmt(daysAgo(p.daysAgo));
        await conn.execute(
          `INSERT INTO payment_transactions
            (tenantId, loanId, amount, transactionType, status, paymentMethod, notes, paymentDate, effectiveDate, createdAt, updatedAt)
           VALUES (?,?,?,?,?,?,?,?,?,NOW(),NOW())`,
          [TENANT_ID, loanId, p.amount, p.type, p.status, p.method, p.note, paidAt, paidAt]
        );
      }
      console.log("  ✅  Inserted 3 demo payments.");
    } else {
      console.log("  ⚠️  LN-2025-0001 not found, skipping payments.");
    }
  }

  await conn.execute("UPDATE tenants SET lastActiveAt = NOW() WHERE id = ?", [TENANT_ID]);
  console.log("  ✅  Stamped lastActiveAt.");
}

async function seedMultiTenant(conn, tenant) {
  const { tenantId, name, prefix, deals, loans } = tenant;
  console.log(`\n🏢  Tenant ${tenantId} — ${name}`);

  // Deals
  const [existingDeals] = await conn.execute(
    "SELECT COUNT(*) as cnt FROM deals WHERE tenantId = ? AND loanNumber LIKE ?",
    [tenantId, `${prefix}-DEMO-%`]
  );
  const dealIdMap = {};
  if (existingDeals[0].cnt > 0) {
    console.log(`  ⏭  Deals already seeded (${existingDeals[0].cnt}), loading ids.`);
    const [rows] = await conn.execute(
      "SELECT id, loanNumber FROM deals WHERE tenantId = ? AND loanNumber LIKE ?",
      [tenantId, `${prefix}-DEMO-%`]
    );
    rows.forEach(r => { dealIdMap[r.loanNumber] = r.id; });
  } else {
    for (const d of deals) {
      const [res] = await conn.execute(
        `INSERT INTO deals (tenantId, loanNumber, stage,
          borrowerFirstName, borrowerLastName, borrowerEmail, borrowerPhone,
          propertyAddress, propertyCity, propertyState, propertyZip, propertyType,
          productType, loanPurpose, loanAmount, propertyValue, interestRate, termMonths, ltv,
          originationFee, originationFeePercent, paymentType, prepaymentPenalty,
          fundedDate, createdAt, updatedAt)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,NOW(),NOW())`,
        [tenantId, d.loanNumber, d.stage,
         d.borrowerFirstName, d.borrowerLastName, d.borrowerEmail, d.borrowerPhone,
         d.propertyAddress, d.propertyCity, d.propertyState, d.propertyZip, d.propertyType,
         d.productType, d.loanPurpose, d.loanAmount, d.propertyValue, d.interestRate, d.termMonths, d.ltv,
         d.originationFee, d.originationFeePercent, d.paymentType, 0, d.fundedDate ?? null]
      );
      dealIdMap[d.loanNumber] = res.insertId;
    }
    console.log(`  ✅  Inserted ${deals.length} deals.`);
  }

  // Loans
  const [existingLoans] = await conn.execute(
    "SELECT COUNT(*) as cnt FROM loans WHERE tenantId = ? AND loanNumber LIKE ?",
    [tenantId, `LN-${prefix}-%`]
  );
  if (existingLoans[0].cnt > 0) {
    console.log(`  ⏭  Loans already seeded (${existingLoans[0].cnt}), skipping.`);
  } else {
    // Find the funded deal id for the first loan
    const fundedDeal = deals.find(d => d.stage === "funded");
    const dealId = fundedDeal ? dealIdMap[fundedDeal.loanNumber] : null;
    for (const l of loans) {
      await conn.execute(
        `INSERT INTO loans (tenantId, dealId, loanNumber,
          borrowerFirstName, borrowerLastName, borrowerEmail,
          productType, paymentType, originalPrincipal, currentPrincipal,
          interestRate, termMonths, paymentFrequency,
          fundedDate, firstPaymentDate, maturityDate,
          nextPaymentDate, nextPaymentAmount,
          status, daysDelinquent,
          totalInterestPaid, totalPrincipalPaid, totalFeesPaid,
          createdAt, updatedAt)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,NOW(),NOW())`,
        [tenantId, dealId, l.loanNumber,
         l.borrowerFirstName, l.borrowerLastName, l.borrowerEmail,
         l.productType, l.paymentType, l.originalPrincipal, l.currentPrincipal,
         l.interestRate, l.termMonths, l.paymentFrequency,
         l.fundedDate, l.firstPaymentDate, l.maturityDate,
         l.nextPaymentDate, l.nextPaymentAmount,
         l.status, l.daysDelinquent,
         l.totalInterestPaid, l.totalPrincipalPaid, l.totalFeesPaid]
      );
    }
    console.log(`  ✅  Inserted ${loans.length} loans.`);
  }

  await conn.execute("UPDATE tenants SET lastActiveAt = NOW() WHERE id = ?", [tenantId]);
  console.log("  ✅  Stamped lastActiveAt.");
}

// ─── Main ─────────────────────────────────────────────────────────────────────
async function main() {
  const conn = await mysql.createConnection(process.env.DATABASE_URL);
  console.log("🌱  Starting multi-tenant demo seed\n");

  await seedTenant1(conn);
  for (const tenant of MULTI_TENANT_DATA) {
    await seedMultiTenant(conn, tenant);
  }

  await conn.end();
  console.log("\n🎉  Demo seed complete!");
}

main().catch(err => { console.error(err); process.exit(1); });
