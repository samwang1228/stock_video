# 影音下載與本地語音合成工具說明

本專案整合了兩個零 API 費用的本地工具：
1. **`yt-dlp` 影音下載器（CLI ＋ Web UI）**
2. **`f5-tts-mlx` 語音合成／聲音克隆（Apple Silicon Metal GPU 加速）**

---

## 一、`yt-dlp` 影音下載器

### 1. 安裝與更新（Homebrew）
若下載 YouTube 出現 `403 Forbidden`，通常是 `yt-dlp` 版本過舊，請先升級：
```bash
brew upgrade yt-dlp
yt-dlp --version
```

### 2. 使用 Web UI（推薦）
啟動本地伺服器：
```bash
python3 yt-dlp-ui/app.py
```
瀏覽器開啟：**http://127.0.0.1:8765**

支援功能：
- **影片網址**＋「取得資訊」（預覽縮圖、標題、頻道、時長）
- **下載格式**：音訊（`mp3` / `wav` / `m4a`）與影片（`mp4` / `webm` / `mkv`）
- **畫質／音質**：依格式自動切換（音訊最高 VBR 0 或無損 WAV；影片最高 / 4K / 2K / 1080p / 720p / 480p / 360p）
- **時間區間**：填寫開始／結束時間（如 `00:01:15` 或 `75`）；**兩個欄位都留空時預設下載全片**
- 下載檔案預設存放在 `downloads/`

#### 查詢／關閉佔用中的 port 8765
```bash
# 查看監聽中的 port
sudo lsof -iTCP -sTCP:LISTEN -n -P

# 強制關閉佔用 port 8765 的程序
sudo kill -9 $(lsof -t -i:8765)
```

### 3. CLI 常用指令
> **注意**：雙引號內的網址**不要**在 `?`、`=` 前加反斜線（`\`），否則會變成字面值導致網址錯誤。

- **下載指定區間並轉為最佳音質 MP3**：
  ```bash
  yt-dlp -x --audio-format mp3 --audio-quality 0 \
    --download-sections "*00:01:15-00:02:30" \
    -P downloads \
    "https://youtu.be/VIDEO_ID"
  ```
- **下載全片為無損 WAV（適合拿來做參考音檔）**：
  ```bash
  yt-dlp -x --audio-format wav -P downloads "https://youtu.be/VIDEO_ID"
  ```
- **下載指定區間為 1080p MP4**：
  ```bash
  yt-dlp -f "bestvideo[height<=1080][ext=mp4]+bestaudio[ext=m4a]/best[height<=1080]" \
    --merge-output-format mp4 \
    --download-sections "*00:00:10-00:01:00" \
    --force-keyframes-at-cuts \
    -P downloads \
    "https://youtu.be/VIDEO_ID"
  ```

---

## 二、`f5-tts-mlx` 本地語音合成（Apple Silicon）

目前已在專案根目錄建立隔離虛擬環境 **`.venv-f5`**（使用既有 **Python 3.14.9**），不影響系統其他 Python 套件。

### 1. 重建環境（若有需要）
```bash
/opt/homebrew/bin/python3.14 -m venv .venv-f5
.venv-f5/bin/pip install f5-tts-mlx
```

> **已知相容性修補**：若安裝的 `f5-tts-mlx 0.2.6` 執行時在 `cfm.py:373` 出現 `TypeError: normal(): incompatible function arguments`，將 `.venv-f5/lib/python3.14/site-packages/f5_tts_mlx/cfm.py` 第 373 行的：
> ```python
> y0.append(mx.random.normal((self.num_channels, dur)))
> ```
> 改為：
> ```python
> y0.append(mx.random.normal((self.num_channels, int(dur))))
> ```

### 2. 準備參考音檔（建議 5–10 秒、單人、無背景音樂）
`f5-tts-mlx` 需要 **24kHz、單聲道、16-bit PCM WAV**：
```bash
# 全檔轉換
ffmpeg -y -i input.mp3 -ac 1 -ar 24000 -sample_fmt s16 tts-test/ref_24k.wav

# 或擷取其中乾淨的 7 秒（例如 0.20s 到 7.20s）
ffmpeg -y -ss 0.20 -to 7.20 -i input.mp3 -ac 1 -ar 24000 -sample_fmt s16 tts-test/ref_24k.wav
```

小技巧：可用 `ffmpeg` 找停頓點避免切在字中間：
```bash
ffmpeg -i input.mp3 -t 15 -af silencedetect=noise=-25dB:d=0.12 -f null - 2>&1 | grep silence_
```

### 3. 生成語音
`--ref-text` 務必與參考音檔實際念出的文字**逐字一致**，對齊效果才會自然：
```bash
.venv-f5/bin/python -m f5_tts_mlx.generate \
  --text "今天我們用五分鐘，從公開資訊完整拆解：華府的法案壓力、每小時五美元的拆帳設計，以及這將如何牽動台灣供應鏈的訂單洗牌。" \
  --ref-audio tts-test/ref_24k.wav \
  --ref-text "這裡填入參考音檔實際念出的逐字內容。" \
  --output tts-test/output.wav \
  --estimate-duration True
```

### 4. 常用調整參數
| 參數 | 預設 | 說明 |
| :--- | :---: | :--- |
| `--speed` | `1.0` | 調整語速。覺得太急可試 `0.85`～`0.92` |
| `--q` | 無 | 量化加速與省記憶體，支援 `4` 或 `8`（如 `--q 4`） |
| `--method` | `rk4` | ODE 取樣方法：`euler`（較快）、`midpoint`、`rk4`（品質較佳） |
| `--steps` | `8` | 取樣步數，越大越細緻但越慢 |
| `--seed` | 隨機 | 固定隨機種子，方便重現相同結果 |

範例（放慢語速＋4-bit 量化加速）：
```bash
.venv-f5/bin/python -m f5_tts_mlx.generate \
  --text "要合成的文字" \
  --ref-audio tts-test/ref_24k.wav \
  --ref-text "參考音檔逐字內容" \
  --output tts-test/output_slow.wav \
  --estimate-duration True \
  --speed 0.88 \
  --q 4
```

> **提醒**：正式上架影片請使用**本人錄製**或**明確取得授權**的參考音檔。

---

## 三、相關目錄與 `.gitignore`
- `yt-dlp-ui/`：下載器後端 [app.py](yt-dlp-ui/app.py)、前端 [index.html](yt-dlp-ui/index.html)、指令備忘 [command.txt](yt-dlp-ui/command.txt)
- `downloads/`：`yt-dlp` 下載輸出目錄（已加入 `.gitignore`）
- `.venv-f5/`：`f5-tts-mlx` 專用虛擬環境（已加入 `.gitignore`）
- `tts-test/`：參考音檔與語音合成測試輸出
- [.gitignore](.gitignore)：已忽略 `*.mp4`、`*.wav`、`*.mp3`、`.venv-f5/`、`downloads/`
