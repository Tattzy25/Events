import {
  IconActivity,
  IconArrowRight,
  IconBolt,
  IconBook,
  IconCheck,
  IconCode,
  IconDashboard,
  IconDatabase,
  IconLifebuoy,
  IconPlugConnected,
  IconSettings,
  IconSparkles,
} from "@tabler/icons-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";

export function HowItWorksPage({
  appOrigin,
  onNavigate,
}: {
  appOrigin: string;
  onNavigate: (url: string) => void;
}) {
  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <article className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-4 py-6 lg:px-6">
      {/* Header & Quick Section Jump */}
      <header className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center gap-2">
            <Badge variant="outline">Complete Platform Guide</Badge>
          </div>
          <h1 className="text-3xl font-semibold tracking-tight">
            How RowHook Works
          </h1>
          <p className="text-muted-foreground max-w-3xl text-sm leading-relaxed">
            This guide explains every part of RowHook in plain English: how
            website actions become spreadsheet rows and webhook messages, what
            every menu tab and setting does, how dynamic extra details travel
            with your events, and how to test or fix common issues.
          </p>
        </div>

        <nav
          aria-label="Guide sections"
          className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4"
        >
          <button
            type="button"
            onClick={() => scrollToSection("section-big-picture")}
            className="bg-card hover:bg-accent/50 flex flex-col gap-1 rounded-xl border p-3.5 text-left transition-colors"
          >
            <span className="text-muted-foreground text-xs font-medium">
              Section 1
            </span>
            <span className="text-sm font-semibold">
              Big Picture: Events vs. Columns
            </span>
          </button>
          <button
            type="button"
            onClick={() => scrollToSection("section-pages")}
            className="bg-card hover:bg-accent/50 flex flex-col gap-1 rounded-xl border p-3.5 text-left transition-colors"
          >
            <span className="text-muted-foreground text-xs font-medium">
              Section 2
            </span>
            <span className="text-sm font-semibold">
              Page-by-Page Walkthrough
            </span>
          </button>
          <button
            type="button"
            onClick={() => scrollToSection("section-mini-data")}
            className="bg-card hover:bg-accent/50 flex flex-col gap-1 rounded-xl border p-3.5 text-left transition-colors"
          >
            <span className="text-muted-foreground text-xs font-medium">
              Section 3
            </span>
            <span className="text-sm font-semibold">
              Dynamic Extra Details (Mini Data)
            </span>
          </button>
          <button
            type="button"
            onClick={() => scrollToSection("section-troubleshooting")}
            className="bg-card hover:bg-accent/50 flex flex-col gap-1 rounded-xl border p-3.5 text-left transition-colors"
          >
            <span className="text-muted-foreground text-xs font-medium">
              Section 4
            </span>
            <span className="text-sm font-semibold">
              Testing &amp; Troubleshooting
            </span>
          </button>
        </nav>
      </header>

      {/* SECTION 1: BIG PICTURE */}
      <section id="section-big-picture" className="scroll-mt-6">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <IconBook className="text-primary size-5" />
              <Badge variant="secondary">Section 1</Badge>
            </div>
            <CardTitle className="text-xl">
              The Big Picture: How RowHook Works &amp; Events vs. Columns
            </CardTitle>
            <CardDescription>
              Understand the entire flow in under a minute so nothing feels
              confusing when you set up your site.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-6 text-sm leading-relaxed">
            <div className="grid gap-3 md:grid-cols-3">
              <div className="rounded-lg border p-4">
                <div className="text-primary text-xs font-semibold uppercase">
                  1. Your Website
                </div>
                <div className="mt-1 font-semibold">A visitor takes action</div>
                <p className="text-muted-foreground mt-1.5 text-xs leading-relaxed">
                  Someone clicks a button like &ldquo;Buy Now&rdquo;, submits a
                  contact form, visits your pricing page, or triggers a custom
                  event. The 1-line script you pasted in Step 1 notices it
                  quietly without slowing down your site.
                </p>
              </div>
              <div className="rounded-lg border p-4">
                <div className="text-primary text-xs font-semibold uppercase">
                  2. RowHook Event Bus
                </div>
                <div className="mt-1 font-semibold">
                  RowHook receives &amp; organizes it
                </div>
                <p className="text-muted-foreground mt-1.5 text-xs leading-relaxed">
                  Your website sends a clean event message to RowHook with the
                  button label, page link, page section, and any extra details
                  attached. RowHook logs it in Live Activity and maps it to your
                  chosen columns.
                </p>
              </div>
              <div className="rounded-lg border p-4">
                <div className="text-primary text-xs font-semibold uppercase">
                  3. Your Destinations
                </div>
                <div className="mt-1 font-semibold">
                  Saved to Sheets &amp; Webhooks
                </div>
                <p className="text-muted-foreground mt-1.5 text-xs leading-relaxed">
                  RowHook immediately adds a brand-new row to the bottom of your
                  connected Google Sheet and sends the event as JSON to any
                  active webhooks (Zapier, Make, n8n, or your own server) in
                  parallel.
                </p>
              </div>
            </div>

            <Separator />

            <div className="flex flex-col gap-3">
              <h2 className="text-base font-semibold">
                What is the difference between &ldquo;Google Sheet Columns&rdquo;
                (Step 2) and &ldquo;Track Events&rdquo; (Step 3)?
              </h2>
              <p className="text-muted-foreground">
                This is the number one question new users ask, and the answer is
                simple: <strong>Track Events are the input</strong> (what
                happens on your website), and{" "}
                <strong>Google Sheet Columns are the output</strong> (the column
                headers in your spreadsheet).
              </p>
              <div className="grid gap-4 md:grid-cols-2">
                <div className="bg-muted/30 rounded-lg border p-4">
                  <div className="font-semibold">
                    Track Events (Step 3) = What gets watched
                  </div>
                  <ul className="text-muted-foreground mt-2 flex flex-col gap-1.5 text-xs leading-relaxed">
                    <li>
                      • Controls <strong>which actions</strong> on your website
                      fire an event (for example: clicking &ldquo;Checkout&rdquo;,
                      submitting a lead form, or visiting{" "}
                      <code>/thank-you</code>).
                    </li>
                    <li>
                      • Controls <strong>what extra details</strong> travel with
                      that event (form fields, URL tags, or custom static
                      fields).
                    </li>
                    <li>
                      • You can have 10 different tracked events, and all 10 of
                      them can flow into the exact same Google Sheet.
                    </li>
                  </ul>
                </div>
                <div className="bg-muted/30 rounded-lg border p-4">
                  <div className="font-semibold">
                    Google Sheet Columns (Step 2) = Your spreadsheet headers
                  </div>
                  <ul className="text-muted-foreground mt-2 flex flex-col gap-1.5 text-xs leading-relaxed">
                    <li>
                      • Literally sets <strong>Column A, Column B, Column C</strong>
                      ... from left to right inside your Google Sheet.
                    </li>
                    <li>
                      • Controls <strong>where each piece of data lands</strong>{" "}
                      when a new row is written (for example: Column A = Time,
                      Column B = Event, Column C = Button Text, Column D =
                      Price).
                    </li>
                    <li>
                      • Every event adds a brand-new row at the bottom. RowHook
                      never edits, overwrites, or deletes existing rows in your
                      sheet.
                    </li>
                  </ul>
                </div>
              </div>
            </div>

            <Separator />

            <div className="flex flex-col gap-2">
              <h2 className="text-base font-semibold">
                How does RowHook know the name of a button without scraping my
                website?
              </h2>
              <p className="text-muted-foreground">
                RowHook does not crawl or scrape your pages. When a visitor
                clicks an element, the browser script checks that exact clicked
                button or link using standard browser accessibility labels
                (first checking <code>aria-label</code> /{" "}
                <code>aria-labelledby</code>, then associated form labels, then
                the visible text on the button, then image <code>alt</code>{" "}
                text). It also checks which section of the page the button lives
                in (like Header, Checkout, Navigation, or Footer) so your
                spreadsheet reads like clear human English instead of messy HTML
                code. Sensitive fields such as passwords, passcodes, credit card
                numbers, CVVs, and SSNs are automatically skipped.
              </p>
            </div>
          </CardContent>
        </Card>
      </section>

      {/* SECTION 2: PAGE-BY-PAGE WALKTHROUGH */}
      <section id="section-pages" className="scroll-mt-6">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <IconDashboard className="text-primary size-5" />
              <Badge variant="secondary">Section 2</Badge>
            </div>
            <CardTitle className="text-xl">
              Page-by-Page Walkthrough: What Every Screen &amp; Button Does
            </CardTitle>
            <CardDescription>
              A complete tour of every tab in the left sidebar and how each
              section works together.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-6 text-sm leading-relaxed">
            {/* Dashboard */}
            <div className="flex flex-col gap-2 rounded-lg border p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-semibold">
                  <IconDashboard className="size-4" />
                  Dashboard
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onNavigate("/dashboard")}
                >
                  Open Dashboard
                  <IconArrowRight className="size-3.5" />
                </Button>
              </div>
              <p className="text-muted-foreground text-xs leading-relaxed">
                Your live overview. The top area chart graphs real{" "}
                <strong>Saved</strong> vs. <strong>Failed</strong> events per
                day across the Last 3 months, Last 30 days, or Last 7 days.
                Below the chart, the interactive table has 4 views:
              </p>
              <ul className="text-muted-foreground grid gap-1.5 text-xs sm:grid-cols-2">
                <li>
                  • <strong>Recent Events:</strong> Every incoming event. Click
                  any event title to open the side drawer showing full delivery
                  receipts and extra details JSON.
                </li>
                <li>
                  • <strong>Tracked Events:</strong> Quick list of your event
                  rules with instant On/Off switches and Test buttons.
                </li>
                <li>
                  • <strong>Destinations:</strong> Live status of your connected
                  Google Sheet and every configured webhook.
                </li>
                <li>
                  • <strong>Connected Sites:</strong> Every website domain that
                  has sent live events to RowHook, with event counts and last
                  seen time.
                </li>
              </ul>
            </div>

            {/* Step 1 */}
            <div className="flex flex-col gap-2 rounded-lg border p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-semibold">
                  <IconCode className="size-4" />
                  Step 1: Connect Site
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onNavigate("/connect")}
                >
                  Open Step 1
                  <IconArrowRight className="size-3.5" />
                </Button>
              </div>
              <p className="text-muted-foreground text-xs leading-relaxed">
                Gives you a single 1-line <code>&lt;script&gt;</code> tag hosted
                live by RowHook (<code>{appOrigin}/embed.js</code>). Paste it
                once into your website&apos;s header (<code>&lt;head&gt;</code>)
                using the click-by-click tabs for Shopify, WordPress, Wix,
                Squarespace, Webflow, or Custom Site.
              </p>
              <ul className="text-muted-foreground flex flex-col gap-1 text-xs">
                <li>
                  • <strong>Paste it once, never re-paste:</strong> Because your
                  site loads <code>embed.js</code> dynamically from RowHook, any
                  new event rules or column changes you make later take effect
                  automatically.
                </li>
                <li>
                  • <strong>Connected Website Status:</strong> Automatically
                  displays your website domain the moment the first click, form
                  submit, or page visit arrives from your live site.
                </li>
              </ul>
            </div>

            {/* Step 2 */}
            <div className="flex flex-col gap-2 rounded-lg border p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-semibold">
                  <IconPlugConnected className="size-4" />
                  Step 2: Destinations
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onNavigate("/destination")}
                >
                  Open Step 2
                  <IconArrowRight className="size-3.5" />
                </Button>
              </div>
              <p className="text-muted-foreground text-xs leading-relaxed">
                Controls where every event is delivered. You can connect Google
                Sheets, one or more Webhooks, or both at the same time.
              </p>
              <ul className="text-muted-foreground flex flex-col gap-1.5 text-xs">
                <li>
                  • <strong>Google Sheets card:</strong> Sign in with Google,
                  then either <em>Create New Sheet</em> (RowHook builds the
                  spreadsheet and writes your column titles into Row 1) or{" "}
                  <em>Use Existing Sheet</em> (paste your sheet link, load its
                  tabs, pick a tab, and connect). Once connected, you can open
                  the sheet directly, insert a column titles row, switch sheets,
                  pause delivery, or sign out.
                </li>
                <li>
                  • <strong>Google Sheet Columns card:</strong> Directly visible
                  right below Google Sheets. Each row represents Column A, B, C,
                  etc. Change any header name, pick which event field goes into
                  that column, reorder columns up/down, add new columns for
                  custom extra fields, and click <strong>Save Columns</strong>.
                </li>
                <li>
                  • <strong>Webhooks (HTTP POST) card:</strong> Add any{" "}
                  <code>https://</code> endpoint (Zapier, Make, n8n, Slack
                  workflows, or your own backend API) with optional custom HTTP
                  headers (such as <code>Authorization</code> or{" "}
                  <code>X-API-Key</code>). Every webhook can be toggled On/Off,{" "}
                  <strong>Tested</strong> (showing real HTTP status code and
                  response time in milliseconds), <strong>Edited</strong> in
                  place without deleting, or removed.
                </li>
              </ul>
            </div>

            {/* Step 3 */}
            <div className="flex flex-col gap-2 rounded-lg border p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-semibold">
                  <IconBolt className="size-4" />
                  Step 3: Track Events
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onNavigate("/events")}
                >
                  Open Step 3
                  <IconArrowRight className="size-3.5" />
                </Button>
              </div>
              <p className="text-muted-foreground text-xs leading-relaxed">
                Controls what actions are tracked on your website and lets you
                fire live tests right from the dashboard.
              </p>
              <ul className="text-muted-foreground flex flex-col gap-1.5 text-xs">
                <li>
                  • <strong>Automatic Tracking (3 switches):</strong> Turn on
                  automatic recording for <em>Button &amp; Link Clicks</em>,{" "}
                  <em>Form Submissions</em>, and <em>Page Visits</em> so every
                  interaction on your site is captured out of the box without
                  building rules one by one.
                </li>
                <li>
                  • <strong>Named Event Rules:</strong> Create clear, named
                  events for the actions that matter most — matching a specific
                  button label (e.g., &ldquo;Buy Now&rdquo;), any form submit, a
                  page path (e.g., <code>/thank-you</code>), or a custom app
                  event. Inside each rule you can also attach custom fields,
                  choose whether to send alerts to your Notifications drawer, or
                  route that rule to specific destinations only.
                </li>
                <li>
                  • <strong>Test button:</strong> Sends a real event through the
                  live RowHook server and shows you the exact plain-English
                  receipt (such as{" "}
                  <code>Saved to &quot;Events&quot; (Row 2)</code> or{" "}
                  <code>Sent to Zapier (Status 200 in 140ms)</code>).
                </li>
              </ul>
            </div>

            {/* Live Activity */}
            <div className="flex flex-col gap-2 rounded-lg border p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-semibold">
                  <IconActivity className="size-4" />
                  Live Activity
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onNavigate("/activity")}
                >
                  Open Live Activity
                  <IconArrowRight className="size-3.5" />
                </Button>
              </div>
              <p className="text-muted-foreground text-xs leading-relaxed">
                A live feed of every incoming event (refreshes automatically
                every 6 seconds). Includes a{" "}
                <strong>Send a Test Event</strong> form where you can enter any
                event name, button text, and extra field key/value to test your
                destinations immediately. Click any row in the log to expand and
                see every destination receipt and the full extra details JSON.{" "}
                <strong>Clear Log</strong> only clears the feed inside RowHook —
                it never deletes rows already saved in your Google Sheet.
              </p>
            </div>

            {/* Settings & Sidebar Utilities */}
            <div className="flex flex-col gap-2 rounded-lg border p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-semibold">
                  <IconSettings className="size-4" />
                  Settings, Notifications &amp; Quick Search
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onNavigate("/settings")}
                >
                  Open Settings
                  <IconArrowRight className="size-3.5" />
                </Button>
              </div>
              <ul className="text-muted-foreground flex flex-col gap-1.5 text-xs">
                <li>
                  • <strong>Allowed Websites:</strong> Leave blank to accept
                  events from any site where you installed the script, or list
                  specific website domains (one per line) to block events from
                  any other domain.
                </li>
                <li>
                  • <strong>Google Sheets Cell Format:</strong> Choose{" "}
                  <em>Plain Text</em> (saves exact text without changing
                  formatting) or <em>Auto-Format</em> (lets Google Sheets
                  recognize dates, currency, and numbers).
                </li>
                <li>
                  • <strong>24/7 Google Apps Script Link (Optional):</strong>{" "}
                  Direct Google Sign-In tokens expire when your browser session
                  ends. If you want events to write to Google Sheets 24/7 even
                  while signed out, switch to Apps Script mode, copy the
                  generated script into your Sheet under{" "}
                  <em>Extensions &gt; Apps Script</em>, deploy it as a Web App,
                  and paste the Web App URL into Settings.
                </li>
                <li>
                  • <strong>Notifications &amp; ⌘K Search:</strong> Click the
                  bell icon or Notifications tab to see live alerts for key
                  events and failed deliveries. Press <code>⌘K</code> (or{" "}
                  <code>Ctrl+K</code>) anywhere to jump between steps instantly.
                </li>
              </ul>
            </div>
          </CardContent>
        </Card>
      </section>

      {/* SECTION 3: DYNAMIC EXTRA DETAILS (MINI DATA) */}
      <section id="section-mini-data" className="scroll-mt-6">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <IconSparkles className="text-primary size-5" />
              <Badge variant="secondary">Section 3</Badge>
            </div>
            <CardTitle className="text-xl">
              Dynamic Extra Details (&ldquo;Mini Data&rdquo;): How Live Data
              Travels With Events
            </CardTitle>
            <CardDescription>
              How to attach live product prices, SKUs, form answers, campaign
              tags, or custom variables — and drop any of them into their own
              Google Sheet column.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-6 text-sm leading-relaxed">
            <p className="text-muted-foreground">
              Every event sent to RowHook carries an{" "}
              <strong>Extra Details</strong> bundle (called <code>payload</code>{" "}
              under the hood). You can attach <strong>fixed tags</strong> inside
              Step 3 (like <code>source = homepage</code>), or pass{" "}
              <strong>live dynamic values</strong> automatically from your
              website using any of the 4 built-in methods below.
            </p>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="flex flex-col gap-2 rounded-lg border p-4">
                <div className="font-semibold">
                  Method 1: Add data-* attributes on buttons or links
                </div>
                <p className="text-muted-foreground text-xs leading-relaxed">
                  Add any <code>data-*</code> attribute directly on a button or
                  link in your HTML (works great in Shopify Liquid, Webflow
                  custom attributes, WordPress, or custom code). When clicked,
                  RowHook reads every <code>data-*</code> value automatically.
                </p>
                <pre className="bg-muted/50 overflow-x-auto rounded-md border p-3 font-mono text-xs">
{`<button
  data-price="49.00"
  data-sku="HOODIE-BLK-L"
  data-plan="Pro"
>
  Buy Now
</button>`}
                </pre>
                <p className="text-muted-foreground text-xs">
                  Result saved in Extra Details:{" "}
                  <code>{`{"price":"49.00","sku":"HOODIE-BLK-L","plan":"Pro"}`}</code>
                </p>
              </div>

              <div className="flex flex-col gap-2 rounded-lg border p-4">
                <div className="font-semibold">
                  Method 2: Automatic form answers
                </div>
                <p className="text-muted-foreground text-xs leading-relaxed">
                  Whenever a visitor submits any HTML form on your site and{" "}
                  <strong>Form Submissions</strong> is turned on, RowHook
                  automatically collects every filled-in input by its field name
                  (like <code>name</code>, <code>email</code>,{" "}
                  <code>phone</code>, <code>message</code>) and attaches them as
                  extra details. Password, passcode, credit card, CVV, and SSN
                  inputs are automatically ignored for safety.
                </p>
              </div>

              <div className="flex flex-col gap-2 rounded-lg border p-4">
                <div className="font-semibold">
                  Method 3: Page link tags (URL parameters)
                </div>
                <p className="text-muted-foreground text-xs leading-relaxed">
                  When <strong>Include page link tags</strong> is switched on in
                  an event rule, any query parameters in the visitor&apos;s
                  browser address bar are automatically attached.
                </p>
                <pre className="bg-muted/50 overflow-x-auto rounded-md border p-3 font-mono text-xs">
{`https://yourshop.com/checkout?utm_source=instagram&promo=VIP20`}
                </pre>
                <p className="text-muted-foreground text-xs">
                  Result saved in Extra Details:{" "}
                  <code>{`{"utm_source":"instagram","promo":"VIP20"}`}</code>
                </p>
              </div>

              <div className="flex flex-col gap-2 rounded-lg border p-4">
                <div className="font-semibold">
                  Method 4: Send live variables via RowHook.send(...)
                </div>
                <p className="text-muted-foreground text-xs leading-relaxed">
                  From any script on your website or checkout confirmation page,
                  call <code>window.RowHook.send</code> with the event name and
                  any live JavaScript object:
                </p>
                <pre className="bg-muted/50 overflow-x-auto rounded-md border p-3 font-mono text-xs">
{`window.RowHook.send("purchase_completed", {
  order_id: "ORD-1042",
  total: 89.50,
  customer_email: "buyer@example.com"
});`}
                </pre>
              </div>
            </div>

            <Separator />

            <div className="flex flex-col gap-3">
              <div className="flex items-center gap-2 font-semibold">
                <IconDatabase className="size-4" />
                How to put a dynamic field into its own Google Sheet column
              </div>
              <p className="text-muted-foreground text-xs leading-relaxed">
                By default, all extra details are stored together in the{" "}
                <strong>Extra Details</strong> column as JSON. If you want a
                specific dynamic value — like <code>price</code>,{" "}
                <code>email</code>, or <code>utm_source</code> — to sit cleanly
                in its own column:
              </p>
              <ol className="flex flex-col gap-2 text-xs">
                <li className="flex items-start gap-2.5">
                  <span className="bg-muted flex size-5 shrink-0 items-center justify-center rounded-full font-semibold">
                    1
                  </span>
                  <span>
                    Open <strong>Step 2: Destinations</strong> and scroll to the{" "}
                    <strong>Google Sheet Columns</strong> card.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="bg-muted flex size-5 shrink-0 items-center justify-center rounded-full font-semibold">
                    2
                  </span>
                  <span>
                    Click <strong>Add Column</strong> and type the spreadsheet
                    header you want (for example: <code>Price</code>).
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="bg-muted flex size-5 shrink-0 items-center justify-center rounded-full font-semibold">
                    3
                  </span>
                  <span>
                    In the data dropdown for that column, select{" "}
                    <strong>Custom Extra Field...</strong> and type the exact
                    field name (for example: <code>price</code> or{" "}
                    <code>customer.email</code> for nested objects).
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="bg-muted flex size-5 shrink-0 items-center justify-center rounded-full font-semibold">
                    4
                  </span>
                  <span>
                    Click <strong>Save Columns</strong>. Every future event with
                    that field will drop its value directly into that column.
                  </span>
                </li>
              </ol>
            </div>

            <Separator />

            <div className="flex flex-col gap-2">
              <div className="font-semibold">
                Direct API Format (<code>POST {appOrigin}/api/events</code>)
              </div>
              <p className="text-muted-foreground text-xs leading-relaxed">
                If you send events directly from a server or script via HTTP
                POST, include a JSON body with <code>event_name</code> (required)
                and any extra fields inside <code>payload</code>:
              </p>
              <pre className="bg-muted/50 overflow-x-auto rounded-md border p-3 font-mono text-xs">
{`POST ${appOrigin}/api/events
Content-Type: application/json

{
  "event_name": "order_paid",
  "accessible_name": "Order #1042",
  "page_url": "https://yourshop.com/thank-you",
  "payload": {
    "order_id": "1042",
    "price": "89.50",
    "email": "buyer@example.com"
  }
}`}
              </pre>
            </div>
          </CardContent>
        </Card>
      </section>

      {/* SECTION 4: TESTING & TROUBLESHOOTING */}
      <section id="section-troubleshooting" className="scroll-mt-6">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <IconLifebuoy className="text-primary size-5" />
              <Badge variant="secondary">Section 4</Badge>
            </div>
            <CardTitle className="text-xl">
              Testing, Reading Receipts &amp; Fixing Common Issues
            </CardTitle>
            <CardDescription>
              How to verify everything works end-to-end and what every status or
              error message means.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-6 text-sm leading-relaxed">
            <div className="flex flex-col gap-2.5">
              <h2 className="text-base font-semibold">
                60-Second Setup Check
              </h2>
              <div className="grid gap-2.5 sm:grid-cols-2">
                <div className="flex items-start gap-2.5 rounded-lg border p-3 text-xs">
                  <IconCheck className="mt-0.5 size-4 shrink-0 text-green-500" />
                  <div>
                    <div className="font-semibold">
                      1. Confirm a destination is active
                    </div>
                    <p className="text-muted-foreground mt-0.5">
                      In Step 2, verify Google Sheets shows{" "}
                      <strong>Connected</strong> or at least one Webhook switch
                      is turned <strong>On</strong>.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5 rounded-lg border p-3 text-xs">
                  <IconCheck className="mt-0.5 size-4 shrink-0 text-green-500" />
                  <div>
                    <div className="font-semibold">
                      2. Fire a test from Step 3 or Live Activity
                    </div>
                    <p className="text-muted-foreground mt-0.5">
                      Click <strong>Test</strong> on any rule in Step 3. Look
                      for a green confirmation such as{" "}
                      <code>Saved to &quot;Events&quot; (Row 2)</code>.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5 rounded-lg border p-3 text-xs">
                  <IconCheck className="mt-0.5 size-4 shrink-0 text-green-500" />
                  <div>
                    <div className="font-semibold">
                      3. Click a button on your live website
                    </div>
                    <p className="text-muted-foreground mt-0.5">
                      Open your website where you pasted the Step 1 script,
                      click a button, then check <strong>Live Activity</strong>{" "}
                      — the row appears automatically within seconds.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5 rounded-lg border p-3 text-xs">
                  <IconCheck className="mt-0.5 size-4 shrink-0 text-green-500" />
                  <div>
                    <div className="font-semibold">
                      4. Verify your Google Sheet
                    </div>
                    <p className="text-muted-foreground mt-0.5">
                      Click <strong>Open in Google Sheets</strong> in Step 2 and
                      confirm the new row landed at the bottom with your chosen
                      columns.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <Separator />

            <div className="flex flex-col gap-3">
              <h2 className="text-base font-semibold">
                What Each Delivery Status Means
              </h2>
              <div className="grid gap-3 md:grid-cols-3">
                <div className="rounded-lg border p-3 text-xs">
                  <Badge variant="outline" className="mb-2">
                    Saved
                  </Badge>
                  <p className="text-muted-foreground leading-relaxed">
                    Every connected destination accepted the event (Google
                    Sheets added the row and/or all active webhooks returned a
                    2xx success status).
                  </p>
                </div>
                <div className="rounded-lg border p-3 text-xs">
                  <Badge variant="outline" className="mb-2">
                    Partially Sent
                  </Badge>
                  <p className="text-muted-foreground leading-relaxed">
                    At least one destination succeeded, and at least one failed.
                    Expand the event in Live Activity to see which destination
                    succeeded and which returned an error.
                  </p>
                </div>
                <div className="rounded-lg border p-3 text-xs">
                  <Badge variant="destructive" className="mb-2">
                    Failed
                  </Badge>
                  <p className="text-muted-foreground leading-relaxed">
                    No destination accepted the event — either no destination is
                    connected yet, your Google session expired, or the webhook
                    endpoint returned an error.
                  </p>
                </div>
              </div>
            </div>

            <Separator />

            <div className="flex flex-col gap-3">
              <h2 className="text-base font-semibold">
                Common Problems &amp; Exact Fixes
              </h2>
              <div className="flex flex-col gap-3 text-xs">
                <div className="rounded-lg border p-3.5">
                  <div className="font-semibold">
                    &ldquo;No destination is connected yet&rdquo; (HTTP 503)
                  </div>
                  <p className="text-muted-foreground mt-1 leading-relaxed">
                    RowHook never fakes a successful save. If an event arrives
                    before you connect Google Sheets or turn on a webhook, it is
                    logged as Failed with status 503. Go to{" "}
                    <strong>Step 2: Destinations</strong>, connect your sheet or
                    enable a webhook, and test again.
                  </p>
                </div>

                <div className="rounded-lg border p-3.5">
                  <div className="font-semibold">
                    Google Sign-In says &ldquo;Access blocked: Error 403
                    access_denied&rdquo;
                  </div>
                  <p className="text-muted-foreground mt-1 leading-relaxed">
                    This comes from Google Cloud&apos;s OAuth consent screen
                    being in Testing mode. Add the Gmail address you are signing
                    in with under{" "}
                    <strong>
                      Google Cloud Console &gt; APIs &amp; Services &gt; OAuth
                      consent screen &gt; Test users
                    </strong>{" "}
                    (or publish the OAuth app), then sign in again.
                  </p>
                </div>

                <div className="rounded-lg border p-3.5">
                  <div className="font-semibold">
                    Google Sheets stops saving later with &ldquo;Session
                    expired&rdquo; (HTTP 401)
                  </div>
                  <p className="text-muted-foreground mt-1 leading-relaxed">
                    Browser Google OAuth access tokens expire after about an
                    hour. Either click <strong>Reconnect Google</strong> in Step
                    2, or configure the{" "}
                    <strong>24/7 Google Apps Script Link</strong> inside{" "}
                    <strong>Settings</strong> so Google Sheets continues
                    receiving rows permanently without needing an active sign-in
                    session.
                  </p>
                </div>

                <div className="rounded-lg border p-3.5">
                  <div className="font-semibold">
                    Webhook Test fails or URL is rejected
                  </div>
                  <p className="text-muted-foreground mt-1 leading-relaxed">
                    Webhook addresses must start with <code>https://</code> and
                    be reachable on the public internet (private or local
                    addresses like <code>localhost</code> or{" "}
                    <code>192.168.x.x</code> are blocked). If the receiving
                    server takes longer than 10 seconds to reply, the request
                    times out. Use the <strong>Edit</strong> button on the
                    webhook in Step 2 to fix the URL or headers and click{" "}
                    <strong>Test</strong> again.
                  </p>
                </div>

                <div className="rounded-lg border p-3.5">
                  <div className="font-semibold">
                    Events from my website return HTTP 403 (&ldquo;not on your
                    allowed websites list&rdquo;)
                  </div>
                  <p className="text-muted-foreground mt-1 leading-relaxed">
                    Open <strong>Settings &gt; Allowed Websites</strong>. Either
                    add your full domain (for example{" "}
                    <code>https://yourshop.com</code>) or clear the box
                    completely to allow events from any site where you pasted
                    your code.
                  </p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </section>
    </article>
  );
}
