# Contracts: Board Port and HTTP API (`009-free-message-board`)

## 1. `BoardPort` (`src/product/ports/board.ts`)

Both `StandInBoard` (`src/product/standins/board.ts`) and `ApiBoard` (`src/product/adapters/apiBoard.ts`) implement `BoardPort` and must pass `boardContract` (`src/product/ports/contract/board.ts`).

### Methods

- `status(): ServiceStatus`
  - Returns `{ service: "board", connected: boolean, label: string }`.
- `listProfiles(query?: { tag?: string; search?: string }): Promise<Result<BoardProfile[], "unavailable">>`
  - Lists published profiles ordered newest-first (`createdAt DESC`).
  - Filters by `tag` (matching any skill tag) and case-insensitive substring `search` across `name`, `headline`, `summary`, `location`, and skill labels/descriptions.
- `getProfile(id: string): Promise<Result<BoardProfileThread | null, "unavailable">>`
  - Returns `{ profile, replies }` with replies ordered chronologically (`createdAt ASC`), or `null` when absent.
- `createProfile(input: CreateBoardProfileInput): Promise<Result<CreatedBoardProfile, BoardWriteError>>`
  - Validates inputs and restricted-advice guard.
  - Stores hashed `manageToken` and returns `{ profile, manageToken }`.
- `updateProfile(id: string, input: UpdateBoardProfileInput, manageToken: string): Promise<Result<BoardProfile, BoardWriteError | "unauthorized" | "not-found">>`
  - Verifies `manageToken` matches stored hash; validates inputs and restricted-advice guard; updates `updatedAt`.
- `deleteProfile(id: string, manageToken: string): Promise<Result<null, "unauthorized" | "not-found" | "unavailable">>`
  - Verifies `manageToken` matches stored hash; removes profile and all associated replies.
- `addReply(profileId: string, input: CreateReplyInput): Promise<Result<BoardReply, BoardReplyError>>`
  - Verifies profile exists (`"not-found"` if absent), validates inputs and restricted-advice guard, stores and returns `BoardReply`.

## 2. Cloudflare Pages Functions HTTP API (`/api/board/*`)

All responses use `Content-Type: application/json; charset=utf-8` and `Cache-Control: no-store`.

### `GET /api/board/status`
- Always returns HTTP `200`:
  - `{ "connected": true }` when `env.DB` is bound (and schema query succeeds)
  - `{ "connected": false, "reason": "no-database" }` when `env.DB` is missing/unavailable

### `GET /api/board/profiles`
- Optional query params: `tag`, `search`.
- `200 { "profiles": BoardProfile[] }`
- `503 { "error": "unavailable" }` if `env.DB` is missing.

### `POST /api/board/profiles`
- Request JSON: `CreateBoardProfileInput`
- `201 { "profile": BoardProfile, "manageToken": string }`
- `400 { "error": "invalid-profile" | "restricted-advice", "category"?: AdviceCategory }`
- `503 { "error": "unavailable" }` if `env.DB` is missing.

### `GET /api/board/profiles/:id`
- `200 { "profile": BoardProfile, "replies": BoardReply[] }`
- `404 { "error": "not-found" }`
- `503 { "error": "unavailable" }` if `env.DB` is missing.

### `PATCH /api/board/profiles/:id`
- Headers: `X-Manage-Token: <token>`
- Request JSON: `UpdateBoardProfileInput`
- `200 { "profile": BoardProfile }`
- `400 { "error": "invalid-profile" | "restricted-advice", "category"?: AdviceCategory }`
- `401 { "error": "unauthorized" }` when token missing/mismatch
- `404 { "error": "not-found" }`

### `DELETE /api/board/profiles/:id`
- Headers: `X-Manage-Token: <token>`
- `200 { "ok": true }`
- `401 { "error": "unauthorized" }`
- `404 { "error": "not-found" }`

### `POST /api/board/profiles/:id/replies`
- Request JSON: `CreateReplyInput` (`{ authorName, message }`)
- `201 { "reply": BoardReply }`
- `400 { "error": "invalid-reply" | "restricted-advice", "category"?: AdviceCategory }`
- `404 { "error": "not-found" }`

## 3. Hash Routes (`src/product/routes.ts`)

| Hash | Route name | Purpose |
| --- | --- | --- |
| `#/app` | `board` | Public message board list, topic/keyword filter, CTA to share a profile |
| `#/app/post` | `post` | Guided interview (name + suggested/typed answers) -> drafts to review |
| `#/app/review` | `review` | Review & edit drafted profile + explicit `"Post my profile to the board"` |
| `#/app/profile/:id` | `profile` | Full profile view, public replies thread, reply form, same-browser edit/remove |
| `#/app/edit/:id` | `edit` | Edit posted profile using browser-held `manageToken` |

Unknown `#/app/*` hashes redirect to `#/app`.
