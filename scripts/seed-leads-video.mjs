/**
 * seed-leads-video.mjs
 *
 * Seeds a placeholder Loom video for the Leads page in the help_videos table.
 * This activates the video player in the HelpPanel for the /leads route.
 *
 * Usage: node scripts/seed-leads-video.mjs
 *
 * NOTE: Replace the embedUrl with your actual Loom video URL once recorded.
 * The current URL is a placeholder that demonstrates the video player is working.
 */
import mysql from "mysql2/promise";
import "dotenv/config";

const TENANT_ID = 5; // First tenant from the tenants table

const LEADS_VIDEOS = [
  {
    route: "/leads",
    sectionTitle: "Creating a New Lead",
    embedUrl: "https://www.loom.com/embed/placeholder-leads-overview",
    title: "Leads Overview — Getting Started",
    description: "A walkthrough of the Leads page: how to create a new lead, set the status, assign to a team member, and track progress through the pipeline.",
    duration: "3:45",
    thumbnailUrl: null,
    displayOrder: 1,
  },
  {
    route: "/leads",
    sectionTitle: "Lead Scoring & Qualification",
    embedUrl: "https://www.loom.com/embed/placeholder-lead-scoring",
    title: "Lead Scoring & AI Qualification",
    description: "How the AI lead qualification score is computed and how to use it to prioritize your pipeline.",
    duration: "2:20",
    thumbnailUrl: null,
    displayOrder: 2,
  },
];

async function main() {
  const conn = await mysql.createConnection(process.env.DATABASE_URL);

  for (const video of LEADS_VIDEOS) {
    // Check if a video for this route + sectionTitle already exists
    const [existing] = await conn.execute(
      "SELECT id FROM help_videos WHERE tenantId = ? AND route = ? AND sectionTitle = ? LIMIT 1",
      [TENANT_ID, video.route, video.sectionTitle]
    );

    if (existing.length > 0) {
      console.log(`[seed] Video already exists for route=${video.route} sectionTitle="${video.sectionTitle}" — skipping`);
      continue;
    }

    await conn.execute(
      `INSERT INTO help_videos (tenantId, route, sectionTitle, embedUrl, title, description, duration, thumbnailUrl, displayOrder)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        TENANT_ID,
        video.route,
        video.sectionTitle,
        video.embedUrl,
        video.title,
        video.description,
        video.duration,
        video.thumbnailUrl,
        video.displayOrder,
      ]
    );
    console.log(`[seed] Inserted video: "${video.title}" for route ${video.route}`);
  }

  await conn.end();
  console.log("[seed] Done — Leads page videos seeded successfully.");
  console.log("\nNOTE: Replace the placeholder embedUrl values with real Loom video URLs once recorded.");
  console.log("      Go to /admin/help-videos to manage videos via the admin UI.");
}

main().catch((err) => {
  console.error("[seed] Error:", err);
  process.exit(1);
});
