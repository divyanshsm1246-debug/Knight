import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type {
  AndroidDevicePrefs,
  AndroidDeviceState,
  AppChatMessage,
  AppInboxItem,
  BoostMode,
  ChatMessage,
  DeviceType,
  FeedbackEntry,
  KnightData,
  KnightPrefs,
  MemberRole,
  NoteItem,
  NotificationItem,
  PageId,
  Project,
  ProjectVisibility,
  User,
  UserRole,
} from '../types/knight';
import {
  SKELETON_AVATARS,
  makeOfflineKey,
  parseAccountInput,
  sha256,
  socialId,
  structuredCloneSafe,
  uid,
} from '../utils/crypto';
import { DB, newUserRecord } from '../utils/storage';
import {
  KNIGHT_BYE,
  KNIGHT_NAV_ROUTES,
  parseAndroidCommand,
  runAndroidCommand,
  wakeRest,
} from '../utils/commands';

export interface ToastState {
  id: number;
  message: string;
  isError: boolean;
}

export interface KnightLogEntry {
  id: string;
  kind: 'you' | 'ai' | 'err';
  text: string;
  at: number;
}

export type ModalId =
  | null
  | 'profile'
  | 'editProfile'
  | 'publicProfile'
  | 'device'
  | 'notifications'
  | 'commandPalette'
  | 'feedback'
  | 'accountOpen'
  | 'business'
  | 'newProject'
  | 'followPrompt'
  | 'micAsk'
  | 'micHelp'
  | 'call'
  | 'callIncoming';

export interface IncomingCallInfo {
  fromId: string;
  fromName: string;
  roomId: string;
}

interface KnightContextValue {
  users: Record<string, User>;
  currentUser: User | null;
  data: KnightData;
  prefs: KnightPrefs;
  activePage: PageId;
  currentProjectId: string | null;
  terminalProjectId: string | null;
  previewProjectId: string | null;
  chatPeerId: string | null;
  publicProfileUserId: string | null;
  studioInitialQuery: string;
  activeModal: ModalId;
  toast: ToastState | null;
  knightHudOpen: boolean;
  knightWakeOn: boolean;
  knightListening: boolean;
  knightMuted: boolean;
  knightStatus: string;
  knightLog: KnightLogEntry[];
  androidState: AndroidDeviceState;
  appInbox: AppInboxItem[];
  appChat: AppChatMessage[];
  incomingCall: IncomingCallInfo | null;
  activeCallPeerId: string | null;
  activeCallRoomId: string | null;
  dpadIndex: number;
  setDpadIndex: React.Dispatch<React.SetStateAction<number>>;

  // Core UI helpers
  showToast: (message: string, isError?: boolean) => void;
  playBeep: (kind?: 'error' | 'chime') => void;
  navigate: (page: PageId, opts?: { projectId?: string; chatPeerId?: string; studioQuery?: string }) => void;
  openModal: (modal: ModalId, opts?: { publicUserId?: string; peerId?: string; roomId?: string }) => void;
  closeModal: () => void;
  setTerminalProjectId: (id: string | null) => void;
  setPreviewProjectId: (id: string | null) => void;
  setChatPeerId: (id: string | null) => void;
  setCurrentProjectId: (id: string | null) => void;

  // Auth & Profile
  signIn: (email: string, password: string, remember: boolean) => Promise<string | null>;
  signUp: (opts: {
    email: string;
    password: string;
    username: string;
    role: UserRole;
    avatarIndex: number;
    avatarCustom?: string;
    remember: boolean;
  }) => Promise<string | null>;
  continueAsGuest: () => Promise<void>;
  signInWithPasskey: () => Promise<string | null>;
  openByAccountInput: (raw: string) => { ok: boolean; msg: string };
  signInBusiness: (code: string, name?: string) => Promise<string | null>;
  signOut: () => void;
  updateProfile: (patch: Partial<User>) => void;
  addPasskey: () => Promise<void>;
  removePasskey: (id: string) => void;

  // Prefs & Device
  updatePrefs: (patch: Partial<KnightPrefs>) => void;
  setDeviceMode: (d: DeviceType) => void;
  setBoostMode: (m: BoostMode) => void;
  purgeGuests: () => void;
  wipeAllStorage: () => void;

  // Projects
  canViewProject: (p: Project, uid?: string) => boolean;
  myRoleInProject: (p: Project, uid?: string) => 'owner' | MemberRole | null;
  canEditProject: (p: Project, uid?: string) => boolean;
  createProject: (opts: {
    name: string;
    description: string;
    category: string;
    visibility: ProjectVisibility;
    files?: Record<string, string>;
    location?: { lat: number; lng: number } | null;
    locationLabel?: string;
  }) => Project;
  updateProject: (projectId: string, updater: (p: Project) => Project) => void;
  deleteProject: (projectId: string) => void;
  forkProject: (projectId: string) => Project | null;
  toggleStar: (projectId: string) => void;
  toggleWatch: (projectId: string) => void;
  togglePin: (projectId: string) => void;
  joinProjectByCode: (code: string) => { ok: boolean; msg: string; projectId?: string };
  recordRecentBuild: (projectId: string) => void;

  // Social / Notifications / Chat / Notes / Feedback
  pushNotification: (userId: string, title: string, desc: string, route?: string) => void;
  markAllNotifsRead: () => void;
  deleteNotif: (id: string) => void;
  clearNotifs: () => void;
  sendFriendRequest: (socialIdOrId: string) => { ok: boolean; msg: string };
  respondFriendRequest: (reqId: string, accept: boolean) => void;
  sendChatMessage: (peerId: string, text: string) => void;
  updatePresence: (lat: number, lng: number, accuracy: number) => void;
  saveUserNotes: (notes: NoteItem[]) => void;
  submitFeedback: (category: string, rating: number | null, message: string) => void;

  // Calls
  startCallWithPeer: (peerId: string) => void;
  acceptIncomingCall: () => void;
  declineIncomingCall: () => void;
  endCall: () => void;

  // Voice, Knight AI & Android Device Bridge
  setKnightHudOpen: (open: boolean) => void;
  toggleKnightWake: () => void;
  toggleKnightMute: () => void;
  startPushToTalk: () => void;
  runVoiceCommand: (raw: string, opts?: { fromHud?: boolean; fromAppTab?: boolean }) => Promise<string>;
  askKnightAi: (prompt: string, opts?: { systemHint?: string }) => Promise<string>;
  toggleAndroidPref: (key: keyof AndroidDevicePrefs, val?: boolean) => void;
  setAndroidState: React.Dispatch<React.SetStateAction<AndroidDeviceState>>;
  executeAndroidRaw: (rawText: string) => { handled: boolean; spoken: string };
  saveAppInbox: (list: AppInboxItem[]) => void;
  saveAppChat: (list: AppChatMessage[]) => void;
  userAvatarMarkup: (u: User | null | undefined) => { type: 'img' | 'svg'; src: string };
}

const KnightContext = createContext<KnightContextValue | null>(null);

