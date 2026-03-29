/**
 * seed-demo.mjs
 * Inserts realistic demo records into tenant 1 (Vivek Ghai Capital) so the
 * platform looks fully populated during a demo.
 *
 * Run once:  node scripts/seed-demo.mjs
 * Safe to re-run: checks for existing records before inserting.
 */
import mysql from "mysql2/promise";

const TENANT_ID = 1;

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

// ─── Data ────────────────────────────────────────────────────────────────────
const LEADS = [
  { firstName: "Michael", lastName: "Torres",   email: "m.torres@example.com",   phone: "310-555-0101", source: "referral",  status: "qualified",      propertyAddress: "1420 Sunset Blvd",   city: "Los Angeles",   state: "CA", zip: "90028", loanAmount: 650000,   propertyValue: 900000,  productType: "bridge",       notes: "Experienced flipper, 12 prior deals." },
  { firstName: "Sarah",   lastName: "Nguyen",    email: "s.nguyen@example.com",    phone: "415-555-0202", source: "website",   status: "new",            propertyAddress: "88 Market St",       city: "San Francisco", state: "CA", zip: "94105", loanAmount: 1200000, propertyValue: 1600000, productType: "construction", notes: "Ground-up SFR, permits approved." },
  { firstName: "David",   lastName: "Patel",     email: "d.patel@example.com",     phone: "212-555-0303", source: "broker",    status: "contacted",      propertyAddress: "540 Park Ave",       city: "New York",      state: "NY", zip: "10022", loanAmount: 2500000, propertyValue: 3800000, productType: "bridge",       notes: "Multifamily value-add, 24-unit." },
  { firstName: "Lisa",    lastName: "Chen",      email: "l.chen@example.com",      phone: "312-555-0404", source: "referral",  status: "proposal_sent",  propertyAddress: "200 N Michigan Ave", city: "Chicago",       state: "IL", zip: "60601", loanAmount: 875000,  propertyValue: 1100000, productType: "rehab",        notes: "Gut rehab, 90-day timeline." },
  { firstName: "Robert",  lastName: "Williams",  email: "r.williams@example.com",  phone: "713-555-0505", source: "direct",    status: "negotiating",    propertyAddress: "3300 Main St",       city: "Houston",       state: "TX", zip: "77002", loanAmount: 420000,  propertyValue: 560000,  productType: "bridge",       notes: "Rental portfolio expansion." },
];

