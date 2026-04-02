import { readFileSync } from 'fs';
const content = readFileSync('client/src/components/HelpPanel.tsx', 'utf8');
const lines = content.split('\n');
let openBraces = 0;
// Track the depth at each line
const depths = [];
for (let i = 0; i < lines.length; i++) {
  const line = lines[i];
  openBraces += (line.match(/{/g) || []).length;
  openBraces -= (line.match(/}/g) || []).length;
  depths.push(openBraces);
}

// Find where depth goes from 0 back to 1 after line 4459 (0-indexed: 4458)
// This would indicate a new top-level function starting inside another
for (let i = 4459; i < lines.length; i++) {
  const prevDepth = i > 0 ? depths[i-1] : 0;
  const currDepth = depths[i];
  if (prevDepth === 0 && currDepth > 0) {
    console.log(`New scope opens at line ${i+1} (depth 0->1): ${lines[i].trim().substring(0, 80)}`);
  }
  if (prevDepth > 0 && currDepth === 0) {
    console.log(`Scope closes at line ${i+1} (depth ${prevDepth}->0): ${lines[i].trim().substring(0, 80)}`);
  }
}
console.log('Done');
