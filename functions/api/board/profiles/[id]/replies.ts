import {
  type FunctionContext,
  dbOrUnavailable,
  ensureBoardSchema,
  json,
  parseAndValidateReply,
  readJsonBody,
  validationErrorJson,
} from "../../_shared";

export async function onRequestPost(context: FunctionContext<{ readonly id: string }>): Promise<Response> {
  const db = dbOrUnavailable(context.env);
  if (db instanceof Response) return db;
  const profileId = context.params.id?.trim() ?? "";
  if (profileId === "") return json({ error: "not-found" }, 404);

  const body = await readJsonBody(context.request);
  if (body === null) return json({ error: "invalid-reply" }, 400);

  const valid = parseAndValidateReply(body);
  if (!valid.ok) return validationErrorJson(valid);

  try {
    await ensureBoardSchema(db);
    const profile = await db
      .prepare("SELECT id FROM board_profiles WHERE id = ?1")
      .bind(profileId)
      .first<{ id: string }>();
    if (profile === null) return json({ error: "not-found" }, 404);

    const id = crypto.randomUUID();
    const createdAt = (context.env.now?.() ?? new Date()).toISOString();
    await db
      .prepare(
        `INSERT INTO board_replies (id, profile_id, author_name, message, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5)`,
      )
      .bind(id, profileId, valid.value.authorName, valid.value.message, createdAt)
      .run();

    return json(
      {
        reply: {
          id,
          profileId,
          authorName: valid.value.authorName,
          message: valid.value.message,
          createdAt,
        },
      },
      201,
    );
  } catch {
    return json({ error: "unavailable" }, 503);
  }
}
