"""Generate S5 summary and re-voiced Christmas outro with f5-tts-mlx."""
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

NEW_LINES = [
    ("s5_01", "總結來看，即使這次是烏龍別名，智邦在公布後仍一度急跌近兩成；但在十二月三十一日已收復跌幅，甚至拉上漲停，收在一千八百七十五元。面對突發新聞，千萬別急著操作，務必先查證官方重訊！"),
    ("outro_xmas_01", "用數據看懂市場，祝你聖誕快樂！訂閱紹年股神，我們下支影片見。"),
]

def main():
    dur_path = os.path.join(VDIR, "dur.json")
    dur_map = json.load(open(dur_path, encoding="utf-8")) if os.path.exists(dur_path) else {}

    for sid, text in NEW_LINES:
        out_path = os.path.join(VDIR, f"{sid}.wav")
        t0 = time.time()
        print(f"Generating {sid}: {text[:28]}...", flush=True)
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

    with open(dur_path, "w", encoding="utf-8") as f:
        json.dump(dur_map, f, ensure_ascii=False, indent=2)
    print("Updated dur.json:", dur_map)

if __name__ == "__main__":
    main()
