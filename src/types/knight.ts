export type UserRole = 'Coder' | 'Gamer' | 'Both' | 'Guest';
export type ProjectVisibility = 'public' | 'friends' | 'selected' | 'private';
export type MemberRole = 'viewer' | 'contributor' | 'editor';
export type DeviceType = 'Laptop' | 'Desktop' | 'Smartphone' | 'Tablet' | 'Console' | 'Handheld';
export type BoostMode = 'balanced' | 'performance' | 'saver' | 'gaming' | 'coding' | 'editing' | 'night';

export type PageId =
  | 'dashboard'
  | 'terminalPage'
  | 'studioPage'
  | 'projectsPage'
  | 'projectDetailPage'
  | 'previewPage'
  | 'arcadePage'
  | 'hardwarePage'
  | 'knightAppPage'
  | 'commPage'
  | 'socialPage'
  | 'notesPage'
  | 'linkDeployerPage'
  | 'settingsPage'
  | 'aboutPage'
  | 'aboutAiPage'
  | 'notFoundPage';

export interface UserPasskey {
  id: string;
  label: string;
  createdAt: number;
}

export interface UserLinks {
  github?: string;
  instagram?: string;
  discord?: string;
  website?: string;
}

export interface User {
  id: string;
  email: string;
  username: string;
  role: UserRole;
  passHash: string;
  socialId: string;
  avatarIndex: number;
  avatarCustom?: string;
  bio?: string;
  links?: UserLinks;
  friends: string[];
  level: number;
  followers: number;
  commits: number;
  passkeys?: UserPasskey[];
  guest?: boolean;
  admin?: boolean;
  remote?: boolean;
  createdAt: number;
  lastSeen: number;
}

export interface Session {
  userId: string;
  exp: number;
}

export interface ProjectVersion {
  id: string;
  label: string;
  note: string;
  at: number;
  snapshot: Record<string, string>;
}

export interface ProjectMember {
  userId: string;
  role: MemberRole;
  at: number;
}

export interface ChangeRequest {
  id: string;
  by: string;
  file: string;
  before: string;
  after: string;
  status: 'pending' | 'accepted' | 'rejected';
  viaAi?: boolean;
  at: number;
}

export interface ProjectReview {
  by: string;
  rating: number;
  comment: string;
  at: number;
}

export interface IssueComment {
  by: string;
  text: string;
  at: number;
}

export interface ProjectIssue {
  number: number;
  title: string;
  body: string;
  by: string;
  at: number;
  state: 'open' | 'closed';
  labels: string[];
  comments: IssueComment[];
}

export interface PullComment {
  by: string;
  text: string;
  at: number;
  review?: '' | 'approved' | 'changes';
}

export interface ProjectPull {
  number: number;
  title: string;
  body: string;
  from: string;
  to: string;
  by: string;
  at: number;
  state: 'open' | 'merged' | 'closed';
  comments: PullComment[];
  baseSnap?: Record<string, string>;
  headSnap?: Record<string, string>;
  mergedAt?: number;
  mergedBy?: string;
}

export interface ReleaseTag {
  name: string;
  note: string;
  at: number;
  by: string;
  branch: string;
  snapshot: Record<string, string>;
}

export interface Project {
  id: string;
  backendId?: string;
  ownerId: string;
  name: string;
  description: string;
  category: string;
  tags: string[];
  visibility: ProjectVisibility;
  visibleTo?: string[];
  location?: { lat: number; lng: number } | null;
  locationLabel?: string;
  files: Record<string, string>;
  versions: ProjectVersion[];
  branches?: string[];
  currentBranch?: string;
  branchFiles?: Record<string, Record<string, string>>;
  releaseTags?: ReleaseTag[];
  members: ProjectMember[];
  changeRequests: ChangeRequest[];
  issues?: ProjectIssue[];
  issueSeq?: number;
  pulls?: ProjectPull[];
  pullSeq?: number;
  stars: number;
  starredBy: string[];
  watchedBy?: string[];
  reviews: ProjectReview[];
  joinCode: string;
  joinCodeEnabled: boolean;
  joinCodeRole: MemberRole;
  deployedUrl: string;
  secrets?: Record<string, string>;
  buildNumber?: number;
  forkedFrom?: { projectId: string; name: string };
  createdAt: number;
  updatedAt: number;
}

export interface ChatMessage {
  id: string;
  from: string;
  to?: string;
  text: string;
  at: number;
}

export interface FriendRequest {
  id: string;
  from: string;
  to: string;
  status: 'pending' | 'accepted' | 'declined';
  at: number;
}

export interface NotificationItem {
  id: string;
  title: string;
  desc: string;
  route?: string;
  read: boolean;
  at: number;
}

export interface PresenceRecord {
  lat: number;
  lng: number;
  accuracy: number;
  at: number;
}

export interface FeedbackEntry {
  id: string;
  category: string;
  rating: number | null;
  message: string;
  at: number;
  sent: boolean;
}

export interface MindMapNode {
  id: string;
  x: number;
  y: number;
  text: string;
}

export interface MindMapData {
  nodes: MindMapNode[];
  edges: [string, string][];
}

