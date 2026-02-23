-- ============================================================
-- Mortgage Automator — Comprehensive Seed Data
-- Tenant ID: 1 | Owner User ID: 4
-- ============================================================

-- ── 1. LEADS (10 records across all pipeline stages) ─────────────────────────
INSERT INTO leads (tenantId, assignedTo, firstName, lastName, email, phone, companyName, loanPurpose, requestedAmount, propertyAddress, propertyType, propertyValue, ltv, creditScore, source, status, priority, notes, createdAt) VALUES
(1, 4, 'Marcus', 'Wellington', 'marcus.wellington@gmail.com', '(310) 555-0101', NULL, 'Purchase', 840000, '4821 Sunset Blvd, Los Angeles, CA 90028', 'single_family', 1200000, 70.00, 720, 'referral', 'new', 'high', 'Referred by Acme Capital. Strong borrower, urgent timeline.', DATE_SUB(NOW(), INTERVAL 2 DAY)),
(1, 4, 'Priya', 'Sharma', 'priya.sharma@techcorp.com', '(415) 555-0202', 'TechCorp LLC', 'Refinance', 1960000, '1100 Market St, San Francisco, CA 94102', 'mixed_use', 2800000, 70.00, 740, 'website', 'contacted', 'high', 'Wants to pull equity for expansion. Pre-approved elsewhere.', DATE_SUB(NOW(), INTERVAL 5 DAY)),
(1, 4, 'Derek', 'Fontaine', 'derek.fontaine@email.com', '(305) 555-0303', NULL, 'Fix & Flip', 476000, '3302 Ocean Dr, Miami, FL 33139', 'single_family', 680000, 70.00, 695, 'broker', 'qualified', 'medium', 'Experienced flipper, 12 completed projects. ARV $850K.', DATE_SUB(NOW(), INTERVAL 8 DAY)),
(1, 4, 'Sandra', 'Kowalski', 'sandra.k@realty.com', '(312) 555-0404', 'Kowalski Realty', 'Construction', 3850000, '7700 N Michigan Ave, Chicago, IL 60611', 'commercial', 5500000, 70.00, 710, 'direct', 'proposal', 'high', 'Ground-up construction. 24-month term requested. Strong guarantor.', DATE_SUB(NOW(), INTERVAL 12 DAY)),
(1, 4, 'James', 'Okafor', 'james.okafor@invest.com', '(212) 555-0505', 'Okafor Investments', 'Bridge', 2240000, '520 Park Ave, New York, NY 10022', 'multifamily', 3200000, 70.00, 755, 'referral', 'negotiation', 'high', 'Needs bridge to close before permanent financing. 6-month term.', DATE_SUB(NOW(), INTERVAL 15 DAY)),
(1, 4, 'Chloe', 'Beaumont', 'chloe.beaumont@gmail.com', '(617) 555-0606', NULL, 'Purchase', 617500, '88 Beacon St, Boston, MA 02108', 'single_family', 950000, 65.00, 680, 'website', 'converted', 'medium', 'Converted to deal. First-time investor.', DATE_SUB(NOW(), INTERVAL 20 DAY)),
(1, 4, 'Raj', 'Patel', 'raj.patel@pateldevelopment.com', '(602) 555-0707', 'Patel Development', 'Construction', 2870000, '2200 E Camelback Rd, Phoenix, AZ 85016', 'commercial', 4100000, 70.00, 725, 'broker', 'qualified', 'high', 'Retail strip mall development. Strong pre-leasing.', DATE_SUB(NOW(), INTERVAL 22 DAY)),
(1, 4, 'Natalie', 'Cruz', 'natalie.cruz@email.com', '(713) 555-0808', NULL, 'Fix & Flip', 364000, '4455 Westheimer Rd, Houston, TX 77027', 'single_family', 520000, 70.00, 660, 'direct', 'new', 'low', 'Needs quick close. Property needs significant rehab.', DATE_SUB(NOW(), INTERVAL 1 DAY)),
(1, 4, 'Thomas', 'Bergmann', 'thomas.bergmann@bergmannco.com', '(206) 555-0909', 'Bergmann Co.', 'Refinance', 4320000, '1400 5th Ave, Seattle, WA 98101', 'office', 7200000, 60.00, 760, 'referral', 'contacted', 'medium', 'Cash-out refi on stabilized office building. Long-term hold.', DATE_SUB(NOW(), INTERVAL 7 DAY)),
(1, 4, 'Aisha', 'Johnson', 'aisha.j@gmail.com', '(404) 555-1010', NULL, 'Purchase', 336000, '3300 Peachtree Rd NE, Atlanta, GA 30326', 'single_family', 480000, 70.00, 640, 'website', 'new', 'low', 'First inquiry. Needs pre-qualification call.', NOW());

-- Mark one lead as archived (soft delete)
UPDATE leads SET deletedAt = DATE_SUB(NOW(), INTERVAL 3 DAY) WHERE email = 'aisha.j@gmail.com';

-- ── 2. DEALS (9 new deals across all origination stages) ─────────────────────
INSERT INTO deals (tenantId, loanNumber, borrowerFirstName, borrowerLastName, borrowerEmail, borrowerPhone, borrowerCompany, propertyAddress, propertyCity, propertyState, propertyZip, propertyType, propertyValue, loanAmount, ltv, interestRate, termMonths, productType, stage, assignedLO, assignedUW, createdAt) VALUES
(1, 'LN-2025-0002', 'Priya', 'Sharma', 'priya.sharma@techcorp.com', '(415) 555-0202', 'TechCorp LLC', '1100 Market St', 'San Francisco', 'CA', '94102', 'mixed_use', 2800000, 1960000, 70.00, 9.50, 18, 'bridge', 'intake', 4, 4, DATE_SUB(NOW(), INTERVAL 18 DAY)),
(1, 'LN-2025-0003', 'Derek', 'Fontaine', 'derek.fontaine@email.com', '(305) 555-0303', NULL, '3302 Ocean Dr', 'Miami', 'FL', '33139', 'single_family', 680000, 476000, 70.00, 11.00, 12, 'bridge', 'review', 4, 4, DATE_SUB(NOW(), INTERVAL 16 DAY)),
(1, 'LN-2025-0004', 'Sandra', 'Kowalski', 'sandra.k@realty.com', '(312) 555-0404', 'Kowalski Realty', '7700 N Michigan Ave', 'Chicago', 'IL', '60611', 'commercial', 5500000, 3850000, 70.00, 10.25, 24, 'construction', 'approved', 4, 4, DATE_SUB(NOW(), INTERVAL 14 DAY)),
(1, 'LN-2025-0005', 'James', 'Okafor', 'james.okafor@invest.com', '(212) 555-0505', 'Okafor Investments', '520 Park Ave', 'New York', 'NY', '10022', 'multifamily', 3200000, 2240000, 70.00, 9.75, 6, 'bridge', 'closing', 4, 4, DATE_SUB(NOW(), INTERVAL 10 DAY)),
(1, 'LN-2025-0006', 'Chloe', 'Beaumont', 'chloe.beaumont@gmail.com', '(617) 555-0606', NULL, '88 Beacon St', 'Boston', 'MA', '02108', 'single_family', 950000, 617500, 65.00, 10.50, 12, 'bridge', 'funded', 4, 4, DATE_SUB(NOW(), INTERVAL 25 DAY)),
(1, 'LN-2025-0007', 'Raj', 'Patel', 'raj.patel@pateldevelopment.com', '(602) 555-0707', 'Patel Development', '2200 E Camelback Rd', 'Phoenix', 'AZ', '85016', 'commercial', 4100000, 2870000, 70.00, 10.75, 24, 'construction', 'review', 4, 4, DATE_SUB(NOW(), INTERVAL 11 DAY)),
(1, 'LN-2025-0008', 'Marcus', 'Wellington', 'marcus.wellington@gmail.com', '(310) 555-0101', NULL, '4821 Sunset Blvd', 'Los Angeles', 'CA', '90028', 'single_family', 1200000, 840000, 70.00, 9.25, 12, 'bridge', 'intake', 4, 4, DATE_SUB(NOW(), INTERVAL 2 DAY)),
(1, 'LN-2025-0009', 'Thomas', 'Bergmann', 'thomas.bergmann@bergmannco.com', '(206) 555-0909', 'Bergmann Co.', '1400 5th Ave', 'Seattle', 'WA', '98101', 'office', 7200000, 4320000, 60.00, 8.75, 36, 'commercial', 'approved', 4, 4, DATE_SUB(NOW(), INTERVAL 9 DAY)),
(1, 'LN-2025-0010', 'Natalie', 'Cruz', 'natalie.cruz@email.com', '(713) 555-0808', NULL, '4455 Westheimer Rd', 'Houston', 'TX', '77027', 'single_family', 520000, 364000, 70.00, 11.50, 9, 'bridge', 'declined', 4, 4, DATE_SUB(NOW(), INTERVAL 5 DAY));

