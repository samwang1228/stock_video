# Treatment: 美中「經貿降溫、科技鎖喉」雙軌策略全解析 (`晶片法`)

## 1. Candidate Structures & Choice

1. **Chronological news recap** (12/21 → 12/25 day-by-day diary): Clear timeline, but buries the beginner-friendly economics concepts (trade truce, rare earths, ADR) inside headlines.
2. **Q&A glossary format** (10 disconnected explainer cards): Easy for newcomers, but lacks narrative momentum linking Congress's bill to Taiwan's 2027 supply chain.
3. **Dual-track policy-to-supply-chain funnel (CH01–CH07 + OUTRO)** — *Chosen*: Opens with the 4-day paradox, immediately frames the U.S. dual-track logic, pauses to explain trade truce and rare earths in plain language, breaks down S.6088's four ironclad defenses, maps impacts across 5 Taiwan equity sectors, and closes with the 2027 valuation watershed + two short-term watchpoints.

## 2. Logline & Arc

- **Logline**: In four days in late December 2026, Washington paired a six-month trade truce with Congress's unanimous S.6088 export-control bill—a deliberate "cool trade, choke AI tech" strategy that tests China's rare-earth card and reshapes Taiwan's 2027 supply chain.
- **Duration**: `540.0 s` (`9:00`), `1920×1080`, `30 fps`, `H.264 (yuv420p)`, `AAC 48000Hz Stereo`.
- **Arc**:
  - `CH01` (`0:00–0:50`, 50s): Hook — 4-day timeline (`12/21`–`12/25`), dual-track split (`軌道 A 給糖` vs `軌道 B 鎖喉`), 4-part roadmap.
  - `CH02` (`0:50–2:05`, 75s): Trade Truce 101 — Tariff as import toll → inflation, Busan Agreement benefit exchange table (`12/23` Bessent & Greer), diplomatic pressure-relief valve.
  - `CH03` (`2:05–3:40`, 95s): S.6088 Deep Dive — Executive order (whiteboard) vs statute (stone lock, `331:0`), Trump `12/22 → 12/24` pivot, Four Ironclad Defenses 2×2 grid.
  - `CH04` (`3:40–5:05`, 85s): China's Counter & Rare Earths 101 — `12/25` "Five Serious" + CSIA call, Rare Earths "工業味精" hub-and-spoke diagram + processing concentration bar, `2027/01/10` deadline & rare-earth stocks rebound.
  - `CH05` (`5:05–6:30`, 85s): Split Market & Taiwan Sectors (Part 1) — `12/24` US divergence + ADR explainer, Sector 01 Equipment/Materials, Sector 02 AI Servers/ODMs, Sector 03 Foundry/OSAT.
  - `CH06` (`6:30–7:45`, 75s): Taiwan Sectors (Part 2) — Sector 04 AI Networking/Optical/Power, Sector 05 Auto/Consumer/Leadframes, full 5-row sector differentiation summary matrix.
  - `CH07` (`7:45–8:50`, 65s): 2027 Watershed & Two Watchpoints — Formula shift (`技術+成本` → `合規+非中產能`), 2 Amber watchpoint cards, `2026/12/26` disclaimer card.
  - `OUTRO` (`8:50–9:00`, 10s): 「紹年股神」 signature ending — Steel-cyan circuit lines, amber watercolor brushstroke, circular `avatar.jpg`, `NEXT VIDEO` 16:9 slot, `SUBSCRIBE` circular slot, fine disclaimer.

## 3. Benchmark (Grammar Only)

- **Reference grammar**: Swiss editorial motion graphics & modern data-journalism explainers (12-column grid, strict flush-left alignment, high-contrast color coding for meaning, decisive non-bouncy easing).
- **Do not borrow**: Historical poster layouts, real corporate logos, red warning stamps, stock K-line charts, or national/provincial map borders.

## 4. Visual System & Subtitle Design

- **Grid**: `1920×1080`, 12 columns (`margin 96px`, `gutter 24px`), low-opacity fine grid + registration crosses.
- **Safe Stage**: Header `y = 0..82`, main visuals strictly inside `x = 120..1800, y = 112..896`, subtitle plate `y = 922..1038` (skipped on `outro`).
- **Fixed Palette**:
  - Background: `#0F172A` (deep slate blue)
  - Card surfaces: `#162033`, `#1E293B`, `#0B1324`
  - Primary text: `#F8FAFC`
  - Accent 1 (Steel Cyan): `#38BDF8` — neutral info, circuit nodes, structural lines
  - Accent 2 (Amber Yellow): `#F59E0B` — key pivots, chip restrictions, warnings, outro brushstroke
  - Accent 3 (Emerald Green): `#34D399` — trade truce, buffers, relative beneficiaries
- **Typography**: Self-hosted OFL `Noto Sans TC` (subsetted to script glyphs) + `IBM Plex Mono` (`400/500/600`).
- **Subtitles**: Centered 1–2 line Traditional Chinese plate (`28px Noto Sans TC`), strictly ≤ 33 full-width characters per line.

## 5. Audio Plan

- **Narration**: `edge-tts` Taiwan Mandarin (`zh-TW-HsiaoChenNeural`), calm and structured; slightly slower (`-2%` / `-3%`) on beginner explainer segments (貿易休戰、稀土、ADR) and neutral-clear (`+2%` / `+4%`) on pacing/overview segments.
- **Background bed**: Subtle low-frequency procedural tech ambient floor (strictly ≤ 12% of narration RMS, no distracting melody), gentle fades at segment edges to avoid concat clicks.
- **Mastering**: Unified `AAC 48000Hz Stereo`, target `-14 LUFS`, 8 independent MP4s concatenated losslessly via `ffmpeg -f concat`.
