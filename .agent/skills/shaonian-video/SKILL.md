---
name: shaonian-video
description: 依「紹年股神」固定瑞士動態圖表風格（Swiss Editorial Motion Graphics）與標準化 pipeline 製作 16:9 長影片或 9:16 YouTube Shorts，支援可選片尾（一班、2027新年、聖誕節或無片尾）。當使用者要求製作紹年股神影片、財經數據科普動畫、S.6088/總經/產業拆解短片或長片時使用。
---

# 紹年股神影片製作 Skill (`shaonian-video`)

專為 **「紹年股神」** 頻道建立的標準化影片製作規範，整合 `lemo-opuscar` 渲染工具與可選共用片尾庫 `片尾/`。

---

## 1. 必讀前置檢查
1. 先確認專案根目錄是否有 `./avatar.jpg`（或 `./avatar.png`）；若有則於片尾圓形頭像框置中裁切嵌入，若無則以極簡幾何圖示替代。
2. 字型沿用既有已下載之完整繁體中文字型與等寬字型（免重複聯網下載）：
   - `晶片法/fonts/noto-sans-tc-400.ttf`（完整 Noto Sans TC，OFL）
   - `晶片法/fonts/ibm-plex-mono-{400,500,600}.woff2`（IBM Plex Mono，OFL）
3. `lemo-opuscar` 主庫路徑：`/Users/wangshaocheng/lemo-opuscar`（工具皆由此路徑執行）。

---

## 2. 固定視覺系統與禁區

- **風格定位**：Swiss Editorial Motion Graphics（極簡數據新聞／瑞士平面動態圖表）
- **固定配色**：
  - 背景色：`#0F172A`（深石板藍＋極低透明度細網格線與對位十字）
  - 卡片底色：`#162033` / 強調底色 `#1E293B` / 內嵌框 `#0B1324`
  - 主文字色：`#F8FAFC`（米白）
  - 次要文字：`#94A3B8` / 細灰註記 `#64748B`
  - 強調色 1（鋼青 `#38BDF8`）：一般資訊、流程線條、電路節點、中性狀態
  - 強調色 2（琥珀黃 `#F59E0B`）：關鍵轉折、風險警示、倒數高亮、片尾藝術筆觸
  - 輔助色 3（翡翠綠 `#34D399`）：緩衝利多、健康現金流、相對受惠標示
  - *(僅 2027 新年特別版片尾可使用暖金光暈 `#FDE68A`；僅聖誕特別版片尾可使用寶石紅 `#F43F5E` 微點綴)*
- **嚴格禁止（Negative Constraints）**：
  - 禁止文字重疊、貼邊裁切、低對比配色或 emoji 缺字
  - 禁止未授權真實企業 Logo、聳動紅色警告／崩盤印章、單一股票報牌或喊盤 K 線圖
  - 禁止在未經授權邊界資料下繪製國界／省界地圖（遵循 `DIRECTOR.md §13`）
  - 禁止輸出任何 `LemoLab` 字樣或浮水印

---

## 3. 版面與安全區規格

### A. 16:9 橫式長影片（`1920×1080`｜`30fps`）
- **格線**：12 欄瑞士網格（左右邊距 `96px`，欄距 `24px`）。
- **頂欄**：`y = 0..82`（進度條、`紹年股神 // ...`、章節編號 `CH0X / 0Y`）。
- **安全舞台**：主內容嚴格位於 `x = 120..1800, y = 108..896`。
- **字幕列**：`y = 922..1038`（最多 2 行繁中，每行建議 ≤ 33 全形字，字級 `28px Noto Sans TC`）。

### B. 9:16 直式 YouTube Shorts（`1080×1920`｜`30fps`）
- **YouTube Shorts 安全邊距**：頂部 `180px`、底部 `380px`、右側 `160px`、左側 `60px`。
- **主舞台**：嚴格位於 `x = 60..920`（寬 `860px`，中心 `cx = 490`）、`y = 180..1540`。
- **字幕列**：高度 `72%–78%` 處（`y = 1382..1498`），加粗 `36px Noto Sans TC`，每行 **≤ 14 個中文字**。
- **導流**：若需引導長影片，於底部安全區上方繪製鋼青色動態箭頭指向畫面左下角「相關影片」。

---

## 4. 可選片尾庫（`片尾/`）

製作前確認使用者要搭配哪一個片尾（若使用者未指定，預設 16:9 選 `一班`、9:16 選 `聖誕節` 或詢問）：

