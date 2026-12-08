import * as React from "react";
import type { User } from "firebase/auth";
import { toast } from "sonner";

import { AppSidebar } from "@/components/app-sidebar";
import { ChartAreaInteractive } from "@/components/chart-area-interactive";
import { DataTable } from "@/components/data-table";
import { NotificationsSheet } from "@/components/notifications-sheet";
import { SiteHeader } from "@/components/site-header";
import { ThemeProvider } from "@/components/theme-provider";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { Toaster } from "@/components/ui/sonner";
import {
  initGoogleAuth,
  signInWithGoogleSheets,
  signOutGoogleSheets,
} from "@/lib/googleAuth";
import { formatHumanError, formatReceiptSummary } from "@/lib/humanize";
import { ActivityPage } from "@/pages/ActivityPage";
import { HelpPage } from "@/pages/HelpPage";
import { HowItWorksPage } from "@/pages/HowItWorksPage";
import { SettingsPage } from "@/pages/SettingsPage";
import { Step1ConnectPage } from "@/pages/Step1ConnectPage";
import { Step2DestinationPage } from "@/pages/Step2DestinationPage";
import { Step3EventsPage } from "@/pages/Step3EventsPage";
import {
  DEFAULT_CONFIG,
  type DestinationReceipt,
  type DiscoveredCatalog,
  type EventListenerConfig,
  type HttpDestination,
  type NotificationItem,
  type PlatformConfig,
  type RelayStatus,
  type SheetColumnMapping,
  type TransactionRecord,
} from "@/types/events";

type AppRoute =
  | "/dashboard"
  | "/connect"
  | "/destination"
  | "/events"
  | "/activity"
  | "/how-it-works"
  | "/help"
  | "/settings";

const ROUTE_TITLES: Record<AppRoute, string> = {
  "/dashboard": "Dashboard",
  "/connect": "Step 1: Connect Site",
  "/destination": "Step 2: Destinations",
  "/events": "Step 3: Track Events",
  "/activity": "Live Activity",
  "/how-it-works": "How It Works",
  "/help": "Help",
  "/settings": "Settings",
};

function normalizeRoute(pathname: string): AppRoute {
  if (
    pathname === "/connect" ||
    pathname === "/destination" ||
    pathname === "/events" ||
    pathname === "/activity" ||
    pathname === "/how-it-works" ||
    pathname === "/help" ||
    pathname === "/settings"
  ) {
    return pathname;
  }
  return "/dashboard";
}

const EMPTY_DISCOVERED: DiscoveredCatalog = {
  connectedDomains: [],
  buttonClicks: [],
  pageVisits: [],
  apiEvents: [],
};

const EMPTY_RELAY: RelayStatus = {
  connected: false,
  spreadsheetId: "",
  spreadsheetTitle: "",
  sheetName: "",
  spreadsheetUrl: "",
  connectedByEmail: "",
  connectedAt: "",
};

