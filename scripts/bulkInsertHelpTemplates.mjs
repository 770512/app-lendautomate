import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataPath = path.join(__dirname, 'helpTemplatesData.json');

// Read the help templates data
const data = JSON.parse(fs.readFileSync(dataPath, 'utf-8'));

// Flatten the nested structure into a single array of templates
const templates = [];

Object.entries(data).forEach(([category, pages]) => {
  pages.forEach(page => {
    templates.push({
      pageId: page.pageId,
      category: category,
      title: page.title,
      description: page.description,
      sections: JSON.stringify(page.sections),
      relatedPages: JSON.stringify(page.relatedPages),
      videoUrl: page.videoUrl || null,
      documentationUrl: page.documentationUrl || null,
      isActive: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });
  });
});

console.log(`📋 Prepared ${templates.length} help templates for insertion`);
console.log('\nTemplate Summary:');
Object.entries(data).forEach(([category, pages]) => {
  console.log(`  ${category}: ${pages.length} templates`);
});

// Output the templates as JSON for database insertion
const output = {
  totalTemplates: templates.length,
  templates: templates,
  insertionScript: `
    -- Insert help templates into help_content_management table
    -- Run this script in your database to populate help content
    
    INSERT INTO help_content_management (
      page_id, category, title, description, sections, related_pages, 
      video_url, documentation_url, is_active, created_at, updated_at
    ) VALUES
    ${templates.map((t, i) => `
    (
      '${t.pageId}',
      '${t.category}',
      '${t.title.replace(/'/g, "\\'")}',
      '${t.description.replace(/'/g, "\\'")}',
      '${t.sections.replace(/'/g, "\\'")}',
      '${t.relatedPages}',
      ${t.videoUrl ? `'${t.videoUrl}'` : 'NULL'},
      ${t.documentationUrl ? `'${t.documentationUrl}'` : 'NULL'},
      true,
      NOW(),
      NOW()
    )${i < templates.length - 1 ? ',' : ';'}
    `).join('')}
  `
};

// Save the output
const outputPath = path.join(__dirname, 'helpTemplatesOutput.json');
fs.writeFileSync(outputPath, JSON.stringify(output, null, 2), 'utf-8');

console.log(`\n✅ Help templates prepared successfully!`);
console.log(`📁 Output saved to: ${outputPath}`);
console.log(`\n📊 Statistics:`);
console.log(`   Total templates: ${templates.length}`);
console.log(`   Categories: ${Object.keys(data).length}`);
console.log(`   Ready for insertion into database`);
