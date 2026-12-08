import type { IncomingEventEnvelope, InternalClefResult } from '../types/events.ts';

const INTERNAL_CATEGORIES: Record<string, { label: string; description: string }> = {
  purchase: {
    label: 'Purchase / Order',
    description: 'Completed purchase, order confirmation, payment receipt, or checkout completion.',
  },
  checkout: {
    label: 'Checkout Started',
    description: 'Clicking Checkout, Buy Now, Pay, or starting a payment flow.',
  },
  lead: {
    label: 'Lead / Contact',
    description: 'Submitting a contact form, quote request, demo request, or clicking Contact Us.',
  },
  booking: {
    label: 'Booking / Appointment',
    description: 'Scheduling a call, booking an appointment, or reserving a slot.',
  },
  signup: {
    label: 'Sign Up',
    description: 'Creating an account, joining a waitlist, starting a trial, or subscribing.',
  },
  navigation: {
    label: 'Page / Navigation',
    description: 'Opening a page, clicking menu navigation, or general browsing.',
  },
  other: {
    label: 'General Action',
    description: 'Any other website interaction that does not clearly fit the categories above.',
  },
};

export function isClefConfigured(): boolean {
  return Boolean(
    process.env.CLOUDFLARE_ACCOUNT_ID?.trim() && process.env.CLOUDFLARE_AUTH_TOKEN?.trim()
  );
}

/**
 * Internal server-side classifier using Cloudflare @cf/cloudflare/clef-omni via raw HTTP POST.
 * Zero SDKs. Zero silent fallbacks. Never exposed as user-configurable AI plumbing.
 */
export async function evaluateEventWithClef(
  envelope: IncomingEventEnvelope
): Promise<InternalClefResult> {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim() || '';
  const authToken = process.env.CLOUDFLARE_AUTH_TOKEN?.trim() || '';
  const gatewayId = process.env.CLOUDFLARE_AIG_GATEWAY_ID?.trim() || '';

  if (!accountId || !authToken) {
    return {
      ran: false,
      categoryKey: '',
      categoryLabel: '',
      confidence: 0,
      isNoise: false,
      shouldNotify: false,
      latencyMs: 0,
    };
  }

  const criteria: Record<string, string> = {};
  for (const [key, meta] of Object.entries(INTERNAL_CATEGORIES)) {
    criteria[key] = meta.description;
  }

  const statePayload = {
    event_name: envelope.event_name,
    listener_type: envelope.listener_type || 'direct',
    accessible_name: envelope.accessible_name || envelope.target_text || '',
    aria_role: envelope.aria_role || '',
    landmark: envelope.landmark || '',
    aria_state: envelope.aria_state || {},
    page_url: envelope.page_url || '',
    page_title: envelope.page_title || '',
    mini_data: envelope.payload || {},
  };

  const headers: Record<string, string> = {
    Authorization: `Bearer ${authToken}`,
    'Content-Type': 'application/json',
  };
  if (gatewayId) {
    headers['cf-aig-gateway-id'] = gatewayId;
  }

  const startedAt = Date.now();
  try {
    const response = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/ai/run/@cf/cloudflare/clef-omni`,
      {
        method: 'POST',
        headers,
        body: JSON.stringify({
          model: 'clef-omni',
          state: statePayload,
          questions: {
            category: {
              type: 'choice',
              instructions: 'Classify this website interaction into the best matching business event category.',
              criteria,
            },
            is_noise: {
              type: 'noul',
              instructions:
                'Is the clicked label or element broken DOM junk, raw CSS text, empty icon noise, or an accidental non-interactive click?',
            },
            notify: {
              type: 'noul',
              instructions:
                'Is this event a high-value customer action (purchase, checkout, form lead, booking, signup, or support issue) worth alerting the business owner about?',
            },
          },
        }),
      }
    );

    const latencyMs = Date.now() - startedAt;
    const rawText = await response.text();
    let data: Record<string, unknown> | null = null;
    try {
      data = JSON.parse(rawText);
    } catch {
      data = null;
    }

    if (!response.ok || !data) {
      const cfErrors = Array.isArray(data?.errors) ? JSON.stringify(data.errors) : rawText.slice(0, 200);
      return {
        ran: true,
        categoryKey: '',
        categoryLabel: '',
        confidence: 0,
        isNoise: false,
        shouldNotify: false,
        latencyMs,
        error: `Cloudflare Clef HTTP ${response.status}: ${cfErrors}`,
      };
    }

    const resultObj =
      data.result && typeof data.result === 'object'
        ? (data.result as Record<string, unknown>)
        : data;
    const answers =
      resultObj.answers && typeof resultObj.answers === 'object'
        ? (resultObj.answers as Record<string, Record<string, unknown>>)
        : null;

    if (!answers) {
      return {
        ran: true,
        categoryKey: '',
        categoryLabel: '',
        confidence: 0,
        isNoise: false,
        shouldNotify: false,
        latencyMs,
        error: 'Cloudflare Clef response did not contain answers.',
      };
    }

    const catAns = answers.category;
    const noiseAns = answers.is_noise;
    const notifyAns = answers.notify;

    const categoryKey =
      catAns && typeof catAns.choice === 'string' && INTERNAL_CATEGORIES[catAns.choice]
        ? catAns.choice
        : 'other';

    let confidence = 0;
    if (catAns) {
      if (typeof catAns.confidence === 'number') {
        confidence = catAns.confidence;
      } else if (
        catAns.probabilities &&
        typeof catAns.probabilities === 'object' &&
        typeof (catAns.probabilities as Record<string, unknown>)[categoryKey] === 'number'
      ) {
        confidence = Number((catAns.probabilities as Record<string, unknown>)[categoryKey]);
      }
    }

    const noiseProb = readNoulProbability(noiseAns);
    const notifyProb = readNoulProbability(notifyAns);

    return {
      ran: true,
      categoryKey,
      categoryLabel: INTERNAL_CATEGORIES[categoryKey]?.label || 'General Action',
      confidence,
      isNoise: noiseProb >= 0.7,
      shouldNotify: notifyProb >= 0.65 && noiseProb < 0.7,
      latencyMs,
    };
  } catch (err) {
    return {
      ran: true,
      categoryKey: '',
      categoryLabel: '',
      confidence: 0,
      isNoise: false,
      shouldNotify: false,
      latencyMs: Date.now() - startedAt,
      error: err instanceof Error ? err.message : 'Cloudflare Clef network error.',
    };
  }
}

function readNoulProbability(answer: Record<string, unknown> | undefined): number {
  if (!answer) return 0;
  if (typeof answer.noul === 'number') return answer.noul;
  if (typeof answer.probability === 'number') return answer.probability;
  if (typeof answer.score === 'number') return answer.score;
  if (answer.probabilities && typeof answer.probabilities === 'object') {
    const probs = answer.probabilities as Record<string, unknown>;
    if (typeof probs.true === 'number') return probs.true;
    if (typeof probs.yes === 'number') return probs.yes;
  }
  return 0;
}
