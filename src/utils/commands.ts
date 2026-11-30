import type { AndroidDeviceState, PageId } from '../types/knight';
import { uid } from './crypto';

/**
 * Direct port of Android Kotlin Commands.kt + CommandRunner.kt + Web Knight Voice Rules.
 */
export const WAKE_RE =
  /(?:^|\s)(?:hey|hay|hei|hi|hello|ok|okay|yo|ey|हे|हेय|हाय|हैलो|ओके)[\s,.!?]*(?:knight|knights|night|nights|nite|nate|nait|नाइट|नाईट|नाइट्स|नाईट्स)(?=\s|$|[\s,.!?])[,.!? ]*(.*)$/i;

export const KNIGHT_BYE = /^(?:bye|goodbye|exit|close|cancel|stop|never ?mind|go away|shut up|sleep)\b/i;

export interface AndroidCmd {
  op:
    | 'alarm'
    | 'timer'
    | 'torch'
    | 'text'
    | 'call'
    | 'volume'
    | 'media'
    | 'home'
    | 'back'
    | 'recents'
    | 'notifications'
    | 'quick_settings'
    | 'screenshot'
    | 'lock'
    | 'scroll'
    | 'click'
    | 'read_screen'
    | 'settings'
    | 'time'
    | 'open_app';
  arg: string;
}

export function wakeRest(raw: string | null | undefined): string | null {
  const m = WAKE_RE.exec(' ' + (raw || '').trim());
  return m ? (m[1] || '').trim() : null;
}

