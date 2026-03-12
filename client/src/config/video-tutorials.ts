/**
 * Video Tutorial Configuration
 * Defines all available video tutorials for different features
 */

export interface VideoTutorial {
  id: string;
  title: string;
  description: string;
  duration: number; // in seconds
  category: "dashboard" | "leads" | "deals" | "servicing" | "documents" | "general";
  videoUrl: string; // YouTube, Vimeo, or internal CDN URL
  thumbnail?: string;
  transcript?: string;
  relatedArticles?: string[]; // Help article IDs
  difficulty: "beginner" | "intermediate" | "advanced";
  tags: string[];
}

export const VIDEO_TUTORIALS: VideoTutorial[] = [
  // Dashboard Tutorials
  {
    id: "dashboard-overview",
    title: "Dashboard Overview",
    description: "Learn how to navigate the dashboard and understand key metrics at a glance.",
    duration: 180, // 3 minutes
    category: "dashboard",
    videoUrl: "https://www.youtube.com/embed/placeholder-dashboard-overview",
    thumbnail: "https://via.placeholder.com/320x180?text=Dashboard+Overview",
    difficulty: "beginner",
    tags: ["dashboard", "overview", "metrics", "getting-started"],
    relatedArticles: ["dashboard-intro", "key-metrics"],
  },
  {
    id: "dashboard-widgets",
    title: "Customizing Dashboard Widgets",
    description: "Personalize your dashboard by adding, removing, and rearranging widgets.",
    duration: 240, // 4 minutes
    category: "dashboard",
    videoUrl: "https://www.youtube.com/embed/placeholder-dashboard-widgets",
    thumbnail: "https://via.placeholder.com/320x180?text=Dashboard+Widgets",
    difficulty: "intermediate",
    tags: ["dashboard", "customization", "widgets"],
    relatedArticles: ["dashboard-customization"],
  },

  // Lead Management Tutorials
  {
    id: "leads-intake-form",
    title: "Creating a New Lead",
    description: "Step-by-step guide to filling out the lead intake form and calculating LTV.",
    duration: 300, // 5 minutes
    category: "leads",
    videoUrl: "https://www.youtube.com/embed/placeholder-leads-intake",
    thumbnail: "https://via.placeholder.com/320x180?text=Creating+Leads",
    difficulty: "beginner",
    tags: ["leads", "intake", "LTV", "origination"],
    relatedArticles: ["lead-intake", "ltv-calculation"],
  },
  {
    id: "leads-pipeline",
    title: "Managing Lead Pipeline",
    description: "Use the Kanban pipeline view to track leads through different stages.",
    duration: 240, // 4 minutes
    category: "leads",
    videoUrl: "https://www.youtube.com/embed/placeholder-leads-pipeline",
    thumbnail: "https://via.placeholder.com/320x180?text=Lead+Pipeline",
    difficulty: "beginner",
    tags: ["leads", "pipeline", "kanban", "workflow"],
    relatedArticles: ["lead-pipeline", "lead-stages"],
  },
  {
    id: "leads-assignment",
    title: "Assigning Leads to Loan Officers",
    description: "Learn how to assign leads to team members and track ownership.",
    duration: 120, // 2 minutes
    category: "leads",
    videoUrl: "https://www.youtube.com/embed/placeholder-leads-assignment",
    thumbnail: "https://via.placeholder.com/320x180?text=Lead+Assignment",
    difficulty: "beginner",
    tags: ["leads", "assignment", "team", "workflow"],
    relatedArticles: ["lead-assignment", "team-management"],
  },

  // Deal Structuring Tutorials
  {
    id: "deals-creation",
    title: "Converting Leads to Deals",
    description: "Convert qualified leads into deals and set up loan terms.",
    duration: 300, // 5 minutes
    category: "deals",
    videoUrl: "https://www.youtube.com/embed/placeholder-deals-creation",
    thumbnail: "https://via.placeholder.com/320x180?text=Deal+Creation",
    difficulty: "intermediate",
    tags: ["deals", "origination", "loan-terms", "structuring"],
    relatedArticles: ["deal-creation", "loan-terms"],
  },
  {
    id: "deals-structuring",
    title: "Deal Structuring & Risk Analysis",
    description: "Explore loan structure alternatives and analyze default probability and approval odds.",
    duration: 360, // 6 minutes
    category: "deals",
    videoUrl: "https://www.youtube.com/embed/placeholder-deals-structuring",
    thumbnail: "https://via.placeholder.com/320x180?text=Deal+Structuring",
    difficulty: "advanced",
    tags: ["deals", "structuring", "risk", "analysis", "DSCR", "LTV"],
    relatedArticles: ["deal-structuring", "risk-analysis", "dscr-calculation"],
  },
  {
    id: "deals-conditions",
    title: "Managing Deal Conditions",
    description: "Add, track, and satisfy conditions (PTD, PTC, PTP) for your deals.",
    duration: 240, // 4 minutes
    category: "deals",
    videoUrl: "https://www.youtube.com/embed/placeholder-deals-conditions",
    thumbnail: "https://via.placeholder.com/320x180?text=Deal+Conditions",
    difficulty: "intermediate",
    tags: ["deals", "conditions", "PTD", "PTC", "PTP", "workflow"],
    relatedArticles: ["deal-conditions", "condition-types"],
  },
  {
    id: "deals-documents",
    title: "Document Management",
    description: "Upload, review, and approve documents for your deals.",
    duration: 240, // 4 minutes
    category: "documents",
    videoUrl: "https://www.youtube.com/embed/placeholder-deals-documents",
    thumbnail: "https://via.placeholder.com/320x180?text=Document+Management",
    difficulty: "intermediate",
    tags: ["deals", "documents", "uploads", "review"],
    relatedArticles: ["document-management", "document-types"],
  },

  // Servicing Tutorials
  {
    id: "servicing-loans",
    title: "Loan Servicing Overview",
    description: "Understand the basics of loan servicing, payments, and schedules.",
    duration: 300, // 5 minutes
    category: "servicing",
    videoUrl: "https://www.youtube.com/embed/placeholder-servicing-overview",
    thumbnail: "https://via.placeholder.com/320x180?text=Loan+Servicing",
    difficulty: "intermediate",
    tags: ["servicing", "loans", "payments", "schedules"],
    relatedArticles: ["servicing-overview", "payment-schedules"],
  },
  {
    id: "servicing-payments",
    title: "Recording Loan Payments",
    description: "Post payments, allocate funds, and manage payment history.",
    duration: 240, // 4 minutes
    category: "servicing",
    videoUrl: "https://www.youtube.com/embed/placeholder-servicing-payments",
    thumbnail: "https://via.placeholder.com/320x180?text=Payment+Recording",
    difficulty: "intermediate",
    tags: ["servicing", "payments", "allocation", "ledger"],
    relatedArticles: ["payment-posting", "payment-allocation"],
  },
  {
    id: "servicing-fees",
    title: "Managing Loan Fees",
    description: "Assess, waive, and track fees (late fees, NSF fees, etc.).",
    duration: 180, // 3 minutes
    category: "servicing",
    videoUrl: "https://www.youtube.com/embed/placeholder-servicing-fees",
    thumbnail: "https://via.placeholder.com/320x180?text=Fee+Management",
    difficulty: "intermediate",
    tags: ["servicing", "fees", "late-fees", "management"],
    relatedArticles: ["fee-management", "fee-types"],
  },
];

