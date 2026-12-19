import { randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import type { AssistantMessage, Conversation, MessageStatus } from '../shared/assistant';
import type { Provider } from '../shared/providers';
import { SettingsStore } from './settings-store';

type MessageRow = Omit<AssistantMessage, 'hasImage'> & { hasImage: number };
const MESSAGE_COLUMNS = 'id, conversation_id AS conversationId, role, text, status, error, has_image AS hasImage';
const SELECTED_KEY = 'assistant.selected-conversation';

export class Conversations {
  private readonly settings: SettingsStore;

  constructor(private readonly database: DatabaseSync) {
    this.settings = new SettingsStore(database);
  }

  restoreInterrupted(): void {
    this.database.prepare("UPDATE messages SET status = 'interrupted', error = ? WHERE status = 'streaming'")
      .run('The previous session ended before this reply finished.');
  }

  selected(): string | undefined {
    const id = this.settings.get(SELECTED_KEY);
    return id && this.get(id) ? id : this.list()[0]?.id;
  }

  select(id: string): void {
    if (this.get(id)) this.settings.set(SELECTED_KEY, id);
  }

  remove(id: string): void {
    this.database.prepare('DELETE FROM conversations WHERE id = ?').run(id);
    if (this.settings.get(SELECTED_KEY) === id) this.settings.set(SELECTED_KEY, this.selected() ?? '');
  }

  create(provider: Provider): Conversation {
    const item = { id: randomUUID(), provider, title: 'New conversation', updatedAt: Date.now() };
    this.database.prepare('INSERT INTO conversations VALUES (?, ?, ?, ?)')
      .run(item.id, item.provider, item.title, item.updatedAt);
    this.select(item.id);
    return item;
  }

  list(): Conversation[] {
    return this.database.prepare(`
      SELECT id, provider, title, updated_at AS updatedAt FROM conversations ORDER BY updated_at DESC, rowid DESC
    `).all() as Conversation[];
  }

  get(id: string): Conversation | undefined {
    return this.database.prepare('SELECT id, provider, title, updated_at AS updatedAt FROM conversations WHERE id = ?')
      .get(id) as Conversation | undefined;
  }

  messages(id: string, limit = 500): AssistantMessage[] {
    const rows = this.database.prepare(`
      SELECT ${MESSAGE_COLUMNS} FROM (
        SELECT rowid AS sequence, id, conversation_id, role, text, status, error, has_image
        FROM messages WHERE conversation_id = ? ORDER BY rowid DESC LIMIT ?
      ) ORDER BY sequence
    `).all(id, limit) as MessageRow[];
    return rows.map((row) => ({ ...row, hasImage: row.hasImage === 1 }));
  }

  beginTurn(id: string, prompt: string, hasImage = false): { user: AssistantMessage; reply: AssistantMessage } {
    const user: AssistantMessage = {
      id: randomUUID(), conversationId: id, role: 'user', text: prompt, status: 'complete', error: null, hasImage,
    };
    const reply: AssistantMessage = {
      id: randomUUID(), conversationId: id, role: 'assistant', text: '', status: 'streaming', error: null, hasImage: false,
    };
    this.database.exec('BEGIN IMMEDIATE');
    try {
      this.database.prepare(`
        UPDATE conversations SET updated_at = ?, title = CASE
          WHEN NOT EXISTS (SELECT 1 FROM messages WHERE conversation_id = ?) THEN ? ELSE title END
        WHERE id = ?
      `).run(Date.now(), id, prompt.replace(/\s+/g, ' ').trim().slice(0, 72) || 'Screenshot analysis', id);
      const insert = this.database.prepare('INSERT INTO messages VALUES (?, ?, ?, ?, ?, NULL, ?)');
      insert.run(user.id, id, user.role, user.status, user.text, Number(user.hasImage));
      insert.run(reply.id, id, reply.role, reply.status, '', 0);
      this.database.exec('COMMIT');
      return { user, reply };
    } catch (error) {
      this.database.exec('ROLLBACK');
      throw error;
    }
  }

  saveReply(id: string, text: string, status: MessageStatus, error: string | null = null): void {
    this.database.prepare("UPDATE messages SET text = ?, status = ?, error = ? WHERE id = ? AND role = 'assistant'")
      .run(text, status, error, id);
  }

  retryLast(id: string): AssistantMessage | undefined {
    const [user, reply] = this.messages(id, 2);
    if (user?.role !== 'user' || user.hasImage || reply?.role !== 'assistant'
      || !['failed', 'cancelled', 'interrupted'].includes(reply.status)) return;
    this.saveReply(reply.id, '', 'streaming');
    return { ...reply, status: 'streaming', text: '', error: null };
  }
}
