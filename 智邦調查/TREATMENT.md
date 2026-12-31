# Treatment: 供應鏈合規與 BIS 實體清單別名風險解說 (bis-alias-explainer)

## 1. Three Candidate Structures & Choice

1. **Chronological Timeline Strip**: A horizontal scrolling timeline from Dec 18 to Dec 20 with dates pinned along a central rail. *Rejected*: too linear and spreads visual attention thinly across small milestones rather than dramatizing the structural "Alias field" mechanism.
2. **Split-Screen Dossier & Network**: Left half permanently holds the BIS filing while the right half draws corporate nodes. *Rejected*: crowds Traditional Chinese text at 1920×1080 and weakens the impact of zooming into the single Alias row.
3. **Document → Macro Detail → Relational Severance → Editorial Takeaway (Chosen)**: Starts with the full geometric BIS Entity List card, pushes smoothly into the expanded Alias field framed in amber, re-flows into a clean two-node relationship diagram where the dashed business link severs at 18s, and resolves into a restrained Swiss editorial takeaway card. *Why*: mirrors how a compliance analyst actually reads the event—filing → anomaly → corporate clarification → systemic lesson—while maximizing whitespace and Traditional Chinese legibility.

## 2. Logline & Arc

- **Logline**: An objective, 30-second Swiss editorial data briefing examining how a logistics partner's BIS Entity List entry spilled over into an unrelated Taiwanese networking manufacturer via the "Alias" field.
- **Arc**:
  - **Setup (0–6s)**: The BIS Entity List (2026/12/18) filing appears, highlighting the primary entity: Fortune Global Logistics (華運國際物流).
  - **Turn (6–14s)**: Camera pushes in as the Alias field expands below, framing "Accton Technology Corporation" in an amber dashed box.
  - **Clarification (14–22s)**: Re-flows to two independent nodes—智邦科技（Accton） and 華運國際物流—linked only by a light-gray dashed line (倉儲租賃／業務往來), which cleanly severs at 18s as the formal clarification appears.
  - **Resolution (22–30s)**: Clean closing editorial summary card distilling the supply-chain compliance takeaway with date-stamped disclaimer.

## 3. Benchmark

- **Reference**: Financial Times Visual Journalism & Bloomberg Quicktake minimalist dark-slate data explainers; Swiss International Typographic Style (Müller-Brockmann modular grid).
- **What to learn**: Strict 12-column grid alignment, generous negative space, crisp flat surfaces without gradients or drop shadows, restrained single-purpose color coding (`#38BDF8` for neutral data/flow, `#F59E0B` exclusively for the Alias field).
- **What not to take**: No sensationalist red stamps, no "BLACKLISTED" overlays, no corporate logos, no stock K-line charts, no chip/smuggling iconography.

## 4. Shot List (30.0s, 1920×1080, 30 fps)

| Shot | Time | Framing | Camera Move | Visual Action & Purpose |
|---|---|---|---|---|
| 1 | 0.0–6.0s | Wide / Centered Dossier | Static locked grid with subtle card glide-in | Establish the BIS Entity List (2026/12/18) card on the `#0F172A` grid; highlight `Entity: Fortune Global Logistics（華運國際物流）` in `#38BDF8`. |
| 2 | 6.0–14.0s | Medium Close-up | Smooth 2D push-in (`1.0x → 1.18x`) + gentle vertical recenter | Expand the `Alias（別名）欄位` directly beneath the primary field; draw the `#F59E0B` amber dashed frame around `Accton Technology Corporation`. |
| 3 | 14.0–22.0s | Wide Two-Column Split | Clean horizontal wipe/re-flow from card to node pair | Display `智邦科技（Accton）` (left) and `華運國際物流` (right) joined by a light-gray dashed line (`倉儲租賃／業務往來`). At 18s, smoothly sever the dashed line and reveal `無股權與控制關係｜2026/12/19 終止往來並申請移除`. |
| 4 | 22.0–30.0s | Full Editorial End Card | Clean vertical wipe settle | Present closing title `供應鏈合規啟示：留意合作夥伴風險外溢`, three crisp compliance pillars, and bottom-right disclaimer `資料截至 2026/12/20 公開重訊｜僅供科普，非投資建議`. |

## 5. Beat Sheet (Second by Second)

- `0.0–0.8s`: `#0F172A` background + fine 12-column editorial grid draws in; header bar `DATA BRIEFING // EXPORT CONTROL COMPLIANCE` and `01 / 04` snap in.
- `0.5–1.6s`: BIS Entity List (2026/12/18) document card fades and glides in; primary entity row highlights with `#38BDF8` left bar.
- `1.6–6.0s`: Hold for clear reading while Narration 1 plays.
- `6.0–7.5s`: Camera smoothly zooms into lower-middle of card (`1.0x → 1.18x`).
- `6.8–8.2s`: `Alias（別名）欄位` expands smoothly below primary entity row.
- `7.6–9.0s`: `#F59E0B` amber dashed box draws around `Accton Technology Corporation`.
- `9.0–14.0s`: Hold for reading while Narration 2 plays.
- `14.0–15.0s`: Clean wipe/re-flow transition into left/right rounded nodes (`智邦科技（Accton）` & `華運國際物流`).
- `14.8–17.3s`: Light-gray dashed line connects both nodes with label `倉儲租賃／業務往來`.
- `17.3–18.0s`: Dashed line cleanly breaks at midpoint and retracts slightly; separation mark appears; `倉儲租賃／業務往來` dims with thin strikethrough; clarification banner `無股權與控制關係｜2026/12/19 終止往來並申請移除` reveals cleanly.
- `18.0–22.0s`: Hold for reading while Narration 3 finishes.
- `22.0–23.0s`: Clean editorial transition to closing summary card.
- `23.0–30.0s`: Headline, three compliance summary items, and bottom-right disclaimer hold cleanly while Narration 4 plays and resolves.

## 6. Cue Map & Sound Design (for Final Audio Synthesis)

- **Tempo**: 96 BPM (1 beat = 0.625s), restrained minimal editorial pulse (marimba/soft synth pluck + subtle sub-pulse, no heavy bass, no dramatic brass).
- **Narration**: Calm, objective Traditional Chinese (Taiwan) voice (`zh-TW-YunJheNeural` or `zh-TW-HsiaoChenNeural` via `edge-tts`), compressed and mixed ~10 dB above music bed.
- **Foley**:
  - `0.6s`: Crisp soft paper/card settle click.
  - `6.8s`: Mechanical drawer/slot slide for Alias row expansion.
  - `8.0s`: Subtle high-precision glass tick as amber dashed box locks in.
  - `14.2s`: Clean air-wipe transition into node layout.
  - `17.7s`: Crisp dry mechanical snip/release as dashed line severs.
  - `22.2s`: Soft resonant editorial chime into summary card.
- **Silences / Breaths**: Music ducks cleanly under narration and thins to a near-silent breath at `17.4–17.9s` right before the severance snip.

## 7. Typography & Subtitle Design

- **Typefaces**: `Noto Sans TC` (Traditional Chinese, Regular/Medium/Bold/Black) paired with `Inter` / `IBM Plex Mono` for Latin identifiers and dates, self-hosted (OFL) with `PingFang TC` fallback.
- **Subtitles**: Clean bottom editorial subtitle bar (`y = 920..1026`), `#F8FAFC` text on subtle translucent `#0F172A` plate with a 1px `#38BDF8` top hairline, never overlapping main content or the bottom-right disclaimer (`y = 845`). Also exported to `subtitles_zh-TW.srt`.
