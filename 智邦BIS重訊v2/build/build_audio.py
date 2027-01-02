"""Build 48kHz stereo WAV for 智邦BIS重訊v2:
Layer 1: edge-tts narration (zh-TW-HsiaoChenNeural +10%, gentle broadcast chain)
Layer 2: Original procedural 104 BPM minimal tech-editorial BGM with chapter harmony + auto-ducking
Layer 3: Synced UI micro-SFX (whoosh, scan ping, barrier snap, route ticks, emerald chime, counter ticks)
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
MAIN_DUR = 76.15

PLAN = [
    ("s1_01", 0.25),
    ("s2_01", 11.80),
    ("s3_01", 24.55),
    ("s4_01", 39.20),
    ("s4_02", 48.80),
    ("s5_01", 57.70),
]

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
    n = len(sig)
    tt = np.arange(n) / SR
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
    sig = sig.astype(np.float32)
    return sfx.lp(sig, 2100 if warm else 3600)

def pad_chord(midis, dur):
    n = int(round(dur * SR))
    tt = np.arange(n) / SR
    sig = np.zeros(n, dtype=np.float64)
    for i, m in enumerate(midis):
        f = midi_to_hz(m)
        lfo = 0.88 + 0.12 * np.sin(2 * np.pi * (0.28 + 0.05 * i) * tt + i)
        sig += (np.sin(2 * np.pi * f * tt) + 0.18 * np.sin(2 * np.pi * (2 * f) * tt)) * lfo / len(midis)
    env = np.clip(tt / 0.35, 0.0, 1.0) * np.clip((dur - tt) / 0.55, 0.0, 1.0)
    out = sfx.lp((sig * env).astype(np.float32), 920)
    return sfx.hp(out, 75)

def make_whoosh(dur=0.28, f0=320, f1=1450):
    sig = sfx.noise(dur)
    sig = sfx.bp(sig, f0, f1)
    n = len(sig)
    tt = np.arange(n) / SR
    env = np.sin(np.pi * (tt / dur)) ** 1.6
    return (sig * env).astype(np.float32)

def make_ping(midi=86, dur=0.55):
    n = int(round(dur * SR))
    tt = np.arange(n) / SR
    f = midi_to_hz(midi)
    env = np.exp(-tt * 7.5) * (1.0 - np.exp(-tt * 500.0))
    sig = (0.75 * np.sin(2 * np.pi * f * tt) + 0.25 * np.sin(2 * np.pi * (f * 2.0) * tt) * np.exp(-tt * 12.0)) * env
    return sig.astype(np.float32)

def make_snap(dur=0.14):
    sig = sfx.noise(dur)
    sig = sfx.bp(sig, 1200, 2600)
    n = len(sig)
    tt = np.arange(n) / SR
    tone = np.sin(2 * np.pi * 420 * tt) * np.exp(-tt * 42.0)
    env = np.exp(-tt * 38.0) * (1.0 - np.exp(-tt * 900.0))
    return ((sig * 0.65 + tone * 0.35) * env).astype(np.float32)

def make_tick(freq=1320, dur=0.045):
    n = int(round(dur * SR))
    tt = np.arange(n) / SR
    env = np.exp(-tt * 95.0) * (1.0 - np.exp(-tt * 1200.0))
    return (np.sin(2 * np.pi * freq * tt) * env).astype(np.float32)

def make_bgm(dur):
    """Original procedural 104 BPM Swiss tech-editorial pulse BGM."""
    n = int(round(dur * SR))
    bgm = np.zeros((n, 2), dtype=np.float64)
    bpm = 104.0
    beat = 60.0 / bpm          # ~0.577s
    bar = beat * 4.0           # ~2.308s

    # Chapter harmony progressions (MIDI chords)
    def prog_for_time(t):
        if t < 11.55:
            # S1 HOOK: minor suspense (Bm - G - Em - F#m)
            return [[59, 62, 66], [55, 59, 62], [52, 55, 59], [54, 57, 61]]
        elif t < 38.95:
            # S2/S3 CLARIFY & SCOPE: steady neutral editorial (D - A - Bm - G)
            return [[50, 57, 62, 66], [49, 57, 61, 64], [50, 54, 59, 62], [50, 55, 59, 62]]
        elif t < 57.45:
            # S4 ACTION: focused forward motion (Bm - A - G - A)
            return [[50, 54, 59, 62], [52, 57, 61, 64], [50, 55, 59, 62], [52, 57, 61, 64]]
        else:
            # S5 SUMMARY: bright resolving Dmaj9 -> Gmaj7 -> A -> D
            return [[50, 57, 64, 66], [50, 55, 59, 66], [52, 57, 61, 64], [50, 57, 62, 66]]

    kick_w = soft_kick()
    hat_w = soft_hat()

    # Lay down chords + arpeggio + pulse per bar
    t_bar = 0.0
    bar_idx = 0
    while t_bar < dur:
        prog = prog_for_time(t_bar)
        chord = prog[bar_idx % len(prog)]
        cdur = min(bar + 0.35, dur - t_bar)
        if cdur > 0.2:
            pc = pad_chord(chord, cdur)
            sfx.add(bgm, pc, t_bar, gain=0.14, pan=0.0)

        # Gentle rhythmic pulse (kick on 1 and 3, soft hat on off-beats)
        for b in range(4):
            bt = t_bar + b * beat
            if bt >= dur:
                break
            if b in (0, 2):
                sfx.add(bgm, kick_w, bt, gain=0.13, pan=0.0)
            off = bt + beat * 0.5
            if off < dur:
                sfx.add(bgm, hat_w, off, gain=0.045, pan=0.22 if b % 2 == 0 else -0.22)

            # Minimal marimba-like plucked arpeggio (skip heavy notes in first 0.5s)
            m = chord[b % len(chord)] + 12
            pn = pluck_note(m, dur=0.52, warm=(t_bar < 57.45))
            sfx.add(bgm, pn, bt, gain=0.068, pan=-0.28 if b % 2 == 0 else 0.28)
            if t_bar >= 38.95:
                # Subtle eighth-note shimmer in action/summary sections
                m2 = chord[(b + 1) % len(chord)] + 12
                pn2 = pluck_note(m2, dur=0.38, warm=False)
                if off < dur:
                    sfx.add(bgm, pn2, off, gain=0.038, pan=0.18 if b % 2 == 0 else -0.18)

        t_bar += bar
        bar_idx += 1

    # Gentle fade in/out
    fi = int(0.35 * SR)
    fo = int(0.85 * SR)
    bgm[:fi] *= np.linspace(0.0, 1.0, fi)[:, None]
    bgm[-fo:] *= np.linspace(1.0, 0.0, fo)[:, None]
    return bgm

def make_sfx_track(dur):
    n = int(round(dur * SR))
    fx = np.zeros((n, 2), dtype=np.float64)

    whoosh = make_whoosh()
    snap = make_snap()
    tick = make_tick(1280)
    tick_hi = make_tick(1620)

    # Scene transition whooshes
    for t in [0.05, 11.55, 24.30, 38.95, 57.45]:
        sfx.add(fx, whoosh, t, gain=0.16, pan=0.0)

    # S1: scanner lock-on ping on Accton Technology Corporation
    sfx.add(fx, make_ping(86, 0.6), 2.35, gain=0.14, pan=0.05)
    sfx.add(fx, tick, 1.0, gain=0.08, pan=-0.2)
    sfx.add(fx, tick_hi, 1.5, gain=0.08, pan=0.2)

    # S2: equity link severed snap + 3 checklist pings
    sfx.add(fx, snap, 12.65, gain=0.16, pan=0.0)
    for k, at in enumerate([13.2, 16.0, 19.2]):
        sfx.add(fx, make_ping(74 + k * 3, 0.45), at, gain=0.10, pan=-0.15 + k * 0.15)

    # S3: Contract 1 highlight + Contract 2 highlight + moving truck ticks
    sfx.add(fx, make_ping(78, 0.45), 25.4, gain=0.11, pan=-0.1)
    sfx.add(fx, make_ping(81, 0.45), 32.8, gain=0.11, pan=0.1)
    for k in range(4):
        sfx.add(fx, tick, 34.0 + k * 0.35, gain=0.06, pan=-0.25 + k * 0.16)

    # S4: Isolation chime + compliant path + legal step ping
    sfx.add(fx, make_ping(74, 0.7), 41.3, gain=0.12, pan=-0.15)
    sfx.add(fx, make_ping(78, 0.7), 41.38, gain=0.12, pan=0.0)
    sfx.add(fx, make_ping(81, 0.8), 41.46, gain=0.13, pan=0.15)
    sfx.add(fx, make_ping(83, 0.5), 48.95, gain=0.11, pan=0.0)

    # S5: Counter roll ticks + resolving bright chord
    for k in range(8):
        sfx.add(fx, make_tick(1100 + k * 75, 0.04), 59.0 + k * 0.28, gain=0.065, pan=-0.2 + k * 0.06)
    sfx.add(fx, make_ping(74, 0.9), 63.0, gain=0.12, pan=-0.2)
    sfx.add(fx, make_ping(78, 0.9), 63.08, gain=0.11, pan=0.0)
    sfx.add(fx, make_ping(81, 1.0), 63.16, gain=0.13, pan=0.2)
    sfx.add(fx, make_ping(86, 1.1), 63.24, gain=0.12, pan=0.0)

    return fx

def build_duck_envelope(voice_mono, attack_s=0.08, release_s=0.42, duck_floor=0.38):
    """Smooth sidechain ducking: 1.0 when silent, drops to duck_floor during speech."""
    n = len(voice_mono)
    # RMS envelope in 50ms blocks
    win = int(0.05 * SR)
    abs_v = np.abs(voice_mono)
    kernel = np.ones(win) / win
    env = np.convolve(abs_v, kernel, mode="same")
    active = (env > 0.018).astype(np.float64)
    # Smooth transitions
    sm_len = int(release_s * SR)
    # Asymmetric exponential smoothing on downsampled control signal (every 480 samples = 10ms)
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
    gain = np.interp(np.arange(n), np.arange(len(ctrl)) * step, gain_ctrl)
    return gain[:, None]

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
        sfx.add(voice_buf, y, t0, gain=0.84, pan=0.0)

    bgm = make_bgm(MAIN_DUR)
    duck = build_duck_envelope(voice_buf[:, 0], duck_floor=0.40)
    bgm_ducked = bgm * duck

    # Target audible-yet-clean BGM level (~16% of voice RMS during speech)
    v_rms = float(np.sqrt(np.mean(voice_buf ** 2))) + 1e-9
    b_rms_raw = float(np.sqrt(np.mean(bgm_ducked ** 2))) + 1e-9
    bgm_ducked *= (v_rms * 0.165) / b_rms_raw

    fx = make_sfx_track(MAIN_DUR)

    mix = voice_buf + bgm_ducked + fx
    mix[:, 0] = sfx.limit(mix[:, 0], ceil=0.90)
    mix[:, 1] = sfx.limit(mix[:, 1], ceil=0.90)

    b_rms = float(np.sqrt(np.mean(bgm_ducked ** 2))) + 1e-9
    out_wav = os.path.join(adir, "main.wav")
    sf.write(out_wav, mix.astype(np.float32), SR, subtype="PCM_24")
    print(f"OK main.wav ({MAIN_DUR:.2f}s) | voice_rms={v_rms:.4f} bgm_rms={b_rms:.4f} ({100*b_rms/v_rms:.1f}%) + UI SFX")

if __name__ == "__main__":
    main()
