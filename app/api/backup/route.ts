import { env } from "cloudflare:workers";

export const runtime = "edge";

const BOARD_ID = "294dfebe-b3ba-4cea-bbc2-76f2830c9dd5";
const headers = { "Cache-Control": "no-store" };
const reply = (body: unknown, status = 200) => Response.json(body, { status, headers });

export async function GET() {
  if (!env.DB) return reply({ error: "Storage is unavailable." }, 503);
  const board = await env.DB.prepare("SELECT content, updated_at FROM boards WHERE id = ?")
    .bind(BOARD_ID).first<{ content: string; updated_at: string }>();
  if (!board) return reply({ error: "Task list not found." }, 404);
  return reply({ data: JSON.parse(board.content), updatedAt: board.updated_at });
}
