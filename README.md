# Knight

Knight is a local-first React + TypeScript + Vite + Tailwind CSS workspace combining coding tools, versioned project repositories, live HTML/CSS/JS previewing, DC circuit simulation, retro arcade games, notes & mind maps, social/chat, and a voice-controlled Android & desktop command bridge.

## Key Features

- **Authentication & Identity**: Email/passphrase Sign In & Sign Up, 12 geometric skeleton emblems + custom avatar upload, guest mode, WebAuthn Passkeys, Business workspace access, and Base32 portable Offline Keys (`KNIGHT-...`).
- **Terminal IDE**: 29-language editor with in-browser Web Worker JS execution, multi-language static syntax linter with jump-to-line diagnostics, version scanner, mini live server, optional PIN lock, and public GitHub repository importer.
- **Projects Manager & Studio**: Branches, release tags, issues, pull requests, GitHub-style LCS line/word diffs, change requests, collaborator roles & invite keys, Studio Showcase discovery & GPS proximity filtering.
- **Live Preview & Link Deployer**: Inline HTML/CSS/JS bundler with runtime `postMessage` console output, Desktop/Tablet/Phone viewport modes, environment secret injection, and single-file HTML export.
- **Hardware Workbench**: Interactive SVG MNA DC circuit simulator (batteries, resistors, LEDs, diodes, switches, bulbs, buzzers + 6 presets), Web Serial live 6-channel plotter, and serial crash log fault analyzer.
- **Knight App & Android Voice Bridge**: Browser-ported `Commands.kt` / `CommandRunner.kt` simulator with flashlight, volume, media, alarms, countdown timers, screen lock, accessibility toggles, and Web Speech API voice HUD (`Hey Knight`).
- **Knight Arcade**: HTML5 Canvas *Dragon Breath* shoot-em-up with procedural Web Audio SFX, *Memory Match*, and live *Gamepad API* tester.
- **Notes, Mind Maps & Communication**: Note/Code/MindMap/Learning editors with analytics, friend messaging via `BroadcastChannel`, GPS nearby radar, and split-screen Video + Shared Code calls.

## Development

```bash
npm install
npm run dev     # Starts Vite on http://0.0.0.0:3000
npm run lint    # Runs tsc --noEmit
npm run build   # Builds production bundle to dist/
```
