import * as React from "react";
import {
  IconAlertCircle,
  IconArrowDown,
  IconArrowLeft,
  IconArrowRight,
  IconArrowUp,
  IconCircleCheckFilled,
  IconEdit,
  IconExternalLink,
  IconPlayerPlay,
  IconPlus,
  IconSend,
  IconTable,
  IconTrash,
  IconWebhook,
} from "@tabler/icons-react";
import { toast } from "sonner";
import type { GoogleAuthUser } from "@/lib/googleAuth";

import { OnboardingStepsBar } from "@/components/onboarding-steps-bar";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  COLUMN_SOURCE_OPTIONS,
  formatHumanError,
  formatSheetsReceipt,
} from "@/lib/humanize";
import { parseSpreadsheetId } from "@/lib/rowMapper";
import {
  createEventSpreadsheet,
  getSpreadsheetMetadata,
} from "@/lib/sheetsApi";
import type {
  HttpDestination,
  HttpDestinationHeader,
  PlatformConfig,
  RelayStatus,
  SheetColumnMapping,
} from "@/types/events";

function GoogleGIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-4 shrink-0" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.44a5.5 5.5 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.64Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.44 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.09A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.29a7.2 7.2 0 0 1 0-4.58V6.62H1.28a12 12 0 0 0 0 10.76l4-3.09Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.62l4 3.09C6.23 6.87 8.88 4.76 12 4.76Z"
      />
    </svg>
  );
}

function columnIndexToLetter(idx: number): string {
  let n = idx;
  let out = "";
  while (n >= 0) {
    out = String.fromCharCode((n % 26) + 65) + out;
    n = Math.floor(n / 26) - 1;
  }
  return out;
}

const BUILTIN_SOURCE_SET = new Set(COLUMN_SOURCE_OPTIONS.map((o) => o.value));

