"""Build stereo 48kHz WAV track for 智邦BIS重訊 (f5-tts-mlx narration + subtle <=12% low-freq ambient bed)."""
import os
import sys
import numpy as np
import soundfile as sf
from scipy.signal import resample_poly

HERE = os.path.dirname(os.path.abspath(__file__))
LIB = os.environ.get("LIB", "/Users/wangshaocheng/lemo-opuscar")
sys.path.insert(0, os.path.join(LIB, "core", "audio"))
import sfx

SR = sfx.SR  # 48000
MAIN_DUR = 76.15

PLAN = [
    ("s1_01", 0.25),
    ("s2_01", 11.80),
    ("s3_01", 24.55),
    ("s4_01", 39.20),
    ("s4_02", 48.80),
    ("s5_01", 57.70),
]

def make_ambient_bed(dur):
    n = int(round(dur * SR))
    tt = np.arange(n) / SR
    drone = (
        0.55 * np.sin(2 * np.pi * 73.42 * tt)
        + 0.30 * np.sin(2 * np.pi * 110.0 * tt)
        + 0.15 * np.sin(2 * np.pi * 146.83 * tt)
    )
    lfo = 0.85 + 0.15 * np.sin(2 * np.pi * 0.12 * tt)
    noise_floor = sfx.lp(sfx.noise(dur), 260) * 0.18
    mono = (drone * lfo + noise_floor).astype(np.float32)
    mono = sfx.hp(mono, 42)
    rms = float(np.sqrt(np.mean(mono ** 2))) + 1e-9
    mono = mono * (0.014 / rms)
    f = min(int(0.45 * SR), n // 6)
    mono[:f] *= np.linspace(0.0, 1.0, f)
    mono[-f:] *= np.linspace(1.0, 0.0, f)
    return np.stack([mono, mono], axis=1)

def main():
    vdir = os.path.join(HERE, "voices_edge")
    adir = os.path.join(HERE, "audio")
    os.makedirs(adir, exist_ok=True)

    n = int(round(MAIN_DUR * SR))
    voice_buf = np.zeros((n, 2), dtype=np.float64)

    for sid, t0 in PLAN:
        wpath = os.path.join(vdir, f"{sid}.wav")
        y, sr = sf.read(wpath, dtype="float32")
        if y.ndim > 1:
            y = y.mean(axis=1)
        if sr != SR:
            y = resample_poly(y, SR, sr).astype(np.float32)
        y = sfx.hp(y, 85)
        y = sfx.compress(y, thr=0.22, ratio=2.4, att=0.006, rel=0.09)
        rms = float(np.sqrt(np.mean(y ** 2))) + 1e-9
        y = y * (0.18 / rms)
        sfx.add(voice_buf, y, t0, gain=0.82, pan=0.0)

    bed = make_ambient_bed(MAIN_DUR)
    mix = voice_buf + bed
    mix[:, 0] = sfx.limit(mix[:, 0], ceil=0.89)
    mix[:, 1] = sfx.limit(mix[:, 1], ceil=0.89)

    v_rms = float(np.sqrt(np.mean(voice_buf ** 2))) + 1e-9
    b_rms = float(np.sqrt(np.mean(bed ** 2))) + 1e-9
    out_wav = os.path.join(adir, "main.wav")
    sf.write(out_wav, mix.astype(np.float32), SR, subtype="PCM_24")
    print(f"OK main.wav ({MAIN_DUR:.2f}s) | voice_rms={v_rms:.4f} bed_rms={b_rms:.4f} ({100*b_rms/v_rms:.1f}%)")

if __name__ == "__main__":
    main()
