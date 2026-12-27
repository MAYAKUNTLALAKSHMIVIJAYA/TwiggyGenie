import type { ChatMessageDTO, ConversationDTO, ToolTraceEvent } from '@twiggy/shared';
import { getDb, newId } from '../db/client.js';
import { AppError } from '../utils/errors.js';

interface ConversationRow {
  id: string;
  userId: string;
  title: string;
  createdAt: string | Date;
  updatedAt: string | Date;
}

interface MessageRow {
  id: string;
  conversationId: string;
  role: string;
  content: string;
  toolTraces: ToolTraceEvent[] | null;
  createdAt: string | Date;
}

function mapConversation(row: ConversationRow): ConversationDTO {
  return {
    id: row.id,
    userId: row.userId,
    title: row.title,
    createdAt: row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt),
    updatedAt: row.updatedAt instanceof Date ? row.updatedAt.toISOString() : String(row.updatedAt),
  };
}

function mapMessage(row: MessageRow): ChatMessageDTO {
  return {
    id: row.id,
    conversationId: row.conversationId,
    role: row.role as 'user' | 'assistant' | 'system',
    content: row.content,
    toolTraces: Array.isArray(row.toolTraces) ? row.toolTraces : undefined,
    createdAt: row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt),
  };
}

export async function createConversation(userId: string, title = 'New Conversation'): Promise<ConversationDTO> {
  const db = await getDb();
  const id = newId('conv');
  const res = await db.query<ConversationRow>(
    `INSERT INTO "Conversation" ("id","userId","title") VALUES ($1,$2,$3) RETURNING *`,
    [id, userId, title.slice(0, 80)]
  );
  return mapConversation(res.rows[0]);
}

export async function listConversations(userId: string): Promise<ConversationDTO[]> {
  const db = await getDb();
  const res = await db.query<ConversationRow>(
    `SELECT * FROM "Conversation" WHERE "userId" = $1 ORDER BY "updatedAt" DESC LIMIT 40`,
    [userId]
  );
  return res.rows.map(mapConversation);
}

export async function getConversationWithMessages(
  userId: string,
  conversationId: string
): Promise<ConversationDTO> {
  const db = await getDb();
  const res = await db.query<ConversationRow>(
    `SELECT * FROM "Conversation" WHERE "id" = $1`,
    [conversationId]
  );
  const row = res.rows[0];
  if (!row) throw AppError.notFound('Conversation not found.');
  if (row.userId !== userId) throw AppError.forbidden('Access denied to this conversation.');

  const msgRes = await db.query<MessageRow>(
    `SELECT * FROM "Message" WHERE "conversationId" = $1 ORDER BY "createdAt" ASC`,
    [conversationId]
  );
  return {
    ...mapConversation(row),
    messages: msgRes.rows.map(mapMessage),
  };
}

export async function appendMessage(
  conversationId: string,
  role: 'user' | 'assistant' | 'system',
  content: string,
  toolTraces?: ToolTraceEvent[]
): Promise<ChatMessageDTO> {
  const db = await getDb();
  const id = newId('msg');
  const res = await db.query<MessageRow>(
    `INSERT INTO "Message" ("id","conversationId","role","content","toolTraces")
     VALUES ($1,$2,$3,$4,$5::jsonb)
     RETURNING *`,
    [id, conversationId, role, content, toolTraces ? JSON.stringify(toolTraces) : null]
  );
  await db.query(
    `UPDATE "Conversation" SET "updatedAt" = NOW() WHERE "id" = $1`,
    [conversationId]
  );
  return mapMessage(res.rows[0]);
}

export async function updateConversationTitle(conversationId: string, title: string): Promise<void> {
  const db = await getDb();
  const clean = title.trim().slice(0, 60) || 'New Conversation';
  await db.query(`UPDATE "Conversation" SET "title" = $1 WHERE "id" = $2`, [clean, conversationId]);
}
