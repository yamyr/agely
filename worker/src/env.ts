export interface D1Meta {
  readonly changes: number;
}

export interface D1Result<T = Record<string, unknown>> {
  readonly results: T[];
  readonly success: boolean;
  readonly meta: D1Meta;
}

export interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<D1Result<T>>;
  run(): Promise<D1Result<Record<string, unknown>>>;
}

export interface D1Database {
  prepare(query: string): D1PreparedStatement;
  batch<T = Record<string, unknown>>(statements: readonly D1PreparedStatement[]): Promise<D1Result<T>[]>;
}

/**
 * Worker bindings & secrets (secrets live in Wrangler secret store, never committed).
 * Non-secret config lives in worker/wrangler.jsonc vars.
 */
export interface WorkerEnv {
  readonly DB: D1Database;
  readonly SESSION_SECRET?: string;
  readonly STRIPE_SECRET_KEY?: string;
  readonly STRIPE_WEBHOOK_SECRET?: string;
  readonly EMAIL_API_KEY?: string;
  readonly EMAIL_FROM?: string;
  readonly LLM_API_KEY?: string;
  readonly LLM_BASE_URL?: string;
  readonly LLM_MODEL?: string;
  readonly ALLOWED_ORIGIN?: string;
  /** Optional clock override for deterministic contract tests. */
  readonly now?: () => number;
  /** Optional fetch override for isolated payment/email/LLM tests. */
  readonly fetchImpl?: typeof fetch;
  /** Optional test-only callback delivering OTP codes without returning them in HTTP bodies. */
  readonly onOtpIssued?: (email: string, code: string) => void;
}