-- ── 3. DEAL CONDITIONS ────────────────────────────────────────────────────────
-- Deal 5 (LN-2025-0002 - intake)
INSERT INTO deal_conditions (dealId, tenantId, conditionType, category, title, description, status, dueDate, assignedTo, createdBy, createdAt) VALUES
(5, 1, 'ptd', 'financial', 'Appraisal Report', 'Full appraisal from approved appraiser required', 'open', DATE_ADD(NOW(), INTERVAL 7 DAY), 4, 4, NOW()),
(5, 1, 'ptd', 'financial', 'Borrower Financial Statements', '2 years personal and business tax returns', 'satisfied', DATE_ADD(NOW(), INTERVAL 5 DAY), 4, 4, NOW()),
(5, 1, 'ptd', 'legal', 'Title Commitment', 'Preliminary title report and commitment', 'open', DATE_ADD(NOW(), INTERVAL 10 DAY), 4, 4, NOW()),
-- Deal 6 (LN-2025-0003 - review)
(6, 1, 'ptd', 'property', 'Property Inspection Report', 'Full inspection including structural and electrical', 'satisfied', DATE_ADD(NOW(), INTERVAL 3 DAY), 4, 4, NOW()),
(6, 1, 'ptd', 'financial', 'Renovation Budget', 'Detailed line-item renovation budget from licensed contractor', 'open', DATE_ADD(NOW(), INTERVAL 5 DAY), 4, 4, NOW()),
(6, 1, 'ptc', 'legal', 'Contractor License Verification', 'Verify general contractor license and insurance', 'open', DATE_ADD(NOW(), INTERVAL 7 DAY), 4, 4, NOW()),
-- Deal 7 (LN-2025-0004 - approved)
(7, 1, 'ptd', 'legal', 'Construction Plans', 'Approved architectural and engineering plans', 'satisfied', DATE_ADD(NOW(), INTERVAL 2 DAY), 4, 4, NOW()),
(7, 1, 'ptd', 'legal', 'Building Permit', 'Active building permit from city', 'satisfied', DATE_ADD(NOW(), INTERVAL 1 DAY), 4, 4, NOW()),
(7, 1, 'ptc', 'financial', 'Construction Budget', 'Detailed construction budget with contingency', 'satisfied', DATE_ADD(NOW(), INTERVAL 3 DAY), 4, 4, NOW()),
(7, 1, 'ptp', 'insurance', 'Hazard Insurance', 'Builder risk insurance policy in force', 'open', DATE_ADD(NOW(), INTERVAL 14 DAY), 4, 4, NOW()),
-- Deal 8 (LN-2025-0005 - closing)
(8, 1, 'ptd', 'financial', 'Payoff Statement', 'Payoff statement from existing lender', 'satisfied', DATE_SUB(NOW(), INTERVAL 2 DAY), 4, 4, NOW()),
(8, 1, 'ptd', 'legal', 'Title Insurance Commitment', 'ALTA lender title insurance commitment', 'satisfied', DATE_SUB(NOW(), INTERVAL 1 DAY), 4, 4, NOW()),
(8, 1, 'ptp', 'financial', 'Wiring Instructions', 'Confirmed wire instructions from title company', 'satisfied', NOW(), 4, 4, NOW()),
(8, 1, 'ptp', 'insurance', 'Hazard Insurance Binder', 'Insurance binder naming lender as additional insured', 'open', DATE_ADD(NOW(), INTERVAL 1 DAY), 4, 4, NOW());

-- ── 4. DEAL DOCUMENTS ─────────────────────────────────────────────────────────
INSERT INTO deal_documents (dealId, tenantId, name, documentType, category, status, isRequired, uploadedBy, createdAt) VALUES
(5, 1, 'Appraisal_1100_Market_St.pdf', 'appraisal', 'appraisal', 'pending', 1, 4, NOW()),
(5, 1, 'TechCorp_Tax_Returns_2023.pdf', 'tax_return', 'financial', 'approved', 1, 4, NOW()),
(5, 1, 'TechCorp_Tax_Returns_2022.pdf', 'tax_return', 'financial', 'approved', 1, 4, NOW()),
(5, 1, 'Title_Commitment_1100_Market.pdf', 'title', 'title', 'pending', 1, 4, NOW()),
(6, 1, 'Property_Inspection_3302_Ocean.pdf', 'inspection', 'property', 'approved', 1, 4, NOW()),
(6, 1, 'Renovation_Budget_Ocean_Dr.xlsx', 'budget', 'financial', 'pending', 1, 4, NOW()),
(7, 1, 'Architectural_Plans_Michigan_Ave.pdf', 'plans', 'legal', 'approved', 1, 4, NOW()),
(7, 1, 'Building_Permit_Chicago.pdf', 'permit', 'legal', 'approved', 1, 4, NOW()),
(7, 1, 'Construction_Budget_Michigan.xlsx', 'budget', 'financial', 'approved', 1, 4, NOW()),
(8, 1, 'Payoff_Statement_Park_Ave.pdf', 'payoff_statement', 'financial', 'approved', 1, 4, NOW()),
(8, 1, 'Title_Commitment_Park_Ave.pdf', 'title', 'title', 'approved', 1, 4, NOW()),
(9, 1, 'Purchase_Agreement_Beacon_St.pdf', 'purchase_agreement', 'legal', 'approved', 1, 4, NOW()),
(9, 1, 'Appraisal_88_Beacon_St.pdf', 'appraisal', 'appraisal', 'approved', 1, 4, NOW());

-- ── 5. DEAL NOTES ─────────────────────────────────────────────────────────────
INSERT INTO deal_notes (dealId, tenantId, userId, userEmail, userName, content, isPinned, createdAt) VALUES
(5, 1, 4, 'vivghai@gmail.com', 'Vivek Ghai', 'Borrower confirmed they have a term sheet from another lender at 10.25%. We need to move quickly on pricing.', 1, DATE_SUB(NOW(), INTERVAL 17 DAY)),
(5, 1, 4, 'vivghai@gmail.com', 'Vivek Ghai', 'Appraisal ordered. ETA 7 business days. Property is fully leased at $38/sqft.', 0, DATE_SUB(NOW(), INTERVAL 15 DAY)),
(6, 1, 4, 'vivghai@gmail.com', 'Vivek Ghai', 'Borrower has 12 completed flips in Miami-Dade. Excellent track record. ARV supported by 3 comps.', 1, DATE_SUB(NOW(), INTERVAL 14 DAY)),
(6, 1, 4, 'vivghai@gmail.com', 'Vivek Ghai', 'Renovation budget received. $145K total. Contractor is licensed and insured.', 0, DATE_SUB(NOW(), INTERVAL 12 DAY)),
(7, 1, 4, 'vivghai@gmail.com', 'Vivek Ghai', 'Construction loan approved by credit committee. Draw schedule: 5 draws over 24 months.', 1, DATE_SUB(NOW(), INTERVAL 13 DAY)),
(7, 1, 4, 'vivghai@gmail.com', 'Vivek Ghai', 'Building permit issued by City of Chicago on 2/10/2025. Construction start date: 3/1/2025.', 0, DATE_SUB(NOW(), INTERVAL 11 DAY)),
(8, 1, 4, 'vivghai@gmail.com', 'Vivek Ghai', 'Closing scheduled for next Friday. Title company confirmed wire instructions.', 1, DATE_SUB(NOW(), INTERVAL 9 DAY)),
(8, 1, 4, 'vivghai@gmail.com', 'Vivek Ghai', 'Borrower confirmed they have a buyer lined up for the property at $3.8M. Exit strategy solid.', 0, DATE_SUB(NOW(), INTERVAL 8 DAY)),
(9, 1, 4, 'vivghai@gmail.com', 'Vivek Ghai', 'Loan funded on 1/15/2025. First payment due 2/15/2025. Borrower very responsive.', 1, DATE_SUB(NOW(), INTERVAL 24 DAY));

