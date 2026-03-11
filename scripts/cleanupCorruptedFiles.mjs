#!/usr/bin/env node
/**
 * Cleanup Script for Corrupted Help Template Injections
 * 
 * This script removes the corrupted help template injections from all pages
 * by removing the malformed JSX that was incorrectly added.
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PAGES_DIR = path.join(__dirname, '../client/src/pages');

// Pattern to match corrupted help template injections
const CORRUPTED_PATTERNS = [
  // Pattern 1: {helpTemplate && <HelpSection {...helpTemplate} />} at start of return
  /return \(\s*\{helpTemplate && <HelpSection \{\.\.\.helpTemplate\} \/>\}\s*/,
  // Pattern 2: Orphaned helpTemplate JSX
  /\s*\{helpTemplate && <HelpSection \{\.\.\.helpTemplate\} \/>\}\s*/,
];

function cleanFile(filePath) {
  try {
    let content = fs.readFileSync(filePath, 'utf-8');
    const original = content;
    
    // Remove corrupted patterns
    for (const pattern of CORRUPTED_PATTERNS) {
      content = content.replace(pattern, 'return (');
    }
    
    // Fix fragment wrapping if needed
    if (content.includes('return (\n    <>') && !content.includes('return (\n    <>')) {
      // Already properly wrapped
    }
    
    // Check if file was modified
    if (content !== original) {
      fs.writeFileSync(filePath, content);
      return { cleaned: true, file: path.basename(filePath) };
    }
    
    return { cleaned: false, file: path.basename(filePath) };
  } catch (error) {
    return { error: true, file: path.basename(filePath), message: error.message };
  }
}

function main() {
  console.log('🧹 Cleaning up corrupted help template injections...\n');
  
  const files = fs.readdirSync(PAGES_DIR)
    .filter(f => f.endsWith('.tsx'))
    .sort();
  
  let cleaned = 0;
  let errors = 0;
  
  for (const file of files) {
    const filePath = path.join(PAGES_DIR, file);
    const result = cleanFile(filePath);
    
    if (result.error) {
      console.log(`  ✗ ERROR: ${result.file} - ${result.message}`);
      errors++;
    } else if (result.cleaned) {
      console.log(`  ✓ CLEANED: ${result.file}`);
      cleaned++;
    }
  }
  
  console.log(`\n📊 Summary:`);
  console.log(`  Files cleaned: ${cleaned}`);
  console.log(`  Errors: ${errors}`);
  
  if (cleaned > 0) {
    console.log(`\n✅ Cleanup complete! Run 'pnpm dev' to verify.`);
  } else {
    console.log(`\n⚠️  No corrupted files found.`);
  }
}

main();