const DEALS = [
  {
    loanNumber: "APP-DEMO-001", stage: "funded",
    borrowerFirstName: "James",   borrowerLastName: "Thornton",  borrowerEmail: "j.thornton@example.com", borrowerPhone: "310-555-1001",
    propertyAddress: "1420 Sunset Blvd", propertyCity: "Los Angeles",  propertyState: "CA", propertyZip: "90028",
    propertyType: "sfr", productType: "bridge_loan", loanPurpose: "purchase",
    loanAmount: 650000, propertyValue: 900000, interestRate: 9.5, termMonths: 12, ltv: 72.2,
    originationFee: 13000, originationFeePercent: 2.0, paymentType: "interest_only",
    closingDate: fmt(daysAgo(90)), fundedDate: fmt(daysAgo(88)),
  },
  {
    loanNumber: "APP-DEMO-002", stage: "underwriting",
    borrowerFirstName: "Sarah",   borrowerLastName: "Nguyen",    borrowerEmail: "s.nguyen@example.com",   borrowerPhone: "415-555-2002",
    propertyAddress: "88 Market St", propertyCity: "San Francisco", propertyState: "CA", propertyZip: "94105",
    propertyType: "sfr", productType: "construction", loanPurpose: "construction",
    loanAmount: 1200000, propertyValue: 1600000, interestRate: 10.25, termMonths: 18, ltv: 75.0,
    originationFee: 24000, originationFeePercent: 2.0, paymentType: "interest_only",
  },
  {
    loanNumber: "APP-DEMO-003", stage: "approved",
    borrowerFirstName: "David",   borrowerLastName: "Patel",     borrowerEmail: "d.patel@example.com",    borrowerPhone: "212-555-3003",
    propertyAddress: "540 Park Ave", propertyCity: "New York", propertyState: "NY", propertyZip: "10022",
    propertyType: "multifamily", productType: "bridge_loan", loanPurpose: "refinance",
    loanAmount: 2500000, propertyValue: 3800000, interestRate: 9.0, termMonths: 24, ltv: 65.8,
    originationFee: 50000, originationFeePercent: 2.0, paymentType: "interest_only",
  },
  {
    loanNumber: "APP-DEMO-004", stage: "processing",
    borrowerFirstName: "Lisa",    borrowerLastName: "Chen",      borrowerEmail: "l.chen@example.com",     borrowerPhone: "312-555-4004",
    propertyAddress: "200 N Michigan Ave", propertyCity: "Chicago", propertyState: "IL", propertyZip: "60601",
    propertyType: "sfr", productType: "fix_and_flip", loanPurpose: "purchase",
    loanAmount: 875000, propertyValue: 1100000, interestRate: 10.0, termMonths: 9, ltv: 79.5,
    originationFee: 17500, originationFeePercent: 2.0, paymentType: "interest_only",
  },
  {
    loanNumber: "APP-DEMO-005", stage: "clear_to_close",
    borrowerFirstName: "Robert",  borrowerLastName: "Williams",  borrowerEmail: "r.williams@example.com", borrowerPhone: "713-555-5005",
    propertyAddress: "3300 Main St", propertyCity: "Houston", propertyState: "TX", propertyZip: "77002",
    propertyType: "sfr", productType: "bridge_loan", loanPurpose: "purchase",
    loanAmount: 420000, propertyValue: 560000, interestRate: 9.75, termMonths: 12, ltv: 75.0,
    originationFee: 8400, originationFeePercent: 2.0, paymentType: "interest_only",
  },
  {
    loanNumber: "APP-DEMO-006", stage: "funded",
    borrowerFirstName: "Angela",  borrowerLastName: "Martinez",  borrowerEmail: "a.martinez@example.com", borrowerPhone: "602-555-6006",
    propertyAddress: "7800 E Camelback Rd", propertyCity: "Scottsdale", propertyState: "AZ", propertyZip: "85251",
    propertyType: "multifamily", productType: "bridge_loan", loanPurpose: "purchase",
    loanAmount: 3200000, propertyValue: 4500000, interestRate: 8.75, termMonths: 24, ltv: 71.1,
    originationFee: 64000, originationFeePercent: 2.0, paymentType: "interest_only",
    closingDate: fmt(daysAgo(120)), fundedDate: fmt(daysAgo(118)),
  },
  {
    loanNumber: "APP-DEMO-007", stage: "application",
    borrowerFirstName: "Kevin",   borrowerLastName: "O'Brien",   borrowerEmail: "k.obrien@example.com",   borrowerPhone: "617-555-7007",
    propertyAddress: "45 Newbury St", propertyCity: "Boston", propertyState: "MA", propertyZip: "02116",
    propertyType: "commercial", productType: "bridge_loan", loanPurpose: "refinance",
    loanAmount: 1800000, propertyValue: 2600000, interestRate: 9.25, termMonths: 18, ltv: 69.2,
    originationFee: 36000, originationFeePercent: 2.0, paymentType: "interest_only",
  },
  {
    loanNumber: "APP-DEMO-008", stage: "closing",
    borrowerFirstName: "Priya",   borrowerLastName: "Sharma",    borrowerEmail: "p.sharma@example.com",   borrowerPhone: "206-555-8008",
    propertyAddress: "1200 5th Ave", propertyCity: "Seattle", propertyState: "WA", propertyZip: "98101",
    propertyType: "sfr", productType: "fix_and_flip", loanPurpose: "purchase",
    loanAmount: 580000, propertyValue: 780000, interestRate: 10.5, termMonths: 9, ltv: 74.4,
    originationFee: 11600, originationFeePercent: 2.0, paymentType: "interest_only",
  },
];

// Loans for the 2 funded deals (APP-DEMO-001 and APP-DEMO-006)
const LOANS_EXTRA = [
  {
    loanNumber: "LN-DEMO-002",
    borrowerFirstName: "Angela", borrowerLastName: "Martinez", borrowerEmail: "a.martinez@example.com",
    productType: "bridge_loan", paymentType: "interest_only",
    originalPrincipal: 3200000, currentPrincipal: 3120000,
    interestRate: 8.75, termMonths: 24, paymentFrequency: "monthly",
    fundedDate: fmt(daysAgo(118)), firstPaymentDate: fmt(daysAgo(88)),
    maturityDate: fmt(daysFromNow(606)),
    nextPaymentDate: fmt(daysFromNow(2)),
    nextPaymentAmount: 23333.33,
    status: "active", daysDelinquent: 0,
    totalInterestPaid: 56000, totalPrincipalPaid: 80000, totalFeesPaid: 64000,
  },
];

