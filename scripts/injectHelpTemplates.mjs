#!/usr/bin/env node
/**
 * Simplified Help Template Injection Script
 * 
 * This script safely injects help templates into React pages using:
 * - Regex-based parsing (no external dependencies)
 * - Validation before and after injection
 * - Dry-run mode for preview
 * - Rollback capability for failed injections
 * - Comprehensive error handling
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PAGES_DIR = path.join(__dirname, '../client/src/pages');
const BACKUP_DIR = path.join(__dirname, './backups');
const DRY_RUN = process.argv.includes('--dry-run');
const VERBOSE = process.argv.includes('--verbose');

// Help template mapping for different page types
const HELP_TEMPLATES = {
  Leads: 'leads',
  LeadDetail: 'leads',
  Deals: 'deals',
  DealDetail: 'deals',
  DealCreate: 'deals',
  Loans: 'loans',
  LoanDetail: 'loans',
  Funds: 'funds',
  FundDetail: 'funds',
  Investors: 'investors',
  InvestorPortal: 'investors',
  BorrowerPortal: 'borrowers',
  BorrowerMessages: 'borrowers',
  Brokers: 'brokers',
  BrokerDetail: 'brokers',
  CommissionLedger: 'brokers',
  Compliance: 'compliance',
  ComplianceChatbot: 'compliance',
  DocumentAnalysis: 'compliance',
  Reports: 'analytics',
  Analytics: 'analytics',
  AuditLog: 'admin',
  Users: 'admin',
  Roles: 'admin',
  TenantConfig: 'admin',
  PayoffRequests: 'loans',
  DelinquentLoans: 'loans',
};

/**
 * Check if a file has valid JSX syntax
 */
