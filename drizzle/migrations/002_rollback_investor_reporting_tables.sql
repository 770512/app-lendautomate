-- ============================================================================
-- Rollback Migration: Drop Investor Reporting Tables
-- Date: 2026-03-03
-- Description: Rollback script to remove all investor reporting tables
-- WARNING: This will delete all investor statement data!
-- ============================================================================

-- Drop tables in reverse order of dependencies
-- (child tables first, then parent tables)

-- Drop statement_capital_calls (depends on investor_statements)
DROP TABLE IF EXISTS statement_capital_calls;

-- Drop statement_distributions (depends on investor_statements)
DROP TABLE IF EXISTS statement_distributions;

-- Drop investor_statements (parent table)
DROP TABLE IF EXISTS investor_statements;

-- Drop fund_performance_metrics (parent table)
DROP TABLE IF EXISTS fund_performance_metrics;

-- Drop statement_schedules (parent table)
DROP TABLE IF EXISTS statement_schedules;

-- ============================================================================
-- Verification Query
-- ============================================================================

-- Verify all tables were dropped
SELECT TABLE_NAME
FROM information_schema.TABLES
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME IN (
    'investor_statements',
    'fund_performance_metrics',
    'statement_schedules',
    'statement_distributions',
    'statement_capital_calls'
  );

-- Should return empty result set if rollback successful