-- ── 6. DEAL TIMELINE ──────────────────────────────────────────────────────────
INSERT INTO deal_timeline (dealId, tenantId, userId, userEmail, userName, eventType, title, description, metadata, createdAt) VALUES
(5, 1, 4, 'vivghai@gmail.com', 'Vivek Ghai', 'stage_change', 'Deal moved to Intake', 'Deal moved to Intake stage', '{"from": null, "to": "intake"}', DATE_SUB(NOW(), INTERVAL 18 DAY)),
(5, 1, 4, 'vivghai@gmail.com', 'Vivek Ghai', 'document_uploaded', 'Tax Returns 2023 uploaded', 'TechCorp_Tax_Returns_2023.pdf uploaded', '{}', DATE_SUB(NOW(), INTERVAL 16 DAY)),
(6, 1, 4, 'vivghai@gmail.com', 'Vivek Ghai', 'stage_change', 'Deal moved to Review', 'Deal moved to Review stage', '{"from": "intake", "to": "review"}', DATE_SUB(NOW(), INTERVAL 14 DAY)),
(6, 1, 4, 'vivghai@gmail.com', 'Vivek Ghai', 'document_uploaded', 'Inspection report uploaded', 'Property_Inspection_3302_Ocean.pdf uploaded', '{}', DATE_SUB(NOW(), INTERVAL 13 DAY)),
(7, 1, 4, 'vivghai@gmail.com', 'Vivek Ghai', 'stage_change', 'Deal moved to Approved', 'Deal moved to Approved stage', '{"from": "review", "to": "approved"}', DATE_SUB(NOW(), INTERVAL 12 DAY)),
(7, 1, 4, 'vivghai@gmail.com', 'Vivek Ghai', 'condition_satisfied', 'Construction Plans satisfied', 'Condition Construction Plans marked as satisfied', '{}', DATE_SUB(NOW(), INTERVAL 11 DAY)),
(7, 1, 4, 'vivghai@gmail.com', 'Vivek Ghai', 'condition_satisfied', 'Building Permit satisfied', 'Condition Building Permit marked as satisfied', '{}', DATE_SUB(NOW(), INTERVAL 10 DAY)),
(8, 1, 4, 'vivghai@gmail.com', 'Vivek Ghai', 'stage_change', 'Deal moved to Closing', 'Deal moved to Closing stage', '{"from": "approved", "to": "closing"}', DATE_SUB(NOW(), INTERVAL 9 DAY)),
(8, 1, 4, 'vivghai@gmail.com', 'Vivek Ghai', 'esign_sent', 'Loan agreement sent for e-signature', 'Bridge loan agreement sent to James Okafor for signature', '{}', DATE_SUB(NOW(), INTERVAL 10 DAY)),
(8, 1, 4, 'vivghai@gmail.com', 'Vivek Ghai', 'esign_completed', 'Loan agreement signed', 'Bridge loan agreement signed by all parties', '{}', DATE_SUB(NOW(), INTERVAL 8 DAY)),
(9, 1, 4, 'vivghai@gmail.com', 'Vivek Ghai', 'stage_change', 'Deal moved to Funded', 'Deal moved to Funded stage', '{"from": "closing", "to": "funded"}', DATE_SUB(NOW(), INTERVAL 25 DAY)),
(9, 1, 4, 'vivghai@gmail.com', 'Vivek Ghai', 'loan_activated', 'Loan LN-2025-0006 activated', 'Loan activated and servicing commenced', '{}', DATE_SUB(NOW(), INTERVAL 25 DAY));

-- ── 7. LOANS (7 new loans) ────────────────────────────────────────────────────
INSERT INTO loans (dealId, tenantId, loanNumber, borrowerFirstName, borrowerLastName, borrowerEmail, borrowerPhone, productType, paymentType, originalPrincipal, currentPrincipal, interestRate, termMonths, paymentFrequency, currency, jurisdiction, fundedDate, firstPaymentDate, maturityDate, nextPaymentDate, nextPaymentAmount, accruedInterest, totalInterestPaid, totalPrincipalPaid, status, daysDelinquent, assignedSV, createdAt) VALUES
(5, 1, 'LN-2025-0002', 'Priya', 'Sharma', 'priya.sharma@techcorp.com', '(415) 555-0202', 'bridge', 'interest_only', 1960000.00, 1960000.00, 0.0950, 18, 'monthly', 'USD', 'CA', DATE_SUB(NOW(), INTERVAL 6 MONTH), DATE_SUB(NOW(), INTERVAL 5 MONTH), DATE_ADD(NOW(), INTERVAL 12 MONTH), DATE_ADD(NOW(), INTERVAL 25 DAY), 15508.33, 2584.72, 93050.00, 0.00, 'active', 0, 4, DATE_SUB(NOW(), INTERVAL 6 MONTH)),
(7, 1, 'LN-2025-0004', 'Sandra', 'Kowalski', 'sandra.k@realty.com', '(312) 555-0404', 'construction', 'interest_only', 3850000.00, 3850000.00, 0.1025, 24, 'monthly', 'USD', 'IL', DATE_SUB(NOW(), INTERVAL 3 MONTH), DATE_SUB(NOW(), INTERVAL 2 MONTH), DATE_ADD(NOW(), INTERVAL 21 MONTH), DATE_ADD(NOW(), INTERVAL 28 DAY), 32885.42, 3288.54, 98656.25, 0.00, 'active', 0, 4, DATE_SUB(NOW(), INTERVAL 3 MONTH)),
(6, 1, 'LN-2025-0003', 'Derek', 'Fontaine', 'derek.fontaine@email.com', '(305) 555-0303', 'bridge', 'interest_only', 476000.00, 476000.00, 0.1100, 12, 'monthly', 'USD', 'FL', DATE_SUB(NOW(), INTERVAL 8 MONTH), DATE_SUB(NOW(), INTERVAL 7 MONTH), DATE_ADD(NOW(), INTERVAL 4 MONTH), DATE_SUB(NOW(), INTERVAL 45 DAY), 4363.33, 19634.67, 26180.00, 0.00, 'delinquent', 45, 4, DATE_SUB(NOW(), INTERVAL 8 MONTH)),
(8, 1, 'LN-2025-0005', 'James', 'Okafor', 'james.okafor@invest.com', '(212) 555-0505', 'bridge', 'interest_only', 2240000.00, 2240000.00, 0.0975, 6, 'monthly', 'USD', 'NY', DATE_SUB(NOW(), INTERVAL 2 MONTH), DATE_SUB(NOW(), INTERVAL 1 MONTH), DATE_ADD(NOW(), INTERVAL 4 MONTH), DATE_ADD(NOW(), INTERVAL 15 DAY), 18200.00, 1820.00, 18200.00, 0.00, 'active', 0, 4, DATE_SUB(NOW(), INTERVAL 2 MONTH)),
(9, 1, 'LN-2025-0006', 'Chloe', 'Beaumont', 'chloe.beaumont@gmail.com', '(617) 555-0606', 'bridge', 'interest_only', 617500.00, 0.00, 0.1050, 12, 'monthly', 'USD', 'MA', DATE_SUB(NOW(), INTERVAL 14 MONTH), DATE_SUB(NOW(), INTERVAL 13 MONTH), DATE_SUB(NOW(), INTERVAL 2 MONTH), NULL, NULL, 0.00, 77906.25, 617500.00, 'paid_off', 0, 4, DATE_SUB(NOW(), INTERVAL 14 MONTH)),
(10, 1, 'LN-2025-0007', 'Raj', 'Patel', 'raj.patel@pateldevelopment.com', '(602) 555-0707', 'construction', 'interest_only', 2870000.00, 2870000.00, 0.1075, 24, 'monthly', 'USD', 'AZ', DATE_SUB(NOW(), INTERVAL 1 MONTH), NOW(), DATE_ADD(NOW(), INTERVAL 23 MONTH), DATE_ADD(NOW(), INTERVAL 30 DAY), 25703.75, 2570.38, 0.00, 0.00, 'active', 0, 4, DATE_SUB(NOW(), INTERVAL 1 MONTH)),
(NULL, 1, 'LN-2024-0001', 'Robert', 'Harrington', 'r.harrington@email.com', '(702) 555-1111', 'bridge', 'interest_only', 890000.00, 890000.00, 0.1200, 12, 'monthly', 'USD', 'NV', DATE_SUB(NOW(), INTERVAL 18 MONTH), DATE_SUB(NOW(), INTERVAL 17 MONTH), DATE_SUB(NOW(), INTERVAL 6 MONTH), DATE_SUB(NOW(), INTERVAL 120 DAY), 8900.00, 106800.00, 0.00, 0.00, 'default', 120, 4, DATE_SUB(NOW(), INTERVAL 18 MONTH));