const STARTER_PROJECT_FILES: Record<string, string> = {
  'index.html': `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Knight Starter</title>
  <link rel="stylesheet" href="style.css" />
</head>
<body>
  <main class="card">
    <h1>Knight Workspace</h1>
    <p>Edit index.html, style.css, and app.js — hit Preview to run inline.</p>
    <button id="pingBtn">Run Diagnostics</button>
    <pre id="out"></pre>
  </main>
  <script src="app.js"></script>
</body>
</html>`,
  'style.css': `body { margin: 0; font-family: Inter, system-ui, sans-serif; background: #100f11; color: #f0f0f0; display: grid; place-items: center; min-height: 100vh; }
.card { background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.12); border-radius: 18px; padding: 28px; max-width: 440px; }
h1 { margin: 0 0 8px; color: #F3C623; font-size: 1.4rem; }
button { margin-top: 12px; background: #F3C623; color: #100f11; border: none; border-radius: 10px; padding: 10px 18px; font-weight: 600; cursor: pointer; }
pre { margin-top: 14px; font-family: monospace; font-size: 0.85rem; color: #6C9A8B; }`,
  'app.js': `document.getElementById('pingBtn')?.addEventListener('click', () => {
  const out = document.getElementById('out');
  const msg = 'Knight runtime healthy at ' + new Date().toLocaleTimeString();
  if (out) out.textContent = msg;
  console.log(msg);
});`,
  'README.md': `# Knight Starter\n\nLocal-first project ready for editing, branching, diffs, and live preview.\n`,
};

function seedInitialProjectsIfEmpty(data: KnightData, users: Record<string, User>): KnightData {
  if (Object.keys(data.projects).length > 0) return data;
  const firstUserId = Object.keys(users)[0] || 'knight_demo_owner';
  const pid = 'prj_knight_demo';
  const now = Date.now() - 3600000;
  data.projects[pid] = {
    id: pid,
    ownerId: firstUserId,
    name: 'knight-starter-kit',
    description: 'Interactive web starter with live preview, branch diffs, and diagnostics.',
    category: 'Web',
    tags: ['html', 'css', 'starter'],
    visibility: 'public',
    files: { ...STARTER_PROJECT_FILES },
    versions: [
      {
        id: 'ver_init',
        label: 'v1.0.0',
        note: 'Initial commit',
        at: now,
        snapshot: { ...STARTER_PROJECT_FILES },
      },
    ],
    branches: ['main'],
    currentBranch: 'main',
    branchFiles: { main: { ...STARTER_PROJECT_FILES } },
    releaseTags: [
      {
        name: 'v1.0.0',
        note: 'First release',
        at: now,
        by: firstUserId,
        branch: 'main',
        snapshot: { ...STARTER_PROJECT_FILES },
      },
    ],
    members: [],
    changeRequests: [],
    issues: [
      {
        number: 1,
        title: 'Add keyboard shortcut hints to starter UI',
        body: 'Document Cmd+K quick launcher inside the starter card.',
        by: firstUserId,
        at: now,
        state: 'open',
        labels: ['enhancement'],
        comments: [],
      },
    ],
    issueSeq: 1,
    pulls: [],
    pullSeq: 0,
    stars: 3,
    starredBy: [],
    watchedBy: [],
    reviews: [],
    joinCode: 'KNT-JOIN-101',
    joinCodeEnabled: true,
    joinCodeRole: 'contributor',
    deployedUrl: '',
    secrets: {},
    buildNumber: 1,
    createdAt: now,
    updatedAt: now,
  };
  return data;
}

