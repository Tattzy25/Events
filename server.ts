import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type NextFunction, type Request, type Response } from 'express';
import {
  DEFAULT_CONFIG,
  type DestinationReceipt,
  type DiscoveredCatalog,
  type EventDefinedBy,
  type EventListenerConfig,
  type HttpDestination,
  type HttpDestinationHeader,
  type IncomingEventEnvelope,
  type InternalClefResult,
  type ListenerType,
  type NotificationItem,
  type PlatformConfig,
  type RelayStatus,
  type SheetColumnMapping,
  type SmartTriggerItem,
  type TransactionRecord,
  type UrlMatchType,
} from './src/types/events.ts';
import { buildEmbedScript } from './src/lib/embedBuilder.ts';
import { evaluateEventWithClef } from './src/lib/clefEngine.ts';
import {
  isValidAppsScriptUrl,
  mapEventToRow,
  parseSpreadsheetId,
  sanitizeGlobalIdentifier,
  validateHttpDestinationUrl,
} from './src/lib/rowMapper.ts';
import { appendRowToSheet, getSpreadsheetMetadata, SheetsApiError } from './src/lib/sheetsApi.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;

const VALID_LISTENER_TYPES = new Set<ListenerType>([
  'click',
  'submit',
  'custom_event',
  'tag_attribute',
  'page_view',
  'visibility',
  'change',
  'webhook',
]);

interface GoogleAuthUser {
  email: string;
  displayName: string;
  photoURL: string;
}

interface GoogleOAuthSession {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
  user: GoogleAuthUser;
}

interface ActiveRelaySession {
  accessToken: string;
  spreadsheetId: string;
  spreadsheetTitle: string;
  sheetName: string;
  spreadsheetUrl: string;
  connectedByEmail: string;
  connectedAt: string;
}

const DATA_DIR = path.resolve(__dirname, 'data');
const STATE_FILE = path.join(DATA_DIR, 'rowhook-state.json');

let platformConfig: PlatformConfig = structuredClone(DEFAULT_CONFIG);
let googleSession: GoogleOAuthSession | null = null;
let activeRelay: ActiveRelaySession | null = null;
const transactions: TransactionRecord[] = [];
const notifications: NotificationItem[] = [];
const MAX_TRANSACTIONS = 500;
const MAX_NOTIFICATIONS = 200;

function getGoogleOAuthCredentials(): { clientId: string; clientSecret: string } {
  return {
    clientId: (process.env.CLIENT_ID || '').trim(),
    clientSecret: (process.env.CLIENT_SECRET || '').trim(),
  };
}

async function refreshGoogleAccessToken(): Promise<string> {
  if (!googleSession?.refreshToken) {
    throw new Error('No Google refresh token is stored. Sign in with Google again.');
  }
  const { clientId, clientSecret } = getGoogleOAuthCredentials();
  if (!clientId || !clientSecret) {
    throw new Error('Missing CLIENT_ID or CLIENT_SECRET environment variables on the server.');
  }

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: googleSession.refreshToken,
      grant_type: 'refresh_token',
    }),
  });

  const tokenData = (await tokenRes.json().catch(() => ({}))) as {
    access_token?: string;
    expires_in?: number;
    error?: string;
    error_description?: string;
  };

  if (!tokenRes.ok || !tokenData.access_token) {
    throw new Error(
      tokenData.error_description ||
        tokenData.error ||
        `Google token refresh failed (HTTP ${tokenRes.status}).`
    );
  }

  const expiresInSec = Number(tokenData.expires_in) || 3600;
  googleSession = {
    ...googleSession,
    accessToken: tokenData.access_token,
    expiresAt: Date.now() + expiresInSec * 1000,
  };
  if (activeRelay) {
    activeRelay = {
      ...activeRelay,
      accessToken: tokenData.access_token,
    };
  }
  saveStateToDisk();
  return tokenData.access_token;
}

async function getValidGoogleAccessToken(explicitToken?: string | null): Promise<string | null> {
  if (googleSession) {
    if (googleSession.accessToken && googleSession.expiresAt > Date.now() + 60_000) {
      return googleSession.accessToken;
    }
    if (googleSession.refreshToken) {
      return await refreshGoogleAccessToken();
    }
    if (googleSession.accessToken) {
      return googleSession.accessToken;
    }
  }
  if (explicitToken && explicitToken.trim()) {
    return explicitToken.trim();
  }
  if (activeRelay?.accessToken) {
    return activeRelay.accessToken;
  }
  return null;
}

// Real live Site Discovery index populated from actual ARIA/semantic incoming events
const discoveredDomains = new Map<string, { count: number; lastSeen: string }>();
const discoveredButtons = new Map<
  string,
  { role: string; landmark: string; pages: Set<string>; count: number; lastSeen: string }
>();
const discoveredPages = new Map<string, { title: string; count: number; lastSeen: string }>();
const discoveredApiEvents = new Map<string, { count: number; lastSeen: string }>();

