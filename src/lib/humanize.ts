import type { DestinationReceipt, EventListenerConfig, TransactionRecord } from "@/types/events";

export const COLUMN_SOURCE_OPTIONS: Array<{
  value: string;
  label: string;
  helper: string;
}> = [
  { value: "timestamp_iso", label: "Date & Time", helper: "When the action happened" },
  { value: "event_name", label: "Event Name", helper: "Short name of the event" },
  { value: "accessible_name", label: "Button or Link Text", helper: "Words on the button or link that was clicked" },
  { value: "aria_role", label: "Item Type", helper: "Whether it was a button, link, or form" },
  { value: "landmark", label: "Section on Page", helper: "Area of the page, like Header or Checkout" },
  { value: "action_label", label: "Category", helper: "Plain-English grouping for the action" },
  { value: "page_url", label: "Page Link", helper: "Full website link where it happened" },
  { value: "page_title", label: "Page Title", helper: "Name of the webpage" },
  { value: "payload_json", label: "Extra Details", helper: "Any extra data sent with the event" },
  { value: "origin", label: "Website", helper: "Website that sent the event" },
  { value: "listener_type", label: "Trigger Type", helper: "Click, form submit, page visit, or custom" },
  { value: "transaction_id", label: "Unique Row ID", helper: "Unique tracking number for each row" },
];

export function getColumnSourceLabel(source: string): string {
  const found = COLUMN_SOURCE_OPTIONS.find((opt) => opt.value === source);
  if (found) return found.label;
  if (source.startsWith("payload.")) {
    return `Extra field: ${source.slice("payload.".length)}`;
  }
  return source;
}

/**
 * Turns raw Google Sheets A1 ranges like "'Transactions'!A2:G2" or "Sheet1!A14:E14"
 * into clear everyday English like "Saved to Google Sheets (Row 2)".
 */
export function formatSheetsReceipt(rawRange: string, tabName?: string): string {
  const cleaned = (rawRange || "").trim();
  if (!cleaned) {
    return tabName ? `Saved to Google Sheets (${tabName})` : "Saved to Google Sheets";
  }

  const rangeMatch = cleaned.match(/^(?:'?([^'!]+)'?!)?[A-Z]+(\d+)(?::[A-Z]+(\d+))?$/i);
  if (rangeMatch) {
    const matchedTab = rangeMatch[1] || tabName;
    const rowNum = rangeMatch[2];
    if (matchedTab) {
      return `Saved to "${matchedTab}" (Row ${rowNum})`;
    }
    return `Saved to Google Sheets (Row ${rowNum})`;
  }

  if (cleaned.toLowerCase() === "row appended") {
    return "Saved a new row to Google Sheets";
  }

  return cleaned;
}

export function formatReceiptSummary(receipt: DestinationReceipt): string {
  if (receipt.status === "failed") {
    return `${receipt.destinationName}: ${formatHumanError(receipt.error || `Error ${receipt.httpStatus}`)}`;
  }
  if (receipt.kind === "google_sheets" || receipt.kind === "apps_script") {
    return formatSheetsReceipt(receipt.detail);
  }
  const msText = receipt.latencyMs > 0 ? ` in ${receipt.latencyMs}ms` : "";
  return `Sent to ${receipt.destinationName} (Status ${receipt.httpStatus}${msText})`;
}

export function formatTransactionDestination(tx: TransactionRecord): string {
  if (tx.receipts && tx.receipts.length > 0) {
    const ok = tx.receipts.filter((r) => r.status === "delivered");
    if (ok.length === 1) {
      return formatReceiptSummary(ok[0]);
    }
    if (ok.length > 1) {
      return `Sent to ${ok.length} destinations`;
    }
    const firstErr = tx.receipts[0];
    return `${firstErr.destinationName} failed`;
  }
  if (tx.updatedRange) {
    return formatSheetsReceipt(tx.updatedRange);
  }
  if (tx.status === "failed") {
    return "Not delivered";
  }
  return "Saved";
}

