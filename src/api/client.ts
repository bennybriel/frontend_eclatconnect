const BASE_URL = '/api';

export class ApiError extends Error {
  status: number;
  data: any;

  constructor(message: string, status: number, data?: any) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

/* A fast double tap can fire the same action twice before its button greys out (two deal
   proofs, two redemptions, two posts). While an identical change is still on its way, a second
   call waits for the first and gets the same answer instead of sending a copy, and so does an
   identical call within 2 seconds of a success. Reads (GET) and uploads are not affected. */
const inFlight = new Map<string, Promise<any>>();

export function request<T = any>(
  path: string,
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' = 'GET',
  body?: any,
  isMultipart = false
): Promise<T> {
  if (method === 'GET' || isMultipart) return send<T>(path, method, body, isMultipart);
  let key: string;
  try {
    key = `${method} ${path} ${body === undefined ? '' : JSON.stringify(body)}`;
  } catch {
    return send<T>(path, method, body, isMultipart);
  }
  const running = inFlight.get(key);
  if (running) return running as Promise<T>;
  // Keep a successful change for 2 seconds too: a second tap right after a fast answer is
  // still the same tap, not a new action. A failed call is forgotten at once, so Retry works.
  const p = send<T>(path, method, body, isMultipart).then(
    res => {
      setTimeout(() => inFlight.delete(key), 2000);
      return res;
    },
    err => {
      inFlight.delete(key);
      throw err;
    }
  );
  inFlight.set(key, p);
  return p;
}

/* Provider types. The server calls a skilled professional's page type "ARTISAN" (see the API
   description: "Provider type filter: BUSINESS or ARTISAN"); the app's code says "PROFESSIONAL".
   Until 10 December the app sent "PROFESSIONAL", which the server does not know, so artisans
   were saved as businesses. Translate here, in one place: ARTISAN on the way out, PROFESSIONAL
   on the way in, for provider requests only. */
const PROVIDER_PATH = /\/providers(\/|\?|$)/;

function typeOut(path: string, body: any): { path: string; body: any } {
  if (!PROVIDER_PATH.test(path)) return { path, body };
  const outPath = path.replace(/([?&]type=)PROFESSIONAL\b/g, '$1ARTISAN');
  if (body && typeof body === 'object' && !Array.isArray(body) && !(body instanceof FormData) && body.type === 'PROFESSIONAL') {
    return { path: outPath, body: { ...body, type: 'ARTISAN' } };
  }
  return { path: outPath, body };
}

const fixType = (x: any) => (x && typeof x === 'object' && x.type === 'ARTISAN' ? { ...x, type: 'PROFESSIONAL' } : x);
function typeIn(path: string, json: any): any {
  if (!PROVIDER_PATH.test(path) || !json || typeof json !== 'object') return json;
  if (Array.isArray(json)) return json.map(fixType);
  if (Array.isArray(json.content)) return { ...json, content: json.content.map(fixType) };
  return fixType(json);
}

async function send<T>(rawPath: string, method: string, rawBody: any, isMultipart: boolean): Promise<T> {
  const { path, body } = isMultipart ? { path: rawPath, body: rawBody } : typeOut(rawPath, rawBody);
  const token = localStorage.getItem('token');
  const headers: Record<string, string> = {
    Accept: 'application/json',
  };

  if (!isMultipart && body) {
    headers['Content-Type'] = 'application/json';
  }

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const endpoint = path.startsWith('/api') ? path : `${BASE_URL}${path}`;

  let res: Response;
  try {
    res = await fetch(endpoint, {
      method,
      headers,
      body: isMultipart ? body : body ? JSON.stringify(body) : undefined,
    });
  } catch (err) {
    // No answer at all: no data or Wi-Fi, or the connection dropped on the way
    throw new ApiError(
      navigator.onLine === false
        ? 'You are offline. Check your data or Wi-Fi, then try again.'
        : 'Your connection is weak and the request did not go through. Please try again.',
      0,
      { network: true, cause: String((err as any)?.message || err) }
    );
  }

  if (res.status === 204) {
    return {} as T;
  }

  const text = await res.text();
  let json: any = {};
  try {
    json = text ? JSON.parse(text) : {};
  } catch {
    json = { message: text };
  }

  if (!res.ok) {
    // The app's offline helper (public/sw.js) answers 503 with its own message when there is no copy kept
    if (res.status === 503 && json && typeof json.message === 'string' && json.message.startsWith('You are offline')) {
      throw new ApiError(json.message, 0, { network: true });
    }
    if (res.status === 502 || res.status === 503 || res.status === 504) {
      throw new ApiError('The server is currently starting up or restarting. Please try again in a few moments.', res.status);
    }
    // A server fault (500 and up): its own text ("Unexpected server error") means nothing to
    // people, so say it plainly. The original stays in the error's data for debugging.
    if (res.status >= 500) {
      throw new ApiError('Something went wrong on our side. Please try again in a minute.', res.status, { ...json, server_message: json.message || json.error });
    }
    let errorMsg = json.message || json.error || `Request failed with status ${res.status}`;
    if (typeof errorMsg === 'string' && errorMsg.trim().startsWith('<')) {
      errorMsg = `Server returned an error (${res.status}). Please try again in a few moments.`;
    }
    throw new ApiError(errorMsg, res.status, json);
  }

  return typeIn(path, json) as T;
}

export function cleanPhone(phone?: string): string {
  if (!phone) return '';
  const digits = phone.replace(/\D/g, '');
  if (digits.startsWith('0') && digits.length === 11) {
    return '234' + digits.substring(1);
  }
  return digits;
}
