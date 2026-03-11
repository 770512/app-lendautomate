import fs from 'fs';
import path from 'path';

const PAGES_DIR = 'client/src/pages';

// Pages 21-40 with their help template types
const PRIORITY_PAGES = [
  { file: 'BorrowerAccessLog.tsx', template: 'borrowers' },
  { file: 'BorrowerCommunicationPortalUI.tsx', template: 'borrowers' },
  { file: 'BorrowerCompliancePortalUI.tsx', template: 'borrowers' },
  { file: 'BorrowerLogin.tsx', template: 'borrowers' },
  { file: 'BorrowerMessages.tsx', template: 'borrowers' },
  { file: 'BrokerPortalLogin.tsx', template: 'brokers' },
  { file: 'BrokerageDetail.tsx', template: 'brokers' },
  { file: 'CommissionLedger.tsx', template: 'brokers' },
  { file: 'ComplianceAnalyticsUI.tsx', template: 'compliance' },
  { file: 'ComplianceAuditExportUI.tsx', template: 'compliance' },
  { file: 'ComplianceBenchmarkingUI.tsx', template: 'compliance' },
  { file: 'ComplianceChatbot.tsx', template: 'compliance' },
  { file: 'ComplianceReportingUI.tsx', template: 'compliance' },
  { file: 'ComplianceRuleConfigUI.tsx', template: 'compliance' },
  { file: 'ComplianceScoreboardUI.tsx', template: 'compliance' },
  { file: 'ComplianceStatusDashboardUI.tsx', template: 'compliance' },
  { file: 'ComplianceTrendAnalysisUI.tsx', template: 'compliance' },
  { file: 'CertificationProgramUI.tsx', template: 'default' },
  { file: 'DelinquentLoans.tsx', template: 'loans' },
  { file: 'DocumentAnalysis.tsx', template: 'compliance' },
];

function addHelpSectionToFile(filePath, templateType) {
  let content = fs.readFileSync(filePath, 'utf-8');

  // Check if already has help section
  if (content.includes('HelpSection') || content.includes('useHelpTemplate')) {
    return { status: 'SKIP', reason: 'Already has help section' };
  }

  // Add imports if not present
  if (!content.includes("import { useHelpTemplate }")) {
    const lucideImportMatch = content.match(/import\s+{[^}]*}\s+from\s+["']lucide-react["']/);
    if (lucideImportMatch) {
      const insertPos = content.indexOf(lucideImportMatch[0]) + lucideImportMatch[0].length;
      content = content.slice(0, insertPos) + "\nimport { useHelpTemplate } from '@/hooks/useHelpTemplate';\nimport { HelpSection } from '@/components/HelpSection';" + content.slice(insertPos);
    } else {
      // If no lucide import, add after other imports
      const lastImportMatch = content.match(/import\s+.*from\s+["'][^"']+["'];?\n/);
      if (lastImportMatch) {
        const insertPos = content.indexOf(lastImportMatch[0]) + lastImportMatch[0].length;
        content = content.slice(0, insertPos) + "import { useHelpTemplate } from '@/hooks/useHelpTemplate';\nimport { HelpSection } from '@/components/HelpSection';\n" + content.slice(insertPos);
      }
    }
  }

  // Find the export default function
  const exportMatch = content.match(/export\s+default\s+function\s+(\w+)\s*\(\s*\)\s*{/);
  if (!exportMatch) {
    return { status: 'FAIL', reason: 'Could not find export default function' };
  }

  const funcStart = content.indexOf(exportMatch[0]);
  const funcBodyStart = funcStart + exportMatch[0].length;

  // Find where to add the hook call
  let hookInsertPos = funcBodyStart;
  
  // Skip whitespace
  while (hookInsertPos < content.length && /[\s\n]/.test(content[hookInsertPos])) {
    hookInsertPos++;
  }

  // Add hook call
  const hookCall = `const helpTemplate = useHelpTemplate('${templateType}');\n  `;
  content = content.slice(0, hookInsertPos) + hookCall + content.slice(hookInsertPos);

  // Find the return statement
  const returnMatch = content.match(/return\s*\(\s*</);
  if (!returnMatch) {
    return { status: 'FAIL', reason: 'Could not find return statement' };
  }

  const returnStart = content.indexOf(returnMatch[0]);
  const returnJsxStart = returnStart + returnMatch[0].length - 1;

  // Find first child element after opening tag
  let jsxContent = content.slice(returnJsxStart);
  let pos = 1;
  
  while (pos < jsxContent.length && jsxContent[pos] !== '\n') {
    pos++;
  }
  
  // Move to next line and add help section
  while (pos < jsxContent.length && /[\s\n]/.test(jsxContent[pos])) {
    pos++;
  }

  const helpSectionCode = `{helpTemplate && <HelpSection {...helpTemplate} />}\n      `;
  const insertPos = returnJsxStart + pos;
  content = content.slice(0, insertPos) + helpSectionCode + content.slice(insertPos);

  return { status: 'SUCCESS', content };
}

// Main execution
console.log('🚀 Adding help sections to pages 21-40...\n');

let successCount = 0;
let skipCount = 0;
let failCount = 0;

for (const page of PRIORITY_PAGES) {
  const filePath = path.join(PAGES_DIR, page.file);
  
  if (!fs.existsSync(filePath)) {
    console.log(`❌ FAIL   ${page.file} (file not found)`);
    failCount++;
    continue;
  }

  try {
    const result = addHelpSectionToFile(filePath, page.template);
    
    if (result.status === 'SUCCESS') {
      fs.writeFileSync(filePath, result.content);
      console.log(`✅ ADDED  ${page.file} (${page.template})`);
      successCount++;
    } else if (result.status === 'SKIP') {
      console.log(`⏭️  SKIP   ${page.file} (${result.reason})`);
      skipCount++;
    } else {
      console.log(`❌ FAIL   ${page.file} (${result.reason})`);
      failCount++;
    }
  } catch (err) {
    console.log(`❌ FAIL   ${page.file} (${err.message})`);
    failCount++;
  }
}

console.log('\n═══════════════════════════════════════════════════════════');
console.log('Summary');
console.log('═══════════════════════════════════════════════════════════');
console.log(`Added:    ${successCount}`);
console.log(`Skipped:  ${skipCount}`);
console.log(`Failed:   ${failCount}`);
console.log(`Total:    ${PRIORITY_PAGES.length}`);
console.log('═══════════════════════════════════════════════════════════');

if (failCount === 0) {
  console.log('\n✅ All pages processed successfully!');
  console.log('Run: pnpm build');
} else {
  console.log(`\n⚠️  ${failCount} pages failed. Review errors above.`);
}