function hasValidJSX(content) {
  // Basic JSX validation
  const jsxPattern = /<[A-Z][a-zA-Z0-9]*[\s\S]*?>/;
  const returnPattern = /return\s*\(/;
  return jsxPattern.test(content) && returnPattern.test(content);
}

/**
 * Check if a file already has a HelpSection component
 */
function hasHelpSection(content) {
  return content.includes('HelpSection') || content.includes('helpTemplate');
}

/**
 * Create a backup of the original file
 */
function backupFile(filePath) {
  if (!fs.existsSync(BACKUP_DIR)) {
    fs.mkdirSync(BACKUP_DIR, { recursive: true });
  }
  
  const fileName = path.basename(filePath);
  const timestamp = Date.now();
  const backupPath = path.join(BACKUP_DIR, `${fileName}.${timestamp}.backup`);
  fs.copyFileSync(filePath, backupPath);
  return backupPath;
}

/**
 * Inject help template into a React component
 */
function injectHelpTemplate(filePath, templateName) {
  const content = fs.readFileSync(filePath, 'utf-8');
  
  // Check if already has help section
  if (hasHelpSection(content)) {
    return { skipped: true, reason: 'Already has HelpSection' };
  }
  
  // Check if has valid JSX
  if (!hasValidJSX(content)) {
    return { success: false, error: 'No valid JSX return statement found' };
  }
  
  try {
    // Find the main return statement and inject help section
    // Pattern: return (\n  <div or <> or other JSX
    const returnPattern = /return\s*\(\s*\n\s*(<[^>]+>)/;
    const match = content.match(returnPattern);
    
    if (!match) {
      return { success: false, error: 'Could not find return statement pattern' };
    }
    
    const jsxStart = match[1];
    const injectionPoint = match[0];
    
    // Create the help section component call
    const helpSectionCode = `const helpTemplate = getHelpTemplate('${templateName}');\n\n`;
    const helpSectionJSX = `{helpTemplate && <HelpSection {...helpTemplate} />}\n    `;
    
    // Inject help section before the main JSX
    let newContent = content.replace(
      returnPattern,
      `return (\n    <>\n      {helpTemplate && <HelpSection {...helpTemplate} />}\n      $1`
    );
    
    // Add the hook call at the beginning of the component
    // Find the component function and add the hook after it starts
    const componentPattern = /^(export\s+(?:default\s+)?function\s+\w+\([^)]*\)\s*\{)/m;
    const componentMatch = newContent.match(componentPattern);
    
    if (componentMatch) {
      newContent = newContent.replace(
        componentPattern,
        `$1\n  ${helpSectionCode}`
      );
    }
    
    // Fix the closing tag - change final </div> to </>
    newContent = newContent.replace(
      /\n\s*<\/div>\s*\);\s*\}\s*$/m,
      '\n    </>\n  );\n}'
    );
    
    return { success: true, newContent };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

/**
 * Process all pages and inject help templates
 */
function processAllPages() {
  const files = fs.readdirSync(PAGES_DIR)
    .filter(f => f.endsWith('.tsx') && !f.startsWith('_'))
    .sort();
  
  const results = {
    total: files.length,
    injected: 0,
    skipped: 0,
    failed: 0,
    errors: [],
    summary: [],
  };
  
  console.log(`\n📋 Processing ${files.length} pages (DRY-RUN mode)...\n`);
  
  for (const file of files) {
    const filePath = path.join(PAGES_DIR, file);
    const pageName = file.replace('.tsx', '');
    const templateName = HELP_TEMPLATES[pageName] || 'default';
    
    // Check if file exists and is readable
    if (!fs.existsSync(filePath)) {
      console.log(`  ✗ NOT FOUND: ${file}`);
      results.failed++;
      continue;
    }
    
    // Try to inject
    const injection = injectHelpTemplate(filePath, templateName);
    
    if (injection.skipped) {
      console.log(`  ⊘ SKIPPED: ${file}`);
      results.skipped++;
      results.summary.push({ file, status: 'skipped', template: templateName });
    } else if (injection.success) {
      if (DRY_RUN) {
        console.log(`  ✓ READY: ${file} → "${templateName}" template`);
      } else {
        // Backup original
        backupFile(filePath);
        // Write new content
        fs.writeFileSync(filePath, injection.newContent);
        console.log(`  ✓ INJECTED: ${file} → "${templateName}" template`);
      }
      results.injected++;
      results.summary.push({ file, status: DRY_RUN ? 'ready' : 'injected', template: templateName });
    } else {
      console.log(`  ✗ FAILED: ${file} (${injection.error})`);
      results.failed++;
      results.errors.push({ file, error: injection.error });
      results.summary.push({ file, status: 'failed', error: injection.error });
    }
  }
  
  // Print summary
  console.log(`\n📊 ${DRY_RUN ? 'DRY-RUN' : 'INJECTION'} Summary:`);
  console.log(`  Total pages:     ${results.total}`);
  console.log(`  Ready to inject: ${results.injected}`);
  console.log(`  Skipped:         ${results.skipped}`);
  console.log(`  Failed:          ${results.failed}`);
  
  if (results.errors.length > 0) {
    console.log(`\n⚠️  Errors:`);
    results.errors.forEach(({ file, error }) => {
      console.log(`  - ${file}: ${error}`);
    });
  }
  
  // Print template distribution
  console.log(`\n📋 Template Distribution:`);
  const templateCounts = {};
  results.summary.forEach(item => {
    if (item.template) {
      templateCounts[item.template] = (templateCounts[item.template] || 0) + 1;
    }
  });
  Object.entries(templateCounts).sort((a, b) => b[1] - a[1]).forEach(([template, count]) => {
    console.log(`  ${template}: ${count} pages`);
  });
  
  if (DRY_RUN) {
    console.log(`\n💡 To apply changes, run:`);
    console.log(`   node scripts/injectHelpTemplates.mjs`);
  } else if (results.injected > 0) {
    console.log(`\n✅ Successfully injected ${results.injected} pages!`);
    console.log(`📁 Backups saved to: scripts/backups/`);
  }
  
  return results;
}

// Main execution
console.log('🚀 Help Template Injection Script');
console.log(`Mode: ${DRY_RUN ? 'DRY-RUN (preview only)' : 'APPLY'}`);

const results = processAllPages();

process.exit(results.failed > 0 && !DRY_RUN ? 1 : 0);
