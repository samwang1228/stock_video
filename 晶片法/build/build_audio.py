"""Build per-chapter stereo 48kHz WAV tracks for 晶片法 (紹年股神)."""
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

CHAPTER_PLAN = {
    "ch01":  (49.3,  [("ch01_01", 0.35, 19.25), ("ch01_02", 19.50, 33.78), ("ch01_03", 34.03, 48.74)]),
    "ch02":  (76.8,  [("ch02_01", 0.35, 24.46), ("ch02_02", 24.71, 51.71), ("ch02_03", 51.96, 76.29)]),
    "ch03":  (103.9, [("ch03_01", 0.35, 28.81), ("ch03_02", 29.06, 51.21), ("ch03_03", 51.46, 77.10), ("ch03_04", 77.35, 103.34)]),
    "ch04":  (93.4,  [("ch04_01", 0.35, 27.06), ("ch04_02", 27.31, 48.55), ("ch04_03", 48.80, 68.84), ("ch04_04", 69.09, 92.89)]),
    "ch05":  (104.8, [("ch05_01", 0.35, 29.09), ("ch05_02", 29.34, 55.16), ("ch05_03", 55.41, 79.33), ("ch05_04", 79.58, 104.20)]),
    "ch06":  (74.8,  [("ch06_01", 0.35, 24.80), ("ch06_02", 25.05, 49.99), ("ch06_03", 50.24, 74.29)]),
    "ch07":  (65.7,  [("ch07_01", 0.35, 26.89), ("ch07_02", 27.14, 53.83), ("ch07_03", 54.08, 65.12)]),
    "outro": (10.4,  [("outro_01", 0.35, 9.83)]),
}


def make_ambient_bed(dur):
    """Very subtle low-frequency tech ambient floor (<= 12% of narration RMS)."""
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
    mono = mono * (0.013 / rms)
    f = min(int(0.45 * SR), n // 6)
    mono[:f] *= np.linspace(0.0, 1.0, f)
    mono[-f:] *= np.linspace(1.0, 0.0, f)
    return np.stack([mono, mono], axis=1)


def main():
    vdir = os.path.join(HERE, "voices")
    adir = os.path.join(HERE, "audio")
    os.makedirs(adir, exist_ok=True)
    for ch, (cdur, segs) in CHAPTER_PLAN.items():
        n = int(round(cdur * SR))
        voice_buf = np.zeros((n, 2), dtype=np.float64)
        for sid, t0, t1 in segs:
            wpath = os.path.join(vdir, f"{sid}.wav")
            y, sr = sf.read(wpath, dtype="float32")
            if y.ndim > 1:
                y = y.mean(axis=1)
            if sr != SR:
                y = resample_poly(y, SR, sr).astype(np.float32)
            max_dur = t1 - t0
            if len(y) / SR > max_dur:
                print(f"WARN {sid}: {len(y)/SR:.2f}s > {max_dur:.2f}s")
                y = y[: int(max_dur * SR)]
            y = sfx.hp(y, 85)
            y = sfx.compress(y, thr=0.20, ratio=3.5, att=0.004, rel=0.07)
            rms = float(np.sqrt(np.mean(y ** 2))) + 1e-9
            y = y * (0.18 / rms)
            sfx.add(voice_buf, y, t0, gain=0.80, pan=0.0)

        bed = make_ambient_bed(cdur)
        mix = voice_buf + bed
        mix[:, 0] = sfx.limit(mix[:, 0], ceil=0.89)
        mix[:, 1] = sfx.limit(mix[:, 1], ceil=0.89)

        v_rms = float(np.sqrt(np.mean(voice_buf ** 2))) + 1e-9
        b_rms = float(np.sqrt(np.mean(bed ** 2))) + 1e-9
        out_wav = os.path.join(adir, f"{ch}.wav")
        sf.write(out_wav, mix.astype(np.float32), SR, subtype="PCM_24")
        print(f"OK {ch}.wav ({cdur:.1f}s) | voice_rms={v_rms:.4f} bed_rms={b_rms:.4f} ({100*b_rms/v_rms:.1f}%)")


if __name__ == "__main__":
    main()
