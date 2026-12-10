import { createClient } from '@supabase/supabase-js';
import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import type { DesertAction } from '../desert/desertModel';

export type RoomRole = 'teacher' | 'student';

export interface ClassroomViewState {
  currentStep: number;
  score: number;
  showCompletion: boolean;
  /** The student completed this step and is waiting for the teacher to continue. */
  studentReadyStep?: number | null;
}

export interface RoomMember {
  id: string;
  role: RoomRole;
  name: string;
}

export interface RoomCursor {
  id: string;
  role: RoomRole;
  name: string;
  x: number;
  y: number;
  clickAt?: number;
}

export interface RoomInteraction {
  role: RoomRole;
  name: string;
  type: 'pointerdown' | 'pointermove' | 'pointerup';
  path: number[];
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  pointerType: string;
  button: number;
  /** The lesson step makes delayed events harmless after the teacher changes games. */
  step?: number;
  /** Stable fallback for buttons when child and teacher DOM layouts differ. */
  controlIndex?: number;
}

export interface RoomGameState {
  role: RoomRole;
  step: number;
  game: string;
  state: unknown;
}

export interface LessonRoomCallbacks {
  onProgress?: (score: number) => void;
  onStep?: (step: number) => void;
  onView?: (view: ClassroomViewState) => void;
  onMembers?: (members: RoomMember[]) => void;
  onCursor?: (cursor: RoomCursor | null) => void;
  onInteraction?: (interaction: RoomInteraction) => void;
  onGameState?: (state: RoomGameState) => void;
  onAction?: (action: { role: RoomRole; name: string; label: string }) => void;
  onClosed?: () => void;
  onDesertAction?: (action: DesertAction) => void;
  onStatus?: (status: 'connecting' | 'connected' | 'disconnected' | 'error', message?: string) => void;
}

const ROOM_ID_PATTERN = /^[a-f0-9-]{16,64}$/i;

function makeClient(): SupabaseClient | null {
  const url = import.meta.env.VITE_SUPABASE_URL;
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  return url && key ? createClient(url, key, {
    // Room presence uses the public channel, independently of teacher sign-in.
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'lesson-room-realtime' },
  }) : null;
}

export class LessonRoom {
  private client: SupabaseClient | null;
  constructor(client: SupabaseClient | null = makeClient()) { this.client = client; }
  private latestView: ClassroomViewState | null = null;
  private channel: RealtimeChannel | null = null;
  private member: RoomMember | null = null;
  private callbacks: LessonRoomCallbacks = {};
  private broadcastTimer = 0;
  private interactionTimer = 0;
  private gameStateTimer = 0;

  setCallbacks(callbacks: LessonRoomCallbacks) {
    this.callbacks = callbacks;
  }

  get configured() {
    return Boolean(this.client);
  }

  async host(roomId: string, name: string) {
    if (!ROOM_ID_PATTERN.test(roomId)) throw new Error('Некорректный идентификатор комнаты.');
    await this.connect(roomId, 'teacher', name);
    return roomId;
  }

  async join(roomId: string, name: string) {
    if (!ROOM_ID_PATTERN.test(roomId)) throw new Error('Ссылка на комнату недействительна.');
    await this.connect(roomId, 'student', name);
    return roomId;
  }

