import type { Account, ExpertProfile, Result } from "../model/types";
import { ok, refuse } from "../model/types";
import { type Context, actingAccount } from "./context";
import { isMatchable } from "./match";

interface SampleSeed {
  readonly id: string;
  readonly name: string;
  readonly headline: string;
  readonly location: string;
  readonly yearsExperience: number;
  readonly skills: ExpertProfile["skills"];
  readonly exampleProblems: readonly string[];
  readonly priceRange: { readonly min: number; readonly max: number };
}

const SAMPLE_EXPERTS: readonly SampleSeed[] = [
  {
    id: "sample-ruth",
    name: "Ruth Adeyemi",
    headline: "34 years leading procurement and contract manufacturing agreements.",
    location: "Columbus, Ohio",
    yearsExperience: 34,
    skills: [
      { id: "sample-ruth-s1", tag: "contract-manufacturing", label: "Contract manufacturing terms", description: "Minimum orders, tooling ownership, payment and acceptance terms with contract manufacturers.", source: { kind: "interview", turn: 1 } },
      { id: "sample-ruth-s2", tag: "supplier-negotiation", label: "Supplier negotiation", description: "Price, volume and lead-time negotiation with suppliers.", source: { kind: "interview", turn: 2 } },
    ],
    exampleProblems: ["Renegotiating tooling ownership and minimum order terms before signing a first manufacturing agreement."],
    priceRange: { min: 60, max: 90 },
  },
  {
    id: "sample-nadia",
    name: "Nadia Silva",
    headline: "22 years in manufacturing operations and supplier quality audits.",
    location: "Austin, Texas",
    yearsExperience: 22,
    skills: [
      { id: "sample-nadia-s1", tag: "contract-manufacturing", label: "Contract manufacturing terms", description: "Production ramp checks, tooling clauses, and factory acceptance criteria.", source: { kind: "interview", turn: 1 } },
      { id: "sample-nadia-s2", tag: "supplier-audits", label: "Supplier quality audits", description: "On-site and remote audits of suppliers against a checklist.", source: { kind: "interview", turn: 2 } },
    ],
    exampleProblems: ["Auditing first-run factory quality standards and acceptance testing terms."],
    priceRange: { min: 85, max: 100 },
  },
  {
    id: "sample-tariq",
    name: "Tariq Mansour",
    headline: "18 years advising hardware founders on supplier sourcing and logistics.",
    location: "Detroit, Michigan",
    yearsExperience: 18,
    skills: [
      { id: "sample-tariq-s1", tag: "contract-manufacturing", label: "Contract manufacturing terms", description: "Freight, lead times, and commercial manufacturing agreements.", source: { kind: "interview", turn: 1 } },
      { id: "sample-tariq-s2", tag: "logistics", label: "Logistics and shipping", description: "Freight, customs and warehousing.", source: { kind: "interview", turn: 2 } },
    ],
    exampleProblems: ["Structuring first-time production schedules and import terms with overseas factories."],
    priceRange: { min: 70, max: 95 },
  },
  {
    id: "sample-harold",
    name: "Harold Brooks",
    headline: "30 years directing hospital and clinic operations.",
    location: "Cleveland, Ohio",
    yearsExperience: 30,
    skills: [
      { id: "sample-harold-s1", tag: "hospital-operations", label: "Hospital and clinic operations", description: "Running wards and clinics day to day.", source: { kind: "interview", turn: 1 } },
    ],
    exampleProblems: ["Reorganizing clinic scheduling and pharmacy vendor agreements."],
    priceRange: { min: 50, max: 75 },
  },
  {
    id: "sample-lin",
    name: "Lin Zhao",
    headline: "38 years managing senior supplier contracts and executive manufacturing.",
    location: "San Jose, California",
    yearsExperience: 38,
    skills: [
      { id: "sample-lin-s1", tag: "contract-manufacturing", label: "Contract manufacturing terms", description: "High-volume contract terms and multi-tier supplier structures.", source: { kind: "interview", turn: 1 } },
    ],
    exampleProblems: ["Scaling high-volume contract manufacturing negotiations."],
    priceRange: { min: 120, max: 160 },
  },
];

/** Count experts who are currently matchable for buyers (excluding the acting person). */
export async function countMatchableExperts(ctx: Context): Promise<number> {
  const acting = await actingAccount(ctx);
  const viewerId = acting.ok ? acting.value.id : null;
  const profiles = await ctx.ports.store.list("profile");
  return profiles.filter((p) => isMatchable(p) && p.id !== viewerId).length;
}

/** Explicitly load fictional sample experts into stand-in storage without overwriting real accounts. */
export async function loadSampleExperts(ctx: Context): Promise<Result<number, "not-signed-in" | "live-storage">> {
  const acting = await actingAccount(ctx);
  if (!acting.ok) return acting;
  if (ctx.ports.store.status.connected) return refuse("live-storage");

  let added = 0;
  for (const seed of SAMPLE_EXPERTS) {
    const existingAccount = await ctx.ports.store.get("account", seed.id);
    if (existingAccount === null) {
      const account: Account = {
        id: seed.id,
        email: `${seed.id}@example.com`,
        name: seed.name,
        roles: ["expert"],
        activeRole: "expert",
        createdAt: "2026-11-01T00:00:00.000Z",
      };
      await ctx.ports.store.put("account", account);
    }
    const existingProfile = await ctx.ports.store.get("profile", seed.id);
    if (existingProfile === null) {
      const profile: ExpertProfile = {
        id: seed.id,
        headline: seed.headline,
        location: seed.location,
        yearsExperience: seed.yearsExperience,
        skills: seed.skills,
        exampleProblems: seed.exampleProblems,
        priceRange: seed.priceRange,
        priceConfirmed: true,
        state: "published",
        selfDeclared: true,
      };
      await ctx.ports.store.put("profile", profile);
      added += 1;
    }
  }
  return ok(added);
}
