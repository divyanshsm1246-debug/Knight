import type {
  AndroidDeviceState,
  AppChatMessage,
  AppInboxItem,
  KnightData,
  KnightPrefs,
  NoteItem,
  Session,
  User,
} from '../types/knight';
import { socialId, uid } from './crypto';

export const LS = {
  users: 'knight.users.v3',
  session: 'knight.session.v3',
  data: 'knight.data.v3',
  prefs: 'knight.prefs.v3',
  tokens: 'knight.backendTokens.v1',
  notesStandalone: 'notes_db_v2',
  circuit: 'knight_circuit',
  androidState: 'knight.androidState.v1',
};

export function readJSON<T>(k: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(k);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function writeJSON(k: string, v: unknown): void {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {
    // ignore storage quota errors gracefully
  }
}

export function emptyData(): KnightData {
  return {
    projects: {},
    notes: {},
    messages: {},
    friendRequests: [],
    notifications: {},
    links: {},
    presence: {},
    feedback: {},
  };
}

export const DB = {
  users(): Record<string, User> {
    return readJSON<Record<string, User>>(LS.users, {});
  },
  saveUsers(u: Record<string, User>): void {
    writeJSON(LS.users, u);
  },
  data(): KnightData {
    const d = readJSON<Partial<KnightData>>(LS.data, {});
    return {
      projects: d.projects || {},
      notes: d.notes || {},
      messages: d.messages || {},
      friendRequests: d.friendRequests || [],
      notifications: d.notifications || {},
      links: d.links || {},
      presence: d.presence || {},
      feedback: d.feedback || {},
    };
  },
  saveData(d: KnightData): void {
    writeJSON(LS.data, d);
  },
  prefs(): KnightPrefs {
    return readJSON<KnightPrefs>(LS.prefs, {
      device: 'Laptop',
      boostMode: 'balanced',
      defaultPage: 'dashboard',
      errorSound: true,
      compactCards: false,
      reduceMotion: false,
      notifEnabled: true,
      showSocialId: true,
      puterEnabled: true,
    });
  },
  savePrefs(p: KnightPrefs): void {
    writeJSON(LS.prefs, p);
  },
  session(): Session | null {
    const s = readJSON<Session | null>(LS.session, null);
    if (!s || s.exp < Date.now()) {
      localStorage.removeItem(LS.session);
      return null;
    }
    return s;
  },
  saveSession(userId: string, remember: boolean): void {
    const exp = Date.now() + (remember ? 365 * 86400000 : 12 * 3600000);
    writeJSON(LS.session, { userId, exp });
  },
  clearSession(): void {
    localStorage.removeItem(LS.session);
  },
  backendTokens(): Record<string, string> {
    return readJSON<Record<string, string>>(LS.tokens, {});
  },
  setBackendToken(email: string, token: string): void {
    const all = DB.backendTokens();
    all[email.toLowerCase()] = token;
    writeJSON(LS.tokens, all);
  },
  appInbox(userId: string): AppInboxItem[] {
    return readJSON<AppInboxItem[]>('knight_app_inbox_' + (userId || 'guest'), []);
  },
  saveAppInbox(userId: string, list: AppInboxItem[]): void {
    writeJSON('knight_app_inbox_' + (userId || 'guest'), list.slice(0, 80));
  },
  appChat(userId: string): AppChatMessage[] {
    return readJSON<AppChatMessage[]>('knight_app_chat_' + (userId || 'guest'), []);
  },
  saveAppChat(userId: string, chat: AppChatMessage[]): void {
    writeJSON('knight_app_chat_' + (userId || 'guest'), chat.slice(-60));
  },
  standaloneNotes(): NoteItem[] {
    return readJSON<NoteItem[]>(LS.notesStandalone, []);
  },
  saveStandaloneNotes(notes: NoteItem[]): void {
    writeJSON(LS.notesStandalone, notes);
  },
  androidState(): AndroidDeviceState {
    return readJSON<AndroidDeviceState>(LS.androidState, {
      prefs: {
        background: false,
        autostart: false,
        control: false,
        screenshots: false,
        accessibility: true,
        overlay: true,
        micGranted: true,
      },
      torchOn: false,
      volume: 65,
      muted: false,
      mediaPlaying: false,
      mediaTrack: 'Knight Synthwave Mix — Radio',
      locked: false,
      currentScreen: 'app',
      activeExternalApp: null,
      lastScreenshotAt: null,
      alarms: [],
      timers: [],
      scrollOffset: 0,
      lastIntent: null,
      screenContent: [
        'Knight Workspace — Active Window',
        'Voice Bridge: Offline Vosk Model (en-us-0.15) Ready',
        'Accessibility Node: Main Dashboard · Quick Launch Grid',
        'Battery Nominal · Device Services Armed',
      ],
    });
  },
  saveAndroidState(state: AndroidDeviceState): void {
    writeJSON(LS.androidState, state);
  },
};

export function newUserRecord(opts: Partial<User> & { email: string; username: string; passHash: string }): User {
  return {
    id: uid('usr'),
    email: opts.email.toLowerCase(),
    username: opts.username,
    role: opts.role || 'Coder',
    passHash: opts.passHash,
    socialId: opts.socialId || socialId(),
    avatarIndex: opts.avatarIndex || 0,
    avatarCustom: opts.avatarCustom,
    bio: opts.bio || '',
    links: opts.links || {},
    friends: opts.friends || [],
    level: opts.level || 1,
    followers: opts.followers || 0,
    commits: opts.commits || 0,
    passkeys: opts.passkeys || [],
    guest: !!opts.guest,
    admin: !!opts.admin,
    createdAt: Date.now(),
    lastSeen: Date.now(),
  };
}

export function byteSize(v: unknown): number {
  try {
    return new Blob([JSON.stringify(v)]).size;
  } catch {
    return 0;
  }
}

export function computeStorageBreakdown() {
  const users = DB.users();
  const data = DB.data();
  const prefs = DB.prefs();
  const session = readJSON(LS.session, null);

  return [
    { label: 'Accounts', bytes: byteSize(users), count: Object.keys(users).length },
    { label: 'Projects & Files', bytes: byteSize(data.projects), count: Object.keys(data.projects).length },
    {
      label: 'Notes',
      bytes: byteSize(data.notes) + byteSize(DB.standaloneNotes()),
      count: Object.values(data.notes).reduce((s, a) => s + (a?.length || 0), 0) + DB.standaloneNotes().length,
    },
    {
      label: 'Messages',
      bytes: byteSize(data.messages),
      count: Object.values(data.messages).reduce((s, a) => s + (a?.length || 0), 0),
    },
    {
      label: 'Notifications',
      bytes: byteSize(data.notifications),
      count: Object.values(data.notifications).reduce((s, a) => s + (a?.length || 0), 0),
    },
    { label: 'Preferences', bytes: byteSize(prefs), count: Object.keys(prefs).length },
    { label: 'Current session', bytes: byteSize(session), count: session ? 1 : 0 },
  ];
}