function saveStateToDisk(): void {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const snapshot = {
      config: platformConfig,
      transactions,
      notifications,
      googleSession,
      relay: activeRelay,
    };
    const tmpFile = `${STATE_FILE}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(snapshot, null, 2), 'utf8');
    fs.renameSync(tmpFile, STATE_FILE);
  } catch (err) {
    console.error('Failed to save RowHook state JSON:', err);
  }
}

function loadStateFromDisk(): void {
  try {
    if (!fs.existsSync(STATE_FILE)) return;
    const raw = fs.readFileSync(STATE_FILE, 'utf8');
    const parsed = JSON.parse(raw) as {
      config?: Partial<PlatformConfig>;
      transactions?: TransactionRecord[];
      notifications?: NotificationItem[];
      googleSession?: GoogleOAuthSession | null;
      relay?: ActiveRelaySession | null;
    };
    if (parsed.config && typeof parsed.config === 'object') {
      platformConfig = {
        listeners: Array.isArray(parsed.config.listeners) ? parsed.config.listeners : [],
        columns: Array.isArray(parsed.config.columns) ? parsed.config.columns : [],
        settings: {
          ...DEFAULT_CONFIG.settings,
          ...(parsed.config.settings || {}),
        },
        destination: {
          ...DEFAULT_CONFIG.destination,
          ...(parsed.config.destination || {}),
        },
        httpDestinations: Array.isArray(parsed.config.httpDestinations)
          ? parsed.config.httpDestinations
          : [],
      };
    }
    if (parsed.googleSession && typeof parsed.googleSession === 'object' && parsed.googleSession.user) {
      googleSession = {
        accessToken: String(parsed.googleSession.accessToken || ''),
        refreshToken: String(parsed.googleSession.refreshToken || ''),
        expiresAt: Number(parsed.googleSession.expiresAt) || 0,
        user: {
          email: String(parsed.googleSession.user.email || ''),
          displayName: String(parsed.googleSession.user.displayName || ''),
          photoURL: String(parsed.googleSession.user.photoURL || ''),
        },
      };
    }
    if (parsed.relay && typeof parsed.relay === 'object' && parsed.relay.spreadsheetId) {
      activeRelay = {
        accessToken: String(parsed.relay.accessToken || googleSession?.accessToken || ''),
        spreadsheetId: String(parsed.relay.spreadsheetId || ''),
        spreadsheetTitle: String(parsed.relay.spreadsheetTitle || ''),
        sheetName: String(parsed.relay.sheetName || ''),
        spreadsheetUrl: String(parsed.relay.spreadsheetUrl || ''),
        connectedByEmail: String(parsed.relay.connectedByEmail || googleSession?.user.email || ''),
        connectedAt: String(parsed.relay.connectedAt || ''),
      };
    }
    if (Array.isArray(parsed.transactions)) {
      transactions.splice(0, transactions.length, ...parsed.transactions.slice(0, MAX_TRANSACTIONS));
      for (const tx of [...transactions].reverse()) {
        trackDiscovery(
          {
            event_name: tx.eventName,
            listener_type: tx.listenerType,
            page_url: tx.pageUrl,
            page_title: tx.pageTitle,
            accessible_name: tx.accessibleName || tx.targetText,
            target_text: tx.targetText,
            aria_role: tx.ariaRole,
            landmark: tx.landmark,
          },
          tx.origin,
          tx.timestamp
        );
      }
    }
    if (Array.isArray(parsed.notifications)) {
      notifications.splice(0, notifications.length, ...parsed.notifications.slice(0, MAX_NOTIFICATIONS));
    }
  } catch (err) {
    console.error('Failed to load RowHook state JSON:', err);
  }
}

function looksLikeDomJunk(label: string): boolean {
  const s = label.trim();
  if (!s) return true;
  if (/^[:.#@][a-zA-Z_-]+\s*\{|--[a-zA-Z0-9-]+:|function\s*\(|<style|<script/i.test(s)) {
    return true;
  }
  return false;
}

function trackDiscovery(
  envelope: IncomingEventEnvelope,
  originHeader: string,
  timestampIso: string,
  clef?: InternalClefResult
): void {
  const domain = extractDomain(originHeader || envelope.page_url || '');
  if (domain && domain !== 'dashboard') {
    const existingDom = discoveredDomains.get(domain);
    if (existingDom) {
      existingDom.count += 1;
      existingDom.lastSeen = timestampIso;
    } else if (discoveredDomains.size < 100) {
      discoveredDomains.set(domain, { count: 1, lastSeen: timestampIso });
    }
  }

  const page = (envelope.page_url || '').trim();
  if (page) {
    const existingPage = discoveredPages.get(page);
    if (existingPage) {
      existingPage.count += 1;
      existingPage.lastSeen = timestampIso;
      if (envelope.page_title) existingPage.title = envelope.page_title;
    } else if (discoveredPages.size < 200) {
      discoveredPages.set(page, {
        title: envelope.page_title || '',
        count: 1,
        lastSeen: timestampIso,
      });
    }
  }

  const label = (envelope.accessible_name || envelope.target_text || '').trim();
  const isClickKind = envelope.listener_type === 'click' || envelope.listener_type === 'tag_attribute';
  if (label && isClickKind && !looksLikeDomJunk(label) && !clef?.isNoise) {
    const existingBtn = discoveredButtons.get(label);
    if (existingBtn) {
      if (page) existingBtn.pages.add(page);
      if (envelope.aria_role) existingBtn.role = envelope.aria_role;
      if (envelope.landmark) existingBtn.landmark = envelope.landmark;
      existingBtn.count += 1;
      existingBtn.lastSeen = timestampIso;
    } else if (discoveredButtons.size < 200) {
      const pages = new Set<string>();
      if (page) pages.add(page);
      discoveredButtons.set(label, {
        role: envelope.aria_role || 'button',
        landmark: envelope.landmark || '',
        pages,
        count: 1,
        lastSeen: timestampIso,
      });
    }
  }

  if (
    envelope.event_name &&
    (envelope.listener_type === 'custom_event' ||
      envelope.listener_type === 'api' ||
      envelope.listener_type === 'direct' ||
      envelope.listener_type === 'webhook')
  ) {
    const existingApi = discoveredApiEvents.get(envelope.event_name);
    if (existingApi) {
      existingApi.count += 1;
      existingApi.lastSeen = timestampIso;
    } else if (discoveredApiEvents.size < 200) {
      discoveredApiEvents.set(envelope.event_name, { count: 1, lastSeen: timestampIso });
    }
  }
}

function extractDomain(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed || trimmed === 'dashboard') return '';
  try {
    const u = new URL(trimmed);
    return u.hostname;
  } catch {
    return '';
  }
}

function getDiscoveredCatalog(): DiscoveredCatalog {
  return {
    connectedDomains: Array.from(discoveredDomains.entries())
      .map(([domain, data]) => ({ domain, count: data.count, lastSeen: data.lastSeen }))
      .sort((a, b) => b.count - a.count),
    buttonClicks: Array.from(discoveredButtons.entries())
      .map(([text, data]) => ({
        text,
        role: data.role,
        landmark: data.landmark,
        pages: Math.max(1, data.pages.size),
        count: data.count,
        lastSeen: data.lastSeen,
      }))
      .sort((a, b) => b.count - a.count),
    pageVisits: Array.from(discoveredPages.entries())
      .map(([url, data]) => ({
        url,
        title: data.title,
        count: data.count,
        lastSeen: data.lastSeen,
      }))
      .sort((a, b) => b.count - a.count),
    apiEvents: Array.from(discoveredApiEvents.entries())
      .map(([name, data]) => ({
        name,
        count: data.count,
        lastSeen: data.lastSeen,
      }))
      .sort((a, b) => b.count - a.count),
  };
}

function pushNotification(item: Omit<NotificationItem, 'id' | 'read'>): void {
  notifications.unshift({
    ...item,
    id: `ntf_${crypto.randomUUID().slice(0, 12)}`,
    read: false,
  });
  if (notifications.length > MAX_NOTIFICATIONS) {
    notifications.length = MAX_NOTIFICATIONS;
  }
  saveStateToDisk();
}

function recordTransaction(record: TransactionRecord): void {
  transactions.unshift(record);
  if (transactions.length > MAX_TRANSACTIONS) {
    transactions.length = MAX_TRANSACTIONS;
  }
  saveStateToDisk();
}

function getRequestOriginUrl(req: Request): string {
  const configured = process.env.APP_URL?.trim();
  if (configured && /^https?:\/\//i.test(configured)) {
    return configured.replace(/\/+$/, '');
  }
  const proto = String(req.headers['x-forwarded-proto'] || req.protocol || 'http').split(',')[0].trim();
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || `localhost:${PORT}`).split(',')[0].trim();
  return `${proto}://${host}`;
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  return token.length > 0 ? token : null;
}

function isOriginAllowed(origin: string, allowedOrigins: string[]): boolean {
  if (!allowedOrigins.length) return true;
  if (!origin) return false;
  const normalized = origin.trim().toLowerCase().replace(/\/+$/, '');
  return allowedOrigins.some((entry) => {
    const clean = entry.trim().toLowerCase().replace(/\/+$/, '');
    if (!clean) return false;
    return normalized === clean || normalized.endsWith(`.${clean.replace(/^https?:\/\//, '')}`);
  });
}

