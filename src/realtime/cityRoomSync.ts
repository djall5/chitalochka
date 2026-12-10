import type { CityAction, CitySnapshot } from '../city/cityModel';

export type CityRoomWorld = { studentId: string; snapshot: CitySnapshot };
type Message = { kind: 'request'; id: string; command: 'open' | 'close' | 'read' | 'action'; action?: CityAction }
  | { kind: 'state'; revision: number; open: boolean; world: CityRoomWorld | null }
  | { kind: 'result'; id: string; world?: CityRoomWorld; error?: string };
type Options = {
  role: 'teacher' | 'student' | null;
  send: (message: Message) => void;
  read: (action?: CityAction) => Promise<CityRoomWorld>;
  onState: (open: boolean, world: CityRoomWorld | null) => void;
};

/** The teacher serializes all writes; students never need teacher credentials. */
export class CityRoomSync {
  options: Options;
  private queue = Promise.resolve();
  private replies = new Map<string, Extract<Message, { kind: 'result' }>>();
  private pending = new Map<string, { resolve: (world: CityRoomWorld) => void; reject: (error: Error) => void; timer: ReturnType<typeof setTimeout> }>();
  private revision = 0;
  private seenRevision = -1;
  private opened = false;
  private world: CityRoomWorld | null = null;
  constructor(options: Options) { this.options = options; }

  broadcast() {
    if (this.options.role === 'teacher') this.options.send({ kind: 'state', revision: ++this.revision, open: this.opened, world: this.world });
  }

  request(command: 'open' | 'close' | 'read' | 'action', action?: CityAction): Promise<CityRoomWorld> {
    const id = crypto.randomUUID();
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { this.pending.delete(id); reject(new Error('Учитель не ответил. Проверьте связь с комнатой и обновите город.')); }, 20000);
      this.pending.set(id, { resolve, reject, timer });
      const message: Message = { kind: 'request', id, command, action };
      if (this.options.role === 'teacher') this.receive(message, 'student');
      else this.options.send(message);
    });
  }

  receive(input: unknown, sender: 'teacher' | 'student') {
    const message = input as Message;
    if (!message || typeof message !== 'object') return;
    if (message.kind === 'state' && sender === 'teacher' && this.options.role === 'student') {
      if (!Number.isSafeInteger(message.revision) || message.revision <= this.seenRevision) return;
      this.seenRevision = message.revision;
      this.world = message.world; this.opened = message.open;
      this.options.onState(message.open, message.world);
    } else if (message.kind === 'result' && sender === 'teacher') {
      const pending = this.pending.get(message.id);
      if (!pending) return;
      clearTimeout(pending.timer); this.pending.delete(message.id);
      if (message.error || !message.world) pending.reject(new Error(message.error || 'Город недоступен.'));
      else pending.resolve(message.world);
    } else if (message.kind === 'request' && sender === 'student' && this.options.role === 'teacher' && typeof message.id === 'string') {
      this.queue = this.queue.then(async () => {
        const cached = this.replies.get(message.id);
        if (cached) { this.deliver(cached); return; }
        let reply: Extract<Message, { kind: 'result' }>;
        try {
          if (!['open', 'close', 'read', 'action'].includes(message.command)) throw new Error('Неизвестное действие.');
          if (message.command === 'action' && (!this.opened || !message.action)) throw new Error('Сначала откройте город вместе с учителем.');
          if (message.command !== 'close') this.world = await this.options.read(message.command === 'action' ? message.action : undefined);
          if (message.command === 'open') this.opened = true;
          if (message.command === 'close') this.opened = false;
          this.options.onState(this.opened, this.world);
          this.broadcast();
          reply = { kind: 'result', id: message.id, ...(this.world ? { world: this.world } : {}) };
        } catch (error) {
          reply = { kind: 'result', id: message.id, error: error instanceof Error ? error.message : 'Не удалось сохранить город.' };
        }
        this.replies.set(message.id, reply);
        if (this.replies.size > 500) this.replies.delete(this.replies.keys().next().value!);
        this.deliver(reply);
      });
    }
  }

  private deliver(reply: Extract<Message, { kind: 'result' }>) {
    this.receive(reply, 'teacher');
    this.options.send(reply);
  }

  dispose() {
    for (const pending of this.pending.values()) { clearTimeout(pending.timer); pending.reject(new Error('Связь с комнатой завершена.')); }
    this.pending.clear();
    this.seenRevision = -1;
    this.opened = false; this.world = null; this.replies.clear();
  }
}
