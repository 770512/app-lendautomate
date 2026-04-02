import { readFileSync } from 'fs';
const content = readFileSync('client/src/components/HelpPanel.tsx', 'utf8');
const lines = content.split('\n');
let openBraces = 0;
let inFunc = false;
let funcName = '';
for (let i = 4459; i < lines.length; i++) {
  const line = lines[i];
  if (!inFunc && (line.includes('function ') || line.includes('interface '))) {
    inFunc = true;
    funcName = line.trim().substring(0, 50);
    openBraces = 0;
    console.log(`Starting at line ${i+1}: ${funcName}`);
  }
  if (inFunc) {
    openBraces += (line.match(/{/g) || []).length;
    openBraces -= (line.match(/}/g) || []).length;
    if (openBraces === 0) {
      console.log(`  Ends at line ${i+1}, braces balanced`);
      inFunc = false;
    }
  }
}
console.log(`Final: openBraces=${openBraces}, inFunc=${inFunc}`);
