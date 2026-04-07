-- Add to drizzle/schema.ts for rate limiting dashboard

-- API usage tracking table
CREATE TABLE api_usage_logs (
  id INT PRIMARY KEY AUTO_INCREMENT,
  tenantId INT NOT NULL,
  userId INT NOT NULL,
  endpoint VARCHAR(255) NOT NULL,
  method VARCHAR(10) NOT NULL,
  statusCode INT,
  responseTime INT,
  requestSize INT,
  responseSize INT,
  timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
  ipAddress VARCHAR(45),
  userAgent VARCHAR(500),
  FOREIGN KEY (tenantId) REFERENCES tenants(id),
  FOREIGN KEY (userId) REFERENCES users(id),
  INDEX idx_tenant_timestamp (tenantId, timestamp),
  INDEX idx_user_timestamp (userId, timestamp),
  INDEX idx_endpoint (endpoint),
  INDEX idx_status_code (statusCode)
);

-- API quota configuration per tenant
CREATE TABLE api_quotas (
  id INT PRIMARY KEY AUTO_INCREMENT,
  tenantId INT NOT NULL UNIQUE,
  planType ENUM('free', 'starter', 'professional', 'enterprise') DEFAULT 'free',
  requestsPerDay INT DEFAULT 1000,
  requestsPerMonth INT DEFAULT 30000,
  concurrentRequests INT DEFAULT 10,
  storageGBPerMonth INT DEFAULT 5,
  customIntegrationsAllowed INT DEFAULT 0,
  advancedReportingEnabled BOOLEAN DEFAULT FALSE,
  prioritySupportEnabled BOOLEAN DEFAULT FALSE,
  createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
  updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (tenantId) REFERENCES tenants(id),
  INDEX idx_plan_type (planType)
);

-- Daily quota usage tracking
CREATE TABLE api_quota_usage (
  id INT PRIMARY KEY AUTO_INCREMENT,
  tenantId INT NOT NULL,
  date DATE NOT NULL,
  requestsUsed INT DEFAULT 0,
  storageUsedGB DECIMAL(10, 2) DEFAULT 0,
  peakConcurrentRequests INT DEFAULT 0,
  averageResponseTime INT DEFAULT 0,
  errorCount INT DEFAULT 0,
  createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
  updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY unique_tenant_date (tenantId, date),
  FOREIGN KEY (tenantId) REFERENCES tenants(id),
  INDEX idx_tenant_date (tenantId, date)
);

-- Monthly quota usage summary
CREATE TABLE api_quota_usage_monthly (
  id INT PRIMARY KEY AUTO_INCREMENT,
  tenantId INT NOT NULL,
  year INT NOT NULL,
  month INT NOT NULL,
  totalRequests INT DEFAULT 0,
  totalStorageUsedGB DECIMAL(10, 2) DEFAULT 0,
  peakConcurrentRequests INT DEFAULT 0,
  averageResponseTime INT DEFAULT 0,
  totalErrors INT DEFAULT 0,
  costEstimate DECIMAL(10, 2) DEFAULT 0,
  createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
  updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY unique_tenant_month (tenantId, year, month),
  FOREIGN KEY (tenantId) REFERENCES tenants(id),
  INDEX idx_tenant_month (tenantId, year, month)
);

-- Rate limit events (for alerting)
CREATE TABLE rate_limit_events (
  id INT PRIMARY KEY AUTO_INCREMENT,
  tenantId INT NOT NULL,
  userId INT NOT NULL,
  eventType ENUM('quota_warning', 'quota_exceeded', 'concurrent_limit_exceeded', 'plan_upgrade_recommended') NOT NULL,
  quotaType ENUM('requests', 'storage', 'concurrent', 'integrations') NOT NULL,
  currentUsage INT,
  quotaLimit INT,
  percentageUsed INT,
  timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
  acknowledged BOOLEAN DEFAULT FALSE,
  acknowledgedAt DATETIME,
  acknowledgedBy INT,
  FOREIGN KEY (tenantId) REFERENCES tenants(id),
  FOREIGN KEY (userId) REFERENCES users(id),
  INDEX idx_tenant_timestamp (tenantId, timestamp),
  INDEX idx_acknowledged (acknowledged)
);

-- Pricing plans configuration
CREATE TABLE pricing_plans (
  id INT PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(100) NOT NULL UNIQUE,
  planType ENUM('free', 'starter', 'professional', 'enterprise') NOT NULL UNIQUE,
  monthlyPrice DECIMAL(10, 2),
  requestsPerDay INT,
  requestsPerMonth INT,
  concurrentRequests INT,
  storageGBPerMonth INT,
  customIntegrationsAllowed INT,
  advancedReportingEnabled BOOLEAN,
  prioritySupportEnabled BOOLEAN,
  features JSON,
  description TEXT,
  displayOrder INT,
  isActive BOOLEAN DEFAULT TRUE,
  createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
  updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_plan_type (planType),
  INDEX idx_active (isActive)
);

-- Upgrade recommendations
CREATE TABLE upgrade_recommendations (
  id INT PRIMARY KEY AUTO_INCREMENT,
  tenantId INT NOT NULL,
  currentPlanType VARCHAR(50),
  recommendedPlanType VARCHAR(50),
  reason VARCHAR(255),
  estimatedCostSavings DECIMAL(10, 2),
  estimatedCostIncrease DECIMAL(10, 2),
  createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
  dismissedAt DATETIME,
  dismissedBy INT,
  FOREIGN KEY (tenantId) REFERENCES tenants(id),
  INDEX idx_tenant_created (tenantId, createdAt)
);
