import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataPath = path.join(__dirname, 'helpTemplatesTop25.json');

// Read the help templates data
const data = JSON.parse(fs.readFileSync(dataPath, 'utf-8'));

// Generate SQL INSERT statements
const templates = data.templates;
const sqlStatements = [];

templates.forEach((template, index) => {
  const sections = template.sections.map(s => ({
    title: s.title,
    content: s.content,
    tips: s.tips || []
  }));
  
  const sql = `
INSERT INTO help_content_management (
  page_id, title, description, sections, related_pages, 
  video_url, documentation_url, is_active, created_at, updated_at
) VALUES (
  '${template.pageId}',
  '${template.title.replace(/'/g, "\\'")}',
  '${template.description.replace(/'/g, "\\'")}',
  '${JSON.stringify(sections).replace(/'/g, "\\'")}',
  '${JSON.stringify(template.relatedPages)}',
  ${template.videoUrl ? `'${template.videoUrl}'` : 'NULL'},
  ${template.documentationUrl ? `'${template.documentationUrl}'` : 'NULL'},
  true,
  NOW(),
  NOW()
);`;
  
  sqlStatements.push(sql);
});

// Save SQL statements
const sqlPath = path.join(__dirname, 'insertHelpTemplates.sql');
fs.writeFileSync(sqlPath, sqlStatements.join('\n'), 'utf-8');

console.log(`✅ Generated SQL INSERT statements for ${templates.length} help templates`);
console.log(`📁 SQL file saved to: ${sqlPath}`);
console.log(`\n📊 Templates prepared:`);
templates.forEach(t => {
  console.log(`  - ${t.pageId}: ${t.title}`);
});
