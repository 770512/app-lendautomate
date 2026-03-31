/**
 * GroupedTabNav — two-level tab navigation
 *
 * Renders a row of group pills, then a row of tab triggers for the active group.
 * Keeps the flat `value` / `onValueChange` API so existing TabsContent blocks
 * need zero changes.
 *
 * Usage:
 *   <Tabs value={activeTab} onValueChange={handleTabChange}>
 *     <GroupedTabNav groups={GROUPS} activeTab={activeTab} onTabChange={handleTabChange} />
 *     <TabsContent value="schedule">…</TabsContent>
 *     …
 *   </Tabs>
 */

import { cn } from "@/lib/utils";

export interface TabItem {
  value: string;
  label: React.ReactNode;
  /** Optional: hide this tab entirely (e.g. conditional tabs) */
  hidden?: boolean;
}

export interface TabGroup {
  id: string;
  label: string;
  tabs: TabItem[];
}

interface GroupedTabNavProps {
  groups: TabGroup[];
  activeTab: string;
  onTabChange: (value: string) => void;
  className?: string;
}

export function GroupedTabNav({ groups, activeTab, onTabChange, className }: GroupedTabNavProps) {
  // Determine which group owns the active tab
  const activeGroup = groups.find(g => g.tabs.some(t => t.value === activeTab)) ?? groups[0];
  const visibleTabs = activeGroup.tabs.filter(t => !t.hidden);

  return (
    <div className={cn("space-y-0", className)}>
      {/* Group pills */}
      <div className="flex items-center gap-1 px-1 pb-0 border-b bg-muted/30">
        {groups.map(group => {
          const isActive = group.id === activeGroup.id;
          const groupTabs = group.tabs.filter(t => !t.hidden);
          if (groupTabs.length === 0) return null;
          return (
            <button
              key={group.id}
              onClick={() => {
                // Jump to the first tab in this group
                const first = groupTabs[0];
                if (first) onTabChange(first.value);
              }}
              className={cn(
                "relative px-3.5 py-2 text-sm font-medium transition-colors rounded-t-md -mb-px border border-transparent",
                isActive
                  ? "bg-background border-border border-b-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground hover:bg-background/60"
              )}
            >
              {group.label}
            </button>
          );
        })}
      </div>

      {/* Tab strip for active group */}
      <div className="flex items-center gap-0.5 flex-wrap px-1 pt-1 pb-1 bg-background border-b">
        {visibleTabs.map(tab => {
          const isActive = tab.value === activeTab;
          return (
            <button
              key={tab.value}
              onClick={() => onTabChange(tab.value)}
              className={cn(
                "px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap",
                isActive
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted"
              )}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