  private async connect(roomId: string, role: RoomRole, name: string) {
    if (!this.client) throw new Error('Сначала подключите Supabase: заполните VITE_SUPABASE_URL и VITE_SUPABASE_PUBLISHABLE_KEY.');
    await this.leave();
    this.callbacks.onStatus?.('connecting');
    this.member = { id: crypto.randomUUID(), role, name: name.trim() || (role === 'teacher' ? 'Учитель' : 'Ученик') };
    const channel = this.client.channel(`lesson-room:${roomId}`, {
      config: { broadcast: { self: false }, presence: { key: this.member.id } },
    });
    this.channel = channel;

    channel
      .on('broadcast', { event: 'student-progress' }, ({ payload }) => { if (this.member?.role === 'teacher') this.callbacks.onProgress?.(Number(payload.score) || 0); })
      .on('broadcast', { event: 'student-step' }, () => { /* Only the teacher controls lesson navigation. */ })
      .on('broadcast', { event: 'lesson-view' }, ({ payload }) => { if (this.member?.role === 'student') this.callbacks.onView?.(payload as ClassroomViewState); })
      .on('broadcast', { event: 'cursor' }, ({ payload }) => this.callbacks.onCursor?.(payload as RoomCursor))
      .on('broadcast', { event: 'interaction' }, ({ payload }) => this.callbacks.onInteraction?.(payload as RoomInteraction))
      .on('broadcast', { event: 'game-state' }, ({ payload }) => this.callbacks.onGameState?.(payload as RoomGameState))
      .on('broadcast', { event: 'action' }, ({ payload }) => this.callbacks.onAction?.(payload as { role: RoomRole; name: string; label: string }))
      .on('broadcast', { event: 'room-closed' }, () => this.callbacks.onClosed?.())
      .on('broadcast', { event: 'desert-action' }, ({ payload }) => {
        if (this.member?.role === 'teacher') this.callbacks.onDesertAction?.(payload as DesertAction);
      })
      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState<RoomMember>();
        const members = Object.values(state).flat().map(item => ({ id: item.id, role: item.role, name: item.name }));
        this.callbacks.onMembers?.(members);
        if (this.latestView) this.publishView(this.latestView);
      })
      .subscribe(async status => {
        if (this.channel !== channel) return;
        if (status === 'SUBSCRIBED') {
          this.callbacks.onStatus?.('connected');
          await channel.track(this.member!);
          if (this.channel === channel && this.latestView) this.publishView(this.latestView);
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          this.callbacks.onStatus?.('error', 'Не удалось подключиться к комнате. Проверьте настройки Supabase и код.');
        } else if (status === 'CLOSED') {
          this.callbacks.onStatus?.('disconnected');
        }
      });
  }

  async publishProgress(score: number) {
    if (this.member?.role === 'student' && this.channel) {
      await this.channel.send({ type: 'broadcast', event: 'student-progress', payload: { score } });
    }
  }

  async publishStep(step: number) {
    if (this.member?.role === 'student' && this.channel) {
      await this.channel.send({ type: 'broadcast', event: 'student-step', payload: { step } });
    }
  }

  publishView(view: ClassroomViewState) {
    if (!this.channel || this.member?.role !== 'teacher') return;
    this.latestView = view;
    void this.channel.send({ type: 'broadcast', event: 'lesson-view', payload: view });
  }

  publishCursor(x: number, y: number, clickAt?: number) {
    if (!this.channel || !this.member) return;
    const now = Date.now();
    if (!clickAt && now - this.broadcastTimer < 100) return;
    this.broadcastTimer = now;
    void this.channel.send({
      type: 'broadcast',
      event: 'cursor',
      payload: { ...this.member, x, y, clickAt } satisfies RoomCursor,
    });
  }

  publishInteraction(interaction: Omit<RoomInteraction, 'role' | 'name'>) {
    if (!this.channel || !this.member) return;
    const now = Date.now();
    if (interaction.type === 'pointermove' && now - this.interactionTimer < 100) return;
    this.interactionTimer = now;
    void this.channel.send({
      type: 'broadcast',
      event: 'interaction',
      payload: { ...this.member, ...interaction } satisfies RoomInteraction,
    });
  }

  publishAction(label: string) {
    if (!this.channel || !this.member) return;
    void this.channel.send({ type: 'broadcast', event: 'action', payload: { role: this.member.role, name: this.member.name, label } });
  }

  publishGameState(step: number, game: string, state: unknown, throttle = false) {
    if (!this.channel || !this.member) return;
    const now = Date.now();
    if (throttle && now - this.gameStateTimer < 80) return;
    this.gameStateTimer = now;
    void this.channel.send({ type: 'broadcast', event: 'game-state', payload: { role: this.member.role, step, game, state } satisfies RoomGameState });
  }

  publishClosed() {
    if (!this.channel || this.member?.role !== 'teacher') return;
    void this.channel.send({ type: 'broadcast', event: 'room-closed', payload: {} });
  }

  publishDesertAction(action: DesertAction) {
    if (this.member?.role !== 'student' || !this.channel) return;
    void this.channel.send({ type: 'broadcast', event: 'desert-action', payload: action });
  }

  async leave() {
    const channel = this.channel;
    this.channel = null;
    this.member = null;
    this.latestView = null;
    if (channel && this.client) await this.client.removeChannel(channel);
  }
}
