import { type FunctionContext, json } from "./_shared";

export async function onRequestGet(context: FunctionContext): Promise<Response> {
  const db = context.env.DB;
  if (db === undefined) {
    return json({ connected: false, reason: "no-database" });
  }
  try {
    await db.prepare("SELECT 1 AS ok").first();
    return json({ connected: true });
  } catch {
    return json({ connected: false, reason: "unavailable" });
  }
}
