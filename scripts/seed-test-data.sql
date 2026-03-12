-- ============================================================================
-- Mortgage Automator - Test Data Seed Script
-- Purpose: Insert comprehensive test data for systematic testing
-- Date: March 12, 2026
-- ============================================================================

-- ============================================================================
-- 1. INSERT TEST USERS
-- ============================================================================

INSERT INTO users (email, firstName, lastName, role) VALUES
('admin@lendautomate.com', 'Admin', 'User', 'admin'),
('officer@lendautomate.com', 'John', 'Officer', 'user'),
('underwriter@lendautomate.com', 'Sarah', 'Underwriter', 'user');

-- ============================================================================
-- 2. INSERT TEST LEADS (10 leads with varied profiles)
-- ============================================================================

INSERT INTO leads (borrowerFirstName, borrowerLastName, borrowerEmail, borrowerPhone, propertyAddress, propertyCity, propertyState, propertyZip, propertyType, estimatedLoanAmount, status, createdBy) VALUES
('Michael', 'Johnson', 'michael.johnson@email.com', '555-0101', '123 Main St', 'New York', 'NY', '10001', 'residential', 500000, 'new', 2),
('Sarah', 'Williams', 'sarah.williams@email.com', '555-0102', '456 Oak Ave', 'Los Angeles', 'CA', '90001', 'commercial', 2500000, 'qualified', 2),
('David', 'Brown', 'david.brown@email.com', '555-0103', '789 Pine Rd', 'Chicago', 'IL', '60601', 'mixed_use', 1500000, 'new', 2),
('Jennifer', 'Davis', 'jennifer.davis@email.com', '555-0104', '321 Elm St', 'Houston', 'TX', '77001', 'residential', 750000, 'qualified', 3),
('Robert', 'Miller', 'robert.miller@email.com', '555-0105', '654 Maple Dr', 'Phoenix', 'AZ', '85001', 'commercial', 3000000, 'new', 2),
('Lisa', 'Wilson', 'lisa.wilson@email.com', '555-0106', '987 Cedar Ln', 'Philadelphia', 'PA', '19101', 'residential', 600000, 'qualified', 3),
('James', 'Moore', 'james.moore@email.com', '555-0107', '147 Birch Way', 'San Antonio', 'TX', '78201', 'commercial', 2000000, 'new', 2),
('Patricia', 'Taylor', 'patricia.taylor@email.com', '555-0108', '258 Spruce St', 'San Diego', 'CA', '92101', 'residential', 800000, 'qualified', 3),
('Christopher', 'Anderson', 'chris.anderson@email.com', '555-0109', '369 Willow Ave', 'Dallas', 'TX', '75201', 'mixed_use', 1800000, 'new', 2),
('Mary', 'Thomas', 'mary.thomas@email.com', '555-0110', '741 Ash Rd', 'San Jose', 'CA', '95101', 'commercial', 2200000, 'qualified', 3);

-- ============================================================================
-- 3. INSERT TEST DEALS (8 deals at various stages)
-- ============================================================================

INSERT INTO deals (loanNumber, borrowerFirstName, borrowerLastName, borrowerEmail, borrowerPhone, propertyAddress, propertyCity, propertyState, propertyZip, propertyType, loanAmount, propertyValue, interestRate, termMonths, originationFeePercent, stage, productType, riskScore, approvalOdds, ltv, debtServiceCoverage, createdBy) VALUES
('DEAL-001', 'Michael', 'Johnson', 'michael.johnson@email.com', '555-0101', '123 Main St', 'New York', 'NY', '10001', 'residential', 500000, 750000, 6.50, 120, 2.00, 'application', 'bridge', 45, 85, 66.67, 1.45, 2),
('DEAL-002', 'Sarah', 'Williams', 'sarah.williams@email.com', '555-0102', '456 Oak Ave', 'Los Angeles', 'CA', '90001', 'commercial', 2500000, 3500000, 6.75, 180, 2.50, 'processing', 'bridge', 55, 78, 71.43, 1.35, 2),
('DEAL-003', 'David', 'Brown', 'david.brown@email.com', '555-0103', '789 Pine Rd', 'Chicago', 'IL', '60601', 'mixed_use', 1500000, 2200000, 7.00, 150, 2.25, 'underwriting', 'bridge', 60, 72, 68.18, 1.28, 3),
('DEAL-004', 'Jennifer', 'Davis', 'jennifer.davis@email.com', '555-0104', '321 Elm St', 'Houston', 'TX', '77001', 'residential', 750000, 1000000, 6.25, 120, 1.75, 'approved', 'bridge', 35, 92, 75.00, 1.55, 3),
('DEAL-005', 'Robert', 'Miller', 'robert.miller@email.com', '555-0105', '654 Maple Dr', 'Phoenix', 'AZ', '85001', 'commercial', 3000000, 4000000, 7.25, 180, 2.75, 'clear_to_close', 'bridge', 70, 65, 75.00, 1.18, 2),
('DEAL-006', 'Lisa', 'Wilson', 'lisa.wilson@email.com', '555-0106', '987 Cedar Ln', 'Philadelphia', 'PA', '19101', 'residential', 600000, 850000, 6.00, 120, 1.50, 'closing', 'bridge', 40, 88, 70.59, 1.50, 3),
('DEAL-007', 'James', 'Moore', 'james.moore@email.com', '555-0107', '147 Birch Way', 'San Antonio', 'TX', '78201', 'commercial', 2000000, 2800000, 7.50, 180, 3.00, 'funded', 'bridge', 75, 60, 71.43, 1.12, 2),
('DEAL-008', 'Patricia', 'Taylor', 'patricia.taylor@email.com', '555-0108', '258 Spruce St', 'San Diego', 'CA', '92101', 'residential', 800000, 1100000, 6.75, 120, 2.00, 'application', 'bridge', 50, 80, 72.73, 1.40, 3);

