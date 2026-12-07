import { describe, expect, it } from "vitest";
import { BOARD_LIMITS, type BoardProfile, type CreateBoardProfileInput } from "./boardTypes";
import { constantTimeEqual, hashToken, matchesBoardQuery, validateProfileInput, validateReplyInput } from "./boardValidation";

const validInput = (overrides: Partial<CreateBoardProfileInput> = {}): CreateBoardProfileInput => ({
  name: "  Margaret Okafor  ",
  headline: "  34 years running manufacturing procurement  ",
  summary: "  Happy to help founders review supplier quotes and contracts.  ",
  yearsExperience: 34,
  location: "  Columbus, Ohio  ",
  skills: [
    {
      id: "s1",
      tag: "contract-manufacturing",
      label: "Contract manufacturing terms",
      description: "Minimum orders, tooling ownership, and payment schedules.",
      source: { kind: "interview", turn: 1 },
    },
  ],
  contactNote: "  Reply here or margaret.example@example.com  ",
  ...overrides,
});

describe("validateProfileInput", () => {
  it("trims valid fields and preserves values", () => {
    const res = validateProfileInput(validInput());
    expect(res).toEqual({
      ok: true,
      value: {
        name: "Margaret Okafor",
        headline: "34 years running manufacturing procurement",
        summary: "Happy to help founders review supplier quotes and contracts.",
        yearsExperience: 34,
        location: "Columbus, Ohio",
        skills: [
          {
            id: "s1",
            tag: "contract-manufacturing",
            label: "Contract manufacturing terms",
            description: "Minimum orders, tooling ownership, and payment schedules.",
            source: { kind: "interview", turn: 1 },
          },
        ],
        contactNote: "Reply here or margaret.example@example.com",
      },
    });
  });

  it("refuses empty name, headline, skills, or skill label", () => {
    expect(validateProfileInput(validInput({ name: "   " }))).toEqual({ ok: false, error: "empty-name" });
    expect(validateProfileInput(validInput({ headline: "   " }))).toEqual({ ok: false, error: "empty-headline" });
    expect(validateProfileInput(validInput({ skills: [] }))).toEqual({ ok: false, error: "empty-skills" });
    expect(
      validateProfileInput(
        validInput({
          skills: [{ id: "s1", tag: "custom", label: "  ", description: "", source: { kind: "added" } }],
        }),
      ),
    ).toEqual({ ok: false, error: "empty-skill-label" });
  });

  it("enforces skill count, years range, and field length bounds", () => {
    const sixSkills = Array.from({ length: BOARD_LIMITS.maxSkills + 1 }, (_, i) => ({
      id: `s-${i}`,
      tag: "custom",
      label: `Skill ${i}`,
      description: "",
      source: { kind: "added" as const },
    }));
    expect(validateProfileInput(validInput({ skills: sixSkills }))).toEqual({ ok: false, error: "too-many-skills" });
    expect(validateProfileInput(validInput({ yearsExperience: -1 }))).toEqual({ ok: false, error: "invalid-years" });
    expect(validateProfileInput(validInput({ yearsExperience: 81 }))).toEqual({ ok: false, error: "invalid-years" });
    expect(validateProfileInput(validInput({ yearsExperience: 12.5 }))).toEqual({ ok: false, error: "invalid-years" });
    expect(validateProfileInput(validInput({ name: "a".repeat(BOARD_LIMITS.maxName + 1) }))).toEqual({
      ok: false,
      error: "too-long",
      field: "name",
    });
    expect(validateProfileInput(validInput({ headline: "a".repeat(BOARD_LIMITS.maxHeadline + 1) }))).toEqual({
      ok: false,
      error: "too-long",
      field: "headline",
    });
    expect(validateProfileInput(validInput({ summary: "a".repeat(BOARD_LIMITS.maxSummary + 1) }))).toEqual({
      ok: false,
      error: "too-long",
      field: "summary",
    });
    expect(validateProfileInput(validInput({ contactNote: "a".repeat(BOARD_LIMITS.maxContactNote + 1) }))).toEqual({
      ok: false,
      error: "too-long",
      field: "contactNote",
    });
  });

  it("refuses restricted legal, medical, and financial advice", () => {
    expect(validateProfileInput(validInput({ headline: "Offering legal advice on lawsuits" }))).toEqual({
      ok: false,
      error: "restricted-advice",
      category: "legal",
    });
    expect(validateProfileInput(validInput({ summary: "I diagnose symptoms and recommend treatments." }))).toEqual({
      ok: false,
      error: "restricted-advice",
      category: "medical",
    });
    expect(validateProfileInput(validInput({ contactNote: "Ask me for tax advice and which stocks to buy" }))).toEqual({
      ok: false,
      error: "restricted-advice",
      category: "financial",
    });
  });
});

