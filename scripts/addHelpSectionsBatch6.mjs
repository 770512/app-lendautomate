import fs from 'fs';
import path from 'path';

const PAGES_DIR = 'client/src/pages';

// Pages 94-125 (final batch) with their help template types
const PRIORITY_PAGES = [
  { file: 'OfficerScorecardIncentivesUI.tsx', template: 'admin' },
  { file: 'OnboardingChecklist.tsx', template: 'default' },
  { file: 'PDFReportExportUI.tsx', template: 'reports' },
  { file: 'PayoffRequests.tsx', template: 'loans' },
  { file: 'PayrollIntegrationUI.tsx', template: 'default' },
  { file: 'PerformanceAnalyticsDashboard.tsx', template: 'analytics' },
  { file: 'PerformanceLeaderboardsUI.tsx', template: 'admin' },
  { file: 'PredictiveComplianceScoringUI.tsx', template: 'compliance' },
  { file: 'RealTimeCollaborationUI.tsx', template: 'default' },
  { file: 'RealtimeAlertSystemUI.tsx', template: 'notifications' },
  { file: 'Register.tsx', template: 'auth' },
  { file: 'RegulatoryDeadlineCalendarUI.tsx', template: 'compliance' },
  { file: 'RegulatoryReportingDashboardUI.tsx', template: 'compliance' },
  { file: 'ReminderAnalytics.tsx', template: 'analytics' },
  { file: 'ReportApprovalWorkflowUI.tsx', template: 'reports' },
  { file: 'ReportCustomizationBuilderUI.tsx', template: 'reports' },
  { file: 'ReportDistributionListsUI.tsx', template: 'reports' },
  { file: 'ReportSchedulingDashboardUI.tsx', template: 'reports' },
  { file: 'Reports.tsx', template: 'reports' },
  { file: 'RiskPredictionAIUI.tsx', template: 'admin' },
  { file: 'Roles.tsx', template: 'admin' },
  { file: 'SetPassword.tsx', template: 'auth' },
  { file: 'TaxForms.tsx', template: 'default' },
  { file: 'TenantConfig.tsx', template: 'admin' },
  { file: 'TrainingGamificationUI.tsx', template: 'default' },
  { file: 'TrainingRecommendationsUI.tsx', template: 'default' },
  { file: 'Users.tsx', template: 'admin' },
  { file: 'ViolationPreventionUI.tsx', template: 'compliance' },
  { file: 'VoiceComplianceReportingUI.tsx', template: 'compliance' },
  { file: 'WorkflowAutomationUI.tsx', template: 'default' },
  { file: 'WorkflowBuilder.tsx', template: 'default' },
  { file: 'WorkflowTriggersUI.tsx', template: 'default' },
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
console.log('🚀 Adding help sections to pages 94-125 (FINAL BATCH)...\n');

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
console.log('Summary - FINAL BATCH');
console.log('═══════════════════════════════════════════════════════════');
console.log(`Added:    ${successCount}`);
console.log(`Skipped:  ${skipCount}`);
console.log(`Failed:   ${failCount}`);
console.log(`Total:    ${PRIORITY_PAGES.length}`);
console.log('═══════════════════════════════════════════════════════════');

if (failCount === 0) {
  console.log('\n✅ All pages processed successfully!');
  console.log('🎉 BATCH 6 COMPLETE - 100% PLATFORM COVERAGE ACHIEVED!');
  console.log('Run: pnpm build');
} else {
  console.log(`\n⚠️  ${failCount} pages failed. Review errors above.`);
}
