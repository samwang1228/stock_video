"""Generate all 21 edge-tts (zh-TW-HsiaoChenNeural) voiceover clips for PCB族群EP01."""
import json
import os
import re
import subprocess
import soundfile as sf

HERE = os.path.dirname(os.path.abspath(__file__))
PROJ = os.path.dirname(HERE)
VDIR = os.path.join(HERE, "voices")
os.makedirs(VDIR, exist_ok=True)

EDGE_TTS = "/Users/wangshaocheng/lemo-opuscar/.venv/bin/edge-tts"
VOICE = "zh-TW-HsiaoChenNeural"

def load_lines_from_timeline():
    path = os.path.join(PROJ, "timeline.js")
    src = open(path, encoding="utf-8").read()
    pattern = re.compile(
        r"id:\s*'([^']+)'[^}]*?rate:\s*'([^']+)'[^}]*?say:\s*'([^']+)'",
        re.S,
    )
    items = pattern.findall(src)
    if len(items) != 21:
        raise RuntimeError(f"Expected 21 narration items in timeline.js, found {len(items)}")
    return items

def main():
    lines = load_lines_from_timeline()
    dur_map = {}
    for sid, rate, text in lines:
        mp3 = os.path.join(VDIR, f"{sid}.mp3")
        wav = os.path.join(VDIR, f"{sid}.wav")
        subprocess.check_call([
            EDGE_TTS,
            "--voice", VOICE,
            f"--rate={rate}",
            "--text", text,
            "--write-media", mp3,
        ])
        subprocess.check_call([
            "ffmpeg", "-y", "-v", "error", "-i", mp3,
            "-ac", "1", "-ar", "24000", "-sample_fmt", "s16", wav,
        ])
        dur = round(sf.info(wav).duration, 3)
        dur_map[sid] = dur
        print(f"OK {sid} ({rate}): {dur:.3f}s", flush=True)

    dur_path = os.path.join(VDIR, "dur.json")
    with open(dur_path, "w", encoding="utf-8") as f:
        json.dump(dur_map, f, ensure_ascii=False, indent=2)
    print("DONE dur.json:", json.dumps(dur_map, ensure_ascii=False))

if __name__ == "__main__":
    main()