describe("validateReplyInput", () => {
  it("trims valid replies and refuses empty, overlong, or restricted advice replies", () => {
    expect(validateReplyInput({ authorName: "  Dev Patel ", message: "  How did you check tooling clauses? " })).toEqual({
      ok: true,
      value: { authorName: "Dev Patel", message: "How did you check tooling clauses?" },
    });
    expect(validateReplyInput({ authorName: "   ", message: "Hello" })).toEqual({ ok: false, error: "empty-author" });
    expect(validateReplyInput({ authorName: "Dev", message: "   " })).toEqual({ ok: false, error: "empty-message" });
    expect(validateReplyInput({ authorName: "Dev", message: "x".repeat(BOARD_LIMITS.maxReplyMessage + 1) })).toEqual({
      ok: false,
      error: "too-long",
      field: "message",
    });
    expect(validateReplyInput({ authorName: "Dev", message: "Can you give me legal advice on this lawsuit?" })).toEqual({
      ok: false,
      error: "restricted-advice",
      category: "legal",
    });
  });
});

describe("matchesBoardQuery", () => {
  const profile: BoardProfile = {
    id: "p1",
    name: "Ruth Adeyemi",
    headline: "Hospital pharmacist for 38 years",
    summary: "Led pharmacy shift scheduling and vendor reviews.",
    yearsExperience: 38,
    location: "Leeds, England",
    skills: [
      { id: "s1", tag: "hospital-operations", label: "Hospital and clinic operations", description: "Running wards day to day.", source: { kind: "interview", turn: 1 } },
    ],
    contactNote: "",
    createdAt: "2026-12-07T00:00:00.000Z",
    updatedAt: "2026-12-07T00:00:00.000Z",
    replyCount: 0,
    selfDeclared: true,
  };

  it("matches tag and case-insensitive search fields", () => {
    expect(matchesBoardQuery(profile)).toBe(true);
    expect(matchesBoardQuery(profile, { tag: "hospital-operations" })).toBe(true);
    expect(matchesBoardQuery(profile, { tag: "sales" })).toBe(false);
    expect(matchesBoardQuery(profile, { search: "LEEDS" })).toBe(true);
    expect(matchesBoardQuery(profile, { search: "pharmacy" })).toBe(true);
    expect(matchesBoardQuery(profile, { tag: "hospital-operations", search: "ruth" })).toBe(true);
    expect(matchesBoardQuery(profile, { search: "aerospace" })).toBe(false);
  });
});

describe("token hashing", () => {
  it("produces consistent SHA-256 hex hashes and compares safely", async () => {
    const a = await hashToken("secret-token");
    const b = await hashToken("secret-token");
    const c = await hashToken("other-token");
    expect(a).toMatch(/^[a-f0-9]{64}$/);
    expect(a).toBe(b);
    expect(a).not.toBe(c);
    expect(constantTimeEqual(a, b)).toBe(true);
    expect(constantTimeEqual(a, c)).toBe(false);
  });
});