-- ── 8. LOAN SCHEDULE (for key loans) ─────────────────────────────────────────
-- Loan 2 (Priya Sharma - 6 paid, 12 upcoming)
INSERT INTO loan_schedule (loanId, tenantId, periodNumber, dueDate, openingBalance, principalDue, interestDue, totalDue, closingBalance, status, paidDate, paidAmount, paidPrincipal, paidInterest, createdAt) VALUES
(2, 1, 1, DATE_SUB(NOW(), INTERVAL 5 MONTH), 1960000.00, 0.00, 15508.33, 15508.33, 1960000.00, 'paid', DATE_SUB(NOW(), INTERVAL 5 MONTH), 15508.33, 0.00, 15508.33, DATE_SUB(NOW(), INTERVAL 6 MONTH)),
(2, 1, 2, DATE_SUB(NOW(), INTERVAL 4 MONTH), 1960000.00, 0.00, 15508.33, 15508.33, 1960000.00, 'paid', DATE_SUB(NOW(), INTERVAL 4 MONTH), 15508.33, 0.00, 15508.33, DATE_SUB(NOW(), INTERVAL 6 MONTH)),
(2, 1, 3, DATE_SUB(NOW(), INTERVAL 3 MONTH), 1960000.00, 0.00, 15508.33, 15508.33, 1960000.00, 'paid', DATE_SUB(NOW(), INTERVAL 3 MONTH), 15508.33, 0.00, 15508.33, DATE_SUB(NOW(), INTERVAL 6 MONTH)),
(2, 1, 4, DATE_SUB(NOW(), INTERVAL 2 MONTH), 1960000.00, 0.00, 15508.33, 15508.33, 1960000.00, 'paid', DATE_SUB(NOW(), INTERVAL 2 MONTH), 15508.33, 0.00, 15508.33, DATE_SUB(NOW(), INTERVAL 6 MONTH)),
(2, 1, 5, DATE_SUB(NOW(), INTERVAL 1 MONTH), 1960000.00, 0.00, 15508.33, 15508.33, 1960000.00, 'paid', DATE_SUB(NOW(), INTERVAL 1 MONTH), 15508.33, 0.00, 15508.33, DATE_SUB(NOW(), INTERVAL 6 MONTH)),
(2, 1, 6, NOW(), 1960000.00, 0.00, 15508.33, 15508.33, 1960000.00, 'paid', NOW(), 15508.33, 0.00, 15508.33, DATE_SUB(NOW(), INTERVAL 6 MONTH)),
(2, 1, 7, DATE_ADD(NOW(), INTERVAL 1 MONTH), 1960000.00, 0.00, 15508.33, 15508.33, 1960000.00, 'upcoming', NULL, NULL, NULL, NULL, DATE_SUB(NOW(), INTERVAL 6 MONTH)),
(2, 1, 8, DATE_ADD(NOW(), INTERVAL 2 MONTH), 1960000.00, 0.00, 15508.33, 15508.33, 1960000.00, 'upcoming', NULL, NULL, NULL, NULL, DATE_SUB(NOW(), INTERVAL 6 MONTH)),
(2, 1, 9, DATE_ADD(NOW(), INTERVAL 3 MONTH), 1960000.00, 0.00, 15508.33, 15508.33, 1960000.00, 'upcoming', NULL, NULL, NULL, NULL, DATE_SUB(NOW(), INTERVAL 6 MONTH)),
(2, 1, 10, DATE_ADD(NOW(), INTERVAL 4 MONTH), 1960000.00, 0.00, 15508.33, 15508.33, 1960000.00, 'upcoming', NULL, NULL, NULL, NULL, DATE_SUB(NOW(), INTERVAL 6 MONTH)),
(2, 1, 11, DATE_ADD(NOW(), INTERVAL 5 MONTH), 1960000.00, 0.00, 15508.33, 15508.33, 1960000.00, 'upcoming', NULL, NULL, NULL, NULL, DATE_SUB(NOW(), INTERVAL 6 MONTH)),
(2, 1, 12, DATE_ADD(NOW(), INTERVAL 6 MONTH), 1960000.00, 0.00, 15508.33, 15508.33, 1960000.00, 'upcoming', NULL, NULL, NULL, NULL, DATE_SUB(NOW(), INTERVAL 6 MONTH)),
(2, 1, 18, DATE_ADD(NOW(), INTERVAL 12 MONTH), 1960000.00, 1960000.00, 15508.33, 1975508.33, 0.00, 'upcoming', NULL, NULL, NULL, NULL, DATE_SUB(NOW(), INTERVAL 6 MONTH));

-- Loan 4 (Derek Fontaine - delinquent)
INSERT INTO loan_schedule (loanId, tenantId, periodNumber, dueDate, openingBalance, principalDue, interestDue, totalDue, closingBalance, status, paidDate, paidAmount, paidPrincipal, paidInterest, createdAt) VALUES
(4, 1, 1, DATE_SUB(NOW(), INTERVAL 7 MONTH), 476000.00, 0.00, 4363.33, 4363.33, 476000.00, 'paid', DATE_SUB(NOW(), INTERVAL 7 MONTH), 4363.33, 0.00, 4363.33, DATE_SUB(NOW(), INTERVAL 8 MONTH)),
(4, 1, 2, DATE_SUB(NOW(), INTERVAL 6 MONTH), 476000.00, 0.00, 4363.33, 4363.33, 476000.00, 'paid', DATE_SUB(NOW(), INTERVAL 6 MONTH), 4363.33, 0.00, 4363.33, DATE_SUB(NOW(), INTERVAL 8 MONTH)),
(4, 1, 3, DATE_SUB(NOW(), INTERVAL 5 MONTH), 476000.00, 0.00, 4363.33, 4363.33, 476000.00, 'paid', DATE_SUB(NOW(), INTERVAL 5 MONTH), 4363.33, 0.00, 4363.33, DATE_SUB(NOW(), INTERVAL 8 MONTH)),
(4, 1, 4, DATE_SUB(NOW(), INTERVAL 4 MONTH), 476000.00, 0.00, 4363.33, 4363.33, 476000.00, 'paid', DATE_SUB(NOW(), INTERVAL 4 MONTH), 4363.33, 0.00, 4363.33, DATE_SUB(NOW(), INTERVAL 8 MONTH)),
(4, 1, 5, DATE_SUB(NOW(), INTERVAL 3 MONTH), 476000.00, 0.00, 4363.33, 4363.33, 476000.00, 'paid', DATE_SUB(NOW(), INTERVAL 3 MONTH), 4363.33, 0.00, 4363.33, DATE_SUB(NOW(), INTERVAL 8 MONTH)),
(4, 1, 6, DATE_SUB(NOW(), INTERVAL 2 MONTH), 476000.00, 0.00, 4363.33, 4363.33, 476000.00, 'paid', DATE_SUB(NOW(), INTERVAL 2 MONTH), 4363.33, 0.00, 4363.33, DATE_SUB(NOW(), INTERVAL 8 MONTH)),
(4, 1, 7, DATE_SUB(NOW(), INTERVAL 1 MONTH), 476000.00, 0.00, 4363.33, 4363.33, 476000.00, 'paid', DATE_SUB(NOW(), INTERVAL 1 MONTH), 4363.33, 0.00, 4363.33, DATE_SUB(NOW(), INTERVAL 8 MONTH)),
(4, 1, 8, DATE_SUB(NOW(), INTERVAL 45 DAY), 476000.00, 0.00, 4363.33, 4363.33, 476000.00, 'overdue', NULL, NULL, NULL, NULL, DATE_SUB(NOW(), INTERVAL 8 MONTH)),
(4, 1, 9, DATE_ADD(NOW(), INTERVAL 1 MONTH), 476000.00, 0.00, 4363.33, 4363.33, 476000.00, 'upcoming', NULL, NULL, NULL, NULL, DATE_SUB(NOW(), INTERVAL 8 MONTH)),
(4, 1, 12, DATE_ADD(NOW(), INTERVAL 4 MONTH), 476000.00, 476000.00, 4363.33, 480363.33, 0.00, 'upcoming', NULL, NULL, NULL, NULL, DATE_SUB(NOW(), INTERVAL 8 MONTH));