/**
 * Get tutorials by category
 */
export function getTutorialsByCategory(category: VideoTutorial["category"]): VideoTutorial[] {
  return VIDEO_TUTORIALS.filter(t => t.category === category);
}

/**
 * Get tutorials by difficulty level
 */
export function getTutorialsByDifficulty(difficulty: VideoTutorial["difficulty"]): VideoTutorial[] {
  return VIDEO_TUTORIALS.filter(t => t.difficulty === difficulty);
}

/**
 * Search tutorials by keyword
 */
export function searchTutorials(query: string): VideoTutorial[] {
  const lowerQuery = query.toLowerCase();
  return VIDEO_TUTORIALS.filter(t =>
    t.title.toLowerCase().includes(lowerQuery) ||
    t.description.toLowerCase().includes(lowerQuery) ||
    t.tags.some(tag => tag.toLowerCase().includes(lowerQuery))
  );
}

/**
 * Get related tutorials for a specific tutorial
 */
export function getRelatedTutorials(tutorialId: string, limit = 3): VideoTutorial[] {
  const tutorial = VIDEO_TUTORIALS.find(t => t.id === tutorialId);
  if (!tutorial) return [];

  const related = VIDEO_TUTORIALS.filter(t =>
    t.id !== tutorialId &&
    (t.category === tutorial.category ||
      t.tags.some(tag => tutorial.tags.includes(tag)))
  );

  return related.slice(0, limit);
}
