# Contract: Demo steps and actions (UI ↔ state)

Module: `src/demo/state/reducer.ts`, `src/demo/state/steps.ts`.

## Steps

| # | id | chapter | persona | Next is enabled when |
|---|----|---------|---------|----------------------|
| 1 | `start` | — | — | always |
| 2 | `interview` | Margaret onboards | margaret | all interview turns shown |
| 3 | `profile` | Margaret onboards | margaret | profile published |
| 4 | `price` | Price | margaret | price confirmed |
| 5 | `briefChat` | Dev's brief | dev | all brief turns shown |
| 6 | `brief` | Dev's brief | dev | brief confirmed |
| 7 | `match` | Match | dev | Margaret ranks first, or a match exists and Dev has already booked Margaret |
| 8 | `proposal` | Book & pay | dev | the sent proposal still passes validation, or Margaret has already accepted it |
| 9 | `accept` | Book & pay | margaret | proposal accepted |
| 10 | `session` | Book & pay | both | session marked held |
| 11 | `debrief` | Debrief | margaret | all debrief turns shown |
| 12 | `workflow` | Debrief | margaret | workflow approved |
| 13 | `engine` | Engine | margaret | (last step) |

Chapters, in order: Margaret onboards → Price → Dev's brief → Match → Book & pay → Debrief → Engine.
`jumpTo(chapter)` lands on the chapter's first step.

## Actions

```ts
type DemoAction =
  // presenter navigation
  | { type: "next" }                     // no-op unless Next is enabled
  | { type: "back" }                     // to previous step; state of later steps is kept
  | { type: "restart" }                  // initial state, step 1
  | { type: "jumpTo"; chapter: Chapter } // replays scripted defaults for earlier steps
  // conversations
  | { type: "showNextTurn" }
  // Margaret (human decisions)
  | { type: "replyToAgent"; replyId: string }       // picks a scripted suggested reply; applies its effect
  | { type: "editCompetency"; id: string; label: string } // typed alternative
  | { type: "removeCompetency"; id: string }          // typed alternative
  | { type: "redoInterview" }            // rejects draft: back to step 2, turns reset
  | { type: "publishProfile" }
  | { type: "setPrice"; range: PriceRange }  // stores draft; invalid → error message
  | { type: "confirmPrice" }
  | { type: "acceptProposal" }
  | { type: "declineProposal" }
  | { type: "markSessionHeld" }
  | { type: "approveWorkflow" }
  // Dev (human decisions)
  | { type: "editBrief"; patch: Partial<Pick<Brief, "problem" | "units" | "budget">> }
  | { type: "confirmBrief" }             // rejected if invalid or restricted advice
  | { type: "setProposalUnits"; units: number }    // 1–4 (15–60 minutes)
  | { type: "setProposalPrice"; pricePerUnit: number }
  | { type: "sendProposal" };            // requires Margaret as the top match and a price in the overlap
```

## Invariants (tested)

1. Only `publishProfile`, `confirmPrice`, `confirmBrief`, `sendProposal`, `acceptProposal`,
   `markSessionHeld` and `approveWorkflow` can grant their respective approvals. Navigation
   with `next` and `back` preserves them. `jumpTo` replays only the steps before the target chapter.
2. `publishProfile` fails (no-op + message) if fewer than 3 competencies remain or any label is
   empty.
3. `confirmPrice` fails if the range is invalid.
4. `confirmBrief` fails on invalid budget, empty problem, or restricted advice.
5. Sending and accepting both require a published profile, a confirmed price and brief,
   Margaret as the top match by expert ID, a supported length and a whole-dollar price
   in the shared range. If another expert ranks first, show the actual match and explain
   how to edit the brief or replay the sample with `Book & pay`.
   Only a sent proposal can be accepted. Declining clears the send and returns to step 8
   with a message for Dev. No payment is held on decline.
6. Any change to Margaret's competencies after publishing sets `published = false` (back to
   draft); any price change after `confirmPrice` clears the confirmed price. Either way she is not
   matchable until she publishes/confirms again, and the match is recomputed.
7. Suggested replies are the primary way Margaret changes her profile and price; each reply's
   effect equals the equivalent typed action (`editCompetency`, `removeCompetency`, `setPrice`).
8. `restart` from any step returns a state deep-equal to the initial state.
9. `jumpTo(c)` produces the same state as clicking through the happy path to chapter `c`.
10. Editing the proposal, changing the profile, applying a price, redoing the interview
    or editing the brief clears a pending send. Dev must send again, even if the new range
    still contains the old price.
11. After acceptance, steps 8 and 9 show the booked terms and original problem. Earlier
    edits cannot change an accepted session, release its payment or create another hold.
    If a revised brief matches another expert, Next still leads to Margaret's original
    receipt. Restart or jump to a chapter to replay the booking.