export function formatTransactionStatus(status: TransactionRecord["status"]): string {
  if (status === "appended") return "Saved";
  if (status === "partial") return "Partially Sent";
  return "Failed";
}

export function formatTriggerType(type: string): string {
  switch (type) {
    case "click":
      return "Button Click";
    case "submit":
      return "Form Submit";
    case "page_view":
      return "Page Visit";
    case "custom_event":
    case "api":
    case "direct":
      return "Custom Event";
    case "tag_attribute":
      return "Tagged Element";
    case "visibility":
      return "Page Scroll";
    case "change":
      return "Field Change";
    case "webhook":
      return "Incoming Hook";
    default:
      return "Event";
  }
}

export function describeListenerTrigger(listener: EventListenerConfig): string {
  if (listener.triggers && listener.triggers.length > 0) {
    return listener.triggers.map((t) => t.label || t.value).join(" or ");
  }
  if (listener.type === "click") {
    if (listener.buttonText) return `When someone clicks "${listener.buttonText}"`;
    if (listener.selector) return `When someone clicks ${listener.selector}`;
    return "When someone clicks a button";
  }
  if (listener.type === "submit") {
    return "When someone submits a form on your site";
  }
  if (listener.type === "page_view") {
    return listener.urlPattern
      ? `When someone visits a page with "${listener.urlPattern}"`
      : "When someone visits any page";
  }
  if (listener.type === "custom_event") {
    return `When your site sends "${listener.customEventName || listener.eventName}"`;
  }
  return `When "${listener.eventName}" happens`;
}

/**
 * Translates raw Firebase / Google OAuth / network errors into clear everyday language
 * without hiding or softening real failures.
 */
export function formatHumanError(err: unknown): string {
  const raw =
    err instanceof Error
      ? err.message
      : typeof err === "string"
        ? err
        : "Something went wrong.";

  const lower = raw.toLowerCase();

  if (lower.includes("auth/popup-closed-by-user")) {
    return "The Google sign-in window was closed before finishing. Click Sign in with Google to try again.";
  }
  if (lower.includes("auth/cancelled-popup-request")) {
    return "A Google sign-in window is already open. Finish signing in there or try again.";
  }
  if (lower.includes("auth/popup-blocked")) {
    return "Your browser blocked the Google sign-in window. Allow popups for this site and click Sign in with Google again.";
  }
  if (lower.includes("auth/unauthorized-domain")) {
    return "This website address is not authorized in Firebase Authentication settings yet.";
  }
  if (lower.includes("access_denied") || lower.includes("verification process")) {
    return "Google blocked sign-in for this email (Error 403: access_denied). The Google Cloud OAuth app is still in Testing mode — add your email under Google Cloud Console > OAuth consent screen > Test users, or publish the OAuth app.";
  }
  if (lower.includes("unauthenticated") || lower.includes("invalid authentication credentials") || lower.includes("401")) {
    return "Your Google sign-in session expired. Click Sign in with Google again to reconnect.";
  }
  if (lower.includes("no destination is connected")) {
    return "No destination is connected yet. Go to Step 2 and connect Google Sheets or add a webhook first.";
  }
  if (lower.includes("enotfound") || lower.includes("econnrefused") || lower.includes("fetch failed")) {
    return `Could not reach that web address. Check that the URL is spelled correctly and online. (${raw})`;
  }
  if (lower.includes("aborted") || lower.includes("timeout")) {
    return "The destination took too long to respond (timed out after 10 seconds).";
  }

  return raw.replace(/^Firebase:\s*Error\s*\([^)]+\)\.?/i, "").trim() || raw;
}

export function formatShortTime(iso: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const now = Date.now();
  const diffSec = Math.floor((now - d.getTime()) / 1000);
  if (diffSec < 60) return "Just now";
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  return d.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}
