import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { useLocation } from "wouter";
import { useHelp } from "@/contexts/HelpContext";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  HelpCircle,
  Search,
  BookOpen,
  ChevronRight,
  Play,
  Clock,
  Video,
  ExternalLink,
  RotateCcw,
  CheckCircle2,
  Compass,
  Sparkles,
  Zap,
  Bug,
  Star,
  StarOff,
  Link2,
  CheckCheck,
  X,
  History,
  GripVertical,
  Download,
  Loader2,
  Share2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
  arrayMove,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ADDITIONAL_HELP_SECTIONS } from "./HelpPanel_Additional";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { useTour } from "@/hooks/useTour";

// ─── Types ────────────────────────────────────────────────────────────────────

export type VideoTutorial = {
  /** Human-readable title shown below the thumbnail */
  title: string;
  /** Duration string shown as a badge, e.g. "2:34" */
  duration: string;
  /**
   * The embeddable iframe src URL.
   * YouTube: https://www.youtube.com/embed/VIDEO_ID
   * Loom:    https://www.loom.com/embed/VIDEO_ID
   * Any other iframe-compatible URL works too.
   */
  embedUrl: string;
  /**
   * Optional thumbnail image URL.
   * YouTube thumbnails are auto-derived from the embed URL when omitted.
   * For Loom or custom URLs, provide an explicit thumbnail.
   */
  thumbnailUrl?: string;
  /** Short one-line description shown under the title */
  description?: string;
  /**
   * Optional URL for a "Request this tutorial" CTA shown on placeholder videos.
   * Defaults to the Manus help page if omitted.
   */
  requestTutorialUrl?: string;
};

type HelpSection = {
  title: string;
  content: string;
  /** Optional video tutorial attached to this section */
  video?: VideoTutorial;
};

