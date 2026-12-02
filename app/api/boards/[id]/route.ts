import { env } from "cloudflare:workers";
import { validData } from "../route";

export const runtime = "edge";

const headers = { "Content-Type": "application/json", "Cache-Control": "no-store" };
const reply = (body: unknown, status = 200) => Response.json(body, { status, headers });
const DEFAULT_BOARD_ID = "294dfebe-b3ba-4cea-bbc2-76f2830c9dd5";
const EMPTY_BOARD = JSON.stringify({ tasks: [], categories: [], notes: {} });

async function ensureDefaultBoard(id: string) {
  if (id !== DEFAULT_BOARD_ID) return;
  await env.DB!.prepare("INSERT OR IGNORE INTO boards (id, content, updated_at) VALUES (?, ?, ?)")
    .bind(id, EMPTY_BOARD, new Date().toISOString()).run();
}

type Task = { id: string; completedAt: string | null; completedUnknownDate?: boolean; [key: string]: unknown };
type Category = { id: string; [key: string]: unknown };
type BoardData = { tasks: Task[]; categories: Category[]; notes: Record<string, string> };

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  if (!env.DB) return reply({ error: "Storage is unavailable." }, 503);
  const { id } = await context.params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return reply({ error: "List not found." }, 404);
  await ensureDefaultBoard(id);
  const board = await env.DB.prepare("SELECT content, updated_at FROM boards WHERE id = ?").bind(id).first<{ content: string; updated_at: string }>();
  if (!board) return reply({ error: "List not found." }, 404);
  return reply({ data: JSON.parse(board.content), updatedAt: board.updated_at });
}

