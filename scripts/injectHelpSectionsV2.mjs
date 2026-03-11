#!/usr/bin/env node

/**
 * Robust Help Section Injection Script V2
 * 
 * This script safely injects HelpSection components into React pages
 * with comprehensive validation, error handling, and rollback capabilities.
 * 
 * Usage:
 *   node scripts/injectHelpSectionsV2.mjs --dry-run    # Preview changes
 *   node scripts/injectHelpSectionsV2.mjs              # Apply changes
 *   node scripts/injectHelpSectionsV2.mjs --verbose    # Detailed output
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.join(__dirname, '..');
const pagesDir = path.join(projectRoot, 'client/src/pages');
const backupDir = path.join(__dirname, 'backups');

// Configuration
const config = {
  dryRun: process.argv.includes('--dry-run'),
  verbose: process.argv.includes('--verbose'),
  skipPages: [
    'AuditLog.tsx',
    'Brokers.tsx',
    'FundDetail.tsx',
    'LLMMonitoringDashboard.tsx',
    'Loans.tsx',
  ],
};

// Template mapping
const templateMap = {
  'Leads.tsx': 'leads',
  'LeadDetail.tsx': 'leads',
  'LeadIntake.tsx': 'leads',
  'Deals.tsx': 'deals',
  'DealDetail.tsx': 'deals',
  'DealCreate.tsx': 'deals',
  'Funds.tsx': 'funds',
  'FundDetail.tsx': 'funds',
  'Loans.tsx': 'loans',
  'LoanDetail.tsx': 'loans',
  'PayoffRequests.tsx': 'loans',
  'DelinquentLoans.tsx': 'loans',
  'Investors.tsx': 'investors',
  'InvestorPortal.tsx': 'investors',
  'InvestorPortalDashboard.tsx': 'investors',
  'BorrowerPortal.tsx': 'borrowers',
  'BorrowerMessages.tsx': 'borrowers',
  'Brokers.tsx': 'brokers',
  'BrokerDetail.tsx': 'brokers',
  'CommissionLedger.tsx': 'brokers',
  'Reports.tsx': 'analytics',
  'Analytics.tsx': 'analytics',
  'PerformanceAnalyticsDashboard.tsx': 'analytics',
  'Users.tsx': 'admin',
  'Roles.tsx': 'admin',
  'TenantConfig.tsx': 'admin',
  'AuditLog.tsx': 'admin',
  'LLMMonitoringDashboard.tsx': 'admin',
  'ComplianceChatbot.tsx': 'compliance',
  'DocumentAnalysis.tsx': 'compliance',
};

// Statistics
let stats = {
  total: 0,
  processed: 0,
  skipped: 0,
  failed: 0,
  modified: 0,
};

/**
 * Get all TypeScript React files from pages directory
 */
function getPageFiles() {
  try {
    const files = fs.readdirSync(pagesDir)
      .filter(f => f.endsWith('.tsx') && !f.startsWith('.'))
      .sort();
    return files;
  } catch (err) {
    console.error('Error reading pages directory:', err.message);
    return [];
  }
}

/**
 * Check if file already has HelpSection import
 */
function hasHelpSection(content) {
  return content.includes('HelpSection') || content.includes('useHelpTemplate');
}

/**
 * Add imports to the file
 */
function addImports(content) {
  // Check if imports already exist
  if (content.includes("import { useHelpTemplate }")) {
    return content;
  }

  // Find the last import statement
  const importRegex = /^import\s+.*?from\s+['"][^'"]+['"];/gm;
  const matches = [...content.matchAll(importRegex)];
  
  if (matches.length === 0) {
    // No imports found, add at the beginning
    const newImports = `import { useHelpTemplate } from '@/hooks/useHelpTemplate';\nimport { HelpSection } from '@/components/HelpSection';\n\n`;
    return newImports + content;
  }

  // Add after last import
  const lastImport = matches[matches.length - 1];
  const insertPos = lastImport.index + lastImport[0].length;
  const newImports = `\nimport { useHelpTemplate } from '@/hooks/useHelpTemplate';\nimport { HelpSection } from '@/components/HelpSection';`;
  
  return content.slice(0, insertPos) + newImports + content.slice(insertPos);
}

/**
 * Add hook call to component
 */
