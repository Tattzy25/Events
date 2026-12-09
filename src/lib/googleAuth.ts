export const SCOPES = [
  'https://www.googleapis.com/auth/spreadsheets',
  'openid',
  'email',
  'profile',
] as const;

export interface GoogleAuthUser {
  email: string;
  displayName: string;
  photoURL: string;
}

interface GoogleCodeResponse {
  code?: string;
  scope?: string;
  error?: string;
  error_description?: string;
}

interface GoogleCodeError {
  type?: string;
  message?: string;
}

interface GoogleCodeClient {
  requestCode: () => void;
}

interface GoogleOAuth2Api {
  initCodeClient: (config: {
    client_id: string;
    scope: string;
    ux_mode: 'popup';
    select_account?: boolean;
    callback: (response: GoogleCodeResponse) => void;
    error_callback?: (error: GoogleCodeError) => void;
  }) => GoogleCodeClient;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: GoogleOAuth2Api;
      };
    };
  }
}

let cachedAccessToken: string | null = null;
let cachedClientId: string | null = null;

async function fetchGoogleClientId(): Promise<string> {
  if (cachedClientId) return cachedClientId;
  const res = await fetch('/api/auth/google/config');
  const data = (await res.json().catch(() => ({}))) as {
    configured?: boolean;
    clientId?: string;
    error?: string;
  };
  if (!res.ok || !data.configured || !data.clientId) {
    throw new Error(
      data.error ||
        'Google OAuth is not configured on the server (missing CLIENT_ID or CLIENT_SECRET).'
    );
  }
  cachedClientId = data.clientId;
  return cachedClientId;
}

function loadGoogleIdentityServices(): Promise<GoogleOAuth2Api> {
  if (window.google?.accounts?.oauth2?.initCodeClient) {
    return Promise.resolve(window.google.accounts.oauth2);
  }

  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]'
    );

    const startedAt = Date.now();
    const poll = () => {
      if (window.google?.accounts?.oauth2?.initCodeClient) {
        resolve(window.google.accounts.oauth2);
        return;
      }
      if (Date.now() - startedAt > 8000) {
        reject(new Error('Google Identity Services failed to load. Check network access to accounts.google.com.'));
        return;
      }
      window.setTimeout(poll, 100);
    };

    if (!existing) {
      const script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      script.onerror = () =>
        reject(new Error('Failed to load https://accounts.google.com/gsi/client.'));
      document.head.appendChild(script);
    }

    poll();
  });
}

export function initGoogleAuth(
  onAuthSuccess?: (user: GoogleAuthUser, token: string) => void,
  onAuthUnavailable?: () => void
): () => void {
  let cancelled = false;

  void (async () => {
    try {
      const res = await fetch('/api/auth/google/session');
      if (cancelled) return;
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        signedIn?: boolean;
        user?: GoogleAuthUser | null;
        accessToken?: string | null;
      };
      if (res.ok && data.ok && data.signedIn && data.user && data.accessToken) {
        cachedAccessToken = data.accessToken;
        onAuthSuccess?.(data.user, data.accessToken);
        return;
      }
      cachedAccessToken = null;
      onAuthUnavailable?.();
    } catch {
      if (!cancelled) {
        cachedAccessToken = null;
        onAuthUnavailable?.();
      }
    }
  })();

  return () => {
    cancelled = true;
  };
}

export async function signInWithGoogleSheets(): Promise<{
  user: GoogleAuthUser;
  accessToken: string;
}> {
  const [clientId, oauth2] = await Promise.all([
    fetchGoogleClientId(),
    loadGoogleIdentityServices(),
  ]);

  return await new Promise<{ user: GoogleAuthUser; accessToken: string }>((resolve, reject) => {
    let settled = false;

    const client = oauth2.initCodeClient({
      client_id: clientId,
      scope: SCOPES.join(' '),
      ux_mode: 'popup',
      select_account: true,
      callback: (response) => {
        if (settled) return;
        if (response.error) {
          settled = true;
          reject(new Error(response.error_description || response.error));
          return;
        }
        if (!response.code) {
          settled = true;
          reject(new Error('Google sign-in did not return an authorization code.'));
          return;
        }

        void (async () => {
          try {
            const exchangeRes = await fetch('/api/auth/google/exchange', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'X-Requested-With': 'XmlHttpRequest',
              },
              body: JSON.stringify({
                code: response.code,
                origin: window.location.origin,
              }),
            });

            const data = (await exchangeRes.json().catch(() => ({}))) as {
              ok?: boolean;
              user?: GoogleAuthUser;
              accessToken?: string;
              error?: string;
            };

            if (!exchangeRes.ok || !data.ok || !data.accessToken || !data.user) {
              throw new Error(
                data.error || `Google OAuth token exchange failed (HTTP ${exchangeRes.status}).`
              );
            }

            cachedAccessToken = data.accessToken;
            settled = true;
            resolve({ user: data.user, accessToken: data.accessToken });
          } catch (err) {
            settled = true;
            reject(err instanceof Error ? err : new Error('Google OAuth token exchange failed.'));
          }
        })();
      },
      error_callback: (err) => {
        if (settled) return;
        settled = true;
        if (err.type === 'popup_closed') {
          reject(new Error('popup_closed'));
          return;
        }
        if (err.type === 'popup_failed_to_open') {
          reject(new Error('popup_blocked'));
          return;
        }
        reject(new Error(err.message || err.type || 'Google sign-in popup failed.'));
      },
    });

    client.requestCode();
  });
}

export function getCachedAccessToken(): string | null {
  return cachedAccessToken;
}

export async function signOutGoogleSheets(): Promise<void> {
  cachedAccessToken = null;
  await fetch('/api/auth/google/signout', { method: 'POST' });
}