-- Loan 5 (James Okafor - 1 paid)
INSERT INTO loan_schedule (loanId, tenantId, periodNumber, dueDate, openingBalance, principalDue, interestDue, totalDue, closingBalance, status, paidDate, paidAmount, paidPrincipal, paidInterest, createdAt) VALUES
(5, 1, 1, DATE_SUB(NOW(), INTERVAL 1 MONTH), 2240000.00, 0.00, 18200.00, 18200.00, 2240000.00, 'paid', DATE_SUB(NOW(), INTERVAL 1 MONTH), 18200.00, 0.00, 18200.00, DATE_SUB(NOW(), INTERVAL 2 MONTH)),
(5, 1, 2, DATE_ADD(NOW(), INTERVAL 15 DAY), 2240000.00, 0.00, 18200.00, 18200.00, 2240000.00, 'upcoming', NULL, NULL, NULL, NULL, DATE_SUB(NOW(), INTERVAL 2 MONTH)),
(5, 1, 3, DATE_ADD(NOW(), INTERVAL 1 MONTH), 2240000.00, 0.00, 18200.00, 18200.00, 2240000.00, 'upcoming', NULL, NULL, NULL, NULL, DATE_SUB(NOW(), INTERVAL 2 MONTH)),
(5, 1, 4, DATE_ADD(NOW(), INTERVAL 2 MONTH), 2240000.00, 0.00, 18200.00, 18200.00, 2240000.00, 'upcoming', NULL, NULL, NULL, NULL, DATE_SUB(NOW(), INTERVAL 2 MONTH)),
(5, 1, 5, DATE_ADD(NOW(), INTERVAL 3 MONTH), 2240000.00, 0.00, 18200.00, 18200.00, 2240000.00, 'upcoming', NULL, NULL, NULL, NULL, DATE_SUB(NOW(), INTERVAL 2 MONTH)),
(5, 1, 6, DATE_ADD(NOW(), INTERVAL 4 MONTH), 2240000.00, 2240000.00, 18200.00, 2258200.00, 0.00, 'upcoming', NULL, NULL, NULL, NULL, DATE_SUB(NOW(), INTERVAL 2 MONTH));

-- ── 9. PAYMENT TRANSACTIONS ───────────────────────────────────────────────────
INSERT INTO payment_transactions (loanId, tenantId, transactionType, paymentMethod, amount, paymentDate, referenceNumber, status, allocatedPrincipal, allocatedInterest, allocatedFees, notes, createdAt) VALUES
-- Loan 2 (Priya Sharma - 6 payments)
(2, 1, 'payment', 'wire', 15508.33, DATE_SUB(NOW(), INTERVAL 5 MONTH), 'WIRE-20250115-001', 'completed', 0.00, 15508.33, 0.00, 'Monthly IO payment', DATE_SUB(NOW(), INTERVAL 5 MONTH)),
(2, 1, 'payment', 'wire', 15508.33, DATE_SUB(NOW(), INTERVAL 4 MONTH), 'WIRE-20250215-001', 'completed', 0.00, 15508.33, 0.00, 'Monthly IO payment', DATE_SUB(NOW(), INTERVAL 4 MONTH)),
(2, 1, 'payment', 'wire', 15508.33, DATE_SUB(NOW(), INTERVAL 3 MONTH), 'WIRE-20250315-001', 'completed', 0.00, 15508.33, 0.00, 'Monthly IO payment', DATE_SUB(NOW(), INTERVAL 3 MONTH)),
(2, 1, 'payment', 'wire', 15508.33, DATE_SUB(NOW(), INTERVAL 2 MONTH), 'WIRE-20250415-001', 'completed', 0.00, 15508.33, 0.00, 'Monthly IO payment', DATE_SUB(NOW(), INTERVAL 2 MONTH)),
(2, 1, 'payment', 'ach', 15508.33, DATE_SUB(NOW(), INTERVAL 1 MONTH), 'ACH-20250515-001', 'completed', 0.00, 15508.33, 0.00, 'Monthly IO payment', DATE_SUB(NOW(), INTERVAL 1 MONTH)),
(2, 1, 'payment', 'ach', 15508.33, NOW(), 'ACH-20250615-001', 'completed', 0.00, 15508.33, 0.00, 'Monthly IO payment', NOW()),
-- Loan 3 (Sandra Kowalski - 3 payments)
(3, 1, 'payment', 'wire', 32885.42, DATE_SUB(NOW(), INTERVAL 2 MONTH), 'WIRE-KOW-001', 'completed', 0.00, 32885.42, 0.00, 'Monthly IO payment', DATE_SUB(NOW(), INTERVAL 2 MONTH)),
(3, 1, 'payment', 'wire', 32885.42, DATE_SUB(NOW(), INTERVAL 1 MONTH), 'WIRE-KOW-002', 'completed', 0.00, 32885.42, 0.00, 'Monthly IO payment', DATE_SUB(NOW(), INTERVAL 1 MONTH)),
(3, 1, 'payment', 'wire', 32885.42, NOW(), 'WIRE-KOW-003', 'completed', 0.00, 32885.42, 0.00, 'Monthly IO payment', NOW()),
-- Loan 4 (Derek Fontaine - 7 payments)
(4, 1, 'payment', 'check', 4363.33, DATE_SUB(NOW(), INTERVAL 7 MONTH), 'CHK-FON-001', 'completed', 0.00, 4363.33, 0.00, 'Monthly IO payment', DATE_SUB(NOW(), INTERVAL 7 MONTH)),
(4, 1, 'payment', 'check', 4363.33, DATE_SUB(NOW(), INTERVAL 6 MONTH), 'CHK-FON-002', 'completed', 0.00, 4363.33, 0.00, 'Monthly IO payment', DATE_SUB(NOW(), INTERVAL 6 MONTH)),
(4, 1, 'payment', 'check', 4363.33, DATE_SUB(NOW(), INTERVAL 5 MONTH), 'CHK-FON-003', 'completed', 0.00, 4363.33, 0.00, 'Monthly IO payment', DATE_SUB(NOW(), INTERVAL 5 MONTH)),
(4, 1, 'payment', 'check', 4363.33, DATE_SUB(NOW(), INTERVAL 4 MONTH), 'CHK-FON-004', 'completed', 0.00, 4363.33, 0.00, 'Monthly IO payment', DATE_SUB(NOW(), INTERVAL 4 MONTH)),
(4, 1, 'payment', 'check', 4363.33, DATE_SUB(NOW(), INTERVAL 3 MONTH), 'CHK-FON-005', 'completed', 0.00, 4363.33, 0.00, 'Monthly IO payment', DATE_SUB(NOW(), INTERVAL 3 MONTH)),
(4, 1, 'payment', 'check', 4363.33, DATE_SUB(NOW(), INTERVAL 2 MONTH), 'CHK-FON-006', 'completed', 0.00, 4363.33, 0.00, 'Monthly IO payment', DATE_SUB(NOW(), INTERVAL 2 MONTH)),
(4, 1, 'payment', 'check', 4363.33, DATE_SUB(NOW(), INTERVAL 1 MONTH), 'CHK-FON-007', 'completed', 0.00, 4363.33, 0.00, 'Monthly IO payment', DATE_SUB(NOW(), INTERVAL 1 MONTH)),
-- Loan 5 (James Okafor - 1 payment)
(5, 1, 'payment', 'wire', 18200.00, DATE_SUB(NOW(), INTERVAL 1 MONTH), 'WIRE-OKF-001', 'completed', 0.00, 18200.00, 0.00, 'Monthly IO payment', DATE_SUB(NOW(), INTERVAL 1 MONTH));