export function parseAndroidCommand(raw: string): AndroidCmd | null {
  const t =
    ' ' +
    raw
      .toLowerCase()
      .replace(/[.,!?]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim() +
    ' ';

  // Alarm: "set an alarm for 7:30 am"
  const alarmM = /\bset (?:an? )?alarm (?:for|at) (\d{1,2})(?::(\d{2}))? ?(am|pm)?/.exec(t);
  if (alarmM) {
    let h = parseInt(alarmM[1], 10);
    const min = alarmM[2] ? parseInt(alarmM[2], 10) : 0;
    const ap = alarmM[3] || '';
    if (ap === 'pm' && h < 12) h += 12;
    if (ap === 'am' && h === 12) h = 0;
    return { op: 'alarm', arg: `${h}:${min}` };
  }

  // Timer: "set a timer for 5 minutes"
  const timerM = /\bset (?:an? )?timer (?:for )?(\d+) (second|minute|hour)/.exec(t);
  if (timerM) {
    const n = parseInt(timerM[1], 10);
    const mul = timerM[2].startsWith('hour') ? 3600 : timerM[2].startsWith('minute') ? 60 : 1;
    return { op: 'timer', arg: String(n * mul) };
  }

  if (/\b(flashlight|torch|flash light)\b/.test(t)) {
    return { op: 'torch', arg: t.includes(' off ') ? 'off' : 'on' };
  }

  const textM = /\b(?:send (?:a )?(?:text|message) to|text|message) ([a-z0-9 ]+?) (?:saying|that says|say) (.+)/.exec(t);
  if (textM) {
    return { op: 'text', arg: `${textM[1].trim()}|${textM[2].trim()}` };
  }

  const callM = /\b(?:call|phone|ring) ([a-z0-9 ]{2,30})/.exec(t);
  if (callM) {
    return { op: 'call', arg: callM[1].trim() };
  }

  if (/\b(volume up|louder|turn (it|the volume) up)\b/.test(t)) return { op: 'volume', arg: 'up' };
  if (/\b(volume down|quieter|turn (it|the volume) down)\b/.test(t)) return { op: 'volume', arg: 'down' };
  if (/\b(mute|unmute|silence)\b/.test(t) && !t.includes('mode')) return { op: 'volume', arg: 'mute' };

  if (/\b(pause|play|resume) (?:the )?(?:music|song|video|media)\b/.test(t)) return { op: 'media', arg: 'toggle' };
  if (/\bnext (?:song|track)\b/.test(t)) return { op: 'media', arg: 'next' };

  if (/\bgo home\b|\bhome screen\b/.test(t)) return { op: 'home', arg: '' };
  if (/\bgo back\b/.test(t)) return { op: 'back', arg: '' };
  if (/\brecent apps\b|\bapp switcher\b/.test(t)) return { op: 'recents', arg: '' };
  if (/\bquick settings\b/.test(t)) return { op: 'quick_settings', arg: '' };
  if (/\b(open|show|pull down) (?:the )?notifications?\b/.test(t)) return { op: 'notifications', arg: '' };

  if (/\b(screenshot|screen shot|capture (the )?screen)\b/.test(t)) return { op: 'screenshot', arg: '' };
  if (/\block (?:the |my )?(?:phone|screen|device)\b/.test(t)) return { op: 'lock', arg: '' };

  if (/\bscroll (down|up)\b/.test(t)) return { op: 'scroll', arg: t.includes('scroll up') ? 'up' : 'down' };

  const clickM = /\b(?:tap|click|press) (?:on )?(?:the )?(.+)/.exec(t);
  if (clickM) return { op: 'click', arg: clickM[1].trim() };

  if (/\bread (?:the |my )?screen\b/.test(t)) return { op: 'read_screen', arg: '' };

  const setM = /\bopen (?:the )?(wifi|wi-fi|bluetooth|display|sound|settings)\b/.exec(t);
  if (setM) return { op: 'settings', arg: setM[1] };

  if (/\bwhat time is it\b|\bwhat s the time\b/.test(t)) return { op: 'time', arg: '' };

  const openM = /\bopen (?:the |my )?([a-z0-9 ]{2,30})/.exec(t);
  if (openM && !t.includes(' on my phone') && !t.includes(' in knight')) {
    const candidate = openM[1].trim();
    const webPages = ['studio', 'terminal', 'projects', 'notes', 'arcade', 'hardware', 'social', 'chat', 'messages', 'settings', 'preview', 'deployer', 'home', 'dashboard', 'app', 'knight app'];
    if (!webPages.some((w) => candidate === w || candidate.startsWith(w + ' '))) {
      return { op: 'open_app', arg: candidate };
    }
  }

  return null;
}

export interface CommandExecutionOutcome {
  handled: boolean;
  spoken: string;
  nextState: AndroidDeviceState;
  handoffToApp?: boolean;
}

/**
 * Direct port of Android CommandRunner.kt: checks permissions (control, screenshots, accessibility)
 * and executes against simulated device state in the web app.
 */
export function runAndroidCommand(cmd: AndroidCmd, state: AndroidDeviceState): CommandExecutionOutcome {
  const next: AndroidDeviceState = JSON.parse(JSON.stringify(state));

  // Time works even with device control off
  if (cmd.op === 'time') {
    const now = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    next.lastIntent = `TIME: ${now}`;
    return { handled: true, spoken: `It is ${now}.`, nextState: next };
  }

  if (!next.prefs.control) {
    return {
      handled: true,
      spoken: 'Device control is off. Switch on "Let Knight control my device" first.',
      nextState: next,
    };
  }

  switch (cmd.op) {
    case 'alarm': {
      const [hStr, mStr] = cmd.arg.split(':');
      const hour = parseInt(hStr, 10) || 7;
      const minute = parseInt(mStr, 10) || 0;
      const label = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
      next.alarms.push({ id: uid('alm'), hour, minute, label: `Knight Alarm (${label})` });
      next.lastIntent = `ACTION_SET_ALARM (${label})`;
      return { handled: true, spoken: `Setting an alarm for ${label}.`, nextState: next };
    }
    case 'timer': {
      const sec = Math.max(1, parseInt(cmd.arg, 10) || 60);
      next.timers.push({ id: uid('tmr'), totalSec: sec, remainingSec: sec, startedAt: Date.now(), done: false });
      next.lastIntent = `ACTION_SET_TIMER (${sec}s)`;
      return { handled: true, spoken: `Starting a timer for ${sec} seconds.`, nextState: next };
    }
    case 'torch': {
      const on = cmd.arg !== 'off';
      next.torchOn = on;
      next.lastIntent = `CameraManager.setTorchMode(${on})`;
      return { handled: true, spoken: `Flashlight ${on ? 'on' : 'off'}.`, nextState: next };
    }
    case 'text': {
      const [who, body] = cmd.arg.split('|');
      next.lastIntent = `ACTION_SENDTO sms:${who} — "${body}" (awaiting send)`;
      return { handled: true, spoken: `Opening a text to ${who}. Check it and press send.`, nextState: next };
    }
    case 'call': {
      next.lastIntent = `ACTION_DIAL tel:${cmd.arg}`;
      return { handled: true, spoken: `Opening dialer for ${cmd.arg}.`, nextState: next };
    }
    case 'volume': {
      if (cmd.arg === 'up') {
        next.muted = false;
        next.volume = Math.min(100, next.volume + 15);
        next.lastIntent = `AudioManager.adjustVolume(RAISE) -> ${next.volume}%`;
        return { handled: true, spoken: `Volume up to ${next.volume}%.`, nextState: next };
      }
      if (cmd.arg === 'down') {
        next.volume = Math.max(0, next.volume - 15);
        next.lastIntent = `AudioManager.adjustVolume(LOWER) -> ${next.volume}%`;
        return { handled: true, spoken: `Volume down to ${next.volume}%.`, nextState: next };
      }
      next.muted = !next.muted;
      next.lastIntent = `AudioManager.adjustVolume(${next.muted ? 'MUTE' : 'UNMUTE'})`;
      return { handled: true, spoken: next.muted ? 'Muted.' : 'Unmuted.', nextState: next };
    }
    case 'media': {
      const tracks = [
        'Knight Synthwave Mix — Radio',
        'Midnight Terminal Lo-Fi',
        'Starlight Compiler Beats',
        'Neon Circuit Ambient',
      ];
      if (cmd.arg === 'next') {
        const idx = tracks.indexOf(next.mediaTrack);
        next.mediaTrack = tracks[(idx + 1) % tracks.length];
        next.mediaPlaying = true;
        next.lastIntent = `KEYCODE_MEDIA_NEXT -> ${next.mediaTrack}`;
        return { handled: true, spoken: `Next track: ${next.mediaTrack}.`, nextState: next };
      }
      next.mediaPlaying = !next.mediaPlaying;
      next.lastIntent = 'KEYCODE_MEDIA_PLAY_PAUSE';
      return { handled: true, spoken: next.mediaPlaying ? `Playing ${next.mediaTrack}.` : 'Paused.', nextState: next };
    }
    case 'home':
    case 'back':
    case 'recents':
    case 'notifications':
    case 'quick_settings':
    case 'lock':
    case 'scroll':
    case 'click':
    case 'read_screen': {
      if (!next.prefs.accessibility) {
        return {
          handled: true,
          spoken: 'Switch on Accessibility permission for Knight first.',
          nextState: next,
        };
      }
      if (cmd.op === 'home') {
        next.currentScreen = 'home';
        next.activeExternalApp = null;
        next.lastIntent = 'GLOBAL_ACTION_HOME';
        return { handled: true, spoken: 'Home screen.', nextState: next };
      }
      if (cmd.op === 'back') {
        next.currentScreen = 'back';
        next.lastIntent = 'GLOBAL_ACTION_BACK';
        return { handled: true, spoken: 'Going back.', nextState: next };
      }
      if (cmd.op === 'recents') {
        next.currentScreen = 'recents';
        next.lastIntent = 'GLOBAL_ACTION_RECENTS';
        return { handled: true, spoken: 'Recent apps.', nextState: next };
      }
      if (cmd.op === 'notifications') {
        next.currentScreen = 'notifications';
        next.lastIntent = 'GLOBAL_ACTION_NOTIFICATIONS';
        return { handled: true, spoken: 'Opening notifications shade.', nextState: next };
      }
      if (cmd.op === 'quick_settings') {
        next.currentScreen = 'quick_settings';
        next.lastIntent = 'GLOBAL_ACTION_QUICK_SETTINGS';
        return { handled: true, spoken: 'Opening quick settings.', nextState: next };
      }
      if (cmd.op === 'lock') {
        next.locked = true;
        next.lastIntent = 'GLOBAL_ACTION_LOCK_SCREEN';
        return { handled: true, spoken: 'Screen locked.', nextState: next };
      }
      if (cmd.op === 'scroll') {
        const up = cmd.arg === 'up';
        next.scrollOffset = up ? Math.max(0, next.scrollOffset - 120) : next.scrollOffset + 120;
        next.lastIntent = `Accessibility.scroll(${cmd.arg}) -> offset ${next.scrollOffset}px`;
        return { handled: true, spoken: `Scrolling ${cmd.arg}.`, nextState: next };
      }
      if (cmd.op === 'click') {
        next.lastIntent = `Accessibility.click("${cmd.arg}")`;
        return { handled: true, spoken: `Tapped ${cmd.arg}.`, nextState: next };
      }
      // read_screen
      const text = next.screenContent.join('. ');
      next.lastIntent = 'Accessibility.readScreen()';
      return { handled: true, spoken: text || 'The screen has no readable text.', nextState: next };
    }
    case 'screenshot': {
      if (!next.prefs.screenshots) {
        return {
          handled: true,
          spoken: 'Screenshot permission is off. Switch on "Let Knight take screenshots" first.',
          nextState: next,
        };
      }
      if (!next.prefs.accessibility) {
        return { handled: true, spoken: 'Switch on Accessibility permission for screenshots.', nextState: next };
      }
      next.lastScreenshotAt = Date.now();
      next.lastIntent = 'GLOBAL_ACTION_TAKE_SCREENSHOT';
      return { handled: true, spoken: 'Taking a screenshot.', nextState: next };
    }
    case 'settings': {
      next.activeExternalApp = `System Settings (${cmd.arg})`;
      next.lastIntent = `Settings.ACTION_${cmd.arg.toUpperCase()}_SETTINGS`;
      return { handled: true, spoken: `Opening ${cmd.arg} settings.`, nextState: next };
    }
    case 'open_app': {
      const wellKnownUrls: Record<string, string> = {
        youtube: 'https://www.youtube.com',
        google: 'https://www.google.com',
        gmail: 'https://mail.google.com',
        github: 'https://github.com',
        instagram: 'https://www.instagram.com/knight_90_code_official/',
        maps: 'https://maps.google.com',
        spotify: 'https://open.spotify.com',
      };
      next.activeExternalApp = cmd.arg;
      next.currentScreen = 'app';
      next.lastIntent = wellKnownUrls[cmd.arg]
        ? `Launch ${cmd.arg} (${wellKnownUrls[cmd.arg]})`
        : `PackageManager.launch("${cmd.arg}")`;
      return { handled: true, spoken: `Opening ${cmd.arg}.`, nextState: next };
    }
  }
}

export interface NavRouteMatch {
  key: string;
  label: string;
  page: PageId;
  re: RegExp;
}

export const KNIGHT_NAV_ROUTES: NavRouteMatch[] = [
  { key: 'home', label: 'Dashboard', page: 'dashboard', re: /\b(?:home|dashboard|main|hub|start)\b/i },
  { key: 'terminal', label: 'Terminal', page: 'terminalPage', re: /\b(?:terminal|compiler|code editor|runner)\b/i },
  { key: 'studio', label: 'Studio', page: 'studioPage', re: /\b(?:studio|discover|explore|browse)\b/i },
  { key: 'projects', label: 'Projects Manager', page: 'projectsPage', re: /\b(?:projects?|repos?|repositories)\b/i },
  { key: 'preview', label: 'Live Preview', page: 'previewPage', re: /\b(?:preview|live preview)\b/i },
  { key: 'arcade', label: 'Arcade', page: 'arcadePage', re: /\b(?:arcade|games?|play)\b/i },
  { key: 'hardware', label: 'Hardware', page: 'hardwarePage', re: /\b(?:hardware|circuit|arduino|esp32)\b/i },
  { key: 'app', label: 'Knight App', page: 'knightAppPage', re: /\b(?:knight app|inbox|diagnostics|boost)\b/i },
  { key: 'comm', label: 'Communication', page: 'commPage', re: /\b(?:comm|chat|messages?|communication|call)\b/i },
  { key: 'social', label: 'Social & Friends', page: 'socialPage', re: /\b(?:social|friends?|nearby)\b/i },
  { key: 'notes', label: 'Notes', page: 'notesPage', re: /\b(?:notes?|mind ?maps?|quests?)\b/i },
  { key: 'deploy', label: 'Link Deployer', page: 'linkDeployerPage', re: /\b(?:deploy|deployer|hosting|links?)\b/i },
  { key: 'settings', label: 'Settings & Guides', page: 'settingsPage', re: /\b(?:settings?|preferences?|guides?|shortcuts?)\b/i },
  { key: 'about', label: 'About Us', page: 'aboutPage', re: /\b(?:about)\b/i },
];