function RowHookShell() {
  const [route, setRoute] = React.useState<AppRoute>(() =>
    normalizeRoute(window.location.pathname),
  );
  const [config, setConfig] = React.useState<PlatformConfig>(DEFAULT_CONFIG);
  const [relay, setRelay] = React.useState<RelayStatus>(EMPTY_RELAY);
  const [discovered, setDiscovered] =
    React.useState<DiscoveredCatalog>(EMPTY_DISCOVERED);
  const [transactions, setTransactions] = React.useState<TransactionRecord[]>(
    [],
  );
  const [notifications, setNotifications] = React.useState<NotificationItem[]>(
    [],
  );

  // Google Auth session
  const [googleUser, setGoogleUser] = React.useState<User | null>(null);
  const [googleToken, setGoogleToken] = React.useState<string | null>(null);
  const [authBusy, setAuthBusy] = React.useState(false);
  const [authError, setAuthError] = React.useState("");

  // UI overlays & progress helpers
  const [searchOpen, setSearchOpen] = React.useState(false);
  const [notificationsOpen, setNotificationsOpen] = React.useState(false);
  const [openNewEventSignal, setOpenNewEventSignal] = React.useState(0);
  const [snippetCopied, setSnippetCopied] = React.useState<boolean>(() => {
    try {
      return localStorage.getItem("rowhook_snippet_copied") === "1";
    } catch {
      return false;
    }
  });

  const navigate = React.useCallback((nextUrl: string) => {
    const normalized = normalizeRoute(nextUrl);
    setRoute(normalized);
    if (window.location.pathname !== normalized) {
      window.history.pushState({}, "", normalized);
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  React.useEffect(() => {
    const onPopState = () => {
      setRoute(normalizeRoute(window.location.pathname));
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const loadConfig = React.useCallback(async () => {
    try {
      const res = await fetch("/api/config");
      if (!res.ok) return;
      const data = await res.json();
      if (data.config) setConfig(data.config);
      if (data.relay) setRelay(data.relay);
      if (data.discovered) setDiscovered(data.discovered);
    } catch {
      // Keep current state if temporary fetch error occurs
    }
  }, []);

  const loadTransactions = React.useCallback(async () => {
    try {
      const res = await fetch("/api/transactions");
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.transactions)) setTransactions(data.transactions);
      if (data.discovered) setDiscovered(data.discovered);
      if (Array.isArray(data.notifications)) {
        setNotifications(data.notifications);
      }
    } catch {
      // Keep current feed on transient network glitch
    }
  }, []);

  React.useEffect(() => {
    void loadConfig();
    void loadTransactions();
    const timer = window.setInterval(() => {
      void loadTransactions();
    }, 6000);
    return () => window.clearInterval(timer);
  }, [loadConfig, loadTransactions]);

  React.useEffect(() => {
    const unsubscribe = initGoogleAuth(
      (user, token) => {
        setGoogleUser(user);
        setGoogleToken(token);
        setAuthError("");
      },
      () => {
        setGoogleUser(null);
        setGoogleToken(null);
      },
    );
    return () => unsubscribe();
  }, []);

  const handleSignInGoogle = React.useCallback(async () => {
    setAuthBusy(true);
    setAuthError("");
    try {
      const { user, accessToken } = await signInWithGoogleSheets();
      setGoogleUser(user);
      setGoogleToken(accessToken);
      toast.success(`Signed in as ${user.email || user.displayName || "Google User"}`);
    } catch (err) {
      const msg = formatHumanError(err);
      setAuthError(msg);
      toast.error(msg);
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const handleSignOutGoogle = React.useCallback(async () => {
    try {
      await signOutGoogleSheets();
      await fetch("/api/relay/disconnect", { method: "POST" });
      setGoogleUser(null);
      setGoogleToken(null);
      setRelay((prev) => ({ ...prev, connected: false }));
      toast.success("Signed out of Google.");
    } catch (err) {
      toast.error(formatHumanError(err));
    }
  }, []);

  const saveConfigPatch = React.useCallback(
    async (patch: Partial<PlatformConfig>) => {
      const res = await fetch("/api/config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Could not save settings.");
      }
      if (data.config) setConfig(data.config);
    },
    [],
  );

  const handleSaveColumns = React.useCallback(
    async (columns: SheetColumnMapping[]) => {
      await saveConfigPatch({ columns });
    },
    [saveConfigPatch],
  );

  const handleDestinationsChanged = React.useCallback(
    (nextDests: HttpDestination[]) => {
      setConfig((prev) => ({ ...prev, httpDestinations: nextDests }));
    },
    [],
  );

  const handleToggleListener = React.useCallback(
    async (id: string, enabled: boolean) => {
      const nextListeners = config.listeners.map((l) =>
        l.id === id ? { ...l, enabled } : l,
      );
      try {
        await saveConfigPatch({ listeners: nextListeners });
        toast.success(enabled ? "Event turned on." : "Event paused.");
      } catch (err) {
        toast.error(formatHumanError(err));
      }
    },
    [config.listeners, saveConfigPatch],
  );

  const handleTestListenerFromDashboard = React.useCallback(
    async (listener: EventListenerConfig) => {
      try {
        const res = await fetch("/api/events", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            event_name: listener.eventName,
            listener_type: listener.type,
            listener_id: listener.id,
            page_url: window.location.origin + "/dashboard-test",
            page_title: "Dashboard Test",
            accessible_name: listener.buttonText || listener.name,
            aria_role: listener.type === "submit" ? "form" : "button",
            landmark: "Dashboard",
            payload: { test: true, ...(listener.staticFields || {}) },
          }),
        });
        const data = await res.json();
        await loadTransactions();
        const receipts: DestinationReceipt[] = Array.isArray(data.receipts)
          ? data.receipts
          : [];
        if (res.ok && data.ok) {
          const msg =
            receipts.length > 0
              ? receipts.map(formatReceiptSummary).join(" · ")
              : "Test event saved.";
          toast.success(msg);
        } else {
          toast.error(formatHumanError(data.error || "Test event failed."));
        }
      } catch (err) {
        toast.error(formatHumanError(err));
      }
    },
    [loadTransactions],
  );

  const handleClearTransactions = React.useCallback(async () => {
    try {
      const res = await fetch("/api/transactions", { method: "DELETE" });
      if (!res.ok) throw new Error("Could not clear activity log.");
      setTransactions([]);
      toast.success("Activity log cleared.");
    } catch (err) {
      toast.error(formatHumanError(err));
    }
  }, []);

  const handleMarkNotificationsRead = React.useCallback(async () => {
    try {
      await fetch("/api/notifications/read", { method: "POST" });
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    } catch {
      // Ignore
    }
  }, []);

  const handleClearNotifications = React.useCallback(async () => {
    try {
      await fetch("/api/notifications", { method: "DELETE" });
      setNotifications([]);
    } catch {
      // Ignore
    }
  }, []);

  const handleQuickCreate = React.useCallback(() => {
    navigate("/events");
    setOpenNewEventSignal((n) => n + 1);
  }, [navigate]);

  const handleCopySnippet = React.useCallback(() => {
    setSnippetCopied(true);
    try {
      localStorage.setItem("rowhook_snippet_copied", "1");
    } catch {
      // Ignore storage errors
    }
  }, []);

  const unreadCount = notifications.filter((n) => !n.read).length;
  const connectedDestinationCount =
    (relay.connected ? 1 : 0) +
    config.httpDestinations.filter((d) => d.enabled).length;
  const activeEventsCount = config.listeners.filter((l) => l.enabled).length;

  const step1Done =
    discovered.connectedDomains.length > 0 || snippetCopied;
  const step2Done = connectedDestinationCount > 0;
  const step3Done = activeEventsCount > 0 && transactions.length > 0;

  const sidebarUser = googleUser
    ? {
        name: googleUser.displayName || "Google Account",
        email: googleUser.email || "",
        avatar: googleUser.photoURL || "",
      }
    : {
        name: "RowHook Workspace",
        email: relay.connectedByEmail || "Not signed into Google",
        avatar: "",
      };

  const appOrigin = window.location.origin;

  return (
    <SidebarProvider
      style={
        {
          "--sidebar-width": "calc(var(--spacing) * 72)",
          "--header-height": "calc(var(--spacing) * 12)",
        } as React.CSSProperties
      }
    >
      <AppSidebar
        variant="inset"
        activePath={route}
        onNavigate={navigate}
        onQuickCreate={handleQuickCreate}
        onOpenNotifications={() => setNotificationsOpen(true)}
        onOpenSearch={() => setSearchOpen(true)}
        unreadCount={unreadCount}
        connectedDestinationCount={connectedDestinationCount}
        activeEventsCount={activeEventsCount}
        step1Done={step1Done}
        step2Done={step2Done}
        user={sidebarUser}
        isSignedIn={Boolean(googleUser || googleToken)}
        onSignOut={() => void handleSignOutGoogle()}
      />
      <SidebarInset>
        <SiteHeader
          title={ROUTE_TITLES[route]}
          searchOpen={searchOpen}
          onSearchOpenChange={setSearchOpen}
          onNavigate={navigate}
          onOpenNotifications={() => setNotificationsOpen(true)}
        />
        <div className="flex flex-1 flex-col">
          <div className="@container/main flex flex-1 flex-col gap-2">
            {route === "/dashboard" && (
              <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
                <div className="px-4 lg:px-6">
                  <ChartAreaInteractive transactions={transactions} />
                </div>
                <DataTable
                  transactions={transactions}
                  listeners={config.listeners}
                  discovered={discovered}
                  relay={relay}
                  httpDestinations={config.httpDestinations}
                  onNavigate={navigate}
                  onOpenNewEvent={handleQuickCreate}
                  onToggleListener={(id, enabled) =>
                    void handleToggleListener(id, enabled)
                  }
                  onTestListener={(listener) =>
                    void handleTestListenerFromDashboard(listener)
                  }
                />
              </div>
            )}

            {route === "/connect" && (
              <Step1ConnectPage
                appOrigin={appOrigin}
                discovered={discovered}
                snippetCopied={snippetCopied}
                step1Done={step1Done}
                step2Done={step2Done}
                step3Done={step3Done}
                onCopySnippet={handleCopySnippet}
                onNavigate={navigate}
              />
            )}

            {route === "/destination" && (
              <Step2DestinationPage
                config={config}
                relay={relay}
                googleUser={googleUser}
                googleToken={googleToken}
                authBusy={authBusy}
                authError={authError}
                step1Done={step1Done}
                step2Done={step2Done}
                step3Done={step3Done}
                onSignInGoogle={handleSignInGoogle}
                onSignOutGoogle={handleSignOutGoogle}
                onRelayChanged={setRelay}
                onSaveColumns={handleSaveColumns}
                onDestinationsChanged={handleDestinationsChanged}
                onNavigate={navigate}
              />
            )}

            {route === "/events" && (
              <Step3EventsPage
                config={config}
                relay={relay}
                discovered={discovered}
                openNewEventSignal={openNewEventSignal}
                step1Done={step1Done}
                step2Done={step2Done}
                step3Done={step3Done}
                onSaveConfig={saveConfigPatch}
                onAfterTestEvent={loadTransactions}
                onNavigate={navigate}
              />
            )}

            {route === "/activity" && (
              <ActivityPage
                transactions={transactions}
                onRefresh={loadTransactions}
                onClearTransactions={handleClearTransactions}
              />
            )}

            {route === "/how-it-works" && (
              <HowItWorksPage appOrigin={appOrigin} onNavigate={navigate} />
            )}

            {route === "/help" && <HelpPage />}

            {route === "/settings" && (
              <SettingsPage config={config} onSaveConfig={saveConfigPatch} />
            )}
          </div>
        </div>
      </SidebarInset>

      <NotificationsSheet
        open={notificationsOpen}
        onOpenChange={setNotificationsOpen}
        notifications={notifications}
        onMarkAllRead={() => void handleMarkNotificationsRead()}
        onClearAll={() => void handleClearNotifications()}
      />
    </SidebarProvider>
  );
}

export default function App() {
  return (
    <ThemeProvider defaultTheme="dark" storageKey="vite-ui-theme">
      <RowHookShell />
      <Toaster richColors closeButton />
    </ThemeProvider>
  );
}