-- ── 10. INVESTORS ─────────────────────────────────────────────────────────────
INSERT INTO investors (tenantId, name, email, phone, investorType, accreditedStatus, kycStatus, taxId, status, createdBy, createdAt) VALUES
(1, 'Blackstone Family Office', 'invest@blackstonefamily.com', '(212) 555-2001', 'institutional', 'accredited', 'approved', '12-3456789', 'active', 4, DATE_SUB(NOW(), INTERVAL 8 MONTH)),
(1, 'Pacific Rim Capital', 'deals@pacificrimcap.com', '(415) 555-2002', 'institutional', 'accredited', 'approved', '98-7654321', 'active', 4, DATE_SUB(NOW(), INTERVAL 7 MONTH)),
(1, 'Wellington Trust', 'trust@wellingtontrust.com', '(617) 555-2003', 'trust', 'accredited', 'approved', '45-6789012', 'active', 4, DATE_SUB(NOW(), INTERVAL 6 MONTH)),
(1, 'Dr. Robert Chen', 'rchen@email.com', '(650) 555-2004', 'individual', 'accredited', 'approved', '567-89-0123', 'active', 4, DATE_SUB(NOW(), INTERVAL 5 MONTH)),
(1, 'Apex Ventures LLC', 'invest@apexventures.com', '(310) 555-2005', 'institutional', 'accredited', 'approved', '23-4567890', 'active', 4, DATE_SUB(NOW(), INTERVAL 10 MONTH)),
(1, 'Meridian Capital Partners', 'info@meridiancap.com', '(212) 555-2006', 'institutional', 'accredited', 'approved', '34-5678901', 'active', 4, DATE_SUB(NOW(), INTERVAL 9 MONTH)),
(1, 'Sunrise Family Trust', 'admin@sunrisefamily.com', '(305) 555-2007', 'trust', 'accredited', 'pending', '56-7890123', 'active', 4, DATE_SUB(NOW(), INTERVAL 4 MONTH));

-- ── 11. INVESTOR SUBSCRIPTIONS ────────────────────────────────────────────────
INSERT INTO investor_subscriptions (investorId, fundId, committedAmount, fundedAmount, ownershipPct, status, subscriptionDate, fundedDate, createdAt) VALUES
(1, 1, 2500000.00, 2500000.00, 25.00, 'active', DATE_SUB(NOW(), INTERVAL 8 MONTH), DATE_SUB(NOW(), INTERVAL 8 MONTH), DATE_SUB(NOW(), INTERVAL 8 MONTH)),
(2, 1, 1500000.00, 1500000.00, 15.00, 'active', DATE_SUB(NOW(), INTERVAL 7 MONTH), DATE_SUB(NOW(), INTERVAL 7 MONTH), DATE_SUB(NOW(), INTERVAL 7 MONTH)),
(3, 1, 1000000.00, 1000000.00, 10.00, 'active', DATE_SUB(NOW(), INTERVAL 6 MONTH), DATE_SUB(NOW(), INTERVAL 6 MONTH), DATE_SUB(NOW(), INTERVAL 6 MONTH)),
(4, 1, 500000.00, 500000.00, 5.00, 'active', DATE_SUB(NOW(), INTERVAL 5 MONTH), DATE_SUB(NOW(), INTERVAL 5 MONTH), DATE_SUB(NOW(), INTERVAL 5 MONTH)),
(5, 2, 3000000.00, 3000000.00, 30.00, 'active', DATE_SUB(NOW(), INTERVAL 10 MONTH), DATE_SUB(NOW(), INTERVAL 10 MONTH), DATE_SUB(NOW(), INTERVAL 10 MONTH)),
(6, 2, 2000000.00, 2000000.00, 20.00, 'active', DATE_SUB(NOW(), INTERVAL 9 MONTH), DATE_SUB(NOW(), INTERVAL 9 MONTH), DATE_SUB(NOW(), INTERVAL 9 MONTH)),
(7, 2, 750000.00, 500000.00, 7.50, 'active', DATE_SUB(NOW(), INTERVAL 4 MONTH), DATE_SUB(NOW(), INTERVAL 4 MONTH), DATE_SUB(NOW(), INTERVAL 4 MONTH));

-- ── 12. CAPITAL CALLS ─────────────────────────────────────────────────────────
INSERT INTO capital_calls (fundId, tenantId, callNumber, totalAmount, callDate, dueDate, status, description, issuedBy, createdAt) VALUES
(1, 1, 1, 2000000.00, DATE_SUB(NOW(), INTERVAL 7 MONTH), DATE_SUB(NOW(), INTERVAL 6 MONTH), 'funded', 'Initial capital call for Fund 1 — first tranche', 4, DATE_SUB(NOW(), INTERVAL 7 MONTH)),
(1, 1, 2, 1500000.00, DATE_SUB(NOW(), INTERVAL 4 MONTH), DATE_SUB(NOW(), INTERVAL 3 MONTH), 'funded', 'Second capital call — loan originations Q4 2024', 4, DATE_SUB(NOW(), INTERVAL 4 MONTH)),
(1, 1, 3, 1000000.00, DATE_SUB(NOW(), INTERVAL 5 DAY), DATE_ADD(NOW(), INTERVAL 15 DAY), 'issued', 'Third capital call — new bridge loan pipeline', 4, DATE_SUB(NOW(), INTERVAL 5 DAY)),
(2, 1, 1, 3000000.00, DATE_SUB(NOW(), INTERVAL 10 MONTH), DATE_SUB(NOW(), INTERVAL 9 MONTH), 'funded', 'Initial capital call for Fund 2', 4, DATE_SUB(NOW(), INTERVAL 10 MONTH)),
(2, 1, 2, 2000000.00, DATE_SUB(NOW(), INTERVAL 5 MONTH), DATE_SUB(NOW(), INTERVAL 4 MONTH), 'funded', 'Second capital call — Q3 2024 acquisitions', 4, DATE_SUB(NOW(), INTERVAL 5 MONTH));

-- ── 13. CAPITAL CALL RESPONSES ────────────────────────────────────────────────
INSERT INTO capital_call_responses (capitalCallId, investorId, amountDue, amountPaid, paidDate, status, createdAt) VALUES
(1, 1, 500000.00, 500000.00, DATE_SUB(NOW(), INTERVAL 6 MONTH), 'paid', DATE_SUB(NOW(), INTERVAL 7 MONTH)),
(1, 2, 300000.00, 300000.00, DATE_SUB(NOW(), INTERVAL 6 MONTH), 'paid', DATE_SUB(NOW(), INTERVAL 7 MONTH)),
(1, 3, 200000.00, 200000.00, DATE_SUB(NOW(), INTERVAL 6 MONTH), 'paid', DATE_SUB(NOW(), INTERVAL 7 MONTH)),
(1, 4, 100000.00, 100000.00, DATE_SUB(NOW(), INTERVAL 6 MONTH), 'paid', DATE_SUB(NOW(), INTERVAL 7 MONTH)),
(3, 1, 250000.00, 0.00, NULL, 'pending', DATE_SUB(NOW(), INTERVAL 5 DAY)),
(3, 2, 150000.00, 0.00, NULL, 'pending', DATE_SUB(NOW(), INTERVAL 5 DAY)),
(3, 3, 100000.00, 100000.00, NOW(), 'paid', DATE_SUB(NOW(), INTERVAL 5 DAY)),
(3, 4, 50000.00, 0.00, NULL, 'pending', DATE_SUB(NOW(), INTERVAL 5 DAY));