export function Step2DestinationPage({
  config,
  relay,
  googleUser,
  googleToken,
  authBusy,
  authError,
  step1Done,
  step2Done,
  step3Done,
  onSignInGoogle,
  onSignOutGoogle,
  onRelayChanged,
  onSaveColumns,
  onDestinationsChanged,
  onNavigate,
}: {
  config: PlatformConfig;
  relay: RelayStatus;
  googleUser: GoogleAuthUser | null;
  googleToken: string | null;
  authBusy: boolean;
  authError: string;
  step1Done: boolean;
  step2Done: boolean;
  step3Done: boolean;
  onSignInGoogle: () => Promise<void>;
  onSignOutGoogle: () => Promise<void>;
  onRelayChanged: (nextRelay: RelayStatus) => void;
  onSaveColumns: (columns: SheetColumnMapping[]) => Promise<void>;
  onDestinationsChanged: (nextDests: HttpDestination[]) => void;
  onNavigate: (url: string) => void;
}) {
  // Google Sheets state
  const [changingSheet, setChangingSheet] = React.useState(false);
  const [newSheetTitle, setNewSheetTitle] = React.useState("RowHook Website Events");
  const [newTabName, setNewTabName] = React.useState("Events");
  const [existingInput, setExistingInput] = React.useState("");
  const [loadedMeta, setLoadedMeta] = React.useState<{
    spreadsheetId: string;
    title: string;
    sheetNames: string[];
  } | null>(null);
  const [selectedTab, setSelectedTab] = React.useState("");
  const [sheetsBusy, setSheetsBusy] = React.useState(false);
  const [sheetsError, setSheetsError] = React.useState("");
  const [confirmAction, setConfirmAction] = React.useState<
    null | "create_sheet" | "connect_existing" | "write_headers"
  >(null);

  // Sheet Columns editor state (directly visible — never hidden in an accordion)
  const [draftColumns, setDraftColumns] = React.useState<SheetColumnMapping[]>(
    config.columns,
  );
  const [savingCols, setSavingCols] = React.useState(false);

  React.useEffect(() => {
    setDraftColumns(config.columns);
  }, [config.columns]);

  const columnsDirty =
    JSON.stringify(draftColumns) !== JSON.stringify(config.columns);

  // Webhook Add / Edit Dialog state
  const [webhookDialogOpen, setWebhookDialogOpen] = React.useState(false);
  const [editingWebhookId, setEditingWebhookId] = React.useState<string | null>(
    null,
  );
  const [whName, setWhName] = React.useState("");
  const [whKind, setWhKind] = React.useState<"webhook" | "api">("webhook");
  const [whUrl, setWhUrl] = React.useState("");
  const [whHeaders, setWhHeaders] = React.useState<HttpDestinationHeader[]>([]);
  const [whSaving, setWhSaving] = React.useState(false);
  const [whError, setWhError] = React.useState("");
  const [testingId, setTestingId] = React.useState<string | null>(null);
  const [testResults, setTestResults] = React.useState<
    Record<string, { ok: boolean; text: string }>
  >({});

  const showSheetPicker = Boolean(googleToken) && (!relay.connected || changingSheet);

  const handleLoadExistingSheet = async () => {
    if (!googleToken) return;
    const parsedId = parseSpreadsheetId(existingInput);
    if (!parsedId) {
      setSheetsError("Paste the full Google Sheets web link (or Spreadsheet ID).");
      return;
    }
    setSheetsBusy(true);
    setSheetsError("");
    try {
      const meta = await getSpreadsheetMetadata(googleToken, parsedId);
      setLoadedMeta({
        spreadsheetId: meta.spreadsheetId,
        title: meta.title,
        sheetNames: meta.sheetNames,
      });
      setSelectedTab(meta.sheetNames[0] || "");
      toast.success(`Found "${meta.title}". Pick a tab and click Connect.`);
    } catch (err) {
      setLoadedMeta(null);
      setSheetsError(formatHumanError(err));
    } finally {
      setSheetsBusy(false);
    }
  };

  const executeConfirmedSheetAction = async () => {
    const action = confirmAction;
    setConfirmAction(null);
    if (!action || !googleToken) return;

    setSheetsBusy(true);
    setSheetsError("");

    try {
      if (action === "create_sheet") {
        const headers = draftColumns.map((c) => c.header);
        const created = await createEventSpreadsheet(
          googleToken,
          newSheetTitle,
          newTabName,
          headers,
        );
        const res = await fetch("/api/relay/connect", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${googleToken}`,
          },
          body: JSON.stringify({
            spreadsheetId: created.spreadsheetId,
            sheetName: created.sheetNames[0],
            email: googleUser?.email || "",
          }),
        });
        const data = await res.json();
        if (!res.ok || !data.ok) {
          throw new Error(data.error || "Could not connect the new sheet.");
        }
        onRelayChanged(data.relay);
        setChangingSheet(false);
        toast.success(`Created and connected "${created.title}"!`);
      } else if (action === "connect_existing" && loadedMeta) {
        const res = await fetch("/api/relay/connect", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${googleToken}`,
          },
          body: JSON.stringify({
            spreadsheetId: loadedMeta.spreadsheetId,
            sheetName: selectedTab || loadedMeta.sheetNames[0],
            email: googleUser?.email || "",
          }),
        });
        const data = await res.json();
        if (!res.ok || !data.ok) {
          throw new Error(data.error || "Could not connect that Google Sheet.");
        }
        onRelayChanged(data.relay);
        setChangingSheet(false);
        setLoadedMeta(null);
        setExistingInput("");
        toast.success(`Connected "${loadedMeta.title}"!`);
      } else if (action === "write_headers") {
        const res = await fetch("/api/relay/headers", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${googleToken}`,
          },
        });
        const data = await res.json();
        if (!res.ok || !data.ok) {
          throw new Error(data.error || "Could not add the column titles row.");
        }
        toast.success(formatSheetsReceipt(data.updatedRange, relay.sheetName));
      }
    } catch (err) {
      const msg = formatHumanError(err);
      setSheetsError(msg);
      toast.error(msg);
    } finally {
      setSheetsBusy(false);
    }
  };

  const handleDisconnectSheet = async () => {
    setSheetsBusy(true);
    try {
      const res = await fetch("/api/relay/disconnect", { method: "POST" });
      const data = await res.json();
      if (data.relay) onRelayChanged(data.relay);
      toast.success("Google Sheets connection paused.");
    } catch (err) {
      toast.error(formatHumanError(err));
    } finally {
      setSheetsBusy(false);
    }
  };

  // Column editor handlers
  const updateColumn = (id: string, patch: Partial<SheetColumnMapping>) => {
    setDraftColumns((prev) =>
      prev.map((col) => (col.id === id ? { ...col, ...patch } : col)),
    );
  };

  const moveColumn = (index: number, delta: -1 | 1) => {
    setDraftColumns((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return next;
    });
  };

  const addColumn = () => {
    setDraftColumns((prev) => [
      ...prev,
      {
        id: `col_${Date.now()}`,
        header: `Column ${prev.length + 1}`,
        source: "payload.custom_field",
      },
    ]);
  };

  const removeColumn = (id: string) => {
    setDraftColumns((prev) => prev.filter((c) => c.id !== id));
  };

  const handleSaveColumns = async () => {
    setSavingCols(true);
    try {
      await onSaveColumns(draftColumns);
      toast.success("Google Sheet columns saved.");
    } catch (err) {
      toast.error(formatHumanError(err));
    } finally {
      setSavingCols(false);
    }
  };

  // Webhook handlers (both Add and Edit!)
  const openAddWebhook = () => {
    setEditingWebhookId(null);
    setWhName("");
    setWhKind("webhook");
    setWhUrl("");
    setWhHeaders([]);
    setWhError("");
    setWebhookDialogOpen(true);
  };

  const openEditWebhook = (dest: HttpDestination) => {
    setEditingWebhookId(dest.id);
    setWhName(dest.name);
    setWhKind(dest.kind === "api" ? "api" : "webhook");
    setWhUrl(dest.url);
    setWhHeaders(dest.headers ? dest.headers.map((h) => ({ ...h })) : []);
    setWhError("");
    setWebhookDialogOpen(true);
  };

  const handleSaveWebhook = async (e: React.FormEvent) => {
    e.preventDefault();
    setWhError("");
    if (!whUrl.trim()) {
      setWhError("Enter the https:// webhook address.");
      return;
    }
    setWhSaving(true);
    try {
      const cleanedHeaders = whHeaders.filter((h) => h.key.trim());
      const endpoint = editingWebhookId
        ? `/api/destinations/${encodeURIComponent(editingWebhookId)}`
        : "/api/destinations";
      const method = editingWebhookId ? "PUT" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: whName.trim() || "Webhook",
          kind: whKind,
          url: whUrl.trim(),
          headers: cleanedHeaders,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Could not save webhook.");
      }
      onDestinationsChanged(data.httpDestinations);
      setWebhookDialogOpen(false);
      toast.success(editingWebhookId ? "Webhook updated." : "Webhook added.");
    } catch (err) {
      setWhError(formatHumanError(err));
    } finally {
      setWhSaving(false);
    }
  };

  const handleToggleWebhook = async (dest: HttpDestination, enabled: boolean) => {
    try {
      const res = await fetch(
        `/api/destinations/${encodeURIComponent(dest.id)}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ enabled }),
        },
      );
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Could not update webhook.");
      }
      onDestinationsChanged(data.httpDestinations);
      toast.success(enabled ? `${dest.name} turned on` : `${dest.name} paused`);
    } catch (err) {
      toast.error(formatHumanError(err));
    }
  };

  const handleTestWebhook = async (dest: HttpDestination) => {
    setTestingId(dest.id);
    try {
      const res = await fetch(
        `/api/destinations/${encodeURIComponent(dest.id)}/test`,
        { method: "POST" },
      );
      const data = await res.json();
      if (data.ok && data.receipt) {
        const text = `Reached! Status ${data.receipt.httpStatus} in ${data.receipt.latencyMs}ms`;
        setTestResults((prev) => ({ ...prev, [dest.id]: { ok: true, text } }));
        toast.success(`${dest.name}: ${text}`);
      } else {
        const msg = formatHumanError(
          data.error || data.receipt?.error || `HTTP ${res.status}`,
        );
        setTestResults((prev) => ({ ...prev, [dest.id]: { ok: false, text: msg } }));
        toast.error(`${dest.name}: ${msg}`);
      }
    } catch (err) {
      const msg = formatHumanError(err);
      setTestResults((prev) => ({ ...prev, [dest.id]: { ok: false, text: msg } }));
      toast.error(msg);
    } finally {
      setTestingId(null);
    }
  };

  const handleDeleteWebhook = async (dest: HttpDestination) => {
    try {
      const res = await fetch(
        `/api/destinations/${encodeURIComponent(dest.id)}`,
        { method: "DELETE" },
      );
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Could not delete webhook.");
      }
      onDestinationsChanged(data.httpDestinations);
      toast.success(`Removed ${dest.name}`);
    } catch (err) {
      toast.error(formatHumanError(err));
    }
  };

  const combinedSheetsError = sheetsError || authError;

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-6 lg:px-6">
      <OnboardingStepsBar
        currentStep={2}
        step1Done={step1Done}
        step2Done={step2Done}
        step3Done={step3Done}
        onNavigate={onNavigate}
      />

      <div className="flex flex-col gap-1">
        <h2 className="text-2xl font-semibold tracking-tight">
          Step 2: Choose Where Events Go
        </h2>
        <p className="text-muted-foreground text-sm">
          Connect a Google Sheet, add a webhook address, or use both at the same
          time. Every event from your website is sent here automatically.
        </p>
      </div>

      {/* CARD 1: GOOGLE SHEETS */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-lg">
                <IconTable className="size-5" />
                Google Sheets
              </CardTitle>
              <CardDescription>
                Every website event adds a brand-new row to the bottom of your
                sheet. Existing rows are never changed or deleted.
              </CardDescription>
            </div>
            <Badge variant="outline">
              {relay.connected ? (
                <>
                  <IconCircleCheckFilled className="size-3.5 fill-green-500 dark:fill-green-400" />
                  Connected
                </>
              ) : (
                "Not connected"
              )}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {combinedSheetsError && (
            <Alert variant="destructive">
              <IconAlertCircle className="size-4" />
              <AlertTitle>Google Sheets Notice</AlertTitle>
              <AlertDescription>{combinedSheetsError}</AlertDescription>
            </Alert>
          )}

          {!googleToken && !relay.connected && (
            <div className="flex flex-col items-start gap-3 rounded-lg border p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="text-sm">
                <div className="font-medium">Sign in to connect a Google Sheet</div>
                <p className="text-muted-foreground mt-0.5 text-xs">
                  Pick an existing spreadsheet or create a fresh one in one click.
                </p>
              </div>
              <button
                type="button"
                className="gsi-material-button shrink-0"
                disabled={authBusy}
                onClick={() => void onSignInGoogle()}
              >
                <GoogleGIcon />
                <span>{authBusy ? "Signing in..." : "Sign in with Google"}</span>
              </button>
            </div>
          )}

          {relay.connected && !changingSheet && (
            <div className="flex flex-col gap-4 rounded-lg border p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex flex-col gap-1">
                  <div className="text-base font-semibold">
                    {relay.spreadsheetTitle || "Connected Google Sheet"}
                  </div>
                  <div className="text-muted-foreground flex flex-wrap items-center gap-2 text-xs">
                    <span>Tab: {relay.sheetName}</span>
                    {relay.connectedByEmail && (
                      <span>· Signed in as {relay.connectedByEmail}</span>
                    )}
                  </div>
                </div>
                {relay.spreadsheetUrl && (
                  <Button variant="outline" size="sm" asChild>
                    <a
                      href={relay.spreadsheetUrl}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Open in Google Sheets
                      <IconExternalLink className="size-4" />
                    </a>
                  </Button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {googleToken ? (
                  <>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={sheetsBusy || config.columns.length === 0}
                      onClick={() => setConfirmAction("write_headers")}
                    >
                      Add Column Titles Row
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={sheetsBusy}
                      onClick={() => setChangingSheet(true)}
                    >
                      Change Sheet
                    </Button>
                  </>
                ) : (
                  <button
                    type="button"
                    className="gsi-material-button"
                    disabled={authBusy}
                    onClick={() => void onSignInGoogle()}
                  >
                    <GoogleGIcon />
                    <span>Reconnect Google</span>
                  </button>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={sheetsBusy}
                  onClick={() => void handleDisconnectSheet()}
                >
                  Pause Sheet
                </Button>
                {googleToken && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => void onSignOutGoogle()}
                  >
                    Sign Out
                  </Button>
                )}
              </div>
            </div>
          )}

          {showSheetPicker && (
            <div className="flex flex-col gap-4 rounded-lg border p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="text-sm font-medium">
                  Signed in as {googleUser?.email || "Google Account"}
                </div>
                <div className="flex items-center gap-2">
                  {relay.connected && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setChangingSheet(false)}
                    >
                      Cancel
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => void onSignOutGoogle()}
                  >
                    Sign Out
                  </Button>
                </div>
              </div>

              <Tabs defaultValue="create" className="w-full">
                <TabsList>
                  <TabsTrigger value="create">Create New Sheet</TabsTrigger>
                  <TabsTrigger value="existing">Use Existing Sheet</TabsTrigger>
                </TabsList>

                <TabsContent value="create" className="mt-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="flex flex-col gap-2">
                      <Label htmlFor="new-sheet-title">Spreadsheet Name</Label>
                      <Input
                        id="new-sheet-title"
                        value={newSheetTitle}
                        onChange={(e) => setNewSheetTitle(e.target.value)}
                        placeholder="RowHook Website Events"
                      />
                    </div>
                    <div className="flex flex-col gap-2">
                      <Label htmlFor="new-tab-name">Tab Name</Label>
                      <Input
                        id="new-tab-name"
                        value={newTabName}
                        onChange={(e) => setNewTabName(e.target.value)}
                        placeholder="Events"
                      />
                    </div>
                  </div>
                  <div className="mt-4 flex justify-end">
                    <Button
                      disabled={sheetsBusy || !newSheetTitle.trim()}
                      onClick={() => setConfirmAction("create_sheet")}
                    >
                      {sheetsBusy ? "Creating..." : "Create & Connect Sheet"}
                    </Button>
                  </div>
                </TabsContent>

                <TabsContent value="existing" className="mt-4">
                  <div className="flex flex-col gap-3">
                    <div className="flex flex-col gap-2">
                      <Label htmlFor="existing-sheet-url">
                        Paste your Google Sheet link
                      </Label>
                      <div className="flex gap-2">
                        <Input
                          id="existing-sheet-url"
                          value={existingInput}
                          onChange={(e) => setExistingInput(e.target.value)}
                          placeholder="https://docs.google.com/spreadsheets/d/..."
                        />
                        <Button
                          type="button"
                          variant="outline"
                          disabled={sheetsBusy || !existingInput.trim()}
                          onClick={() => void handleLoadExistingSheet()}
                        >
                          {sheetsBusy ? "Loading..." : "Load Tabs"}
                        </Button>
                      </div>
                    </div>

                    {loadedMeta && (
                      <div className="flex flex-col gap-3 rounded-md border p-3 sm:flex-row sm:items-end sm:justify-between">
                        <div className="flex flex-1 flex-col gap-2">
                          <div className="text-sm font-medium">
                            {loadedMeta.title}
                          </div>
                          <Label htmlFor="existing-tab-select" className="text-xs">
                            Choose which tab to add rows into
                          </Label>
                          <Select
                            value={selectedTab}
                            onValueChange={setSelectedTab}
                          >
                            <SelectTrigger id="existing-tab-select">
                              <SelectValue placeholder="Pick a tab" />
                            </SelectTrigger>
                            <SelectContent>
                              {loadedMeta.sheetNames.map((name) => (
                                <SelectItem key={name} value={name}>
                                  {name}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <Button
                          disabled={sheetsBusy || !selectedTab}
                          onClick={() => setConfirmAction("connect_existing")}
                        >
                          Connect This Sheet
                        </Button>
                      </div>
                    )}
                  </div>
                </TabsContent>
              </Tabs>
            </div>
          )}
        </CardContent>
      </Card>

      {/* CARD 2: SHEET COLUMNS (DIRECTLY VISIBLE — NOT IN AN ACCORDION) */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="text-lg">Google Sheet Columns</CardTitle>
              <CardDescription>
                Choose what goes into each column of your spreadsheet, from left
                to right.
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={addColumn}>
                <IconPlus className="size-4" />
                Add Column
              </Button>
              <Button
                size="sm"
                disabled={!columnsDirty || savingCols}
                onClick={() => void handleSaveColumns()}
              >
                {savingCols ? "Saving..." : "Save Columns"}
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {draftColumns.length === 0 ? (
            <div className="text-muted-foreground rounded-lg border border-dashed p-6 text-center text-sm">
              No columns set up yet. Click <strong>Add Column</strong> above to
              define your spreadsheet headers.
            </div>
          ) : (
            draftColumns.map((col, idx) => {
              const isBuiltin = BUILTIN_SOURCE_SET.has(col.source);
              const customFieldValue = col.source.startsWith("payload.")
                ? col.source.slice("payload.".length)
                : isBuiltin
                  ? ""
                  : col.source;

              return (
                <div
                  key={col.id}
                  className="grid grid-cols-1 items-center gap-2 rounded-lg border p-3 sm:grid-cols-[40px_1fr_1fr_auto]"
                >
                  <Badge
                    variant="secondary"
                    className="justify-center font-mono text-xs"
                  >
                    {columnIndexToLetter(idx)}
                  </Badge>

                  <Input
                    value={col.header}
                    onChange={(e) =>
                      updateColumn(col.id, { header: e.target.value })
                    }
                    placeholder="Column title"
                    aria-label={`Column ${columnIndexToLetter(idx)} title`}
                  />

                  <div className="flex flex-col gap-2">
                    <Select
                      value={isBuiltin ? col.source : "__custom__"}
                      onValueChange={(val) => {
                        if (val === "__custom__") {
                          updateColumn(col.id, { source: "payload.price" });
                        } else {
                          updateColumn(col.id, { source: val });
                        }
                      }}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Choose data" />
                      </SelectTrigger>
                      <SelectContent>
                        {COLUMN_SOURCE_OPTIONS.map((opt) => (
                          <SelectItem key={opt.value} value={opt.value}>
                            {opt.label}
                          </SelectItem>
                        ))}
                        <SelectItem value="__custom__">
                          Custom Extra Field...
                        </SelectItem>
                      </SelectContent>
                    </Select>

                    {!isBuiltin && (
                      <Input
                        value={customFieldValue}
                        onChange={(e) =>
                          updateColumn(col.id, {
                            source: `payload.${e.target.value.replace(/^payload\./, "")}`,
                          })
                        }
                        placeholder="Field name (e.g. price, email, plan)"
                        className="h-8 text-xs"
                      />
                    )}
                  </div>

                  <div className="flex items-center justify-end gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-8"
                      disabled={idx === 0}
                      onClick={() => moveColumn(idx, -1)}
                      aria-label="Move column up"
                    >
                      <IconArrowUp className="size-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-8"
                      disabled={idx === draftColumns.length - 1}
                      onClick={() => moveColumn(idx, 1)}
                      aria-label="Move column down"
                    >
                      <IconArrowDown className="size-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-8"
                      onClick={() => removeColumn(col.id)}
                      aria-label="Remove column"
                    >
                      <IconTrash className="size-4" />
                    </Button>
                  </div>
                </div>
              );
            })
          )}
        </CardContent>
      </Card>

      {/* CARD 3: WEBHOOKS (HTTP POST) WITH FULL EDIT SUPPORT */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-lg">
                <IconWebhook className="size-5" />
                Webhooks (HTTP POST)
              </CardTitle>
              <CardDescription>
                Send every website event as JSON to Zapier, Make, n8n, or your
                own web server.
              </CardDescription>
            </div>
            <Button size="sm" onClick={openAddWebhook}>
              <IconPlus className="size-4" />
              Add Webhook
            </Button>
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {config.httpDestinations.length === 0 ? (
            <div className="text-muted-foreground rounded-lg border border-dashed p-6 text-center text-sm">
              No webhooks added yet. Click <strong>Add Webhook</strong> if you
              also want events sent to another app or API.
            </div>
          ) : (
            config.httpDestinations.map((dest) => {
              const testResult = testResults[dest.id];
              return (
                <div
                  key={dest.id}
                  className="flex flex-col gap-3 rounded-lg border p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold">{dest.name}</span>
                        <Badge variant="outline">
                          {dest.kind === "api" ? "API Endpoint" : "Webhook"}
                        </Badge>
                        {dest.headers.length > 0 && (
                          <Badge variant="secondary">
                            {dest.headers.length}{" "}
                            {dest.headers.length === 1 ? "header" : "headers"}
                          </Badge>
                        )}
                      </div>
                      <div className="text-muted-foreground mt-1 break-all font-mono text-xs">
                        {dest.url}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <Switch
                        checked={dest.enabled}
                        onCheckedChange={(checked) =>
                          void handleToggleWebhook(dest, checked)
                        }
                        aria-label={`Toggle ${dest.name}`}
                      />
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={testingId === dest.id}
                        onClick={() => void handleTestWebhook(dest)}
                      >
                        <IconPlayerPlay className="size-3.5" />
                        {testingId === dest.id ? "Testing..." : "Test"}
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => openEditWebhook(dest)}
                      >
                        <IconEdit className="size-3.5" />
                        Edit
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-8"
                        onClick={() => void handleDeleteWebhook(dest)}
                        aria-label={`Delete ${dest.name}`}
                      >
                        <IconTrash className="size-4" />
                      </Button>
                    </div>
                  </div>

                  {testResult && (
                    <div
                      className={`rounded-md border px-3 py-2 text-xs ${
                        testResult.ok
                          ? "border-green-500/40 bg-green-500/10 text-green-700 dark:text-green-300"
                          : "border-destructive/40 bg-destructive/10 text-destructive"
                      }`}
                    >
                      {testResult.text}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </CardContent>
      </Card>

      <div className="flex items-center justify-between gap-3 border-t pt-4">
        <Button variant="outline" onClick={() => onNavigate("/connect")}>
          <IconArrowLeft className="size-4" />
          Back to Step 1
        </Button>
        <Button size="lg" onClick={() => onNavigate("/events")}>
          Continue to Step 3: Track Events
          <IconArrowRight className="size-4" />
        </Button>
      </div>

      {/* CONFIRMATION DIALOG FOR GOOGLE SHEETS ACTIONS */}
      <AlertDialog
        open={confirmAction !== null}
        onOpenChange={(open) => {
          if (!open) setConfirmAction(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirmAction === "create_sheet"
                ? "Create a new Google Sheet?"
                : confirmAction === "connect_existing"
                  ? "Connect this Google Sheet?"
                  : "Add column titles row?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirmAction === "create_sheet"
                ? `This creates a brand-new Google Sheet called "${newSheetTitle}" in your Google Drive with your column titles on row 1.`
                : confirmAction === "connect_existing"
                  ? `New website events will be added as brand-new rows at the bottom of "${loadedMeta?.title}" (${selectedTab}). Existing rows are never changed.`
                  : `This adds one row with your ${draftColumns.length} column titles to the bottom of "${relay.sheetName}".`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => void executeConfirmedSheetAction()}>
              Confirm
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* ADD / EDIT WEBHOOK DIALOG */}
      <Dialog open={webhookDialogOpen} onOpenChange={setWebhookDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <form onSubmit={(e) => void handleSaveWebhook(e)}>
            <DialogHeader>
              <DialogTitle>
                {editingWebhookId ? "Edit Webhook" : "Add Webhook (HTTP POST)"}
              </DialogTitle>
              <DialogDescription>
                RowHook will send a JSON POST request to this address whenever
                an event happens on your site.
              </DialogDescription>
            </DialogHeader>

            <div className="my-4 flex flex-col gap-4">
              {whError && (
                <Alert variant="destructive">
                  <IconAlertCircle className="size-4" />
                  <AlertDescription>{whError}</AlertDescription>
                </Alert>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-2">
                  <Label htmlFor="wh-name">Name</Label>
                  <Input
                    id="wh-name"
                    value={whName}
                    onChange={(e) => setWhName(e.target.value)}
                    placeholder="Zapier, Make, or My Server"
                    required
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="wh-kind">Type</Label>
                  <Select
                    value={whKind}
                    onValueChange={(v) =>
                      setWhKind(v === "api" ? "api" : "webhook")
                    }
                  >
                    <SelectTrigger id="wh-kind" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="webhook">Webhook</SelectItem>
                      <SelectItem value="api">API Endpoint</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <Label htmlFor="wh-url">Destination URL (https://)</Label>
                <Input
                  id="wh-url"
                  type="url"
                  value={whUrl}
                  onChange={(e) => setWhUrl(e.target.value)}
                  placeholder="https://hooks.zapier.com/hooks/catch/..."
                  required
                />
              </div>

              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <Label>Custom Headers (Optional)</Label>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setWhHeaders((prev) => [...prev, { key: "", value: "" }])
                    }
                  >
                    <IconPlus className="size-3.5" />
                    Add Header
                  </Button>
                </div>

                {whHeaders.map((hdr, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <Input
                      value={hdr.key}
                      onChange={(e) =>
                        setWhHeaders((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, key: e.target.value } : item,
                          ),
                        )
                      }
                      placeholder="Header name (e.g. Authorization)"
                    />
                    <Input
                      value={hdr.value}
                      onChange={(e) =>
                        setWhHeaders((prev) =>
                          prev.map((item, i) =>
                            i === idx
                              ? { ...item, value: e.target.value }
                              : item,
                          ),
                        )
                      }
                      placeholder="Header value"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-8 shrink-0"
                      onClick={() =>
                        setWhHeaders((prev) => prev.filter((_, i) => i !== idx))
                      }
                    >
                      <IconTrash className="size-4" />
                    </Button>
                  </div>
                ))}
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setWebhookDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={whSaving}>
                <IconSend className="size-4" />
                {whSaving
                  ? "Saving..."
                  : editingWebhookId
                    ? "Save Changes"
                    : "Save Webhook"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
