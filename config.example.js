/* Copy this file to config.js and edit. Only put PUBLIC values here: every visitor can read it. */
window.KNIGHT_CONFIG = {
  // Your Render backend, e.g. https://knight-backend.onrender.com  (REST API + multiplayer WebSocket)
  apiBase: 'https://YOUR-SERVICE.onrender.com',
  // Optional. Leave empty: multiplayer is built into the backend now.
  ablyKey: '',
  // Supabase Realtime: connects people for chat, online dots and video calls, with no WebSocket server to keep awake.
  // Only the PUBLISHABLE key goes here (it is meant to be public). NEVER put the secret key in this file.
  supabaseUrl: 'https://suhliqqbtoydlwhhghpc.supabase.co',
  supabaseKey: 'sb_publishable_COHq48OXESBUxz7M3xCRBA_w-B8xesE',
  // Where people download Knight for Desktop, e.g. your GitHub Releases page (see desktop/README.md).
  desktopDownloadUrl: '',
  // Where people download Knight for Android (your GitHub Release APK, see android/README.md).
  androidDownloadUrl: '',
};