export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!env.DB) return reply({ error: "Storage is unavailable." }, 503);
  const { id } = await context.params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return reply({ error: "List not found." }, 404);
  const bodyText = await request.text();
  if (bodyText.length > 200_000) return reply({ error: "List is too large." }, 413);
  let data: unknown;
  try { data = JSON.parse(bodyText); } catch { return reply({ error: "Invalid request." }, 400); }
  if (!validData(data)) return reply({ error: "Invalid list data." }, 400);
  await ensureDefaultBoard(id);
  const board = await env.DB.prepare("SELECT id FROM boards WHERE id = ?").bind(id).first<{ id: string }>();
  if (!board) return reply({ error: "List not found." }, 404);
  const updatedAt = new Date().toISOString();
  await env.DB.prepare("UPDATE boards SET content = ?, updated_at = ? WHERE id = ?").bind(JSON.stringify(data), updatedAt, id).run();
  return reply({ updatedAt });
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!env.DB) return reply({ error: "Storage is unavailable." }, 503);
  const { id } = await context.params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return reply({ error: "List not found." }, 404);
  await ensureDefaultBoard(id);
  const bodyText = await request.text();
  if (bodyText.length > 200_000) return reply({ error: "Request is too large." }, 413);
  let operation: Record<string, unknown>;
  try { operation = JSON.parse(bodyText); } catch { return reply({ error: "Invalid request." }, 400); }
  if (!operation || typeof operation !== "object" || Array.isArray(operation)) return reply({ error: "Invalid request." }, 400);

  for (let attempt = 0; attempt < 5; attempt++) {
    const board = await env.DB.prepare("SELECT content FROM boards WHERE id = ?").bind(id).first<{ content: string }>();
    if (!board) return reply({ error: "List not found." }, 404);
    const data = JSON.parse(board.content) as BoardData;
    if (!Array.isArray(data.categories)) data.categories = [];
    if (!data.notes || typeof data.notes !== "object" || Array.isArray(data.notes)) data.notes = {};
    const task = typeof operation.taskId === "string" ? data.tasks.find(item => item.id === operation.taskId) : undefined;

    switch (operation.type) {
      case "addTask":
        if (!operation.task || typeof operation.task !== "object" || Array.isArray(operation.task)) return reply({ error: "Invalid task." }, 400);
        if (!data.tasks.some(item => item.id === (operation.task as Task).id)) data.tasks.push(operation.task as Task);
        break;
      case "addCategory":
        if (!operation.category || typeof operation.category !== "object" || Array.isArray(operation.category)) return reply({ error: "Invalid category." }, 400);
        if (!data.categories.some(item => item.id === (operation.category as Category).id)) data.categories.push(operation.category as Category);
        break;
      case "setTaskCompletion":
        if (!task || (operation.completedAt !== null && (typeof operation.completedAt !== "string" || Number.isNaN(Date.parse(operation.completedAt))))) return reply({ error: "Invalid completion update." }, 400);
        task.completedAt = operation.completedAt;
        task.completedUnknownDate = false;
        break;
      case "setTaskPriority":
        if (!task || (operation.priority !== "high" && operation.priority !== "medium" && operation.priority !== "low")) return reply({ error: "Invalid priority update." }, 400);
        task.priority = operation.priority;
        break;
      case "updateTask": {
        const changes = operation.changes;
        if (!task || !changes || typeof changes !== "object" || Array.isArray(changes)) return reply({ error: "Invalid task update." }, 400);
        const edit = changes as Record<string, unknown>;
        if (typeof edit.title !== "string" || !edit.title.trim() || edit.title.length > 180 ||
            typeof edit.description !== "string" || edit.description.length > 20000 ||
            typeof edit.plannedDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(edit.plannedDate) ||
            (edit.dueDate !== null && (typeof edit.dueDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(edit.dueDate))) ||
            (edit.categoryId !== null && (typeof edit.categoryId !== "string" || !data.categories.some(category => category.id === edit.categoryId))) ||
            (edit.priority !== "high" && edit.priority !== "medium" && edit.priority !== "low") ||
            (edit.completedAt !== null && (typeof edit.completedAt !== "string" || Number.isNaN(Date.parse(edit.completedAt)))) ||
            typeof edit.completedUnknownDate !== "boolean" ||
            (edit.completedAt !== null && edit.completedUnknownDate)) return reply({ error: "Invalid task update." }, 400);
        task.title = edit.title.trim();
        task.description = edit.description;
        task.plannedDate = edit.plannedDate;
        task.dueDate = edit.dueDate;
        task.categoryId = edit.categoryId;
        task.priority = edit.priority;
        task.completedAt = edit.completedAt as string | null;
        task.completedUnknownDate = edit.completedUnknownDate as boolean;
        break;
      }
      case "deleteTask":
        data.tasks = data.tasks.filter(item => item.id !== operation.taskId);
        break;
      case "setNote": {
        if (typeof operation.day !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(operation.day) ||
            typeof operation.value !== "string" || operation.value.length > 20000) return reply({ error: "Invalid note." }, 400);
        if (operation.value.trim()) data.notes[operation.day] = operation.value;
        else delete data.notes[operation.day];
        break;
      }
      case "import":
        if (!Array.isArray(operation.tasks) || !Array.isArray(operation.categories)) return reply({ error: "Invalid import." }, 400);
        if (!validData({ tasks: operation.tasks, categories: operation.categories, notes: operation.notes ?? {} })) return reply({ error: "Invalid import." }, 400);
        data.categories.push(...(operation.categories as Category[]).filter(item => !data.categories.some(existing => existing.id === item.id)));
        data.tasks.push(...(operation.tasks as Task[]).filter(item => !data.tasks.some(existing => existing.id === item.id)));
        for (const [day, value] of Object.entries(operation.notes as Record<string, string> ?? {})) {
          if (/^\d{4}-\d{2}-\d{2}$/.test(day) && !Object.hasOwn(data.notes, day)) data.notes[day] = value;
        }
        break;
      default:
        return reply({ error: "Unknown operation." }, 400);
    }
    if (!validData(data)) return reply({ error: "Invalid list data." }, 400);
    const nextContent = JSON.stringify(data);
    const updatedAt = new Date().toISOString();
    const result = await env.DB.prepare("UPDATE boards SET content = ?, updated_at = ? WHERE id = ? AND content = ?")
      .bind(nextContent, updatedAt, id, board.content).run();
    if (result.meta.changes === 1) return reply({ data, updatedAt });
  }
  return reply({ error: "List changed while saving. Please try again." }, 409);
}
