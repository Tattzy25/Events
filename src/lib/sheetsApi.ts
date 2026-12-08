import type { ValueInputOption } from '../types/events.ts';

export interface SpreadsheetMetadata {
  spreadsheetId: string;
  title: string;
  spreadsheetUrl: string;
  sheetNames: string[];
}

export class SheetsApiError extends Error {
  status: number;
  details: string;

  constructor(status: number, message: string, details = '') {
    super(message);
    this.name = 'SheetsApiError';
    this.status = status;
    this.details = details;
  }
}

async function parseGoogleError(res: Response): Promise<SheetsApiError> {
  let message = `Google Sheets API error (${res.status})`;
  let details = '';
  try {
    const data = await res.json();
    if (data?.error?.message) {
      message = data.error.message;
      details = JSON.stringify(data.error);
    }
  } catch {
    const text = await res.text().catch(() => '');
    if (text) details = text;
  }
  return new SheetsApiError(res.status, message, details);
}

function encodeSheetRange(sheetName: string, rangePart: string): string {
  const escaped = sheetName.replace(/'/g, "''");
  return encodeURIComponent(`'${escaped}'!${rangePart}`);
}

export async function getSpreadsheetMetadata(
  accessToken: string,
  spreadsheetId: string
): Promise<SpreadsheetMetadata> {
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId
  )}?fields=spreadsheetId,spreadsheetUrl,properties.title,sheets.properties.title`;

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!res.ok) {
    throw await parseGoogleError(res);
  }

  const data = await res.json();
  const sheetNames: string[] = Array.isArray(data.sheets)
    ? data.sheets
        .map((s: { properties?: { title?: string } }) => s?.properties?.title)
        .filter((t: unknown): t is string => typeof t === 'string' && t.length > 0)
    : [];

  return {
    spreadsheetId: data.spreadsheetId,
    title: data.properties?.title || spreadsheetId,
    spreadsheetUrl: data.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${spreadsheetId}`,
    sheetNames,
  };
}

export async function createEventSpreadsheet(
  accessToken: string,
  title: string,
  tabName: string,
  headers: string[]
): Promise<SpreadsheetMetadata> {
  const cleanTab = tabName.trim() || 'Transactions';
  const createRes = await fetch('https://sheets.googleapis.com/v4/spreadsheets', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      properties: { title: title.trim() || 'RowHook Event Ledger' },
      sheets: [{ properties: { title: cleanTab } }],
    }),
  });

  if (!createRes.ok) {
    throw await parseGoogleError(createRes);
  }

  const created = await createRes.json();
  const spreadsheetId: string = created.spreadsheetId;
  const actualTab: string = created.sheets?.[0]?.properties?.title || cleanTab;

  if (headers.length > 0) {
    await appendRowToSheet(accessToken, spreadsheetId, actualTab, headers, 'RAW');
  }

  return {
    spreadsheetId,
    title: created.properties?.title || title,
    spreadsheetUrl: created.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${spreadsheetId}`,
    sheetNames: [actualTab],
  };
}

/**
 * Strictly append-only transaction writer.
 * Always calls values:append with insertDataOption=INSERT_ROWS so existing rows are never updated.
 */
export async function appendRowToSheet(
  accessToken: string,
  spreadsheetId: string,
  sheetName: string,
  rowValues: string[],
  valueInputOption: ValueInputOption = 'RAW'
): Promise<{ updatedRange: string; updatedRows: number }> {
  const range = encodeSheetRange(sheetName, 'A1');
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId
  )}/values/${range}:append?valueInputOption=${encodeURIComponent(
    valueInputOption
  )}&insertDataOption=INSERT_ROWS&includeValuesInResponse=false`;

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      majorDimension: 'ROWS',
      values: [rowValues],
    }),
  });

  if (!res.ok) {
    throw await parseGoogleError(res);
  }

  const data = await res.json();
  return {
    updatedRange: data?.updates?.updatedRange || `${sheetName}!A:Z`,
    updatedRows: Number(data?.updates?.updatedRows ?? 1),
  };
}