function sanitizeTriggers(raw: unknown): SmartTriggerItem[] {
  if (!Array.isArray(raw)) return [];
  const validKinds = new Set(['button_click', 'api_event', 'page_visit', 'form_submit', 'tag']);
  const validUrlTypes = new Set<UrlMatchType>(['any', 'contains', 'starts_with', 'exact', 'ends_with']);
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .slice(0, 40)
    .map((item, idx) => ({
      id: typeof item.id === 'string' && item.id.trim() ? item.id.trim() : `tr_${idx}_${Date.now()}`,
      kind: validKinds.has(String(item.kind)) ? (item.kind as SmartTriggerItem['kind']) : 'button_click',
      label: typeof item.label === 'string' ? item.label.slice(0, 160) : String(item.value || ''),
      value: typeof item.value === 'string' ? item.value.slice(0, 300) : '',
      urlMatchType: validUrlTypes.has(item.urlMatchType as UrlMatchType)
        ? (item.urlMatchType as UrlMatchType)
        : 'contains',
      attributeValue: typeof item.attributeValue === 'string' ? item.attributeValue.slice(0, 200) : undefined,
    }));
}

function sanitizeListeners(raw: unknown): EventListenerConfig[] {
  if (!Array.isArray(raw)) return platformConfig.listeners;
  const validDefinedBy = new Set<EventDefinedBy>(['auto', 'user', 'api']);
  const validUrlTypes = new Set<UrlMatchType>(['any', 'contains', 'starts_with', 'exact', 'ends_with']);

  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .slice(0, 100)
    .map((item, idx) => {
      const rawType =
        typeof item.type === 'string' && VALID_LISTENER_TYPES.has(item.type as ListenerType)
          ? (item.type as ListenerType)
          : 'click';
      const rawStatic: Record<string, string> = {};
      if (item.staticFields && typeof item.staticFields === 'object' && !Array.isArray(item.staticFields)) {
        for (const [k, v] of Object.entries(item.staticFields as Record<string, unknown>)) {
          const cleanKey = k.trim().slice(0, 60);
          if (cleanKey) rawStatic[cleanKey] = String(v ?? '').slice(0, 200);
        }
      }
      return {
        id: typeof item.id === 'string' && item.id.trim() ? item.id.trim() : `lst_${idx}_${Date.now()}`,
        name: typeof item.name === 'string' ? item.name.slice(0, 120) : 'Untitled Event',
        eventName:
          typeof item.eventName === 'string' && item.eventName.trim()
            ? item.eventName.trim().slice(0, 120)
            : 'unnamed_event',
        type: rawType,
        definedBy: validDefinedBy.has(item.definedBy as EventDefinedBy)
          ? (item.definedBy as EventDefinedBy)
          : 'user',
        enabled: Boolean(item.enabled),
        notifyOnTrigger: Boolean(item.notifyOnTrigger),
        buttonText: typeof item.buttonText === 'string' ? item.buttonText.slice(0, 200) : '',
        selector: typeof item.selector === 'string' ? item.selector.slice(0, 300) : '',
        attributeName: typeof item.attributeName === 'string' ? item.attributeName.trim().slice(0, 120) : '',
        attributeValue: typeof item.attributeValue === 'string' ? item.attributeValue.slice(0, 200) : '',
        customEventName: typeof item.customEventName === 'string' ? item.customEventName.trim().slice(0, 120) : '',
        urlMatchType: validUrlTypes.has(item.urlMatchType as UrlMatchType)
          ? (item.urlMatchType as UrlMatchType)
          : 'any',
        urlPattern: typeof item.urlPattern === 'string' ? item.urlPattern.slice(0, 200) : '',
        scrollThreshold: Math.max(1, Math.min(100, Number(item.scrollThreshold) || 50)),
        once: Boolean(item.once),
        cooldownMs: Math.max(0, Math.min(3600000, Number(item.cooldownMs) || 0)),
        captureText: item.captureText !== false,
        captureAttributes: Array.isArray(item.captureAttributes)
          ? item.captureAttributes.map((a) => String(a).trim()).filter(Boolean).slice(0, 30)
          : [],
        captureFormFields: Boolean(item.captureFormFields),
        includeUrlParams: Boolean(item.includeUrlParams),
        staticFields: rawStatic,
        destinationIds: Array.isArray(item.destinationIds)
          ? item.destinationIds.map((d) => String(d).trim()).filter(Boolean).slice(0, 20)
          : [],
        triggers: sanitizeTriggers(item.triggers),
      };
    });
}

function sanitizeColumns(raw: unknown): SheetColumnMapping[] {
  if (!Array.isArray(raw)) return platformConfig.columns;
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .slice(0, 50)
    .map((item, idx) => ({
      id: typeof item.id === 'string' && item.id.trim() ? item.id.trim() : `col_${idx}_${Date.now()}`,
      header: typeof item.header === 'string' && item.header.trim() ? item.header.trim().slice(0, 100) : `Column ${idx + 1}`,
      source: typeof item.source === 'string' && item.source.trim() ? item.source.trim().slice(0, 120) : 'payload_json',
    }));
}

function sanitizeHeaders(raw: unknown): HttpDestinationHeader[] {
  if (!Array.isArray(raw)) return [];
  const forbidden = new Set(['host', 'content-length', 'connection', 'transfer-encoding']);
  return raw
    .filter((h): h is Record<string, unknown> => Boolean(h && typeof h === 'object'))
    .slice(0, 20)
    .map((h) => ({
      key: typeof h.key === 'string' ? h.key.trim().slice(0, 80) : '',
      value: typeof h.value === 'string' ? h.value.trim().slice(0, 500) : '',
    }))
    .filter((h) => h.key && !forbidden.has(h.key.toLowerCase()));
}

function sanitizeHttpDestinations(raw: unknown): HttpDestination[] {
  if (!Array.isArray(raw)) return platformConfig.httpDestinations;
  const validKinds = new Set(['webhook', 'mcp', 'api']);
  const out: HttpDestination[] = [];
  for (let i = 0; i < Math.min(raw.length, 30); i++) {
    const item = raw[i];
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const url = typeof obj.url === 'string' ? obj.url.trim() : '';
    if (!validateHttpDestinationUrl(url).ok) continue;
    out.push({
      id: typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : `dst_${crypto.randomUUID().slice(0, 8)}`,
      name: typeof obj.name === 'string' && obj.name.trim() ? obj.name.trim().slice(0, 100) : 'HTTP Endpoint',
      kind: validKinds.has(String(obj.kind)) ? (obj.kind as HttpDestination['kind']) : 'webhook',
      url,
      enabled: obj.enabled !== false,
      headers: sanitizeHeaders(obj.headers),
      createdAt: typeof obj.createdAt === 'string' && obj.createdAt ? obj.createdAt : new Date().toISOString(),
    });
  }
  return out;
}

function publicCorsMiddleware(req: Request, res: Response, next: NextFunction): void {
  const origin = req.headers.origin;
  res.setHeader('Access-Control-Allow-Origin', origin || '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Vary', 'Origin');
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  next();
}