type PageHelp = {
  pageTitle: string;
  summary: string;
  sections: HelpSection[];
  tips?: string[];
  /** Top-level videos not tied to a specific section */
  videos?: VideoTutorial[];
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

function getYouTubeThumbnail(embedUrl: string): string | null {
  const match = embedUrl.match(/youtube\.com\/embed\/([^?&/]+)/);
  if (match) return `https://img.youtube.com/vi/${match[1]}/hqdefault.jpg`;
  return null;
}

function resolveThumbnail(video: VideoTutorial): string {
  if (video.thumbnailUrl) return video.thumbnailUrl;
  const yt = getYouTubeThumbnail(video.embedUrl);
  if (yt) return yt;
  // Loom: derive from embed URL pattern
  const loomMatch = video.embedUrl.match(/loom\.com\/embed\/([^?&/]+)/);
  if (loomMatch) return `https://cdn.loom.com/sessions/thumbnails/${loomMatch[1]}-with-play.gif`;
  return "";
}

// ─── Video Player Component ───────────────────────────────────────────────────

const IS_PLACEHOLDER = (url: string) =>
  url.includes('VIDEO_COMING_SOON') || url.includes('PLACEHOLDER');

function VideoCard({ video }: { video: VideoTutorial }) {
  const [playing, setPlaying] = useState(false);
  const [requested, setRequested] = useState(false);
  const [location] = useLocation();
  const thumbnail = resolveThumbnail(video);
  const logTutorialRequest = trpc.helpAnalytics.logTutorialRequest.useMutation();

  // Render a "coming soon" card for placeholder videos
  if (IS_PLACEHOLDER(video.embedUrl)) {
    return (
      <div className="rounded-lg overflow-hidden border border-dashed border-muted-foreground/30 bg-muted/10 mt-3">
        <div className="w-full aspect-video flex flex-col items-center justify-center gap-2 bg-muted/20">
          <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center">
            <Video className="w-5 h-5 text-muted-foreground/50" />
          </div>
          <p className="text-xs font-medium text-muted-foreground">Tutorial coming soon</p>
          <p className="text-[10px] text-muted-foreground/60 text-center px-4">
            Video walkthroughs are being recorded and will appear here automatically.
          </p>
          {requested ? (
            <span className="mt-2 inline-flex items-center gap-1 text-[10px] text-emerald-500 border border-emerald-500/30 rounded px-2 py-1">
              ✓ Request logged — thank you!
            </span>
          ) : (
            <button
              onClick={async () => {
                await logTutorialRequest.mutateAsync({
                  pageRoute: location,
                  videoTitle: video.title,
                });
                setRequested(true);
              }}
              disabled={logTutorialRequest.isPending}
              className="mt-2 inline-flex items-center gap-1 text-[10px] text-primary/70 hover:text-primary border border-primary/30 hover:border-primary/60 rounded px-2 py-1 transition-colors disabled:opacity-50"
            >
              {logTutorialRequest.isPending ? 'Logging…' : 'Request this tutorial'}
            </button>
          )}
        </div>
        <div className="px-3 py-2">
          <p className="text-xs font-medium text-foreground leading-tight">{video.title}</p>
          {video.description && (
            <p className="text-[11px] text-muted-foreground mt-0.5 leading-snug">{video.description}</p>
          )}
          <div className="flex items-center gap-1 mt-1.5">
            <Badge variant="outline" className="text-[10px] h-4 px-1.5 gap-1 opacity-60">
              <Clock className="w-2.5 h-2.5" />
              {video.duration}
            </Badge>
            <span className="text-[10px] text-muted-foreground/50 italic">Coming soon</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-lg overflow-hidden border bg-muted/20 mt-3">
      {!playing ? (
        <button
          onClick={() => setPlaying(true)}
          className="relative w-full group focus:outline-none"
          title={`Play: ${video.title}`}
        >
          {thumbnail ? (
            <img
              src={thumbnail}
              alt={video.title}
              className="w-full aspect-video object-cover"
              onError={(e) => {
                (e.target as HTMLImageElement).style.display = "none";
              }}
            />
          ) : (
            <div className="w-full aspect-video bg-muted flex items-center justify-center">
              <Video className="w-10 h-10 text-muted-foreground/40" />
            </div>
          )}
          {/* Play overlay */}
          <div className="absolute inset-0 flex items-center justify-center bg-black/30 group-hover:bg-black/40 transition-colors">
            <div className="w-12 h-12 rounded-full bg-white/90 flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
              <Play className="w-5 h-5 text-primary fill-primary ml-0.5" />
            </div>
          </div>
          {/* Duration badge */}
          <div className="absolute bottom-2 right-2 flex items-center gap-1 bg-black/70 text-white text-[10px] font-medium px-1.5 py-0.5 rounded">
            <Clock className="w-2.5 h-2.5" />
            {video.duration}
          </div>
        </button>
      ) : (
        <div className="relative w-full aspect-video">
          <iframe
            src={`${video.embedUrl}?autoplay=1`}
            title={video.title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            className="absolute inset-0 w-full h-full"
          />
        </div>
      )}
      {/* Caption */}
      <div className="px-3 py-2">
        <p className="text-xs font-medium text-foreground leading-tight">{video.title}</p>
        {video.description && (
          <p className="text-[11px] text-muted-foreground mt-0.5 leading-snug">{video.description}</p>
        )}
        <div className="flex items-center gap-2 mt-1.5">
          <Badge variant="outline" className="text-[10px] h-4 px-1.5 gap-1">
            <Clock className="w-2.5 h-2.5" />
            {video.duration}
          </Badge>
          <a
            href={video.embedUrl.replace("/embed/", "/watch?v=")}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[10px] text-primary hover:underline flex items-center gap-0.5"
            onClick={(e) => e.stopPropagation()}
          >
            Open in new tab <ExternalLink className="w-2.5 h-2.5" />
          </a>
        </div>
      </div>
    </div>
  );
}

// ─── Help Content Database ────────────────────────────────────────────────────

export const HELP_CONTENT: Record<string, PageHelp> = {
  ...ADDITIONAL_HELP_SECTIONS,
  "/dashboard": {
    pageTitle: "Dashboard",
    summary: "Your central command center — see the health of your entire lending portfolio at a glance.",
    videos: [
      {
        title: "Dashboard Overview Walkthrough",
        duration: "3:15",
        embedUrl: "https://www.youtube.com/embed/VIDEO_COMING_SOON",
        description: "A quick tour of all KPI cards, the portfolio chart, and the activity feed.",
      },
    ],
    sections: [
      {
        title: "KPI Cards",
        content:
          "The four cards at the top show Total AUM (assets under management across all active loans and funds), Pipeline Deals (deals currently in origination stages), Delinquent Loans (loans past due), and Fund Investors (total investors across all funds). Click any card to navigate directly to the relevant list.",
        video: {
          title: "Understanding Your KPI Cards",
          duration: "1:45",
          embedUrl: "https://www.youtube.com/embed/VIDEO_COMING_SOON",
          description: "What each metric means and how it's calculated.",
        },
      },
      {
        title: "Quick Actions",
        content:
          "Use the Quick Actions grid to jump to the most common tasks: New Lead, New Deal, Loans, Funds, Investors, and Audit Log. These shortcuts are always visible so you can start any workflow without navigating the sidebar.",
      },
      {
        title: "LO Workload",
        content:
          "The LO Workload panel shows the number of open deals and pipeline value assigned to each Loan Officer on your team. Use this to spot overloaded officers and rebalance deal assignments. Click 'View All' to open the full workload report.",
      },
      {
        title: "Pending Submissions",
        content:
          "The Pending Submissions card counts broker submissions awaiting your review. These are deals submitted by external brokers through the broker portal that have not yet been accepted or declined. Click the card to open the submissions queue.",
      },
      {
        title: "Pending Capital Calls",
        content:
          "The Pending Capital Calls card shows open capital calls across all funds that have not yet been fully funded by investors. Click the card to navigate to the Fund Management section and review each call.",
      },
      {
        title: "Pending Access Requests",
        content:
          "The Pending Access Requests card (visible to Admin and Super Admin roles) shows the count of data-access requests awaiting your review. The card turns violet when there are pending requests and links directly to the Access Requests queue. Requests that have exceeded your tenant's SLA threshold are flagged as overdue in the queue.",
      },
      {
        title: "Portfolio Breakdown",
        content:
          "The donut chart on the right shows your loan portfolio split by status (active, paid off, defaulted, etc.). Hover over a segment to see the exact count and dollar amount. This updates in real time as loans change status.",
      },
      {
        title: "Recent Activity",
        content:
          "The activity feed at the bottom shows the latest events across the platform — new deals created, stage changes, loan payments received, and investor subscriptions. Each entry links to the relevant record.",
      },
    ],
     tips: [
      "Bookmark /dashboard as your home page for the fastest daily overview.",
      "The Delinquent Loans KPI turns red when any loan is past due — click it immediately to review.",
      "AUM is calculated from funded loans only; pipeline deals are not included.",
      "Check Pending Submissions every morning — broker deals that wait too long may go to a competitor.",
      "Use LO Workload to ensure no single officer has more than 15–20 active deals at once.",
      "If the Pending Access Requests card shows a non-zero count, review and action those requests before they breach your SLA threshold.",
    ],
  },
  "/leads": {
    pageTitle: "Leads",
    summary: "Manage your inbound borrower inquiries before they become formal deals.",
    videos: [
      {
        title: "Lead Management Full Walkthrough",
        duration: "4:20",
        embedUrl: "https://www.youtube.com/embed/yzvVO8rJKK8",
        description: "From capturing a new lead to converting it to a deal.",
      },
    ],
    sections: [
      {
        title: "Creating a New Lead",
        content:
          "Click 'New Lead' in the top-right corner. Fill in the borrower's contact information, the requested loan amount, product type, and source (referral, website, broker, etc.). You can also add internal notes. Leads do not require a property address — that is collected when the lead is converted to a deal.",
        video: {
          title: "How to Create a New Lead",
          duration: "2:10",
          embedUrl: "https://www.youtube.com/embed/E5K3JqFL93g",
          description: "Step-by-step guide to the lead intake form.",
        },
      },
      {
        title: "Lead Statuses",
        content:
          "Leads move through: New → Contacted → Qualified → Converted (to a deal) or Disqualified. Update the status from the lead detail page. Only Qualified leads can be converted to deals.",
      },
      {
        title: "Filtering and Search",
        content:
          "Use the search bar to find leads by borrower name or email. Use the Status and Source dropdowns to narrow the list. The table is sorted by creation date (newest first) by default.",
      },
      {
        title: "Converting a Lead to a Deal",
        content:
          "Open the lead detail page and click 'Convert to Deal'. The borrower information is pre-filled in the deal creation form. Review and complete the property and loan details, then submit.",
        video: {
          title: "Converting a Lead to a Deal",
          duration: "1:55",
          embedUrl: "https://www.youtube.com/embed/uqfB4TTqRIE",
          description: "One-click conversion with pre-filled borrower data.",
        },
      },
    ],
    tips: [
      "Set a follow-up reminder by adding a note with a date — the team will see it in the lead detail.",
      "Disqualified leads are kept for reporting; they do not count against your pipeline.",
      "Use the Source filter to measure which channels produce the most qualified leads.",
    ],
  },

  "/deals": {
    pageTitle: "Deals",
    summary: "Track every loan origination from application through to funding.",
    videos: [
      {
        title: "Deal Pipeline Overview",
        duration: "5:00",
        embedUrl: "https://www.youtube.com/embed/0wMgWeOJS1M",
        description: "Understanding stages, conditions, documents, and stage transitions.",
      },
    ],
    sections: [
      {
        title: "Deal Pipeline",
        content:
          "The pipeline bar at the top shows how many deals are in each stage: Application, Processing, Underwriting, Approved, Closing, Funded, Withdrawn, and Declined. Click a stage badge to filter the table to that stage.",
      },
      {
        title: "Stage Transitions",
        content:
          "Deals advance through stages sequentially. Moving to Underwriting triggers a per-product eligibility check. If violations are found, they appear as an amber banner on the deal detail page and auto-generate conditions.",
        video: {
          title: "Advancing a Deal Through Stages",
          duration: "2:30",
          embedUrl: "https://www.youtube.com/embed/otviEx_Dq2w",
          description: "How stage transitions work and what triggers eligibility checks.",
        },
      },
      {
        title: "Credit Decisioning & Scorecard",
        content:
          "Open a deal and click the 'Credit Decisioning' tab to run the AI-powered scorecard. The scorecard evaluates LTV, DSCR, credit score, and experience against your configured rules. The result shows a total score, a recommendation (Approve / Conditional / Decline), and a breakdown of each rule that passed or failed. Use the AI assistant on the Credit Decisioning page to ask questions about specific rules or thresholds.",
      },
      {
        title: "Deal Syndication / Co-Lending",
        content:
          "For large loans that exceed your single-lender appetite, use the Syndication tab on a deal to open a co-lending room. Invite co-lenders by email, assign each a commitment amount, and track the capital stack fill percentage in real time. The activity feed records every commitment change and note. Close the room once the deal is fully funded.",
      },
      {
        title: "Doc Template Generation",
        content:
          "From the Documents tab on any deal, click 'Generate Document'. Select a template (term sheet, commitment letter, LOI, etc.) and the system merges all deal, borrower, and property fields automatically. Preview the merged document before downloading or sending for e-signature.",
      },
      {
        title: "E-Sign from a Deal",
        content:
          "After generating a document, click 'Send for E-Sign' to create an electronic signature envelope. Enter the signer's name and email, set a signing deadline, and send. Track the envelope status (Sent, Viewed, Signed, Voided) from the deal's Documents tab or the global E-Sign Queue page.",
      // Tip: Click a bar in the Reminder Analytics chart to drill-down into daily events
      },
      {
        title: "Filtering",
        content:
          "Filter deals by Stage, Product Type, and Assigned LO using the dropdowns above the table. Use the search bar to find deals by loan number, borrower name, or property address.",
      },
    ],
    tips: [
      "Use the 'Underwriting' filter to see all deals waiting for credit review.",
      "Loan numbers are auto-generated in the format LN-YYYY-TenantID-XXXXXX.",
      "Funded deals are automatically converted to active loans — no manual step required.",
      "Run the Credit Decisioning scorecard before advancing to Approved to catch eligibility issues early.",
      "Syndication rooms can be opened at any stage — you do not need to wait until Approved.",
    ],
  },

  "/deals/new": {
    pageTitle: "New Deal",
    summary: "Create a formal loan origination record with full borrower, property, and loan details.",
    videos: [
      {
        title: "Creating a New Deal",
        duration: "3:45",
        embedUrl: "https://www.youtube.com/embed/VIDEO_COMING_SOON",
        description: "Complete walkthrough of the deal creation form.",
      },
    ],
    sections: [
      {
        title: "Borrower Information",
        content:
          "Enter the primary borrower's first name, last name, email, phone, and company (if applicable). For co-borrowers, use the Co-Borrower Name field.",
      },
      {
        title: "Property Details",
        content:
          "Enter the full property address, property type (SFR, Multi-Family, Commercial, Land, etc.), and the as-is property value. The LTV is calculated automatically from the loan amount and property value.",
      },
      {
        title: "Loan Parameters",
        content:
          "Select the product type, enter the loan amount, interest rate, term (months), and payment type (Interest Only or Amortizing). For construction and rehab loans, also enter the construction/rehab budget and number of draws.",
        video: {
          title: "Setting Loan Parameters & LTV",
          duration: "2:00",
          embedUrl: "https://www.youtube.com/embed/VIDEO_COMING_SOON",
          description: "How LTV is calculated and what each loan parameter means.",
        },
      },
      {
        title: "Seed Defaults",
        content:
          "The 'Seed default documents and conditions' checkbox (checked by default) automatically creates the standard document checklist and PTD/PTC conditions for the selected product when the deal is saved.",
      },
    ],
    tips: [
      "LTV is shown in real time as you type the loan amount and property value.",
      "For bridge loans, the ARV and ARV LTV fields become available — fill these in for accurate underwriting.",
    ],
  },

  "/loans": {
    pageTitle: "Loans",
    summary: "Manage all active and historical loans in your servicing portfolio.",
    videos: [
      {
        title: "Loan Servicing Overview",
        duration: "4:10",
        embedUrl: "https://www.youtube.com/embed/rmEy-gQNZCc",
        description: "How to navigate the loans list, record payments, and manage the portfolio.",
      },
    ],
    sections: [
      {
        title: "Loan Statuses",
        content:
          "Active: loan is current and performing. Delinquent: one or more payments are past due. Matured: the loan has reached its maturity date. Paid Off: the loan has been fully repaid. Defaulted: the loan is in default.",
      },
      {
        title: "Payment Tracking",
        content:
          "Each loan tracks the next payment due date and amount. Loans with missed payments automatically move to Delinquent status. Use the Loan Detail page to record payments and view the full payment history.",
        video: {
          title: "Recording a Loan Payment",
          duration: "1:50",
          embedUrl: "https://www.youtube.com/embed/P0Av2h57O6s",
          description: "Step-by-step: posting a payment and seeing the ledger update.",
        },
      },
      {
        title: "Draw Management",
        content:
          "For construction and rehab loans, the Draws tab on the Loan Detail page lets you create, approve, and fund individual draw requests. Each draw records the requested amount, inspector notes, and supporting documents. The draw schedule shows the cumulative funded amount versus the total construction budget.",
      },
      {
        title: "Payoff Requests",
        content:
          "When a borrower is ready to pay off their loan, open the Loan Detail page and click 'Request Payoff'. Enter the target payoff date and the system calculates the exact payoff amount including outstanding principal, accrued interest, and any applicable prepayment penalty. Download the payoff letter as a PDF to share with the borrower or their closing attorney.",
      },
      {
        title: "Tax Forms (1098 / T5)",
        content:
          "At year-end, navigate to the Tax Forms page (under Loans in the sidebar) to generate IRS 1098 Mortgage Interest Statements for US borrowers or T5 forms for Canadian borrowers. Filter by year, preview each form, and batch-generate all forms for the selected year in one click. Forms are printable directly from the browser.",
      },
      {
        title: "Copilot AI Assistant",
        content:
          "Each Loan Detail page has a Copilot tab where you can ask the AI assistant questions about the loan — payment history, remaining balance, maturity date, draw status, or compliance questions. Conversations are saved per loan and can be shared with colleagues or exported as a PDF for the compliance file.",
      },
      {
        title: "Filtering",
        content:
          "Filter by Status, Product Type, and Assigned LO. Use the search bar to find loans by loan number, borrower name, or property address.",
      },
    ],
    tips: [
      "The Delinquent Loans page in the sidebar is a pre-filtered view of this list.",
      "Maturing Soon shows loans within 90 days of maturity — proactively reach out for extension or payoff.",
      "Generate all 1098s in one batch at the start of February to meet the IRS January 31 deadline.",
      "Use the Copilot AI assistant to quickly answer borrower questions during a phone call without leaving the loan page.",
      "Draw requests require an approved inspection before funding — upload the inspection report in the draw detail.",
    ],
  },

  "/loans/delinquent": {
    pageTitle: "Delinquent Loans",
    summary: "A focused view of all loans with missed or overdue payments requiring immediate attention.",
    sections: [
      {
        title: "What Appears Here",
        content:
          "Any loan where the next payment due date has passed and no payment has been recorded appears in this list. The Days Past Due column shows how long the loan has been delinquent.",
      },
      {
        title: "Taking Action",
        content:
          "Click a loan to open its detail page. From there you can record a payment, add a note about borrower contact, or update the loan status.",
        video: {
          title: "Working a Delinquent Loan",
          duration: "2:20",
          embedUrl: "https://www.youtube.com/embed/VIDEO_COMING_SOON",
          description: "How to record a payment and clear a delinquency.",
        },
      },
      {
        title: "Delinquency Buckets",
        content:
          "Loans are colour-coded by severity: 1–30 days (amber), 31–60 days (orange), 60+ days (red). This helps you prioritise outreach.",
      },
    ],
    tips: [
      "Add a note every time you contact a delinquent borrower — this creates an audit trail.",
      "If a borrower has made a payment that has not been recorded, record it immediately.",
    ],
  },

  "/loans/maturing": {
    pageTitle: "Maturing Soon",
    summary: "Loans approaching their maturity date within the next 90 days.",
    sections: [
      {
        title: "Why This Matters",
        content:
          "Private lending loans typically have short terms (6–24 months). A loan that matures without a payoff or extension becomes a matured/defaulted loan. This page gives you advance warning to act.",
      },
      {
        title: "Actions to Take",
        content:
          "For each maturing loan: contact the borrower to confirm payoff or extension intent, create a Payoff Request if they are paying off, or initiate a loan modification/extension from the Loan Detail page.",
      },
    ],
    tips: [
      "Extensions require a new term agreement — update the maturity date in the Loan Detail after the extension is signed.",
    ],
  },

  "/loans/payoff-requests": {
    pageTitle: "Payoff Requests",
    summary: "Track and process borrower requests for loan payoff statements and final payoffs, including per-diem interest, good-through dates, and wire instructions.",
    sections: [
      {
        title: "Creating a Payoff Request",
        content:
          "From a Loan Detail page, click 'Request Payoff'. Enter the requested payoff date and any per diem interest rate adjustments. The system calculates the payoff amount including outstanding principal, accrued interest, and any prepayment penalties.",
        video: {
          title: "Generating a Payoff Statement",
          duration: "2:05",
          embedUrl: "https://www.youtube.com/embed/VIDEO_COMING_SOON",
          description: "How to create a payoff request and share the statement.",
        },
      },
      {
        title: "Good-Through Date and Per Diem",
        content:
          "The good-through date is the last day the quoted payoff amount is valid. After this date, per-diem interest accrues daily at the loan's daily interest rate. The per-diem amount is shown on the payoff statement and in the detail drawer. If the borrower misses the good-through date, request a new payoff quote to reflect the updated balance.",
      },
      {
        title: "Viewing the Detail Drawer",
        content:
          "Click the eye icon on any payoff request row to open the detail drawer. It shows the full payoff breakdown: outstanding principal, accrued interest, outstanding fees, total payoff amount, per-diem rate, good-through date, and wire instructions. If a PDF payoff letter has been generated, a 'View Payoff Letter PDF' link also appears.",
      },
      {
        title: "Wire Instructions",
        content:
          "Wire instructions are pulled from your Tenant Settings (Settings → Wire Instructions). The detail drawer and PDF payoff letter both display bank name, ABA routing number, account number, SWIFT/BIC code, and reference/memo. If wire instructions are not configured, a prompt directs you to Tenant Settings. Always include the loan number in the wire reference field.",
      },
      {
        title: "Downloading the Payoff Letter PDF",
        content:
          "Click the download icon to generate and download the payoff letter as an HTML file that can be printed to PDF. The letter includes the lender name, loan number, borrower name, payoff summary table, per-diem notice, good-through date, and wire instructions. For server-generated PDFs, use the 'Generate PDF' button on the Loan Detail page.",
      },
      {
        title: "Processing the Payoff",
        content:
          "When funds are received, mark the payoff request as 'Completed'. This automatically updates the loan status to 'Paid Off' and removes it from the active portfolio.",
      },
    ],
    tips: [
      "Always confirm the payoff date with the borrower's title company — per diem interest changes daily.",
      "Configure wire instructions in Tenant Settings before generating payoff letters to avoid the placeholder message.",
      "Use the detail drawer to review the full breakdown before approving or emailing the payoff letter.",
      "If the borrower requests an extension of the good-through date, update the payoff request with a new requested payoff date and regenerate the letter.",
    ],
  },


  "/loans/modifications": {
    pageTitle: "Loan Modifications",
    summary: "Manage formal loan modification requests — rate changes, term extensions, principal adjustments, and forbearance agreements — with a full approval workflow and PDF agreement generation.",
    sections: [
      {
        title: "What Is a Loan Modification?",
        content:
          "<h2>What Is a Loan Modification?</h2>A loan modification is a formal change to the original terms of an active loan. Modifications must go through a request → review → approve/reject workflow before any changes are applied to the loan record. All modifications are permanently recorded in the modification history ledger for compliance and audit purposes.",
      },
      {
        title: "Rate Change Modifications",
        content:
          "<h2>Rate Change Modifications</h2>A rate change modification adjusts the interest rate on an active loan. Enter the current interest rate as the 'Current Value' and the new rate as the 'New Value'. Once approved and applied, the loan's interest rate is updated and future interest calculations use the new rate. The modification agreement PDF documents the old and new rate for both parties.",
      },
      {
        title: "Term Extension Modifications",
        content:
          "<h2>Term Extension Modifications</h2>A term extension modification increases the loan's maturity period. Enter the current term in months as the 'Current Value' and the extended term as the 'New Value'. Specify an effective date for when the extension takes effect. This is commonly used when a borrower needs additional time to complete a construction project or refinance.",
      },
      {
        title: "Principal Adjustments",
        content:
          "<h2>Principal Adjustments</h2>A principal adjustment modification changes the outstanding principal balance. This may be used to capitalise accrued interest, apply a principal reduction as part of a workout agreement, or correct a data entry error. Enter the current principal as 'Current Value' and the adjusted amount as 'New Value'. Principal adjustments require careful review before approval.",
      },
      {
        title: "Forbearance Agreements",
        content:
          "<h2>Forbearance Agreements</h2>A forbearance agreement temporarily suspends or reduces the borrower's payment obligations. Set the modification type to 'Forbearance', enter the forbearance period details, and specify both the start date (Effective Date) and the Forbearance End Date. The PDF agreement clearly states the suspension period and any conditions for resuming regular payments.",
      },
      {
        title: "Approval Workflow",
        content:
          "<h2>Approval Workflow</h2>All modification requests start in 'Pending' status. Authorised users can Approve, Reject (with a reason), or Withdraw the request from the detail drawer. Once approved, click 'Apply Modification to Loan' to write the changes to the loan record and create an immutable history entry. Rejected and withdrawn modifications are preserved in the ledger for audit purposes.",
      },
      {
        title: "Modification Agreement PDF",
        content:
          "<h2>Modification Agreement PDF</h2>Generate a formal PDF modification agreement from the detail drawer by clicking 'Generate PDF Agreement'. The document includes the modification type, old and new values, effective date, reason, and signature lines for both lender and borrower. The PDF is stored in S3 and linked to the modification record for future reference.",
      },
    ],
    tips: [
      "💡 Always generate and obtain signed PDF agreements before applying modifications — the signed document is your legal record.",
      "💡 Use the Reason field to document the business justification for the modification. This is critical for regulatory audits.",
      "💡 Forbearance agreements should include a clear end date and resumption terms to avoid ambiguity.",
      "💡 Check the modification history ledger on the Loan Detail page to see a full timeline of all changes applied to a loan.",
    ],
  },

  "/syndication": {
    pageTitle: "Syndication Rooms",
    summary: "Manage co-lending deals where multiple lenders participate in a single loan — with participation percentages, syndication agreements, and a shared deal workspace.",
    sections: [
      {
        title: "What is a Syndication Room?",
        content: "A syndication room is a shared workspace for a co-lending deal. The lead lender creates the room, sets the total deal size, and invites co-lenders to participate. Each participant commits a percentage of the total, and the room tracks commitments, messages, and documents in one place.",
      },
      {
        title: "Participant Roles",
        content: "Each participant has a role: Lead (the originating lender who manages the room), Co-Lender (a participating lender with a committed percentage), or Observer (read-only access for advisors or legal counsel). Only the Lead can change room status, invite participants, or generate the syndication agreement.",
      },
      {
        title: "Commitment Tracking",
        content: "Each co-lender sets their participation percentage when they join. The room's Overview tab shows a live progress bar of total committed capital vs. the deal size. The room moves to Fully Funded status automatically when commitments reach 100%.",
      },
      {
        title: "Workspace and Documents",
        content: "The Workspace tab provides a shared message thread for deal discussion. The Documents tab stores syndication agreements, term sheets, and supporting files — all visible to all participants.",
      },
      {
        title: "Syndication Agreement PDF",
        content: "Click Generate Agreement in the Documents tab to produce a PDF syndication agreement pre-filled with room details, participant names, percentages, and commitment amounts. The PDF is automatically uploaded to the room document vault.",
      },
      {
        title: "Room Status Lifecycle",
        content: "Rooms progress through: Open to Funded to Closed (or Cancelled). Only the Lead can advance the status. Closed rooms are read-only and preserved for audit purposes.",
      },
      {
        title: "Tips",
        content: "",
      },
    ],
    tips: [
      "💡 Set the participation percentage for each co-lender before generating the syndication agreement to ensure accurate figures in the PDF.",
      "💡 Use the Workspace tab to document key deal decisions — messages are timestamped and visible to all participants.",
      "💡 The teal badge on the Syndication Rooms sidebar link shows the count of currently open rooms requiring attention.",
      "💡 Attach the executed term sheet to the Documents tab before inviting co-lenders so they have full deal context from day one.",
    ],
  },
  "/funds": {
    pageTitle: "Funds",
    summary: "Manage your private lending funds — pools of investor capital deployed into loans.",
    videos: [
      {
        title: "Fund Management Overview",
        duration: "4:50",
        embedUrl: "https://www.youtube.com/embed/VIDEO_COMING_SOON",
        description: "Creating funds, adding investors, and deploying capital into loans.",
      },
    ],
    sections: [
      {
        title: "Creating a Fund",
        content:
          "Click 'New Fund'. Enter the fund name, type, target size, minimum investment, management fee, and target return. You can also set the fund's open/close dates and a description for investor-facing materials.",
        video: {
          title: "Setting Up a New Fund",
          duration: "2:40",
          embedUrl: "https://www.youtube.com/embed/VIDEO_COMING_SOON",
          description: "Step-by-step fund creation with all configuration options.",
        },
      },
      {
        title: "Deploying Capital",
        content:
          "Capital is deployed when a loan is linked to a fund. From the Loan Detail page, you can associate a loan with one or more funds. The fund's deployed capital updates automatically. The fund dashboard shows Committed Capital, Deployed Capital, Available Capital, and Returned Capital.",
      },
      {
        title: "Issuing a Capital Call",
        content:
          "When a new loan is ready to fund, issue a capital call to collect investor contributions. Go to the Fund Detail page \u2192 Capital Calls tab \u2192 'New Capital Call'. Enter the call amount, due date, and a memo explaining the purpose (e.g. 'Funding Loan LN-2025-0012 \u2014 123 Main St'). The system sends email notifications to all investors with their pro-rata share. Track funding status (Pending / Partially Funded / Fully Funded) in real time.",
      },
      {
        title: "Recording Distributions",
        content:
          "When the fund earns income (interest payments, origination fees), record a distribution from the Fund Detail page \u2192 Distributions tab \u2192 'New Distribution'. Enter the distribution date, total amount, and type (Interest Income, Return of Capital, Preferred Return). The system calculates each investor's share based on their ownership percentage and records it in their investor ledger.",
      },
      {
        title: "Closing a Fund",
        content:
          "To close a fund, ensure all loans are paid off or sold, all distributions are recorded, and all capital is returned. Change the fund status to 'Closed' from the Fund Detail page. The system generates a final performance report showing IRR, total distributions, and return of capital for each investor.",
      },
      {
        title: "NAV (Net Asset Value) Calculation",
        content:
          "The Fund Detail page shows the current Net Asset Value (NAV) of the fund. NAV is calculated as: Committed Capital + Unrealised Gains \u2212 Management Fees \u2212 Unreturned Losses. The NAV per unit is NAV divided by total units issued. The system recalculates NAV automatically whenever a payment is recorded, a distribution is issued, or a loan is marked as defaulted. View the NAV history chart on the Fund Detail page \u2192 Performance tab to track how NAV has changed over time.",
      },
      {
        title: "Fund Performance Metrics (IRR, MOIC, Yield)",
        content:
          "The Performance tab on the Fund Detail page shows key return metrics: IRR (Internal Rate of Return) \u2014 the annualised return accounting for the timing of cash flows; MOIC (Multiple on Invested Capital) \u2014 total distributions divided by total capital called; Gross Yield \u2014 annualised interest income as a percentage of deployed capital; and Net Yield \u2014 gross yield minus management fees. These metrics update in real time as payments and distributions are recorded. Export a full performance summary as PDF or CSV from Reports \u2192 Fund Reports.",
      },
      {
        title: "Generating Investor Statements",
        content:
          "To generate a quarterly investor statement, go to Reports \u2192 Fund Reports \u2192 Investor Statements. Select the fund, the reporting period (quarter or custom date range), and choose whether to include capital call history, distribution history, and current NAV. Click 'Generate' to produce a PDF statement for each investor. Statements can be emailed directly to investors from the report screen, or downloaded as a ZIP file containing all individual PDFs. Each statement shows the investor's opening balance, capital called, distributions received, and closing NAV for the period.",
      },
    ],
    tips: [
      "Monitor the Available Capital column to know when a fund needs additional investor subscriptions.",
      "Issue capital calls at least 5 business days before the loan funding date to allow investors time to wire funds.",
      "Record distributions promptly after receiving loan payments \u2014 investors track their returns in the Investor Portal.",
      "Use the Fund Performance report (Reports \u2192 Fund Reports) to generate quarterly investor statements.",
      "Review NAV monthly \u2014 a declining NAV trend signals that management fees or loan losses are outpacing interest income.",
    ],
  },

  "/investors": {
    pageTitle: "Investors",
    summary: "Manage your investor relationships, KYC records, and fund subscriptions.",
    videos: [
      {
        title: "Investor Onboarding Walkthrough",
        duration: "3:30",
        embedUrl: "https://www.youtube.com/embed/VIDEO_COMING_SOON",
        description: "Adding an investor, completing KYC, and recording a subscription.",
      },
    ],
    sections: [
      {
        title: "Adding an Investor",
        content:
          "Click 'New Investor'. Enter the investor's name, type, contact information, and tax ID. You can also upload KYC documents from the investor detail page.",
        video: {
          title: "Adding and KYC-Verifying an Investor",
          duration: "2:15",
          embedUrl: "https://www.youtube.com/embed/VIDEO_COMING_SOON",
          description: "From new investor to KYC approved in under 3 minutes.",
        },
      },
      {
        title: "Fund Subscriptions",
        content:
          "From the investor detail page, you can add a fund subscription \u2014 select the fund, enter the commitment amount, and set the subscription date. The fund's committed capital updates automatically. You can also record the subscription agreement document from this tab.",
      },
      {
        title: "KYC Document Checklist",
        content:
          "For each investor, upload the following KYC documents from the Documents tab: Government-issued ID (passport or driver's licence), Accreditation letter (for accredited investors), Entity documents (articles of incorporation or trust agreement for entity investors), W-9 or W-8BEN (for tax reporting), Bank wire instructions. Mark each document as Verified once reviewed.",
      },
      {
        title: "Accreditation Renewal",
        content:
          "Accreditation letters expire annually. The investor list shows an 'Accreditation Expires' column. Filter by 'Expiring Soon' to find investors whose accreditation expires within 60 days. Contact them to provide a renewed letter before the expiry date \u2014 you cannot issue capital calls to investors with expired accreditation.",
      },
      {
        title: "Distribution History",
        content:
          "The Distributions tab on the investor detail page shows every distribution received across all fund subscriptions \u2014 date, amount, type, and the fund it came from. The total distributions column on the investor list shows lifetime distributions per investor.",
      },
      {
        title: "Capital Call History per Investor",
        content:
          "The Capital Calls tab on the investor detail page lists every capital call issued to that investor across all fund subscriptions \u2014 call date, amount requested, amount received, and funding status (Pending / Partial / Funded). Use this to track which investors have outstanding capital call obligations. If an investor has not funded a call by the due date, you can send a reminder directly from this tab. The history is also included in the investor's quarterly statement.",
      },
      {
        title: "Generating Investor Statements",
        content:
          "To generate a statement for a specific investor, open the investor detail page and click 'Generate Statement'. Select the reporting period (quarter or custom date range). The PDF statement includes: fund subscriptions, capital calls issued and funded, distributions received, current NAV per subscription, and year-to-date totals. You can download the PDF directly or send it to the investor's registered email with one click. For bulk statement generation across all investors, use Reports \u2192 Fund Reports \u2192 Investor Statements.",
      },
      {
        title: "Investor Portal Access",
        content:
          "Investors access the portal via a secure magic link sent to their registered email. From the investor detail page, click 'Send Portal Access' to generate and email a login link. Sessions are valid for 7 days. The portal shows the investor their fund subscriptions, capital call history, distribution history, and downloadable tax documents. You can preview exactly what the investor sees by clicking 'View Portal' on the investor detail page. Revoke portal access at any time by clicking 'Revoke Access'.",
      },
    ],
    tips: [
      "Keep accreditation expiry dates tracked \u2014 accreditation letters typically expire annually.",
      "Set a calendar reminder 60 days before accreditation expiry to request renewals proactively.",
      "Entity investors (LLCs, trusts) require additional KYC documents \u2014 check with your compliance team for the full checklist.",
      "Use the Investor Portal preview (Admin \u2192 Investors \u2192 View Portal) to see exactly what an investor sees before sending them access.",
      "Send investor statements within 30 days of quarter-end \u2014 timely reporting builds investor confidence and reduces support inquiries.",
    ],
  },

  "/reports": {
    pageTitle: "Reports",
    summary: "Analytics and reporting across origination, servicing, and fund performance.",
    sections: [
      {
        title: "Origination Reports",
        content:
          "Monitor pipeline velocity: deals by stage, average time in each stage, funded volume by LO, and conversion rates from lead to deal to funded. The Pipeline Velocity report shows average days in each stage so you can identify bottlenecks. The LO Leaderboard ranks loan officers by funded volume, deal count, and average loan size. Export any report to CSV for use in Excel or your accounting system.",
      },
      {
        title: "Servicing Reports",
        content:
          "Monitor portfolio performance: delinquency rates, average LTV, weighted average interest rate, and loan maturity schedule. The Maturity Schedule report lists all loans by maturity date \u2014 use this to plan extension conversations. The Delinquency Report shows days past due, outstanding balance, and last contact date for each delinquent loan.",
      },
      {
        title: "Fund Reports",
        content:
          "Review fund performance: committed vs deployed capital, investor count, average subscription size, and target vs actual returns. The Investor Statement report generates a PDF statement per investor showing their subscriptions, capital calls, distributions, and current NAV. The Capital Call Summary report shows all open capital calls and their funding status.",
      },
      {
        title: "Exporting Reports",
        content:
          "Every report has an Export button that downloads the data as a CSV file. The CSV includes all columns visible in the table plus additional metadata fields. For PDF exports (investor statements, decision memos), use the Print/PDF button on the individual record page.",
      },
      {
        title: "Date Range Filtering",
        content:
          "All reports support a date range picker in the top-right corner. Use preset ranges (This Month, Last Quarter, Year to Date, Last Year) or enter a custom date range. The comparison mode shows the same period in the prior year side-by-side.",
      },
      {
        title: "Scheduled Reports",
        content:
          "The Scheduled Reports tab lets you automate report delivery to your team via email. Click 'New Schedule' to create a recurring report: choose the report type (Portfolio Summary, Origination Trend, Pipeline Funnel, LO Performance, Fund Performance, Delinquency Report, Construction Draws, or Broker Report), set the frequency (daily, weekly, monthly, or quarterly), enter recipient email addresses, and choose the delivery format (CSV or PDF). Each schedule card shows the last run time and next scheduled run. Use the Pause/Resume toggle to temporarily suspend delivery without deleting the schedule. The 'Run Now' button sends the report immediately to all recipients. The 'Test' button sends a test email to verify formatting. The pencil icon opens the Edit dialog to update the name, type, frequency, recipients, or format of an existing schedule.",
      },
      {
        title: "Audit Log Export",
        content:
          "The Audit Log Export card at the bottom of the Scheduled Reports tab shows the current status of your automated audit log delivery. When enabled, the platform sends a CSV of all audit log entries to the configured recipients on the chosen cadence (daily, weekly, or monthly) at the configured delivery hour. Click 'Configure in Settings' to open Tenant Settings where you can enable or disable the export, change the cadence, set the delivery hour, and manage recipient addresses. This is especially useful for compliance teams that need a regular record of all platform activity.",
      },
    ],
    tips: [
      "Use the date range picker to compare performance across quarters.",
      "Export any report to CSV for use in Excel or your accounting system.",
      "Schedule a weekly export of the Delinquency Report to share with your collections team every Monday morning.",
      "The LO Leaderboard is a great tool for team performance reviews \u2014 share it in your weekly pipeline meeting.",
      "Use the Edit button (pencil icon) on a schedule card to update recipients without recreating the schedule from scratch.",
      "Set up a monthly Broker Report schedule to automatically send broker performance summaries to your management team.",
    ],
  },

  "/automation": {
    pageTitle: "Automation",
    summary: "Configure automated workflows and notifications for your lending operations.",
    videos: [
      {
        title: "Building Your First Automation",
        duration: "3:55",
        embedUrl: "https://www.youtube.com/embed/VIDEO_COMING_SOON",
        description: "Create a trigger-action workflow from scratch.",
      },
    ],
    sections: [
      {
        title: "Creating an Automation",
        content:
          "Click 'New Automation'. Select the trigger event, set any conditions (e.g. only fire when stage = Underwriting), then add one or more actions. Give the automation a descriptive name and enable it.",
        video: {
          title: "Automation Triggers and Actions",
          duration: "2:25",
          embedUrl: "https://www.youtube.com/embed/VIDEO_COMING_SOON",
          description: "All available triggers and what each action does.",
        },
      },
      {
        title: "Available Triggers",
        content:
          "Deal Stage Changed: fires when a deal moves to a specific stage. Loan Payment Posted: fires when a payment is recorded on a loan. Loan Becomes Delinquent: fires when a loan's next due date passes without payment. Lead Created: fires when a new lead is added. Document Uploaded: fires when a document is added to a deal or loan. Capital Call Issued: fires when a capital call is created for a fund. Investor Subscription Added: fires when a new investor subscribes to a fund.",
      },
      {
        title: "Available Actions",
        content:
          "Send Email: send a templated email to the borrower, LO, or a fixed address. Send SMS: send a text message to the borrower's phone number. Create Task: create a follow-up task assigned to the LO or a specific user. Update Deal Stage: automatically advance the deal to the next stage. Send Notification: push an in-app notification to a user or role. Generate Document: auto-generate a document from a template and attach it to the deal. Post to Webhook: send a JSON payload to an external URL (for Zapier, Salesforce, etc.).",
      },
      {
        title: "Testing",
        content:
          "Use the 'Test' button to simulate the trigger with a specific deal or loan without sending real notifications. Review the execution log to verify each step ran correctly. Toggle 'Active' to enable the automation in production.",
      },
      {
        title: "Common Automation Templates",
        content:
          "Delinquency Reminder: trigger = Loan Becomes Delinquent, action = Send Email to borrower with payment instructions + Create Task for collections team. Stage Change Notification: trigger = Deal Stage Changed to Approved, action = Send Email to borrower with approval letter. Capital Call Alert: trigger = Capital Call Issued, action = Send Email to all fund investors with call details and wire instructions.",
      },
    ],
    tips: [
      "Start with a simple automation: send an email to the LO when a deal enters Underwriting.",
      "Disable automations before making bulk data changes to avoid flooding inboxes.",
      "Use the execution log (Automation \u2192 History tab) to debug failed automations \u2014 it shows the exact error and which step failed.",
      "Chain multiple actions in a single automation rather than creating separate automations for the same trigger \u2014 it's easier to manage.",
    ],
  },

  "/audit": {
    pageTitle: "Audit Log",
    summary: "A complete, tamper-proof record of every action taken in the platform — filter, search, and export with one click.",
    sections: [
      {
        title: "What Is Logged",
        content:
          "Every create, update, and delete action is logged with the user who performed it, the timestamp, the affected record, and the before/after values. Access request events (submitted, approved, denied, resolved) are also logged under the 'access_request' entity type.",
      },
      {
        title: "Filtering",
        content:
          "Filter by user, action type (create/update/delete), entity type (deal, loan, user, access_request, etc.), and date range. Use the search bar to find logs related to a specific record ID or user name. Quick-filter chips at the top let you jump directly to Access Request events with one click.",
      },
      {
        title: "Streaming CSV Export",
        content:
          "Click 'Download CSV' to export the currently filtered log. For large exports, the download uses a streaming SSE connection that shows a live progress bar and percentage. You can cancel the export at any time. The exported filename reflects the active filter (e.g., audit-log-access_request-2026-04-01.csv).",
      },
      {
        title: "Export Run History",
        content:
          "Every CSV export is logged in Tenant Settings → Audit Log Export → Export Run History. The history table shows the exporter, active filters, row count, status (success/error/cancelled), and duration. Failed exports show a Retry button to re-run with the same filters.",
      },
    ],
    tips: [
      "If something looks wrong in a deal or loan, check the audit log first — it will show exactly who changed what and when.",
      "Use the 'Access Requests' quick-filter chip to export only access request events for compliance reporting.",
      "Large exports (10,000+ rows) use streaming — do not close the tab while the progress bar is running.",
    ],
  },

  "/users": {
    pageTitle: "Users",
    summary: "Manage staff accounts, roles, and access levels for your lending team.",
    sections: [
      {
        title: "Roles",
        content:
          "Users have one of two system roles: Admin (full access) or User (origination and servicing features, no configuration access).",
      },
      {
        title: "Inviting a New User",
        content:
          "Click 'New User'. Enter the user's name, email, and assign a role. The user will receive an invitation email with a link to set their password.",
        video: {
          title: "Inviting and Managing Users",
          duration: "2:00",
          embedUrl: "https://www.youtube.com/embed/VIDEO_COMING_SOON",
          description: "How to add team members and assign roles.",
        },
      },
    ],
    tips: [
      "Assign the Admin role only to users who need to manage configuration and other users.",
    ],
  },

  "/roles": {
    pageTitle: "Roles",
    summary: "Define custom permission sets that can be assigned to users.",
    sections: [
      {
        title: "Permissions",
        content:
          "Permissions are grouped by module: Leads, Deals, Loans, Funds, Investors, Reports, Users, and Configuration. Each module has Read, Write, and Delete permissions that can be toggled independently.",
      },
      {
        title: "Assigning Roles",
        content:
          "Assign a custom role to a user from the Users page. A user can have one system role and one custom role simultaneously.",
      },
    ],
    tips: [
      "Create a 'Loan Officer' custom role with full Leads/Deals/Loans access but no Users or Configuration access.",
    ],
  },

  "/collections": {
    pageTitle: "Collections",
    summary: "Manage delinquent borrower accounts — track promises to pay, send notices, and escalate to legal action.",
    sections: [
      {
        title: "Collections Dashboard",
        content:
          "The Collections page shows all loans with overdue payments. Each row displays the borrower name, loan number, days past due (DPD), outstanding balance, and the last contact date. Loans are colour-coded: yellow (1–30 DPD), orange (31–60 DPD), red (60+ DPD).",
      },
      {
        title: "Creating a Collection Case",
        content:
          "Click 'New Case' on a delinquent loan to open a collection case. Set the priority (Low / Medium / High / Critical), assign a collector, and add initial notes. The case is linked to the loan and appears in the collector's queue.",
      },
      {
        title: "Promise to Pay (PTP)",
        content:
          "Inside a collection case, click 'Add PTP' to record a borrower's commitment to pay by a specific date. The system tracks whether the PTP was kept or broken. Broken PTPs automatically escalate the case priority.",
      },
      {
        title: "Sending Notices",
        content:
          "Use the 'Send Notice' button to generate and send a formal demand letter or notice of default. Select the notice type (Demand Letter, Notice of Default, Intent to Foreclose), preview the document, and send via email or mark as mailed.",
      },
      {
        title: "Escalation & Legal",
        content:
          "When a case reaches Critical priority or 90+ DPD, use 'Escalate to Legal' to flag the account for attorney referral. Add the attorney's contact details and any relevant case notes. Legal cases are tracked separately in the escalated view.",
      },
    ],
    tips: [
      "Set up automated delinquency reminders in Automation to notify borrowers before a case is created.",
      "Always log every borrower contact in the case notes — this creates an audit trail for legal proceedings.",
      "Use the PTP feature rather than informal notes — broken PTPs trigger automatic escalation.",
    ],
  },
  "/documents": {
    pageTitle: "Documents",
    summary: "Centralised document repository — upload, organise, and track all deal and loan documents.",
    sections: [
      {
        title: "Document Library",
        content:
          "The Documents page shows all uploaded files across all deals and loans. Filter by deal, loan, document type, or upload date. Use the search bar to find documents by file name or borrower name.",
      },
      {
        title: "Uploading Documents",
        content:
          "Click 'Upload' to add a new document. Select the associated deal or loan, choose the document type (e.g., Appraisal, Title Report, Insurance, Signed Note), and drag-and-drop or browse for the file. Supported formats: PDF, DOCX, XLSX, JPG, PNG.",
      },
      {
        title: "Document Checklists",
        content:
          "Each deal has a document checklist defined by its product template. The checklist shows required documents, their status (Pending / Uploaded / Approved / Rejected), and who uploaded them. Green checkmarks indicate all required documents are received.",
      },
      {
        title: "E-Sign Integration",
        content:
          "For documents requiring signatures, click 'Send for E-Sign' to create a DocuSign envelope. Select the signers (borrower, guarantor, lender), add the document, and send. Track envelope status (Sent / Delivered / Completed / Declined) from the deal's E-Sign tab.",
      },
      {
        title: "Document Templates",
        content:
          "Go to Settings → Doc Templates to manage reusable document templates. Templates can be configured per product type and are auto-seeded into the deal checklist when a deal is created.",
      },
    ],
    tips: [
      "Use consistent naming conventions for uploaded files — include the loan number and document type (e.g., LN-2024-0101-Appraisal.pdf).",
      "Approved documents cannot be deleted — only Super Admins can remove approved files.",
      "Set up e-sign templates in DocuSign for your most common documents to speed up the closing process.",
    ],
  },
  "/credit-decisioning": {
    pageTitle: "Credit Decisioning",
    summary: "AI-assisted underwriting — run automated credit analysis and generate decision memos for deals.",
    sections: [
      {
        title: "Running a Credit Analysis",
        content:
          "Select a deal in the Underwriting stage and click 'Run Analysis'. The system evaluates LTV, DSCR, credit score, property type, loan term, and borrower experience against your product eligibility rules. Results are returned within 30 seconds.",
      },
      {
        title: "Scorecard & Rule Breakdown",
        content:
          "After running an analysis, the scorecard panel shows a total score (0–100) and a colour-coded breakdown of every rule evaluated: green (pass), amber (warning — within tolerance), and red (fail / hard stop). Each rule shows the actual value versus the configured threshold, so underwriters can see exactly why a deal passed or failed each criterion.",
      },
      {
        title: "Hard Stops & Declines",
        content:
          "A hard stop is a rule that cannot be overridden — if any hard-stop rule fails, the deal is automatically declined regardless of the overall score. Hard stops are configured per product in Tenant Config → Products → Eligibility Rules. Common hard stops include maximum LTV, minimum credit score, and prohibited property types.",
      },
      {
        title: "Decision Outcomes",
        content:
          "The analysis returns one of four outcomes: Approve (all criteria met), Conditional Approve (minor exceptions requiring conditions), Refer (borderline — requires manual review), or Decline (hard stop — one or more criteria failed). Each outcome includes a detailed rationale.",
      },
      {
        title: "Conditions & Exceptions",
        content:
          "For Conditional Approve outcomes, the system lists the specific conditions that must be satisfied before funding. Click 'Add to Deal' to automatically create these as deal conditions. Exceptions can be approved by a manager with a written justification.",
      },
      {
        title: "AI Assistant",
        content:
          "Use the AI chat panel on the Credit Decisioning page to ask questions about any deal's scorecard results. For example: 'Why did this deal fail the DSCR rule?', 'What LTV threshold applies to this product?', or 'What conditions would make this deal approvable?'. The AI has full context of the deal, the scorecard results, and your configured rules.",
      },
      {
        title: "Decision Memo",
        content:
          "Click 'Generate Memo' to produce a formatted credit decision memo in PDF format. The memo includes the deal summary, property details, borrower profile, LTV/DSCR analysis, risk factors, and the final decision with rationale. This can be attached to the deal file.",
      },
    ],
    tips: [
      "Configure your eligibility rules in Tenant Config → Products before running analyses — the engine uses these rules to evaluate deals.",
      "Refer outcomes are not automatic declines — review the rationale and add exceptions if the deal has compensating factors.",
      "Decision memos are stored in the deal's document tab for audit trail purposes.",
      "Ask the AI assistant 'What would it take to approve this deal?' to get a concise list of the minimum changes needed.",
      "Hard stops are shown in red at the top of the scorecard — resolve these first before addressing amber warnings.",
    ],
  },
  "/workflow-builder": {
    pageTitle: "Workflow Builder",
    summary: "Build custom automation workflows with a visual drag-and-drop editor — triggers, conditions, and actions that run automatically when platform events occur.",
    sections: [
      {
        title: "Creating a Workflow",
        content:
          "Click 'New Workflow' and give it a name and description. Select a trigger event (e.g., Deal Stage Changed, Loan Payment Overdue, Lead Created). The workflow runs automatically whenever the trigger condition is met. Workflows can be paused and resumed at any time without losing their configuration.",
      },
      {
        title: "Triggers",
        content:
          "Available triggers: Deal Stage Changed, Loan Payment Posted, Loan Becomes Delinquent, Lead Created, Document Uploaded, Capital Call Issued, Investor Subscription Added, Borrower Portal Login, Payoff Request Submitted. Each trigger passes relevant data (deal ID, loan ID, borrower name, etc.) to downstream workflow steps as merge variables.",
      },
      {
        title: "Conditions",
        content:
          "Add conditions to filter when the workflow runs. For example: 'Only run if Deal.LoanAmount > 500000' or 'Only run if Loan.DaysPastDue >= 30'. Conditions use AND/OR logic and support all deal, loan, borrower, and investor fields. Conditions are evaluated before any actions run — if no condition matches, the workflow exits silently.",
      },
      {
        title: "Actions",
        content:
          "Available actions: Send Email, Send SMS, Create Task, Update Deal Stage, Send Notification, Generate Document, Create Collection Case, Post to Webhook, Assign Loan Officer. Chain multiple actions in sequence. Each action can use merge variables from the trigger (e.g., {{borrower.name}}, {{loan.balance}}, {{deal.stage}}) to personalise the output.",
      },
      {
        title: "Template Library",
        content:
          "Use the pre-built workflow templates to get started quickly: Delinquency Reminder (auto-email at 5, 15, and 30 days past due), Stage Change Notification (notify the assigned LO when a deal moves stages), Maturity Alert (email the team 30 days before a loan matures), and Capital Call Follow-Up (remind investors of unpaid capital calls). Clone any template and customise it for your process.",
      },
      {
        title: "Execution History & Run Log",
        content:
          "Every workflow execution is logged with a timestamp, trigger payload, condition evaluation result, and the outcome of each action (Success / Failed / Skipped). Open the Run Log from the workflow detail page to debug why an action did or did not fire. Failed runs are highlighted in red with the error message from the downstream service.",
      },
      {
        title: "Error Handling & Retries",
        content:
          "If an action fails (e.g., email delivery error, webhook timeout), the platform retries up to 3 times with exponential backoff (1 min, 5 min, 15 min). After 3 failures the run is marked 'Failed' and the workflow owner receives an in-app notification. Webhook actions include an HMAC signature header so receiving systems can verify authenticity.",
      },
    ],
    tips: [
      "Start with the pre-built workflow templates (Delinquency Reminder, Stage Change Notification) and customise them rather than building from scratch.",
      "Always use 'Test Run' before activating — a misconfigured email action can send hundreds of messages to real borrowers.",
      "Use webhook actions to push events to external systems like Salesforce, HubSpot, or Zapier without writing custom code.",
      "Add a condition like 'Loan.Status = Active' to prevent workflows from firing on archived or closed records.",
      "Check the Execution History tab weekly to catch silent failures — a workflow may appear active but have been failing for days if no one monitors the run log.",
    ],
  },
  "/integrations": {
    pageTitle: "Integrations",
    summary: "Connect LendAutomate to external services — DocuSign, credit bureaus, accounting, and more. All credentials are AES-256 encrypted at rest.",
    sections: [
      {
        title: "Available Integrations",
        content:
          "Current integrations: DocuSign (e-signatures), Experian/Equifax (credit pulls), Plaid (bank verification), QuickBooks (accounting sync), Salesforce (CRM sync), Zapier (custom automation), Twilio (SMS), and SendGrid (email delivery). Each integration has its own configuration panel with a status badge.",
      },
      {
        title: "Connecting an Integration",
        content:
          "Click the integration card and enter the required credentials (API key, OAuth token, or account ID). Click 'Test Connection' to verify the credentials work in real time — the button shows a spinner while testing and returns a green 'Connected' or red 'Failed' badge. Once connected, the integration status shows 'Active' with a green badge in the catalog.",
      },
      {
        title: "Masked API Key Display",
        content:
          "For security, stored API keys and secrets are never shown in full after saving. The field displays only the last 4 characters (e.g., ****a1b2). To update a credential, click the edit icon and enter the new value — the old value is overwritten and cannot be recovered. Store your credentials securely in a password manager before saving them here.",
      },
      {
        title: "DocuSign Setup",
        content:
          "Enter your DocuSign Integration Key, Secret Key, and Account ID. Use the Sandbox toggle for testing. Once connected, the 'Send for E-Sign' button on deal documents will route envelopes through your DocuSign account. The E-Sign Queue page shows all envelope statuses in real time.",
      },
      {
        title: "Webhook Endpoints",
        content:
          "Configure outbound webhooks to push platform events to external systems. Enter the endpoint URL and select which events to send (deal stage changes, loan payments, investor subscriptions). The platform signs each payload with an HMAC signature for security.",
      },
      {
        title: "Webhook Event Log",
        content:
          "Every outbound webhook delivery is logged with the event type, target URL, HTTP status code, response body, and delivery timestamp. Open the Event Log tab on any integration card to review the last 100 deliveries. Failed deliveries (non-2xx responses) are highlighted in red. Use the CSV Export button to download the full delivery history for compliance audits.",
      },
    ],
    tips: [
      "Always use sandbox/test credentials first before connecting production accounts — a misconfigured DocuSign key will block all e-sign workflows.",
      "Webhook payloads are retried up to 3 times on failure with exponential backoff (1 min, 5 min, 15 min).",
      "Use the CSV export on the webhook event log to provide delivery evidence during compliance reviews.",
      "If a test connection fails, check that your IP is whitelisted in the external service's API settings — many providers restrict access by IP.",
    ],
  },
  "/tax-forms": {
    pageTitle: "Tax Forms",
    summary: "Generate and manage annual tax documents for borrowers and investors — 1098, 1099-INT, Canadian T5, and K-1 forms.",
    sections: [
      {
        title: "Year Filter & Navigation",
        content:
          "Use the Year selector at the top of the page to switch between tax years. The page defaults to the current calendar year. All form counts, totals, and generation buttons update automatically when you change the year. You can generate and distribute forms for multiple years independently.",
      },
      {
        title: "1098 Mortgage Interest Forms (US)",
        content:
          "1098 forms are generated for borrowers who paid $600 or more in mortgage interest during the tax year. The form reports total interest paid, points paid, and the outstanding loan principal. Click 'Batch Generate 1098s' to create forms for all qualifying borrowers in one step. Download individually or bulk-export as a ZIP file.",
      },
      {
        title: "1099-INT Interest Income Forms (US)",
        content:
          "1099-INT forms are generated for investors who received $10 or more in interest income during the tax year. The form includes the investor's name, TIN, and total interest paid. Use the year filter to select the reporting period, then click 'Generate' to produce all qualifying forms.",
      },
      {
        title: "T5 Statement of Investment Income (Canada)",
        content:
          "For Canadian operations, T5 slips are generated for investors who received investment income during the tax year. Click 'Batch Generate T5s' to produce all qualifying T5 slips. The form reports actual amounts paid in boxes 13 (interest from Canadian sources), 24 (foreign income), and 25 (foreign tax paid).",
      },
      {
        title: "Loan Detail Tax Summary Widget",
        content:
          "On any individual loan's detail page, open the 'Tax' tab to see a year-by-year tax summary for that loan. The widget shows total interest paid, principal paid, and which forms have been generated for each year. Use the year selector on the widget to compare across years without leaving the loan record.",
      },
      {
        title: "Batch Generation & Distribution",
        content:
          "Use 'Batch Generate' buttons to create all qualifying forms for a selected year in one operation. Once generated, click 'Send to Investors' or 'Send to Borrowers' to email forms directly to each recipient's registered address. Forms are also available in the Borrower Portal and Investor Portal for self-service download. Track delivery status (Sent / Downloaded / Not Sent) from the distribution log.",
      },
    ],
    tips: [
      "Verify all borrower and investor TINs (SSN/EIN) are on file before generating forms — missing TINs trigger IRS backup withholding requirements.",
      "Generate forms in January for the prior tax year to give recipients time before the April filing deadline.",
      "K-1 forms require the fund's final annual financials — ensure all distributions are recorded before generating.",
      "Use the Loan Detail Tax tab to quickly verify a specific borrower's interest total before generating their 1098 — it catches data entry errors early.",
    ],
  },
  "/hmda": {
    pageTitle: "HMDA / LAR Data Collection",
    summary: "Collect, review, and export Loan Application Register (LAR) data to meet CFPB Regulation C HMDA reporting requirements.",
    sections: [
      {
        title: "What is HMDA?",
        content:
          "The Home Mortgage Disclosure Act (HMDA) requires covered financial institutions to collect and report data about mortgage applications and originations. The Loan Application Register (LAR) is the annual file submitted to the CFPB's HMDA Filing Platform by March 1 each year for the prior calendar year.",
      },
      {
        title: "Creating a LAR Record",
        content:
          "Click 'New Record' to open the multi-section data entry form. The form is divided into six tabs: Loan Info (action taken, purpose, amount), Property (address, census tract, value), Applicant (demographics, income, credit score), Pricing (rate, spread, DTI, CLTV), Features (balloon, IO, denial reasons), and Origination (NMLS ID, AUS system). Required fields are marked with an asterisk. Save as Draft to return later.",
      },
      {
        title: "Completeness Score",
        content:
          "Each record displays a completeness percentage (0-100%). Green (>=90%) means the record is ready to submit. Amber (60-89%) means key optional fields are missing. Red (<60%) means required fields are incomplete. The score is calculated from 20 key LAR fields. Aim for 100% before submitting.",
      },
      {
        title: "Submitting Records",
        content:
          "Once a draft record is complete, click the blue 'Submit' icon (paper plane) in the Actions column to mark it as Submitted. Submitted records are included in the LAR export. You cannot edit a submitted record — delete and recreate if corrections are needed.",
      },
      {
        title: "Exporting the LAR File",
        content:
          "Click 'Export LAR' to generate an FFIEC pipe-delimited LAR text file for the selected filing year. Choose 'Submitted Only' to export only records marked as Submitted, or 'All Records' to include drafts. The file is formatted for direct upload to the CFPB HMDA Filing Platform (ffiec.cfpb.gov). Exported records are automatically marked as 'Exported'.",
      },
      {
        title: "Census Tract Lookup",
        content:
          "The Census Tract field requires the 11-digit FIPS code (state + county + tract). Use the CFPB's free geocoding tool at ffiec.cfpb.gov/geocode to look up the correct tract for a property address. Enter the result in the Census Tract field on the Property tab.",
      },
    ],
    tips: [
      "Institutions that originated fewer than 25 closed-end mortgage loans or fewer than 100 open-end lines of credit in each of the two preceding calendar years are exempt from HMDA reporting.",
      "The ULI (Universal Loan Identifier) must be unique across all loans reported by your institution. Use your LEI + a unique loan identifier + a check digit.",
      "Denial reasons are required when action taken is 'Denied'. Select up to 4 reasons from the standardised list.",
      "Submit your LAR to the HMDA Filing Platform by March 1 to avoid civil money penalties.",
    ],
  },
  "/drip-campaigns": {
    pageTitle: "Drip Campaign Builder",
    summary: "Build multi-step automated outreach sequences with A/B subject lines and stop-on-reply logic to nurture leads and borrowers.",
    sections: [
      {
        title: "What is a Drip Campaign?",
        content:
          "A drip campaign is a sequence of pre-written messages (email, SMS, or in-app notifications) sent to a contact over time based on a trigger event — such as a deal moving to a new stage or a loan being funded. Each step has a configurable delay so messages arrive at the right moment in the borrower journey.",
      },
      {
        title: "Creating a Campaign",
        content:
          "Click 'New Campaign', choose a trigger type (e.g. Deal Stage Change or Loan Funded), set your stop conditions, and save. The campaign starts in Draft status — you can build all your steps before activating it. Once activated, new enrollments will begin flowing through the sequence automatically.",
      },
      {
        title: "Building the Step Sequence",
        content:
          "Open a campaign and go to the 'Sequence Steps' tab. Add steps with the '+' button. Each step specifies the channel (Email, SMS, or In-App), the delay from the previous step (days + hours), and the message content. For email steps you can optionally add a Variant B subject line and body to run an A/B test.",
      },
      {
        title: "Stop Conditions",
        content:
          "'Stop on Reply' halts the sequence as soon as the recipient replies to any message in the campaign, preventing over-messaging. 'Stop on Conversion' stops the sequence when the underlying entity reaches a converted state. Both are enabled by default.",
      },
      {
        title: "Manual Enrollment",
        content:
          "For campaigns with the 'Manual Enrollment' trigger, open the campaign detail, go to the Enrollments tab, and click 'Enroll'. Specify the entity type (Deal, Loan, or Contact) and the entity ID. You can stop any active enrollment from the same tab.",
      },
    ],
    tips: [
      "Keep SMS steps under 160 characters to avoid multi-part messages and higher Twilio costs.",
      "Use a 1-3 day delay on the first step so the message arrives after the borrower has had time to process the trigger event.",
      "A/B test subject lines on your highest-volume campaigns first — even a 5% lift in open rate compounds over hundreds of enrollments.",
    ],
  },
  "/payment-vault": {
    pageTitle: "Payment Vault",
    summary: "PCI-compliant tokenised payment method storage. Save borrower cards and bank accounts via Stripe — raw card data never touches your servers.",
    sections: [
      {
        title: "What is the Payment Vault?",
        content:
          "The Payment Vault stores Stripe PaymentMethod tokens — not raw card numbers. When a lender adds a borrower\u2019s card, the card details go directly from the browser to Stripe\u2019s servers via Stripe Elements. Only a token (e.g. pm_xxx) and a display label (e.g. Visa \u2022\u2022\u2022\u20224242) are stored in the platform database. This architecture satisfies PCI DSS SAQ A requirements.",
      },
      {
        title: "Adding a Payment Method",
        content:
          "Click \u2018Add Payment Method\u2019, enter the borrower\u2019s name and email (used to create or match a Stripe Customer), optionally link a Deal ID, then click \u2018Continue to Card Entry\u2019. The Stripe Elements card form appears \u2014 enter the card number, expiry, and CVC. Click \u2018Save Card\u2019 to tokenise and vault the method. The first method added for a deal is automatically set as the default.",
      },
      {
        title: "Charging a Vaulted Method",
        content:
          "Click the \u2018Charge\u2019 button on any vaulted method, enter the amount in USD (minimum $0.50) and an optional description, then click \u2018Charge\u2019. The platform creates a Stripe PaymentIntent and confirms it off-session immediately. The PaymentIntent ID is shown in the success toast for reconciliation.",
      },
      {
        title: "Managing Methods",
        content:
          "Use \u2018Set Default\u2019 to mark a method as the primary payment method for a deal. Use the trash icon to remove a method \u2014 this detaches it from the Stripe Customer and deletes the local record. Detached methods cannot be recharged.",
      },
    ],
    tips: [
      "Use the Deal ID filter to view only the payment methods linked to a specific deal.",
      "Test card number: 4242 4242 4242 4242 (any future expiry, any CVC) \u2014 works in Stripe test mode.",
      "To go live, claim your Stripe sandbox at the link in Settings \u2192 Payment, then swap in live keys after Stripe KYC verification.",
    ],
  },
  "/investor-portal": {
    pageTitle: "Investor Portal",
    summary: "The investor-facing portal \u2014 manage investor access, view their portfolio, and handle communications.",
    sections: [
      {
        title: "Investor Access",
        content:
          "Investors access the portal via a secure login link sent to their registered email. From the admin side, you can view what each investor sees: their fund subscriptions, capital call history, distribution history, and tax documents.",
      },
      {
        title: "Portfolio View",
        content:
          "The investor portal shows each investor's total committed capital, current NAV, total distributions received, and IRR. Individual fund cards show the fund name, their subscription amount, current period performance, and capital call status.",
      },
      {
        title: "Capital Call Notifications",
        content:
          "When a capital call is issued, investors receive an email notification with the call amount, due date, and payment instructions. The portal shows the call status (Pending / Partially Funded / Fully Funded) and allows investors to confirm their funding intent.",
      },
      {
        title: "Document Access",
        content:
          "Investors can download their subscription agreements, capital call notices, distribution statements, and tax forms (1099-INT, K-1) directly from the portal. Documents are organised by fund and year.",
      },
    ],
    tips: [
      "Send a welcome email with portal access instructions when onboarding new investors.",
      "Investors can only see their own data — the portal enforces strict data isolation per investor.",
      "Use the Investor Portal preview (Admin → Investors → View Portal) to see exactly what an investor sees before sending them access.",
    ],
  },
  "/brokers": {
    pageTitle: "Broker Management",
    summary: "Manage your broker network — onboard brokers, track commissions, review portal submissions, monitor performance, and control portal access.",
    sections: [
      {
        title: "Adding a Broker",
        content:
          "Click '+ New Broker' to register a broker. Enter their name, email, phone, NMLS ID, and state/province. Optionally link them to a brokerage. Set their default fee type (Flat, Percent, or Points) and fee value — this is used as the default when assigning them to a deal.",
      },
      {
        title: "Assigning a Broker to a Deal",
        content:
          "On the Deal Create or Deal Edit form, use the 'Broker' dropdown to assign a broker at origination. The broker's default fee is pre-filled but can be overridden. Only one broker can be assigned per deal.",
      },
      {
        title: "Commission Ledger",
        content:
          "Open a broker's detail page and click the 'Commissions' tab to view all commissions linked to that broker. The monthly bar chart shows paid vs pending commissions over the last 12 months. Use the 'Record Commission' button to manually log a commission payment. Commissions can be filtered by date range and exported to CSV for accounting.",
      },
      {
        title: "Submission Queue",
        content:
          "The 'Submissions' tab on a broker's detail page shows all deals submitted by that broker through the Broker Portal. The submission queue lists each deal with its current status: Draft, Submitted, Under Review, Approved, Declined, or Converted. Use the Review dropdown to update the status. When you set a submission to 'Converted', a new Deal is automatically created and pre-populated with the borrower and loan details. The broker receives an email notification when the status changes.",
      },
      {
        title: "Magic-Link Portal Access",
        content:
          "Brokers access their portal at /broker-portal via a magic link — no password required. To send or resend a magic link, open the broker's detail page and click 'Send Portal Invite'. The link is valid for 24 hours. You can deactivate a broker's portal access at any time by toggling the 'Portal Active' switch on their profile, which immediately revokes their session.",
      },
      {
        title: "Broker Performance Metrics",
        content:
          "The broker list view shows each broker's total deal volume, funded amount, and conversion rate. Click a broker's name to open their detail page and view a full performance breakdown including average loan size, time-to-close, and leaderboard ranking. Use the date range filter to compare performance across different periods.",
      },
      {
        title: "Managing Broker Access",
        content:
          "To suspend a broker's portal access, open their profile and toggle 'Portal Active' to off — this immediately revokes their session without deleting their account or history. To re-enable access, toggle it back on and resend the magic link. Deactivated brokers cannot log in or submit new deals but their historical submissions and commissions remain intact.",
      },
    ],
    tips: [
      "Set a broker's default fee type and value when creating them — it saves time when assigning them to deals.",
      "Use the Submission Queue to review broker-submitted deals before converting them to official pipeline deals.",
      "The Commission Ledger bar chart gives management a quick view of broker cost trends over the last 12 months.",
      "Use the Performance Metrics view to identify your top brokers by volume and reward them with priority processing.",
    ],
  },
  "/broker-portal": {
    pageTitle: "Broker Portal",
    summary: "The broker-facing portal — submit deals, view commissions, track rankings, manage your profile, and stay updated on submission statuses.",
    sections: [
      {
        title: "Magic-Link Login",
        content:
          "Visit /broker-portal/login and enter your registered email address. A magic link will be sent to your inbox — click it to log in instantly. No password is required. Sessions last 24 hours; you will receive a reminder email before your session expires. If you do not receive the link within 2 minutes, check your spam folder or contact your lender to resend the invite.",
      },
      {
        title: "Submitting a Deal",
        content:
          "Click 'Submit a Deal' on the Dashboard or My Deals tab. The 3-step wizard collects: (1) Borrower information — name, email, phone, credit score; (2) Property and loan details — address, property type, loan amount, LTV, purpose, product type; (3) Review and submit. You can save a draft at any step and return to it later.",
      },
      {
        title: "Submission Queue (My Deals)",
        content:
          "The 'My Deals' tab is your submission queue — it shows all your submitted deals with their current status: Draft, Submitted, Under Review, Approved, Declined, or Converted. Click any deal to view the full detail and any lender notes. You will receive an email notification whenever a lender updates the deal status.",
      },
      {
        title: "Commission Statements",
        content:
          "The 'Commissions' tab shows your full commission history with paid and pending totals. Use the From/To date pickers to filter by date range, then click 'Statement' to download a print-ready commission statement PDF. Use your browser's Print function (Ctrl+P / Cmd+P) to save it as a PDF for your records.",
      },
      {
        title: "Leaderboard",
        content:
          "The Leaderboard tab shows broker rankings by total deal volume. Switch between YTD, MTD, and All-Time views. Your own rank is highlighted. Rankings update in real time as deals are processed.",
      },
      {
        title: "Profile and Notification Preferences",
        content:
          "Click your name in the top-right corner to open your profile settings. Update your contact information, NMLS ID, and notification preferences. You can choose to receive email notifications for status changes, new comments, and commission payments. Changes take effect immediately.",
      },
      {
        title: "Draft Auto-Save",
        content:
          "The submission wizard auto-saves your progress at each step. If you close the browser or navigate away, your draft is preserved and will appear in the My Deals tab with a 'Draft' status. Return to it at any time to continue where you left off. Drafts do not expire.",
      },
    ],
    tips: [
      "Save drafts as you go — the wizard auto-saves your progress so you can return to incomplete submissions.",
      "Check the Commissions tab regularly to track pending payments and download commission statement PDFs for your records.",
      "The leaderboard resets at the start of each month for MTD rankings.",
      "Set your notification preferences in your profile to get instant email alerts when a lender reviews your submission.",
    ],
  },
  "/tenants": {
    pageTitle: "Tenant Configuration",
    summary: "Configure your lending platform — products, fees, eligibility rules, notifications, and branding.",
    videos: [
      {
        title: "Tenant Configuration Overview",
        duration: "6:10",
        embedUrl: "https://www.youtube.com/embed/VIDEO_COMING_SOON",
        description: "Full walkthrough of all configuration tabs and settings.",
      },
    ],
    sections: [
      {
        title: "Custom Products",
        content:
          "Click 'New Product' to define a custom loan product. Set the name, code, category, rate range, term range, LTV limit, and fee defaults. Use the Templates button to define the document checklist and conditions that are automatically created when a deal uses this product.",
        video: {
          title: "Creating a Custom Loan Product",
          duration: "3:20",
          embedUrl: "https://www.youtube.com/embed/VIDEO_COMING_SOON",
          description: "From product creation to setting templates and eligibility rules.",
        },
      },
      {
        title: "Document & Condition Templates",
        content:
          "In the Templates dialog, add documents and conditions that are auto-seeded when a deal is created. Drag the grip handle to reorder. Import from CSV with an optional Sort Order column.",
        video: {
          title: "Setting Up Document Templates",
          duration: "2:45",
          embedUrl: "https://www.youtube.com/embed/VIDEO_COMING_SOON",
          description: "How to build a document checklist and import from CSV.",
        },
      },
      {
        title: "Eligibility Rules",
        content:
          "Click the Eligibility button on a product card to set per-product underwriting limits: maximum LTV, minimum credit score, loan amount range, minimum DSCR, maximum term, and insurance requirements.",
      },
      {
        title: "Fee Defaults",
        content:
          "Click the Fee Defaults button on a product card to define default fees that are automatically seeded into the Fees section when a deal is created with this product.",
      },
      {
        title: "Billing Tab — Subscription Plans",
        content:
          "The Billing tab shows your current subscription plan and lets you upgrade or downgrade to a different tier. The three available tiers are Originate ($299/mo), Lend ($599/mo), and Fund ($999/mo). Your current plan is highlighted. Click any other plan card to select it, then confirm the change. Upgrading immediately unlocks the new tier's modules and, if Stripe billing is wired by your platform administrator, updates your Stripe subscription in real time with prorated charges applied to your next invoice. Downgrading locks the modules not included in the lower tier.",
      },
      {
        title: "Billing Tab — Plan Change Confirmation",
        content:
          "After confirming a plan change, a toast notification confirms the outcome. If Stripe billing is wired, the toast reads 'Billing updated in Stripe. Prorated charges will appear on your next invoice.' If Stripe billing is not yet configured by your administrator, the toast reads 'Stripe billing could not be updated automatically — contact your administrator to update billing.' The local plan change always takes effect immediately regardless of Stripe sync status.",
      },
      {
        title: "Billing Tab — Add-on Subscriptions",
        content:
          "The Add-on Subscriptions section shows all active add-on modules (AI Credit, SMS Automation, Compliance Pack, White Label). Each add-on has its own billing cycle managed through Stripe. Click 'Stripe Billing Portal' to open the Stripe customer portal where you can manage payment methods, download invoices, and cancel add-on subscriptions.",
      },
    ],
    tips: [
      "Set up your custom products before creating any deals — this ensures the right templates and fees are seeded automatically.",
      "The per-product eligibility rules override the tenant-wide rules for deals using that product.",
      "After a plan upgrade, check the Billing tab to confirm the new plan is shown as 'Current Plan' before using the newly unlocked features.",
      "Contact your platform administrator if the plan change toast shows a Stripe billing warning — they need to wire the Stripe Price ID for your plan.",
    ],
  },

  "/borrower-portal-settings": {
    pageTitle: "Borrower Portal Settings",
    summary: "Configure the borrower-facing self-service portal — enable/disable access, set up OTP delivery, customise branding, and test SMS notifications.",
    sections: [
      {
        title: "Enable or Disable the Portal",
        content:
          "Use the 'Portal Enabled' toggle at the top of this page to turn the borrower portal on or off for your tenant. When disabled, borrowers who visit the portal URL will see a maintenance message instead of the login page. This is useful during initial setup or when you need to temporarily restrict access.",
      },
      {
        title: "OTP Configuration",
        content:
          "The portal uses One-Time Password (OTP) authentication — no passwords for borrowers to manage. Configure the OTP expiry window (default 10 minutes), the maximum number of attempts before lockout, and the lockout duration. You can choose to deliver OTPs by email only, or enable SMS delivery via Twilio for borrowers who prefer text messages. Enter your Twilio Account SID, Auth Token, and sender phone number in the SMS section to activate SMS OTPs.",
      },
      {
        title: "SMS Test-Send",
        content:
          "After entering your Twilio credentials, use the 'Send Test SMS' button to verify the integration before enabling it for borrowers. Enter a test phone number (including country code) and click Send — you should receive a test OTP within a few seconds. If the test fails, check your Twilio credentials and ensure the sender number is SMS-capable.",
      },
      {
        title: "Portal Branding",
        content:
          "Customise the portal to match your company identity. Upload your company logo (PNG or SVG, max 2 MB), set a primary brand colour using the colour picker, and write a welcome message that borrowers see on the login page. Changes are reflected immediately on the live portal — no republishing required. For a fully white-label experience, configure a custom domain in the Domain Settings section.",
      },
      {
        title: "Custom Domain",
        content:
          "By default, the borrower portal is accessible at your platform subdomain (e.g., yourfirm.manus.space/borrower-portal). To use a custom domain (e.g., portal.yourfirm.com), add a CNAME record pointing to the platform and enter the domain here. The platform will verify the DNS record and issue an SSL certificate automatically. A warning badge appears if the DNS record is later removed.",
      },
      {
        title: "Borrower Access Log",
        content:
          "Every portal login is recorded in the Borrower Access Log (accessible from Loans → Borrower Access Log). The log shows the borrower's name, login timestamp, IP address, OTP delivery method (email or SMS), and whether the login succeeded or failed. Use this for fraud monitoring and compliance audits.",
      },
    ],
    tips: [
      "Always send a test SMS before enabling SMS OTP delivery — Twilio credentials are easy to mistype.",
      "Set the OTP lockout duration to at least 15 minutes to deter brute-force attempts.",
      "Upload a square logo (1:1 aspect ratio) for the best display on the portal login page.",
      "Share the portal URL with borrowers in your loan closing email — it is the fastest way to onboard them to self-service.",
    ],
  },


  "/copilot-search": {
    pageTitle: "Copilot AI Search",
    summary: "Ask natural-language questions about your portfolio — Copilot searches across loans, deals, borrowers, documents, and notes to surface the most relevant answers instantly.",
    sections: [
      {
        title: "How to Search",
        content:
          "Type any question in plain English into the search bar at the top of any page or on the Copilot Search page directly. Examples: 'Show me all loans maturing in the next 30 days', 'Which deals are in underwriting for borrower John Smith?', 'Find all documents uploaded last week'. Press Enter or click the search icon to run the query.",
      },
      {
        title: "Understanding Results",
        content:
          "Results are grouped by entity type — Loans, Deals, Borrowers, Documents, and Notes. Each result card shows the most relevant fields and a relevance score. Click any result to navigate directly to that record.",
      },
      {
        title: "Search Filters",
        content:
          "Use the filter chips below the search bar to narrow results by entity type, date range, or status. Filters are cumulative — you can combine multiple filters to drill down further.",
      },
      {
        title: "AI-Powered Summaries",
        content:
          "For complex queries, Copilot generates a natural-language summary above the results list. This summary synthesises the top results and highlights key patterns — useful for portfolio reviews and quick status checks.",
      },
      {
        title: "Search History",
        content:
          "Your recent searches are saved and accessible from the search bar dropdown. Click any past query to re-run it. Admins can view aggregate search analytics under Super Admin → Copilot Audit Log.",
      },
    ],
    tips: [
      "Use the Ask AI bar in the header on any page — it will navigate to Copilot Search with your query pre-filled.",
      "Phrase queries as questions for best results: 'Which loans are past due?' works better than 'past due loans'.",
      "Combine entity types in one query: 'Show deals and loans for borrower Jane Doe' returns both.",
      "Copilot respects your role permissions — you only see records you have access to.",
    ],
  },
  "/super-admin/subscriptions": {
    pageTitle: "Subscriptions & Billing",
    summary: "Manage subscription plans, pricing tiers, Stripe billing sync, module feature flags, and tenant subscription renewals from one central location.",
    sections: [
      {
        title: "Plans Tab",
        content:
          "The Plans tab lists all subscription tiers defined in the platform. Each plan card shows the plan name, code, pricing, resource limits (users, loans, funds, storage), and included features. Click the pencil icon on any plan to edit its name, pricing, limits, and feature list. Use the 'New Plan' button to create additional tiers. Plans with a Stripe Price ID configured show a green 'Billing wired' indicator with the truncated price ID (hover for the full ID). Plans without a Stripe Price ID show an amber 'No Stripe Price ID — billing not synced' warning.",
      },
      {
        title: "Wiring Stripe Billing Sync (Stripe Price ID)",
        content:
          "Each plan can be linked to a Stripe Price object so that tenant upgrades and downgrades automatically update the Stripe subscription in real time. To wire a plan: open the plan edit dialog (pencil icon on the plan card), then either (a) paste the Stripe Price ID (format: price_xxxx) directly into the 'Stripe Price ID' input field, or (b) click 'Fetch from Stripe' to open a searchable dropdown of all your active Stripe prices — click any row to auto-fill the field. Save the plan. From that point forward, any tenant that upgrades or downgrades to this plan will have their Stripe subscription updated immediately, with prorated charges applied to the next invoice for upgrades, and no proration for downgrades.",
      },
      {
        title: "Pricing Manager Tab",
        content:
          "The Pricing Manager provides a focused interface for editing plan economics and module defaults. Select a plan from the left panel to open its detail editor on the right. You can update monthly price, annual price, user/loan/fund/storage limits, and toggle the plan active or inactive — all changes auto-save on field blur. The Pricing Manager also shows the Stripe Price ID as a read-only reference field with a direct Stripe Dashboard link, so you can cross-check billing configuration without switching tabs.",
      },
      {
        title: "Module Defaults",
        content:
          "Each plan has a set of module defaults that control which features are enabled when a tenant is first assigned that plan. Toggle individual modules on or off in the Module Defaults grid. Dirty (unsaved) changes are highlighted in violet — click 'Save N changes' to persist them. Note: module defaults only affect new tenant assignments; existing tenants retain their current module settings until manually updated.",
      },
      {
        title: "Tenant Subscriptions Tab",
        content:
          "The Tenant Subscriptions tab lists every active and expired subscription across all tenants. Use the Renew button to extend a subscription by one billing cycle. For bulk renewals, select multiple rows using the checkboxes and click 'Bulk Renew'. Expiring subscriptions are highlighted in amber; expired ones in red.",
      },
      {
        title: "Deleting a Plan",
        content:
          "To delete a plan, open the Pricing Manager tab, select the plan, and click 'Delete Plan'. Plans with active tenant subscriptions cannot be deleted — you must first migrate those tenants to another plan or cancel their subscriptions.",
      },
    ],
    tips: [
      "Wire Stripe Price IDs to all active plans before going live — without them, tenant plan changes update the local database but do not charge or credit the tenant in Stripe.",
      "Use 'Fetch from Stripe' in the plan edit dialog to avoid copy-paste errors — it lists all active Stripe prices with their amounts and intervals directly from your Stripe account.",
      "The Pricing Manager tab shows the Stripe Price ID as a read-only reference — use it to quickly verify billing is wired without opening the edit dialog.",
      "Use the Pricing Manager tab for quick price changes — it auto-saves on field blur without needing a dialog.",
      "Module defaults are a template — individual tenants can always be overridden from the Tenant Detail page.",
      "Annual price is typically set to 10 months of the monthly price to incentivise annual billing.",
      "Deactivating a plan prevents new tenants from being assigned to it but does not affect existing subscribers.",
    ],
  },
  "/doc-templates": {
    pageTitle: "Document Templates",
    summary: "Create and manage reusable document templates that auto-populate with loan and borrower data for faster document generation.",
    sections: [
      {
        title: "Creating a Template",
        content:
          "Click 'New Template' to upload a Word (.docx) or PDF template. Use merge tags (e.g., {{borrower_name}}, {{loan_amount}}) in your template file to mark fields that will be auto-populated when the document is generated. The platform supports all standard loan, deal, and borrower fields as merge tags.",
      },
      {
        title: "Using Templates",
        content:
          "From any Deal or Loan detail page, go to the Documents tab and click 'Generate from Template'. Select the template, review the pre-populated fields, and click Generate. The completed document is saved to the deal's document list and can be sent for e-signature.",
      },
      {
        title: "Template Categories",
        content:
          "Organise templates by category (Commitment Letters, Loan Agreements, Disclosure Forms, etc.) using the Category field. Categories appear as filter tabs on the template library page for quick access.",
      },
    ],
    tips: [
      "Test templates with a sample deal before deploying to production to verify all merge tags populate correctly.",
      "Use conditional blocks in Word templates to show/hide sections based on loan type or deal stage.",
      "Templates are versioned — uploading a new file creates a new version while preserving the original.",
    ],
  },
  "/policy-builder": {
    pageTitle: "Policy Builder",
    summary: "Define credit and underwriting policies as structured rule sets that automatically evaluate deal eligibility and flag violations.",
    sections: [
      {
        title: "Creating a Policy",
        content:
          "Click 'New Policy' and give it a name and description. Add rules using the rule builder — each rule consists of a field (e.g., LTV, FICO, loan amount), an operator (greater than, less than, equals, etc.), and a threshold value. Rules can be grouped with AND/OR logic.",
      },
      {
        title: "Assigning Policies to Products",
        content:
          "Policies are assigned to loan products. Go to Settings → Loan Products, select a product, and assign one or more policies. When a deal is created for that product, the assigned policies are evaluated automatically.",
      },
      {
        title: "Eligibility Violations",
        content:
          "When a deal violates a policy rule, an amber banner appears on the Deal Detail page listing each violation. Underwriters can mark violations as 'Resolved' with a note, or escalate for exception approval.",
      },
    ],
    tips: [
      "Start with your most common rejection reasons and build policies around them first.",
      "Use the 'Test Policy' button to run a policy against historical deals before activating it.",
      "Policies can be set to 'Advisory' mode — violations are flagged but do not block stage advancement.",
    ],
  },
  "/prompt-library": {
    pageTitle: "Prompt Library",
    summary: "Manage the AI prompt templates used by Copilot and automated workflows to ensure consistent, accurate responses across your platform.",
    sections: [
      {
        title: "Viewing Prompts",
        content:
          "The Prompt Library lists all system and custom prompts. System prompts are built-in and cannot be deleted, but can be overridden with a custom version. Custom prompts are fully editable.",
      },
      {
        title: "Creating a Custom Prompt",
        content:
          "Click 'New Prompt' and select the prompt type (Copilot Search, Document Summary, Risk Assessment, etc.). Write the prompt text using the template editor. Use {{variable}} syntax for dynamic values that will be injected at runtime.",
      },
      {
        title: "Testing Prompts",
        content:
          "Use the 'Test' button next to any prompt to run it against sample data and preview the AI response. This helps you refine prompts before they go live.",
      },
    ],
    tips: [
      "Keep prompts concise and specific — shorter, focused prompts generally produce better AI responses.",
      "Include examples in your prompt text to guide the AI toward the format you expect.",
      "Version your prompts by duplicating before making major changes so you can roll back if needed.",
    ],
  },
  "/email-analytics": {
    pageTitle: "Email Analytics",
    summary: "Track email delivery, open rates, click rates, and bounce rates for all automated emails sent through the platform.",
    sections: [
      {
        title: "Metrics Overview",
        content:
          "The dashboard shows aggregate email metrics: total sent, delivered, opened, clicked, bounced, and unsubscribed. Use the date range picker to filter by time period.",
      },
      {
        title: "Per-Template Breakdown",
        content:
          "The table below the summary cards breaks down metrics by email template type (Payment Reminder, Maturity Notice, Welcome Email, etc.). Click any row to see individual send records.",
      },
      {
        title: "Bounce Management",
        content:
          "Bounced email addresses are automatically suppressed from future sends. Review the Bounces tab to identify and correct invalid email addresses in borrower or investor records.",
      },
    ],
    tips: [
      "Open rates below 20% may indicate subject line issues — try A/B testing subject lines in your email templates.",
      "High bounce rates on a specific template usually point to a data quality issue in that borrower segment.",
    ],
  },
  "/reminder-analytics": {
    pageTitle: "Reminder Analytics",
    summary: "Monitor the performance of automated payment reminders and maturity notices — track delivery, response rates, and payment outcomes.",
    sections: [
      {
        title: "Reminder Performance",
        content:
          "See how many reminders were sent, delivered, and resulted in on-time payments. The conversion rate shows the percentage of reminded borrowers who paid within 3 days of the reminder.",
      },
      {
        title: "Reminder Schedule",
        content:
          "Review and adjust the reminder schedule (e.g., 30 days before maturity, 7 days before payment due) from Settings → Automation. Changes take effect for the next scheduled run.",
      },
    ],
    tips: [
      "SMS reminders typically have 3-5x higher open rates than email — enable SMS in Settings → Automation if not already active.",
      "Segment reminder analytics by loan product to identify which product types have the highest late payment rates.",
    ],
  },
  "/fee-analytics": {
    pageTitle: "Fee Analytics",
    summary: "Analyse fee income across your portfolio — origination fees, late fees, extension fees, and other charges collected.",
    sections: [
      {
        title: "Fee Summary",
        content:
          "The summary cards show total fees collected in the selected period, broken down by fee type. The trend chart shows fee income over time.",
      },
      {
        title: "Fee Breakdown by Loan",
        content:
          "The table shows fees collected per loan. Filter by fee type, date range, or loan status to drill into specific segments.",
      },
      {
        title: "Waived Fees",
        content:
          "The Waived Fees tab shows all fees that were waived and by whom. Use this for audit and exception reporting.",
      },
    ],
    tips: [
      "Cross-reference fee analytics with the Audit Log to verify fee waivers were properly authorised.",
      "Export fee data to CSV for reconciliation with your accounting system.",
    ],
  },
  "/esign-queue": {
    pageTitle: "E-Sign Queue",
    summary: "Monitor all pending and completed e-signature envelopes across your portfolio — track signers, completion status, and expiry dates.",
    sections: [
      {
        title: "Queue Overview",
        content:
          "The queue lists all active envelopes sorted by urgency (expiring soonest first). Each row shows the envelope name, deal/loan reference, signers, status, and expiry date.",
      },
      {
        title: "Resending Envelopes",
        content:
          "Click 'Resend' on any pending envelope to send a new signing invitation to all outstanding signers. Use this when a signer reports not receiving the original email.",
      },
      {
        title: "Voiding Envelopes",
        content:
          "To cancel a signing request, click 'Void' and provide a reason. Voided envelopes cannot be re-activated — you will need to create a new envelope.",
      },
      {
        title: "Reminder Analytics Drill-Down",
        content:
          "The Reminder Analytics panel shows a bar chart of daily reminder events. Click any bar in the chart to drill down into that day's individual log entries — each row shows the envelope, signer, reminder type, and timestamp.",
      },
    ],
    tips: [
      "Set envelope expiry to 14 days for standard documents and 30 days for complex multi-party agreements.",
      "Use the Native E-Sign module for full envelope creation and template management.",
      "Completed envelopes are automatically saved to the deal's Documents tab.",
      "Click a bar in the Reminder Analytics chart to see daily events and drill down into individual reminder logs.",
    ],
  },
  "/native-esign": {
    pageTitle: "Native E-Sign",
    summary: "Create, send, and manage e-signature envelopes natively within the platform — no third-party e-sign service required.",
    sections: [
      {
        title: "Creating an Envelope",
        content:
          "Click 'New Envelope' to start the envelope wizard. Upload the document(s), add signers with their name and email, and place signature fields by dragging them onto the document preview. Set the signing order if multiple signers need to sign sequentially.",
      },
      {
        title: "Templates",
        content:
          "Save frequently used envelope configurations as templates. Go to Native E-Sign → Templates to manage your template library. Templates pre-populate signers, signature field positions, and document attachments.",
      },
      {
        title: "Signing Experience",
        content:
          "Signers receive an email with a secure link. They review the document, click each signature field, and apply their signature (drawn, typed, or uploaded). Completed envelopes are returned to the platform and saved automatically.",
      },
      {
        title: "Audit Trail",
        content:
          "Every envelope has a tamper-evident audit trail showing each signer's IP address, timestamp, and device. Download the certificate of completion from the envelope detail page.",
      },
    ],
    tips: [
      "Use templates for standard loan documents to reduce setup time from minutes to seconds.",
      "Enable SMS notifications for signers who prefer text reminders over email.",
      "The audit trail is legally admissible evidence of signing in most jurisdictions — download and archive it with the loan file.",
    ],
  },
  "/admin/metrics": {
    pageTitle: "Admin Metrics Dashboard",
    summary: "Platform-wide operational metrics for tenant administrators — monitor user activity, loan volumes, document throughput, and system health.",
    sections: [
      {
        title: "Activity Summary",
        content:
          "The top row shows key activity metrics for the selected period: active users, new deals, loans funded, documents uploaded, and e-sign completions.",
      },
      {
        title: "Trend Charts",
        content:
          "Line charts show weekly trends for the most important metrics. Use the period selector to compare current vs prior period performance.",
      },
      {
        title: "User Activity",
        content:
          "The User Activity table shows login frequency, last active date, and action counts per user. Use this to identify inactive users or unusually high activity that may warrant investigation.",
      },
    ],
    tips: [
      "Export metrics to CSV for monthly board reporting.",
      "Set up automated metric digest emails from Settings → Notifications to receive weekly summaries.",
    ],
  },
  "/admin/audit-logs": {
    pageTitle: "Admin Audit Logs",
    summary: "A complete, tamper-evident log of all user actions within your organisation — essential for compliance, security, and dispute resolution.",
    sections: [
      {
        title: "Searching Logs",
        content:
          "Use the search bar to filter by user, action type, entity (loan, deal, document, etc.), or date range. Combine multiple filters for precise queries.",
      },
      {
        title: "Log Entries",
        content:
          "Each log entry shows: timestamp, user, action (created, updated, deleted, viewed, exported), entity type and ID, and a diff of changed fields where applicable.",
      },
      {
        title: "Exporting Logs",
        content:
          "Click 'Export' to download the filtered log as CSV or PDF. Exports are themselves logged in the audit trail.",
      },
    ],
    tips: [
      "Run monthly audit log reviews as part of your compliance programme.",
      "Filter by 'deleted' actions to track any records that were removed and by whom.",
      "Audit logs are retained for 7 years and cannot be modified or deleted by any user.",
    ],
  },
  "/admin/compliance-reports": {
    pageTitle: "Compliance Reports",
    summary: "Generate regulatory and internal compliance reports — HMDA, fair lending analysis, portfolio concentration, and custom report templates.",
    sections: [
      {
        title: "Standard Reports",
        content:
          "Select from the library of pre-built compliance reports. Each report has a description, required date range, and optional filters. Click 'Generate' to produce the report as PDF or CSV.",
      },
      {
        title: "Scheduling Reports",
        content:
          "Use the Schedule tab to set up recurring report generation. Reports can be emailed to designated recipients automatically on a daily, weekly, monthly, or quarterly basis.",
      },
      {
        title: "Custom Reports",
        content:
          "The Custom Report builder allows you to select fields, apply filters, and define groupings for bespoke reporting needs. Save custom reports to the library for reuse.",
      },
    ],
    tips: [
      "Run HMDA reports quarterly rather than annually to catch data quality issues early.",
      "Use the fair lending analysis report to monitor for disparate impact across protected classes.",
    ],
  },
  "/notification-settings": {
    pageTitle: "Notification Settings",
    summary: "Configure which events trigger notifications, who receives them, and through which channels (email, SMS, in-app).",
    sections: [
      {
        title: "Notification Channels",
        content:
          "Toggle email, SMS, and in-app notifications independently for each event type. SMS notifications require a verified phone number on the user's profile.",
      },
      {
        title: "Event Types",
        content:
          "Configure notifications for: payment received, payment overdue, maturity approaching, document uploaded, deal stage changed, e-sign completed, and more. Each event can be assigned to specific roles or individual users.",
      },
      {
        title: "Digest Mode",
        content:
          "Enable digest mode to batch notifications into a single daily or weekly summary email instead of individual alerts. Useful for high-volume events like document uploads.",
      },
    ],
    tips: [
      "Set up maturity notifications at 90, 60, 30, and 7 days for proactive portfolio management.",
      "Use role-based notification routing so underwriters only receive deal-stage alerts, not payment events.",
    ],
  },
  "/notification-history": {
    pageTitle: "Notification History",
    summary: "Review all notifications sent through the platform — track delivery status, open rates, and re-send failed notifications.",
    sections: [
      {
        title: "Notification Log",
        content:
          "The log shows every notification sent with timestamp, recipient, channel (email/SMS/in-app), event type, and delivery status. Filter by date range, recipient, or status.",
      },
      {
        title: "Re-sending Notifications",
        content:
          "Click 'Resend' on any failed notification to retry delivery. The system will attempt re-delivery up to 3 times for email and SMS.",
      },
    ],
    tips: [
      "Review failed notifications weekly to identify email address or phone number data quality issues.",
      "High failure rates on a specific notification type may indicate a template rendering error — check the template in Notification Settings.",
    ],
  },
  "/super-admin": {
    pageTitle: "Super Admin Dashboard",
    summary: "Platform-wide oversight for Super Administrators — monitor tenant health, subscription status, system performance, and platform configuration.",
    sections: [
      {
        title: "Tenant Overview",
        content:
          "The dashboard shows aggregate counts across all tenants: active tenants, total users, loans under management, and subscription revenue. Click any metric card to drill into the detailed list.",
      },
      {
        title: "Navigation",
        content:
          "Use the Super Admin sidebar to access: Tenant Management, User Management, Subscriptions & Billing, Platform Monitoring, Platform Config, Support Tools, Copilot Audit Log, Copilot Tag Manager, and KYC Overrides.",
      },
      {
        title: "Quick Actions",
        content:
          "The Quick Actions panel provides shortcuts to the most common Super Admin tasks: onboard a new tenant, renew a subscription, impersonate a user for support, and view the latest system alerts.",
      },
    ],
    tips: [
      "Check the Platform Monitoring page daily for any system health alerts or elevated error rates.",
      "Use the Copilot Audit Log to review AI search usage patterns and identify any misuse.",
      "The Pricing Manager tab in Subscriptions & Billing is the fastest way to update plan pricing without creating a new plan.",
    ],
  },
  "/super-admin/tenants": {
    pageTitle: "Tenant Management",
    summary: "View, manage, and configure all tenants on the platform — onboarding status, module access, subscription, and tenant settings.",
    sections: [
      {
        title: "Tenant Directory",
        content:
          "The directory lists all tenants with their status (active, suspended, trial), subscription plan, user count, and last activity. Use the search and filter controls to find specific tenants.",
      },
      {
        title: "Activating & Suspending Tenants",
        content:
          "Click the action menu on any tenant row to activate, suspend, or delete the tenant. Suspended tenants cannot log in but their data is preserved. Use bulk select for mass activate/suspend operations.",
      },
      {
        title: "Tenant Detail",
        content:
          "Click any tenant row to open the Tenant Detail page — showing full company info, enabled modules, subscription history, user list, and onboarding documents. The Subscription card on the Tenant Detail page shows the tenant's current plan, status, and trial end date. If the tenant has a Stripe subscription linked, two additional rows appear: 'Stripe Sub' (with a direct link to the Stripe Dashboard subscription page) and 'Stripe Customer' (with a direct link to the Stripe customer record). Click the copy icon next to either ID to copy the full Stripe ID to clipboard in one click — useful for pasting into Stripe's search bar.",
      },
    ],
    tips: [
      "Use the 'Expiring Soon' filter to proactively reach out to tenants before their subscription lapses.",
      "Use the Stripe Sub link on the Tenant Detail page to jump directly to the Stripe Dashboard subscription when investigating billing discrepancies.",
      "Copy the Stripe Subscription ID with one click from the Tenant Detail page instead of navigating to the Stripe Dashboard manually.",
      "Module access can be customised per tenant from the Tenant Detail page — useful for enterprise clients with bespoke requirements.",
    ],
  },
  "/super-admin/users": {
    pageTitle: "User Management",
    summary: "Manage all users across all tenants — view profiles, reset passwords, change roles, and investigate account issues.",
    sections: [
      {
        title: "User Search",
        content:
          "Search by name, email, or tenant. Filter by role (admin, user, super_admin) or status (active, suspended, invited). The results table shows last login, tenant, and role.",
      },
      {
        title: "User Actions",
        content:
          "From the action menu on any user: reset password, change role, suspend/activate account, or impersonate the user for support purposes. All actions are logged in the audit trail.",
      },
    ],
    tips: [
      "Use impersonation sparingly and always log the reason — impersonation sessions are fully audited.",
      "Bulk-suspend users from a specific tenant when that tenant's subscription is cancelled.",
    ],
  },
  "/super-admin/monitoring": {
    pageTitle: "Platform Monitoring",
    summary: "Real-time and historical system health metrics — server performance, API response times, error rates, and background job status.",
    sections: [
      {
        title: "System Health",
        content:
          "The health dashboard shows CPU, memory, and database connection pool usage in real time. Green indicates normal, amber is a warning, red requires immediate attention.",
      },
      {
        title: "Error Rates",
        content:
          "The error rate chart shows 4xx and 5xx HTTP errors over time. Spikes in 5xx errors indicate server-side issues — check the server logs for details.",
      },
      {
        title: "Background Jobs",
        content:
          "The Jobs panel shows the status of scheduled background jobs (payment reminders, report generation, data sync). Failed jobs are highlighted in red with the error message.",
      },
    ],
    tips: [
      "Set up alerting thresholds in Platform Config to receive email notifications when error rates exceed acceptable levels.",
      "Review the background jobs panel after any deployment to confirm all scheduled tasks are running correctly.",
    ],
  },
  "/super-admin/config": {
    pageTitle: "Platform Configuration",
    summary: "Configure global platform settings — feature flags, API keys, email/SMS providers, rate limits, webhook event monitoring, and system-wide defaults.",
    sections: [
      {
        title: "Feature Flags",
        content:
          "Toggle platform-wide feature flags to enable or disable features for all tenants simultaneously. Feature flags override individual tenant module settings.",
      },
      {
        title: "API Keys",
        content:
          "Manage API keys for external integrations — email providers (Resend), SMS gateways, credit bureau connections, and mapping services. Keys are stored encrypted and never exposed in the UI after saving.",
      },
      {
        title: "Rate Limits",
        content:
          "Configure API rate limits per tenant tier to prevent abuse and ensure fair resource allocation. Changes take effect immediately.",
      },
      {
        title: "Webhook Log Tab",
        content:
          "The Webhook Log tab shows every inbound Stripe webhook event received by the platform — including event type, Stripe event ID, status (processed / skipped / failed), summary, error message, and timestamp. Use the search field to filter by event type or event ID. Use the status dropdown to filter to only failed events. Failed events are highlighted in red with the error message shown inline.",
      },
      {
        title: "Retrying Failed Webhook Events",
        content:
          "Individual failed events can be retried by clicking the amber 'Retry' button on any failed row. The event is re-fetched from Stripe by its event ID and re-dispatched through the webhook handler — if it succeeds, the row updates to 'processed'; if it fails again, the error message is updated. To retry all failed events at once, click 'Retry All Failed (N)' in the table header. A confirmation dialog will appear listing all event IDs about to be re-dispatched — confirm to proceed. Events are processed sequentially with a live progress counter. Use bulk retry after a database outage or transient error that caused multiple simultaneous failures.",
      },
      {
        title: "Failed Event Count Badge",
        content:
          "The 'Configuration' item in the Super Admin sidebar shows a red badge with the count of failed webhook events from the last 24 hours. This lets you spot delivery issues at a glance without opening the Webhook Log tab. The badge refreshes automatically every 60 seconds and shows '99+' when the count exceeds 99. A zero count means no failures in the last 24 hours — the badge is hidden when the count is zero.",
      },
    ],
    tips: [
      "Check the Webhook Log tab after any Stripe payment event (subscription change, invoice payment) to confirm the event was processed successfully.",
      "Use 'Retry All Failed' after a database outage to recover all events that failed due to transient DB errors without needing to re-trigger them from the Stripe Dashboard.",
      "The sidebar badge is your first signal of webhook delivery issues — if you see a red number, open the Webhook Log tab immediately to investigate.",
      "Test API key changes in a staging environment before applying to production.",
      "Document all configuration changes in the change log field — this creates an audit trail for platform changes.",
    ],
  },
  "/super-admin/support": {
    pageTitle: "Support Tools",
    summary: "Diagnostic and support tools for resolving tenant issues — data inspection, session management, and support ticket integration.",
    sections: [
      {
        title: "Tenant Diagnostics",
        content:
          "Enter a tenant ID to run a full diagnostic — checks subscription status, module configuration, user count, recent errors, and data integrity. Results are displayed as a pass/fail checklist.",
      },
      {
        title: "Session Management",
        content:
          "View and terminate active user sessions. Useful when a user is locked out or when a security incident requires immediate session invalidation.",
      },
      {
        title: "Data Correction",
        content:
          "The Data Correction panel provides controlled tools for fixing data integrity issues — re-running calculations, re-triggering notifications, and correcting orphaned records. All corrections are logged.",
      },
    ],
    tips: [
      "Always run the tenant diagnostic before attempting any manual data correction.",
      "Document support actions in the ticket system — this creates a history of issues and resolutions for each tenant.",
    ],
  },
  "/super-admin/copilot-audit": {
    pageTitle: "Copilot Audit Log",
    summary: "Review all AI search queries made by users across all tenants — monitor usage patterns, identify misuse, and track query quality.",
    sections: [
      {
        title: "Query Log",
        content:
          "The log shows every Copilot search query with timestamp, user, tenant, query text, result count, and response time. Filter by tenant, date range, or query type.",
      },
      {
        title: "Usage Analytics",
        content:
          "The analytics panel shows aggregate Copilot usage: queries per day, most active users, most common query topics, and average response times.",
      },
      {
        title: "Quality Review",
        content:
          "Flag queries that returned poor results for review. The flagged queries feed into the prompt improvement workflow.",
      },
    ],
    tips: [
      "Review the top 20 queries weekly to identify gaps in the knowledge base that could be addressed with better data or prompts.",
      "High response times (>3s) may indicate index performance issues — escalate to the engineering team.",
    ],
  },
  "/super-admin/copilot-tags": {
    pageTitle: "Copilot Tag Manager",
    summary: "Manage the taxonomy of tags used to categorise Copilot search results and improve AI response relevance.",
    sections: [
      {
        title: "Tag Hierarchy",
        content:
          "Tags are organised in a two-level hierarchy: category (e.g., Loan, Deal, Borrower) and sub-tag (e.g., Loan > Delinquent, Deal > Underwriting). Maintain a clean hierarchy to ensure consistent search result categorisation.",
      },
      {
        title: "Creating Tags",
        content:
          "Click 'New Tag' to add a tag. Assign it to a category, provide a description, and optionally link it to specific data fields. Tags are applied automatically by the AI based on query context.",
      },
      {
        title: "Tag Analytics",
        content:
          "The analytics tab shows which tags are most frequently matched in search results. Low-match tags may indicate the tag definition needs refinement.",
      },
    ],
    tips: [
      "Keep tag names short and unambiguous — they appear in search result filters.",
      "Review and prune unused tags quarterly to keep the taxonomy clean.",
    ],
  },
  "/super-admin/kyc-overrides": {
    pageTitle: "KYC Overrides Audit",
    summary: "Review all manual KYC (Know Your Customer) verification overrides — track who approved exceptions and the justification provided.",
    sections: [
      {
        title: "Override Log",
        content:
          "The log lists all KYC overrides with: timestamp, overriding admin, affected borrower/entity, original KYC status, override reason, and supporting documentation reference.",
      },
      {
        title: "Override Policy",
        content:
          "KYC overrides require a documented reason and are subject to secondary approval for high-risk categories. The approval workflow is configured in Platform Config → KYC Settings.",
      },
    ],
    tips: [
      "Run a monthly KYC override report and review with your compliance officer.",
      "Overrides with vague reasons (e.g., 'approved by manager') should be flagged for follow-up documentation.",
    ],
  },
  "/borrower/portal": {
    pageTitle: "Borrower Portal",
    summary: "A secure self-service portal where borrowers can view their loan details, upload documents, and track payment history.",
    sections: [
      {
        title: "OTP Login",
        content:
          "Borrowers access the portal using a One-Time Password (OTP) — no username or password to remember. On the login page, the borrower enters their email address and receives a 6-digit verification code by email (or SMS if enabled). The code is valid for 10 minutes. After entering the code, the borrower is logged in and can optionally check 'Remember me for 30 days' to skip the OTP on future visits from the same device.",
      },
      {
        title: "Document Upload",
        content:
          "Borrowers can upload supporting documents directly from the portal — pay stubs, bank statements, property photos, insurance certificates, and more. Uploaded files appear instantly in the deal's Documents tab in the admin panel, tagged with the borrower's name and upload timestamp. Borrowers can also view and download documents that your team has shared with them.",
      },
      {
        title: "Payment History & Statements",
        content:
          "The Payments tab shows the borrower's full payment history including payment date, amount, principal, interest, and running balance. Borrowers can download individual payment receipts as PDFs. Annual statements (where enabled) are available for download from the Statements tab.",
      },
      {
        title: "Loan Summary",
        content:
          "The portal home shows a summary card for each active loan: outstanding balance, next payment due date and amount, maturity date, and loan status. Borrowers with multiple loans can switch between them using the loan selector at the top.",
      },
      {
        title: "Portal Branding & Customisation",
        content:
          "Lenders can fully brand the borrower portal with their company logo, primary colour, welcome message, and custom domain. Go to Settings → Borrower Portal Branding to configure these. The portal URL can be set to a custom domain (e.g., portal.yourlendingfirm.com) for a white-label experience.",
      },
    ],
    tips: [
      "Share the portal login link with borrowers at loan closing — it is the fastest way to collect outstanding documents.",
      "Enable SMS OTP delivery in Borrower Portal Branding settings for borrowers who prefer text messages over email.",
      "The Borrower Access Log (under Loans → Borrower Access Log) shows every portal login with timestamp and IP for fraud monitoring.",
      "Borrowers can message your team directly from the portal — replies appear in the Borrower Messages page in the admin panel.",
    ],
  },

  "/access-requests": {
    pageTitle: "Access Requests",
    summary: "Review and action data-access requests submitted by team members or external parties.",
    sections: [
      {
        title: "What Is an Access Request?",
        content:
          "An access request is a formal ask by a user or external party to view or export sensitive loan, borrower, or investor data. Requests are routed to admins for approval or denial before any data is shared.",
      },
      {
        title: "Reviewing a Request",
        content:
          "Each row shows the requester name, the data scope requested, the submission date, and the current status (Pending / Approved / Denied). Click a row to open the detail drawer, review the justification, and approve or deny with an optional note.",
      },
      {
        title: "SLA Threshold",
        content:
          "Your tenant has a configurable SLA for access requests (default 3 days). Requests that remain pending beyond the SLA are flagged with a red 'Overdue' badge. Admins also receive a daily escalation email listing all overdue requests. Configure the SLA in Settings → Tenant Config → Access Request SLA.",
      },
      {
        title: "Quick Filters",
        content:
          "Use the status filter chips (All, Pending, Approved, Denied) to narrow the list. The 'Overdue' chip shows only requests that have breached the SLA threshold.",
      },
      {
        title: "Bulk Actions",
        content:
          "Select multiple requests using the checkboxes and use the bulk action bar to approve or deny them all at once. Bulk actions send a single notification email per requester.",
      },
    ],
    tips: [
      "The Dashboard shows a 'Pending Access Requests' count card — click it to jump directly here.",
      "Approved requests are logged in the Audit Log under entity type 'access_request'.",
      "Set a shorter SLA (e.g., 1 day) for tenants with strict data governance requirements.",
    ],
  },

  "/tasks": {
    pageTitle: "Tasks",
    summary: "Create, assign, and track action items across your lending team.",
    sections: [
      {
        title: "Creating a Task",
        content:
          "Click 'New Task' to create a task. Enter a title, description, assignee, due date, and priority (Low / Medium / High / Critical). Tasks can be linked to a specific deal or loan for context.",
      },
      {
        title: "Task Statuses",
        content:
          "Tasks move through: Open → In Progress → Completed → Cancelled. Update the status from the task detail panel. Overdue tasks (past due date and not completed) are highlighted in red.",
      },
      {
        title: "Priority Escalation",
        content:
          "A nightly cron automatically escalates tasks that are overdue by more than 2 days from Medium to High priority, and from High to Critical. This ensures nothing falls through the cracks.",
      },
      {
        title: "Filtering and Search",
        content:
          "Filter tasks by Status, Priority, Assignee, and Due Date using the toolbar. Use the search bar to find tasks by title or description keyword.",
      },
      {
        title: "Email Notifications",
        content:
          "Assignees receive an email when a task is assigned to them and a reminder 24 hours before the due date. You can unsubscribe from task reminders using the link in the reminder email.",
      },
    ],
    tips: [
      "Link tasks to deals or loans so the context is always one click away.",
      "Use Critical priority for tasks that block a deal from closing.",
      "Completed tasks are kept for 90 days before being archived.",
    ],
  },

  "/hmda/export-history": {
    pageTitle: "HMDA Export History",
    summary: "Review all previous HMDA LAR export runs and download past submissions.",
    sections: [
      {
        title: "Export Run Log",
        content:
          "Each row represents one HMDA LAR export run. The log shows the export date, the reporting year, the number of records included, the export format (CSV / LAR), and the user who triggered the export.",
      },
      {
        title: "Downloading a Past Export",
        content:
          "Click the download icon on any row to re-download the exact file that was generated at that time. Files are stored in S3 and are available for re-download for 12 months.",
      },
      {
        title: "Validation Status",
        content:
          "Each export shows a validation badge: Valid (all records passed FFIEC validation rules), Warnings (some records have non-critical issues), or Errors (one or more records have critical validation failures that must be fixed before submission).",
      },
    ],
    tips: [
      "Keep a local copy of each annual submission for your records.",
      "If an export shows Errors, go to HMDA LAR, fix the flagged records, and re-export.",
    ],
  },

  "/loans/loan-tape": {
    pageTitle: "Loan Tape Export",
    summary: "Export a standardised loan tape (spreadsheet) of your entire portfolio for investors or auditors.",
    sections: [
      {
        title: "What Is a Loan Tape?",
        content:
          "A loan tape is a structured spreadsheet export of all loans in your portfolio. It is commonly requested by institutional investors, warehouse lenders, and auditors as part of due diligence.",
      },
      {
        title: "Configuring the Export",
        content:
          "Select the loan statuses to include (Active, Paid Off, Defaulted, etc.), the date range, and the fields to export. You can save a field configuration as a preset for future use.",
      },
      {
        title: "Export Formats",
        content:
          "Exports are available in CSV and Excel (XLSX) formats. The Excel export includes column headers, data validation, and auto-filter enabled for easy sorting.",
      },
    ],
    tips: [
      "Use the 'Active only' preset for the most common investor due diligence request.",
      "Sensitive fields (SSN, DOB) are masked by default — enable them only if explicitly required.",
    ],
  },

  "/note-sales": {
    pageTitle: "Note Sales",
    summary: "Manage the sale of mortgage notes to secondary market buyers.",
    sections: [
      {
        title: "What Is a Note Sale?",
        content:
          "A note sale is the transfer of a mortgage note (and the underlying lien) from your portfolio to a third-party buyer. The buyer assumes the right to receive future payments from the borrower.",
      },
      {
        title: "Creating a Note Sale",
        content:
          "Click 'New Note Sale' and select the loan to sell. Enter the buyer name, sale price, sale date, and any servicing retained terms. The system calculates the premium or discount relative to the outstanding principal balance.",
      },
      {
        title: "Note Sale Statuses",
        content:
          "Pending: sale terms agreed but not yet closed. Closed: note has been transferred. Servicing Retained: note sold but your firm continues to service the loan. Servicing Released: both note and servicing transferred to the buyer.",
      },
      {
        title: "Impact on Portfolio",
        content:
          "Once a note sale is marked Closed, the loan is removed from your AUM calculation and marked as 'Note Sold' in the loans list. The sale is recorded in the Audit Log.",
      },
    ],
    tips: [
      "Attach the executed note purchase agreement to the note sale record for a complete audit trail.",
      "Servicing retained sales still appear in your loan list — filter by 'Note Sold' status to see them.",
    ],
  },

  "/tranches": {
    pageTitle: "Tranches",
    summary: "Manage fund tranches and track investor allocations within each tranche.",
    sections: [
      {
        title: "What Is a Tranche?",
        content:
          "A tranche is a slice of a fund offering with its own interest rate, maturity date, and minimum investment. Funds can have multiple tranches (e.g., Class A at 8% and Class B at 10%) to appeal to different investor risk appetites.",
      },
      {
        title: "Creating a Tranche",
        content:
          "Navigate to a Fund, open the Tranches tab, and click 'Add Tranche'. Enter the tranche name, target raise amount, interest rate, term, and minimum investment. The tranche status starts as Open.",
      },
      {
        title: "Investor Allocations",
        content:
          "Each tranche shows the total committed capital, the number of investors, and the fill percentage. Click a tranche to see the individual investor allocations and their subscription dates.",
      },
      {
        title: "Closing a Tranche",
        content:
          "Once a tranche is fully subscribed or the offering period ends, mark it as Closed. Closed tranches no longer accept new subscriptions. Capital calls for closed tranches can still be issued.",
      },
    ],
    tips: [
      "Use multiple tranches to offer different risk/return profiles within a single fund.",
      "Tranche fill percentage is shown on the Fund Detail page for a quick overview.",
    ],
  },

  "/loans/partial-paydowns": {
    pageTitle: "Partial Paydowns",
    summary: "Record and track partial principal paydowns on active loans.",
    sections: [
      {
        title: "What Is a Partial Paydown?",
        content:
          "A partial paydown is a lump-sum principal reduction that does not fully pay off the loan. It reduces the outstanding balance and may reduce future interest charges depending on the loan terms.",
      },
      {
        title: "Recording a Partial Paydown",
        content:
          "Click 'New Partial Paydown', select the loan, enter the paydown amount and the effective date. The system updates the outstanding balance immediately and recalculates the next payment amount if the loan is amortizing.",
      },
      {
        title: "Paydown History",
        content:
          "The table shows all partial paydowns across your portfolio with the loan number, borrower name, paydown amount, date, and the resulting balance after paydown.",
      },
    ],
    tips: [
      "For interest-only loans, partial paydowns reduce the principal balance but do not change the monthly payment.",
      "Partial paydowns are recorded in the Audit Log for compliance tracking.",
    ],
  },

  "/loans/expiring-documents": {
    pageTitle: "Expiring Documents",
    summary: "Track loan and borrower documents that are approaching or past their expiry date.",
    sections: [
      {
        title: "Why Document Expiry Matters",
        content:
          "Many loan documents (insurance certificates, appraisals, environmental reports, title insurance) have expiry dates. Expired documents can create compliance gaps and may need to be refreshed before a loan modification or renewal.",
      },
      {
        title: "Expiry Timeline",
        content:
          "Documents are flagged as: Expiring Soon (within 30 days), Expiring This Week (within 7 days), and Expired. Use the filter chips to focus on the most urgent items.",
      },
      {
        title: "Renewing a Document",
        content:
          "Click a document row to open the loan or deal it belongs to. Upload the renewed document from the Documents tab and update the expiry date. The document will be removed from the expiring list once the new expiry date is set.",
      },
      {
        title: "Automated Reminders",
        content:
          "The system sends automated email reminders to the assigned Loan Officer 30, 14, and 7 days before a document expires. Configure reminder settings in Settings → Notification Settings.",
      },
    ],
    tips: [
      "Sort by 'Expires In' to prioritise the most urgent documents.",
      "Insurance certificates are the most commonly expired document — check them first.",
    ],
  },

  "/risk-dashboard": {
    pageTitle: "Risk Dashboard",
    summary: "Monitor portfolio-level risk metrics including concentration, LTV distribution, and delinquency trends.",
    sections: [
      {
        title: "Concentration Risk",
        content:
          "The concentration charts show how your portfolio is distributed across property types, geographic regions, and loan sizes. High concentration in a single category increases risk exposure. Use these charts to identify diversification opportunities.",
      },
      {
        title: "LTV Distribution",
        content:
          "The LTV histogram shows the distribution of loan-to-value ratios across all active loans. Loans with LTV > 75% are highlighted as higher risk. The weighted average LTV is shown at the top of the panel.",
      },
      {
        title: "Delinquency Trends",
        content:
          "The delinquency trend chart shows the number and dollar value of delinquent loans over the past 12 months. Use this to identify seasonal patterns or deteriorating portfolio quality.",
      },
      {
        title: "Maturity Wall",
        content:
          "The maturity wall chart shows how many loans mature in each of the next 12 months. A large number of loans maturing in a single month may create refinancing or extension pressure.",
      },
    ],
    tips: [
      "Review the Risk Dashboard monthly as part of your portfolio management routine.",
      "Export the risk report to PDF using the Export button for board presentations.",
    ],
  },

  "/performance-analytics": {
    pageTitle: "Performance Analytics",
    summary: "Analyse origination velocity, funding timelines, and team performance metrics.",
    sections: [
      {
        title: "Origination Velocity",
        content:
          "The origination velocity chart shows the number of deals created, approved, and funded per month. Use this to track pipeline growth and identify bottlenecks in the origination process.",
      },
      {
        title: "Funding Timeline",
        content:
          "The average days from application to funding is shown for each product type. Compare this against your target SLA to identify which products are taking longer than expected.",
      },
      {
        title: "LO Performance",
        content:
          "The LO performance table ranks Loan Officers by deals funded, total funded volume, and average deal size for the selected period. Use this for performance reviews and commission calculations.",
      },
      {
        title: "Conversion Funnel",
        content:
          "The conversion funnel shows the percentage of leads that convert to deals, and deals that convert to funded loans. Low conversion rates at a specific stage indicate a process or product issue.",
      },
    ],
    tips: [
      "Use the date range picker to compare performance across different periods.",
      "Export the performance report to share with management or investors.",
    ],
  },

  "/admin/llm-monitoring": {
    pageTitle: "LLM Monitoring",
    summary: "Monitor AI model usage, latency, token consumption, and error rates across the platform.",
    sections: [
      {
        title: "Usage Overview",
        content:
          "The usage panel shows total API calls, total tokens consumed (prompt + completion), and total estimated cost for the selected period. Costs are calculated based on the model's published per-token pricing.",
      },
      {
        title: "Latency Metrics",
        content:
          "The latency chart shows the P50, P90, and P99 response times for LLM calls. High P99 latency indicates occasional slow responses that may be impacting user experience in AI-powered features.",
      },
      {
        title: "Error Rate",
        content:
          "The error rate panel shows the percentage of LLM calls that returned an error (rate limit, timeout, or model error). A high error rate may indicate the need to implement retry logic or switch to a fallback model.",
      },
      {
        title: "Feature Breakdown",
        content:
          "The feature breakdown table shows which platform features (Copilot Search, Credit Decisioning, Document Generation, etc.) are consuming the most tokens. Use this to optimise prompt engineering for high-volume features.",
      },
    ],
    tips: [
      "Monitor token usage weekly to avoid unexpected cost spikes.",
      "Copilot Search typically consumes the most tokens — consider caching frequent queries.",
    ],
  },

  "/admin/model-comparison": {
    pageTitle: "Model Comparison",
    summary: "Compare AI model performance across accuracy, latency, and cost for different use cases.",
    sections: [
      {
        title: "Side-by-Side Comparison",
        content:
          "Select two or more models and a test prompt to run a side-by-side comparison. The results show the response from each model, the latency, the token count, and the estimated cost per call.",
      },
      {
        title: "Accuracy Evaluation",
        content:
          "For structured output tasks (credit decisioning, document extraction), the accuracy panel shows the percentage of test cases where each model returned the correct structured output.",
      },
      {
        title: "Cost vs. Quality Trade-off",
        content:
          "The scatter plot shows each model's accuracy score versus its cost per 1,000 tokens. Use this to find the optimal model for each use case — not every feature needs the most expensive model.",
      },
    ],
    tips: [
      "Run model comparisons when new model versions are released to see if upgrading improves quality.",
      "For high-volume low-complexity tasks, a smaller cheaper model often performs just as well.",
    ],
  },

  "/admin/alert-configuration": {
    pageTitle: "Alert Configuration",
    summary: "Configure system-wide alert thresholds and notification rules for operational monitoring.",
    sections: [
      {
        title: "Alert Types",
        content:
          "Alerts are grouped into: Portfolio Alerts (delinquency rate, LTV thresholds), Operational Alerts (failed payments, expired documents), and System Alerts (API errors, webhook failures). Each type has configurable thresholds.",
      },
      {
        title: "Setting Thresholds",
        content:
          "Click an alert rule to edit its threshold. For example, set the delinquency rate alert to trigger when more than 5% of loans are delinquent. Changes take effect immediately.",
      },
      {
        title: "Notification Channels",
        content:
          "Each alert can be configured to send notifications via email, in-app notification, or both. Enter the recipient email addresses for each alert type.",
      },
      {
        title: "Alert History",
        content:
          "The alert history table shows all alerts that have been triggered in the past 30 days, including the alert type, the threshold that was breached, and the time it was resolved.",
      },
    ],
    tips: [
      "Start with conservative thresholds and tighten them as you learn your portfolio's normal behaviour.",
      "Critical alerts (e.g., payment processing failure) should always have email notifications enabled.",
    ],
  },

  "/admin/alert-routing": {
    pageTitle: "Alert Routing",
    summary: "Define which team members receive which types of alerts based on their role.",
    sections: [
      {
        title: "Routing Rules",
        content:
          "Each routing rule maps an alert type to one or more recipients. Recipients can be individual users, roles (e.g., all Admins), or external email addresses.",
      },
      {
        title: "Escalation Chains",
        content:
          "For critical alerts, configure an escalation chain: if the primary recipient does not acknowledge the alert within a set time, the alert is automatically escalated to the next person in the chain.",
      },
      {
        title: "Quiet Hours",
        content:
          "Set quiet hours for each routing rule to suppress non-critical notifications outside of business hours. Critical alerts always bypass quiet hours.",
      },
    ],
    tips: [
      "Route delinquency alerts to the Collections team, not the origination team.",
      "Test routing rules by using the 'Send Test Alert' button after saving.",
    ],
  },

  "/mentorship": {
    pageTitle: "Mentorship Program",
    summary: "Manage the internal mentorship programme that pairs experienced LOs with new team members.",
    sections: [
      {
        title: "Creating a Mentorship Pair",
        content:
          "Click 'New Pair' to match a mentor (experienced LO) with a mentee (new team member). Set the programme duration, meeting frequency, and learning objectives.",
      },
      {
        title: "Session Tracking",
        content:
          "Each pair has a session log where mentors record meeting notes, topics covered, and progress against objectives. Mentees can also add their own notes.",
      },
      {
        title: "Programme Status",
        content:
          "Pairs move through: Active → Completed → Paused. Completed pairs are archived but their session logs are retained for HR records.",
      },
      {
        title: "Reminders",
        content:
          "The system sends automated reminders to both mentor and mentee 24 hours before a scheduled session. Configure session schedules from the pair detail page.",
      },
    ],
    tips: [
      "Set clear, measurable objectives at the start of each mentorship pair.",
      "Review session logs monthly to ensure the programme is on track.",
    ],
  },

  "/bonus-payout": {
    pageTitle: "Bonus Payout Automation",
    summary: "Automate the calculation and approval of performance-based bonuses for your lending team.",
    sections: [
      {
        title: "Bonus Rules",
        content:
          "Bonus rules define the conditions and amounts for automatic bonus calculation. Rules can be based on funded volume, number of deals closed, or custom KPIs. Configure rules in the Rules tab.",
      },
      {
        title: "Payout Runs",
        content:
          "A payout run calculates bonuses for all eligible team members for a specified period (monthly, quarterly, etc.). Click 'New Payout Run' to trigger a calculation. Review the results before approving.",
      },
      {
        title: "Approval Workflow",
        content:
          "Payout runs require admin approval before bonuses are marked as payable. Approved runs generate a payout report that can be exported to CSV for payroll processing.",
      },
      {
        title: "Payout History",
        content:
          "The history tab shows all past payout runs with the period, total payout amount, number of recipients, and approval status.",
      },
    ],
    tips: [
      "Run a test payout calculation at the end of each month to catch rule configuration issues early.",
      "Export the approved payout report to your payroll system for processing.",
    ],
  },

  "/borrower-portal-analytics": {
    pageTitle: "Borrower Portal Analytics",
    summary: "Track borrower engagement with the self-service portal — logins, document uploads, and message activity.",
    sections: [
      {
        title: "Login Activity",
        content:
          "The login activity chart shows daily active borrowers on the portal. A drop in logins may indicate borrowers are having trouble accessing the portal or have lost interest in self-service.",
      },
      {
        title: "Document Upload Rate",
        content:
          "The document upload rate shows the percentage of outstanding document requests that borrowers have fulfilled via the portal. A low rate may indicate that borrowers need a reminder or that the upload interface is confusing.",
      },
      {
        title: "Message Volume",
        content:
          "The message volume chart shows the number of messages sent by borrowers through the portal per day. High message volume may indicate that borrowers have questions that could be addressed with better portal content.",
      },
      {
        title: "Portal Adoption by Loan",
        content:
          "The adoption table shows which loans have active portal users and which do not. Loans without portal activity may need a manual outreach to encourage borrowers to register.",
      },
    ],
    tips: [
      "Send a portal invitation email to all new borrowers at loan closing.",
      "Monitor document upload rate weekly — it directly impacts how quickly deals can close.",
    ],
  },

  "/borrower-support": {
    pageTitle: "Borrower Support Inbox",
    summary: "Manage and respond to support messages sent by borrowers through the self-service portal.",
    sections: [
      {
        title: "Message Inbox",
        content:
          "All messages sent by borrowers through the portal appear here. Messages are grouped by loan and sorted by most recent. Unread messages are highlighted in bold.",
      },
      {
        title: "Responding to a Message",
        content:
          "Click a message thread to open it. Type your reply in the text box and click Send. The borrower receives an email notification with your reply and can view the full thread in their portal.",
      },
      {
        title: "Message Status",
        content:
          "Messages are marked as: Unread, Read, Replied, and Resolved. Mark a thread as Resolved once the borrower's issue has been addressed. Resolved threads are moved to the archive.",
      },
      {
        title: "Assignment",
        content:
          "Assign a message thread to a specific team member using the Assign dropdown. The assignee receives an email notification and the thread appears in their personal queue.",
      },
    ],
    tips: [
      "Aim to respond to all borrower messages within 24 hours.",
      "Use the Resolve button liberally — it keeps the inbox clean and makes unresolved issues easy to spot.",
    ],
  },

  "/investor-replacements": {
    pageTitle: "Investor Replacements",
    summary: "Manage the replacement of investors in syndicated loans or fund positions.",
    sections: [
      {
        title: "What Is an Investor Replacement?",
        content:
          "An investor replacement occurs when an existing investor in a syndicated loan or fund transfers their position to a new investor. This may happen due to a sale, estate transfer, or investor request.",
      },
      {
        title: "Creating a Replacement",
        content:
          "Click 'New Replacement' and select the loan or fund, the outgoing investor, and the incoming investor. Enter the transfer amount and the effective date. The system updates the investor ledger automatically.",
      },
      {
        title: "Approval Workflow",
        content:
          "Replacements require admin approval. Once approved, the outgoing investor's position is closed and the incoming investor's position is opened with the same terms.",
      },
      {
        title: "Documentation",
        content:
          "Attach the executed assignment agreement to the replacement record. This document is required for the audit trail and may be requested by regulators.",
      },
    ],
    tips: [
      "Notify the borrower of any investor replacement as required by the loan agreement.",
      "Verify the incoming investor's KYC documents before approving the replacement.",
    ],
  },

  "/qb-field-mapping": {
    pageTitle: "QuickBooks Field Mapping",
    summary: "Map LendAutomate loan and payment fields to QuickBooks accounts and categories for automated sync.",
    sections: [
      {
        title: "How Field Mapping Works",
        content:
          "Field mapping defines how data from LendAutomate is translated into QuickBooks entries. For example, you can map 'Loan Interest Received' to a specific QuickBooks income account.",
      },
      {
        title: "Mapping a Field",
        content:
          "Click 'Add Mapping' and select the LendAutomate field (e.g., Principal Received, Interest Received, Fee Income) and the corresponding QuickBooks account. Save the mapping to apply it to future sync runs.",
      },
      {
        title: "Sync Status",
        content:
          "The sync status panel shows the last successful sync time, the number of records synced, and any errors. Click 'Sync Now' to trigger an immediate sync.",
      },
      {
        title: "Error Resolution",
        content:
          "If a sync fails, the error panel shows which records failed and why (e.g., missing account mapping, invalid amount). Fix the mapping or the underlying data and re-run the sync.",
      },
    ],
    tips: [
      "Test the mapping with a single payment before enabling full sync.",
      "Consult your accountant before changing account mappings to avoid misclassified entries.",
    ],
  },

  "/intake-form-builder": {
    pageTitle: "Intake Form Builder",
    summary: "Build and customise the public-facing loan intake forms that borrowers fill out to submit a loan inquiry.",
    sections: [
      {
        title: "Form Fields",
        content:
          "Drag and drop fields from the field library onto the form canvas. Available field types include: text, number, dropdown, checkbox, date picker, file upload, and signature. Reorder fields by dragging them.",
      },
      {
        title: "Field Validation",
        content:
          "Click a field to configure its validation rules: required/optional, min/max length, allowed file types (for uploads), and custom error messages.",
      },
      {
        title: "Conditional Logic",
        content:
          "Use conditional logic to show or hide fields based on the borrower's answers. For example, show the 'Construction Budget' field only if the borrower selects 'Construction Loan' as the product type.",
      },
      {
        title: "Publishing the Form",
        content:
          "Click 'Publish' to make the form live. The public URL is shown at the top of the builder. Share this URL with borrowers or embed it on your website. Submissions appear in the Leads list.",
      },
    ],
    tips: [
      "Keep intake forms short — ask only for the information needed to qualify the lead.",
      "Use the Preview button to test the form as a borrower before publishing.",
    ],
  },

  "/envelope-template-library": {
    pageTitle: "Envelope Template Library",
    summary: "Manage reusable e-signature envelope templates for common document packages.",
    sections: [
      {
        title: "What Is an Envelope Template?",
        content:
          "An envelope template is a pre-configured set of documents and signer roles that can be reused across multiple deals. For example, a 'Commitment Letter Package' template might include the commitment letter, fee agreement, and borrower acknowledgement.",
      },
      {
        title: "Creating a Template",
        content:
          "Click 'New Template', enter a name and description, upload the base documents, and configure the signer roles (e.g., Borrower, Co-Borrower, Guarantor). Set the signing order if required.",
      },
      {
        title: "Using a Template",
        content:
          "When creating a new envelope from a deal, select 'Use Template' and choose from the library. The template documents are pre-loaded and the signer roles are pre-configured — just enter the signer email addresses.",
      },
      {
        title: "Versioning",
        content:
          "When you update a template, the previous version is archived. Existing envelopes created from the old version are not affected. New envelopes always use the latest version.",
      },
    ],
    tips: [
      "Create templates for your most common document packages to save time on every deal.",
      "Include a 'Borrower Acknowledgement' document in every template for compliance.",
    ],
  },

  "/native-envelopes": {
    pageTitle: "Native E-Sign Envelopes",
    summary: "Manage all native (built-in) e-signature envelopes across your portfolio.",
    sections: [
      {
        title: "Native vs. Third-Party E-Sign",
        content:
          "LendAutomate includes a built-in e-signature module (Native E-Sign) that does not require a DocuSign or HelloSign subscription. Native envelopes are created, sent, and tracked entirely within the platform.",
      },
      {
        title: "Envelope Statuses",
        content:
          "Draft: envelope created but not yet sent. Sent: sent to signers and awaiting signatures. Partially Signed: some signers have signed but not all. Completed: all signers have signed. Voided: envelope cancelled.",
      },
      {
        title: "Sending an Envelope",
        content:
          "Click 'New Envelope', upload the document, place signature fields, enter signer details, and click Send. Signers receive an email with a secure signing link.",
      },
      {
        title: "Audit Trail",
        content:
          "Every envelope has a detailed audit trail showing when it was created, sent, viewed, and signed by each signer, including IP address and timestamp. Download the audit trail from the envelope detail page.",
      },
    ],
    tips: [
      "Use the Envelope Template Library to speed up creation of common document packages.",
      "Completed envelopes are automatically attached to the associated deal or loan record.",
    ],
  },

  "/help-analytics": {
    pageTitle: "Help Analytics",
    summary: "Track how users interact with the help system — which pages are accessed most, which sections are expanded, and which tutorial videos are requested.",
    sections: [
      {
        title: "Page Help Views",
        content:
          "The page help views chart shows which pages users open the help panel on most frequently. High help views on a specific page may indicate that the page's UI is confusing and needs improvement.",
      },
      {
        title: "Section Engagement",
        content:
          "The section engagement table shows which help sections are expanded most often. Use this to identify which topics users find most valuable and which may need more detailed content.",
      },
      {
        title: "Tutorial Video Requests",
        content:
          "The tutorial request log shows which placeholder tutorial videos users have clicked 'Request this tutorial' on. Use this to prioritise which video walkthroughs to record first.",
      },
      {
        title: "Search Queries",
        content:
          "The search query log shows what users type into the help panel search box. Queries with no results indicate gaps in the help content that should be addressed.",
      },
    ],
    tips: [
      "Review help analytics monthly to identify pages that need UI improvements or better documentation.",
      "Prioritise recording tutorials for the pages with the most tutorial requests.",
    ],
  },

  "/help-content-management": {
    pageTitle: "Help Content Management",
    summary: "Manage and update the contextual help content shown in the help panel across all pages.",
    sections: [
      {
        title: "Content Structure",
        content:
          "Help content is organised by page route. Each page has a title, summary, sections (with title and content), tips, and optional video tutorials. Edit any of these from the CMS.",
      },
      {
        title: "Editing a Section",
        content:
          "Click on a page route to expand its content. Click 'Edit' on any section to update the title or content. Changes are saved immediately and appear in the help panel the next time a user opens it.",
      },
      {
        title: "Adding a New Section",
        content:
          "Click 'Add Section' at the bottom of a page's content to add a new help section. Enter the title and content. Sections are displayed in the order they are added.",
      },
      {
        title: "Video Tutorials",
        content:
          "Add a video tutorial to any section by entering the YouTube or Loom embed URL. The video appears as a playable card within the section in the help panel.",
      },
    ],
    tips: [
      "Keep section content concise — 2-4 sentences per section is ideal.",
      "Use the Help Analytics page to identify which sections need updating based on user engagement.",
    ],
  },

  "/power-of-sale": {
    pageTitle: "Power of Sale",
    summary: "Manage power of sale proceedings for defaulted loans.",
    sections: [
      {
        title: "What Is Power of Sale?",
        content:
          "Power of Sale (PoS) is a legal remedy available to mortgage lenders when a borrower defaults. It allows the lender to sell the mortgaged property without going through the court foreclosure process, subject to statutory notice requirements.",
      },
      {
        title: "Initiating a PoS Proceeding",
        content:
          "Click 'New PoS Proceeding' and select the defaulted loan. Enter the notice date, the statutory notice period (varies by jurisdiction), and the assigned legal counsel. The system calculates the earliest sale date automatically.",
      },
      {
        title: "PoS Stages",
        content:
          "Proceedings move through: Notice Issued → Notice Period → Sale Authorised → Property Listed → Sold / Redeemed. Update the stage as the proceeding progresses.",
      },
      {
        title: "Redemption",
        content:
          "A borrower can redeem the property by paying the full outstanding balance plus costs at any time before the sale is completed. Mark the proceeding as Redeemed and record the redemption payment.",
      },
      {
        title: "Sale Proceeds",
        content:
          "After a sale, record the gross sale proceeds, deduct legal costs and outstanding loan balance, and record the net proceeds. Any surplus must be returned to the borrower.",
      },
    ],
    tips: [
      "Always consult legal counsel before initiating a PoS proceeding — notice requirements vary by province/state.",
      "Document every step of the proceeding with timestamps for the audit trail.",
    ],
  },

};

const DEFAULT_HELP: PageHelp = {
  pageTitle: "Help",
  summary: "Welcome to Lend Automate — a comprehensive private lending platform.",
  videos: [
    {
      title: "Platform Overview — Getting Started",
      duration: "5:30",
      embedUrl: "https://www.youtube.com/embed/VIDEO_COMING_SOON",
      description: "A complete introduction to the platform for new users.",
    },
  ],
  sections: [
    {
      title: "Getting Started",
      content:
        "Use the sidebar to navigate between modules. Start with Leads to capture borrower inquiries, then convert them to Deals for formal origination. Funded deals automatically become Loans in the servicing module.",
    },
    {
      title: "Key Workflow",
      content:
        "Lead → Deal (Application → Processing → Underwriting → Approved → Closing → Funded) → Loan (Active → Paid Off). Each stage has its own document and condition checklist.",
    },
    {
      title: "Getting Help",
      content:
        "Click the ? button in the sidebar footer on any page to open context-sensitive help for that page. The help panel shows a summary, detailed section explanations, pro tips, and video tutorials.",
    },
  ],
};

// ─── Route Matching ───────────────────────────────────────────────────────────

function getHelpForPath(path: string): PageHelp {
  if (HELP_CONTENT[path]) return HELP_CONTENT[path];
  if (path.startsWith("/leads/") && path !== "/leads/new") {
    return {
      ...HELP_CONTENT["/leads"],
      pageTitle: "Lead Detail",
      summary: "Review and manage a single borrower lead — update status, add notes, and convert to a deal.",
    };
  }
  if (path.startsWith("/deals/") && path !== "/deals/new") {
    return {
      ...HELP_CONTENT["/deals"],
      pageTitle: "Deal Detail",
      summary: "The full origination record for a single loan — manage documents, conditions, stage, and all deal data.",
      sections: [
        {
          title: "Overview Tab",
          content: "Shows all deal fields: borrower info, property details, loan parameters, and assigned team. Click Edit to update any field.",
        },
        {
          title: "Stage Management",
          content: "Use the Stage dropdown in the header to advance the deal. Moving to Underwriting triggers the eligibility check.",
          video: {
            title: "Advancing a Deal Through Stages",
            duration: "2:30",
            embedUrl: "https://www.youtube.com/embed/VIDEO_COMING_SOON",
            description: "How stage transitions work and what triggers eligibility checks.",
          },
        },
        {
          title: "Product Eligibility Banner",
          content: "If the deal's loan parameters violate the per-product eligibility rules, an amber banner appears listing each violation. Click 'Mark Resolved' on each item once the issue is addressed.",
        },
        {
          title: "Documents Tab",
          content: "Shows the document checklist for this deal. Upload files against each document request, mark documents as Approved or Waived.",
        },
        {
          title: "Conditions Tab",
          content: "Shows all PTD, PTC, and PTP conditions. Mark conditions as Satisfied or Waived. Conditions auto-generated by the eligibility check are tagged [Product Rule].",
        },
        {
          title: "Timeline Tab",
          content: "A chronological log of all events on this deal — stage changes, document uploads, condition updates, and notes.",
        },
      ],
    };
  }
  if (path.startsWith("/loans/") && !path.includes("delinquent") && !path.includes("maturing") && !path.includes("payoff")) {
    return {
      ...HELP_CONTENT["/loans"],
      pageTitle: "Loan Detail",
      summary: "The full servicing record for an active loan — track payments, manage conditions, and monitor performance.",
      sections: [
        {
          title: "Recording Payments",
          content: "Click 'Record Payment' to log a payment received. Enter the payment date, amount, and type (regular, partial, late). The outstanding balance updates automatically.",
          video: {
            title: "Recording a Loan Payment",
            duration: "1:50",
            embedUrl: "https://www.youtube.com/embed/VIDEO_COMING_SOON",
            description: "Step-by-step: posting a payment and seeing the ledger update.",
          },
        },
        {
          title: "Draw Management",
          content: "For construction and rehab loans, use the Draws tab to record construction draws. Each draw reduces the available construction budget and increases the outstanding balance.",
        },
        {
          title: "Payoff Request",
          content: "Click 'Request Payoff' to generate a payoff statement. Enter the requested payoff date and the system calculates the total amount due including per diem interest.",
        },
      ],
    };
  }
  if (path.startsWith("/funds/")) {
    return {
      ...HELP_CONTENT["/funds"],
      pageTitle: "Fund Detail",
      summary: "Manage a single fund — investors, capital deployment, and performance metrics.",
    };
  }
  if (path.startsWith("/syndication/")) {
    return {
      ...HELP_CONTENT["/syndication"],
      pageTitle: "Syndication Room Detail",
      summary: "Manage a single co-lending room — participants, commitments, workspace messages, and syndication documents.",
    };
  }
  if (path.startsWith("/super-admin/tenants/")) {
    return {
      ...HELP_CONTENT["/super-admin/tenants"],
      pageTitle: "Tenant Detail",
      summary: "Full profile for a single tenant — company info, enabled modules, subscription history, and user list.",
    };
  }
  if (path.startsWith("/native-esign/") && path !== "/native-esign/new" && path !== "/native-esign/templates") {
    return {
      ...HELP_CONTENT["/native-esign"],
      pageTitle: "Envelope Detail",
      summary: "Review the status, signers, and audit trail for a single e-signature envelope.",
    };
  }
  return DEFAULT_HELP;
}

// ─── Collect All Videos ───────────────────────────────────────────────────────

function collectVideos(help: PageHelp): VideoTutorial[] {
  const videos: VideoTutorial[] = [...(help.videos ?? [])];
  for (const section of help.sections) {
    if (section.video) videos.push(section.video);
  }
  return videos;
}

// ─── Tour Definitions ────────────────────────────────────────────────────────

// All tours with role visibility: 'all' | 'admin' | 'user'
const ALL_TOURS = [
  {
    id: "dashboard-tour",
    name: "Dashboard Overview",
    description: "Learn the key metrics, pipeline summary, and quick actions on your dashboard.",
    steps: 5,
    icon: "🏠",
    storageKey: "tour_dashboard_completed",
    roles: ["all"],
  },
  {
    id: "leads-tour",
    name: "Lead Management",
    description: "How to capture, qualify, and convert leads into deals.",
    steps: 4,
    icon: "👤",
    storageKey: "tour_leads_completed",
    roles: ["all"],
  },
  {
    id: "deals-tour",
    name: "Deal Pipeline",
    description: "Navigate deal stages, conditions, documents, and stage transitions.",
    steps: 5,
    icon: "📋",
    storageKey: "tour_deals_completed",
    roles: ["all"],
  },
  {
    id: "deal-structuring-tour",
    name: "Deal Structuring & Risk",
    description: "Use the AI structuring panel, risk analysis, and comparison charts.",
    steps: 6,
    icon: "📊",
    storageKey: "tour_structuring_completed",
    roles: ["all"],
  },
  {
    id: "workspace-tour",
    name: "Workspace & Documents",
    description: "Upload, organise, and manage deal documents and conditions.",
    steps: 4,
    icon: "📁",
    storageKey: "tour_workspace_completed",
    roles: ["all"],
  },
  {
    id: "servicing-tour",
    name: "Loan Servicing",
    description: "Track active loans, record payments, and manage delinquencies.",
    steps: 4,
    icon: "💰",
    storageKey: "tour_servicing_completed",
    roles: ["all"],
  },
  {
    id: "admin-users-tour",
    name: "User & Team Management",
    description: "Invite team members, assign roles, and manage access permissions.",
    steps: 4,
    icon: "👥",
    storageKey: "tour_admin_users_completed",
    roles: ["admin", "super_admin"],
  },
  {
    id: "admin-reports-tour",
    name: "Reports & Analytics",
    description: "Generate portfolio reports, KPI dashboards, and export data.",
    steps: 4,
    icon: "📈",
    storageKey: "tour_admin_reports_completed",
    roles: ["admin", "super_admin"],
  },
  {
    id: "admin-automation-tour",
    name: "Automation & Workflows",
    description: "Configure automation rules, workflow triggers, and scheduled tasks.",
    steps: 5,
    icon: "⚙️",
    storageKey: "tour_admin_automation_completed",
    roles: ["admin", "super_admin"],
  },
  {
    id: "investor-portal-tour",
    name: "Investor Portal Setup",
    description: "Configure the investor portal, capital calls, and fund reporting.",
    steps: 4,
    icon: "🏦",
    storageKey: "tour_investor_portal_completed",
    roles: ["admin", "super_admin"],
  },
];

function ToursTab({ onClose }: { onClose: () => void }) {
  const { user } = useAuth();
  const { startTour } = useTour();
  const userRole = user?.role ?? "user";
  // Filter tours based on user role
  const AVAILABLE_TOURS = ALL_TOURS.filter((t) =>
    t.roles.includes("all") || t.roles.includes(userRole)
  );
  const [completedTours, setCompletedTours] = useState<Record<string, boolean>>(() => {
    const result: Record<string, boolean> = {};
    for (const tour of AVAILABLE_TOURS) {
      result[tour.id] = localStorage.getItem(tour.storageKey) === "true";
    }
    return result;
  });
  const handleStartTour = (tour: typeof AVAILABLE_TOURS[0]) => {
    onClose(); // Close the Help Panel so Shepherd can highlight page elements
    // Small delay to let the panel close before Shepherd attaches to DOM elements
    setTimeout(() => {
      startTour(tour.id, () => {
        setCompletedTours((prev) => ({ ...prev, [tour.id]: true }));
        toast.success(`"${tour.name}" tour complete! 🎉`, { duration: 3000 });
      });
    }, 350);
  };
  const handleRestartTour = (tour: typeof AVAILABLE_TOURS[0]) => {
    // Clear the completion flag, then start the tour
    localStorage.removeItem(tour.storageKey);
    localStorage.removeItem(`onboarding_tour_${tour.id}_seen`);
    setCompletedTours((prev) => ({ ...prev, [tour.id]: false }));
    handleStartTour(tour);
  };

  const handleResetAll = () => {
    for (const tour of AVAILABLE_TOURS) {
      localStorage.removeItem(tour.storageKey);
      localStorage.removeItem(`onboarding_tour_${tour.id}_seen`);
    }
    // Also reset the main onboarding wizard
    localStorage.removeItem("onboarding_wizard_completed");
    localStorage.removeItem("onboarding_wizard_skipped");
    setCompletedTours({});
    toast.success("All tours reset! Refresh the page to restart the full onboarding experience.", {
      duration: 5000,
    });
    onClose();
  };

  const completedCount = Object.values(completedTours).filter(Boolean).length;

  return (
    <ScrollArea className="flex-1 px-5 py-4 h-full overflow-hidden">
      {/* Progress summary */}
      <div className="mb-5 rounded-lg bg-primary/5 border border-primary/15 p-4">
        <div className="flex items-center justify-between mb-2">
          <p className="text-xs font-semibold text-primary uppercase tracking-wide">Your Progress</p>
          <span className="text-xs text-muted-foreground">{completedCount}/{AVAILABLE_TOURS.length} completed</span>
        </div>
        <div className="w-full bg-muted rounded-full h-1.5 overflow-hidden">
          <div
            className="h-1.5 rounded-full bg-primary transition-all"
            style={{ width: `${(completedCount / AVAILABLE_TOURS.length) * 100}%` }}
          />
        </div>
      </div>

      {/* Tour list */}
      <div className="space-y-3 mb-5">
        {AVAILABLE_TOURS.map((tour) => {
          const isDone = completedTours[tour.id];
          return (
            <div
              key={tour.id}
              className="flex items-start gap-3 p-3 rounded-lg border bg-card hover:bg-muted/30 transition-colors"
            >
              <span className="text-xl mt-0.5 shrink-0">{tour.icon}</span>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-medium truncate">{tour.name}</p>
                  {isDone && (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  )}
                </div>
                <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">{tour.description}</p>
                <p className="text-xs text-muted-foreground/60 mt-1">{tour.steps} steps</p>
              </div>
              <button
                onClick={() => isDone ? handleRestartTour(tour) : handleStartTour(tour)}
                className="shrink-0 flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium bg-primary/10 text-primary hover:bg-primary/20 transition-colors"
                title={isDone ? "Restart this tour" : "Start this tour"}
              >
                {isDone ? <RotateCcw className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                {isDone ? "Restart" : "Start"}
              </button>
            </div>
          );
        })}
      </div>

      {/* Reset all */}
      <div className="rounded-lg border border-dashed border-muted-foreground/30 p-4 text-center">
        <Compass className="w-6 h-6 text-muted-foreground/40 mx-auto mb-2" />
        <p className="text-xs text-muted-foreground mb-3">Want to restart the full onboarding experience from scratch?</p>
        <button
          onClick={handleResetAll}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border border-muted-foreground/30 text-muted-foreground hover:bg-muted/50 hover:text-foreground transition-colors"
        >
          <RotateCcw className="w-3 h-3" />
          Reset All Tours
        </button>
      </div>
      <div className="h-6" />
    </ScrollArea>
  );
}

// ─── What's New Tab ─────────────────────────────────────────────────────────

const CHANGELOG: Array<{
  version: string;
  date: string;
  type: "feature" | "improvement" | "fix";
  title: string;
  description: string;
}> = [
  { version: "v1.4.0", date: "Mar 2026", type: "feature", title: "Role-Based Onboarding Wizard", description: "New 5-step setup wizard with role selector (Loan Officer, Admin, Investor) that personalises module defaults and tour recommendations." },
  { version: "v1.4.0", date: "Mar 2026", type: "feature", title: "What's New Changelog Panel", description: "This panel! Stay informed about new features and improvements without re-running the full onboarding tour." },
  { version: "v1.4.0", date: "Mar 2026", type: "feature", title: "Profile Settings with Change Role", description: "Update your role preference anytime from the sidebar user menu to re-trigger module defaults and tour recommendations." },
  { version: "v1.3.0", date: "Feb 2026", type: "feature", title: "Onboarding Analytics Dashboard", description: "Super Admins can now view tour completion rates, step drop-off analysis, and session trends in the Admin panel." },
  { version: "v1.3.0", date: "Feb 2026", type: "feature", title: "Daily Onboarding Alert Cron", description: "Automated daily check that notifies admins when the onboarding completion rate drops below 70%." },
  { version: "v1.3.0", date: "Feb 2026", type: "improvement", title: "Mobile-Responsive Onboarding Modal", description: "Onboarding wizard now scales properly on mobile devices with 44px touch-friendly buttons and stacked layout." },
  { version: "v1.2.0", date: "Feb 2026", type: "feature", title: "Guided Tours in Help Panel", description: "Six interactive guided tours (Dashboard, Leads, Deal Structuring, Workspace, Servicing, Documents) accessible from the Tours tab." },
  { version: "v1.2.0", date: "Feb 2026", type: "feature", title: "Contextual Form Help Tooltips", description: "30+ inline help tooltips on complex lending fields (LTV, DSCR, DTI) to reduce support tickets for technical concepts." },
  { version: "v1.2.0", date: "Feb 2026", type: "feature", title: "Video Tutorial Library", description: "12 video tutorials covering all major features, accessible from the Videos tab in this Help panel." },
  { version: "v1.1.0", date: "Jan 2026", type: "feature", title: "Interactive Risk Comparison Charts", description: "Three interactive charts (Bar, Line, Radar) comparing default probability, approval odds, and LTV across all loan structure alternatives." },
  { version: "v1.1.0", date: "Jan 2026", type: "fix", title: "Risk Analysis Error Fix", description: "Fixed runtime crash on Deal Detail page caused by unprotected .reduce() calls on empty structure arrays." },
  { version: "v1.0.0", date: "Dec 2025", type: "feature", title: "Platform Launch", description: "Initial release of LendAutomate — Private Lending Platform with deal origination, loan servicing, fund management, and e-sign workflows." },
];

const TYPE_CONFIG = {
  feature: { label: "New", icon: Star, color: "bg-blue-100 text-blue-700 border-blue-200" },
  improvement: { label: "Improved", icon: Zap, color: "bg-amber-100 text-amber-700 border-amber-200" },
  fix: { label: "Fixed", icon: Bug, color: "bg-green-100 text-green-700 border-green-200" },
};

function WhatsNewTab() {
  const [filter, setFilter] = useState<"all" | "feature" | "improvement" | "fix">("all");
  const filtered = filter === "all" ? CHANGELOG : CHANGELOG.filter((c) => c.type === filter);

  return (
    <ScrollArea className="flex-1 px-5 py-4 h-full overflow-hidden">
      {/* Filter buttons */}
      <div className="flex gap-1.5 mb-4 flex-wrap">
        {(["all", "feature", "improvement", "fix"] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`text-xs px-2.5 py-1 rounded-full border transition-colors capitalize ${
              filter === f
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-background text-muted-foreground border-border hover:bg-muted"
            }`}
          >
            {f === "all" ? "All Updates" : f === "feature" ? "New Features" : f === "improvement" ? "Improvements" : "Bug Fixes"}
          </button>
        ))}
      </div>

      {/* Changelog entries grouped by version */}
      {(() => {
        const versions = [...new Set(filtered.map((c) => c.version))];
        return versions.map((version) => {
          const entries = filtered.filter((c) => c.version === version);
          const date = entries[0]?.date ?? "";
          return (
            <div key={version} className="mb-6">
              <div className="flex items-center gap-2 mb-3">
                <span className="text-xs font-bold text-primary bg-primary/10 px-2 py-0.5 rounded">{version}</span>
                <span className="text-xs text-muted-foreground">{date}</span>
                <div className="flex-1 h-px bg-border" />
              </div>
              <div className="space-y-3">
                {entries.map((entry, i) => {
                  const cfg = TYPE_CONFIG[entry.type];
                  const Icon = cfg.icon;
                  return (
                    <div key={i} className="flex gap-3 p-3 rounded-lg border bg-card hover:bg-muted/30 transition-colors">
                      <div className={`mt-0.5 w-5 h-5 rounded flex items-center justify-center shrink-0 border ${cfg.color}`}>
                        <Icon className="w-3 h-3" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-medium">{entry.title}</span>
                          <span className={`text-[10px] px-1.5 py-0.5 rounded border font-medium ${cfg.color}`}>{cfg.label}</span>
                        </div>
                        <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">{entry.description}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        });
      })()}
      <div className="h-6" />
    </ScrollArea>
  );
}

// ─── Keyword Highlighting Utility ───────────────────────────────────────────

/**
 * Converts a section title into a URL-safe slug for use as a hash anchor.
 * e.g. "Creating a New Lead" → "creating-a-new-lead"
 */
export function slugify(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-");
}

/**
 * Splits `text` around occurrences of `query` (case-insensitive) and returns
 * an array of React nodes where each match is wrapped in a <mark> element.
 * Used to highlight matched keywords in search result snippets.
 */
function highlightMatch(text: string, query: string): React.ReactNode[] {
  if (!query.trim()) return [text];
  const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`(${escaped})`, 'gi');
  const parts = text.split(regex);
  return parts.map((part, i) =>
    regex.test(part) ? (
      <mark
        key={i}
        className="bg-yellow-200 dark:bg-yellow-800/60 text-foreground rounded-sm px-0.5 font-semibold not-italic"
      >
        {part}
      </mark>
    ) : (
      part
    )
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

interface HelpPanelProps {
  open: boolean;
  onClose: () => void;
}

export function HelpPanel({ open, onClose }: HelpPanelProps) {
  const [location, navigate] = useLocation();
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState("guide");
  const [copiedSection, setCopiedSection] = useState<string | null>(null);
  const { unreadCount, markChangelogRead, initialSection: ctxInitialSection, refreshPinnedCount } = useHelp();
  const exportPdfMutation = trpc.helpPreferences.exportPinnedSectionsPdf.useMutation();
  const [pinnedSearch, setPinnedSearch] = useState("");
  const { user } = useAuth();
  const { data: onboardingStatus } = trpc.onboarding.getStatus.useQuery(undefined, { staleTime: 300_000 });
  const searchRef = useRef<HTMLInputElement>(null);
  // Map from section title → DOM element ref (for hash-scroll)
  const sectionItemRefs = useRef<Map<string, HTMLDivElement>>(new Map());

  // ── Recent searches (localStorage) ──────────────────────────────────────────
  const RECENT_SEARCHES_KEY = "help_panel_recent_searches";
  // Track which chip (by index) is keyboard-focused (-1 = none)
  const [focusedChipIndex, setFocusedChipIndex] = useState<number>(-1);
  const chipRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const MAX_RECENT = 5;

  function loadRecentSearches(): string[] {
    try {
      const raw = localStorage.getItem(RECENT_SEARCHES_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.slice(0, MAX_RECENT) : [];
    } catch {
      return [];
    }
  }

  function saveRecentSearches(queries: string[]): void {
    try {
      localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(queries.slice(0, MAX_RECENT)));
    } catch { /* ignore */ }
  }

  const [recentSearches, setRecentSearches] = useState<string[]>(() => loadRecentSearches());

  function addRecentSearch(query: string): void {
    const q = query.trim();
    if (!q) return;
    setRecentSearches((prev) => {
      const deduped = [q, ...prev.filter((s) => s !== q)].slice(0, MAX_RECENT);
      saveRecentSearches(deduped);
      return deduped;
    });
  }

  function removeRecentSearch(query: string): void {
    setRecentSearches((prev) => {
      const updated = prev.filter((s) => s !== query);
      saveRecentSearches(updated);
      return updated;
    });
  }

  function clearRecentSearches(): void {
    setRecentSearches([]);
    try { localStorage.removeItem(RECENT_SEARCHES_KEY); } catch { /* ignore */ }
  }

  /** Keyboard navigation for recent search chips.
   * ArrowRight / ArrowLeft: move focus between chips.
   * Delete / Backspace: remove the focused chip and shift focus left.
   * Escape: return focus to the search input.
   */
  function handleChipsKeyDown(e: React.KeyboardEvent<HTMLDivElement>): void {
    if (recentSearches.length === 0) return;
    const last = recentSearches.length - 1;
    if (e.key === "ArrowRight") {
      e.preventDefault();
      const next = focusedChipIndex < last ? focusedChipIndex + 1 : 0;
      setFocusedChipIndex(next);
      chipRefs.current[next]?.focus();
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      const prev = focusedChipIndex > 0 ? focusedChipIndex - 1 : last;
      setFocusedChipIndex(prev);
      chipRefs.current[prev]?.focus();
    } else if ((e.key === "Delete" || e.key === "Backspace") && focusedChipIndex >= 0) {
      e.preventDefault();
      const q = recentSearches[focusedChipIndex];
      removeRecentSearch(q);
      // After removal, focus the chip to the left (or first if we were at 0)
      const newFocus = focusedChipIndex > 0 ? focusedChipIndex - 1 : 0;
      setFocusedChipIndex(newFocus);
      // Defer focus until state updates
      setTimeout(() => chipRefs.current[newFocus]?.focus(), 0);
    } else if (e.key === "Escape") {
      setFocusedChipIndex(-1);
      searchRef.current?.focus();
    }
  }

  // ── Pinned / starred sections (server-synced + localStorage fallback) ──────────────────────────────────────────────
  // A pinned section is identified by a composite key: "route::sectionTitle"
  const PINNED_SECTIONS_KEY = "help_panel_pinned_sections";

  function loadPinnedSectionsLocal(): string[] {
    try {
      const raw = localStorage.getItem(PINNED_SECTIONS_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function savePinnedSectionsLocal(pins: string[]): void {
    try {
      localStorage.setItem(PINNED_SECTIONS_KEY, JSON.stringify(pins));
    } catch { /* ignore */ }
  }

  const [pinnedSections, setPinnedSections] = useState<string[]>(() => loadPinnedSectionsLocal());

  // Load from server on mount (overrides localStorage if server has data)
  const { data: serverPins } = trpc.helpPreferences.getPinnedSections.useQuery(undefined, {
    staleTime: 5 * 60 * 1000,
    retry: false,
  });
  const savePinnedMutation = trpc.helpPreferences.savePinnedSections.useMutation();
  // ── DB video tutorials for current page ───────────────────────────────────
  const { data: dbVideos = [] } = trpc.helpVideos.list.useQuery(
    { route: location },
    { staleTime: 5 * 60 * 1000, retry: false }
  );
  // ── Search analytics tracking ─────────────────────────────────────────────
  const trackSearchMutation = trpc.helpSearchAnalytics.trackSearch.useMutation();
  const trackSectionClickMutation = trpc.helpSearchAnalytics.trackSectionClick.useMutation();
  // Sync server -> local state once on mount; also refresh the badge countt
  useEffect(() => {
    if (serverPins !== undefined) {
      if (serverPins.length > 0) {
        setPinnedSections(serverPins);
        savePinnedSectionsLocal(serverPins);
      }
      // Always refresh the badge so it reflects the server-synced count on login
      refreshPinnedCount();
    }
  }, [serverPins]); // eslint-disable-line react-hooks/exhaustive-deps

  function savePinnedSections(pins: string[]): void {
    savePinnedSectionsLocal(pins);
    savePinnedMutation.mutate({ pinnedSections: pins });
  }

  // ── DnD sensors for drag-to-reorder ─────────────────────────────────────────────────────
  const dndSensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  function handlePinnedDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    setPinnedSections((prev) => {
      const oldIndex = prev.indexOf(active.id as string);
      const newIndex = prev.indexOf(over.id as string);
      if (oldIndex === -1 || newIndex === -1) return prev;
      const next = arrayMove(prev, oldIndex, newIndex);
      savePinnedSections(next);
      return next;
    });
  }

  function makePinKey(route: string, sectionTitle: string): string {
    return `${route}::${sectionTitle}`;
  }

  function isSectionPinned(route: string, sectionTitle: string): boolean {
    return pinnedSections.includes(makePinKey(route, sectionTitle));
  }

  function togglePinSection(route: string, sectionTitle: string): void {
    const key = makePinKey(route, sectionTitle);
    setPinnedSections((prev) => {
      const isCurrentlyPinned = prev.includes(key);
      const next = isCurrentlyPinned
        ? prev.filter((k) => k !== key)
        : [...prev, key];
      savePinnedSections(next);
      // Show "Open Pinned tab" toast the first time a section is pinned
      if (!isCurrentlyPinned && prev.length === 0) {
        toast("Section pinned!", {
          description: "Access all pinned sections from the Pinned tab.",
          action: {
            label: "Open Pinned tab",
            onClick: () => setActiveTab("pinned"),
          },
          duration: 5000,
        });
      }
      return next;
    });
    // Refresh the sidebar badge count
    setTimeout(refreshPinnedCount, 50);
  }

  /**
   * Resolve ctxInitialSection (which may be a raw slug from the URL hash) to
   * the actual section title by scanning HELP_CONTENT for the current route.
   * Falls back to the raw value so legacy ?section= exact-title links still work.
   */
  const resolvedInitialSection = useMemo<string | null>(() => {
    if (!ctxInitialSection) return null;
    const pageHelp = HELP_CONTENT[location];
    if (!pageHelp) return ctxInitialSection;
    // Try exact match first (legacy ?section= links)
    const exact = pageHelp.sections.find((s) => s.title === ctxInitialSection);
    if (exact) return exact.title;
    // Try slug match (new #section-slug links)
    const bySlug = pageHelp.sections.find(
      (s) => slugify(s.title) === ctxInitialSection
    );
    return bySlug ? bySlug.title : ctxInitialSection;
  }, [ctxInitialSection, location]);

  // Auto-clear the unread badge and focus search whenever the panel is opened
  useEffect(() => {
    if (open) {
      markChangelogRead();
      // Small delay to let the Sheet animation complete before focusing
      const timer = setTimeout(() => searchRef.current?.focus(), 150);
      return () => clearTimeout(timer);
    }
  }, [open, markChangelogRead]);

  // Hash-scroll: when the panel opens with a resolved initial section, scroll
  // that accordion item into view after the Sheet slide-in animation (300 ms).
  useEffect(() => {
    if (!open || !resolvedInitialSection) return;
    const timer = setTimeout(() => {
      const el = sectionItemRefs.current.get(resolvedInitialSection);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }, 350); // slightly after the 300 ms Sheet animation
    return () => clearTimeout(timer);
  }, [open, resolvedInitialSection]);
  const help = getHelpForPath(location);
  // Merge DB videos with hardcoded videos: DB videos override placeholders by matching title/sectionTitle
  const allVideos = useMemo(() => {
    const base = collectVideos(help);
    if (dbVideos.length === 0) return base;
    // Build a map from title (lowercased) -> DB video
    const dbMap = new Map(dbVideos.map((v) => [v.title.toLowerCase(), v]));
    const dbSectionMap = new Map(
      dbVideos.filter((v) => v.sectionTitle).map((v) => [(v.sectionTitle ?? "").toLowerCase(), v])
    );
    // Replace placeholders; add new DB videos not in base
    const merged = base.map((v) => {
      const dbMatch = dbMap.get(v.title.toLowerCase()) ?? dbSectionMap.get(v.title.toLowerCase());
      if (dbMatch && IS_PLACEHOLDER(v.embedUrl)) {
        return { ...v, embedUrl: dbMatch.embedUrl, thumbnailUrl: dbMatch.thumbnailUrl ?? v.thumbnailUrl, duration: dbMatch.duration ?? v.duration, description: dbMatch.description ?? v.description };
      }
      return v;
    });
    // Append DB videos not already in base
    const baseTitles = new Set(base.map((v) => v.title.toLowerCase()));
    for (const dv of dbVideos) {
      if (!baseTitles.has(dv.title.toLowerCase())) {
        merged.push({ title: dv.title, duration: dv.duration ?? "", embedUrl: dv.embedUrl, thumbnailUrl: dv.thumbnailUrl ?? undefined, description: dv.description ?? undefined });
      }
    }
    return merged;
  }, [help, dbVideos]);

  // Derive pinned section objects for the current page (must be after `help` is defined)
  const pinnedForPage = useMemo(() => {
    if (!help) return [];
    const allSections = [
      ...(help.sections ?? []),
      ...(help.additionalSections ?? []),
    ];
    return allSections.filter((s) => isSectionPinned(location, s.title));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pinnedSections, location, help]);

  // Copy a deep link to a specific section to the clipboard.
  // `route` defaults to the current page; pass an explicit route for global results.
  function copyLinkToSection(sectionTitle: string, route?: string) {
    const targetRoute = route ?? location;
    const slug = slugify(sectionTitle);
    const url = `${window.location.origin}${targetRoute}#${slug}`;
    navigator.clipboard.writeText(url).then(() => {
      const key = `${targetRoute}#${slug}`;
      setCopiedSection(key);
      setTimeout(() => setCopiedSection((prev) => (prev === key ? null : prev)), 2000);
      toast("Link copied", {
        description: "Section link copied to clipboard — paste it in Slack or email.",
        duration: 2500,
      });
    }).catch(() => {
      toast.error("Could not copy link");
    });
  }

   const filteredSections = search.trim()
    ? help.sections.filter(
        (s) =>
          s.title.toLowerCase().includes(search.toLowerCase()) ||
          s.content.toLowerCase().includes(search.toLowerCase())
      )
    : help.sections;
  const filteredVideos = search.trim()
    ? allVideos.filter(
        (v) =>
          v.title.toLowerCase().includes(search.toLowerCase()) ||
          (v.description ?? "").toLowerCase().includes(search.toLowerCase())
      )
    : allVideos;

  // ── Global search across ALL pages ──────────────────────────────────────────
  type GlobalResult = {
    route: string;
    pageTitle: string;
    section: HelpSection;
  };
  const globalResults = useMemo<GlobalResult[]>(() => {
    const q = search.trim().toLowerCase();
    if (!q) return [];
    const results: GlobalResult[] = [];
    const allContent = { ...HELP_CONTENT };
    for (const [route, pageHelp] of Object.entries(allContent)) {
      // Skip current page — already shown in filteredSections above
      if (route === location) continue;
      // Match page title / summary
      const pageTitleMatch =
        pageHelp.pageTitle.toLowerCase().includes(q) ||
        pageHelp.summary.toLowerCase().includes(q);
      for (const section of pageHelp.sections) {
        const sectionMatch =
          section.title.toLowerCase().includes(q) ||
          section.content.toLowerCase().includes(q);
        if (pageTitleMatch || sectionMatch) {
          results.push({ route, pageTitle: pageHelp.pageTitle, section });
        }
      }
      // Also match tips
      if (pageHelp.tips) {
        for (const tip of pageHelp.tips) {
          if (tip.toLowerCase().includes(q)) {
            results.push({
              route,
              pageTitle: pageHelp.pageTitle,
              section: { title: "Pro Tips", content: tip },
            });
          }
        }
      }
    }
    return results.slice(0, 40);
  }, [search, location]);

  // Group global results by page
  const globalResultsByPage = useMemo(() => {
    const map = new Map<string, { pageTitle: string; route: string; sections: HelpSection[] }>();
    for (const r of globalResults) {
      if (!map.has(r.route)) {
        map.set(r.route, { pageTitle: r.pageTitle, route: r.route, sections: [] });
      }
      map.get(r.route)!.sections.push(r.section);
    }
    return Array.from(map.values());
  }, [globalResults]);

  // ── Analytics tracking ───────────────────────────────────────────────────────
  const trackEvent = trpc.helpAnalytics.trackEvent.useMutation();
  // Track search events (debounced)
  const searchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const trackSearch = useCallback((query: string) => {
    if (!query.trim()) return;
    if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
    searchDebounceRef.current = setTimeout(() => {
      trackEvent.mutate({
        pageId: location,
        helpSectionId: "search",
        eventType: "search",
        searchQuery: query.trim(),
      });
      // Also track in the new search analytics table
      const q = query.trim().toLowerCase();
      const localResultCount = help?.sections.filter(
        (s) => s.title.toLowerCase().includes(q) || s.content.toLowerCase().includes(q)
      ).length ?? 0;
      trackSearchMutation.mutate({
        query: query.trim(),
        resultCount: localResultCount,
        source: "guide",
      });
    }, 800);
  }, [location, trackEvent, help, trackSearchMutation]);

  // Track panel open event
  useEffect(() => {
    if (open) {
      trackEvent.mutate({
        pageId: location,
        helpSectionId: "panel",
        eventType: "view",
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  return (
    <Sheet open={open} onOpenChange={(v) => !v && onClose()}>
      <SheetContent side="right" className="w-full sm:max-w-md p-0 flex flex-col h-screen max-h-screen gap-0">
        {/* Header */}
        <SheetHeader className="px-5 pt-5 pb-4 border-b shrink-0 gap-0 p-0">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
              <BookOpen className="w-4 h-4 text-primary" />
            </div>
            <div>
              <SheetTitle className="text-base leading-tight">{help.pageTitle}</SheetTitle>
              <p className="text-xs text-muted-foreground mt-0.5">Page Guide</p>
            </div>
          </div>
          <p className="text-sm text-muted-foreground mt-2 leading-relaxed">{help.summary}</p>
        </SheetHeader>

        {/* Search */}
        <div className="px-5 pt-3 pb-2 border-b shrink-0">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
            <Input
              ref={searchRef}
              placeholder="Search all help content…"
              value={search}
              onChange={(e) => { setSearch(e.target.value); trackSearch(e.target.value); }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && search.trim()) addRecentSearch(search.trim());
              }}
              onBlur={() => { if (search.trim()) addRecentSearch(search.trim()); }}
              className="pl-8 h-8 text-sm"
            />
          </div>
          {/* Recent searches chips — shown only when search bar is empty */}
          {!search.trim() && recentSearches.length > 0 && (
            <div className="mt-2 mb-1">
              <div className="flex items-center justify-between mb-1">
                <span className="flex items-center gap-1 text-[10px] text-muted-foreground font-medium uppercase tracking-wide">
                  <History className="w-3 h-3" />
                  Recent
                </span>
                <button
                  onClick={clearRecentSearches}
                  className="text-[10px] text-muted-foreground hover:text-foreground transition-colors"
                  title="Clear recent searches"
                >
                  Clear all
                </button>
              </div>
              <div
                className="flex flex-wrap gap-1.5"
                role="group"
                aria-label="Recent searches"
                onKeyDown={handleChipsKeyDown}
              >
                {recentSearches.map((q, idx) => (
                  <span
                    key={q}
                    className="inline-flex items-center gap-1 bg-muted/60 hover:bg-muted text-xs text-foreground rounded-full px-2.5 py-0.5 cursor-pointer transition-colors group/chip"
                  >
                    <button
                      ref={(el) => { chipRefs.current[idx] = el; }}
                      tabIndex={0}
                      className="max-w-[120px] truncate focus:outline-none focus-visible:ring-1 focus-visible:ring-primary rounded"
                      onClick={() => { setSearch(q); trackSearch(q); }}
                      onFocus={() => setFocusedChipIndex(idx)}
                      onBlur={() => setFocusedChipIndex(-1)}
                      aria-label={`Search for ${q}`}
                    >
                      {q}
                    </button>
                    <button
                      onClick={(e) => { e.stopPropagation(); removeRecentSearch(q); }}
                      className="opacity-0 group-hover/chip:opacity-100 transition-opacity text-muted-foreground hover:text-foreground ml-0.5 focus:opacity-100"
                      title={`Remove "${q}" from recent searches`}
                      aria-label={`Remove ${q} from recent searches`}
                      tabIndex={-1}
                    >
                      <X className="w-2.5 h-2.5" />
                    </button>
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Tabs: Guide / Videos / Tours */}
        <Tabs value={activeTab} onValueChange={(v) => { setActiveTab(v); if (v === "whats-new") markChangelogRead(); }} className="flex-1 flex flex-col overflow-hidden min-h-0 gap-0">
          <TabsList className="mx-5 mt-2 mb-2 shrink-0 h-8 w-auto self-start">
            <TabsTrigger value="guide" className="text-xs h-6 px-3 gap-1.5">
              <BookOpen className="w-3 h-3" />
              Guide
              {search.trim() && (
                <span className="ml-0.5 inline-flex items-center justify-center min-w-[16px] h-4 rounded-full bg-primary/15 text-primary text-[10px] font-bold px-1">
                  {filteredSections.length + globalResults.length}
                </span>
              )}
            </TabsTrigger>
            <TabsTrigger value="videos" className="text-xs h-6 px-3 gap-1.5">
              <Video className="w-3 h-3" />
              Videos
              {allVideos.length > 0 && (
                <span className="ml-0.5 inline-flex items-center justify-center w-4 h-4 rounded-full bg-primary/15 text-primary text-[10px] font-bold">
                  {allVideos.length}
                </span>
              )}
            </TabsTrigger>
            <TabsTrigger value="tours" className="text-xs h-6 px-3 gap-1.5">
              <Compass className="w-3 h-3" />
              Tours
            </TabsTrigger>
            <TabsTrigger value="whats-new" className="text-xs h-6 px-3 gap-1.5">
              <Sparkles className="w-3 h-3" />
              What's New
              {unreadCount > 0 && (
                <span className="ml-0.5 inline-flex items-center justify-center min-w-[16px] h-4 rounded-full bg-red-500 text-white text-[10px] font-bold px-1">
                  {unreadCount}
                </span>
              )}
            </TabsTrigger>
            <TabsTrigger value="pinned" className="text-xs h-6 px-3 gap-1.5">
              <Star className="w-3 h-3" />
              Pinned
              {pinnedSections.length > 0 && (
                <span className="ml-0.5 inline-flex items-center justify-center min-w-[16px] h-4 rounded-full bg-amber-500/20 text-amber-600 text-[10px] font-bold px-1">
                  {pinnedSections.length}
                </span>
              )}
            </TabsTrigger>
          </TabsList>

          {/* Guide Tab */}
          <TabsContent value="guide" className="flex-1 overflow-hidden mt-0 data-[state=active]:flex data-[state=active]:flex-col min-h-0">
            <ScrollArea className="flex-1 px-5 py-4 h-full overflow-hidden">
              {/* Top-level page videos */}
              {!search && help.videos && help.videos.length > 0 && (
                <div className="mb-4">
                  {help.videos.map((v, i) => (
                    <VideoCard key={i} video={v} />
                  ))}
                </div>
              )}

              {/* Pinned sections group — shown only when not searching */}
              {!search.trim() && pinnedForPage.length > 0 && (
                <div className="mb-4">
                  <div className="flex items-center gap-1.5 mb-2">
                    <Star className="w-3 h-3 text-amber-500 fill-amber-500" />
                    <span className="text-[10px] font-semibold text-amber-600 uppercase tracking-wide">Pinned</span>
                  </div>
                  <Accordion type="multiple" className="space-y-1" defaultValue={ctxInitialSection ? [ctxInitialSection] : undefined}>
                    {pinnedForPage.map((section) => (
                      <AccordionItem
                        key={`pinned-${section.title}`}
                        value={`pinned-${section.title}`}
                        className="border border-amber-200/60 rounded-lg px-3 bg-amber-50/30 dark:bg-amber-900/10 group/item"
                      >
                        <AccordionTrigger className="text-sm font-medium py-3 hover:no-underline">
                          <span className="flex items-center gap-2 flex-1 min-w-0">
                            <ChevronRight className="w-3.5 h-3.5 text-amber-500 shrink-0 transition-transform duration-200 [[data-state=open]_&]:rotate-90" />
                            <span className="truncate">{section.title}</span>
                          </span>
                          {/* Unpin button */}
                          <button
                            onClick={(e) => { e.stopPropagation(); togglePinSection(location, section.title); }}
                            title="Unpin this section"
                            aria-label="Unpin this section"
                            className="ml-2 shrink-0 p-1 rounded opacity-0 group-hover/item:opacity-100 focus:opacity-100 transition-all hover:bg-amber-100/60 text-amber-500"
                          >
                            <StarOff className="w-3.5 h-3.5" />
                          </button>
                        </AccordionTrigger>
                        <AccordionContent className="text-sm text-muted-foreground leading-relaxed pb-3 pt-0">
                          {section.content}
                          {section.video && <VideoCard video={section.video} />}
                        </AccordionContent>
                      </AccordionItem>
                    ))}
                  </Accordion>
                </div>
              )}

              {filteredSections.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">
                  {globalResultsByPage.length > 0
                    ? `No results on this page for "${search}" — see results from other pages below`
                    : `No results for "${search}"`}
                </p>
              ) : (
                <Accordion
                  type="multiple"
                  defaultValue={[
                    ...(resolvedInitialSection ? [resolvedInitialSection] : []),
                    ...(filteredSections[0]?.title && filteredSections[0].title !== resolvedInitialSection ? [filteredSections[0].title] : []),
                  ]}
                  className="space-y-1"
                >
                  {filteredSections.map((section) => (
                    <AccordionItem
                      key={section.title}
                      value={section.title}
                      ref={(el) => {
                        if (el) sectionItemRefs.current.set(section.title, el as unknown as HTMLDivElement);
                        else sectionItemRefs.current.delete(section.title);
                      }}
                      className="border rounded-lg px-3 data-[state=open]:bg-muted/30 group/item"
                    >
                      <AccordionTrigger className="text-sm font-medium py-3 hover:no-underline">
                        <span className="flex items-center gap-2 flex-1 min-w-0">
                          <ChevronRight className="w-3.5 h-3.5 text-primary shrink-0 transition-transform duration-200 [[data-state=open]_&]:rotate-90" />
                          <span className="truncate">{search.trim() ? highlightMatch(section.title, search) : section.title}</span>
                          {section.video && (
                            <span className="inline-flex items-center gap-0.5 text-[10px] font-normal text-primary/70 bg-primary/10 px-1.5 py-0.5 rounded-full shrink-0">
                              <Play className="w-2.5 h-2.5 fill-primary/70" />
                              video
                            </span>
                          )}
                        </span>
                        {/* Star/pin button — visible on hover */}
                        {(() => {
                          const pinned = isSectionPinned(location, section.title);
                          return (
                            <button
                              onClick={(e) => { e.stopPropagation(); togglePinSection(location, section.title); }}
                              title={pinned ? "Unpin this section" : "Pin this section"}
                              aria-label={pinned ? "Unpin this section" : "Pin this section"}
                              className={`ml-1 shrink-0 transition-all p-1 rounded hover:bg-muted ${
                                pinned
                                  ? "opacity-100 text-amber-500"
                                  : "opacity-0 group-hover/item:opacity-100 focus:opacity-100 text-muted-foreground hover:text-amber-400"
                              }`}
                            >
                              {pinned
                                ? <Star className="w-3.5 h-3.5 fill-amber-500" />
                                : <Star className="w-3.5 h-3.5" />}
                            </button>
                          );
                        })()}
                        {/* Copy-link button — visible on hover, shows tick when copied */}
                        {(() => {
                          const key = `${location}#${slugify(section.title)}`;
                          const isCopied = copiedSection === key;
                          return (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                copyLinkToSection(section.title);
                              }}
                              title={isCopied ? "Link copied!" : "Copy link to this section"}
                              aria-label={isCopied ? "Link copied!" : "Copy link to this section"}
                              className={`ml-1 shrink-0 transition-all p-1 rounded hover:bg-muted ${
                                isCopied
                                  ? "opacity-100 text-green-500"
                                  : "opacity-0 group-hover/item:opacity-100 focus:opacity-100 text-muted-foreground hover:text-foreground"
                              }`}
                            >
                              {isCopied
                                ? <CheckCheck className="w-3.5 h-3.5" />
                                : <Link2 className="w-3.5 h-3.5" />}
                            </button>
                          );
                        })()}
                      </AccordionTrigger>
                      <AccordionContent className="text-sm text-muted-foreground leading-relaxed pb-3 pt-0">
                        {search.trim() ? highlightMatch(section.content, search) : section.content}
                        {section.video && <VideoCard video={section.video} />}
                      </AccordionContent>
                    </AccordionItem>
                  ))}
                </Accordion>
              )}

              {/* Tips */}
              {!search && help.tips && help.tips.length > 0 && (
                <div className="mt-5 rounded-lg bg-primary/5 border border-primary/15 p-4">
                  <p className="text-xs font-semibold text-primary mb-2 uppercase tracking-wide">Pro Tips</p>
                  <ul className="space-y-2">
                    {help.tips.map((tip, i) => (
                      <li key={i} className="flex items-start gap-2 text-xs text-muted-foreground">
                        <span className="mt-0.5 w-4 h-4 rounded-full bg-primary/15 text-primary flex items-center justify-center text-[10px] font-bold shrink-0">
                          {i + 1}
                        </span>
                        {tip}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {/* Global search results — other pages */}
              {search.trim() && globalResultsByPage.length > 0 && (
                <div className="mt-5">
                  <p className="text-xs font-semibold text-muted-foreground mb-2 uppercase tracking-wide flex items-center gap-1.5">
                    <Search className="w-3 h-3" />
                    Results from other pages ({globalResults.length})
                  </p>
                  <div className="space-y-3">
                    {globalResultsByPage.map((pg) => (
                      <div key={pg.route} className="border rounded-lg overflow-hidden">
                        <div className="flex items-center justify-between px-3 py-2 bg-muted/20 border-b">
                          <span className="text-xs font-semibold text-foreground">{pg.pageTitle}</span>
                          <button
                            onClick={() => {
                              // Navigate to the page with the first matching section as a hash anchor
                              // so the Help Panel on the destination page auto-scrolls to that section.
                              const firstSlug = pg.sections[0] ? slugify(pg.sections[0].title) : null;
                              const target = firstSlug ? `${pg.route}#${firstSlug}` : pg.route;
                              // Track the section click
                              if (pg.sections[0]) {
                                trackSectionClickMutation.mutate({
                                  query: search,
                                  clickedRoute: pg.route,
                                  clickedSection: pg.sections[0].title,
                                  source: "global",
                                });
                              }
                              navigate(target);
                              setSearch("");
                              onClose();
                            }}
                            className="text-[10px] text-primary hover:underline flex items-center gap-0.5"
                          >
                            Go to page <ChevronRight className="w-3 h-3" />
                          </button>
                        </div>
                        <div className="divide-y">
                          {pg.sections.map((s, i) => {
                            const key = `${pg.route}#${slugify(s.title)}`;
                            const isCopied = copiedSection === key;
                            return (
                              <div key={i} className="px-3 py-2 group/gresult flex items-start gap-2">
                                <div className="flex-1 min-w-0">
                                  <p className="text-xs font-medium text-foreground">{highlightMatch(s.title, search)}</p>
                                  <p className="text-[11px] text-muted-foreground mt-0.5 line-clamp-2 leading-snug">{highlightMatch(s.content, search)}</p>
                                </div>
                                <button
                                  onClick={() => copyLinkToSection(s.title, pg.route)}
                                  title={isCopied ? "Link copied!" : "Copy link to this section"}
                                  aria-label={isCopied ? "Link copied!" : "Copy link to this section"}
                                  className={`shrink-0 mt-0.5 transition-all p-1 rounded hover:bg-muted ${
                                    isCopied
                                      ? "opacity-100 text-green-500"
                                      : "opacity-0 group-hover/gresult:opacity-100 focus:opacity-100 text-muted-foreground hover:text-foreground"
                                  }`}
                                >
                                  {isCopied
                                    ? <CheckCheck className="w-3 h-3" />
                                    : <Link2 className="w-3 h-3" />}
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              <div className="h-6" />
            </ScrollArea>
          </TabsContent>
          {/* Videos Tab */}
          <TabsContent value="videos" className="flex-1 overflow-hidden mt-0 data-[state=active]:flex data-[state=active]:flex-col min-h-0">
            <ScrollArea className="flex-1 px-5 py-4 h-full overflow-hidden">
              {filteredVideos.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <Video className="w-10 h-10 text-muted-foreground/30 mb-3" />
                  <p className="text-sm font-medium text-muted-foreground">
                    {search ? `No videos match "${search}"` : "No videos for this page yet"}
                  </p>
                  <p className="text-xs text-muted-foreground/60 mt-1">
                    Check back as we add more tutorials.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {filteredVideos.map((video, i) => (
                    <VideoCard key={i} video={video} />
                  ))}
                </div>
              )}
              <div className="h-6" />
            </ScrollArea>
          </TabsContent>

          {/* Tours Tab */}
          <TabsContent value="tours" className="flex-1 overflow-hidden mt-0 data-[state=active]:flex data-[state=active]:flex-col min-h-0">
            <ToursTab onClose={onClose} />
          </TabsContent>

          {/* What's New Tab */}
          <TabsContent value="whats-new" className="flex-1 overflow-hidden mt-0 data-[state=active]:flex data-[state=active]:flex-col min-h-0">
            <WhatsNewTab />
          </TabsContent>

          {/* Pinned Tab — aggregates all pinned sections from every page */}
          <TabsContent value="pinned" className="flex-1 overflow-hidden mt-0 data-[state=active]:flex data-[state=active]:flex-col min-h-0">
            <ScrollArea className="flex-1 px-5 py-4 h-full overflow-hidden">
              {pinnedSections.length > 0 && (
                <div className="relative mb-3">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
                  <input
                    type="text"
                    placeholder="Filter pinned sections…"
                    value={pinnedSearch}
                    onChange={(e) => setPinnedSearch(e.target.value)}
                    className="w-full pl-7 pr-3 py-1.5 text-xs bg-muted/50 border border-border rounded-md focus:outline-none focus:ring-1 focus:ring-ring placeholder:text-muted-foreground"
                  />
                  {pinnedSearch && (
                    <button
                      onClick={() => setPinnedSearch("")}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              )}
              {pinnedSections.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-center gap-3">
                  <Star className="w-8 h-8 text-amber-300" />
                  <p className="text-sm font-medium text-foreground">No pinned sections yet</p>
                  <p className="text-xs text-muted-foreground max-w-[220px]">
                    Hover any section in the Guide tab and click the ★ star icon to pin it here for quick access.
                  </p>
                  <button
                    onClick={() => setActiveTab("guide")}
                    className="mt-1 inline-flex items-center gap-1.5 text-xs font-medium text-amber-600 hover:text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-md px-3 py-1.5 transition-colors"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    Browse Guide
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="flex items-center justify-between mb-3">
                    <p className="text-[10px] text-muted-foreground flex items-center gap-1">
                      <GripVertical className="w-3 h-3" />
                      Drag cards to reorder
                    </p>
                    <button
                      onClick={() => {
                        // Build shareable URL with ?pins= query param
                        const pinsParam = pinnedSections.join(",");
                        const shareUrl = `${window.location.origin}${window.location.pathname}?pins=${encodeURIComponent(pinsParam)}`;
                        navigator.clipboard.writeText(shareUrl);
                        toast.success("Share link copied to clipboard");
                      }}
                      className="text-[10px] text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1 mr-2"
                    >
                      <Share2 className="w-3 h-3" />
                      Share Link
                    </button>
                    <button
                      onClick={async () => {
                        try {
                          // Resolve pinned sections from HELP_CONTENT
                          const sections = pinnedSections.map((pinKey) => {
                            const sepIdx = pinKey.indexOf("::");
                            if (sepIdx === -1) return null;
                            const route = pinKey.slice(0, sepIdx);
                            const sectionTitle = pinKey.slice(sepIdx + 2);
                            const pageHelp = HELP_CONTENT[route];
                            if (!pageHelp) return null;
                            const section = pageHelp.sections.find((s) => s.title === sectionTitle);
                            if (!section) return null;
                            return {
                              route,
                              pageTitle: pageHelp.pageTitle,
                              sectionTitle: section.title,
                              content: section.content,
                            };
                          }).filter((s): s is NonNullable<typeof s> => s !== null);
                          if (sections.length === 0) {
                            toast.error("No sections to export");
                            return;
                          }
                          const result = await exportPdfMutation.mutateAsync({
                            sections,
                            firmName: onboardingStatus?.tenantName ?? undefined,
                            userName: user?.name ?? undefined,
                            logoUrl: (onboardingStatus as any)?.logoUrl ?? undefined,
                          });
                          // Trigger download
                          const link = document.createElement("a");
                          link.href = `data:application/pdf;base64,${result.base64}`;
                          // Build filename: "acme-lending-help-guide-2026-04-02.pdf"
                          const slugFirm = (onboardingStatus?.tenantName ?? "help")
                            .toLowerCase()
                            .replace(/[^a-z0-9]+/g, "-")
                            .replace(/^-+|-+$/g, "");
                          const dateStr = new Date().toISOString().split("T")[0];
                          link.download = `${slugFirm}-help-guide-${dateStr}.pdf`;
                          link.click();
                          toast.success("PDF downloaded");
                        } catch (err) {
                          console.error(err);
                          toast.error("Failed to generate PDF");
                        }
                      }}
                      disabled={exportPdfMutation.isPending}
                      className="text-[10px] text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1 disabled:opacity-50"
                    >
                      {exportPdfMutation.isPending ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <Download className="w-3 h-3" />
                      )}
                      Download PDF
                    </button>
                  </div>
                  {/* Flat sortable list — each pinned key is one draggable card */}
                  <DndContext
                    sensors={dndSensors}
                    collisionDetection={closestCenter}
                    onDragEnd={handlePinnedDragEnd}
                  >
                    <SortableContext items={pinnedSections} strategy={verticalListSortingStrategy}>
                      <div className="space-y-2">
                        {pinnedSections.map((pinKey) => {
                          const sepIdx = pinKey.indexOf("::");
                          if (sepIdx === -1) return null;
                          const route = pinKey.slice(0, sepIdx);
                          const sectionTitle = pinKey.slice(sepIdx + 2);
                          const pageHelp = HELP_CONTENT[route];
                          if (!pageHelp) return null;
                          const section = pageHelp.sections.find((s) => s.title === sectionTitle);
                          if (!section) return null;
                          // Apply search filter
                          if (pinnedSearch) {
                            const q = pinnedSearch.toLowerCase();
                            const matchesTitle = section.title.toLowerCase().includes(q);
                            const matchesPage = (pageHelp.pageTitle || route).toLowerCase().includes(q);
                            if (!matchesTitle && !matchesPage) return null;
                          }
                          const copyKey = `${route}#${slugify(section.title)}`;
                          const isCopied = copiedSection === copyKey;
                          return (
                            <SortablePinnedCard
                              key={pinKey}
                              id={pinKey}
                              route={route}
                              section={section}
                              pageTitle={pageHelp.pageTitle}
                              isCopied={isCopied}
                              onNavigate={() => { navigate(route); onClose(); }}
                              onUnpin={() => togglePinSection(route, section.title)}
                              onCopyLink={() => copyLinkToSection(section.title, route)}
                            />
                          );
                        })}
                        {/* No results state */}
                        {pinnedSearch && pinnedSections.every((pinKey) => {
                          const sepIdx = pinKey.indexOf("::");
                          if (sepIdx === -1) return true;
                          const route = pinKey.slice(0, sepIdx);
                          const sectionTitle = pinKey.slice(sepIdx + 2);
                          const pageHelp = HELP_CONTENT[route];
                          if (!pageHelp) return true;
                          const section = pageHelp.sections.find((s) => s.title === sectionTitle);
                          if (!section) return true;
                          const q = pinnedSearch.toLowerCase();
                          return !section.title.toLowerCase().includes(q) && !(pageHelp.pageTitle || route).toLowerCase().includes(q);
                        }) && (
                          <p className="text-xs text-muted-foreground text-center py-4">
                            No pinned sections match “{pinnedSearch}”
                          </p>
                        )}
                      </div>
                    </SortableContext>
                  </DndContext>
                  {/* Clear all pinned */}
                  <div className="pt-3 pb-1 flex justify-center">
                    <button
                      onClick={() => {
                        setPinnedSections([]);
                        try { localStorage.removeItem(PINNED_SECTIONS_KEY); } catch { /* ignore */ }
                      }}
                      className="text-xs text-muted-foreground hover:text-foreground transition-colors"
                    >
                      Clear all pinned sections
                    </button>
                  </div>
                </div>
              )}
            </ScrollArea>
          </TabsContent>
        </Tabs>

        {/* Footer */}
        <div className="px-5 py-3 border-t shrink-0 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="text-xs text-muted-foreground">
              {help.sections.length} sections
            </Badge>
            {allVideos.length > 0 && (
              <Badge variant="outline" className="text-xs text-primary/70 border-primary/20 gap-1">
                <Play className="w-2.5 h-2.5 fill-primary/70" />
                {allVideos.length} {allVideos.length === 1 ? "video" : "videos"}
              </Badge>
            )}
          </div>
          <Button variant="ghost" size="sm" className="text-xs h-7" onClick={onClose}>
            Close
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

// ─── SortablePinnedCard ──────────────────────────────────────────────────────

interface SortablePinnedCardProps {
  id: string;
  route: string;
  section: HelpSection;
  pageTitle: string;
  isCopied: boolean;
  onNavigate: () => void;
  onUnpin: () => void;
  onCopyLink: () => void;
}

function SortablePinnedCard({
  id,
  route,
  section,
  pageTitle,
  isCopied,
  onNavigate,
  onUnpin,
  onCopyLink,
}: SortablePinnedCardProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    zIndex: isDragging ? 50 : undefined,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="group/pincard border border-amber-200/60 rounded-lg bg-amber-50/30 dark:bg-amber-900/10"
    >
      <Accordion type="multiple">
        <AccordionItem
          value={`pinned-sortable-${id}`}
          className="border-none"
        >
          <AccordionTrigger className="text-sm font-medium px-3 py-3 hover:no-underline">
            <span className="flex items-center gap-2 flex-1 min-w-0">
              {/* Drag handle */}
              <span
                {...attributes}
                {...listeners}
                className="shrink-0 cursor-grab active:cursor-grabbing text-muted-foreground/40 hover:text-muted-foreground transition-colors touch-none"
                title="Drag to reorder"
                aria-label="Drag to reorder"
                onClick={(e) => e.stopPropagation()}
              >
                <GripVertical className="w-3.5 h-3.5" />
              </span>
              <span className="flex flex-col min-w-0 text-left">
                <span className="truncate leading-snug">{section.title}</span>
                <span className="text-[10px] text-muted-foreground font-normal">{pageTitle}</span>
              </span>
            </span>
            {/* Go to page */}
            <button
              onClick={(e) => { e.stopPropagation(); onNavigate(); }}
              title={`Go to ${pageTitle}`}
              aria-label={`Go to ${pageTitle}`}
              className="ml-1 shrink-0 p-1 rounded opacity-0 group-hover/pincard:opacity-100 focus:opacity-100 transition-all hover:bg-muted text-muted-foreground hover:text-foreground"
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
            {/* Unpin button */}
            <button
              onClick={(e) => { e.stopPropagation(); onUnpin(); }}
              title="Unpin this section"
              aria-label="Unpin this section"
              className="ml-1 shrink-0 p-1 rounded opacity-0 group-hover/pincard:opacity-100 focus:opacity-100 transition-all hover:bg-amber-100/60 text-amber-500"
            >
              <StarOff className="w-3.5 h-3.5" />
            </button>
            {/* Copy link button */}
            <button
              onClick={(e) => { e.stopPropagation(); onCopyLink(); }}
              title={isCopied ? "Link copied!" : "Copy link"}
              aria-label={isCopied ? "Link copied!" : "Copy link to section"}
              className={`ml-1 shrink-0 p-1 rounded transition-all hover:bg-muted ${
                isCopied
                  ? "opacity-100 text-green-500"
                  : "opacity-0 group-hover/pincard:opacity-100 focus:opacity-100 text-muted-foreground hover:text-foreground"
              }`}
            >
              {isCopied ? <CheckCheck className="w-3.5 h-3.5" /> : <Link2 className="w-3.5 h-3.5" />}
            </button>
          </AccordionTrigger>
          <AccordionContent className="text-sm text-muted-foreground leading-relaxed px-3 pb-3 pt-0">
            {section.content}
            {section.video && <VideoCard video={section.video} />}
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </div>
  );
}

// ─── Trigger Button ───────────────────────────────────────────────────────────

interface HelpButtonProps {
  onClick: () => void;
  className?: string;
}

export function HelpButton({ onClick, className = "" }: HelpButtonProps) {
  const { unreadCount, pinnedCount } = useHelp();
  return (
    <button
      onClick={onClick}
      title={pinnedCount > 0 ? `Help & Guide — ${pinnedCount} pinned section${pinnedCount !== 1 ? 's' : ''}` : "Help & Guide"}
      className={`relative flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-sidebar-foreground/60 hover:text-sidebar-foreground hover:bg-sidebar-accent transition-colors w-full ${className}`}
    >
      <span className="relative shrink-0">
        <HelpCircle className="w-4 h-4" />
        {/* Red badge: changelog unread count — top-right of icon */}
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 inline-flex items-center justify-center min-w-[14px] h-3.5 rounded-full bg-red-500 text-white text-[9px] font-bold px-0.5 leading-none">
            {unreadCount}
          </span>
        )}
        {/* Amber dot badge: pinned sections count — bottom-right of icon */}
        {pinnedCount > 0 && (
          <span
            title={`${pinnedCount} pinned section${pinnedCount !== 1 ? 's' : ''}`}
            className="absolute -bottom-1 -right-1 inline-flex items-center justify-center w-3 h-3 rounded-full bg-amber-500 border border-sidebar-background"
          />
        )}
      </span>
      <span>Help &amp; Guide</span>
    </button>
  );
}
