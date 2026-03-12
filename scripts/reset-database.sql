-- ============================================================================
-- Mortgage Automator Database Reset Script
-- Purpose: Flush all data and reset database to clean state
-- Date: March 12, 2026
-- ============================================================================

-- Disable foreign key checks temporarily
SET FOREIGN_KEY_CHECKS = 0;

-- Drop all tables (in reverse order of dependencies)
DROP TABLE IF EXISTS deal_structuring_audit_trail;
DROP TABLE IF EXISTS audit_trail;
DROP TABLE IF EXISTS deal_notes;
DROP TABLE IF EXISTS deal_conditions;
DROP TABLE IF EXISTS deal_documents;
DROP TABLE IF EXISTS deals;
DROP TABLE IF EXISTS leads;
DROP TABLE IF EXISTS users;
DROP TABLE IF EXISTS servicing_loans;
DROP TABLE IF EXISTS servicing_draws;
DROP TABLE IF EXISTS generated_documents;

-- Re-enable foreign key checks
SET FOREIGN_KEY_CHECKS = 1;

-- ============================================================================
-- Recreate Tables with Fresh Schema
-- ============================================================================

-- Users table
CREATE TABLE users (
  id INT PRIMARY KEY AUTO_INCREMENT,
  email VARCHAR(255) UNIQUE NOT NULL,
  firstName VARCHAR(100),
  lastName VARCHAR(100),
  role ENUM('admin', 'user') DEFAULT 'user',
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Leads table
CREATE TABLE leads (
  id INT PRIMARY KEY AUTO_INCREMENT,
  borrowerFirstName VARCHAR(100) NOT NULL,
  borrowerLastName VARCHAR(100) NOT NULL,
  borrowerEmail VARCHAR(255),
  borrowerPhone VARCHAR(20),
  propertyAddress VARCHAR(255),
  propertyCity VARCHAR(100),
  propertyState VARCHAR(50),
  propertyZip VARCHAR(10),
  propertyType VARCHAR(50),
  estimatedLoanAmount DECIMAL(15, 2),
  status VARCHAR(50) DEFAULT 'new',
  createdBy INT,
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (createdBy) REFERENCES users(id)
);

-- Deals table
CREATE TABLE deals (
  id INT PRIMARY KEY AUTO_INCREMENT,
  loanNumber VARCHAR(50) UNIQUE NOT NULL,
  borrowerFirstName VARCHAR(100) NOT NULL,
  borrowerLastName VARCHAR(100) NOT NULL,
  borrowerEmail VARCHAR(255),
  borrowerPhone VARCHAR(20),
  propertyAddress VARCHAR(255),
  propertyCity VARCHAR(100),
  propertyState VARCHAR(50),
  propertyZip VARCHAR(10),
  propertyType VARCHAR(50),
  loanAmount DECIMAL(15, 2),
  propertyValue DECIMAL(15, 2),
  interestRate DECIMAL(5, 3),
  termMonths INT,
  originationFeePercent DECIMAL(5, 2),
  stage VARCHAR(50) DEFAULT 'application',
  productType VARCHAR(50) DEFAULT 'bridge',
  riskScore INT DEFAULT 50,
  approvalOdds INT DEFAULT 50,
  ltv DECIMAL(5, 2),
  debtServiceCoverage DECIMAL(5, 2),
  createdBy INT,
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (createdBy) REFERENCES users(id)
);

-- Deal Documents table
CREATE TABLE deal_documents (
  id INT PRIMARY KEY AUTO_INCREMENT,
  dealId INT NOT NULL,
  name VARCHAR(255) NOT NULL,
  documentType VARCHAR(50),
  status VARCHAR(50) DEFAULT 'pending',
  fileUrl VARCHAR(500),
  fileKey VARCHAR(500),
  mimeType VARCHAR(100),
  fileSize INT,
  uploadedBy INT,
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (dealId) REFERENCES deals(id) ON DELETE CASCADE,
  FOREIGN KEY (uploadedBy) REFERENCES users(id)
);

-- Deal Conditions table
CREATE TABLE deal_conditions (
  id INT PRIMARY KEY AUTO_INCREMENT,
  dealId INT NOT NULL,
  title VARCHAR(255) NOT NULL,
  description TEXT,
  conditionType VARCHAR(50),
  status VARCHAR(50) DEFAULT 'outstanding',
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (dealId) REFERENCES deals(id) ON DELETE CASCADE
);

-- Deal Notes table
CREATE TABLE deal_notes (
  id INT PRIMARY KEY AUTO_INCREMENT,
  dealId INT NOT NULL,
  content TEXT NOT NULL,
  createdBy INT NOT NULL,
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (dealId) REFERENCES deals(id) ON DELETE CASCADE,
  FOREIGN KEY (createdBy) REFERENCES users(id)
);

-- Audit Trail table
CREATE TABLE audit_trail (
  id INT PRIMARY KEY AUTO_INCREMENT,
  dealId INT,
  userId INT,
  action VARCHAR(100) NOT NULL,
  entityType VARCHAR(50),
  entityId INT,
  changes JSON,
  timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (dealId) REFERENCES deals(id) ON DELETE SET NULL,
  FOREIGN KEY (userId) REFERENCES users(id) ON DELETE SET NULL
);

-- Deal Structuring Audit Trail table
CREATE TABLE deal_structuring_audit_trail (
  id INT PRIMARY KEY AUTO_INCREMENT,
  dealId INT NOT NULL,
  userId INT,
  action VARCHAR(100) NOT NULL,
  structureType VARCHAR(50),
  oldValues JSON,
  newValues JSON,
  timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (dealId) REFERENCES deals(id) ON DELETE CASCADE,
  FOREIGN KEY (userId) REFERENCES users(id) ON DELETE SET NULL
);

-- Generated Documents table
CREATE TABLE generated_documents (
  id INT PRIMARY KEY AUTO_INCREMENT,
  dealId INT NOT NULL,
  name VARCHAR(255) NOT NULL,
  templateName VARCHAR(255),
  fileUrl VARCHAR(500),
  fileKey VARCHAR(500),
  createdBy INT,
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (dealId) REFERENCES deals(id) ON DELETE CASCADE,
  FOREIGN KEY (createdBy) REFERENCES users(id)
);

-- Servicing Loans table
CREATE TABLE servicing_loans (
  id INT PRIMARY KEY AUTO_INCREMENT,
  dealId INT NOT NULL,
  loanNumber VARCHAR(50) UNIQUE NOT NULL,
  status VARCHAR(50) DEFAULT 'active',
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (dealId) REFERENCES deals(id) ON DELETE CASCADE
);

-- Servicing Draws table
CREATE TABLE servicing_draws (
  id INT PRIMARY KEY AUTO_INCREMENT,
  loanId INT NOT NULL,
  drawNumber INT,
  amount DECIMAL(15, 2),
  status VARCHAR(50) DEFAULT 'pending',
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (loanId) REFERENCES servicing_loans(id) ON DELETE CASCADE
);

-- Create indexes for better query performance
CREATE INDEX idx_deals_stage ON deals(stage);
CREATE INDEX idx_deals_createdBy ON deals(createdBy);
CREATE INDEX idx_leads_status ON leads(status);
CREATE INDEX idx_documents_dealId ON deal_documents(dealId);
CREATE INDEX idx_conditions_dealId ON deal_conditions(dealId);
CREATE INDEX idx_audit_dealId ON audit_trail(dealId);
CREATE INDEX idx_audit_timestamp ON audit_trail(timestamp);

-- ============================================================================
-- Database Reset Complete
-- ============================================================================
-- All tables have been dropped and recreated with fresh schema
-- Ready for test data insertion
