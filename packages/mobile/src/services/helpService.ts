// In-app help documentation service
// Provides contextual help for each screen

export interface HelpTopic {
  id: string;
  title: string;
  description: string;
  steps: string[];
  videoUrl?: string;
  relatedTopics?: string[];
  lastUpdated: Date;
}

export interface HelpContext {
  screenName: string;
  topics: HelpTopic[];
  faqs: FAQ[];
}

export interface FAQ {
  question: string;
  answer: string;
  category: string;
}

export const helpTopics: Record<string, HelpContext> = {
  DashboardScreen: {
    screenName: "Dashboard",
    topics: [
      {
        id: "dashboard-overview",
        title: "Understanding Your Dashboard",
        description:
          "Your dashboard shows key metrics about your deal pipeline and performance",
        steps: [
          "The top section shows your active deals count and pending conditions",
          "The middle section displays your conversion rate and deal pipeline breakdown",
          "The bottom section shows recent activity from your deals",
          "Tap any metric to drill down for more details",
        ],
        videoUrl: "https://loom.com/share/dashboard-overview",
        relatedTopics: ["deal-pipeline", "metrics-explained"],
        lastUpdated: new Date("2026-04-09"),
      },
      {
        id: "metrics-explained",
        title: "Understanding Your Metrics",
        description: "Learn what each metric on your dashboard means",
        steps: [
          "Active Deals: Number of deals currently in your pipeline",
          "Pending Conditions: Conditions waiting for approval or documentation",
          "Conversion Rate: Percentage of deals that close successfully",
          "Deal Pipeline: Visual breakdown of deals by stage",
        ],
        videoUrl: "https://loom.com/share/metrics-explained",
        lastUpdated: new Date("2026-04-09"),
      },
    ],
    faqs: [
      {
        question: "How often does my dashboard update?",
        answer: "Your dashboard updates in real-time as changes are made to your deals",
        category: "Dashboard",
      },
      {
        question: "Can I customize my dashboard?",
        answer:
          "Dashboard customization is coming soon. For now, all loan officers see the same metrics",
        category: "Dashboard",
      },
    ],
  },

  DealPipelineScreen: {
    screenName: "Deal Pipeline",
    topics: [
      {
        id: "deal-pipeline",
        title: "Managing Your Deal Pipeline",
        description:
          "Learn how to view, search, and manage your deals in the pipeline",
        steps: [
          "Tap the view switcher (top right) to switch between Kanban and List views",
          "Tap the search icon to find deals by borrower name, loan number, or property address",
          "Tap any deal card to view full details and manage conditions",
          "Drag deals between columns in Kanban view to update their status",
          "Use the filter icon to apply quick filters (My Deals, Overdue, Pending Conditions)",
        ],
        videoUrl: "https://loom.com/share/deal-pipeline",
        relatedTopics: ["deal-search", "deal-status-update"],
        lastUpdated: new Date("2026-04-09"),
      },
      {
        id: "deal-search",
        title: "Searching for Deals",
        description: "Find deals quickly using search and filters",
        steps: [
          "Tap the search icon at the top of the screen",
          "Enter the borrower name, loan number, or property address",
          "Tap a deal from the search results to view details",
          "Use the filter chips below the search bar for quick filtering",
          "Saved filters appear at the top for quick access",
        ],
        videoUrl: "https://loom.com/share/deal-search",
        lastUpdated: new Date("2026-04-09"),
      },
      {
        id: "deal-status-update",
        title: "Updating Deal Status",
        description: "Move deals through your pipeline stages",
        steps: [
          "In Kanban view, tap and hold a deal card to start dragging",
          "Drag the deal to the target status column",
          "Release to update the deal status",
          "In List view, tap the deal and use the status dropdown in the Overview tab",
          "Bulk actions: Select multiple deals and tap 'Bulk Update' to change status for all selected deals",
        ],
        videoUrl: "https://loom.com/share/deal-status-update",
        lastUpdated: new Date("2026-04-09"),
      },
    ],
    faqs: [
      {
        question: "Can I change a deal's status?",
        answer:
          "Yes, drag deals between columns in Kanban view or use the status dropdown in deal details",
        category: "Deal Pipeline",
      },
      {
        question: "How do I add a new deal?",
        answer:
          "New deals are typically created in the web portal. They will appear in your mobile app automatically",
        category: "Deal Pipeline",
      },
    ],
  },

  DealDetailScreen: {
    screenName: "Deal Details",
    topics: [
      {
        id: "deal-detail-overview",
        title: "Understanding Deal Details",
        description: "Learn about each tab in the deal detail screen",
        steps: [
          "Overview tab: Shows basic deal information and borrower details",
          "Conditions tab: Lists all conditions and their status",
          "Documents tab: Shows all uploaded documents for the deal",
          "Notes tab: Displays all notes and photos added to the deal",
          "Activity tab: Shows complete history of all changes to the deal",
        ],
        videoUrl: "https://loom.com/share/deal-detail-overview",
        relatedTopics: ["add-notes", "manage-conditions", "upload-documents"],
        lastUpdated: new Date("2026-04-09"),
      },
      {
        id: "add-notes",
        title: "Adding Notes with Photos",
        description: "Document deal progress with notes and photos",
        steps: [
          "Go to the Notes tab",
          "Tap 'Add Note with Photo'",
          "Type your note content",
          "Tap the camera icon to take a photo or select from gallery",
          "Tap 'Save' to add the note (syncs automatically when online)",
        ],
        videoUrl: "https://loom.com/share/add-notes",
        lastUpdated: new Date("2026-04-09"),
      },
      {
        id: "manage-conditions",
        title: "Managing Conditions",
        description: "Track and update deal conditions",
        steps: [
          "Go to the Conditions tab",
          "View all conditions and their current status",
          "Tap a condition to view details and history",
          "Tap 'Update Status' to change condition status",
          "Add notes or documents to support condition approval",
        ],
        videoUrl: "https://loom.com/share/manage-conditions",
        lastUpdated: new Date("2026-04-09"),
      },
      {
        id: "upload-documents",
        title: "Uploading Documents",
        description: "Attach important documents to deals",
        steps: [
          "Go to the Documents tab",
          "Tap 'Upload Document'",
          "Select document type (Appraisal, Insurance, Title, etc.)",
          "Choose file from device or camera",
          "Tap 'Upload' (syncs automatically when online)",
        ],
        videoUrl: "https://loom.com/share/upload-documents",
        lastUpdated: new Date("2026-04-09"),
      },
    ],
    faqs: [
      {
        question: "Can I edit a note after saving?",
        answer:
          "Currently, notes cannot be edited after saving. You can add a new note with corrections",
        category: "Notes",
      },
      {
        question: "What file types can I upload?",
        answer:
          "You can upload PDF, JPG, PNG, and other common document formats up to 50MB",
        category: "Documents",
      },
    ],
  },

  DocumentManagementScreen: {
    screenName: "Document Management",
    topics: [
      {
        id: "document-management",
        title: "Managing Deal Documents",
        description: "Organize and access all documents for your deals",
        steps: [
          "View all documents organized by type",
          "Tap a document to preview or download",
          "Tap the share icon to share documents with colleagues",
          "Tap the delete icon to remove documents",
          "Documents are available offline after download",
        ],
        videoUrl: "https://loom.com/share/document-management",
        relatedTopics: ["upload-documents", "offline-access"],
        lastUpdated: new Date("2026-04-09"),
      },
      {
        id: "offline-access",
        title: "Accessing Documents Offline",
        description: "Access documents even without internet connection",
        steps: [
          "Downloaded documents are stored locally on your device",
          "Tap the download icon next to a document to save it locally",
          "Offline documents are marked with a download indicator",
          "Documents sync to the server when you reconnect to internet",
        ],
        videoUrl: "https://loom.com/share/offline-access",
        lastUpdated: new Date("2026-04-09"),
      },
    ],
    faqs: [
      {
        question: "How much storage do documents use?",
        answer:
          "Documents are stored locally on your device. Check your device storage settings for available space",
        category: "Storage",
      },
      {
        question: "Can I delete a document?",
        answer:
          "Yes, tap the delete icon next to a document. This removes it from the server and all devices",
        category: "Documents",
      },
    ],
  },

  CollectionsAgentDashboardScreen: {
    screenName: "Collections Dashboard",
    topics: [
      {
        id: "collections-dashboard",
        title: "Collections Agent Dashboard",
        description: "Monitor your collection performance and delinquent loans",
        steps: [
          "View delinquency metrics (30, 60, 90+ days past due)",
          "Check your collection performance (contact rate, promise-to-pay rate)",
          "See top debtors requiring immediate attention",
          "Review recent collection activity",
          "Tap any metric to drill down for details",
        ],
        videoUrl: "https://loom.com/share/collections-dashboard",
        relatedTopics: ["collection-calls", "payment-arrangements"],
        lastUpdated: new Date("2026-04-09"),
      },
    ],
    faqs: [
      {
        question: "How is DPD (Days Past Due) calculated?",
        answer:
          "DPD is calculated from the due date of the payment. 30+ DPD means the payment is more than 30 days overdue",
        category: "Collections",
      },
    ],
  },
};

export const getHelpForScreen = (screenName: string): HelpContext | null => {
  return helpTopics[screenName] || null;
};

export const searchHelp = (query: string): HelpTopic[] => {
  const results: HelpTopic[] = [];
  const lowerQuery = query.toLowerCase();

  Object.values(helpTopics).forEach((context) => {
    context.topics.forEach((topic) => {
      if (
        topic.title.toLowerCase().includes(lowerQuery) ||
        topic.description.toLowerCase().includes(lowerQuery) ||
        topic.steps.some((step) => step.toLowerCase().includes(lowerQuery))
      ) {
        results.push(topic);
      }
    });
  });

  return results;
};

export const getRelatedTopics = (topicId: string): HelpTopic[] => {
  const results: HelpTopic[] = [];

  Object.values(helpTopics).forEach((context) => {
    context.topics.forEach((topic) => {
      if (topic.id === topicId && topic.relatedTopics) {
        topic.relatedTopics.forEach((relatedId) => {
          Object.values(helpTopics).forEach((ctx) => {
            const relatedTopic = ctx.topics.find((t) => t.id === relatedId);
            if (relatedTopic) {
              results.push(relatedTopic);
            }
          });
        });
      }
    });
  });

  return results;
};