-- ============================================================================
-- 4. INSERT TEST DOCUMENTS (20 documents across deals)
-- ============================================================================

INSERT INTO deal_documents (dealId, name, documentType, status, fileUrl, fileKey, mimeType, fileSize, uploadedBy) VALUES
(1, 'Purchase Agreement', 'contract', 'received', 'https://s3.example.com/deal-001/purchase-agreement.pdf', 'deal-001/purchase-agreement.pdf', 'application/pdf', 245000, 2),
(1, 'Appraisal Report', 'appraisal', 'received', 'https://s3.example.com/deal-001/appraisal.pdf', 'deal-001/appraisal.pdf', 'application/pdf', 180000, 2),
(1, 'Title Report', 'title', 'pending', 'https://s3.example.com/deal-001/title-report.pdf', 'deal-001/title-report.pdf', 'application/pdf', 120000, 2),
(2, 'Financial Statements', 'financials', 'received', 'https://s3.example.com/deal-002/financials.pdf', 'deal-002/financials.pdf', 'application/pdf', 350000, 2),
(2, 'Tax Returns', 'tax', 'received', 'https://s3.example.com/deal-002/tax-returns.pdf', 'deal-002/tax-returns.pdf', 'application/pdf', 280000, 2),
(2, 'Lease Agreements', 'lease', 'pending', 'https://s3.example.com/deal-002/leases.pdf', 'deal-002/leases.pdf', 'application/pdf', 420000, 2),
(3, 'Environmental Report', 'environmental', 'received', 'https://s3.example.com/deal-003/environmental.pdf', 'deal-003/environmental.pdf', 'application/pdf', 310000, 3),
(3, 'Phase I ESA', 'environmental', 'received', 'https://s3.example.com/deal-003/phase-1-esa.pdf', 'deal-003/phase-1-esa.pdf', 'application/pdf', 290000, 3),
(4, 'Credit Report', 'credit', 'received', 'https://s3.example.com/deal-004/credit-report.pdf', 'deal-004/credit-report.pdf', 'application/pdf', 95000, 3),
(4, 'Employment Verification', 'employment', 'received', 'https://s3.example.com/deal-004/employment.pdf', 'deal-004/employment.pdf', 'application/pdf', 85000, 3),
(5, 'Operating Agreement', 'legal', 'received', 'https://s3.example.com/deal-005/operating-agreement.pdf', 'deal-005/operating-agreement.pdf', 'application/pdf', 165000, 2),
(5, 'Partnership Agreement', 'legal', 'received', 'https://s3.example.com/deal-005/partnership-agreement.pdf', 'deal-005/partnership-agreement.pdf', 'application/pdf', 145000, 2),
(6, 'Insurance Binder', 'insurance', 'received', 'https://s3.example.com/deal-006/insurance-binder.pdf', 'deal-006/insurance-binder.pdf', 'application/pdf', 125000, 3),
(6, 'Insurance Quote', 'insurance', 'pending', 'https://s3.example.com/deal-006/insurance-quote.pdf', 'deal-006/insurance-quote.pdf', 'application/pdf', 110000, 3),
(7, 'Closing Statement', 'closing', 'received', 'https://s3.example.com/deal-007/closing-statement.pdf', 'deal-007/closing-statement.pdf', 'application/pdf', 135000, 2),
(7, 'Loan Documents', 'legal', 'received', 'https://s3.example.com/deal-007/loan-documents.pdf', 'deal-007/loan-documents.pdf', 'application/pdf', 215000, 2),
(8, 'Property Photos', 'photos', 'pending', 'https://s3.example.com/deal-008/photos.zip', 'deal-008/photos.zip', 'application/zip', 5200000, 3),
(8, 'Floor Plans', 'plans', 'pending', 'https://s3.example.com/deal-008/floor-plans.pdf', 'deal-008/floor-plans.pdf', 'application/pdf', 890000, 3),
(1, 'Loan Application', 'application', 'received', 'https://s3.example.com/deal-001/application.pdf', 'deal-001/application.pdf', 'application/pdf', 165000, 2),
(3, 'Inspection Report', 'inspection', 'received', 'https://s3.example.com/deal-003/inspection.pdf', 'deal-003/inspection.pdf', 'application/pdf', 275000, 3);

