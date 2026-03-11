import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const pagesDir = path.join(__dirname, '../client/src/pages');

// Get all .tsx files in pages directory
const files = fs.readdirSync(pagesDir).filter(f => f.endsWith('.tsx'));

let fixedCount = 0;
let errorCount = 0;

files.forEach(file => {
  const filePath = path.join(pagesDir, file);
  let content = fs.readFileSync(filePath, 'utf-8');
  const originalContent = content;

  // Pattern 1: Remove {helpTemplate && <HelpSection {...helpTemplate} />} from inside JSX elements
  // This pattern appears in nested components where helpTemplate is not in scope
  const pattern1 = /\s*\{helpTemplate\s*&&\s*<HelpSection\s*\{\.\.\.helpTemplate\}\s*\/>\}\s*/g;
  
  if (pattern1.test(content)) {
    content = content.replace(pattern1, '');
    console.log(`✓ Fixed: ${file}`);
    fixedCount++;
  }

  // Write back if changed
  if (content !== originalContent) {
    fs.writeFileSync(filePath, content, 'utf-8');
  }
});

console.log(`\n✅ Fixed ${fixedCount} files with incorrect help section references`);
