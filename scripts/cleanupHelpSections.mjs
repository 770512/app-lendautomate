#!/usr/bin/env node

/**
 * Help Section Cleanup Script
 * 
 * Removes corrupted or malformed help section code from all pages
 * to prepare for fresh injection with the improved script.
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.join(__dirname, '..');
const pagesDir = path.join(projectRoot, 'client/src/pages');

let stats = {
  total: 0,
  cleaned: 0,
  failed: 0,
};

function cleanFile(filePath, fileName) {
  stats.total++;

  try {
    let content = fs.readFileSync(filePath, 'utf-8');
    const originalContent = content;

    // Remove malformed help section imports
    content = content.replace(/import\s+{\s*useHelpTemplate\s*}\s+from\s+['"]@\/hooks\/useHelpTemplate['"];\n?/g, '');
    content = content.replace(/import\s+{\s*HelpSection\s*}\s+from\s+['"]@\/components\/HelpSection['"];\n?/g, '');

    // Remove malformed hook calls (lines with helpTemplate && or const helpTemplate)
    content = content.replace(/\s*const\s+helpTemplate\s*=\s*useHelpTemplate\([^)]*\);?\n?/g, '');
    content = content.replace(/\s*{\s*helpTemplate\s*&&\s*<HelpSection\s*{\.\.\.helpTemplate\s*}\s*\/>\s*}\n?/g, '');

    // Remove extra blank lines
    content = content.replace(/\n\n\n+/g, '\n\n');

    // Only write if changes were made
    if (content !== originalContent) {
      fs.writeFileSync(filePath, content);
      stats.cleaned++;
      console.log(`✓ Cleaned ${fileName}`);
    } else {
      console.log(`- No changes ${fileName}`);
    }
  } catch (err) {
    stats.failed++;
    console.log(`✗ Error ${fileName}: ${err.message}`);
  }
}

function main() {
  console.log('Help Section Cleanup Script\n');

  const files = fs.readdirSync(pagesDir)
    .filter(f => f.endsWith('.tsx') && !f.startsWith('.'))
    .sort();

  console.log(`Found ${files.length} page files\n`);

  files.forEach(file => {
    const filePath = path.join(pagesDir, file);
    cleanFile(filePath, file);
  });

  console.log(`\nSummary:`);
  console.log(`Total:   ${stats.total}`);
  console.log(`Cleaned: ${stats.cleaned}`);
  console.log(`Failed:  ${stats.failed}`);
}

main();
