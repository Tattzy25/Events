import * as React from "react";
import {
  IconArrowRight,
  IconCheck,
  IconCircleCheckFilled,
  IconCopy,
  IconInfoCircle,
  IconWorld,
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { buildExternalScriptTag } from "@/lib/embedBuilder";
import { formatShortTime } from "@/lib/humanize";
import type { DiscoveredCatalog } from "@/types/events";

const PLATFORM_GUIDES: Array<{
  id: string;
  name: string;
  where: string;
  steps: string[];
}> = [
  {
    id: "shopify",
    name: "Shopify",
    where: "Online Store -> Themes -> Edit code -> theme.liquid",
    steps: [
      "Open your Shopify Admin dashboard.",
      "In the left menu, click Online Store, then click Themes.",
      "Next to your live theme, click the three dots (...) and pick Edit code.",
      "In the Layout folder, click theme.liquid.",
      "Scroll until you see </head>, paste the 1-line code right above </head>, and click Save.",
    ],
  },
  {
    id: "wordpress",
    name: "WordPress",
    where: "Plugins -> WPCode (or Header & Footer Scripts)",
    steps: [
      "Log in to your WordPress Admin panel.",
      "Install or open the free WPCode plugin (or your theme's Header Scripts box).",
      "Go to Code Snippets -> Header & Footer.",
      "Paste the 1-line code inside the Header box.",
      "Click Save Changes.",
    ],
  },
  {
    id: "wix",
    name: "Wix",
    where: "Settings -> Custom Code -> Head",
    steps: [
      "Open your Wix site dashboard.",
      "Click Settings in the left menu, then scroll down to Custom Code.",
      "Click + Add Custom Code at the top right.",
      "Paste the 1-line code, select All Pages, and pick Head for placement.",
      "Click Apply.",
    ],
  },
  {
    id: "squarespace",
    name: "Squarespace",
    where: "Website -> Pages -> Website Tools -> Code Injection",
    steps: [
      "Open your Squarespace site panel.",
      "Go to Website -> Pages -> Website Tools -> Code Injection.",
      "Paste the 1-line code inside the Header box.",
      "Click Save in the top-left corner.",
    ],
  },
  {
    id: "webflow",
    name: "Webflow",
    where: "Site Settings -> Custom Code -> Head Code",
    steps: [
      "Open your project in Webflow and click Site Settings.",
      "Open the Custom Code tab.",
      "Paste the 1-line code into the Head Code box.",
      "Click Save Changes, then click Publish so your live site picks it up.",
    ],
  },
  {
    id: "custom",
    name: "Custom Site",
    where: "Your site's index.html or shared layout file",
    steps: [
      "Open your main HTML file (usually index.html or your root layout template).",
      "Find the closing </head> tag near the top of the file.",
      "Paste the 1-line code right before </head>.",
      "Save and deploy your website.",
    ],
  },
];

export function Step1ConnectPage({
  appOrigin,
  discovered,
  snippetCopied,
  step1Done,
  step2Done,
  step3Done,
  onCopySnippet,
  onNavigate,
}: {
  appOrigin: string;
  discovered: DiscoveredCatalog;
  snippetCopied: boolean;
  step1Done: boolean;
  step2Done: boolean;
  step3Done: boolean;
  onCopySnippet: () => void;
  onNavigate: (url: string) => void;
}) {
  const [justCopied, setJustCopied] = React.useState(false);
  const snippet = buildExternalScriptTag(appOrigin, "head");

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(snippet);
      setJustCopied(true);
      onCopySnippet();
      toast.success("Code copied! Now paste it into your website's header.");
      setTimeout(() => setJustCopied(false), 2500);
    } catch {
      toast.error("Could not copy automatically. Select the line and press Ctrl+C / Cmd+C.");
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-6 lg:px-6">
      <OnboardingStepsBar
        currentStep={1}
        step1Done={step1Done}
        step2Done={step2Done}
        step3Done={step3Done}
        onNavigate={onNavigate}
      />

      <div className="flex flex-col gap-1">
        <h2 className="text-2xl font-semibold tracking-tight">
          Step 1: Connect Your Website
        </h2>
        <p className="text-muted-foreground text-sm">
          Copy this single line of code and paste it into your website once.
          After that, RowHook automatically notices button clicks, form
          submissions, and page visits without slowing down your pages.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">1. Copy your website code</CardTitle>
          <CardDescription>
            This one line connects your website to RowHook. You never have to
            update it even when you change events later.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="bg-muted/50 flex flex-col gap-3 rounded-lg border p-4 sm:flex-row sm:items-center sm:justify-between">
            <code className="block break-all font-mono text-xs sm:text-sm">
              {snippet}
            </code>
            <Button onClick={handleCopy} className="shrink-0">
              {justCopied || snippetCopied ? (
                <>
                  <IconCheck className="size-4" />
                  {justCopied ? "Copied!" : "Copy Again"}
                </>
              ) : (
                <>
                  <IconCopy className="size-4" />
                  Copy Code
                </>
              )}
            </Button>
          </div>

          <Alert>
            <IconInfoCircle className="size-4" />
            <AlertTitle>What does &ldquo;Header&rdquo; or &lt;head&gt; mean?</AlertTitle>
            <AlertDescription>
              Every website builder has a settings box called Header Code,
              Custom Code, or &lt;head&gt; — it is the same place you paste
              Google Analytics or a Facebook Pixel. Pick your website platform
              below for exact click-by-click steps.
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">
            2. Paste it into your website
          </CardTitle>
          <CardDescription>
            Choose the platform your website runs on to see exactly where to
            paste the code.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="shopify" className="w-full">
            <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1">
              {PLATFORM_GUIDES.map((guide) => (
                <TabsTrigger key={guide.id} value={guide.id}>
                  {guide.name}
                </TabsTrigger>
              ))}
            </TabsList>
            {PLATFORM_GUIDES.map((guide) => (
              <TabsContent key={guide.id} value={guide.id} className="mt-4">
                <div className="rounded-lg border p-4">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <span className="font-medium">{guide.name} Steps</span>
                    <Badge variant="outline">{guide.where}</Badge>
                  </div>
                  <ol className="flex flex-col gap-2.5 text-sm">
                    {guide.steps.map((stepText, idx) => (
                      <li key={idx} className="flex items-start gap-3">
                        <span className="bg-muted text-foreground flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold">
                          {idx + 1}
                        </span>
                        <span className="pt-0.5 leading-relaxed">
                          {stepText}
                        </span>
                      </li>
                    ))}
                  </ol>
                </div>
              </TabsContent>
            ))}
          </Tabs>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <IconWorld className="size-5" />
            Connected Website Status
          </CardTitle>
          <CardDescription>
            As soon as someone visits or clicks a button on your site, your
            domain shows up right here.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {discovered.connectedDomains.length > 0 ? (
            <div className="flex flex-col gap-2">
              {discovered.connectedDomains.map((dom) => (
                <div
                  key={dom.domain}
                  className="flex items-center justify-between rounded-lg border px-4 py-3 text-sm"
                >
                  <div className="flex items-center gap-2 font-medium">
                    <IconCircleCheckFilled className="size-4 fill-green-500 dark:fill-green-400" />
                    {dom.domain}
                  </div>
                  <div className="text-muted-foreground flex items-center gap-3 text-xs">
                    <span>{dom.count} events received</span>
                    <span>Last seen {formatShortTime(dom.lastSeen)}</span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-muted-foreground rounded-lg border border-dashed p-4 text-sm">
              Waiting for the first event from your website. You do not need to
              wait here — continue to Step 2 to choose your Google Sheet or
              webhook, then test everything in Step 3.
            </div>
          )}
        </CardContent>
      </Card>

      <div className="flex items-center justify-end gap-3 border-t pt-4">
        <Button size="lg" onClick={() => onNavigate("/destination")}>
          Continue to Step 2: Destinations
          <IconArrowRight className="size-4" />
        </Button>
      </div>
    </div>
  );
}
