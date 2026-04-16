/**
 * CommandPalette — global Cmd+K search overlay
 *
 * Opens on Cmd+K (Mac) / Ctrl+K (Windows/Linux).
 * Searches loans, deals, and leads in real-time.
 * Also provides quick navigation shortcuts to common pages.
 */

import { useEffect, useState, useCallback } from "react";
import { useLocation } from "wouter";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import { Badge } from "@/components/ui/badge";
import { trpc } from "@/lib/trpc";
import {
  FileText,
  Briefcase,
  Users,
  LayoutDashboard,
  Building2,
  TrendingUp,
  ClipboardList,
  Settings,
  Bot,
  BarChart2,
  AlertTriangle,
  CheckSquare,
} from "lucide-react";

// ─── Quick navigation shortcuts ─────────────────────────────────────────────

const NAV_SHORTCUTS = [
  { label: "Dashboard", href: "/", icon: LayoutDashboard },
  { label: "Loans", href: "/loans", icon: FileText },
  { label: "Deals", href: "/deals", icon: Briefcase },
  { label: "Leads", href: "/leads", icon: Users },
  { label: "Funds", href: "/funds", icon: Building2 },
  { label: "Collections", href: "/collections", icon: AlertTriangle },
  { label: "Tasks", href: "/tasks", icon: CheckSquare },
  { label: "Reports", href: "/reports", icon: BarChart2 },
  { label: "AI Copilot", href: "/copilot", icon: Bot },
  { label: "Automation", href: "/automation", icon: TrendingUp },
  { label: "Compliance", href: "/compliance", icon: ClipboardList },
  { label: "Settings", href: "/settings", icon: Settings },
];

// ─── Type badge colours ──────────────────────────────────────────────────────

const TYPE_COLORS: Record<string, string> = {
  loan: "bg-emerald-100 text-emerald-800",
  deal: "bg-blue-100 text-blue-800",
  lead: "bg-amber-100 text-amber-800",
};

const TYPE_ICONS: Record<string, React.ElementType> = {
  loan: FileText,
  deal: Briefcase,
  lead: Users,
};

// ─── Component ───────────────────────────────────────────────────────────────

export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [, navigate] = useLocation();

  // Open on Cmd+K / Ctrl+K
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setOpen(prev => !prev);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  // Debounced search — only fire when query is >= 2 chars
  const { data, isFetching } = trpc.globalSearch.search.useQuery(
    { query },
    {
      enabled: query.trim().length >= 2,
      placeholderData: 'keepPrevious' as any,
    }
  );

  const results = data?.results ?? [];

  const handleSelect = useCallback(
    (href: string) => {
      setOpen(false);
      setQuery("");
      navigate(href);
    },
    [navigate]
  );

  return (
    <CommandDialog open={open} onOpenChange={setOpen}>
      <CommandInput
        placeholder="Search loans, deals, leads… or type a page name"
        value={query}
        onValueChange={setQuery}
      />
      <CommandList>
        {/* Search results */}
        {query.trim().length >= 2 && (
          <>
            {isFetching && results.length === 0 && (
              <CommandEmpty>Searching…</CommandEmpty>
            )}
            {!isFetching && results.length === 0 && (
              <CommandEmpty>No results for "{query}"</CommandEmpty>
            )}
            {results.length > 0 && (
              <>
                {/* Loans */}
                {results.filter(r => r.type === "loan").length > 0 && (
                  <CommandGroup heading="Loans">
                    {results
                      .filter(r => r.type === "loan")
                      .map(r => {
                        const Icon = TYPE_ICONS[r.type];
                        return (
                          <CommandItem
                            key={`${r.type}-${r.id}`}
                            value={`${r.type}-${r.id}-${r.title}-${r.subtitle}`}
                            onSelect={() => handleSelect(r.href)}
                            className="flex items-center gap-3 cursor-pointer"
                          >
                            <Icon className="h-4 w-4 text-muted-foreground shrink-0" />
                            <div className="flex flex-col min-w-0">
                              <span className="font-medium truncate">{r.title}</span>
                              <span className="text-xs text-muted-foreground truncate">{r.subtitle}</span>
                            </div>
                            {r.badge && (
                              <Badge
                                variant="secondary"
                                className={`ml-auto text-xs shrink-0 ${TYPE_COLORS[r.type] ?? ""}`}
                              >
                                {r.badge}
                              </Badge>
                            )}
                          </CommandItem>
                        );
                      })}
                  </CommandGroup>
                )}

                {/* Deals */}
                {results.filter(r => r.type === "deal").length > 0 && (
                  <CommandGroup heading="Deals">
                    {results
                      .filter(r => r.type === "deal")
                      .map(r => {
                        const Icon = TYPE_ICONS[r.type];
                        return (
                          <CommandItem
                            key={`${r.type}-${r.id}`}
                            value={`${r.type}-${r.id}-${r.title}-${r.subtitle}`}
                            onSelect={() => handleSelect(r.href)}
                            className="flex items-center gap-3 cursor-pointer"
                          >
                            <Icon className="h-4 w-4 text-muted-foreground shrink-0" />
                            <div className="flex flex-col min-w-0">
                              <span className="font-medium truncate">{r.title}</span>
                              <span className="text-xs text-muted-foreground truncate">{r.subtitle}</span>
                            </div>
                            {r.badge && (
                              <Badge
                                variant="secondary"
                                className={`ml-auto text-xs shrink-0 ${TYPE_COLORS[r.type] ?? ""}`}
                              >
                                {r.badge}
                              </Badge>
                            )}
                          </CommandItem>
                        );
                      })}
                  </CommandGroup>
                )}

                {/* Leads */}
                {results.filter(r => r.type === "lead").length > 0 && (
                  <CommandGroup heading="Leads">
                    {results
                      .filter(r => r.type === "lead")
                      .map(r => {
                        const Icon = TYPE_ICONS[r.type];
                        return (
                          <CommandItem
                            key={`${r.type}-${r.id}`}
                            value={`${r.type}-${r.id}-${r.title}-${r.subtitle}`}
                            onSelect={() => handleSelect(r.href)}
                            className="flex items-center gap-3 cursor-pointer"
                          >
                            <Icon className="h-4 w-4 text-muted-foreground shrink-0" />
                            <div className="flex flex-col min-w-0">
                              <span className="font-medium truncate">{r.title}</span>
                              <span className="text-xs text-muted-foreground truncate">{r.subtitle}</span>
                            </div>
                            {r.badge && (
                              <Badge
                                variant="secondary"
                                className={`ml-auto text-xs shrink-0 ${TYPE_COLORS[r.type] ?? ""}`}
                              >
                                {r.badge}
                              </Badge>
                            )}
                          </CommandItem>
                        );
                      })}
                  </CommandGroup>
                )}
                <CommandSeparator />
              </>
            )}
          </>
        )}

        {/* Quick navigation — always visible */}
        <CommandGroup heading="Quick Navigation">
          {NAV_SHORTCUTS.filter(s =>
            query.trim().length < 2 ||
            s.label.toLowerCase().includes(query.toLowerCase())
          ).map(s => (
            <CommandItem
              key={s.href}
              value={`nav-${s.label}`}
              onSelect={() => handleSelect(s.href)}
              className="flex items-center gap-3 cursor-pointer"
            >
              <s.icon className="h-4 w-4 text-muted-foreground shrink-0" />
              <span>{s.label}</span>
            </CommandItem>
          ))}
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}