// Payments for existing loans
const PAYMENTS = [
  // LN-2025-0001 (James Thornton, tenantId 1, loanId 1) — 3 monthly payments
  { loanId: null, loanNumber: "LN-2025-0001", amount: 2770.83, type: "interest", status: "completed", method: "wire", daysAgo: 60, note: "Monthly interest — Feb" },
  { loanId: null, loanNumber: "LN-2025-0001", amount: 2770.83, type: "interest", status: "completed", method: "wire", daysAgo: 30, note: "Monthly interest — Mar" },
  { loanId: null, loanNumber: "LN-2025-0001", amount: 2770.83, type: "interest", status: "completed", method: "ach",  daysAgo:  2, note: "Monthly interest — Apr" },
];

// ─── Main ─────────────────────────────────────────────────────────────────────
async function main() {
  const conn = await mysql.createConnection(process.env.DATABASE_URL);
  console.log("🌱  Starting demo seed for tenant", TENANT_ID);

  // ── 1. Leads ──────────────────────────────────────────────────────────────
  const [existingLeads] = await conn.execute(
    "SELECT COUNT(*) as cnt FROM leads WHERE tenantId = ? AND email LIKE '%example.com'",
    [TENANT_ID]
  );
  if (existingLeads[0].cnt > 0) {
    console.log(`  ⏭  Leads already seeded (${existingLeads[0].cnt}), skipping.`);
  } else {
    for (const l of LEADS) {
      await conn.execute(
        `INSERT INTO leads (tenantId, firstName, lastName, email, phone, source, status,
          propertyAddress, propertyType, propertyValue,
          requestedAmount, productType, notes, createdAt, updatedAt)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,NOW(),NOW())`,
        [TENANT_ID, l.firstName, l.lastName, l.email, l.phone, l.source, l.status,
         l.propertyAddress, 'sfr', l.propertyValue,
         l.loanAmount, l.productType, l.notes]
      );
    }
    console.log(`  ✅  Inserted ${LEADS.length} leads.`);
  }

  // ── 2. Deals ──────────────────────────────────────────────────────────────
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
    for (const d of DEALS) {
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
         d.originationFee, d.originationFeePercent, d.paymentType, 0,
         d.fundedDate ?? null]
      );
      dealIdMap[d.loanNumber] = res.insertId;
    }
    console.log(`  ✅  Inserted ${DEALS.length} deals.`);
  }

  // ── 3. Extra Loans ────────────────────────────────────────────────────────
  const [existingExtraLoans] = await conn.execute(
    "SELECT COUNT(*) as cnt FROM loans WHERE tenantId = ? AND loanNumber LIKE 'LN-DEMO-%'",
    [TENANT_ID]
  );
  if (existingExtraLoans[0].cnt > 0) {
    console.log(`  ⏭  Extra loans already seeded, skipping.`);
  } else {
    const dealId = dealIdMap["APP-DEMO-006"] ?? null;
    for (const l of LOANS_EXTRA) {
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
    console.log(`  ✅  Inserted ${LOANS_EXTRA.length} extra loans.`);
  }

  // ── 4. Payments for LN-2025-0001 ─────────────────────────────────────────
  const [existingPayments] = await conn.execute(
    "SELECT COUNT(*) as cnt FROM payment_transactions WHERE tenantId = ? AND notes LIKE 'Monthly interest%'",
    [TENANT_ID]
  );
  if (existingPayments[0].cnt > 0) {
    console.log(`  ⏭  Demo payments already seeded (${existingPayments[0].cnt}), skipping.`);
  } else {
    // Get loanId for LN-2025-0001
    const [loanRows] = await conn.execute(
      "SELECT id FROM loans WHERE tenantId = ? AND loanNumber = 'LN-2025-0001' LIMIT 1",
      [TENANT_ID]
    );
    const loanId = loanRows[0]?.id ?? null;
    if (loanId) {
      for (const p of PAYMENTS) {
        const paidAt = fmt(daysAgo(p.daysAgo));
        await conn.execute(
          `INSERT INTO payment_transactions
            (tenantId, loanId, amount, transactionType, status, paymentMethod, notes, paymentDate, effectiveDate, createdAt, updatedAt)
           VALUES (?,?,?,?,?,?,?,?,?,NOW(),NOW())`,
          [TENANT_ID, loanId, p.amount, p.type, p.status, p.method, p.note, paidAt, paidAt]
        );
      }
      console.log(`  ✅  Inserted ${PAYMENTS.length} demo payments.`);
    } else {
      console.log("  ⚠️  LN-2025-0001 not found, skipping payments.");
    }
  }

  // ── 5. Stamp lastActiveAt on tenant 1 ────────────────────────────────────
  await conn.execute(
    "UPDATE tenants SET lastActiveAt = NOW() WHERE id = ?",
    [TENANT_ID]
  );
  console.log("  ✅  Stamped lastActiveAt on tenant 1.");

  await conn.end();
  console.log("\n🎉  Demo seed complete!");
}

main().catch(err => { console.error(err); process.exit(1); });
