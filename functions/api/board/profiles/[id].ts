import {
  type FunctionContext,
  type ReplyRow,
  authorizeProfileManage,
  dbOrUnavailable,
  ensureBoardSchema,
  fetchProfileRow,
  json,
  parseAndValidateProfile,
  readJsonBody,
  rowToProfile,
  rowToReply,
  validationErrorJson,
} from "../_shared";

export async function onRequestGet(context: FunctionContext<{ readonly id: string }>): Promise<Response> {
  const db = dbOrUnavailable(context.env);
  if (db instanceof Response) return db;
  const id = context.params.id?.trim() ?? "";
  if (id === "") return json({ error: "not-found" }, 404);

  try {
    await ensureBoardSchema(db);
    const row = await fetchProfileRow(db, id);
    if (row === null) return json({ error: "not-found" }, 404);

    const { results } = await db
      .prepare(
        `SELECT id, profile_id, author_name, message, created_at
         FROM board_replies
         WHERE profile_id = ?1
         ORDER BY created_at ASC, rowid ASC`,
      )
      .bind(id)
      .all<ReplyRow>();

    return json({
      profile: rowToProfile(row),
      replies: results.map(rowToReply),
    });
  } catch {
    return json({ error: "unavailable" }, 503);
  }
}

export async function onRequestPatch(context: FunctionContext<{ readonly id: string }>): Promise<Response> {
  const db = dbOrUnavailable(context.env);
  if (db instanceof Response) return db;
  const id = context.params.id?.trim() ?? "";
  if (id === "") return json({ error: "not-found" }, 404);

  try {
    await ensureBoardSchema(db);
    const auth = await authorizeProfileManage(db, id, context.request);
    if (!auth.ok) return auth.response;

    const body = await readJsonBody(context.request);
    if (body === null) return json({ error: "invalid-profile" }, 400);

    const valid = parseAndValidateProfile(body);
    if (!valid.ok) return validationErrorJson(valid);

    const updatedAt = (context.env.now?.() ?? new Date()).toISOString();
    const v = valid.value;
    await db
      .prepare(
        `UPDATE board_profiles
         SET name = ?1, headline = ?2, summary = ?3, years_experience = ?4,
             location = ?5, skills_json = ?6, contact_note = ?7, updated_at = ?8
         WHERE id = ?9`,
      )
      .bind(
        v.name,
        v.headline,
        v.summary,
        v.yearsExperience,
        v.location,
        JSON.stringify(v.skills),
        v.contactNote,
        updatedAt,
        id,
      )
      .run();

    const row = await fetchProfileRow(db, id);
    if (row === null) return json({ error: "not-found" }, 404);
    return json({ profile: rowToProfile(row) });
  } catch {
    return json({ error: "unavailable" }, 503);
  }
}

export async function onRequestDelete(context: FunctionContext<{ readonly id: string }>): Promise<Response> {
  const db = dbOrUnavailable(context.env);
  if (db instanceof Response) return db;
  const id = context.params.id?.trim() ?? "";
  if (id === "") return json({ error: "not-found" }, 404);

  try {
    await ensureBoardSchema(db);
    const auth = await authorizeProfileManage(db, id, context.request);
    if (!auth.ok) return auth.response;

    await db.batch([
      db.prepare("DELETE FROM board_replies WHERE profile_id = ?1").bind(id),
      db.prepare("DELETE FROM board_profiles WHERE id = ?1").bind(id),
    ]);

    return json({ ok: true });
  } catch {
    return json({ error: "unavailable" }, 503);
  }
}
