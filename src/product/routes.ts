/**
 * Addresses inside the free message board under the URL hash `#/app`.
 */
export const PRODUCT_HASH = "#/app";

export function isProductRoute(hash: string): boolean {
  return hash === PRODUCT_HASH || hash.startsWith(`${PRODUCT_HASH}/`);
}

export type RouteName = "board" | "post" | "review" | "profile" | "edit";

const ROUTES: Readonly<Record<RouteName, { readonly path: string }>> = {
  board: { path: "" },
  post: { path: "/post" },
  review: { path: "/review" },
  profile: { path: "/profile/:id" },
  edit: { path: "/edit/:id" },
};

/** Every page of the board. The browser sweep in e2e/product-sweep.spec.ts must cover each one. */
export const ROUTE_NAMES = Object.keys(ROUTES) as readonly RouteName[];

export type RouteParams = Readonly<Record<string, string>>;

export interface Resolved {
  readonly name: RouteName;
  readonly params: RouteParams;
  /** The address this page should have. When it differs from what was asked for, redirect. */
  readonly href: string;
}

export function href(name: RouteName, params: RouteParams = {}): string {
  const path = ROUTES[name].path.replace(/:([a-z]+)/g, (_, key: string) => encodeURIComponent(params[key] ?? ""));
  return `${PRODUCT_HASH}${path}`;
}

function match(path: string): { name: RouteName; params: RouteParams } | null {
  const asked = path.split("/").filter(Boolean);
  for (const name of ROUTE_NAMES) {
    const pattern = ROUTES[name].path.split("/").filter(Boolean);
    if (pattern.length !== asked.length) continue;
    const params: Record<string, string> = {};
    const fits = pattern.every((part, i) => {
      const value = asked[i] ?? "";
      if (part.startsWith(":")) {
        try {
          params[part.slice(1)] = decodeURIComponent(value);
        } catch (error) {
          if (error instanceof URIError) return false;
          throw error;
        }
        return true;
      }
      return part === value;
    });
    if (fits) return { name, params };
  }
  return null;
}

const at = (name: RouteName, params: RouteParams = {}): Resolved => ({ name, params, href: href(name, params) });

export function resolve(hash: string): Resolved {
  const found = match(hash.slice(PRODUCT_HASH.length));
  if (found === null) return at("board");
  return at(found.name, found.params);
}
