"""Build per-chapter stereo 48kHz WAV tracks for AI融資 (紹年股神 — 2027 New Year Special)."""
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
    "ch01":  (48.0, [("ch01_01", 0.30, 13.16), ("ch01_02", 13.38, 32.00), ("ch01_03", 32.22, 47.54)]),
    "ch02":  (80.8, [("ch02_01", 0.30, 25.37), ("ch02_02", 25.59, 56.15), ("ch02_03", 56.37, 80.35)]),
    "ch03":  (61.5, [("ch03_01", 0.30, 21.78), ("ch03_02", 22.00, 42.40), ("ch03_03", 42.62, 61.01)]),
    "ch04":  (81.2, [("ch04_01", 0.30, 28.20), ("ch04_02", 28.42, 59.07), ("ch04_03", 59.29, 80.70)]),
    "ch05":  (74.8, [("ch05_01", 0.30, 23.94), ("ch05_02", 24.16, 58.34), ("ch05_03", 58.56, 74.29)]),
    "ch06":  (64.4, [("ch06_01", 0.30, 24.48), ("ch06_02", 24.70, 50.77), ("ch06_03", 50.99, 63.86)]),
    "ch07":  (47.8, [("ch07_01", 0.30, 27.08), ("ch07_02", 27.30, 37.12), ("ch07_03", 37.34, 47.30)]),
    "outro": (16.5, [("outro_01", 0.30, 5.50), ("outro_02", 5.72, 12.60), ("outro_03", 12.82, 15.65)]),
}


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
