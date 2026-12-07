/// <reference types="vite/client" />

declare const __APP_VERSION__: string;
declare const __ENABLE_BOARD_API__: boolean;

declare module "node:fs" {
  export function readFileSync(path: string | URL, options?: string | { encoding?: string; flag?: string }): string;
  export function existsSync(path: string | URL): boolean;
}

declare module "node:url" {
  export function fileURLToPath(url: string | URL): string;
}
