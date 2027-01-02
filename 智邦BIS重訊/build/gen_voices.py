"""Generate all narration WAV clips for 智邦BIS重訊 using f5-tts-mlx."""
import json
import os
import time
import soundfile as sf
from f5_tts_mlx.generate import generate

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
VDIR = os.path.join(HERE, "voices")
os.makedirs(VDIR, exist_ok=True)

REF_AUDIO = os.path.join(ROOT, "tts-test", "f5_blend_ab_ch01_03.wav")
REF_TEXT = "今天我們用五分鐘，從公開資訊完整拆解：華府的法案壓力、每小時五美元的拆帳設計，以及這將如何牽動台灣供應鏈的訂單洗牌。"

LINES = [
    ("s1_01", "美國商務部工業與安全局 BIS 宣布擴大出口管制實體清單，新增的台灣華運國際物流，別名欄位竟出現與智邦完全相同的英文名稱。"),
    ("s2_01", "智邦在十九日晚間六點多發布重訊澄清：公司非屬列管實體清單，是獨立運作的台灣上市公司，與華運沒有任何股權、所有權或實質控制關係。"),
    ("s3_01", "雙方商業往來僅限兩項獨立交易合約：第一，桃園大園航翔路九號及八十五號倉庫租賃，已於二零二五年十二月十八日公告；第二，國內貨櫃運輸與進出口報關委外。"),
    ("s4_01", "智邦已立即啟動營運隔離，暫停所有華運相關倉儲與運輸作業，改由合規物流接替，整體營運不受影響。"),
    ("s4_02", "並正委任美國出口管制法律顧問，向 BIS 最終用戶審查委員會申請，移除實體清單上的別名標註。"),
]

def main():
    dur_map = {}
    for sid, text in LINES:
        out_path = os.path.join(VDIR, f"{sid}.wav")
        t0 = time.time()
        print(f"Generating {sid}: {text[:24]}...", flush=True)
        generate(
            generation_text=text,
            ref_audio_path=REF_AUDIO,
            ref_audio_text=REF_TEXT,
            estimate_duration=True,
            output_path=out_path,
        )
        info = sf.info(out_path)
        dur = round(info.duration, 3)
        dur_map[sid] = dur
        print(f"  DONE {sid}: {dur:.3f}s (elapsed {time.time()-t0:.1f}s)", flush=True)

    dur_path = os.path.join(VDIR, "dur.json")
    with open(dur_path, "w", encoding="utf-8") as f:
        json.dump(dur_map, f, ensure_ascii=False, indent=2)
    print(f"Wrote {dur_path}: {dur_map}")

if __name__ == "__main__":
    main()