-- ============================================================================
-- 5. INSERT TEST CONDITIONS (30 conditions across deals)
-- ============================================================================

INSERT INTO deal_conditions (dealId, title, description, conditionType, status) VALUES
(1, 'Clear Title', 'Obtain clear title report with no liens or encumbrances', 'title', 'outstanding'),
(1, 'Appraisal Review', 'Property appraisal must be reviewed and approved by underwriter', 'appraisal', 'satisfied'),
(1, 'Insurance Binder', 'Borrower must provide insurance binder for property', 'insurance', 'outstanding'),
(2, 'Financial Documentation', 'Provide last 2 years of business financial statements', 'financial', 'outstanding'),
(2, 'Tax Returns', 'Provide last 3 years of personal and business tax returns', 'financial', 'satisfied'),
(2, 'Lease Verification', 'Verify all tenant leases and occupancy rates', 'lease', 'outstanding'),
(2, 'Environmental Report', 'Phase I environmental assessment required', 'environmental', 'outstanding'),
(3, 'Phase I ESA', 'Environmental site assessment completed', 'environmental', 'satisfied'),
(3, 'Phase II ESA', 'Phase II environmental assessment if Phase I indicates concerns', 'environmental', 'outstanding'),
(3, 'Survey', 'Current property survey required', 'survey', 'outstanding'),
(4, 'Credit Approval', 'Borrower credit score must be minimum 680', 'credit', 'satisfied'),
(4, 'Employment Verification', 'Verify current employment and income', 'employment', 'satisfied'),
(4, 'Debt-to-Income Ratio', 'DTI ratio must not exceed 43%', 'financial', 'satisfied'),
(5, 'Lien Release', 'Release all existing liens on property', 'legal', 'outstanding'),
(5, 'Corporate Resolution', 'Obtain corporate resolution authorizing loan', 'legal', 'outstanding'),
(5, 'Guarantor Docs', 'Guarantor personal financial statements and credit reports', 'legal', 'satisfied'),
(6, 'Homeowners Insurance', 'Provide homeowners insurance policy', 'insurance', 'satisfied'),
(6, 'HOA Approval', 'HOA approval for loan if applicable', 'other', 'outstanding'),
(6, 'Final Walkthrough', 'Final property walkthrough by lender', 'inspection', 'outstanding'),
(7, 'Loan Payoff', 'Obtain payoff statement for existing loan', 'legal', 'satisfied'),
(7, 'Closing Disclosure', 'Provide Closing Disclosure 3 days before closing', 'closing', 'satisfied'),
(7, 'Funds Transfer', 'Verify funds transfer to closing agent', 'closing', 'satisfied'),
(8, 'Pre-Approval', 'Borrower pre-approval letter issued', 'approval', 'outstanding'),
(8, 'Inspection Contingency', 'Property inspection contingency period', 'inspection', 'outstanding'),
(8, 'Financing Contingency', 'Financing contingency period', 'financial', 'outstanding'),
(1, 'Flood Insurance', 'Flood insurance required if in flood zone', 'insurance', 'outstanding'),
(2, 'Zoning Verification', 'Verify property zoning compliance', 'legal', 'outstanding'),
(3, 'Structural Report', 'Structural engineer report if needed', 'inspection', 'outstanding'),
(4, 'Verification of Funds', 'Verify down payment funds are from acceptable source', 'financial', 'satisfied'),
(5, 'Board Approval', 'Board approval for commercial loan', 'approval', 'outstanding');

-- ============================================================================
-- 6. INSERT TEST AUDIT TRAIL (20 audit entries)
-- ============================================================================

