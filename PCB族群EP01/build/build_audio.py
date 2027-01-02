"""Build ONE continuous 48kHz stereo master WAV (full_main.wav) across CH01..CH07 for PCB族群EP01.
Prevents BGM drops / beat resets at chapter boundaries:
Layer 1: All 21 edge-tts narration clips placed at exact frame-accurate chapter offsets
Layer 2: Unbroken 104 BPM Swiss tech-editorial BGM (chapter-reactive harmony on bar downbeats) + continuous auto-ducking
Layer 3: Synced UI micro-SFX (whoosh, ping, snap)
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

# Exact video frame offsets computed from nb_frames / 30.0 of ch01_muxed.mp4 .. ch07_muxed.mp4
CHAPTER_FRAMES = [
    ("ch01", 1457),
    ("ch02", 2831),
    ("ch03", 2331),
    ("ch04", 2291),
    ("ch05", 2037),
    ("ch06", 2309),
    ("ch07", 2055),
]
TOTAL_FRAMES = sum(nf for _, nf in CHAPTER_FRAMES)  # 15311
TOTAL_DUR = TOTAL_FRAMES / 30.0  # 510.366667s

CHAPTER_OFFSETS = {}
_acc = 0
for _ch, _nf in CHAPTER_FRAMES:
    CHAPTER_OFFSETS[_ch] = _acc / 30.0
    _acc += _nf

CHAPTER_EVENTS = {
    "ch01": ([("ch01_01", 0.350), ("ch01_02", 8.306), ("ch01_03", 28.214)], [0.05, 8.15, 28.06], [18.1, 29.0, 29.45, 29.9, 30.35]),
    "ch02": ([("ch02_01", 0.350), ("ch02_02", 20.330), ("ch02_03", 41.462), ("ch02_04", 62.882)], [0.05, 20.18, 41.31, 62.73], [21.0, 42.1, 63.5]),
    "ch03": ([("ch03_01", 0.350), ("ch03_02", 31.274), ("ch03_03", 64.334)], [0.05, 31.12], [2.2, 32.0, 47.5, 59.5, 67.5]),
    "ch04": ([("ch04_01", 0.350), ("ch04_02", 22.370), ("ch04_03", 45.374)], [0.05, 22.22, 45.22], [1.4, 2.2, 3.0, 3.8, 46.2, 60.0]),
    "ch05": ([("ch05_01", 0.350), ("ch05_02", 37.250)], [0.05, 37.10], [1.5, 12.0, 38.0, 50.0]),
    "ch06": ([("ch06_01", 0.350), ("ch06_02", 13.946), ("ch06_03", 58.742)], [0.05, 13.80], [14.8, 25.0, 36.0, 47.0, 59.5]),
    "ch07": ([("ch07_01", 0.350), ("ch07_02", 24.314), ("ch07_03", 57.470)], [0.05, 24.16, 57.32], [1.5, 25.0, 36.0, 48.0, 58.2]),
}

def midi_to_hz(m):
    return 440.0 * (2.0 ** ((m - 69.0) / 12.0))

def soft_kick(dur=0.22):
    n = int(round(dur * SR))
    tt = np.arange(n) / SR
    freq = 92.0 * np.exp(-tt * 24.0) + 46.0
    phase = 2 * np.pi * np.cumsum(freq) / SR
    env = np.exp(-tt * 15.0) * (1.0 - np.exp(-tt * 400.0))
    return (np.sin(phase) * env).astype(np.float32)

def soft_hat(dur=0.045):
    sig = sfx.noise(dur)
    sig = sfx.hp(sig, 5800)
    sig = sfx.lp(sig, 11000)
    tt = np.arange(len(sig)) / SR
    env = np.exp(-tt * 72.0) * (1.0 - np.exp(-tt * 800.0))
    return (sig * env).astype(np.float32)

def pluck_note(midi, dur=0.55, warm=True):
    n = int(round(dur * SR))
    tt = np.arange(n) / SR
    f = midi_to_hz(midi)
    env = np.exp(-tt * 5.8) * (1.0 - np.exp(-tt * 260.0))
    sig = (
        0.72 * np.sin(2 * np.pi * f * tt)
        + 0.22 * np.sin(2 * np.pi * (2 * f) * tt) * np.exp(-tt * 4.5)
        + 0.06 * np.sin(2 * np.pi * (3 * f) * tt) * np.exp(-tt * 9.0)
    ) * env
    return sfx.lp(sig.astype(np.float32), 2100 if warm else 3600)

def pad_chord(midis, dur):
    n = int(round(dur * SR))
    tt = np.arange(n) / SR
    sig = np.zeros(n, dtype=np.float64)
    for i, m in enumerate(midis):
        f = midi_to_hz(m)
        lfo = 0.88 + 0.12 * np.sin(2 * np.pi * (0.28 + 0.05 * i) * tt + i)
        sig += (np.sin(2 * np.pi * f * tt) + 0.18 * np.sin(2 * np.pi * (2 * f) * tt)) * lfo / len(midis)
    env = np.clip(tt / 0.35, 0.0, 1.0) * np.clip((dur - tt) / 0.55, 0.0, 1.0)
    return sfx.hp(sfx.lp((sig * env).astype(np.float32), 920), 75)

def make_whoosh(dur=0.28, f0=320, f1=1450):
    sig = sfx.bp(sfx.noise(dur), f0, f1)
    tt = np.arange(len(sig)) / SR
    env = np.sin(np.pi * (tt / dur)) ** 1.6
    return (sig * env).astype(np.float32)

def make_ping(midi=84, dur=0.52):
    n = int(round(dur * SR))
    tt = np.arange(n) / SR
    f = midi_to_hz(midi)
    env = np.exp(-tt * 7.5) * (1.0 - np.exp(-tt * 500.0))
    return ((0.75 * np.sin(2 * np.pi * f * tt) + 0.25 * np.sin(2 * np.pi * (f * 2.0) * tt) * np.exp(-tt * 12.0)) * env).astype(np.float32)

def make_snap(dur=0.14):
    sig = sfx.bp(sfx.noise(dur), 1200, 2600)
    tt = np.arange(len(sig)) / SR
    tone = np.sin(2 * np.pi * 420 * tt) * np.exp(-tt * 42.0)
    env = np.exp(-tt * 38.0) * (1.0 - np.exp(-tt * 900.0))
    return ((sig * 0.65 + tone * 0.35) * env).astype(np.float32)

def prog_for_time(t):
    if t < 48.57:
        # ch01 minor suspense (Bm - G - Em - F#m)
        return [[59, 62, 66], [55, 59, 62], [52, 55, 59], [54, 57, 61]], True, False
    elif t < 297.00:
        # ch02..ch04 steady editorial (D - A - Bm - G)
        return [[50, 57, 62, 66], [49, 57, 61, 64], [50, 54, 59, 62], [50, 55, 59, 62]], True, False
    elif t < 364.90:
        # ch05 focused forward motion (Bm - A - G - A)
        return [[50, 54, 59, 62], [52, 57, 61, 64], [50, 55, 59, 62], [52, 57, 61, 64]], False, True
    else:
        # ch06..ch07 bright resolving (Dmaj9 - Gmaj7 - A - D)
        return [[50, 57, 64, 66], [50, 55, 59, 66], [52, 57, 61, 64], [50, 57, 62, 66]], False, True

def make_continuous_bgm(dur):
    """Single unbroken 104 BPM grid from 0 to dur — zero resets or dips at chapter cuts."""
    n = int(round(dur * SR))
    bgm = np.zeros((n, 2), dtype=np.float64)
    bpm = 104.0
    beat = 60.0 / bpm
    bar = beat * 4.0
    kick_w = soft_kick()
    hat_w = soft_hat()

    t_bar = 0.0
    bar_idx = 0
    while t_bar < dur:
        prog, warm, shimmer = prog_for_time(t_bar)
        chord = prog[bar_idx % len(prog)]
        cdur = min(bar + 0.55, dur - t_bar)  # slightly overlapping pad release for smooth chord glide
        if cdur > 0.2:
            sfx.add(bgm, pad_chord(chord, cdur), t_bar, gain=0.14, pan=0.0)
        for b in range(4):
            bt = t_bar + b * beat
            if bt >= dur:
                break
            if b in (0, 2):
                sfx.add(bgm, kick_w, bt, gain=0.125, pan=0.0)
            off = bt + beat * 0.5
            if off < dur:
                sfx.add(bgm, hat_w, off, gain=0.042, pan=0.22 if b % 2 == 0 else -0.22)
            pn = pluck_note(chord[b % len(chord)] + 12, dur=0.50, warm=warm)
            sfx.add(bgm, pn, bt, gain=0.064, pan=-0.26 if b % 2 == 0 else 0.26)
            if shimmer and off < dur:
                pn2 = pluck_note(chord[(b + 1) % len(chord)] + 12, dur=0.38, warm=False)
                sfx.add(bgm, pn2, off, gain=0.036, pan=0.18 if b % 2 == 0 else -0.18)
        t_bar += bar
        bar_idx += 1

    # Single fade-in at video start and single fade-out at video end (NO mid-video fades!)
    fi = int(0.35 * SR)
    fo = int(1.10 * SR)
    bgm[:fi] *= np.linspace(0.0, 1.0, fi)[:, None]
    bgm[-fo:] *= np.linspace(1.0, 0.0, fo)[:, None]
    return bgm

def build_duck_envelope(voice_mono, attack_s=0.08, release_s=0.42, duck_floor=0.40):
    n = len(voice_mono)
    win = int(0.05 * SR)
    env = np.convolve(np.abs(voice_mono), np.ones(win) / win, mode="same")
    active = (env > 0.018).astype(np.float64)
    step = 480
    ctrl = active[::step]
    gain_ctrl = np.ones_like(ctrl)
    g = 1.0
    a_att = np.exp(-step / (attack_s * SR))
    a_rel = np.exp(-step / (release_s * SR))
    for i, act in enumerate(ctrl):
        target = duck_floor if act > 0.5 else 1.0
        coef = a_att if target < g else a_rel
        g = coef * g + (1.0 - coef) * target
        gain_ctrl[i] = g
    return np.interp(np.arange(n), np.arange(len(ctrl)) * step, gain_ctrl)[:, None]

def main():
    vdir = os.path.join(HERE, "voices")
    adir = os.path.join(HERE, "audio")
    os.makedirs(adir, exist_ok=True)

    n = int(round(TOTAL_DUR * SR))
    voice_buf = np.zeros((n, 2), dtype=np.float64)
    fx = np.zeros((n, 2), dtype=np.float64)
    w = make_whoosh()
    sn = make_snap()

    for ch, _ in CHAPTER_FRAMES:
        off = CHAPTER_OFFSETS[ch]
        segs, whooshes, pings = CHAPTER_EVENTS[ch]
        for sid, rel_t0 in segs:
            y, sr = sf.read(os.path.join(vdir, f"{sid}.wav"), dtype="float32")
            if y.ndim > 1:
                y = y.mean(axis=1)
            if sr != SR:
                y = resample_poly(y, SR, sr).astype(np.float32)
            y = sfx.hp(y, 85)
            y = sfx.compress(y, thr=0.22, ratio=2.4, att=0.006, rel=0.09)
            rms = float(np.sqrt(np.mean(y ** 2))) + 1e-9
            y = y * (0.18 / rms)
            sfx.add(voice_buf, y, off + rel_t0, gain=0.84, pan=0.0)

        for t in whooshes:
            gt = off + t
            if gt < TOTAL_DUR - 0.1:
                sfx.add(fx, w, gt, gain=0.14, pan=0.0)
        for idx, t in enumerate(pings):
            gt = off + t
            if gt < TOTAL_DUR - 0.1:
                if idx == 1 and len(pings) >= 4:
                    sfx.add(fx, sn, gt, gain=0.10, pan=0.0)
                sfx.add(fx, make_ping(76 + (idx % 4) * 3, 0.48), gt, gain=0.10, pan=-0.16 + (idx % 3) * 0.16)

    bgm = make_continuous_bgm(TOTAL_DUR)
    duck = build_duck_envelope(voice_buf[:, 0], duck_floor=0.40)
    bgm_ducked = bgm * duck

    v_rms = float(np.sqrt(np.mean(voice_buf ** 2))) + 1e-9
    b_raw = float(np.sqrt(np.mean(bgm_ducked ** 2))) + 1e-9
    bgm_ducked *= (v_rms * 0.16) / b_raw

    mix = voice_buf + bgm_ducked + fx
    mix[:, 0] = sfx.limit(mix[:, 0], ceil=0.90)
    mix[:, 1] = sfx.limit(mix[:, 1], ceil=0.90)

    b_rms = float(np.sqrt(np.mean(bgm_ducked ** 2))) + 1e-9
    out_wav = os.path.join(adir, "full_main.wav")
    sf.write(out_wav, mix.astype(np.float32), SR, subtype="PCM_24")
    print(f"OK full_main.wav ({TOTAL_DUR:.6f}s, {TOTAL_FRAMES}f) | voice_rms={v_rms:.4f} bgm_rms={b_rms:.4f} ({100*b_rms/v_rms:.1f}%) + SFX")

if __name__ == "__main__":
    main()
