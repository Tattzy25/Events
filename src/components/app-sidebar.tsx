import * as React from "react";
import {
  IconActivity,
  IconBell,
  IconBolt,
  IconBook,
  IconCode,
  IconDashboard,
  IconHelp,
  IconInnerShadowTop,
  IconPlugConnected,
  IconSearch,
  IconSettings,
} from "@tabler/icons-react";

import { NavMain, type NavMainItem } from "@/components/nav-main";
import { NavSecondary, type NavSecondaryItem } from "@/components/nav-secondary";
import { NavUser } from "@/components/nav-user";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";

export interface AppSidebarProps extends React.ComponentProps<typeof Sidebar> {
  activePath: string;
  onNavigate: (url: string) => void;
  onQuickCreate: () => void;
  onOpenNotifications: () => void;
  onOpenSearch: () => void;
  unreadCount: number;
  connectedDestinationCount: number;
  activeEventsCount: number;
  step1Done: boolean;
  step2Done: boolean;
  user: {
    name: string;
    email: string;
    avatar: string;
  };
  isSignedIn: boolean;
  onSignOut: () => void;
}

export function AppSidebar({
  activePath,
  onNavigate,
  onQuickCreate,
  onOpenNotifications,
  onOpenSearch,
  unreadCount,
  connectedDestinationCount,
  activeEventsCount,
  step1Done,
  step2Done,
  user,
  isSignedIn,
  onSignOut,
  ...props
}: AppSidebarProps) {
  const navMain: NavMainItem[] = [
    {
      title: "Dashboard",
      url: "/dashboard",
      icon: IconDashboard,
    },
    {
      title: "1. Connect Site",
      url: "/connect",
      icon: IconCode,
      badge: step1Done ? "Done" : undefined,
    },
    {
      title: "2. Destinations",
      url: "/destination",
      icon: IconPlugConnected,
      badge: step2Done ? String(connectedDestinationCount) : undefined,
    },
    {
      title: "3. Track Events",
      url: "/events",
      icon: IconBolt,
      badge: activeEventsCount > 0 ? String(activeEventsCount) : undefined,
    },
    {
      title: "Live Activity",
      url: "/activity",
      icon: IconActivity,
    },
  ];

  const navSecondary: NavSecondaryItem[] = [
    {
      title: "How It Works",
      url: "/how-it-works",
      icon: IconBook,
    },
    {
      title: "Help",
      url: "/help",
      icon: IconHelp,
    },
    {
      title: "Settings",
      url: "/settings",
      icon: IconSettings,
    },
    {
      title: "Notifications",
      url: "#notifications",
      icon: IconBell,
      badge: unreadCount > 0 ? String(unreadCount) : undefined,
      action: onOpenNotifications,
    },
    {
      title: "Search",
      url: "#search",
      icon: IconSearch,
      action: onOpenSearch,
    },
  ];

  return (
    <Sidebar collapsible="offcanvas" {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              asChild
              className="data-[slot=sidebar-menu-button]:p-1.5!"
            >
              <a
                href="/dashboard"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate("/dashboard");
                }}
              >
                <IconInnerShadowTop className="size-5!" />
                <span className="text-base font-semibold">RowHook</span>
              </a>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <NavMain
          items={navMain}
          activePath={activePath}
          unreadCount={unreadCount}
          onNavigate={onNavigate}
          onQuickCreate={onQuickCreate}
          onOpenNotifications={onOpenNotifications}
        />
        <NavSecondary
          items={navSecondary}
          activePath={activePath}
          onNavigate={onNavigate}
          className="mt-auto"
        />
      </SidebarContent>
      <SidebarFooter>
        <NavUser
          user={user}
          isSignedIn={isSignedIn}
          onNavigate={onNavigate}
          onOpenNotifications={onOpenNotifications}
          onSignOut={onSignOut}
        />
      </SidebarFooter>
    </Sidebar>
  );
}