export interface NoteItem {
  id: string;
  title: string;
  body: string;
  type: 'note' | 'code' | 'mindmap' | 'learning';
  language?: string | null;
  source?: string;
  mindmap?: MindMapData;
  tags: string[];
  location?: string;
  pinned: boolean;
  completed: boolean;
  at: number;
}

export interface KnightData {
  projects: Record<string, Project>;
  notes: Record<string, NoteItem[]>;
  messages: Record<string, ChatMessage[]>;
  friendRequests: FriendRequest[];
  notifications: Record<string, NotificationItem[]>;
  links: Record<string, unknown>;
  presence: Record<string, PresenceRecord>;
  feedback?: Record<string, FeedbackEntry[]>;
}

export interface RecentBuild {
  projectId: string;
  name: string;
  at: number;
}

export interface KnightPrefs {
  device?: DeviceType;
  boostMode?: BoostMode;
  defaultPage?: PageId | 'dashboard';
  errorSound?: boolean;
  compactCards?: boolean;
  reduceMotion?: boolean;
  notifEnabled?: boolean;
  showSocialId?: boolean;
  pinnedProjects?: string[];
  recentBuilds?: RecentBuild[];
  openrouterKey?: string;
  aiModel?: string;
  puterEnabled?: boolean;
  puterModel?: string;
  apiBase?: string;
  wsBase?: string;
  terminalPin?: string;
  voiceLang?: string;
  knightWake?: boolean;
  knightMute?: boolean;
  followPromptSeen?: boolean;
  cameraDeviceId?: string;
  micDeviceId?: string;
}

export interface AppInboxMessage {
  who: string;
  text: string;
  at: number;
  pending?: boolean;
}

export interface AppInboxItem {
  id: string;
  from: string;
  title: string;
  text: string;
  route?: string;
  projectId?: string;
  at: number;
  read: boolean;
  thread: AppInboxMessage[];
}

export interface AppChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface LintIssue {
  line: number;
  col: number;
  severity: 'error' | 'warning';
  message: string;
}

export interface AndroidDevicePrefs {
  background: boolean;
  autostart: boolean;
  control: boolean;
  screenshots: boolean;
  accessibility: boolean;
  overlay: boolean;
  micGranted: boolean;
}

export interface ActiveAlarm {
  id: string;
  hour: number;
  minute: number;
  label: string;
}

export interface ActiveTimer {
  id: string;
  totalSec: number;
  remainingSec: number;
  startedAt: number;
  done: boolean;
}

export interface AndroidDeviceState {
  prefs: AndroidDevicePrefs;
  torchOn: boolean;
  volume: number; // 0..100
  muted: boolean;
  mediaPlaying: boolean;
  mediaTrack: string;
  locked: boolean;
  currentScreen: 'home' | 'back' | 'recents' | 'notifications' | 'quick_settings' | 'app';
  activeExternalApp: string | null;
  lastScreenshotAt: number | null;
  alarms: ActiveAlarm[];
  timers: ActiveTimer[];
  scrollOffset: number;
  lastIntent: string | null;
  screenContent: string[];
}

export type CircuitPartType = 'battery' | 'resistor' | 'led' | 'diode' | 'switch' | 'bulb' | 'buzzer';

export interface CircuitPart {
  id: string;
  type: CircuitPartType;
  x: number;
  y: number;
  rot: number;
  label: string;
  V?: number;
  R?: number;
  color?: 'red' | 'yellow' | 'green' | 'blue' | 'white';
  closed?: boolean;
  W?: number;
}

export interface CircuitState {
  parts: CircuitPart[];
  wires: [string, string][];
}

export interface CircuitFault {
  sev: 'fault' | 'warn' | 'info' | 'ok';
  part?: string;
  title: string;
  fix?: string;
  ev?: string;
}

export interface CircuitPartSim {
  va: number;
  vb: number;
  i: number;
  p: number;
}

export interface CircuitSimResult {
  ok: boolean;
  parts: Record<string, CircuitPartSim>;
  faults: CircuitFault[];
  nodeV: Record<string, number>;
  short?: boolean;
}

export type PcbLayer = 'F.Cu' | 'B.Cu';

export type PcbFootprintType =
  | 'mcu_esp32'
  | 'usb_c'
  | 'resistor_0805'
  | 'cap_0805'
  | 'led_0805'
  | 'ldo_sot223'
  | 'header_4'
  | 'button_tact'
  | 'mount_hole'
  | 'ic_555';

export interface PcbPad {
  id: string;
  num: string;
  rx: number;
  ry: number;
  w?: number;
  h?: number;
  drill?: number;
  net: string;
  shape?: 'rect' | 'circle';
}

export interface PcbComponent {
  id: string;
  ref: string;
  value: string;
  footprint: PcbFootprintType;
  x: number; // mm from top-left of board
  y: number; // mm from top-left of board
  rot: number; // degrees
  layer: PcbLayer;
  pads: PcbPad[];
}

export interface PcbTrace {
  id: string;
  net: string;
  layer: PcbLayer;
  width: number; // mm
  points: [number, number][]; // mm coordinates
}

export interface PcbBoard {
  name: string;
  description: string;
  widthMm: number;
  heightMm: number;
  components: PcbComponent[];
  traces: PcbTrace[];
}

export interface PcbDrcIssue {
  sev: 'error' | 'warn' | 'ok';
  title: string;
  detail: string;
}

