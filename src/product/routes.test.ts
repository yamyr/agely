import { describe, expect, it } from "vitest";
import { PRODUCT_HASH, ROUTE_NAMES, href, isProductRoute, resolve } from "./routes";

describe("board routes", () => {
  it("knows which addresses belong to the board", () => {
    expect(isProductRoute("#/app")).toBe(true);
    expect(isProductRoute("#/app/post")).toBe(true);
    expect(isProductRoute("#/app/review")).toBe(true);
    expect(isProductRoute("#/app/profile/123")).toBe(true);
    expect(isProductRoute("#/")).toBe(false);
    expect(isProductRoute("")).toBe(false);
    expect(isProductRoute("#/apple")).toBe(false);
  });

  it("builds addresses from route names", () => {
    expect(href("board")).toBe(PRODUCT_HASH);
    expect(href("post")).toBe("#/app/post");
    expect(href("review")).toBe("#/app/review");
    expect(href("profile", { id: "a b" })).toBe("#/app/profile/a%20b");
    expect(href("edit", { id: "p-1" })).toBe("#/app/edit/p-1");
  });

  it("resolves every board route without requiring registration", () => {
    expect(resolve("#/app")).toEqual({ name: "board", params: {}, href: "#/app" });
    expect(resolve("#/app/post")).toEqual({ name: "post", params: {}, href: "#/app/post" });
    expect(resolve("#/app/review")).toEqual({ name: "review", params: {}, href: "#/app/review" });
    expect(resolve("#/app/profile/p-1")).toEqual({ name: "profile", params: { id: "p-1" }, href: "#/app/profile/p-1" });
    expect(resolve("#/app/edit/p-1")).toEqual({ name: "edit", params: { id: "p-1" }, href: "#/app/edit/p-1" });
  });

  it("redirects unknown routes or broken percent encoding back to the board", () => {
    expect(resolve("#/app/nothing-here")).toEqual({ name: "board", params: {}, href: "#/app" });
    expect(resolve("#/app/post/extra")).toEqual({ name: "board", params: {}, href: "#/app" });
    for (const bad of ["%", "%E0%A4%A"]) {
      expect(resolve(`#/app/profile/${bad}`)).toEqual({ name: "board", params: {}, href: "#/app" });
      expect(resolve(`#/app/edit/${bad}`)).toEqual({ name: "board", params: {}, href: "#/app" });
    }
  });

  it("ignores a trailing slash and covers every route in ROUTE_NAMES", () => {
    expect(resolve("#/app/post/")).toEqual({ name: "post", params: {}, href: "#/app/post" });
    expect(ROUTE_NAMES).toEqual(["board", "post", "review", "profile", "edit"]);
  });
});