-- ── 14. DISTRIBUTIONS ─────────────────────────────────────────────────────────
INSERT INTO distributions (fundId, distributionType, periodStart, periodEnd, totalAmount, status, declaredDate, paymentDate, notes, createdBy, createdAt) VALUES
(1, 'interest', DATE_SUB(NOW(), INTERVAL 6 MONTH), DATE_SUB(NOW(), INTERVAL 3 MONTH), 142500.00, 'paid', DATE_SUB(NOW(), INTERVAL 3 MONTH), DATE_SUB(NOW(), INTERVAL 3 MONTH), 'Q4 2024 interest distribution', 4, DATE_SUB(NOW(), INTERVAL 3 MONTH)),
(1, 'interest', DATE_SUB(NOW(), INTERVAL 3 MONTH), NOW(), 156000.00, 'declared', DATE_SUB(NOW(), INTERVAL 7 DAY), DATE_ADD(NOW(), INTERVAL 7 DAY), 'Q1 2025 interest distribution', 4, DATE_SUB(NOW(), INTERVAL 7 DAY)),
(2, 'interest', DATE_SUB(NOW(), INTERVAL 9 MONTH), DATE_SUB(NOW(), INTERVAL 6 MONTH), 218750.00, 'paid', DATE_SUB(NOW(), INTERVAL 6 MONTH), DATE_SUB(NOW(), INTERVAL 6 MONTH), 'Q3 2024 interest distribution', 4, DATE_SUB(NOW(), INTERVAL 6 MONTH)),
(2, 'interest', DATE_SUB(NOW(), INTERVAL 6 MONTH), DATE_SUB(NOW(), INTERVAL 3 MONTH), 234000.00, 'paid', DATE_SUB(NOW(), INTERVAL 3 MONTH), DATE_SUB(NOW(), INTERVAL 3 MONTH), 'Q4 2024 interest distribution', 4, DATE_SUB(NOW(), INTERVAL 3 MONTH));

-- ── 15. DISTRIBUTION ALLOCATIONS ─────────────────────────────────────────────
INSERT INTO distribution_allocations (distributionId, investorId, grossAmount, taxWithheld, netAmount, paymentMethod, status, createdAt) VALUES
(1, 1, 35625.00, 3562.50, 32062.50, 'wire', 'paid', DATE_SUB(NOW(), INTERVAL 3 MONTH)),
(1, 2, 21375.00, 2137.50, 19237.50, 'wire', 'paid', DATE_SUB(NOW(), INTERVAL 3 MONTH)),
(1, 3, 14250.00, 1425.00, 12825.00, 'check', 'paid', DATE_SUB(NOW(), INTERVAL 3 MONTH)),
(1, 4, 7125.00, 712.50, 6412.50, 'check', 'paid', DATE_SUB(NOW(), INTERVAL 3 MONTH)),
(2, 1, 39000.00, 3900.00, 35100.00, 'wire', 'pending', DATE_SUB(NOW(), INTERVAL 7 DAY)),
(2, 2, 23400.00, 2340.00, 21060.00, 'wire', 'pending', DATE_SUB(NOW(), INTERVAL 7 DAY)),
(2, 3, 15600.00, 1560.00, 14040.00, 'check', 'pending', DATE_SUB(NOW(), INTERVAL 7 DAY)),
(2, 4, 7800.00, 780.00, 7020.00, 'check', 'pending', DATE_SUB(NOW(), INTERVAL 7 DAY));

-- ── 16. FUND NAV HISTORY ──────────────────────────────────────────────────────
INSERT INTO fund_nav_history (fundId, navPerUnit, totalNav, totalUnits, notes, calculatedAt) VALUES
(1, 1.000000, 5500000.00, 5500000.00, 'Initial NAV at fund close', DATE_SUB(NOW(), INTERVAL 8 MONTH)),
(1, 1.025000, 5637500.00, 5500000.00, 'Q4 2024 NAV — interest income accrued', DATE_SUB(NOW(), INTERVAL 5 MONTH)),
(1, 1.052000, 5786000.00, 5500000.00, 'Q1 2025 NAV — strong portfolio performance', DATE_SUB(NOW(), INTERVAL 2 MONTH)),
(2, 1.000000, 5750000.00, 5750000.00, 'Initial NAV at fund close', DATE_SUB(NOW(), INTERVAL 10 MONTH)),
(2, 1.038000, 5968500.00, 5750000.00, 'Q3 2024 NAV', DATE_SUB(NOW(), INTERVAL 7 MONTH)),
(2, 1.079000, 6204250.00, 5750000.00, 'Q4 2024 NAV — strong origination volume', DATE_SUB(NOW(), INTERVAL 4 MONTH)),
(2, 1.115000, 6411250.00, 5750000.00, 'Q1 2025 NAV', DATE_SUB(NOW(), INTERVAL 1 MONTH));

-- ── 17. FUND LOANS ────────────────────────────────────────────────────────────
INSERT INTO fund_loans (fundId, loanId, allocationPct, allocatedAmount, status, addedBy, addedAt) VALUES
(1, 1, 100.00, 350000.00, 'active', 4, DATE_SUB(NOW(), INTERVAL 12 MONTH)),
(1, 2, 60.00, 1176000.00, 'active', 4, DATE_SUB(NOW(), INTERVAL 6 MONTH)),
(2, 2, 40.00, 784000.00, 'active', 4, DATE_SUB(NOW(), INTERVAL 6 MONTH)),
(2, 3, 100.00, 3850000.00, 'active', 4, DATE_SUB(NOW(), INTERVAL 3 MONTH)),
(1, 5, 50.00, 1120000.00, 'active', 4, DATE_SUB(NOW(), INTERVAL 2 MONTH)),
(2, 5, 50.00, 1120000.00, 'active', 4, DATE_SUB(NOW(), INTERVAL 2 MONTH));

-- ── 18. ESIGN ENVELOPES ───────────────────────────────────────────────────────
INSERT INTO esign_envelopes (tenantId, dealId, loanId, provider, status, subject, message, signers, createdBy, createdAt) VALUES
(1, 5, NULL, 'manual', 'delivered', 'Loan Agreement — 1100 Market St, San Francisco', 'Please review and sign the attached loan agreement at your earliest convenience.', '[{"name":"Priya Sharma","email":"priya.sharma@techcorp.com","status":"pending"}]', 4, DATE_SUB(NOW(), INTERVAL 3 DAY)),
(1, 7, NULL, 'manual', 'sent', 'Construction Loan Agreement — 7700 N Michigan Ave', 'Attached is the construction loan agreement for your review and signature.', '[{"name":"Sandra Kowalski","email":"sandra.k@realty.com","status":"pending"}]', 4, DATE_SUB(NOW(), INTERVAL 1 DAY)),
(1, 8, NULL, 'manual', 'completed', 'Bridge Loan Agreement — 520 Park Ave, New York', 'Please sign the bridge loan documents to proceed with closing.', '[{"name":"James Okafor","email":"james.okafor@invest.com","status":"completed"}]', 4, DATE_SUB(NOW(), INTERVAL 10 DAY)),
(1, 6, NULL, 'manual', 'sent', 'Fix & Flip Loan Agreement — 3302 Ocean Dr, Miami', 'Loan agreement for the Ocean Drive property. Please sign at your earliest convenience.', '[{"name":"Derek Fontaine","email":"derek.fontaine@email.com","status":"pending"}]', 4, DATE_SUB(NOW(), INTERVAL 7 DAY));

