# Iyad Imtiyaz Sheikh — Portfolio OS Suite

An interactive multi-OS portfolio booted through an *Alien: Isolation*-inspired **Personal Terminal** CRT menu (`Sevastopol` boot sequence + ambient audio + folder switch SFX).

## Workspaces
- **`./`** — **Personal Terminal** (CRT boot selector with `Sevastopol` ASCII boot, white elbow connector, live hover descriptions, and audio)
- **`./mac/`** — **macOS Desktop** (Finder, Dock, Terminal `sky@cuk`, About, Mail, print-ready Résumé, and 3D robot stage)
- **`./linux/`** — **Linux / Hyprland** (Caelestia Shell desktop with left rail, workspaces, Dashboard, Quick Settings, and themes)
- **`./gameboy/`** — **SKY POCKET** (retro handheld game-console portfolio with D-pad, Dex, Quests, Badges, Skills, and Contact)

## Controls (Root Terminal)
- `↑` / `↓` or `W` / `S` or `1`–`3` — Highlight workspace
- `Enter` / `Space` / Click — Boot into selected workspace
- `R` — Replay boot sequence
- `M` — Toggle audio

## Deploying on GitHub Pages
1. Push all contents of this folder to your GitHub repository (`.nojekyll` is already included).
2. Go to **Settings → Pages**.
3. Under **Source**, choose your branch (e.g. `main`) and `/ (root)`, then click **Save**.
4. Everything uses relative paths (`./mac/`, `./linux/`, `./gameboy/`, `audio/`), so it works on both `username.github.io` and `username.github.io/repo-name/`!
