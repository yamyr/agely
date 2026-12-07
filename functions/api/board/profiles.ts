import { hashToken, matchesBoardQuery } from "../../../src/product/model/boardValidation";
import {
  type FunctionContext,
  type ProfileRow,
  dbOrUnavailable,
  ensureBoardSchema,
  json,
  parseAndValidateProfile,
  readJsonBody,
  rowToProfile,
  validationErrorJson,
} from "./_shared";

export async function onRequestGet(context: FunctionContext): Promise<Response> {
  const db = dbOrUnavailable(context.env);
  if (db instanceof Response) return db;

  const url = new URL(context.request.url);
  const tag = url.searchParams.get("tag") ?? undefined;
  const search = url.searchParams.get("search") ?? undefined;

  try {
    await ensureBoardSchema(db);
    const { results } = await db
      .prepare(
        `SELECT p.id, p.name, p.headline, p.summary, p.years_experience, p.location,
                p.skills_json, p.contact_note, p.created_at, p.updated_at,
                COUNT(r.id) AS reply_count
         FROM board_profiles p
         LEFT JOIN board_replies r ON r.profile_id = p.id
         GROUP BY p.id
         ORDER BY p.created_at DESC, p.rowid DESC`,
      )
      .all<ProfileRow>();

    const profiles = results
      .map(rowToProfile)
      .filter((profile) => matchesBoardQuery(profile, { tag, search }));

    return json({ profiles });
  } catch {
    return json({ error: "unavailable" }, 503);
  }
}

export async function onRequestPost(context: FunctionContext): Promise<Response> {
  const db = dbOrUnavailable(context.env);
  if (db instanceof Response) return db;

  const body = await readJsonBody(context.request);
  if (body === null) return json({ error: "invalid-profile" }, 400);

  const valid = parseAndValidateProfile(body);
  if (!valid.ok) return validationErrorJson(valid);

  const id = crypto.randomUUID();
  const manageToken = `${crypto.randomUUID()}-${crypto.randomUUID()}`;
  const manageTokenHash = await hashToken(manageToken);
  const timestamp = (context.env.now?.() ?? new Date()).toISOString();
  const v = valid.value;

  try {
    await ensureBoardSchema(db);
    await db
      .prepare(
        `INSERT INTO board_profiles (
           id, name, headline, summary, years_experience, location,
           skills_json, contact_note, manage_token_hash, created_at, updated_at
         ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)`,
      )
      .bind(
        id,
        v.name,
        v.headline,
        v.summary,
        v.yearsExperience,
        v.location,
        JSON.stringify(v.skills),
        v.contactNote,
        manageTokenHash,
        timestamp,
        timestamp,
      )
      .run();

    return json(
      {
        profile: {
          id,
          ...v,
          createdAt: timestamp,
          updatedAt: timestamp,
          replyCount: 0,
          selfDeclared: true,
        },
        manageToken,
      },
      201,
    );
  } catch {
    return json({ error: "unavailable" }, 503);
  }
}