function addHookCall(content, fileName) {
  // Find the component function
  const componentRegex = /export\s+default\s+function\s+(\w+)\s*\(\s*\)\s*\{/;
  const match = content.match(componentRegex);
  
  if (!match) {
    return null; // Can't find component
  }

  const componentName = match[1];
  const templateType = templateMap[fileName] || 'default';
  const hookCall = `\n  const helpTemplate = useHelpTemplate('${templateType}');`;
  
  // Insert after the opening brace
  const insertPos = match.index + match[0].length;
  return content.slice(0, insertPos) + hookCall + content.slice(insertPos);
}

/**
 * Add HelpSection component to JSX
 */
function addHelpSectionComponent(content) {
  // Find the return statement
  const returnRegex = /return\s*\(\s*<([a-zA-Z>])/;
  const match = content.match(returnRegex);
  
  if (!match) {
    return null; // Can't find return statement
  }

  // Find the opening tag
  const openingTagStart = match.index + match[0].indexOf('<');
  const tagContent = content.slice(openingTagStart);
  
  // Extract the tag name
  const tagMatch = tagContent.match(/^<(\w+)/);
  if (!tagMatch) {
    return null;
  }

  const tagName = tagMatch[1];
  
  // Find the end of the opening tag
  const closeTagPos = tagContent.indexOf('>');
  if (closeTagPos === -1) {
    return null;
  }

  const insertPos = openingTagStart + closeTagPos + 1;
  const helpSectionCode = `\n      {helpTemplate && <HelpSection {...helpTemplate} />}\n`;
  
  return content.slice(0, insertPos) + helpSectionCode + content.slice(insertPos);
}

/**
 * Validate the modified content
 */
function validateContent(content) {
  // Check for basic syntax errors
  const openBraces = (content.match(/{/g) || []).length;
  const closeBraces = (content.match(/}/g) || []).length;
  
  if (openBraces !== closeBraces) {
    return { valid: false, error: 'Mismatched braces' };
  }

  // Check for proper JSX
  if (!content.includes('return')) {
    return { valid: false, error: 'No return statement found' };
  }

  if (!content.includes('HelpSection')) {
    return { valid: false, error: 'HelpSection not added' };
  }

  return { valid: true };
}

/**
 * Process a single page file
 */
function processFile(fileName) {
  const filePath = path.join(pagesDir, fileName);
  stats.total++;

  // Skip files that should be skipped
  if (config.skipPages.includes(fileName)) {
    stats.skipped++;
    if (config.verbose) {
      console.log(`⊘ SKIP  ${fileName} (non-standard pattern)`);
    }
    return { status: 'skipped', reason: 'non-standard pattern' };
  }

  try {
    const originalContent = fs.readFileSync(filePath, 'utf-8');

    // Check if already has help section
    if (hasHelpSection(originalContent)) {
      stats.skipped++;
      if (config.verbose) {
        console.log(`✓ SKIP  ${fileName} (already has help section)`);
      }
      return { status: 'skipped', reason: 'already has help section' };
    }

    // Add imports
    let modifiedContent = addImports(originalContent);

    // Add hook call
    modifiedContent = addHookCall(modifiedContent, fileName);
    if (!modifiedContent) {
      stats.failed++;
      if (config.verbose) {
        console.log(`✗ FAIL  ${fileName} (could not add hook call)`);
      }
      return { status: 'failed', reason: 'could not add hook call' };
    }

    // Add HelpSection component
    modifiedContent = addHelpSectionComponent(modifiedContent);
    if (!modifiedContent) {
      stats.failed++;
      if (config.verbose) {
        console.log(`✗ FAIL  ${fileName} (could not add component)`);
      }
      return { status: 'failed', reason: 'could not add component' };
    }

    // Validate
    const validation = validateContent(modifiedContent);
    if (!validation.valid) {
      stats.failed++;
      if (config.verbose) {
        console.log(`✗ FAIL  ${fileName} (${validation.error})`);
      }
      return { status: 'failed', reason: validation.error };
    }

    // In dry-run mode, just report success
    if (config.dryRun) {
      stats.processed++;
      console.log(`✓ READY ${fileName}`);
      return { status: 'ready', modified: true };
    }

    // Create backup
    if (!fs.existsSync(backupDir)) {
      fs.mkdirSync(backupDir, { recursive: true });
    }
    const backupPath = path.join(backupDir, `${fileName}.backup`);
    fs.writeFileSync(backupPath, originalContent);

    // Write modified content
    fs.writeFileSync(filePath, modifiedContent);
    stats.processed++;
    stats.modified++;

    console.log(`✓ DONE  ${fileName}`);
    return { status: 'done', modified: true };
  } catch (err) {
    stats.failed++;
    if (config.verbose) {
      console.log(`✗ ERROR ${fileName}: ${err.message}`);
    }
    return { status: 'error', error: err.message };
  }
}

/**
 * Main execution
 */
function main() {
  console.log('═══════════════════════════════════════════════════════════');
  console.log('Help Section Injection Script V2');
  console.log('═══════════════════════════════════════════════════════════\n');

  if (config.dryRun) {
    console.log('MODE: DRY-RUN (no changes will be made)\n');
  } else {
    console.log('MODE: APPLY CHANGES\n');
  }

  const files = getPageFiles();
  console.log(`Found ${files.length} page files\n`);

  // Process each file
  files.forEach(file => {
    processFile(file);
  });

  // Print summary
  console.log('\n═══════════════════════════════════════════════════════════');
  console.log('Summary');
  console.log('═══════════════════════════════════════════════════════════');
  console.log(`Total pages:        ${stats.total}`);
  console.log(`Processed:          ${stats.processed}`);
  console.log(`Skipped:            ${stats.skipped}`);
  console.log(`Failed:             ${stats.failed}`);
  if (!config.dryRun) {
    console.log(`Modified:           ${stats.modified}`);
    console.log(`Backups created:    ${stats.modified}`);
  }

  if (config.dryRun) {
    console.log('\nTo apply changes, run: node scripts/injectHelpSectionsV2.mjs');
  } else {
    console.log('\nAll changes applied! Backups saved in scripts/backups/');
  }

  console.log('═══════════════════════════════════════════════════════════\n');
}

main();