| 名稱 | 路徑 | 比例 | 長度 | 適用情境 |
| :--- | :--- | :--- | ---: | :--- |
| **一班（通用）** | `片尾/一班/final_output.mp4` | `1920×1080` (16:9) | `10.4s` | 一般長影片通用片尾（電路交織＋琥珀筆觸＋頭像） |
| **2027新年** | `片尾/2027新年/final_output.mp4` | `1920×1080` (16:9) | `16.5s` | 2027 跨年／開春特別版（2026→2027 翻轉＋暖金流光筆觸） |
| **聖誕節** | `片尾/聖誕節/final_output.mp4` | `1080×1920` (9:16) | `8.8s` | YouTube Shorts 聖誕限定直式片尾（數據電路聖誕樹＋鐘琴） |
| **無片尾 / 自訂** | 依需求另製 `outro` | 依正片 | 依需求 | 使用者指定不接片尾，或需全新節慶主題 |

> 所有共用片尾皆已統一轉碼為 **`H.264 / yuv420p / bt709 / 30fps / AAC 48000Hz Stereo / -14 LUFS`**，可直接與正片無縫串接。

---

## 5. 標準兩階段製作流程

### 第一階段：關鍵幀預覽（預設暫停等確認）
1. 建立專案目錄 `<專案名>/`，含 `fonts/`、`keyframes/`、`build/{voices,audio,video,kf_tmp}/`。
2. 複製 `./avatar.jpg` 與字型檔（`noto-sans-tc-400.ttf`、`ibm-plex-mono-*.woff2`）。
3. 撰寫 `TREATMENT.md`、`timeline.js`、`index.html`、`film.js`（所有段落切換時間點由 `NARRATION` / `SEGMENTS` 動態讀取，確保之後對齊語音零誤差）。
4. 使用 `node core/render/still.mjs`（長片預設 `1920x1080`；Shorts 加 `--size 1080x1920`）輸出代表性靜態關鍵幀至 `keyframes/`（轉 PNG）。
5. **用 `read_file` 親自檢查每一張關鍵幀**（有無文字重疊、漏字、背景同色吃字、裁切、光暈硬邊），修正後再呈給使用者確認。
6. **暫停並等待使用者確認**後再進入第二階段。

### 第二階段：配音、混音、分段渲染與合併
1. **配音 (`edge-tts` / `zh-TW-HsiaoChenNeural`)**：
   - 節奏要明快俐落不拖沓：
     - **一般 16:9 長影片**：主段落 `+8%`，重要科普段落（比喻／公式／算術）`+2%`。
     - **9:16 YouTube Shorts 快報**：建議 `+18%`～`+25%` 維持緊湊度。
   - 產生 `build/voices/dur.json` 後，立即將 `timeline.js` 與 `build/build_audio.py` 鎖定到實際語音長度（零截斷、零長空白）。
2. **混音 (`build/build_audio.py`)**：
   - 48000Hz Stereo、HPF `85Hz`、輕壓縮正規化；極低頻環境底噪壓低在旁白 RMS **≤ 12%**。
3. **影像分段渲染 (`core/render/video.mjs`)**：
   - 依章節獨立渲染（`--fps 30 --workers 4`），避免長片單次記憶體不足。
4. **響度校正與封裝 (`core/render/mux.sh`)**：
   - 務必加 **`LEMO_COLOR=bt709`**、`grain=0`（維持瑞士平面向量銳利度）、目標 **`-14 LUFS`**。
5. **無損合併與片尾串接**：
   - 建立 `build/filelist.txt` 列出正片各段與使用者所選的 `片尾/<名稱>/final_output.mp4`。
   - 使用 `ffmpeg -f concat -safe 0 -i build/filelist.txt -c:v copy -c:a aac -b:a 256k -ar 48000 -ac 2 -movflags +faststart final_output.mp4` 輸出單一成品，避免接縫處 AAC DTS 警告與爆音。
6. **交付物與自我檢查**：
   - 必備交付：`final_output.mp4`、`subtitles_zh-Hant.srt`（獨立命名避免播放器疊字）、`poster.png`、`TREATMENT.md`、`CREDITS`。
   - 必跑驗證：`ffprobe`（解析度／FPS／`yuv420p bt709`／`AAC 48000Hz stereo`／時長）、`ebur128`（約 `-14 LUFS`）、`blackdetect`（無黑畫面）、`ffmpeg -v error -f null -`（`DECODE_CLEAN`）、`grep` 確認無 LemoLab 標記。