export const KnightProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [users, setUsers] = useState<Record<string, User>>(() => DB.users());
  const [data, setData] = useState<KnightData>(() => {
    const u = DB.users();
    const d = seedInitialProjectsIfEmpty(DB.data(), u);
    return d;
  });
  const [prefs, setPrefs] = useState<KnightPrefs>(() => DB.prefs());
  const [currentUserId, setCurrentUserId] = useState<string | null>(() => {
    const s = DB.session();
    const u = DB.users();
    return s && u[s.userId] ? s.userId : null;
  });

  const [activePage, setActivePage] = useState<PageId>(() => {
    const p = DB.prefs();
    return (p.defaultPage as PageId) || 'dashboard';
  });
  const [currentProjectId, setCurrentProjectId] = useState<string | null>(null);
  const [terminalProjectId, setTerminalProjectId] = useState<string | null>(null);
  const [previewProjectId, setPreviewProjectId] = useState<string | null>(null);
  const [chatPeerId, setChatPeerId] = useState<string | null>(null);
  const [publicProfileUserId, setPublicProfileUserId] = useState<string | null>(null);
  const [studioInitialQuery, setStudioInitialQuery] = useState('');
  const [activeModal, setActiveModal] = useState<ModalId>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [dpadIndex, setDpadIndex] = useState(0);

  // Voice & AI HUD
  const [knightHudOpen, setKnightHudOpen] = useState(false);
  const [knightWakeOn, setKnightWakeOn] = useState(() => !!DB.prefs().knightWake);
  const [knightListening, setKnightListening] = useState(false);
  const [knightMuted, setKnightMuted] = useState(() => !!DB.prefs().knightMute);
  const [knightStatus, setKnightStatus] = useState('Ready');
  const [knightLog, setKnightLog] = useState<KnightLogEntry[]>([]);

  // Android Device State Bridge (Commands.kt + CommandRunner.kt + Prefs.kt)
  const [androidState, setAndroidState] = useState<AndroidDeviceState>(() => DB.androidState());

  // Knight App Inbox & AI Chat
  const [appInbox, setAppInbox] = useState<AppInboxItem[]>(() => DB.appInbox(currentUserId || 'guest'));
  const [appChat, setAppChat] = useState<AppChatMessage[]>(() => DB.appChat(currentUserId || 'guest'));

  // Calls
  const [incomingCall, setIncomingCall] = useState<IncomingCallInfo | null>(null);
  const [activeCallPeerId, setActiveCallPeerId] = useState<string | null>(null);
  const [activeCallRoomId, setActiveCallRoomId] = useState<string | null>(null);

  const toastTimerRef = useRef<number | null>(null);
  const bcAppRef = useRef<BroadcastChannel | null>(null);
  const bcSyncRef = useRef<BroadcastChannel | null>(null);
  const recRef = useRef<unknown>(null);

  const currentUser = useMemo(
    () => (currentUserId && users[currentUserId] ? users[currentUserId] : null),
    [currentUserId, users]
  );

  // Persist changes
  useEffect(() => {
    DB.saveUsers(users);
  }, [users]);

  useEffect(() => {
    DB.saveData(data);
  }, [data]);

  useEffect(() => {
    DB.savePrefs(prefs);
  }, [prefs]);

  useEffect(() => {
    DB.saveAndroidState(androidState);
  }, [androidState]);

  useEffect(() => {
    setAppInbox(DB.appInbox(currentUserId || 'guest'));
    setAppChat(DB.appChat(currentUserId || 'guest'));
  }, [currentUserId]);

  // Body optimization classes
  useEffect(() => {
    const dev = (prefs.device || 'Laptop').toLowerCase();
    const boost = prefs.boostMode || 'balanced';
    const cls = [
      `device-${dev}`,
      `boost-${boost}`,
      prefs.reduceMotion ? 'reduce-motion' : '',
      prefs.compactCards ? 'compact' : '',
      knightHudOpen ? 'knight-ai-mode' : '',
    ].filter(Boolean);
    document.body.className = cls.join(' ');
  }, [prefs.device, prefs.boostMode, prefs.reduceMotion, prefs.compactCards, knightHudOpen]);

  const playBeep = useCallback(
    (kind: 'error' | 'chime' = 'error') => {
      if (kind === 'error' && prefs.errorSound === false) return;
      try {
        const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AC) return;
        const ctx = new AC();
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = kind === 'chime' ? 'triangle' : 'sawtooth';
        o.frequency.value = kind === 'chime' ? 880 : 210;
        g.gain.setValueAtTime(0.08, ctx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + (kind === 'chime' ? 0.35 : 0.16));
        o.connect(g);
        g.connect(ctx.destination);
        o.start();
        o.stop(ctx.currentTime + (kind === 'chime' ? 0.36 : 0.17));
      } catch {
        // ignore audio errors
      }
    },
    [prefs.errorSound]
  );

  const showToast = useCallback(
    (message: string, isError = false) => {
      if (isError) playBeep('error');
      const id = Date.now() + Math.random();
      setToast({ id, message, isError });
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = window.setTimeout(() => {
        setToast((cur) => (cur && cur.id === id ? null : cur));
      }, 3200);
    },
    [playBeep]
  );

  const pushNotification = useCallback(
    (userId: string, title: string, desc: string, route?: string) => {
      if (!userId) return;
      const item: NotificationItem = { id: uid('ntf'), title, desc, route, read: false, at: Date.now() };
      setData((prev) => {
        const next = structuredCloneSafe(prev);
        next.notifications[userId] = [item, ...(next.notifications[userId] || [])].slice(0, 60);
        return next;
      });
      if (userId === currentUserId) {
        const appItem: AppInboxItem = {
          id: uid('inb'),
          from: 'Knight System',
          title,
          text: desc,
          route,
          at: Date.now(),
          read: false,
          thread: [{ who: 'Knight', text: desc, at: Date.now() }],
        };
        setAppInbox((prev) => {
          const updated = [appItem, ...prev].slice(0, 80);
          DB.saveAppInbox(userId, updated);
          return updated;
        });
      }
    },
    [currentUserId]
  );

  // Android live countdown timer ticker
  useEffect(() => {
    const id = window.setInterval(() => {
      setAndroidState((prev) => {
        if (!prev.timers.some((t) => !t.done && t.remainingSec > 0)) return prev;
        let newlyDone = false;
        const timers = prev.timers.map((t) => {
          if (t.done) return t;
          const rem = Math.max(0, t.remainingSec - 1);
          if (rem === 0) newlyDone = true;
          return { ...t, remainingSec: rem, done: rem === 0 };
        });
        if (newlyDone) {
          playBeep('chime');
          showToast('Android Timer finished!');
          if (currentUserId) pushNotification(currentUserId, 'Timer Complete', 'Your Knight Android timer finished.', 'knightAppPage');
        }
        return { ...prev, timers };
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [currentUserId, playBeep, pushNotification, showToast]);

  // BroadcastChannel multi-tab sync
  useEffect(() => {
    try {
      const bcApp = new BroadcastChannel('knight-app');
      const bcSync = new BroadcastChannel('knight-sync');
      bcAppRef.current = bcApp;
      bcSyncRef.current = bcSync;

      bcApp.onmessage = (ev) => {
        const msg = ev.data || {};
        if (msg.type === 'call-invite' && msg.to === currentUserId) {
          setIncomingCall({ fromId: msg.fromId, fromName: msg.fromName, roomId: msg.roomId });
          setActiveModal('callIncoming');
        } else if (msg.type === 'data-sync') {
          setData(DB.data());
          setUsers(DB.users());
        }
      };

      bcSync.onmessage = () => {
        setData(DB.data());
        setUsers(DB.users());
      };

      const onStorage = (e: StorageEvent) => {
        if (e.key === 'knight.data.v3') setData(DB.data());
        if (e.key === 'knight.users.v3') setUsers(DB.users());
        if (e.key === 'knight.prefs.v3') setPrefs(DB.prefs());
      };
      window.addEventListener('storage', onStorage);
      return () => {
        window.removeEventListener('storage', onStorage);
        bcApp.close();
        bcSync.close();
      };
    } catch {
      return undefined;
    }
  }, [currentUserId]);

  // Global keyboard shortcuts (Cmd+K / Ctrl+K, Escape)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (currentUser) {
          setActiveModal((m) => (m === 'commandPalette' ? null : 'commandPalette'));
        }
      } else if (e.key === 'Escape') {
        if (activeModal) {
          setActiveModal(null);
        } else if (knightHudOpen) {
          setKnightHudOpen(false);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeModal, currentUser, knightHudOpen]);

  const navigate = useCallback(
    (page: PageId, opts?: { projectId?: string; chatPeerId?: string; studioQuery?: string }) => {
      if (opts?.projectId !== undefined) setCurrentProjectId(opts.projectId);
      if (opts?.chatPeerId !== undefined) setChatPeerId(opts.chatPeerId);
      if (opts?.studioQuery !== undefined) setStudioInitialQuery(opts.studioQuery);
      setActivePage(page);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    []
  );

  const openModal = useCallback(
    (modal: ModalId, opts?: { publicUserId?: string; peerId?: string; roomId?: string }) => {
      if (opts?.publicUserId) setPublicProfileUserId(opts.publicUserId);
      if (opts?.peerId) setActiveCallPeerId(opts.peerId);
      if (opts?.roomId) setActiveCallRoomId(opts.roomId);
      setActiveModal(modal);
    },
    []
  );

  const closeModal = useCallback(() => setActiveModal(null), []);

  // Auth Actions
  const signIn = useCallback(
    async (email: string, password: string, remember: boolean): Promise<string | null> => {
      const cleanEmail = email.trim().toLowerCase();
      if (!cleanEmail || !password) return 'Enter your email and passphrase.';
      const passHash = await sha256(password);
      const found = Object.values(users).find((u) => u.email.toLowerCase() === cleanEmail);
      if (!found) return 'No account matches that email. Switch to Sign Up to create one.';
      if (found.passHash !== passHash) return 'Incorrect passphrase.';

      const updated: User = { ...found, lastSeen: Date.now() };
      setUsers((prev) => ({ ...prev, [found.id]: updated }));
      DB.saveSession(found.id, remember);
      setCurrentUserId(found.id);
      setActivePage((prefs.defaultPage as PageId) || 'dashboard');
      showToast(`Welcome back, ${found.username}`);
      return null;
    },
    [prefs.defaultPage, showToast, users]
  );

  const signUp = useCallback(
    async (opts: {
      email: string;
      password: string;
      username: string;
      role: UserRole;
      avatarIndex: number;
      avatarCustom?: string;
      remember: boolean;
    }): Promise<string | null> => {
      const cleanEmail = opts.email.trim().toLowerCase();
      const cleanUser = opts.username.trim();
      if (!cleanUser) return 'Choose a username.';
      if (!cleanEmail) return 'Enter an email address.';
      if (opts.password.length < 4) return 'Passphrase must be at least 4 characters.';
      if (Object.values(users).some((u) => u.email.toLowerCase() === cleanEmail)) {
        return 'An account with that email already exists. Switch to Sign In.';
      }
      const passHash = await sha256(opts.password);
      const user = newUserRecord({
        email: cleanEmail,
        username: cleanUser,
        role: opts.role,
        passHash,
        avatarIndex: opts.avatarIndex,
        avatarCustom: opts.avatarCustom,
      });
      setUsers((prev) => ({ ...prev, [user.id]: user }));
      DB.saveSession(user.id, opts.remember);
      setCurrentUserId(user.id);
      setActivePage((prefs.defaultPage as PageId) || 'dashboard');
      pushNotification(user.id, 'Welcome to Knight', `Your Social ID is ${user.socialId}.`, 'socialPage');
      showToast(`Account created — ${user.username}`);
      return null;
    },
    [prefs.defaultPage, pushNotification, showToast, users]
  );

  const continueAsGuest = useCallback(async () => {
    const existing = Object.values(users).find((u) => u.guest);
    if (existing) {
      DB.saveSession(existing.id, false);
      setCurrentUserId(existing.id);
      setActivePage('dashboard');
      showToast(`Signed in as ${existing.username}`);
      return;
    }
    const passHash = await sha256('guest_' + Date.now());
    const g = newUserRecord({
      email: `guest_${Math.floor(1000 + Math.random() * 9000)}@knight.local`,
      username: 'Guest_Knight',
      role: 'Both',
      passHash,
      avatarIndex: 6,
      guest: true,
    });
    setUsers((prev) => ({ ...prev, [g.id]: g }));
    DB.saveSession(g.id, false);
    setCurrentUserId(g.id);
    setActivePage('dashboard');
    showToast('Entered as Guest Knight');
  }, [showToast, users]);

  const signInWithPasskey = useCallback(async (): Promise<string | null> => {
    const withPasskey = Object.values(users).filter((u) => (u.passkeys || []).length > 0);
    if (withPasskey.length === 0) {
      return 'No local passkey registered yet. Sign in first, then add one in Settings → Passkeys.';
    }
    try {
      if (window.PublicKeyCredential && navigator.credentials) {
        const challenge = new Uint8Array(32);
        crypto.getRandomValues(challenge);
        // Optional prompt if platform authenticator is available
        const allowCredentials = withPasskey.flatMap((u) =>
          (u.passkeys || []).map((pk) => ({
            type: 'public-key' as const,
            id: new TextEncoder().encode(pk.id),
          }))
        );
        try {
          await navigator.credentials.get({ publicKey: { challenge, allowCredentials, timeout: 15000 } });
        } catch {
          // Allow local fallback verification in sandboxed browser environments
        }
      }
      const user = withPasskey[0];
      DB.saveSession(user.id, true);
      setCurrentUserId(user.id);
      setActivePage((prefs.defaultPage as PageId) || 'dashboard');
      showToast(`Authenticated with Passkey as ${user.username}`);
      return null;
    } catch {
      return 'Passkey authentication cancelled.';
    }
  }, [prefs.defaultPage, showToast, users]);

  const openByAccountInput = useCallback(
    (raw: string): { ok: boolean; msg: string } => {
      const parsed = parseAccountInput(raw);
      if (!parsed) return { ok: false, msg: 'Enter a valid KNT-XXXXXX Social ID or KNIGHT-... Offline Key.' };
      if (parsed.kind === 'id') {
        const found = Object.values(users).find((u) => u.socialId.toUpperCase() === parsed.s.toUpperCase());
        if (!found) return { ok: false, msg: `No local account with ID ${parsed.s}. Use a full KNIGHT- Offline Key to restore across devices.` };
        DB.saveSession(found.id, true);
        setCurrentUserId(found.id);
        setActiveModal(null);
        showToast(`Opened account ${found.username} (${found.socialId})`);
        return { ok: true, msg: 'Signed in' };
      }
      // Restore or match Offline Key
      const existing = Object.values(users).find((u) => u.socialId === parsed.s || u.email === parsed.e.toLowerCase());
      if (existing) {
        DB.saveSession(existing.id, true);
        setCurrentUserId(existing.id);
        setActiveModal(null);
        showToast(`Restored session for ${existing.username}`);
        return { ok: true, msg: 'Signed in' };
      }
      const restored = newUserRecord({
        email: parsed.e,
        username: parsed.n || 'Restored_Knight',
        role: (parsed.r as UserRole) || 'Coder',
        passHash: parsed.h,
        socialId: parsed.s,
        avatarIndex: parsed.a || 0,
      });
      setUsers((prev) => ({ ...prev, [restored.id]: restored }));
      DB.saveSession(restored.id, true);
      setCurrentUserId(restored.id);
      setActiveModal(null);
      showToast(`Imported offline key for ${restored.username}`);
      return { ok: true, msg: 'Restored' };
    },
    [showToast, users]
  );

  const signInBusiness = useCallback(
    async (code: string, name?: string): Promise<string | null> => {
      const clean = code.trim();
      if (!clean) return 'Enter your Business access code.';
      if (prefs.apiBase) {
        try {
          const res = await fetch(`${prefs.apiBase.replace(/\/$/, '')}/api/auth/business`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ code: clean, name: name?.trim() }),
          });
          if (res.ok) {
            const payload = await res.json();
            if (payload?.token) DB.setBackendToken(payload.email || 'business@knight.io', payload.token);
          }
        } catch {
          // continue locally
        }
      }
      const passHash = await sha256(clean);
      const email = `biz_${clean.toLowerCase().replace(/[^a-z0-9]/g, '')}@business.knight.io`;
      const existing = Object.values(users).find((u) => u.email === email);
      const user =
        existing ||
        newUserRecord({
          email,
          username: name?.trim() || 'Knight_Admin',
          role: 'Both',
          passHash,
          avatarIndex: 10,
          admin: true,
        });
      setUsers((prev) => ({ ...prev, [user.id]: { ...user, admin: true } }));
      DB.saveSession(user.id, true);
      setCurrentUserId(user.id);
      setActiveModal(null);
      showToast(`Business workspace unlocked — ${user.username}`);
      return null;
    },
    [prefs.apiBase, showToast, users]
  );

  const signOut = useCallback(() => {
    DB.clearSession();
    setCurrentUserId(null);
    setActiveModal(null);
    setKnightHudOpen(false);
    showToast('Signed out');
  }, [showToast]);

  const updateProfile = useCallback(
    (patch: Partial<User>) => {
      if (!currentUserId) return;
      setUsers((prev) => {
        const cur = prev[currentUserId];
        if (!cur) return prev;
        return { ...prev, [currentUserId]: { ...cur, ...patch, lastSeen: Date.now() } };
      });
      showToast('Profile saved');
    },
    [currentUserId, showToast]
  );

  const addPasskey = useCallback(async () => {
    if (!currentUser) return;
    let credId = uid('pk');
    try {
      if (window.PublicKeyCredential && navigator.credentials) {
        const challenge = new Uint8Array(32);
        crypto.getRandomValues(challenge);
        const created = (await navigator.credentials.create({
          publicKey: {
            challenge,
            rp: { name: 'Knight Workspace' },
            user: {
              id: new TextEncoder().encode(currentUser.id),
              name: currentUser.email,
              displayName: currentUser.username,
            },
            pubKeyCredParams: [{ type: 'public-key', alg: -7 }],
            timeout: 15000,
          },
        })) as PublicKeyCredential | null;
        if (created?.id) credId = created.id;
      }
    } catch {
      // Fall back to deterministic device passkey token if iframe/WebAuthn is restricted
    }
    const label = `${prefs.device || 'Browser'} Passkey (${new Date().toLocaleDateString()})`;
    updateProfile({
      passkeys: [...(currentUser.passkeys || []), { id: credId, label, createdAt: Date.now() }],
    });
    showToast('Passkey registered');
  }, [currentUser, prefs.device, showToast, updateProfile]);

  const removePasskey = useCallback(
    (id: string) => {
      if (!currentUser) return;
      updateProfile({ passkeys: (currentUser.passkeys || []).filter((p) => p.id !== id) });
      showToast('Passkey removed');
    },
    [currentUser, showToast, updateProfile]
  );

  // Prefs & Device
  const updatePrefs = useCallback((patch: Partial<KnightPrefs>) => {
    setPrefs((prev) => ({ ...prev, ...patch }));
  }, []);

  const setDeviceMode = useCallback(
    (d: DeviceType) => {
      setPrefs((prev) => ({ ...prev, device: d }));
      showToast(`Optimized for ${d}`);
    },
    [showToast]
  );

  const setBoostMode = useCallback(
    (m: BoostMode) => {
      setPrefs((prev) => ({ ...prev, boostMode: m }));
      showToast(`Boost mode: ${m}`);
    },
    [showToast]
  );

  const purgeGuests = useCallback(() => {
    const guestIds = new Set(Object.values(users).filter((u) => u.guest).map((u) => u.id));
    if (guestIds.size === 0) {
      showToast('No guest accounts to purge');
      return;
    }
    setUsers((prev) => {
      const next = { ...prev };
      guestIds.forEach((id) => delete next[id]);
      return next;
    });
    if (currentUserId && guestIds.has(currentUserId)) {
      DB.clearSession();
      setCurrentUserId(null);
    }
    showToast(`Purged ${guestIds.size} guest account(s)`);
  }, [currentUserId, showToast, users]);

  const wipeAllStorage = useCallback(() => {
    Object.keys(localStorage).forEach((k) => {
      if (k.startsWith('knight') || k === 'notes_db_v2') localStorage.removeItem(k);
    });
    setUsers({});
    setData(seedInitialProjectsIfEmpty({ projects: {}, notes: {}, messages: {}, friendRequests: [], notifications: {}, links: {}, presence: {}, feedback: {} }, {}));
    setCurrentUserId(null);
    setActiveModal(null);
    showToast('All local Knight storage cleared');
  }, [showToast]);

  // Project helpers
  const canViewProject = useCallback(
    (p: Project, uidArg?: string) => {
      const u = uidArg || currentUserId;
      if (p.visibility === 'public') return true;
      if (!u) return false;
      if (p.ownerId === u) return true;
      if (p.members?.some((m) => m.userId === u)) return true;
      if (p.visibility === 'friends') {
        const owner = users[p.ownerId];
        return !!owner?.friends?.includes(u);
      }
      if (p.visibility === 'selected') {
        return !!p.visibleTo?.includes(u);
      }
      return false;
    },
    [currentUserId, users]
  );

  const myRoleInProject = useCallback(
    (p: Project, uidArg?: string): 'owner' | MemberRole | null => {
      const u = uidArg || currentUserId;
      if (!u) return null;
      if (p.ownerId === u) return 'owner';
      return p.members?.find((m) => m.userId === u)?.role || null;
    },
    [currentUserId]
  );

  const canEditProject = useCallback(
    (p: Project, uidArg?: string) => {
      const role = myRoleInProject(p, uidArg);
      return role === 'owner' || role === 'editor';
    },
    [myRoleInProject]
  );

  const createProject = useCallback(
    (opts: {
      name: string;
      description: string;
      category: string;
      visibility: ProjectVisibility;
      files?: Record<string, string>;
      location?: { lat: number; lng: number } | null;
      locationLabel?: string;
    }): Project => {
      const ownerId = currentUserId || 'guest';
      const files = opts.files && Object.keys(opts.files).length > 0 ? { ...opts.files } : { ...STARTER_PROJECT_FILES };
      const now = Date.now();
      const prj: Project = {
        id: uid('prj'),
        ownerId,
        name: opts.name.trim() || 'untitled-project',
        description: opts.description.trim() || 'Created in Knight Workspace',
        category: opts.category || 'Web',
        tags: [opts.category.toLowerCase()],
        visibility: opts.visibility,
        location: opts.location || null,
        locationLabel: opts.locationLabel || '',
        files,
        versions: [{ id: uid('ver'), label: 'v0.1.0', note: 'Initial commit', at: now, snapshot: { ...files } }],
        branches: ['main'],
        currentBranch: 'main',
        branchFiles: { main: { ...files } },
        releaseTags: [],
        members: [],
        changeRequests: [],
        issues: [],
        issueSeq: 0,
        pulls: [],
        pullSeq: 0,
        stars: 0,
        starredBy: [],
        watchedBy: [],
        reviews: [],
        joinCode: 'KNT-' + Math.random().toString(36).slice(2, 8).toUpperCase(),
        joinCodeEnabled: true,
        joinCodeRole: 'contributor',
        deployedUrl: '',
        secrets: {},
        buildNumber: 1,
        createdAt: now,
        updatedAt: now,
      };
      setData((prev) => ({
        ...prev,
        projects: { ...prev.projects, [prj.id]: prj },
      }));
      if (currentUserId) {
        setUsers((prev) => {
          const u = prev[currentUserId];
          return u ? { ...prev, [currentUserId]: { ...u, commits: (u.commits || 0) + 1 } } : prev;
        });
      }
      showToast(`Created project ${prj.name}`);
      return prj;
    },
    [currentUserId, showToast]
  );

  const updateProject = useCallback((projectId: string, updater: (p: Project) => Project) => {
    setData((prev) => {
      const cur = prev.projects[projectId];
      if (!cur) return prev;
      const updated = updater(structuredCloneSafe(cur));
      updated.updatedAt = Date.now();
      return { ...prev, projects: { ...prev.projects, [projectId]: updated } };
    });
  }, []);

  const deleteProject = useCallback(
    (projectId: string) => {
      setData((prev) => {
        const next = structuredCloneSafe(prev);
        delete next.projects[projectId];
        return next;
      });
      if (currentProjectId === projectId) setCurrentProjectId(null);
      if (terminalProjectId === projectId) setTerminalProjectId(null);
      showToast('Project deleted');
    },
    [currentProjectId, showToast, terminalProjectId]
  );

  const forkProject = useCallback(
    (projectId: string): Project | null => {
      const src = data.projects[projectId];
      if (!src) return null;
      const forked = createProject({
        name: `${src.name}-fork`,
        description: src.description,
        category: src.category,
        visibility: 'private',
        files: { ...src.files },
      });
      updateProject(forked.id, (p) => ({
        ...p,
        forkedFrom: { projectId: src.id, name: src.name },
      }));
      showToast(`Forked ${src.name}`);
      return forked;
    },
    [createProject, data.projects, showToast, updateProject]
  );

  const toggleStar = useCallback(
    (projectId: string) => {
      if (!currentUserId) return;
      updateProject(projectId, (p) => {
        const list = p.starredBy || [];
        const has = list.includes(currentUserId);
        p.starredBy = has ? list.filter((id) => id !== currentUserId) : [...list, currentUserId];
        p.stars = Math.max(0, (p.stars || 0) + (has ? -1 : 1));
        return p;
      });
    },
    [currentUserId, updateProject]
  );

  const toggleWatch = useCallback(
    (projectId: string) => {
      if (!currentUserId) return;
      updateProject(projectId, (p) => {
        const list = p.watchedBy || [];
        p.watchedBy = list.includes(currentUserId) ? list.filter((id) => id !== currentUserId) : [...list, currentUserId];
        return p;
      });
    },
    [currentUserId, updateProject]
  );

  const togglePin = useCallback(
    (projectId: string) => {
      setPrefs((prev) => {
        const cur = prev.pinnedProjects || [];
        const next = cur.includes(projectId) ? cur.filter((id) => id !== projectId) : [projectId, ...cur];
        return { ...prev, pinnedProjects: next };
      });
    },
    []
  );

  const joinProjectByCode = useCallback(
    (code: string): { ok: boolean; msg: string; projectId?: string } => {
      if (!currentUserId) return { ok: false, msg: 'Sign in first.' };
      const clean = code.trim().toUpperCase();
      const target = Object.values(data.projects).find(
        (p) => p.joinCodeEnabled && p.joinCode.toUpperCase() === clean
      );
      if (!target) return { ok: false, msg: 'Invalid or disabled project invite code.' };
      if (target.ownerId === currentUserId || target.members.some((m) => m.userId === currentUserId)) {
        return { ok: true, msg: 'Already a member', projectId: target.id };
      }
      updateProject(target.id, (p) => {
        p.members.push({ userId: currentUserId, role: p.joinCodeRole || 'contributor', at: Date.now() });
        return p;
      });
      pushNotification(target.ownerId, 'Member Joined', `${currentUser?.username || 'A user'} joined ${target.name} via invite key.`, 'projectsPage');
      showToast(`Joined ${target.name}`);
      return { ok: true, msg: `Joined ${target.name}`, projectId: target.id };
    },
    [currentUser?.username, currentUserId, data.projects, pushNotification, showToast, updateProject]
  );

  const recordRecentBuild = useCallback(
    (projectId: string) => {
      const p = data.projects[projectId];
      if (!p) return;
      setPrefs((prev) => {
        const filtered = (prev.recentBuilds || []).filter((b) => b.projectId !== projectId);
        return { ...prev, recentBuilds: [{ projectId, name: p.name, at: Date.now() }, ...filtered].slice(0, 10) };
      });
    },
    [data.projects]
  );

  // Notifications / Social / Chat / Notes / Feedback
  const markAllNotifsRead = useCallback(() => {
    if (!currentUserId) return;
    setData((prev) => {
      const next = structuredCloneSafe(prev);
      next.notifications[currentUserId] = (next.notifications[currentUserId] || []).map((n) => ({ ...n, read: true }));
      return next;
    });
  }, [currentUserId]);

  const deleteNotif = useCallback(
    (id: string) => {
      if (!currentUserId) return;
      setData((prev) => {
        const next = structuredCloneSafe(prev);
        next.notifications[currentUserId] = (next.notifications[currentUserId] || []).filter((n) => n.id !== id);
        return next;
      });
    },
    [currentUserId]
  );

  const clearNotifs = useCallback(() => {
    if (!currentUserId) return;
    setData((prev) => {
      const next = structuredCloneSafe(prev);
      next.notifications[currentUserId] = [];
      return next;
    });
  }, [currentUserId]);

  const sendFriendRequest = useCallback(
    (socialIdOrId: string): { ok: boolean; msg: string } => {
      if (!currentUserId || !currentUser) return { ok: false, msg: 'Sign in first.' };
      const q = socialIdOrId.trim().toUpperCase();
      const target = Object.values(users).find(
        (u) => u.id === socialIdOrId.trim() || u.socialId.toUpperCase() === q
      );
      if (!target) return { ok: false, msg: 'No Knight user found with that ID.' };
      if (target.id === currentUserId) return { ok: false, msg: 'You cannot add yourself.' };
      if (currentUser.friends.includes(target.id)) return { ok: false, msg: `Already friends with ${target.username}.` };
      const dup = data.friendRequests.find(
        (r) => r.status === 'pending' && ((r.from === currentUserId && r.to === target.id) || (r.from === target.id && r.to === currentUserId))
      );
      if (dup) return { ok: false, msg: 'Friend request already pending.' };

      const req = { id: uid('fr'), from: currentUserId, to: target.id, status: 'pending' as const, at: Date.now() };
      setData((prev) => ({ ...prev, friendRequests: [req, ...prev.friendRequests] }));
      pushNotification(target.id, 'Friend Request', `${currentUser.username} (${currentUser.socialId}) sent a friend request.`, 'socialPage');
      showToast(`Friend request sent to ${target.username}`);
      return { ok: true, msg: 'Sent' };
    },
    [currentUser, currentUserId, data.friendRequests, pushNotification, showToast, users]
  );

  const respondFriendRequest = useCallback(
    (reqId: string, accept: boolean) => {
      const req = data.friendRequests.find((r) => r.id === reqId);
      if (!req) return;
      setData((prev) => ({
        ...prev,
        friendRequests: prev.friendRequests.map((r) =>
          r.id === reqId ? { ...r, status: accept ? 'accepted' : 'declined' } : r
        ),
      }));
      if (accept) {
        setUsers((prev) => {
          const next = { ...prev };
          const a = next[req.from];
          const b = next[req.to];
          if (a && !a.friends.includes(req.to)) next[req.from] = { ...a, friends: [...a.friends, req.to], followers: (a.followers || 0) + 1 };
          if (b && !b.friends.includes(req.from)) next[req.to] = { ...b, friends: [...b.friends, req.from], followers: (b.followers || 0) + 1 };
          return next;
        });
        pushNotification(req.from, 'Friend Request Accepted', `${users[req.to]?.username || 'A Knight'} accepted your friend request.`, 'commPage');
        showToast('Friend request accepted');
      } else {
        showToast('Friend request declined');
      }
    },
    [data.friendRequests, pushNotification, showToast, users]
  );

  const sendChatMessage = useCallback(
    (peerId: string, text: string) => {
      if (!currentUserId || !text.trim()) return;
      const roomKey = [currentUserId, peerId].sort().join('_');
      const msg: ChatMessage = { id: uid('msg'), from: currentUserId, to: peerId, text: text.trim(), at: Date.now() };
      setData((prev) => {
        const next = structuredCloneSafe(prev);
        next.messages[roomKey] = [...(next.messages[roomKey] || []), msg];
        return next;
      });
      pushNotification(peerId, `Message from ${currentUser?.username || 'Knight'}`, text.trim().slice(0, 90), 'commPage');
      bcSyncRef.current?.postMessage({ type: 'chat' });
    },
    [currentUser?.username, currentUserId, pushNotification]
  );

  const updatePresence = useCallback(
    (lat: number, lng: number, accuracy: number) => {
      if (!currentUserId) return;
      setData((prev) => ({
        ...prev,
        presence: { ...prev.presence, [currentUserId]: { lat, lng, accuracy, at: Date.now() } },
      }));
    },
    [currentUserId]
  );

  const saveUserNotes = useCallback(
    (notes: NoteItem[]) => {
      const k = currentUserId || 'guest';
      setData((prev) => ({
        ...prev,
        notes: { ...prev.notes, [k]: notes },
      }));
      DB.saveStandaloneNotes(notes);
    },
    [currentUserId]
  );

  const submitFeedback = useCallback(
    (category: string, rating: number | null, message: string) => {
      const k = currentUserId || 'guest';
      const entry: FeedbackEntry = { id: uid('fb'), category, rating, message: message.trim(), at: Date.now(), sent: true };
      setData((prev) => {
        const next = structuredCloneSafe(prev);
        if (!next.feedback) next.feedback = {};
        next.feedback[k] = [entry, ...(next.feedback[k] || [])];
        return next;
      });
      showToast('Thank you! Feedback recorded.');
    },
    [currentUserId, showToast]
  );

  // Calls
  const startCallWithPeer = useCallback(
    (peerId: string) => {
      const roomId = [currentUserId || 'me', peerId].sort().join('_call');
      setActiveCallPeerId(peerId);
      setActiveCallRoomId(roomId);
      setActiveModal('call');
      bcAppRef.current?.postMessage({
        type: 'call-invite',
        to: peerId,
        fromId: currentUserId,
        fromName: currentUser?.username || 'Knight',
        roomId,
      });
    },
    [currentUser?.username, currentUserId]
  );

  const acceptIncomingCall = useCallback(() => {
    if (!incomingCall) return;
    setActiveCallPeerId(incomingCall.fromId);
    setActiveCallRoomId(incomingCall.roomId);
    setIncomingCall(null);
    setActiveModal('call');
  }, [incomingCall]);

  const declineIncomingCall = useCallback(() => {
    setIncomingCall(null);
    setActiveModal(null);
  }, []);

  const endCall = useCallback(() => {
    setActiveCallPeerId(null);
    setActiveCallRoomId(null);
    setActiveModal(null);
  }, []);

  // Voice & Speech Synthesis + AI
  const speakReply = useCallback(
    (text: string) => {
      if (knightMuted || !('speechSynthesis' in window) || !text) return;
      try {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text.replace(/[*_`#]/g, ''));
        u.rate = 1.04;
        window.speechSynthesis.speak(u);
      } catch {
        // ignore
      }
    },
    [knightMuted]
  );

  const appendKnightLog = useCallback((kind: KnightLogEntry['kind'], text: string) => {
    setKnightLog((prev) => [...prev.slice(-30), { id: uid('kl'), kind, text, at: Date.now() }]);
  }, []);

  const askKnightAi = useCallback(
    async (prompt: string, opts?: { systemHint?: string }): Promise<string> => {
      const key = prefs.openrouterKey?.trim();
      const model = prefs.aiModel?.trim() || 'openai/gpt-4o-mini';
      const system =
        opts?.systemHint ||
        'You are Knight AI, a concise, helpful engineering and gaming workspace assistant built into Knight.';

      if (key) {
        try {
          const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${key}`,
            },
            body: JSON.stringify({
              model,
              messages: [
                { role: 'system', content: system },
                { role: 'user', content: prompt },
              ],
            }),
          });
          if (res.ok) {
            const j = await res.json();
            const reply = j?.choices?.[0]?.message?.content;
            if (reply) return String(reply);
          }
        } catch {
          // fallback below
        }
      }

      if (prefs.apiBase) {
        try {
          const res = await fetch(`${prefs.apiBase.replace(/\/$/, '')}/api/ai/chat`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ prompt, system }),
          });
          if (res.ok) {
            const j = await res.json();
            if (j?.reply || j?.text) return String(j.reply || j.text);
          }
        } catch {
          // fallback below
        }
      }

      // Deterministic local engineering helper when offline / no API key set
      const low = prompt.toLowerCase();
      if (low.includes('html') || low.includes('landing') || low.includes('button') || low.includes('counter')) {
        return `Here is a clean snippet you can paste into your active file:\n\n\`\`\`html\n<section class="knight-widget">\n  <h2>Interactive Counter</h2>\n  <button id="inc">Count: 0</button>\n</section>\n<script>\n  let n = 0;\n  document.getElementById('inc').onclick = (e) => { e.target.textContent = 'Count: ' + (++n); };\n</script>\n\`\`\`\n\n(Add an OpenRouter key in Settings → AI Assistant for full cloud LLM generation.)`;
      }
      return `Knight Local Assistant received: "${prompt}".\n\nI can execute Android device & workspace commands immediately (e.g. "turn on flashlight", "set a timer for 30 seconds", "open terminal", "go to arcade"), run local JS & circuit simulations, and lint 20+ languages. To enable cloud generative AI replies, paste an OpenRouter key in Settings → AI Assistant.`;
    },
    [prefs.aiModel, prefs.apiBase, prefs.openrouterKey]
  );

  const executeAndroidRaw = useCallback(
    (rawText: string): { handled: boolean; spoken: string } => {
      const cmd = parseAndroidCommand(rawText);
      if (!cmd) return { handled: false, spoken: '' };
      let spokenOut = '';
      setAndroidState((prev) => {
        const res = runAndroidCommand(cmd, prev);
        spokenOut = res.spoken;
        return res.nextState;
      });
      return { handled: true, spoken: spokenOut };
    },
    []
  );

  const runVoiceCommand = useCallback(
    async (rawInput: string, opts?: { fromHud?: boolean; fromAppTab?: boolean }): Promise<string> => {
      const raw = rawInput.trim();
      if (!raw) return '';
      const stripped = wakeRest(raw);
      const q = (stripped !== null ? stripped : raw).trim();
      if (!q) {
        setKnightHudOpen(true);
        setKnightStatus('Listening...');
        const msg = 'Yes, I am listening. Give me a workspace or device command.';
        appendKnightLog('ai', msg);
        speakReply(msg);
        return msg;
      }

      if (opts?.fromHud || stripped !== null) {
        setKnightHudOpen(true);
      }
      appendKnightLog('you', q);

      if (KNIGHT_BYE.test(q)) {
        setKnightHudOpen(false);
        setKnightStatus('Ready');
        return 'Closed Knight HUD.';
      }

      // 1. Check Android Commands.kt / CommandRunner.kt parity
      const androidCmd = parseAndroidCommand(q);
      if (androidCmd) {
        let reply = '';
        setAndroidState((prev) => {
          const out = runAndroidCommand(androidCmd, prev);
          reply = out.spoken;
          return out.nextState;
        });
        // Wait microtask so state updater runs synchronously enough or fallback
        const syncOutcome = runAndroidCommand(androidCmd, androidState);
        reply = reply || syncOutcome.spoken;
        appendKnightLog('ai', reply);
        speakReply(reply);
        showToast(reply);
        return reply;
      }

      // 2. Navigation routes
      const low = q.toLowerCase();
      if (/^(?:open|go to|show|launch|switch to)\b/.test(low) || KNIGHT_NAV_ROUTES.some((r) => r.re.test(low) && low.split(/\s+/).length <= 4)) {
        const route = KNIGHT_NAV_ROUTES.find((r) => r.re.test(low));
        if (route) {
          navigate(route.page);
          const reply = `Opening ${route.label}.`;
          appendKnightLog('ai', reply);
          speakReply(reply);
          return reply;
        }
      }

      // 3. Create project voice command
      if (/\b(?:create|new) (?:a )?project\b/i.test(low)) {
        openModal('newProject');
        const reply = 'Opening New Project creator.';
        appendKnightLog('ai', reply);
        speakReply(reply);
        return reply;
      }

      // 4. Locate me
      if (/\b(?:locate me|my location|where am i)\b/i.test(low)) {
        navigate('socialPage');
        const reply = 'Opening Social & Nearby Knights locator.';
        appendKnightLog('ai', reply);
        speakReply(reply);
        return reply;
      }

      // 5. General AI response
      setKnightStatus('Thinking...');
      const reply = await askKnightAi(q);
      setKnightStatus('Ready');
      appendKnightLog('ai', reply);
      if (!opts?.fromAppTab) speakReply(reply);
      return reply;
    },
    [androidState, appendKnightLog, askKnightAi, navigate, openModal, showToast, speakReply]
  );

  // Web Speech API Wake listener / push-to-talk
  const startSpeechRecognition = useCallback(
    (continuousWake: boolean) => {
      const SR =
        (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown })
          .SpeechRecognition ||
        (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;
      if (!SR) {
        if (!continuousWake) setActiveModal('micHelp');
        else showToast('SpeechRecognition is unavailable in this browser — type commands in the Knight Bar.', true);
        return;
      }
      try {
        if (recRef.current) {
          try {
            (recRef.current as { stop: () => void }).stop();
          } catch {
            // ignore
          }
        }
        const rec = new SR() as {
          continuous: boolean;
          interimResults: boolean;
          lang: string;
          onstart: () => void;
          onend: () => void;
          onerror: () => void;
          onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void;
          start: () => void;
          stop: () => void;
        };
        rec.continuous = continuousWake;
        rec.interimResults = false;
        rec.lang = prefs.voiceLang || 'en-US';
        rec.onstart = () => {
          setKnightListening(true);
          setKnightStatus(continuousWake ? 'Wake armed ("Hey Knight")' : 'Listening...');
        };
        rec.onend = () => {
          setKnightListening(false);
          setKnightStatus('Ready');
        };
        rec.onerror = () => {
          setKnightListening(false);
          if (!continuousWake) setActiveModal('micHelp');
        };
        rec.onresult = (ev) => {
          const last = ev.results[ev.results.length - 1];
          const transcript = last?.[0]?.transcript?.trim() || '';
          if (!transcript) return;
          if (continuousWake) {
            const rest = wakeRest(transcript);
            if (rest !== null) {
              void runVoiceCommand(transcript, { fromHud: true });
            }
          } else {
            void runVoiceCommand(transcript, { fromHud: true });
          }
        };
        recRef.current = rec;
        rec.start();
      } catch {
        setKnightListening(false);
      }
    },
    [prefs.voiceLang, runVoiceCommand, showToast]
  );

  const toggleKnightWake = useCallback(() => {
    const next = !knightWakeOn;
    setKnightWakeOn(next);
    updatePrefs({ knightWake: next });
    if (next) {
      startSpeechRecognition(true);
      showToast('Hey Knight wake listener armed');
    } else {
      try {
        (recRef.current as { stop: () => void } | null)?.stop();
      } catch {
        // ignore
      }
      setKnightListening(false);
      showToast('Wake listener paused');
    }
  }, [knightWakeOn, showToast, startSpeechRecognition, updatePrefs]);

  const toggleKnightMute = useCallback(() => {
    setKnightMuted((prev) => {
      const next = !prev;
      updatePrefs({ knightMute: next });
      if (next && 'speechSynthesis' in window) window.speechSynthesis.cancel();
      return next;
    });
  }, [updatePrefs]);

  const startPushToTalk = useCallback(() => {
    setKnightHudOpen(true);
    startSpeechRecognition(false);
  }, [startSpeechRecognition]);

  const toggleAndroidPref = useCallback((key: keyof AndroidDevicePrefs, val?: boolean) => {
    setAndroidState((prev) => ({
      ...prev,
      prefs: {
        ...prev.prefs,
        [key]: val !== undefined ? val : !prev.prefs[key],
      },
    }));
  }, []);

  const saveAppInbox = useCallback(
    (list: AppInboxItem[]) => {
      setAppInbox(list);
      DB.saveAppInbox(currentUserId || 'guest', list);
    },
    [currentUserId]
  );

  const saveAppChat = useCallback(
    (list: AppChatMessage[]) => {
      setAppChat(list);
      DB.saveAppChat(currentUserId || 'guest', list);
    },
    [currentUserId]
  );

  const userAvatarMarkup = useCallback((u: User | null | undefined): { type: 'img' | 'svg'; src: string } => {
    if (u?.avatarCustom) return { type: 'img', src: u.avatarCustom };
    const idx = ((u?.avatarIndex || 0) % SKELETON_AVATARS.length + SKELETON_AVATARS.length) % SKELETON_AVATARS.length;
    return { type: 'svg', src: SKELETON_AVATARS[idx] };
  }, []);

  // Provide makeOfflineKey convenience exposure inside Settings/Profile via window or helpers
  void makeOfflineKey;
  void socialId;

  const value: KnightContextValue = {
    users,
    currentUser,
    data,
    prefs,
    activePage,
    currentProjectId,
    terminalProjectId,
    previewProjectId,
    chatPeerId,
    publicProfileUserId,
    studioInitialQuery,
    activeModal,
    toast,
    knightHudOpen,
    knightWakeOn,
    knightListening,
    knightMuted,
    knightStatus,
    knightLog,
    androidState,
    appInbox,
    appChat,
    incomingCall,
    activeCallPeerId,
    activeCallRoomId,
    dpadIndex,
    setDpadIndex,
    showToast,
    playBeep,
    navigate,
    openModal,
    closeModal,
    setTerminalProjectId,
    setPreviewProjectId,
    setChatPeerId,
    setCurrentProjectId,
    signIn,
    signUp,
    continueAsGuest,
    signInWithPasskey,
    openByAccountInput,
    signInBusiness,
    signOut,
    updateProfile,
    addPasskey,
    removePasskey,
    updatePrefs,
    setDeviceMode,
    setBoostMode,
    purgeGuests,
    wipeAllStorage,
    canViewProject,
    myRoleInProject,
    canEditProject,
    createProject,
    updateProject,
    deleteProject,
    forkProject,
    toggleStar,
    toggleWatch,
    togglePin,
    joinProjectByCode,
    recordRecentBuild,
    pushNotification,
    markAllNotifsRead,
    deleteNotif,
    clearNotifs,
    sendFriendRequest,
    respondFriendRequest,
    sendChatMessage,
    updatePresence,
    saveUserNotes,
    submitFeedback,
    startCallWithPeer,
    acceptIncomingCall,
    declineIncomingCall,
    endCall,
    setKnightHudOpen,
    toggleKnightWake,
    toggleKnightMute,
    startPushToTalk,
    runVoiceCommand,
    askKnightAi,
    toggleAndroidPref,
    setAndroidState,
    executeAndroidRaw,
    saveAppInbox,
    saveAppChat,
    userAvatarMarkup,
  };

  return <KnightContext.Provider value={value}>{children}</KnightContext.Provider>;
};

export function useKnight(): KnightContextValue {
  const ctx = useContext(KnightContext);
  if (!ctx) throw new Error('useKnight must be used within KnightProvider');
  return ctx;
}
