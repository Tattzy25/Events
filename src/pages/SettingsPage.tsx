import * as React from "react";
import { IconCheck, IconCopy, IconDeviceFloppy } from "@tabler/icons-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { buildAppsScriptBridge } from "@/lib/embedBuilder";
import { formatHumanError } from "@/lib/humanize";
import type {
  DeliveryMode,
  PlatformConfig,
  ValueInputOption,
} from "@/types/events";

export function SettingsPage({
  config,
  onSaveConfig,
}: {
  config: PlatformConfig;
  onSaveConfig: (patch: Partial<PlatformConfig>) => Promise<void>;
}) {
  const [allowedOriginsText, setAllowedOriginsText] = React.useState(
    config.settings.allowedOrigins.join("\n"),
  );
  const [valueInputOption, setValueInputOption] =
    React.useState<ValueInputOption>(config.settings.valueInputOption);
  const [deliveryMode, setDeliveryMode] = React.useState<DeliveryMode>(
    config.settings.deliveryMode,
  );
  const [appsScriptUrl, setAppsScriptUrl] = React.useState(
    config.settings.appsScriptUrl,
  );
  const [saving, setSaving] = React.useState(false);
  const [copiedBridge, setCopiedBridge] = React.useState(false);

  React.useEffect(() => {
    setAllowedOriginsText(config.settings.allowedOrigins.join("\n"));
    setValueInputOption(config.settings.valueInputOption);
    setDeliveryMode(config.settings.deliveryMode);
    setAppsScriptUrl(config.settings.appsScriptUrl);
  }, [config.settings]);

  const bridgeCode = React.useMemo(
    () =>
      buildAppsScriptBridge(
        config.columns,
        config.destination.sheetName || "Events",
      ),
    [config.columns, config.destination.sheetName],
  );

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const allowedOrigins = allowedOriginsText
        .split(/[\n,]+/)
        .map((s) => s.trim())
        .filter(Boolean);

      await onSaveConfig({
        settings: {
          ...config.settings,
          allowedOrigins,
          valueInputOption,
          deliveryMode,
          appsScriptUrl: appsScriptUrl.trim(),
        },
      });
      toast.success("Settings saved.");
    } catch (err) {
      toast.error(formatHumanError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleCopyBridge = async () => {
    try {
      await navigator.clipboard.writeText(bridgeCode);
      setCopiedBridge(true);
      toast.success("Google Apps Script code copied.");
      setTimeout(() => setCopiedBridge(false), 2000);
    } catch {
      toast.error("Could not copy automatically.");
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-6 lg:px-6">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight">Settings</h2>
        <p className="text-muted-foreground text-sm">
          Optional preferences for allowed websites, Google Sheets formatting,
          and 24/7 Apps Script delivery.
        </p>
      </div>

      <form onSubmit={(e) => void handleSave(e)} className="flex flex-col gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Allowed Websites</CardTitle>
            <CardDescription>
              Leave this box empty to accept events from any website where you
              paste your code. Or list one website per line to restrict access.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            <Label htmlFor="allowed-origins">Website Addresses (optional)</Label>
            <Textarea
              id="allowed-origins"
              value={allowedOriginsText}
              onChange={(e) => setAllowedOriginsText(e.target.value)}
              placeholder={"https://myshop.com\nhttps://www.myshop.com"}
              rows={3}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Google Sheets Formatting
            </CardTitle>
            <CardDescription>
              Choose whether Google Sheets saves values as plain text or
              automatically formats dates and numbers.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            <Label htmlFor="value-input-option">Cell Format</Label>
            <Select
              value={valueInputOption}
              onValueChange={(v) => setValueInputOption(v as ValueInputOption)}
            >
              <SelectTrigger id="value-input-option" className="w-full sm:w-80">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="RAW">
                  Plain Text (keep values exactly as sent)
                </SelectItem>
                <SelectItem value="USER_ENTERED">
                  Auto-Format (let Sheets format numbers &amp; dates)
                </SelectItem>
              </SelectContent>
            </Select>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              24/7 Google Sheets Link (Optional)
            </CardTitle>
            <CardDescription>
              By default, Google Sheets uses your direct Google sign-in. If you
              want events to keep writing even when you sign out, paste a Google
              Apps Script Web App link below.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="delivery-mode">Sheets Connection Mode</Label>
              <Select
                value={deliveryMode}
                onValueChange={(v) => setDeliveryMode(v as DeliveryMode)}
              >
                <SelectTrigger id="delivery-mode" className="w-full sm:w-80">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="sheets_relay">
                    Direct Google Sign-In (Recommended)
                  </SelectItem>
                  <SelectItem value="apps_script">
                    24/7 Google Apps Script Link
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            {deliveryMode === "apps_script" && (
              <>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="apps-script-url">
                    Google Apps Script Web App URL
                  </Label>
                  <Input
                    id="apps-script-url"
                    type="url"
                    value={appsScriptUrl}
                    onChange={(e) => setAppsScriptUrl(e.target.value)}
                    placeholder="https://script.google.com/macros/s/.../exec"
                  />
                </div>

                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <Label>Apps Script Code (paste inside your Sheet)</Label>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => void handleCopyBridge()}
                    >
                      {copiedBridge ? (
                        <>
                          <IconCheck className="size-4" />
                          Copied
                        </>
                      ) : (
                        <>
                          <IconCopy className="size-4" />
                          Copy Script
                        </>
                      )}
                    </Button>
                  </div>
                  <pre className="bg-muted/40 max-h-48 overflow-auto rounded-lg border p-3 font-mono text-xs">
                    {bridgeCode}
                  </pre>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        <div className="flex justify-end">
          <Button type="submit" disabled={saving}>
            <IconDeviceFloppy className="size-4" />
            {saving ? "Saving..." : "Save Settings"}
          </Button>
        </div>
      </form>
    </div>
  );
}
