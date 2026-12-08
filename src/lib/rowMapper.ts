import type {
  IncomingEventEnvelope,
  InternalClefResult,
  SheetColumnMapping,
} from '../types/events.ts';

function getNestedValue(source: Record<string, unknown>, path: string): unknown {
  const parts = path.split('.');
  let current: unknown = source;
  for (const part of parts) {
    if (current === null || current === undefined || typeof current !== 'object') {
      return '';
    }
    current = (current as Record<string, unknown>)[part];
  }
  return current;
}

function serializeCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

export function mapEventToRow(
  envelope: IncomingEventEnvelope,
  columns: SheetColumnMapping[],
  meta: {
    transactionId: string;
    timestampIso: string;
    origin: string;
    clef?: InternalClefResult;
  }
): string[] {
  const payload = envelope.payload && typeof envelope.payload === 'object' ? envelope.payload : {};
  const accessibleName = envelope.accessible_name || envelope.target_text || '';

  const directFields: Record<string, string> = {
    transaction_id: envelope.transaction_id || meta.transactionId,
    timestamp_iso: envelope.timestamp_iso || meta.timestampIso,
    event_name: envelope.event_name || 'unnamed_event',
    accessible_name: accessibleName,
    aria_role: envelope.aria_role || '',
    landmark: envelope.landmark || '',
    action_label: meta.clef?.categoryLabel || envelope.event_name || '',
    listener_type: envelope.listener_type || 'direct',
    listener_id: envelope.listener_id || '',
    page_url: envelope.page_url || '',
    page_title: envelope.page_title || '',
    target_selector: envelope.target_selector || '',
    target_text: accessibleName,
    target_tag: envelope.target_tag || '',
    origin: meta.origin || '',
    payload_json: JSON.stringify(payload),
  };

  return columns.map((col) => {
    if (Object.prototype.hasOwnProperty.call(directFields, col.source)) {
      return directFields[col.source];
    }
    if (col.source.startsWith('payload.')) {
      return serializeCell(getNestedValue(payload, col.source.slice('payload.'.length)));
    }
    return serializeCell(getNestedValue(payload, col.source));
  });
}

export function parseSpreadsheetId(rawInput: string): string {
  const trimmed = rawInput.trim();
  if (!trimmed) return '';
  const match = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (match && match[1]) {
    return match[1];
  }
  return /^[a-zA-Z0-9-_]{10,}$/.test(trimmed) ? trimmed : '';
}

export function isValidAppsScriptUrl(rawUrl: string): boolean {
  if (!rawUrl || !rawUrl.trim()) return false;
  try {
    const parsed = new URL(rawUrl.trim());
    return (
      parsed.protocol === 'https:' &&
      parsed.hostname === 'script.google.com' &&
      parsed.pathname.startsWith('/macros/s/')
    );
  } catch {
    return false;
  }
}

export function validateHttpDestinationUrl(rawUrl: string): { ok: boolean; error?: string } {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return { ok: false, error: 'Enter a destination URL.' };
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, error: 'Destination URL must be a valid https:// address.' };
  }
  if (parsed.protocol !== 'https:') {
    return { ok: false, error: 'Destination URL must use https:// for secure delivery.' };
  }
  const host = parsed.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host === '[::1]' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    /^10\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^169\.254\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
  ) {
    return { ok: false, error: 'Private or local network URLs are not allowed as remote destinations.' };
  }
  return { ok: true };
}

export function sanitizeGlobalIdentifier(name: string): string {
  const cleaned = (name || 'RowHook').replace(/[^a-zA-Z0-9_$]/g, '');
  if (!cleaned || /^[0-9]/.test(cleaned)) {
    return 'RowHook';
  }
  return cleaned;
}
