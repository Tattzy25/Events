import * as React from "react";
import {
  IconAlertCircle,
  IconArrowLeft,
  IconArrowRight,
  IconBell,
  IconBellOff,
  IconBolt,
  IconCheck,
  IconEdit,
  IconPlayerPlay,
  IconPlus,
  IconTrash,
} from "@tabler/icons-react";
import { toast } from "sonner";

import { OnboardingStepsBar } from "@/components/onboarding-steps-bar";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  describeListenerTrigger,
  formatHumanError,
  formatReceiptSummary,
  formatTriggerType,
} from "@/lib/humanize";
import type {
  DestinationReceipt,
  DiscoveredCatalog,
  EventListenerConfig,
  ListenerType,
  PlatformConfig,
  RelayStatus,
} from "@/types/events";

function slugifyEventName(raw: string): string {
  return (
    raw
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 60) || "website_event"
  );
}

export function Step3EventsPage({
  config,
  relay,
  discovered,
  openNewEventSignal,
  step1Done,
  step2Done,
  step3Done,
  onSaveConfig,
  onAfterTestEvent,
  onNavigate,
}: {
  config: PlatformConfig;
  relay: RelayStatus;
  discovered: DiscoveredCatalog;
  openNewEventSignal: number;
  step1Done: boolean;
  step2Done: boolean;
  step3Done: boolean;
  onSaveConfig: (patch: Partial<PlatformConfig>) => Promise<void>;
  onAfterTestEvent: () => Promise<void>;
  onNavigate: (url: string) => void;
}) {
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editingId, setEditingId] = React.useState<string | null>(null);

  // Dialog form state
  const [name, setName] = React.useState("");
  const [eventKey, setEventKey] = React.useState("");
  const [keyManuallyEdited, setKeyManuallyEdited] = React.useState(false);
  const [triggerType, setTriggerType] = React.useState<ListenerType>("click");
  const [buttonText, setButtonText] = React.useState("");
  const [urlPattern, setUrlPattern] = React.useState("");
  const [customEventName, setCustomEventName] = React.useState("");
  const [includeUrlParams, setIncludeUrlParams] = React.useState(true);
  const [captureFormFields, setCaptureFormFields] = React.useState(false);
  const [notifyOnTrigger, setNotifyOnTrigger] = React.useState(true);
  const [extraPairs, setExtraPairs] = React.useState<
    Array<{ key: string; value: string }>
  >([]);
  const [selectedDestIds, setSelectedDestIds] = React.useState<string[]>([]);
  const [saving, setSaving] = React.useState(false);

  // Testing feedback per rule
  const [testingId, setTestingId] = React.useState<string | null>(null);
  const [lastTestBanner, setLastTestBanner] = React.useState<{
    ok: boolean;
    title: string;
    detail: string;
  } | null>(null);

  const openCreateDialog = React.useCallback(() => {
    setEditingId(null);
    setName("");
    setEventKey("");
    setKeyManuallyEdited(false);
    setTriggerType("click");
    setButtonText("");
    setUrlPattern("");
    setCustomEventName("");
    setIncludeUrlParams(true);
    setCaptureFormFields(false);
    setNotifyOnTrigger(true);
    setExtraPairs([]);
    setSelectedDestIds([]);
    setDialogOpen(true);
  }, []);

  React.useEffect(() => {
    if (openNewEventSignal > 0) {
      openCreateDialog();
    }
  }, [openNewEventSignal, openCreateDialog]);

  const openEditDialog = (listener: EventListenerConfig) => {
    setEditingId(listener.id);
    setName(listener.name);
    setEventKey(listener.eventName);
    setKeyManuallyEdited(true);
    setTriggerType(
      listener.type === "submit" ||
        listener.type === "page_view" ||
        listener.type === "custom_event"
        ? listener.type
        : "click",
    );
    setButtonText(listener.buttonText || listener.triggers[0]?.value || "");
    setUrlPattern(listener.urlPattern || "");
    setCustomEventName(listener.customEventName || listener.eventName || "");
    setIncludeUrlParams(listener.includeUrlParams);
    setCaptureFormFields(listener.captureFormFields);
    setNotifyOnTrigger(listener.notifyOnTrigger);
    setExtraPairs(
      Object.entries(listener.staticFields || {}).map(([key, value]) => ({
        key,
        value,
      })),
    );
    setSelectedDestIds(listener.destinationIds || []);
    setDialogOpen(true);
  };

  const handleToggleAutoSetting = async (
    field: "autoCaptureClicks" | "autoCaptureForms" | "autoCapturePageViews",
    checked: boolean,
  ) => {
    try {
      await onSaveConfig({
        settings: { ...config.settings, [field]: checked },
      });
      toast.success("Tracking setting updated.");
    } catch (err) {
      toast.error(formatHumanError(err));
    }
  };

  const handleToggleRule = async (id: string, enabled: boolean) => {
    const nextListeners = config.listeners.map((l) =>
      l.id === id ? { ...l, enabled } : l,
    );
    try {
      await onSaveConfig({ listeners: nextListeners });
      toast.success(enabled ? "Event turned on." : "Event paused.");
    } catch (err) {
      toast.error(formatHumanError(err));
    }
  };

  const handleToggleNotify = async (id: string, notifyOnTrigger: boolean) => {
    const nextListeners = config.listeners.map((l) =>
      l.id === id ? { ...l, notifyOnTrigger } : l,
    );
    try {
      await onSaveConfig({ listeners: nextListeners });
    } catch (err) {
      toast.error(formatHumanError(err));
    }
  };

  const handleDeleteRule = async (listener: EventListenerConfig) => {
    const nextListeners = config.listeners.filter((l) => l.id !== listener.id);
    try {
      await onSaveConfig({ listeners: nextListeners });
      toast.success(`Removed "${listener.name}".`);
    } catch (err) {
      toast.error(formatHumanError(err));
    }
  };

  const handleSaveRule = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim() || "New Website Event";
    const cleanKey = (eventKey.trim() || slugifyEventName(cleanName)).replace(
      /\s+/g,
      "_",
    );
    const staticFields: Record<string, string> = {};
    for (const pair of extraPairs) {
      if (pair.key.trim()) {
        staticFields[pair.key.trim()] = pair.value.trim();
      }
    }

    const triggers: EventListenerConfig["triggers"] = [];
    if (triggerType === "click" && buttonText.trim()) {
      triggers.push({
        id: `tr_${Date.now()}`,
        kind: "button_click",
        label: `Click button "${buttonText.trim()}"`,
        value: buttonText.trim(),
      });
    } else if (triggerType === "submit") {
      triggers.push({
        id: `tr_${Date.now()}`,
        kind: "form_submit",
        label: "Any form submitted on your site",
        value: "form",
      });
    } else if (triggerType === "page_view") {
      triggers.push({
        id: `tr_${Date.now()}`,
        kind: "page_visit",
        label: urlPattern.trim()
          ? `Visit page containing "${urlPattern.trim()}"`
          : "Visit any page",
        value: urlPattern.trim(),
        urlMatchType: urlPattern.trim() ? "contains" : "any",
      });
    } else if (triggerType === "custom_event") {
      const evt = customEventName.trim() || cleanKey;
      triggers.push({
        id: `tr_${Date.now()}`,
        kind: "api_event",
        label: `Custom event "${evt}"`,
        value: evt,
      });
    }

    const existing = editingId
      ? config.listeners.find((l) => l.id === editingId)
      : null;

    const built: EventListenerConfig = {
      id: existing?.id || `lst_${Date.now()}`,
      name: cleanName,
      eventName: cleanKey,
      type: triggerType,
      definedBy: existing?.definedBy || "user",
      enabled: existing ? existing.enabled : true,
      notifyOnTrigger,
      buttonText: triggerType === "click" ? buttonText.trim() : "",
      selector: triggerType === "submit" ? "form" : "",
      attributeName: "",
      attributeValue: "",
      customEventName:
        triggerType === "custom_event"
          ? customEventName.trim() || cleanKey
          : "",
      urlMatchType:
        triggerType === "page_view" && urlPattern.trim() ? "contains" : "any",
      urlPattern: triggerType === "page_view" ? urlPattern.trim() : "",
      scrollThreshold: 50,
      once: false,
      cooldownMs: 0,
      captureText: true,
      captureAttributes: ["href", "data-price", "data-sku", "data-plan"],
      captureFormFields: triggerType === "submit" ? true : captureFormFields,
      includeUrlParams,
      staticFields,
      destinationIds: selectedDestIds,
      triggers,
    };

    const nextListeners = editingId
      ? config.listeners.map((l) => (l.id === editingId ? built : l))
      : [built, ...config.listeners];

    setSaving(true);
    try {
      await onSaveConfig({ listeners: nextListeners });
      setDialogOpen(false);
      toast.success(editingId ? "Event rule updated." : "Event rule created.");
    } catch (err) {
      toast.error(formatHumanError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleTestRule = async (listener: EventListenerConfig) => {
    setTestingId(listener.id);
    setLastTestBanner(null);
    try {
      const res = await fetch("/api/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          event_name: listener.eventName,
          listener_type: listener.type,
          listener_id: listener.id,
          page_url: window.location.origin + "/test-page",
          page_title: "Test from RowHook",
          accessible_name: listener.buttonText || listener.name,
          aria_role: listener.type === "submit" ? "form" : "button",
          landmark: "Test Run",
          payload: {
            test: true,
            ...(listener.staticFields || {}),
          },
        }),
      });
      const data = await res.json();
      await onAfterTestEvent();

      const receipts: DestinationReceipt[] = Array.isArray(data.receipts)
        ? data.receipts
        : [];
      if (res.ok && data.ok) {
        const summary =
          receipts.length > 0
            ? receipts.map(formatReceiptSummary).join(" · ")
            : "Saved successfully.";
        setLastTestBanner({
          ok: true,
          title: `Test "${listener.name}" succeeded`,
          detail: summary,
        });
        toast.success(summary);
      } else {
        const errMsg = formatHumanError(
          data.error ||
            receipts
              .filter((r) => r.status === "failed")
              .map((r) => `${r.destinationName}: ${r.error}`)
              .join(" · ") ||
            "Event could not be delivered.",
        );
        setLastTestBanner({
          ok: false,
          title: `Test "${listener.name}" could not be delivered`,
          detail: errMsg,
        });
        toast.error(errMsg);
      }
    } catch (err) {
      const errMsg = formatHumanError(err);
      setLastTestBanner({
        ok: false,
        title: "Test failed",
        detail: errMsg,
      });
      toast.error(errMsg);
    } finally {
      setTestingId(null);
    }
  };

  const hasAnyDestination =
    relay.connected || config.httpDestinations.some((d) => d.enabled);

  const toggleDestChoice = (destId: string) => {
    setSelectedDestIds((prev) =>
      prev.includes(destId)
        ? prev.filter((id) => id !== destId)
        : [...prev, destId],
    );
  };

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-6 lg:px-6">
      <OnboardingStepsBar
        currentStep={3}
        step1Done={step1Done}
        step2Done={step2Done}
        step3Done={step3Done}
        onNavigate={onNavigate}
      />

      <div className="flex flex-col gap-1">
        <h2 className="text-2xl font-semibold tracking-tight">
          Step 3: Pick What to Track &amp; Test
        </h2>
        <p className="text-muted-foreground text-sm">
          Turn automatic tracking on or off, add rules for specific buttons or
          forms, and click <strong>Test</strong> to confirm rows land in your
          connected destinations.
        </p>
      </div>

      {!hasAnyDestination && (
        <Alert variant="destructive">
          <IconAlertCircle className="size-4" />
          <AlertTitle>Connect a destination first</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
            <span>
              You have not connected Google Sheets or an active webhook yet, so
              test events have nowhere to go.
            </span>
            <Button
              size="sm"
              variant="outline"
              onClick={() => onNavigate("/destination")}
            >
              Go to Step 2
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {lastTestBanner && (
        <Alert variant={lastTestBanner.ok ? "default" : "destructive"}>
          {lastTestBanner.ok ? (
            <IconCheck className="size-4" />
          ) : (
            <IconAlertCircle className="size-4" />
          )}
          <AlertTitle>{lastTestBanner.title}</AlertTitle>
          <AlertDescription>{lastTestBanner.detail}</AlertDescription>
        </Alert>
      )}

      {/* AUTOMATIC TRACKING CARD */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Automatic Tracking</CardTitle>
          <CardDescription>
            Turn these on to automatically record actions across your entire
            website without setting up individual rules.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-3">
          <div className="flex items-start justify-between gap-3 rounded-lg border p-3.5">
            <div className="text-sm">
              <div className="font-medium">Button &amp; Link Clicks</div>
              <div className="text-muted-foreground mt-0.5 text-xs">
                Save every button or link someone clicks.
              </div>
            </div>
            <Switch
              checked={config.settings.autoCaptureClicks}
              onCheckedChange={(checked) =>
                void handleToggleAutoSetting("autoCaptureClicks", checked)
              }
              aria-label="Automatic button and link clicks"
            />
          </div>

          <div className="flex items-start justify-between gap-3 rounded-lg border p-3.5">
            <div className="text-sm">
              <div className="font-medium">Form Submissions</div>
              <div className="text-muted-foreground mt-0.5 text-xs">
                Save every form filled out (passwords are never saved).
              </div>
            </div>
            <Switch
              checked={config.settings.autoCaptureForms}
              onCheckedChange={(checked) =>
                void handleToggleAutoSetting("autoCaptureForms", checked)
              }
              aria-label="Automatic form submissions"
            />
          </div>

          <div className="flex items-start justify-between gap-3 rounded-lg border p-3.5">
            <div className="text-sm">
              <div className="font-medium">Page Visits</div>
              <div className="text-muted-foreground mt-0.5 text-xs">
                Record when visitors open pages on your site.
              </div>
            </div>
            <Switch
              checked={config.settings.autoCapturePageViews}
              onCheckedChange={(checked) =>
                void handleToggleAutoSetting("autoCapturePageViews", checked)
              }
              aria-label="Automatic page visits"
            />
          </div>
        </CardContent>
      </Card>

      {/* NAMED EVENT RULES CARD */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-lg">
                <IconBolt className="size-5" />
                Named Event Rules
              </CardTitle>
              <CardDescription>
                Give important buttons, forms, or pages clear names and attach
                extra details that travel with every event.
              </CardDescription>
            </div>
            <Button size="sm" onClick={openCreateDialog}>
              <IconPlus className="size-4" />
              New Event
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-hidden rounded-lg border">
            <Table>
              <TableHeader className="bg-muted">
                <TableRow>
                  <TableHead>Event</TableHead>
                  <TableHead>When It Runs</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Active</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {config.listeners.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="h-24 text-center">
                      No named rules yet. Click <strong>New Event</strong> to
                      add one.
                    </TableCell>
                  </TableRow>
                ) : (
                  config.listeners.map((listener) => {
                    const staticCount = Object.keys(
                      listener.staticFields || {},
                    ).length;
                    return (
                      <TableRow key={listener.id}>
                        <TableCell>
                          <div className="font-medium">{listener.name}</div>
                          <div className="text-muted-foreground flex flex-wrap items-center gap-1.5 text-xs">
                            <span className="font-mono">
                              {listener.eventName}
                            </span>
                            {staticCount > 0 && (
                              <Badge variant="secondary" className="text-[11px]">
                                +{staticCount} extra{" "}
                                {staticCount === 1 ? "field" : "fields"}
                              </Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="text-muted-foreground text-sm">
                          {describeListenerTrigger(listener)}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">
                            {formatTriggerType(listener.type)}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Switch
                            checked={listener.enabled}
                            onCheckedChange={(checked) =>
                              void handleToggleRule(listener.id, checked)
                            }
                            aria-label={`Toggle ${listener.name}`}
                          />
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={testingId === listener.id}
                              onClick={() => void handleTestRule(listener)}
                            >
                              <IconPlayerPlay className="size-3.5" />
                              {testingId === listener.id
                                ? "Sending..."
                                : "Test"}
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="size-8"
                              onClick={() =>
                                void handleToggleNotify(
                                  listener.id,
                                  !listener.notifyOnTrigger,
                                )
                              }
                              title={
                                listener.notifyOnTrigger
                                  ? "Notifications on"
                                  : "Notifications off"
                              }
                            >
                              {listener.notifyOnTrigger ? (
                                <IconBell className="size-4" />
                              ) : (
                                <IconBellOff className="text-muted-foreground size-4" />
                              )}
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="size-8"
                              onClick={() => openEditDialog(listener)}
                              aria-label={`Edit ${listener.name}`}
                            >
                              <IconEdit className="size-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="size-8"
                              onClick={() => void handleDeleteRule(listener)}
                              aria-label={`Delete ${listener.name}`}
                            >
                              <IconTrash className="size-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <div className="flex items-center justify-between gap-3 border-t pt-4">
        <Button variant="outline" onClick={() => onNavigate("/destination")}>
          <IconArrowLeft className="size-4" />
          Back to Step 2
        </Button>
        <Button size="lg" onClick={() => onNavigate("/activity")}>
          View Live Activity
          <IconArrowRight className="size-4" />
        </Button>
      </div>

      {/* CREATE / EDIT EVENT DIALOG */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <form onSubmit={(e) => void handleSaveRule(e)}>
            <DialogHeader>
              <DialogTitle>
                {editingId ? "Edit Event Rule" : "Create Event Rule"}
              </DialogTitle>
              <DialogDescription>
                Tell RowHook what visitor action to watch for and any extra
                details to include.
              </DialogDescription>
            </DialogHeader>

            <div className="my-4 flex flex-col gap-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-2">
                  <Label htmlFor="ev-name">Event Name</Label>
                  <Input
                    id="ev-name"
                    value={name}
                    onChange={(e) => {
                      const val = e.target.value;
                      setName(val);
                      if (!keyManuallyEdited) {
                        setEventKey(slugifyEventName(val));
                      }
                    }}
                    placeholder="e.g. Buy Now Click"
                    required
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="ev-key">Short Key (saved in sheet)</Label>
                  <Input
                    id="ev-key"
                    value={eventKey}
                    onChange={(e) => {
                      setKeyManuallyEdited(true);
                      setEventKey(e.target.value);
                    }}
                    placeholder="buy_now_click"
                    className="font-mono text-sm"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <Label htmlFor="ev-type">What triggers this event?</Label>
                <Select
                  value={triggerType}
                  onValueChange={(v) => setTriggerType(v as ListenerType)}
                >
                  <SelectTrigger id="ev-type" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="click">Button or Link Click</SelectItem>
                    <SelectItem value="submit">Form Submitted</SelectItem>
                    <SelectItem value="page_view">Page Visit</SelectItem>
                    <SelectItem value="custom_event">Custom Event</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {triggerType === "click" && (
                <div className="flex flex-col gap-2">
                  <Label htmlFor="ev-btn-text">
                    Words on the button or link
                  </Label>
                  <Input
                    id="ev-btn-text"
                    value={buttonText}
                    onChange={(e) => setButtonText(e.target.value)}
                    placeholder='e.g. "Buy Now", "Checkout", "Book a Call"'
                  />
                  {discovered.buttonClicks.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      <span className="text-muted-foreground text-xs">
                        Seen on your site:
                      </span>
                      {discovered.buttonClicks.slice(0, 6).map((btn) => (
                        <Button
                          key={btn.text}
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-6 px-2 text-xs"
                          onClick={() => setButtonText(btn.text)}
                        >
                          {btn.text}
                        </Button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {triggerType === "page_view" && (
                <div className="flex flex-col gap-2">
                  <Label htmlFor="ev-url-pattern">
                    Page link contains (leave blank for every page)
                  </Label>
                  <Input
                    id="ev-url-pattern"
                    value={urlPattern}
                    onChange={(e) => setUrlPattern(e.target.value)}
                    placeholder="e.g. /thank-you or /pricing"
                  />
                </div>
              )}

              {triggerType === "custom_event" && (
                <div className="flex flex-col gap-2">
                  <Label htmlFor="ev-custom-name">Custom event name</Label>
                  <Input
                    id="ev-custom-name"
                    value={customEventName}
                    onChange={(e) => setCustomEventName(e.target.value)}
                    placeholder="e.g. order_completed"
                  />
                </div>
              )}

              <div className="flex flex-col gap-3 rounded-lg border p-3">
                <div className="text-sm font-medium">
                  Extra Details to Include
                </div>
                <div className="flex items-center justify-between gap-2 text-sm">
                  <Label htmlFor="ev-url-params" className="font-normal">
                    Include page link tags (like utm_source)
                  </Label>
                  <Switch
                    id="ev-url-params"
                    checked={includeUrlParams}
                    onCheckedChange={setIncludeUrlParams}
                  />
                </div>
                <div className="flex items-center justify-between gap-2 text-sm">
                  <Label htmlFor="ev-form-fields" className="font-normal">
                    Include form answers (passwords never collected)
                  </Label>
                  <Switch
                    id="ev-form-fields"
                    checked={triggerType === "submit" || captureFormFields}
                    disabled={triggerType === "submit"}
                    onCheckedChange={setCaptureFormFields}
                  />
                </div>

                <div className="flex flex-col gap-2 pt-1">
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground text-xs">
                      Attach custom fields (mini data)
                    </span>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 text-xs"
                      onClick={() =>
                        setExtraPairs((prev) => [
                          ...prev,
                          { key: "", value: "" },
                        ])
                      }
                    >
                      <IconPlus className="size-3.5" />
                      Add Field
                    </Button>
                  </div>
                  {extraPairs.map((pair, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <Input
                        value={pair.key}
                        onChange={(e) =>
                          setExtraPairs((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? { ...item, key: e.target.value }
                                : item,
                            ),
                          )
                        }
                        placeholder="Field name (e.g. plan)"
                        className="h-8 text-xs"
                      />
                      <Input
                        value={pair.value}
                        onChange={(e) =>
                          setExtraPairs((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? { ...item, value: e.target.value }
                                : item,
                            ),
                          )
                        }
                        placeholder="Value (e.g. Pro)"
                        className="h-8 text-xs"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-8 shrink-0"
                        onClick={() =>
                          setExtraPairs((prev) =>
                            prev.filter((_, i) => i !== idx),
                          )
                        }
                      >
                        <IconTrash className="size-3.5" />
                      </Button>
                    </div>
                  ))}
                </div>
              </div>

              {config.httpDestinations.length > 0 && (
                <div className="flex flex-col gap-2 rounded-lg border p-3">
                  <div className="text-sm font-medium">
                    Where to send this event
                  </div>
                  <p className="text-muted-foreground text-xs">
                    Leave all unchecked to send to every connected destination.
                  </p>
                  <div className="mt-1 flex flex-col gap-2">
                    <label className="flex items-center gap-2 text-sm">
                      <Checkbox
                        checked={selectedDestIds.includes("google_sheets")}
                        onCheckedChange={() => toggleDestChoice("google_sheets")}
                      />
                      <span>Google Sheets</span>
                    </label>
                    {config.httpDestinations.map((dest) => (
                      <label
                        key={dest.id}
                        className="flex items-center gap-2 text-sm"
                      >
                        <Checkbox
                          checked={selectedDestIds.includes(dest.id)}
                          onCheckedChange={() => toggleDestChoice(dest.id)}
                        />
                        <span>{dest.name}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between rounded-lg border p-3 text-sm">
                <Label htmlFor="ev-notify" className="font-normal">
                  Show a notification whenever this event runs
                </Label>
                <Switch
                  id="ev-notify"
                  checked={notifyOnTrigger}
                  onCheckedChange={setNotifyOnTrigger}
                />
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving
                  ? "Saving..."
                  : editingId
                    ? "Save Changes"
                    : "Save Event"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
