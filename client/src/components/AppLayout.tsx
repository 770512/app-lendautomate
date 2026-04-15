import { useAuth } from "@/_core/hooks/useAuth";
import { useLocation, useSearch } from "wouter";
import { type ReactNode, useState, useEffect } from "react";
import { HelpPanel, HelpButton } from "@/components/HelpPanel";
import { HelpProvider, useHelp } from "@/contexts/HelpContext";
import { OnboardingWizard } from "@/components/OnboardingWizard";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  LayoutDashboard, Users, Shield, Building2, Activity,
  LogOut, ChevronRight, Menu, X, Settings, UserPlus,
  Briefcase, DollarSign, PieChart, UserCheck, Home, BarChart2, Zap,
  AlertTriangle, ChevronDown, CalendarClock, FileText, HelpCircle, Plug, Gavel, Brain, GitBranch,
  FolderOpen, ShieldCheck, CheckSquare, MessageSquare, FileSignature, Palette, Bell, Search, Share2, PenLine, ClipboardList,
  ArrowRightLeft,
  Banknote,
  FileWarning,
  ShieldAlert,
} from "lucide-react";
import { SimpleSearchBar } from "./SimpleSearchBar";
import { CommandPalette } from "./CommandPalette";
import { useCopilotQuery } from "@/contexts/CopilotQueryContext";
import { NotificationCounter } from "./NotificationCounter";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { ShortcutCheatSheet } from "./ShortcutCheatSheet";
import { ProfileSettingsModal } from "@/components/ProfileSettingsModal";
