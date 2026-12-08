export type ListenerType =
  | 'click'
  | 'submit'
  | 'custom_event'
  | 'tag_attribute'
  | 'page_view'
  | 'visibility'
  | 'change'
  | 'webhook';

export type UrlMatchType = 'any' | 'contains' | 'starts_with' | 'exact' | 'ends_with';

export type EventDefinedBy = 'auto' | 'user' | 'api';

export type ThemePreference = 'light' | 'dark' | 'system';

export interface SmartTriggerItem {
  id: string;
  kind: 'button_click' | 'api_event' | 'page_visit' | 'form_submit' | 'tag';
  label: string;
  value: string;
  urlMatchType?: UrlMatchType;
  attributeValue?: string;
}

export interface MiniDataConfig {
  includeButtonLabel: boolean;
  includePageContext: boolean;
  includeUrlParams: boolean;
  includeFormFields: boolean;
  dataAttributes: string[];
  staticFields: Record<string, string>;
}

export interface EventListenerConfig {
  id: string;
  name: string;
  eventName: string;
  type: ListenerType;
  definedBy: EventDefinedBy;
  enabled: boolean;
  notifyOnTrigger: boolean;
  buttonText: string;
  selector: string;
  attributeName: string;
  attributeValue: string;
  customEventName: string;
  urlMatchType: UrlMatchType;
  urlPattern: string;
  scrollThreshold: number;
  once: boolean;
  cooldownMs: number;
  captureText: boolean;
  captureAttributes: string[];
  captureFormFields: boolean;
  includeUrlParams: boolean;
  staticFields: Record<string, string>;
  destinationIds: string[];
  triggers: SmartTriggerItem[];
}

export interface SheetColumnMapping {
  id: string;
  header: string;
  source: string;
}

export type DeliveryMode = 'sheets_relay' | 'apps_script';
export type ValueInputOption = 'RAW' | 'USER_ENTERED';
export type TransportMethod = 'fetch' | 'beacon';
export type SnippetPlacement = 'head' | 'body' | 'inline';

export interface HttpDestinationHeader {
  key: string;
  value: string;
}

export interface HttpDestination {
  id: string;
  name: string;
  kind: 'webhook' | 'mcp' | 'api';
  url: string;
  enabled: boolean;
  headers: HttpDestinationHeader[];
  createdAt: string;
}

export interface RuntimeSettings {
  globalName: string;
  deliveryMode: DeliveryMode;
  appsScriptUrl: string;
  valueInputOption: ValueInputOption;
  transport: TransportMethod;
  acceptAnyEvent: boolean;
  autoCaptureClicks: boolean;
  autoCaptureForms: boolean;
  autoCapturePageViews: boolean;
  consoleErrors: boolean;
  allowedOrigins: string[];
  snippetPlacement: SnippetPlacement;
}

export interface SheetDestination {
  spreadsheetId: string;
  spreadsheetTitle: string;
  sheetName: string;
  spreadsheetUrl: string;
}

export interface PlatformConfig {
  listeners: EventListenerConfig[];
  columns: SheetColumnMapping[];
  settings: RuntimeSettings;
  destination: SheetDestination;
  httpDestinations: HttpDestination[];
}

export interface AriaContext {
  accessibleName: string;
  role: string;
  landmark: string;
  state: Record<string, string>;
}

export interface IncomingEventEnvelope {
  transaction_id?: string;
  timestamp_iso?: string;
  event_name: string;
  listener_type?: string;
  listener_id?: string;
  page_url?: string;
  page_title?: string;
  target_selector?: string;
  target_text?: string;
  target_tag?: string;
  accessible_name?: string;
  aria_role?: string;
  landmark?: string;
  aria_state?: Record<string, string>;
  payload?: Record<string, unknown>;
}

export interface InternalClefResult {
  ran: boolean;
  categoryKey: string;
  categoryLabel: string;
  confidence: number;
  isNoise: boolean;
  shouldNotify: boolean;
  latencyMs: number;
  error?: string;
}

export interface DestinationReceipt {
  destinationId: string;
  destinationName: string;
  kind: 'google_sheets' | 'apps_script' | 'webhook' | 'mcp' | 'api';
  status: 'delivered' | 'failed';
  httpStatus: number;
  latencyMs: number;
  detail: string;
  error?: string;
}

export interface TransactionRecord {
  id: string;
  timestamp: string;
  eventName: string;
  listenerType: string;
  listenerId: string;
  origin: string;
  pageUrl: string;
  pageTitle: string;
  targetText: string;
  accessibleName: string;
  ariaRole: string;
  landmark: string;
  status: 'appended' | 'partial' | 'failed';
  deliveryMode: DeliveryMode;
  updatedRange: string;
  httpStatus: number;
  errorMessage: string;
  rowValues: string[];
  payload: Record<string, unknown>;
  receipts: DestinationReceipt[];
  internalLabel?: string;
  clefError?: string;
}

export interface NotificationItem {
  id: string;
  timestamp: string;
  title: string;
  message: string;
  severity: 'event' | 'priority' | 'error';
  eventName: string;
  destinationSummary: string;
  read: boolean;
  transactionId: string;
}

export interface DiscoveredCatalog {
  connectedDomains: Array<{ domain: string; count: number; lastSeen: string }>;
  buttonClicks: Array<{
    text: string;
    role: string;
    landmark: string;
    pages: number;
    count: number;
    lastSeen: string;
  }>;
  pageVisits: Array<{ url: string; title: string; count: number; lastSeen: string }>;
  apiEvents: Array<{ name: string; count: number; lastSeen: string }>;
}