function getRelayStatusPayload(): RelayStatus {
  if (!activeRelay) {
    return {
      connected: false,
      spreadsheetId: platformConfig.destination.spreadsheetId,
      spreadsheetTitle: platformConfig.destination.spreadsheetTitle,
      sheetName: platformConfig.destination.sheetName,
      spreadsheetUrl: platformConfig.destination.spreadsheetUrl,
      connectedByEmail: '',
      connectedAt: '',
    };
  }
  return {
    connected: true,
    spreadsheetId: activeRelay.spreadsheetId,
    spreadsheetTitle: activeRelay.spreadsheetTitle,
    sheetName: activeRelay.sheetName,
    spreadsheetUrl: activeRelay.spreadsheetUrl,
    connectedByEmail: activeRelay.connectedByEmail,
    connectedAt: activeRelay.connectedAt,
  };
}

async function deliverToHttpDestination(
  dest: HttpDestination,
  eventPayload: Record<string, unknown>
): Promise<DestinationReceipt> {
  const check = validateHttpDestinationUrl(dest.url);
  if (!check.ok) {
    return {
      destinationId: dest.id,
      destinationName: dest.name,
      kind: dest.kind,
      status: 'failed',
      httpStatus: 400,
      latencyMs: 0,
      detail: '',
      error: check.error || 'Invalid destination URL.',
    };
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  for (const h of dest.headers) {
    if (h.key) headers[h.key] = h.value;
  }

  const startedAt = Date.now();
  try {
    const res = await fetch(dest.url, {
      method: 'POST',
      headers,
      body: JSON.stringify(eventPayload),
      signal: AbortSignal.timeout(10000),
    });
    const latencyMs = Date.now() - startedAt;
    const rawText = await res.text().catch(() => '');

    if (!res.ok) {
      return {
        destinationId: dest.id,
        destinationName: dest.name,
        kind: dest.kind,
        status: 'failed',
        httpStatus: res.status,
        latencyMs,
        detail: '',
        error: `HTTP ${res.status}${rawText ? `: ${rawText.slice(0, 180)}` : ''}`,
      };
    }

    return {
      destinationId: dest.id,
      destinationName: dest.name,
      kind: dest.kind,
      status: 'delivered',
      httpStatus: res.status,
      latencyMs,
      detail: `HTTP ${res.status} · ${latencyMs}ms`,
    };
  } catch (err) {
    return {
      destinationId: dest.id,
      destinationName: dest.name,
      kind: dest.kind,
      status: 'failed',
      httpStatus: 502,
      latencyMs: Date.now() - startedAt,
      detail: '',
      error: err instanceof Error ? err.message : 'Network error calling destination endpoint.',
    };
  }
}

async function startServer() {
  loadStateFromDisk();

  const app = express();
  app.disable('x-powered-by');
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (req.path !== '/embed.js' && req.path !== '/api/events') {
      res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    }
    next();
  });
  app.use(express.json({ limit: '64kb' }));
  app.use(express.text({ type: 'text/plain', limit: '64kb' }));

  // Direct Google OAuth 2.0 endpoints (using CLIENT_ID & CLIENT_SECRET — no Firebase)
  app.get('/api/auth/google/config', (_req: Request, res: Response) => {
    const { clientId, clientSecret } = getGoogleOAuthCredentials();
    res.json({
      configured: Boolean(clientId && clientSecret),
      clientId,
    });
  });

  app.get('/api/auth/google/session', async (_req: Request, res: Response) => {
    if (!googleSession) {
      res.json({ ok: true, signedIn: false, user: null, accessToken: null });
      return;
    }
    try {
      const accessToken = await getValidGoogleAccessToken();
      if (!accessToken) {
        res.json({ ok: true, signedIn: false, user: null, accessToken: null });
        return;
      }
      res.json({
        ok: true,
        signedIn: true,
        user: googleSession.user,
        accessToken,
        expiresAt: googleSession.expiresAt,
      });
    } catch (err) {
      res.status(401).json({
        ok: false,
        signedIn: false,
        user: null,
        accessToken: null,
        error: err instanceof Error ? err.message : 'Failed to refresh Google session.',
      });
    }
  });

  app.post('/api/auth/google/exchange', async (req: Request, res: Response) => {
    if (req.get('X-Requested-With') !== 'XmlHttpRequest') {
      res.status(403).json({ ok: false, error: 'Missing required X-Requested-With header.' });
      return;
    }
    const { clientId, clientSecret } = getGoogleOAuthCredentials();
    if (!clientId || !clientSecret) {
      res.status(500).json({
        ok: false,
        error: 'Server is missing CLIENT_ID or CLIENT_SECRET environment variables.',
      });
      return;
    }

    const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
    const rawOrigin =
      (typeof req.body?.origin === 'string' ? req.body.origin.trim() : '') ||
      String(req.get('origin') || '').trim();

    if (!code) {
      res.status(400).json({ ok: false, error: 'Missing Google authorization code.' });
      return;
    }
    if (!/^https?:\/\/[^/\s]+$/i.test(rawOrigin)) {
      res.status(400).json({ ok: false, error: 'Invalid or missing origin for OAuth redirect_uri.' });
      return;
    }

    try {
      const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          code,
          client_id: clientId,
          client_secret: clientSecret,
          redirect_uri: rawOrigin,
          grant_type: 'authorization_code',
        }),
      });

      const tokenData = (await tokenRes.json().catch(() => ({}))) as {
        access_token?: string;
        refresh_token?: string;
        expires_in?: number;
        error?: string;
        error_description?: string;
      };

      if (!tokenRes.ok || !tokenData.access_token) {
        const msg =
          tokenData.error_description ||
          tokenData.error ||
          `Google OAuth token exchange failed (HTTP ${tokenRes.status}).`;
        res.status(tokenRes.status >= 400 && tokenRes.status < 500 ? tokenRes.status : 502).json({
          ok: false,
          error: msg,
        });
        return;
      }

      const accessToken = tokenData.access_token;
      const expiresAt = Date.now() + (Number(tokenData.expires_in) || 3600) * 1000;

      // Fetch Google account profile (email, name, picture)
      let user: GoogleAuthUser = { email: '', displayName: 'Google Account', photoURL: '' };
      try {
        const profileRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        if (profileRes.ok) {
          const profile = (await profileRes.json()) as {
            email?: string;
            name?: string;
            picture?: string;
          };
          user = {
            email: profile.email || '',
            displayName: profile.name || profile.email || 'Google Account',
            photoURL: profile.picture || '',
          };
        }
      } catch {
        // Proceed with token even if userinfo lookup fails
      }

      const preservedRefreshToken =
        tokenData.refresh_token ||
        (googleSession && googleSession.user.email === user.email ? googleSession.refreshToken : '');

      googleSession = {
        accessToken,
        refreshToken: preservedRefreshToken,
        expiresAt,
        user,
      };

      if (activeRelay) {
        activeRelay = {
          ...activeRelay,
          accessToken,
          connectedByEmail: user.email || activeRelay.connectedByEmail,
        };
      }

      saveStateToDisk();
      res.json({
        ok: true,
        user,
        accessToken,
        expiresAt,
      });
    } catch (err) {
      res.status(502).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to exchange Google OAuth code.',
      });
    }
  });

  app.post('/api/auth/google/signout', (_req: Request, res: Response) => {
    googleSession = null;
    activeRelay = null;
    saveStateToDisk();
    res.json({ ok: true });
  });

  // Public cross-origin embed runtime script
  app.get('/embed.js', publicCorsMiddleware, (req: Request, res: Response) => {
    const appOrigin = getRequestOriginUrl(req);
    const script = buildEmbedScript(platformConfig, appOrigin);
    res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.send(script);
  });

  // Public cross-origin universal event ingest endpoint
  app.options('/api/events', publicCorsMiddleware);
  app.post('/api/events', publicCorsMiddleware, async (req: Request, res: Response) => {
    const originHeader = String(req.headers.origin || '');
    const deliveryMode = platformConfig.settings.deliveryMode;
    const transactionId = crypto.randomUUID();
    const timestampIso = new Date().toISOString();

    if (originHeader && !isOriginAllowed(originHeader, platformConfig.settings.allowedOrigins)) {
      const errorMessage = `Website "${originHeader}" is not on your allowed websites list.`;
      recordTransaction({
        id: transactionId,
        timestamp: timestampIso,
        eventName: 'blocked_origin',
        listenerType: 'direct',
        listenerId: '',
        origin: originHeader,
        pageUrl: '',
        pageTitle: '',
        targetText: '',
        accessibleName: '',
        ariaRole: '',
        landmark: '',
        status: 'failed',
        deliveryMode,
        updatedRange: '',
        httpStatus: 403,
        errorMessage,
        rowValues: [],
        payload: {},
        receipts: [],
      });
      res.status(403).json({ ok: false, error: errorMessage });
      return;
    }

    let rawBody: unknown = req.body;
    if (typeof rawBody === 'string') {
      try {
        rawBody = JSON.parse(rawBody);
      } catch {
        res.status(400).json({ ok: false, error: 'Event body must be valid JSON.' });
        return;
      }
    }

    if (!rawBody || typeof rawBody !== 'object' || Array.isArray(rawBody)) {
      res.status(400).json({ ok: false, error: 'Event body must be a JSON object.' });
      return;
    }

    const body = rawBody as Record<string, unknown>;
    const eventName =
      typeof body.event_name === 'string' && body.event_name.trim()
        ? body.event_name.trim().slice(0, 160)
        : '';

    if (!eventName) {
      res.status(400).json({ ok: false, error: 'Missing required field "event_name".' });
      return;
    }

    const payloadObj: Record<string, unknown> =
      body.payload && typeof body.payload === 'object' && !Array.isArray(body.payload)
        ? (body.payload as Record<string, unknown>)
        : {};

    const ariaStateObj: Record<string, string> = {};
    if (body.aria_state && typeof body.aria_state === 'object' && !Array.isArray(body.aria_state)) {
      for (const [k, v] of Object.entries(body.aria_state as Record<string, unknown>)) {
        ariaStateObj[k.slice(0, 40)] = String(v ?? '').slice(0, 80);
      }
    }

    const accessibleName =
      typeof body.accessible_name === 'string' && body.accessible_name.trim()
        ? body.accessible_name.trim().slice(0, 300)
        : typeof body.target_text === 'string'
          ? body.target_text.trim().slice(0, 300)
          : '';

    const envelope: IncomingEventEnvelope = {
      transaction_id:
        typeof body.transaction_id === 'string' && body.transaction_id.trim()
          ? body.transaction_id.trim().slice(0, 120)
          : transactionId,
      timestamp_iso:
        typeof body.timestamp_iso === 'string' && body.timestamp_iso.trim()
          ? body.timestamp_iso.trim().slice(0, 64)
          : timestampIso,
      event_name: eventName,
      listener_type: typeof body.listener_type === 'string' ? body.listener_type.slice(0, 64) : 'direct',
      listener_id: typeof body.listener_id === 'string' ? body.listener_id.slice(0, 120) : '',
      page_url: typeof body.page_url === 'string' ? body.page_url.slice(0, 1000) : '',
      page_title: typeof body.page_title === 'string' ? body.page_title.slice(0, 300) : '',
      target_selector: typeof body.target_selector === 'string' ? body.target_selector.slice(0, 300) : '',
      target_text: accessibleName,
      target_tag: typeof body.target_tag === 'string' ? body.target_tag.slice(0, 64) : '',
      accessible_name: accessibleName,
      aria_role: typeof body.aria_role === 'string' ? body.aria_role.slice(0, 64) : '',
      landmark: typeof body.landmark === 'string' ? body.landmark.slice(0, 120) : '',
      aria_state: ariaStateObj,
      payload: payloadObj,
    };

    // Internal Cloudflare Clef-Omni evaluation (invisible to user, raw POST, zero SDK, never blocks delivery)
    const clef = await evaluateEventWithClef(envelope);

    // Populate real Site Discovery index using clean ARIA accessible names (skipping DOM junk / noise)
    trackDiscovery(envelope, originHeader, envelope.timestamp_iso || timestampIso, clef);

    const matchedListener = platformConfig.listeners.find(
      (l) => l.id === envelope.listener_id || l.eventName === envelope.event_name
    );

    const rowValues = mapEventToRow(envelope, platformConfig.columns, {
      transactionId: envelope.transaction_id || transactionId,
      timestampIso: envelope.timestamp_iso || timestampIso,
      origin: originHeader || 'dashboard',
      clef,
    });

    // Determine active destinations (respecting optional power-rule destination filter on the listener)
    const allowedDestSet =
      matchedListener && matchedListener.destinationIds && matchedListener.destinationIds.length > 0
        ? new Set(matchedListener.destinationIds)
        : null;

    const shouldSendToSheets = !allowedDestSet || allowedDestSet.has('google_sheets');
    const targetHttpDestinations = platformConfig.httpDestinations.filter(
      (d) => d.enabled && (!allowedDestSet || allowedDestSet.has(d.id))
    );

    const sheetsActive =
      shouldSendToSheets &&
      ((deliveryMode === 'sheets_relay' && Boolean(activeRelay)) ||
        (deliveryMode === 'apps_script' && isValidAppsScriptUrl(platformConfig.settings.appsScriptUrl)));

    const eventDispatchBody: Record<string, unknown> = {
      transaction_id: envelope.transaction_id || transactionId,
      timestamp_iso: envelope.timestamp_iso || timestampIso,
      event_name: envelope.event_name,
      listener_type: envelope.listener_type,
      origin: originHeader || 'dashboard',
      page_url: envelope.page_url,
      page_title: envelope.page_title,
      accessible_name: envelope.accessible_name,
      aria_role: envelope.aria_role,
      landmark: envelope.landmark,
      aria_state: envelope.aria_state,
      action_label: clef.categoryLabel || envelope.event_name,
      mini_data: envelope.payload,
      payload: envelope.payload,
    };

    // Explicit 503 if zero destinations are connected — zero silent fallbacks
    if (!sheetsActive && targetHttpDestinations.length === 0) {
      const errorMessage =
        'No destination is connected yet. Connect Google Sheets or add an HTTP / Webhook / MCP destination so events can be delivered.';
      recordTransaction({
        id: envelope.transaction_id || transactionId,
        timestamp: envelope.timestamp_iso || timestampIso,
        eventName: envelope.event_name,
        listenerType: envelope.listener_type || 'direct',
        listenerId: envelope.listener_id || '',
        origin: originHeader || 'dashboard',
        pageUrl: envelope.page_url || '',
        pageTitle: envelope.page_title || '',
        targetText: accessibleName,
        accessibleName,
        ariaRole: envelope.aria_role || '',
        landmark: envelope.landmark || '',
        status: 'failed',
        deliveryMode,
        updatedRange: '',
        httpStatus: 503,
        errorMessage,
        rowValues,
        payload: payloadObj,
        receipts: [],
        internalLabel: clef.categoryLabel || undefined,
        clefError: clef.error,
      });
      pushNotification({
        timestamp: timestampIso,
        title: 'No Destination Connected',
        message: `Event "${envelope.event_name}" arrived, but no Google Sheet or HTTP destination is connected yet.`,
        severity: 'error',
        eventName: envelope.event_name,
        destinationSummary: '',
        transactionId: envelope.transaction_id || transactionId,
      });
      res.status(503).json({
        ok: false,
        error: errorMessage,
        transaction_id: envelope.transaction_id || transactionId,
      });
      return;
    }

    // Fan-out in parallel to Google Sheets (strictly append-only) + all enabled HTTP/MCP endpoints
    const deliveryTasks: Array<Promise<DestinationReceipt>> = [];

    if (sheetsActive && deliveryMode === 'sheets_relay' && activeRelay) {
      const relaySnapshot = activeRelay;
      deliveryTasks.push(
        (async (): Promise<DestinationReceipt> => {
          const startedAt = Date.now();
          if (rowValues.length === 0) {
            return {
              destinationId: 'google_sheets',
              destinationName: `Google Sheets (${relaySnapshot.sheetName})`,
              kind: 'google_sheets',
              status: 'failed',
              httpStatus: 400,
              latencyMs: 0,
              detail: '',
              error: 'No Google Sheet columns configured yet. Add at least one column in Step 2.',
            };
          }
          try {
            const validToken = await getValidGoogleAccessToken(relaySnapshot.accessToken);
            if (!validToken) {
              throw new SheetsApiError(401, 'Google Sheets access token is missing or expired. Sign in again in Step 2.');
            }
            const result = await appendRowToSheet(
              validToken,
              relaySnapshot.spreadsheetId,
              relaySnapshot.sheetName,
              rowValues,
              platformConfig.settings.valueInputOption
            );
            return {
              destinationId: 'google_sheets',
              destinationName: `Google Sheets (${relaySnapshot.sheetName})`,
              kind: 'google_sheets',
              status: 'delivered',
              httpStatus: 201,
              latencyMs: Date.now() - startedAt,
              detail: result.updatedRange,
            };
          } catch (err) {
            return {
              destinationId: 'google_sheets',
              destinationName: `Google Sheets (${relaySnapshot.sheetName})`,
              kind: 'google_sheets',
              status: 'failed',
              httpStatus: err instanceof SheetsApiError ? err.status : 502,
              latencyMs: Date.now() - startedAt,
              detail: '',
              error: err instanceof Error ? err.message : 'Failed to append row to Google Sheets.',
            };
          }
        })()
      );
    } else if (sheetsActive && deliveryMode === 'apps_script') {
      const targetUrl = platformConfig.settings.appsScriptUrl.trim();
      deliveryTasks.push(
        (async (): Promise<DestinationReceipt> => {
          const startedAt = Date.now();
          try {
            const scriptRes = await fetch(targetUrl, {
              method: 'POST',
              headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
              body: JSON.stringify(eventDispatchBody),
              redirect: 'follow',
            });
            const latencyMs = Date.now() - startedAt;
            const rawText = await scriptRes.text();
            let parsed: Record<string, unknown> | null = null;
            try {
              parsed = JSON.parse(rawText);
            } catch {
              parsed = null;
            }
            if (!scriptRes.ok || (parsed && parsed.ok === false)) {
              return {
                destinationId: 'google_sheets',
                destinationName: 'Google Sheets (24/7 Bridge)',
                kind: 'apps_script',
                status: 'failed',
                httpStatus: scriptRes.ok ? 502 : scriptRes.status,
                latencyMs,
                detail: '',
                error:
                  (parsed && typeof parsed.error === 'string' && parsed.error) ||
                  `Apps Script HTTP ${scriptRes.status}: ${rawText.slice(0, 180)}`,
              };
            }
            const range =
              parsed && typeof parsed.updatedRange === 'string' && parsed.updatedRange
                ? parsed.updatedRange
                : 'Row appended';
            return {
              destinationId: 'google_sheets',
              destinationName: 'Google Sheets (24/7 Bridge)',
              kind: 'apps_script',
              status: 'delivered',
              httpStatus: 201,
              latencyMs,
              detail: range,
            };
          } catch (err) {
            return {
              destinationId: 'google_sheets',
              destinationName: 'Google Sheets (24/7 Bridge)',
              kind: 'apps_script',
              status: 'failed',
              httpStatus: 502,
              latencyMs: Date.now() - startedAt,
              detail: '',
              error: err instanceof Error ? err.message : 'Network error calling Apps Script bridge.',
            };
          }
        })()
      );
    }

    for (const httpDest of targetHttpDestinations) {
      deliveryTasks.push(deliverToHttpDestination(httpDest, eventDispatchBody));
    }

    const receipts = await Promise.all(deliveryTasks);
    const delivered = receipts.filter((r) => r.status === 'delivered');
    const failed = receipts.filter((r) => r.status === 'failed');

    const sheetsReceipt = receipts.find(
      (r) => r.kind === 'google_sheets' || r.kind === 'apps_script'
    );
    const overallStatus: TransactionRecord['status'] =
      failed.length === 0 ? 'appended' : delivered.length > 0 ? 'partial' : 'failed';
    const responseHttp =
      overallStatus === 'appended' ? 201 : overallStatus === 'partial' ? 207 : failed[0]?.httpStatus || 502;
    const summaryRange =
      sheetsReceipt?.detail ||
      delivered.map((d) => `${d.destinationName} (${d.detail})`).join(' · ');
    const combinedError = failed
      .map((f) => `${f.destinationName}: ${f.error || `HTTP ${f.httpStatus}`}`)
      .join(' | ');

    recordTransaction({
      id: envelope.transaction_id || transactionId,
      timestamp: envelope.timestamp_iso || timestampIso,
      eventName: envelope.event_name,
      listenerType: envelope.listener_type || 'direct',
      listenerId: envelope.listener_id || '',
      origin: originHeader || 'dashboard',
      pageUrl: envelope.page_url || '',
      pageTitle: envelope.page_title || '',
      targetText: accessibleName,
      accessibleName,
      ariaRole: envelope.aria_role || '',
      landmark: envelope.landmark || '',
      status: overallStatus,
      deliveryMode,
      updatedRange: summaryRange,
      httpStatus: responseHttp,
      errorMessage: combinedError,
      rowValues,
      payload: payloadObj,
      receipts,
      internalLabel: clef.categoryLabel || undefined,
      clefError: clef.error,
    });

    if (failed.length > 0) {
      pushNotification({
        timestamp: timestampIso,
        title: delivered.length > 0 ? 'Partial Delivery Failure' : 'Delivery Failed',
        message: combinedError,
        severity: 'error',
        eventName: envelope.event_name,
        destinationSummary: summaryRange,
        transactionId: envelope.transaction_id || transactionId,
      });
    } else {
      const ruleWantsNotify = Boolean(matchedListener?.notifyOnTrigger);
      const clefWantsNotify = Boolean(clef.ran && !clef.error && clef.shouldNotify);
      if (ruleWantsNotify || clefWantsNotify) {
        const displayTitle = matchedListener?.name || clef.categoryLabel || envelope.event_name;
        pushNotification({
          timestamp: timestampIso,
          title: displayTitle,
          message: accessibleName
            ? `"${accessibleName}" delivered to ${delivered.length} ${delivered.length === 1 ? 'destination' : 'destinations'}`
            : `Event "${envelope.event_name}" delivered to ${delivered.length} ${delivered.length === 1 ? 'destination' : 'destinations'}`,
          severity: clef.shouldNotify ? 'priority' : 'event',
          eventName: envelope.event_name,
          destinationSummary: summaryRange,
          transactionId: envelope.transaction_id || transactionId,
        });
      }
    }

    res.status(responseHttp).json({
      ok: failed.length === 0,
      transaction_id: envelope.transaction_id || transactionId,
      updatedRange: summaryRange,
      receipts,
      error: combinedError || undefined,
    });
  });

  // Dashboard config endpoints (same-origin only — no wildcard CORS)
  app.get('/api/config', (_req: Request, res: Response) => {
    res.json({
      config: platformConfig,
      relay: getRelayStatusPayload(),
      discovered: getDiscoveredCatalog(),
    });
  });

  app.put('/api/config', (req: Request, res: Response) => {
    const body = req.body;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ ok: false, error: 'Configuration body must be an object.' });
      return;
    }

    const nextSettings = { ...platformConfig.settings };

    if (body.settings && typeof body.settings === 'object') {
      const s = body.settings as Record<string, unknown>;
      if (typeof s.globalName === 'string') {
        nextSettings.globalName = sanitizeGlobalIdentifier(s.globalName);
      }
      if (s.deliveryMode === 'sheets_relay' || s.deliveryMode === 'apps_script') {
        nextSettings.deliveryMode = s.deliveryMode;
      }
      if (typeof s.appsScriptUrl === 'string') {
        const trimmed = s.appsScriptUrl.trim();
        if (trimmed && !isValidAppsScriptUrl(trimmed)) {
          res.status(400).json({
            ok: false,
            error: 'Apps Script URL must start with https://script.google.com/macros/s/',
          });
          return;
        }
        nextSettings.appsScriptUrl = trimmed;
      }
      if (s.valueInputOption === 'RAW' || s.valueInputOption === 'USER_ENTERED') {
        nextSettings.valueInputOption = s.valueInputOption;
      }
      if (s.transport === 'fetch' || s.transport === 'beacon') {
        nextSettings.transport = s.transport;
      }
      if (typeof s.acceptAnyEvent === 'boolean') nextSettings.acceptAnyEvent = s.acceptAnyEvent;
      if (typeof s.autoCaptureClicks === 'boolean') nextSettings.autoCaptureClicks = s.autoCaptureClicks;
      if (typeof s.autoCaptureForms === 'boolean') nextSettings.autoCaptureForms = s.autoCaptureForms;
      if (typeof s.autoCapturePageViews === 'boolean') nextSettings.autoCapturePageViews = s.autoCapturePageViews;
      if (typeof s.consoleErrors === 'boolean') nextSettings.consoleErrors = s.consoleErrors;
      if (Array.isArray(s.allowedOrigins)) {
        nextSettings.allowedOrigins = s.allowedOrigins
          .map((o) => String(o).trim())
          .filter(Boolean)
          .slice(0, 50);
      }
      if (s.snippetPlacement === 'head' || s.snippetPlacement === 'body' || s.snippetPlacement === 'inline') {
        nextSettings.snippetPlacement = s.snippetPlacement;
      }
    }

    platformConfig = {
      listeners: body.listeners !== undefined ? sanitizeListeners(body.listeners) : platformConfig.listeners,
      columns: body.columns !== undefined ? sanitizeColumns(body.columns) : platformConfig.columns,
      settings: nextSettings,
      destination:
        body.destination && typeof body.destination === 'object'
          ? {
              spreadsheetId: parseSpreadsheetId(
                String((body.destination as Record<string, unknown>).spreadsheetId || '')
              ),
              spreadsheetTitle: String((body.destination as Record<string, unknown>).spreadsheetTitle || '').slice(0, 200),
              sheetName: String((body.destination as Record<string, unknown>).sheetName || '').slice(0, 120),
              spreadsheetUrl: /^https:\/\/docs\.google\.com\/spreadsheets\//.test(
                String((body.destination as Record<string, unknown>).spreadsheetUrl || '')
              )
                ? String((body.destination as Record<string, unknown>).spreadsheetUrl)
                : '',
            }
          : platformConfig.destination,
      httpDestinations:
        body.httpDestinations !== undefined
          ? sanitizeHttpDestinations(body.httpDestinations)
          : platformConfig.httpDestinations,
    };

    saveStateToDisk();
    res.json({ ok: true, config: platformConfig });
  });

  // HTTP / Webhook / MCP Destinations REST API
  app.get('/api/destinations', (_req: Request, res: Response) => {
    res.json({
      googleSheets: getRelayStatusPayload(),
      httpDestinations: platformConfig.httpDestinations,
    });
  });

  app.post('/api/destinations', (req: Request, res: Response) => {
    const body = req.body;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ ok: false, error: 'Destination payload must be an object.' });
      return;
    }

    const url = typeof body.url === 'string' ? body.url.trim() : '';
    const check = validateHttpDestinationUrl(url);
    if (!check.ok) {
      res.status(400).json({ ok: false, error: check.error });
      return;
    }

    const validKinds = new Set(['webhook', 'mcp', 'api']);
    const nextDest: HttpDestination = {
      id: `dst_${crypto.randomUUID().slice(0, 8)}`,
      name: typeof body.name === 'string' && body.name.trim() ? body.name.trim().slice(0, 100) : 'HTTP Endpoint',
      kind: validKinds.has(String(body.kind)) ? (body.kind as HttpDestination['kind']) : 'webhook',
      url,
      enabled: body.enabled !== false,
      headers: sanitizeHeaders(body.headers),
      createdAt: new Date().toISOString(),
    };

    platformConfig.httpDestinations = [nextDest, ...platformConfig.httpDestinations];
    saveStateToDisk();
    res.status(201).json({ ok: true, destination: nextDest, httpDestinations: platformConfig.httpDestinations });
  });

  app.put('/api/destinations/:id', (req: Request, res: Response) => {
    const { id } = req.params;
    const idx = platformConfig.httpDestinations.findIndex((d) => d.id === id);
    if (idx === -1) {
      res.status(404).json({ ok: false, error: 'Destination not found.' });
      return;
    }
    const current = platformConfig.httpDestinations[idx];
    const body = req.body || {};

    const nextUrl = typeof body.url === 'string' ? body.url.trim() : current.url;
    const check = validateHttpDestinationUrl(nextUrl);
    if (!check.ok) {
      res.status(400).json({ ok: false, error: check.error });
      return;
    }

    const updated: HttpDestination = {
      ...current,
      name: typeof body.name === 'string' && body.name.trim() ? body.name.trim().slice(0, 100) : current.name,
      kind:
        body.kind === 'webhook' || body.kind === 'mcp' || body.kind === 'api'
          ? body.kind
          : current.kind,
      url: nextUrl,
      enabled: typeof body.enabled === 'boolean' ? body.enabled : current.enabled,
      headers: body.headers !== undefined ? sanitizeHeaders(body.headers) : current.headers,
    };

    platformConfig.httpDestinations[idx] = updated;
    saveStateToDisk();
    res.json({ ok: true, destination: updated, httpDestinations: platformConfig.httpDestinations });
  });

  app.delete('/api/destinations/:id', (req: Request, res: Response) => {
    const { id } = req.params;
    platformConfig.httpDestinations = platformConfig.httpDestinations.filter((d) => d.id !== id);
    saveStateToDisk();
    res.json({ ok: true, httpDestinations: platformConfig.httpDestinations });
  });

  app.post('/api/destinations/:id/test', async (req: Request, res: Response) => {
    const dest = platformConfig.httpDestinations.find((d) => d.id === req.params.id);
    if (!dest) {
      res.status(404).json({ ok: false, error: 'Destination not found.' });
      return;
    }

    const testPayload = {
      transaction_id: crypto.randomUUID(),
      timestamp_iso: new Date().toISOString(),
      event_name: 'destination_test',
      listener_type: 'direct',
      origin: 'dashboard',
      page_url: '',
      page_title: 'RowHook Destination Test',
      accessible_name: 'Test Endpoint',
      aria_role: 'button',
      landmark: 'Destinations',
      mini_data: { test: true, destination: dest.name },
      payload: { test: true, destination: dest.name },
    };

    const receipt = await deliverToHttpDestination(dest, testPayload);
    res.status(receipt.status === 'delivered' ? 200 : receipt.httpStatus || 502).json({
      ok: receipt.status === 'delivered',
      receipt,
      error: receipt.error,
    });
  });

  // Google Sheets relay activation — verifies Bearer token live against Google Sheets REST API v4
  app.post('/api/relay/connect', async (req: Request, res: Response) => {
    let token: string | null = null;
    try {
      token = await getValidGoogleAccessToken(extractBearerToken(req));
    } catch (err) {
      res.status(401).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Google OAuth session expired.',
      });
      return;
    }
    if (!token) {
      res.status(401).json({ ok: false, error: 'Missing Authorization Bearer token.' });
      return;
    }

    const rawId = typeof req.body?.spreadsheetId === 'string' ? req.body.spreadsheetId : '';
    const spreadsheetId = parseSpreadsheetId(rawId);
    const requestedSheetName = typeof req.body?.sheetName === 'string' ? req.body.sheetName.trim() : '';
    const connectedByEmail =
      (typeof req.body?.email === 'string' ? req.body.email.trim().slice(0, 200) : '') ||
      googleSession?.user.email ||
      '';

    if (!spreadsheetId) {
      res.status(400).json({ ok: false, error: 'Paste a valid Google Sheet link or Spreadsheet ID.' });
      return;
    }

    try {
      const meta = await getSpreadsheetMetadata(token, spreadsheetId);
      if (meta.sheetNames.length === 0) {
        res.status(400).json({ ok: false, error: 'Spreadsheet has no readable sheet tabs.' });
        return;
      }

      const resolvedSheetName =
        requestedSheetName && meta.sheetNames.includes(requestedSheetName)
          ? requestedSheetName
          : meta.sheetNames[0];

      activeRelay = {
        accessToken: token,
        spreadsheetId: meta.spreadsheetId,
        spreadsheetTitle: meta.title,
        sheetName: resolvedSheetName,
        spreadsheetUrl: meta.spreadsheetUrl,
        connectedByEmail,
        connectedAt: new Date().toISOString(),
      };

      platformConfig.destination = {
        spreadsheetId: meta.spreadsheetId,
        spreadsheetTitle: meta.title,
        sheetName: resolvedSheetName,
        spreadsheetUrl: meta.spreadsheetUrl,
      };
      saveStateToDisk();

      res.json({
        ok: true,
        relay: getRelayStatusPayload(),
        sheetNames: meta.sheetNames,
      });
    } catch (err) {
      const status = err instanceof SheetsApiError ? err.status : 502;
      const errorMessage = err instanceof Error ? err.message : 'Failed to verify spreadsheet with Google Sheets.';
      res.status(status).json({ ok: false, error: errorMessage });
    }
  });

  app.post('/api/relay/disconnect', (_req: Request, res: Response) => {
    activeRelay = null;
    saveStateToDisk();
    res.json({ ok: true, relay: getRelayStatusPayload() });
  });

  app.get('/api/relay/status', (_req: Request, res: Response) => {
    res.json(getRelayStatusPayload());
  });

  app.post('/api/relay/headers', async (req: Request, res: Response) => {
    let token: string | null = null;
    try {
      token = await getValidGoogleAccessToken(extractBearerToken(req));
    } catch (err) {
      res.status(401).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Google OAuth session expired.',
      });
      return;
    }
    if (!token) {
      res.status(401).json({ ok: false, error: 'Missing Authorization Bearer token.' });
      return;
    }
    if (!activeRelay) {
      res.status(400).json({ ok: false, error: 'Connect a Google Sheet before adding column headers.' });
      return;
    }

    const headers = platformConfig.columns.map((c) => c.header);
    if (headers.length === 0) {
      res.status(400).json({ ok: false, error: 'Add at least one column in Step 2 before writing column titles.' });
      return;
    }
    try {
      const result = await appendRowToSheet(
        token,
        activeRelay.spreadsheetId,
        activeRelay.sheetName,
        headers,
        'RAW'
      );
      res.status(201).json({ ok: true, updatedRange: result.updatedRange, headers });
    } catch (err) {
      const status = err instanceof SheetsApiError ? err.status : 502;
      const errorMessage = err instanceof Error ? err.message : 'Failed to add header row.';
      res.status(status).json({ ok: false, error: errorMessage });
    }
  });

  // Live Discovery, Activity, & Notification Center endpoints
  app.get('/api/discovery', (_req: Request, res: Response) => {
    res.json(getDiscoveredCatalog());
  });

  app.get('/api/transactions', (_req: Request, res: Response) => {
    res.json({
      transactions,
      discovered: getDiscoveredCatalog(),
      notifications,
    });
  });

  app.delete('/api/transactions', (_req: Request, res: Response) => {
    transactions.length = 0;
    saveStateToDisk();
    res.json({ ok: true });
  });

  app.get('/api/notifications', (_req: Request, res: Response) => {
    res.json({ notifications });
  });

  app.post('/api/notifications/read', (_req: Request, res: Response) => {
    for (const n of notifications) {
      n.read = true;
    }
    saveStateToDisk();
    res.json({ ok: true });
  });

  app.delete('/api/notifications', (_req: Request, res: Response) => {
    notifications.length = 0;
    saveStateToDisk();
    res.json({ ok: true });
  });

  // Mount Vite in dev or static build in production
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (req: Request, res: Response, next: NextFunction) => {
      if (req.path.startsWith('/api/') || req.path === '/embed.js') {
        next();
        return;
      }
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Production build not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`RowHook server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start RowHook server:', err);
  process.exit(1);
});