INSERT INTO audit_trail (dealId, userId, action, entityType, entityId, changes, timestamp) VALUES
(1, 2, 'created', 'deal', 1, JSON_OBJECT('status', 'application', 'loanAmount', 500000), NOW()),
(1, 2, 'updated', 'deal', 1, JSON_OBJECT('stage', 'application', 'riskScore', 45), NOW()),
(1, 3, 'updated', 'deal', 1, JSON_OBJECT('stage', 'processing'), DATE_SUB(NOW(), INTERVAL 1 DAY)),
(2, 2, 'created', 'deal', 2, JSON_OBJECT('status', 'processing', 'loanAmount', 2500000), NOW()),
(2, 3, 'updated', 'deal', 2, JSON_OBJECT('riskScore', 55), DATE_SUB(NOW(), INTERVAL 2 DAY)),
(3, 3, 'created', 'deal', 3, JSON_OBJECT('status', 'underwriting', 'loanAmount', 1500000), NOW()),
(3, 3, 'updated', 'deal', 3, JSON_OBJECT('stage', 'underwriting'), DATE_SUB(NOW(), INTERVAL 3 DAY)),
(4, 3, 'created', 'deal', 4, JSON_OBJECT('status', 'approved', 'loanAmount', 750000), NOW()),
(4, 3, 'updated', 'deal', 4, JSON_OBJECT('stage', 'approved'), DATE_SUB(NOW(), INTERVAL 4 DAY)),
(5, 2, 'created', 'deal', 5, JSON_OBJECT('status', 'clear_to_close', 'loanAmount', 3000000), NOW()),
(5, 2, 'updated', 'deal', 5, JSON_OBJECT('stage', 'clear_to_close'), DATE_SUB(NOW(), INTERVAL 5 DAY)),
(6, 3, 'created', 'deal', 6, JSON_OBJECT('status', 'closing', 'loanAmount', 600000), NOW()),
(6, 3, 'updated', 'deal', 6, JSON_OBJECT('stage', 'closing'), DATE_SUB(NOW(), INTERVAL 6 DAY)),
(7, 2, 'created', 'deal', 7, JSON_OBJECT('status', 'funded', 'loanAmount', 2000000), NOW()),
(7, 2, 'updated', 'deal', 7, JSON_OBJECT('stage', 'funded'), DATE_SUB(NOW(), INTERVAL 7 DAY)),
(8, 3, 'created', 'deal', 8, JSON_OBJECT('status', 'application', 'loanAmount', 800000), NOW()),
(1, 2, 'added_document', 'document', 1, JSON_OBJECT('name', 'Purchase Agreement'), DATE_SUB(NOW(), INTERVAL 8 HOUR)),
(2, 2, 'added_document', 'document', 4, JSON_OBJECT('name', 'Financial Statements'), DATE_SUB(NOW(), INTERVAL 12 HOUR)),
(3, 3, 'added_condition', 'condition', 8, JSON_OBJECT('title', 'Phase I ESA'), DATE_SUB(NOW(), INTERVAL 16 HOUR)),
(4, 3, 'updated_condition', 'condition', 11, JSON_OBJECT('status', 'satisfied'), DATE_SUB(NOW(), INTERVAL 20 HOUR));

-- ============================================================================
-- 7. INSERT TEST NOTES (15 deal notes)
-- ============================================================================

INSERT INTO deal_notes (dealId, content, createdBy) VALUES
(1, 'Initial application received from borrower. Preliminary review shows strong financials.', 2),
(1, 'Requested additional documentation for verification. Awaiting response from borrower.', 3),
(2, 'Commercial property with strong tenant base. Multiple long-term leases in place.', 2),
(2, 'Environmental concerns identified. Scheduling Phase II ESA.', 3),
(3, 'Mixed-use property with good income potential. Requires detailed analysis.', 3),
(3, 'Underwriting review in progress. Preliminary approval likely.', 3),
(4, 'Residential property in good condition. Borrower has excellent credit profile.', 3),
(4, 'Ready for final approval. All conditions nearly satisfied.', 3),
(5, 'Large commercial deal with syndication opportunity. Multiple investors interested.', 2),
(5, 'Closing scheduled for next week. All documentation complete.', 2),
(6, 'Residential refinance with strong equity position.', 3),
(6, 'Final walkthrough scheduled. Expected to close within 5 days.', 3),
(7, 'Successfully funded. Loan entered servicing portfolio.', 2),
(8, 'New application. Borrower pre-qualification in progress.', 3),
(8, 'Inspection contingency period active. Property inspection scheduled.', 3);

-- ============================================================================
-- Test Data Insertion Complete
-- ============================================================================
-- Summary:
-- - 3 Users (1 Admin, 2 Regular Users)
-- - 10 Leads (various statuses)
-- - 8 Deals (various stages from application to funded)
-- - 20 Documents (across deals)
-- - 30 Conditions (various types and statuses)
-- - 20 Audit Trail Entries (tracking changes)
-- - 15 Deal Notes (comments and observations)
--
-- Total Records Inserted: 96
-- Database is ready for comprehensive testing
