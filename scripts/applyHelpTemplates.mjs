#!/usr/bin/env node

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const pagesDir = path.join(__dirname, "../client/src/pages");

// Help template mapping
const HELP_TEMPLATE_MAPPING = {
  Leads: "leads_overview",
  LeadDetail: "lead_detail",
  LeadCreate: "lead_creation",
  LeadImport: "lead_bulk_import",
  Deals: "deals_overview",
  DealDetail: "deal_detail",
  DealCreate: "deal_creation",
  DealUnderwriting: "deal_underwriting",
  DealDocuments: "deal_documents",
  Funds: "funds_overview",
  FundDetail: "fund_detail",
  FundCreate: "fund_creation",
  FundInvestors: "fund_investors",
  FundPerformance: "fund_performance",
  ComplianceChatbot: "compliance_chatbot",
  ComplianceDocuments: "compliance_documents",
  ComplianceReports: "compliance_reports",
  ComplianceAudit: "compliance_audit",
  BorrowerPortal: "borrower_portal",
  BorrowerApplications: "borrower_applications",
  BorrowerDocuments: "borrower_documents",
  BorrowerMessages: "borrower_messages",
  InvestorPortal: "investor_portal",
  InvestorInvestments: "investor_investments",
  InvestorDistributions: "investor_distributions",
  InvestorDocuments: "investor_documents",
  Users: "admin_users",
  Roles: "admin_roles",
  AuditLog: "admin_audit_log",
  TenantConfig: "admin_settings",
  LLMMonitoringDashboard: "admin_llm_monitoring",
  Brokers: "brokers_overview",
  BrokerDetail: "broker_detail",
  CommissionLedger: "broker_commissions",
  BrokerPerformance: "broker_performance",
  Loans: "loans_overview",
  LoanDetail: "loan_detail",
  LoanServicing: "loan_servicing",
  PayoffRequests: "loan_payments",
  AnalyticsDashboard: "analytics_dashboard",
  Reports: "analytics_reports",
  DataExport: "analytics_export",
  DelinquentLoans: "delinquent_loans",
  DelinquencyActions: "delinquency_actions",
  DelinquencyReports: "delinquency_reports",
};

/**
 * Extract component name from file path
 */
function getComponentName(filePath) {
  const fileName = path.basename(filePath, ".tsx");
  return fileName;
}

/**
 * Check if a file already has HelpSection imported
 */
function hasHelpSection(content) {
  return (
    content.includes("HelpSection") ||
    content.includes("useHelpTemplate") ||
    content.includes("from '@/components/HelpSection'")
  );
}

/**
 * Add HelpSection import if not present
 */
function addHelpSectionImport(content) {
  if (content.includes("import { HelpSection }")) {
    return content;
  }

  // Find the last import statement
  const importRegex = /import\s+.*?from\s+['"].*?['"]\s*;/g;
  const imports = content.match(importRegex) || [];

  if (imports.length === 0) {
    return `import { HelpSection } from "@/components/HelpSection";\n\n${content}`;
  }

  const lastImport = imports[imports.length - 1];
  const lastImportIndex = content.lastIndexOf(lastImport);
  const insertPosition = lastImportIndex + lastImport.length;

  return (
    content.slice(0, insertPosition) +
    `\nimport { useHelpTemplate } from "@/hooks/useHelpTemplate";` +
    content.slice(insertPosition)
  );
}

/**
 * Add useHelpTemplate hook call in component
 */
function addHelpHookCall(content, componentName) {
  const templateKey = HELP_TEMPLATE_MAPPING[componentName];
  if (!templateKey) return content;

  // Check if hook is already called
  if (content.includes("useHelpTemplate")) {
    return content;
  }

  // Find the component function and add hook call after it
  const functionRegex = /export\s+(?:default\s+)?function\s+\w+\s*\([^)]*\)\s*\{/;
  const match = content.match(functionRegex);

  if (!match) {
    return content;
  }

  const insertPosition = match.index + match[0].length;
  const hookCall = `\n  const helpTemplate = useHelpTemplate("${componentName.toLowerCase()}");`;

  return (
    content.slice(0, insertPosition) +
    hookCall +
    content.slice(insertPosition)
  );
}

/**
 * Add HelpSection component before main content
 */
function addHelpSectionComponent(content, componentName) {
  const templateKey = HELP_TEMPLATE_MAPPING[componentName];
  if (!templateKey) return content;

  // Check if HelpSection is already rendered
  if (content.includes("<HelpSection")) {
    return content;
  }

  // Find the main return statement
  const returnRegex = /return\s*\(/;
  const match = content.match(returnRegex);

  if (!match) {
    return content;
  }

  const insertPosition = match.index + match[0].length;
  const helpComponent = `\n    {helpTemplate && <HelpSection {...helpTemplate} />}`;

  return (
    content.slice(0, insertPosition) +
    helpComponent +
    content.slice(insertPosition)
  );
}

/**
 * Process a single page file
 */
function processPageFile(filePath) {
  try {
    const componentName = getComponentName(filePath);

    // Skip if no template mapping exists
    if (!HELP_TEMPLATE_MAPPING[componentName]) {
      return { status: "skipped", reason: "No template mapping" };
    }

    // Skip if already has HelpSection
    let content = fs.readFileSync(filePath, "utf-8");
    if (hasHelpSection(content)) {
      return { status: "skipped", reason: "Already has HelpSection" };
    }

    // Add imports
    content = addHelpSectionImport(content);

    // Add hook call
    content = addHelpHookCall(content, componentName);

    // Add component
    content = addHelpSectionComponent(content, componentName);

    // Write updated content
    fs.writeFileSync(filePath, content, "utf-8");

    return { status: "updated", component: componentName };
  } catch (error) {
    return { status: "error", error: error.message };
  }
}

/**
 * Main function to process all pages
 */
async function main() {
  console.log("🚀 Starting help template activation...\n");

  try {
    const files = fs.readdirSync(pagesDir).filter((f) => f.endsWith(".tsx"));
    console.log(`📁 Found ${files.length} page files\n`);

    const results = {
      updated: [],
      skipped: [],
      errors: [],
    };

    for (const file of files) {
      const filePath = path.join(pagesDir, file);
      const result = processPageFile(filePath);

      if (result.status === "updated") {
        results.updated.push(result.component);
        console.log(`✅ Updated: ${result.component}`);
      } else if (result.status === "skipped") {
        results.skipped.push({ file, reason: result.reason });
      } else {
        results.errors.push({ file, error: result.error });
        console.log(`❌ Error in ${file}: ${result.error}`);
      }
    }

    console.log("\n📊 Summary:");
    console.log(`   Updated: ${results.updated.length}`);
    console.log(`   Skipped: ${results.skipped.length}`);
    console.log(`   Errors: ${results.errors.length}`);

    if (results.updated.length > 0) {
      console.log("\n✨ Successfully updated pages:");
      results.updated.forEach((c) => console.log(`   - ${c}`));
    }

    process.exit(results.errors.length > 0 ? 1 : 0);
  } catch (error) {
    console.error("❌ Fatal error:", error.message);
    process.exit(1);
  }
}

main();
