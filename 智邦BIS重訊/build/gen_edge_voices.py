"""Generate all narration + Christmas outro voices using edge-tts (zh-TW-HsiaoChenNeural, +10%)."""
import json
import os
import subprocess
import soundfile as sf

HERE = os.path.dirname(os.path.abspath(__file__))
VDIR = os.path.join(HERE, "voices_edge")
os.makedirs(VDIR, exist_ok=True)

EDGE_TTS = "/Users/wangshaocheng/lemo-opuscar/.venv/bin/edge-tts"
VOICE = "zh-TW-HsiaoChenNeural"
RATE = "+10%"

LINES = [
    ("s1_01", "美國商務部工業與安全局 BIS 宣布擴大出口管制實體清單，新增的台灣華運國際物流，別名欄位竟出現與智邦完全相同的英文名稱。"),
    ("s2_01", "智邦在十九日晚間六點多發布重訊澄清：公司非屬列管實體清單，是獨立運作的台灣上市公司，與華運沒有任何股權、所有權或實質控制關係。"),
    ("s3_01", "雙方商業往來僅限兩項獨立交易合約：第一，桃園大園航翔路九號及八十五號倉庫租賃，已於二零二五年十二月十八日公告；第二，國內貨櫃運輸與進出口報關委外。"),
    ("s4_01", "智邦已立即啟動營運隔離，暫停所有華運相關倉儲與運輸作業，改由合規物流接替，整體營運不受影響。"),
    ("s4_02", "並正委任美國出口管制法律顧問，向 BIS 最終用戶審查委員會申請，移除實體清單上的別名標註。"),
    ("s5_01", "總結來看，即使這次是烏龍別名，智邦在公布後仍一度急跌近兩成；但在十二月三十一日已收復跌幅，甚至拉上漲停，收在一千八百七十五元。面對突發新聞，千萬別急著操作，務必先查證官方重訊！"),
    ("outro_xmas_01", "用數據看懂市場，祝你聖誕快樂！訂閱紹年股神，我們下支影片見。"),
]

def main():
    dur_map = {}
    for sid, text in LINES:
        mp3 = os.path.join(VDIR, f"{sid}.mp3")
        wav = os.path.join(VDIR, f"{sid}.wav")
        subprocess.check_call([
            EDGE_TTS,
            "--voice", VOICE,
            f"--rate={RATE}",
            "--text", text,
            "--write-media", mp3,
        ])
        subprocess.check_call([
            "ffmpeg", "-y", "-v", "error", "-i", mp3,
            "-ac", "1", "-ar", "24000", "-sample_fmt", "s16", wav,
        ])
        dur = round(sf.info(wav).duration, 3)
        dur_map[sid] = dur
        print(f"OK {sid}: {dur:.3f}s", flush=True)

    with open(os.path.join(VDIR, "dur.json"), "w", encoding="utf-8") as f:
        json.dump(dur_map, f, ensure_ascii=False, indent=2)
    print("DONE dur.json:", dur_map)

if __name__ == "__main__":
    main()