-- ── 19. PAYOFF REQUESTS ───────────────────────────────────────────────────────
INSERT INTO payoff_requests (tenantId, loanId, requestedBy, status, requestedPayoffDate, payoffAmount, principalBalance, accruedInterest, outstandingFees, perDiem, notes, completedAt, createdAt) VALUES
(1, 6, 4, 'completed', DATE_SUB(NOW(), INTERVAL 2 MONTH), 617500.00, 617500.00, 0.00, 0.00, 178.47, 'Loan paid off in full. Reconveyance recorded.', DATE_SUB(NOW(), INTERVAL 2 MONTH), DATE_SUB(NOW(), INTERVAL 2 MONTH)),
(1, 4, 4, 'pending', DATE_ADD(NOW(), INTERVAL 25 DAY), 476000.00, 476000.00, 19634.67, 436.33, 143.51, 'Borrower requesting payoff to refinance out of delinquency.', NULL, DATE_SUB(NOW(), INTERVAL 5 DAY));

-- ── 20. TAX FORMS ─────────────────────────────────────────────────────────────
INSERT INTO tax_forms (tenantId, loanId, taxYear, formType, borrowerName, borrowerTin, borrowerAddress, lenderName, lenderTin, lenderAddress, mortgageInterestReceived, outstandingPrincipal, originationDate, propertyAddress, totalInterestPaid, totalPrincipalPaid, paymentCount, status, createdAt) VALUES
(1, 2, 2024, '1098', 'Priya Sharma', '***-**-4321', '1100 Market St, San Francisco, CA 94102', 'Mortgage Automator LLC', '88-1234567', '100 Main St, Suite 100, New York, NY 10001', 93050.00, 1960000.00, DATE_SUB(NOW(), INTERVAL 6 MONTH), '1100 Market St, San Francisco, CA 94102', 93050.00, 0.00, 6, 'filed', DATE_SUB(NOW(), INTERVAL 30 DAY)),
(1, 4, 2024, '1098', 'Derek Fontaine', '***-**-5678', '3302 Ocean Dr, Miami, FL 33139', 'Mortgage Automator LLC', '88-1234567', '100 Main St, Suite 100, New York, NY 10001', 26180.00, 476000.00, DATE_SUB(NOW(), INTERVAL 8 MONTH), '3302 Ocean Dr, Miami, FL 33139', 26180.00, 0.00, 7, 'ready', DATE_SUB(NOW(), INTERVAL 25 DAY)),
(1, 6, 2024, '1098', 'Chloe Beaumont', '***-**-9012', '88 Beacon St, Boston, MA 02108', 'Mortgage Automator LLC', '88-1234567', '100 Main St, Suite 100, New York, NY 10001', 77906.25, 0.00, DATE_SUB(NOW(), INTERVAL 14 MONTH), '88 Beacon St, Boston, MA 02108', 77906.25, 617500.00, 12, 'filed', DATE_SUB(NOW(), INTERVAL 28 DAY));

-- ── 21. SCHEDULED REPORTS ─────────────────────────────────────────────────────
INSERT INTO scheduled_reports (tenantId, createdBy, name, reportType, frequency, recipients, nextRunAt, isActive, lastRunAt, createdAt) VALUES
(1, 4, 'Weekly Portfolio Summary', 'portfolio_summary', 'weekly', '["vivghai@gmail.com"]', DATE_ADD(NOW(), INTERVAL 3 DAY), 1, DATE_SUB(NOW(), INTERVAL 4 DAY), DATE_SUB(NOW(), INTERVAL 30 DAY)),
(1, 4, 'Monthly Delinquency Report', 'delinquency', 'monthly', '["vivghai@gmail.com"]', DATE_ADD(NOW(), INTERVAL 8 DAY), 1, DATE_SUB(NOW(), INTERVAL 22 DAY), DATE_SUB(NOW(), INTERVAL 60 DAY)),
(1, 4, 'Daily Maturity Alerts', 'maturity_alerts', 'daily', '["vivghai@gmail.com"]', DATE_ADD(NOW(), INTERVAL 1 DAY), 1, DATE_SUB(NOW(), INTERVAL 1 DAY), DATE_SUB(NOW(), INTERVAL 14 DAY));

-- ── 22. LOAN FEES ─────────────────────────────────────────────────────────────
INSERT INTO loan_fees (loanId, tenantId, feeType, amount, assessedDate, dueDate, status, assessedBy, createdAt) VALUES
(2, 1, 'origination', 19600.00, DATE_SUB(NOW(), INTERVAL 6 MONTH), DATE_SUB(NOW(), INTERVAL 6 MONTH), 'paid', 4, DATE_SUB(NOW(), INTERVAL 6 MONTH)),
(2, 1, 'processing', 1500.00, DATE_SUB(NOW(), INTERVAL 6 MONTH), DATE_SUB(NOW(), INTERVAL 6 MONTH), 'paid', 4, DATE_SUB(NOW(), INTERVAL 6 MONTH)),
(3, 1, 'origination', 38500.00, DATE_SUB(NOW(), INTERVAL 3 MONTH), DATE_SUB(NOW(), INTERVAL 3 MONTH), 'paid', 4, DATE_SUB(NOW(), INTERVAL 3 MONTH)),
(3, 1, 'inspection', 2500.00, DATE_SUB(NOW(), INTERVAL 2 MONTH), DATE_SUB(NOW(), INTERVAL 2 MONTH), 'paid', 4, DATE_SUB(NOW(), INTERVAL 2 MONTH)),
(4, 1, 'origination', 4760.00, DATE_SUB(NOW(), INTERVAL 8 MONTH), DATE_SUB(NOW(), INTERVAL 8 MONTH), 'paid', 4, DATE_SUB(NOW(), INTERVAL 8 MONTH)),
(4, 1, 'late_fee', 436.33, DATE_SUB(NOW(), INTERVAL 30 DAY), DATE_SUB(NOW(), INTERVAL 30 DAY), 'outstanding', 4, DATE_SUB(NOW(), INTERVAL 30 DAY)),
(5, 1, 'origination', 22400.00, DATE_SUB(NOW(), INTERVAL 2 MONTH), DATE_SUB(NOW(), INTERVAL 2 MONTH), 'paid', 4, DATE_SUB(NOW(), INTERVAL 2 MONTH)),
(6, 1, 'origination', 6175.00, DATE_SUB(NOW(), INTERVAL 14 MONTH), DATE_SUB(NOW(), INTERVAL 14 MONTH), 'paid', 4, DATE_SUB(NOW(), INTERVAL 14 MONTH));

-- ── 23. BORROWER NOTIFICATIONS ────────────────────────────────────────────────
INSERT INTO borrower_notifications (tenantId, loanId, type, title, body, isRead, createdAt) VALUES
(1, NULL, 'document_request', 'Please sign: Loan Agreement — 1100 Market St', 'Hi Priya Sharma, you have a document ready for your signature. Please check your email for the signing link.', 0, DATE_SUB(NOW(), INTERVAL 3 DAY)),
(1, NULL, 'document_request', 'Please sign: Construction Loan Agreement — 7700 N Michigan Ave', 'Hi Sandra Kowalski, you have a document ready for your signature. Please check your email for the signing link.', 0, DATE_SUB(NOW(), INTERVAL 1 DAY)),
(1, 4, 'general', 'Payoff Request Received', 'Your payoff request has been received and is under review. We will contact you within 2 business days with a payoff quote.', 1, DATE_SUB(NOW(), INTERVAL 5 DAY)),
(1, 6, 'general', 'Loan Paid Off — Congratulations!', 'Your payoff has been received and your loan LN-2025-0006 is now fully paid off. Congratulations!', 1, DATE_SUB(NOW(), INTERVAL 2 MONTH));

-- ── 24. UPDATE FUND STATS ─────────────────────────────────────────────────────
UPDATE funds SET 
  committedCapital = 5500000.00, 
  calledCapital = 4500000.00,
  totalNav = 5786000.00,
  navPerUnit = 1.052000,
  totalUnits = 5500000.00,
  status = 'active'
WHERE id = 1;

UPDATE funds SET 
  committedCapital = 5750000.00, 
  calledCapital = 5000000.00,
  totalNav = 6411250.00,
  navPerUnit = 1.115000,
  totalUnits = 5750000.00,
  status = 'active'
WHERE id = 2;
