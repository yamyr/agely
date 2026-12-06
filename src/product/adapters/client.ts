import type { KeyValue } from "../standins/kv";

const TOKEN_KEY = "agely.product.session.token.v1";
const ACCOUNT_TOKENS_KEY = "agely.product.session.accounts.v1";

export interface ApiClientConfig {
  readonly baseUrl: string;
  readonly kv: KeyValue;
  readonly fetchImpl?: typeof fetch;
}

export interface ApiClient {
  request<T>(path: string, init?: RequestInit, tokenOverride?: string | null): Promise<{ readonly status: number; readonly data: T }>;
  currentToken(): string | null;
  setSessionToken(accountId: string, token: string): void;
  clearCurrentToken(): void;
  tokenForAccount(accountId: string): string | null;
  forgetAccountToken(accountId: string): void;
}

export function createApiClient(config: ApiClientConfig): ApiClient {
  const baseUrl = config.baseUrl.replace(/\/$/, "");
  const doFetch = config.fetchImpl ?? fetch;

  const readTokens = (): Record<string, string> => {
    try {
      const raw = config.kv.getItem(ACCOUNT_TOKENS_KEY);
      return raw ? (JSON.parse(raw) as Record<string, string>) : {};
    } catch {
      return {};
    }
  };

  const writeTokens = (map: Record<string, string>) => {
    config.kv.setItem(ACCOUNT_TOKENS_KEY, JSON.stringify(map));
  };

  return {
    currentToken() {
      return config.kv.getItem(TOKEN_KEY);
    },

    setSessionToken(accountId, token) {
      config.kv.setItem(TOKEN_KEY, token);
      const map = readTokens();
      map[accountId] = token;
      writeTokens(map);
    },

    clearCurrentToken() {
      config.kv.removeItem(TOKEN_KEY);
    },

    tokenForAccount(accountId) {
      return readTokens()[accountId] ?? null;
    },

    forgetAccountToken(accountId) {
      const map = readTokens();
      const targetToken = map[accountId];
      if (targetToken !== undefined) {
        delete map[accountId];
        writeTokens(map);
        if (config.kv.getItem(TOKEN_KEY) === targetToken) {
          config.kv.removeItem(TOKEN_KEY);
        }
      }
    },

    async request<T>(path: string, init: RequestInit = {}, tokenOverride?: string | null) {
      const token = tokenOverride === undefined ? config.kv.getItem(TOKEN_KEY) : tokenOverride;
      const headers = new Headers(init.headers);
      if (!headers.has("content-type") && init.body !== undefined) {
        headers.set("content-type", "application/json");
      }
      if (token) {
        headers.set("authorization", `Bearer ${token}`);
      }
      const response = await doFetch(`${baseUrl}${path}`, {
        ...init,
        credentials: "include",
        headers,
      });
      const data = (await response.json()) as T;
      return { status: response.status, data };
    },
  };
}
