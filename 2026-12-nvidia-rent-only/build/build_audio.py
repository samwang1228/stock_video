"""Build per-chapter stereo 48kHz WAV tracks (narration + subtle ≤12% low-freq ambient bed)."""
import os, sys, json
import numpy as np
import soundfile as sf
from scipy.signal import resample_poly

HERE = os.path.dirname(os.path.abspath(__file__))
PROJ = os.path.dirname(HERE)
LIB = os.environ.get("LIB", "/Users/wangshaocheng/lemo-opuscar")
sys.path.insert(0, os.path.join(LIB, "core", "audio"))
import sfx

SR = sfx.SR  # 48000

CHAPTER_PLAN = {
    "ch01":  (42.4, [("ch01_01", 0.30, 17.85), ("ch01_02", 18.12, 30.85), ("ch01_03", 31.12, 42.10)]),
    "ch02":  (63.0, [("ch02_01", 0.35, 27.05), ("ch02_02", 27.32, 54.15), ("ch02_03", 54.42, 62.65)]),
    "ch03":  (66.8, [("ch03_01", 0.35, 27.72), ("ch03_02", 28.00, 51.96), ("ch03_03", 52.24, 66.45)]),
    "ch04":  (65.0, [("ch04_01", 0.35, 29.88), ("ch04_02", 30.15, 57.50), ("ch04_03", 57.77, 64.60)]),
    "ch05":  (32.5, [("ch05_01", 0.35, 22.80), ("ch05_02", 23.08, 32.15)]),
    "outro": (9.0,  [("outro_01", 0.45, 8.60)]),
}


def make_ambient_bed(dur):
    """Very subtle low-frequency tech ambient floor (filtered warm drone), strictly <= 12% of narration RMS."""
    n = int(round(dur * SR))
    tt = np.arange(n) / SR
    # Soft fifth drone at D2/A2 with slow breathing modulation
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
    # Scale to ~0.015 RMS (well under 12% of narration RMS ~0.18 -> ~8%)
    mono = mono * (0.014 / rms)
    # Gentle fade in/out at chapter edges (avoid clicks on concat)
    f = min(int(0.45 * SR), n // 6)
    mono[:f] *= np.linspace(0.0, 1.0, f)
    mono[-f:] *= np.linspace(1.0, 0.0, f)
    stereo = np.stack([mono, mono], axis=1)
    return stereo


def main():
    vdir = os.path.join(HERE, "voices")
    adir = os.path.join(HERE, "audio")
    os.makedirs(adir, exist_ok=True)
    dur_map = json.load(open(os.path.join(vdir, "dur.json"), encoding="utf-8"))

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
            # Time-fit check: warn if slightly longer than window
            max_dur = t1 - t0
            actual = len(y) / SR
            if actual > max_dur:
                print(f"WARN {sid}: {actual:.2f}s > window {max_dur:.2f}s (trimming gentle tail)")
                y = y[: int(max_dur * SR)]
            # Broadcast HPF + gentle compression
            y = sfx.hp(y, 85)
            y = sfx.compress(y, thr=0.20, ratio=3.5, att=0.004, rel=0.07)
            rms = float(np.sqrt(np.mean(y ** 2))) + 1e-9
            y = y * (0.18 / rms)
            sfx.add(voice_buf, y, t0, gain=0.80, pan=0.0)

        bed = make_ambient_bed(cdur)
        mix = voice_buf + bed
        # Soft per-channel limiter
        mix[:, 0] = sfx.limit(mix[:, 0], ceil=0.89)
        mix[:, 1] = sfx.limit(mix[:, 1], ceil=0.89)

        v_rms = float(np.sqrt(np.mean(voice_buf ** 2))) + 1e-9
        b_rms = float(np.sqrt(np.mean(bed ** 2))) + 1e-9
        out_wav = os.path.join(adir, f"{ch}.wav")
        sf.write(out_wav, mix.astype(np.float32), SR, subtype="PCM_24")
        print(f"OK {ch}.wav ({cdur:.1f}s) | voice_rms={v_rms:.4f} bed_rms={b_rms:.4f} ({100*b_rms/v_rms:.1f}%)")


if __name__ == "__main__":
    main()
