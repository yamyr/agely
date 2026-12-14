import type { PriceRange } from "../../src/demo/domain/types";

export function priceRangeIssue(range: PriceRange): "whole-dollars" | "positive" | "order" | null;
export function overlap(a: PriceRange, b: PriceRange): PriceRange | null;
export function priceFitScore(expert: PriceRange, budget: PriceRange, shared: PriceRange): number;
