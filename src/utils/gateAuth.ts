const GATE_TOKEN_KEY = '__sg_tab_token';
const AUTH_EVENT = 'sg-auth-changed';

export function getGateToken(): string {
  if (typeof window === 'undefined') return '';
  try {
    return window.sessionStorage.getItem(GATE_TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function setGateToken(token: string): void {
  if (typeof window === 'undefined') return;
  try {
    if (token) {
      window.sessionStorage.setItem(GATE_TOKEN_KEY, token);
    } else {
      window.sessionStorage.removeItem(GATE_TOKEN_KEY);
    }
  } catch {
    // Ignore storage errors
  }
  window.dispatchEvent(new CustomEvent(AUTH_EVENT));
}

export function getGateAuthHeaders(): Record<string, string> {
  const token = getGateToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export function subscribeGateAuth(listener: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener(AUTH_EVENT, listener);
  return () => window.removeEventListener(AUTH_EVENT, listener);
}
