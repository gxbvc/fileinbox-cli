import { getToken, getApiUrl } from "./config.js";
import { error } from "./output.js";

function headers(extra?: Record<string, string>): Record<string, string> {
  return {
    Authorization: `Bearer ${getToken()}`,
    ...extra,
  };
}

async function handleResponse(res: Response): Promise<any> {
  if (res.status === 204) return null;

  const text = await res.text();
  let json: any;
  try {
    json = JSON.parse(text);
  } catch {
    if (!res.ok) {
      error(`HTTP ${res.status}: ${text}`, `HTTP_${res.status}`);
    }
    return text;
  }

  if (!res.ok) {
    const msg =
      json?.error?.message || json?.error || `HTTP ${res.status}`;
    const code = json?.error?.code || `HTTP_${res.status}`;
    error(msg, code);
  }

  return json;
}

function apiUrl(path: string, params?: Record<string, string>): string {
  const url = new URL(`${getApiUrl()}/api/v1${path}`);
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== "") url.searchParams.set(k, v);
    }
  }
  return url.toString();
}

export async function apiGet(
  path: string,
  params?: Record<string, string>
): Promise<any> {
  const res = await fetch(apiUrl(path, params), { headers: headers() });
  return handleResponse(res);
}

// For public endpoints that work without a token.
export async function apiGetPublic(
  path: string,
  params?: Record<string, string>
): Promise<any> {
  const res = await fetch(apiUrl(path, params));
  return handleResponse(res);
}

export async function apiPost(path: string, body: any): Promise<any> {
  const res = await fetch(`${getApiUrl()}/api/v1${path}`, {
    method: "POST",
    headers: headers({ "Content-Type": "application/json" }),
    body: JSON.stringify(body),
  });
  return handleResponse(res);
}

export async function apiPatch(path: string, body: any): Promise<any> {
  const res = await fetch(`${getApiUrl()}/api/v1${path}`, {
    method: "PATCH",
    headers: headers({ "Content-Type": "application/json" }),
    body: JSON.stringify(body),
  });
  return handleResponse(res);
}

export async function apiDelete(path: string): Promise<any> {
  const res = await fetch(`${getApiUrl()}/api/v1${path}`, {
    method: "DELETE",
    headers: headers(),
  });
  return handleResponse(res);
}

export async function apiPostMultipart(
  path: string,
  formData: FormData,
  authenticated: boolean = false
): Promise<any> {
  const hdrs: Record<string, string> = {};
  if (authenticated) {
    hdrs.Authorization = `Bearer ${getToken()}`;
  }
  const res = await fetch(`${getApiUrl()}/api/v1${path}`, {
    method: "POST",
    headers: hdrs,
    body: formData,
  });
  return handleResponse(res);
}

export async function apiGetRaw(path: string): Promise<Response> {
  const res = await fetch(`${getApiUrl()}/api/v1${path}`, {
    headers: headers(),
    redirect: "follow",
  });
  if (!res.ok) {
    const text = await res.text();
    error(`HTTP ${res.status}: ${text}`, `HTTP_${res.status}`);
  }
  return res;
}