export interface RelayStatus {
  connected: boolean;
  spreadsheetId: string;
  spreadsheetTitle: string;
  sheetName: string;
  spreadsheetUrl: string;
  connectedByEmail: string;
  connectedAt: string;
}

export const BUILTIN_COLUMN_SOURCES: Array<{ value: string; label: string; description: string }> = [
  { value: 'timestamp_iso', label: 'Time Happened', description: 'Exact UTC date and time' },
  { value: 'event_name', label: 'Event Name', description: 'Name of the event that fired' },
  { value: 'accessible_name', label: 'Button / Action Label', description: 'Clean ARIA accessible name of what was clicked' },
  { value: 'aria_role', label: 'Element Type', description: 'Semantic role (button, link, form, tab)' },
  { value: 'landmark', label: 'Page Area / Landmark', description: 'Section where it happened (Header, Checkout, Footer)' },
  { value: 'action_label', label: 'Action Category', description: 'Clean plain-English category label' },
  { value: 'page_url', label: 'Page URL', description: 'Full web address where it happened' },
  { value: 'page_title', label: 'Page Title', description: 'Title of the webpage' },
  { value: 'payload_json', label: 'Mini Data', description: 'Dynamic mini data attached to the event' },
  { value: 'origin', label: 'Website Domain', description: 'Site that sent the event' },
  { value: 'listener_type', label: 'Trigger Kind', description: 'Click, form submit, page visit, or app event' },
  { value: 'transaction_id', label: 'Row ID', description: 'Unique ID for this transaction row' },
];

export const DEFAULT_COLUMNS: SheetColumnMapping[] = [
  { id: 'col_ts', header: 'Time', source: 'timestamp_iso' },
  { id: 'col_event', header: 'Event', source: 'event_name' },
  { id: 'col_label', header: 'Button / Action', source: 'accessible_name' },
  { id: 'col_area', header: 'Page Area', source: 'landmark' },
  { id: 'col_url', header: 'Page', source: 'page_url' },
  { id: 'col_data', header: 'Mini Data', source: 'payload_json' },
  { id: 'col_tx_id', header: 'Row ID', source: 'transaction_id' },
];

export const DEFAULT_LISTENERS: EventListenerConfig[] = [
  {
    id: 'lst_auto_checkout',
    name: 'Checkout & Buy Buttons',
    eventName: 'checkout_clicked',
    type: 'click',
    definedBy: 'auto',
    enabled: true,
    notifyOnTrigger: true,
    buttonText: 'Checkout',
    selector: '',
    attributeName: '',
    attributeValue: '',
    customEventName: '',
    urlMatchType: 'any',
    urlPattern: '',
    scrollThreshold: 50,
    once: false,
    cooldownMs: 0,
    captureText: true,
    captureAttributes: ['href', 'data-price', 'data-sku', 'data-plan'],
    captureFormFields: false,
    includeUrlParams: true,
    staticFields: {},
    destinationIds: [],
    triggers: [
      { id: 'tr_chk_1', kind: 'button_click', label: 'Button click: "Checkout"', value: 'Checkout' },
      { id: 'tr_chk_2', kind: 'button_click', label: 'Button click: "Buy Now"', value: 'Buy Now' },
    ],
  },
  {
    id: 'lst_auto_forms',
    name: 'Website Form Submissions',
    eventName: 'form_submitted',
    type: 'submit',
    definedBy: 'auto',
    enabled: true,
    notifyOnTrigger: true,
    buttonText: '',
    selector: 'form',
    attributeName: '',
    attributeValue: '',
    customEventName: '',
    urlMatchType: 'any',
    urlPattern: '',
    scrollThreshold: 50,
    once: false,
    cooldownMs: 0,
    captureText: true,
    captureAttributes: ['id', 'name'],
    captureFormFields: true,
    includeUrlParams: true,
    staticFields: {},
    destinationIds: [],
    triggers: [
      { id: 'tr_form_1', kind: 'form_submit', label: 'Any form submitted on your site', value: 'form' },
    ],
  },
  {
    id: 'lst_action_completed',
    name: 'Action Completed',
    eventName: 'action_completed',
    type: 'custom_event',
    definedBy: 'api',
    enabled: true,
    notifyOnTrigger: true,
    buttonText: '',
    selector: '',
    attributeName: '',
    attributeValue: '',
    customEventName: 'action_completed',
    urlMatchType: 'any',
    urlPattern: '',
    scrollThreshold: 50,
    once: false,
    cooldownMs: 0,
    captureText: false,
    captureAttributes: [],
    captureFormFields: false,
    includeUrlParams: false,
    staticFields: {},
    destinationIds: [],
    triggers: [
      { id: 'tr_api_1', kind: 'api_event', label: 'Custom event: action_completed', value: 'action_completed' },
    ],
  },
];

export const DEFAULT_CONFIG: PlatformConfig = {
  listeners: DEFAULT_LISTENERS,
  columns: DEFAULT_COLUMNS,
  settings: {
    globalName: 'RowHook',
    deliveryMode: 'sheets_relay',
    appsScriptUrl: '',
    valueInputOption: 'RAW',
    transport: 'fetch',
    acceptAnyEvent: true,
    autoCaptureClicks: true,
    autoCaptureForms: true,
    autoCapturePageViews: true,
    consoleErrors: true,
    allowedOrigins: [],
    snippetPlacement: 'head',
  },
  destination: {
    spreadsheetId: '',
    spreadsheetTitle: '',
    sheetName: '',
    spreadsheetUrl: '',
  },
  httpDestinations: [],
};
