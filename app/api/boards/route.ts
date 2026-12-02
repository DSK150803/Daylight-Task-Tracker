import { env } from "cloudflare:workers";

export const runtime = "edge";

const headers = { "Content-Type": "application/json", "Cache-Control": "no-store" };
const reply = (body: unknown, status = 200) => Response.json(body, { status, headers });
export async function POST(request: Request) {
  if (!env.DB) return reply({ error: "Storage is unavailable." }, 503);
  const bodyText = await request.text();
  if (bodyText.length > 200_000) return reply({ error: "List is too large." }, 413);
  let body: { data?: unknown };
  try { body = JSON.parse(bodyText); } catch { return reply({ error: "Invalid request." }, 400); }
  if (!validData(body.data)) return reply({ error: "Invalid list data." }, 400);
  const id = crypto.randomUUID();
  await env.DB.prepare("INSERT INTO boards (id, content, updated_at) VALUES (?, ?, ?)")
    .bind(id, JSON.stringify(body.data), new Date().toISOString()).run();
  return reply({ id }, 201);
}

export function validData(value: unknown): value is { tasks: unknown[]; categories?: unknown[]; notes: Record<string, string> } {
  if (!value || typeof value !== "object") return false;
  const data = value as Record<string, unknown>;
  if (!Array.isArray(data.tasks) || data.tasks.length > 2000 || !data.notes || typeof data.notes !== "object" || Array.isArray(data.notes)) return false;
  if (data.categories !== undefined && (!Array.isArray(data.categories) || data.categories.length > 200 || !data.categories.every(c => {
    if (!c || typeof c !== "object") return false;
    const category = c as Record<string, unknown>;
    return typeof category.id === "string" && category.id.length <= 100 && typeof category.name === "string" && category.name.length <= 70 &&
      (category.parentId === null || category.parentId === undefined || typeof category.parentId === "string");
  }))) return false;
  if (Object.keys(data.notes).length > 2000 || !Object.values(data.notes).every(v => typeof v === "string" && v.length <= 20000)) return false;
  return data.tasks.every(t => {
    if (!t || typeof t !== "object") return false;
    const task = t as Record<string, unknown>;
    return typeof task.id === "string" && task.id.length <= 100 && typeof task.title === "string" && task.title.length <= 180 &&
      typeof task.plannedDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(task.plannedDate) &&
      typeof task.addedAt === "string" && !Number.isNaN(Date.parse(task.addedAt)) &&
      (task.completedAt === null || (typeof task.completedAt === "string" && !Number.isNaN(Date.parse(task.completedAt)))) &&
      (task.completedUnknownDate === undefined || typeof task.completedUnknownDate === "boolean") &&
      (task.priority === undefined || task.priority === "high" || task.priority === "medium" || task.priority === "low") &&
      (task.categoryId === null || task.categoryId === undefined || typeof task.categoryId === "string") &&
      (task.dueDate === null || task.dueDate === undefined || (typeof task.dueDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(task.dueDate))) &&
      (task.description === undefined || (typeof task.description === "string" && task.description.length <= 20000));
  });
}
