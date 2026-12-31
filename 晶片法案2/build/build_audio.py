"""Build 48kHz stereo WAV for 晶片法案2 main segment (55.8s).
Subtle low-frequency tech pulse ambient bed (strictly <= 12% of narration RMS).
"""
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
DUR = 55.8

SEGS = [
    ("s1_01", 0.20,  7.78),
    ("s2_01", 7.98, 15.00),
    ("s2_02", 15.20, 25.27),
    ("s3_01", 25.47, 34.09),
    ("s3_02", 34.29, 40.00),
    ("s4_01", 40.20, 51.19),
    ("s4_02", 51.39, 55.36),
]


def make_pulse_bed(dur):
    n = int(round(dur * SR))
    tt = np.arange(n) / SR
    drone = (
        0.55 * np.sin(2 * np.pi * 73.42 * tt)
        + 0.30 * np.sin(2 * np.pi * 110.0 * tt)
        + 0.15 * np.sin(2 * np.pi * 146.83 * tt)
    )
    # Subtle 120 BPM low-freq tech pulse modulation (no harsh beat)
    pulse = 0.78 + 0.22 * (0.5 + 0.5 * np.sin(2 * np.pi * 2.0 * tt))
    noise_floor = sfx.lp(sfx.noise(dur), 240) * 0.16
    mono = (drone * pulse + noise_floor).astype(np.float32)
    mono = sfx.hp(mono, 42)
    rms = float(np.sqrt(np.mean(mono ** 2))) + 1e-9
    mono = mono * (0.013 / rms)
    fi = int(0.30 * SR)
    fo = int(0.40 * SR)
    mono[:fi] *= np.linspace(0.0, 1.0, fi)
    mono[-fo:] *= np.linspace(1.0, 0.0, fo)
    return np.stack([mono, mono], axis=1)


def main():
    vdir = os.path.join(HERE, "voices")
    adir = os.path.join(HERE, "audio")
    os.makedirs(adir, exist_ok=True)

    n = int(round(DUR * SR))
    voice_buf = np.zeros((n, 2), dtype=np.float64)
    for sid, t0, t1 in SEGS:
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
        sfx.add(voice_buf, y, t0, gain=0.82, pan=0.0)

    bed = make_pulse_bed(DUR)
    mix = voice_buf + bed
    mix[:, 0] = sfx.limit(mix[:, 0], ceil=0.89)
    mix[:, 1] = sfx.limit(mix[:, 1], ceil=0.89)

    v_rms = float(np.sqrt(np.mean(voice_buf ** 2))) + 1e-9
    b_rms = float(np.sqrt(np.mean(bed ** 2))) + 1e-9
    out_wav = os.path.join(adir, "main.wav")
    sf.write(out_wav, mix.astype(np.float32), SR, subtype="PCM_24")
    print(f"OK main.wav ({DUR:.1f}s) | voice_rms={v_rms:.4f} bed_rms={b_rms:.4f} ({100*b_rms/v_rms:.1f}%)")


if __name__ == "__main__":
    main()
