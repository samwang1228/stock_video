# Treatment: 輝達海外伺服器「只租不賣」與出口管制法案拆解 (`2026-12-nvidia-rent-only`)

## 1. Structure & Narrative Choice

- **Format**: 340-second (5m 40s), 1920×1080, 30 fps Swiss Editorial Motion Graphics explainer in Traditional Chinese (Taiwan).
- **Structure**: Six modular chapters (`CH01`–`CH05` + `OUTRO`), designed so each chapter renders deterministically as its own standalone MP4 in `./build/` and concatenates seamlessly with `ffmpeg -f concat` into `./final_output.mp4`.
- **Why this structure**: Separates policy catalyst (`CH02`), revenue-share & compliance mechanics (`CH03`), and Taiwan supply-chain impact (`CH04`) with clear visual signposting, zero visual clutter, and comfortable reading time per frame.

## 2. Logline & Arc

- **Logline**: Following the U.S. Senate's unanimous passage of a tougher AI-chip export control package and Singapore's Megaspeed probe, reported plans to shift overseas Vera Rubin servers from outright sale to a rent-only model could reshape both compliance enforcement and Taiwan's server supply chain.
- **Arc**:
  - `CH01` (45s, 0:00–0:45): **Hook** — Wireframe `Vera Rubin` rack shifts from `賣斷 (Sale)` to amber `只租不賣 (Lease / Rent-Only)`; paired news cards (`S.6088` vs. Bloomberg report); 3-part briefing roadmap.
  - `CH02` (75s, 0:45–2:00): **Policy Catalyst** — Minimalist coastline-only world map highlighting Washington D.C. & Singapore (`帳單開在新加坡 ≠ 實體運入新加坡`, `Megaspeed 調查`); 3 bill cards (`AI OVERWATCH Act`, `Chip Security Act`, `MATCH Act`); legislative progress bar (`尚未正式立法`).
  - `CH03` (90s, 2:00–3:30): **Business Model** — Stacked hourly GPU revenue-share bar (`$0–$5` / `$5–$8` / `>$8`); Three Compliance Locks (`硬體所有權` / `軟體與位置驗證` / `實體查核與 KYC`); idle-capacity lease-back diagram.
  - `CH04` (75s, 3:30–4:45): **Supply Chain** — Before/after order-flow diagram (fragmented cloud buyers vs. Nvidia centralized procurement); balanced side-by-side analysis cards for Nvidia and Taiwan server ODMs; compliance tracing line extending to assembly.
  - `CH05` (45s, 4:45–5:30): **Takeaways** — Three watch-list cards + clean editorial disclaimer card (`資料截至 2026/12/21`).
  - `OUTRO` (10s, 5:30–5:40): **Channel Outro** — Converging steel-cyan lines forming top-left node, typewriter tagline, right-side `NEXT VIDEO` 16:9 placeholder frame, bottom-left `SUBSCRIBE` circular frame, fine disclaimer.

## 3. Visual System (Swiss Editorial Motion Graphics)

- **Canvas**: `1920×1080`, 12-column editorial grid (`margin 96px`, `gutter 24px`), crisp `1px` registration hairlines, zero drop shadows, zero gradients, zero grain.
- **Palette**:
  - Background: `#0F172A` (deep slate blue)
  - Card surface: `#162033` / inset `#0D1526` / elevated `#1E293B`
  - Primary text: `#F8FAFC`
  - Muted metadata: `#94A3B8`
  - Accent 1 (Steel Cyan): `#38BDF8` — information flow, lines, icons, neutral structure
  - Accent 2 (Amber Yellow): `#F59E0B` — key pivots, revenue-share highlight, regulatory caveats
- **Negative Constraints**: No real corporate logos, no red warning stamps, no stock K-line charts, no national/provincial map borders (coastlines/grid/nodes only per DIRECTOR.md §13), no overlapping or clipped Traditional Chinese text.

## 4. Typography & Subtitles

- **Fonts**: Self-hosted OFL `Noto Sans TC` (Traditional Chinese) + `IBM Plex Mono` (Latin metadata, dates, numbers, code labels).
- **Subtitles**: Clean bottom editorial plate (`y = 924..1034`) with 1px top hairline, centered readable Traditional Chinese lines, kept strictly separate from main content and bottom disclaimers.

## 5. Audio Plan

- **Narration**: Calm, objective Taiwan Mandarin (`zh-TW-HsiaoChenNeural` or `zh-TW-YunJheNeural` via `edge-tts`), compressed and normalized to consistent broadcast RMS.
- **Bed**: Subtle low-level tech ambient pulse (≤ 12% of narration level, zero distracting melody), with gentle transition ticks at chapter boundaries.
- **Mastering**: `ffmpeg` two-pass `loudnorm` to `-14 LUFS`, `AAC 48000Hz Stereo`.
