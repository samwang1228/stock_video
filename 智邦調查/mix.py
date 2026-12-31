"""Original Swiss editorial score, procedural foley, and voice mix for 智邦調查."""
import os, sys, json
import numpy as np
import soundfile as sf
from scipy.signal import resample_poly

HERE = os.path.dirname(os.path.abspath(__file__))
LIB = os.environ.get("LIB", "/Users/wangshaocheng/lemo-opuscar")
sys.path.insert(0, os.path.join(LIB, "core", "audio"))
import sfx

SR = sfx.SR  # 48000
DUR = 30.0
N = int(round(DUR * SR))


def midi_hz(m):
    return 440.0 * (2.0 ** ((m - 69) / 12.0))


def marimba_note(midi, dur=0.42, vel=0.5):
    f = midi_hz(midi)
    tt = sfx.t_(dur)
    # Warm wooden marimba: fundamental + subtle 4th harmonic transient + soft 2nd
    x = (
        1.00 * np.sin(2 * np.pi * f * tt) * np.exp(-tt / 0.14)
        + 0.22 * np.sin(2 * np.pi * 2 * f * tt) * np.exp(-tt / 0.06)
        + 0.18 * np.sin(2 * np.pi * 4 * f * tt) * np.exp(-tt / 0.025)
    )
    # Tiny mallet click
    mallet = sfx.bp(sfx.noise(min(0.015, dur)), 900, 3200) * np.exp(-sfx.t_(min(0.015, dur)) / 0.003) * 0.12
    x[:len(mallet)] += mallet
    # Smooth 3ms attack to prevent clicks
    att = min(len(x), int(0.003 * SR))
    x[:att] *= np.linspace(0, 1, att)
    return sfx.norm(x) * vel


def pulse_bass(midi, dur=0.45, vel=0.32):
    """Restrained mid-bass with 2nd/3rd harmonics so it translates on small speakers without mud."""
    f = midi_hz(midi)
    tt = sfx.t_(dur)
    x = (
        0.65 * np.sin(2 * np.pi * f * tt)
        + 0.35 * np.sin(2 * np.pi * 2 * f * tt)
        + 0.14 * np.sin(2 * np.pi * 3 * f * tt)
    ) * np.exp(-tt / 0.22)
    att = min(len(x), int(0.006 * SR))
    x[:att] *= np.linspace(0, 1, att)
    return sfx.norm(x) * vel


def soft_pad(midis, dur, vel=0.14):
    tt = sfx.t_(dur)
    x = np.zeros_like(tt)
    for m in midis:
        f = midi_hz(m)
        x += np.sin(2 * np.pi * f * tt) + 0.18 * np.sin(2 * np.pi * 2 * f * tt)
    # Gentle fade in / out
    env = np.minimum(1.0, tt / 0.65) * np.minimum(1.0, (dur - tt) / 0.85)
    return sfx.norm(x) * env * vel


def swiss_tick(vel=0.18, hi=False):
    d = 0.032
    tt = sfx.t_(d)
    f = 3400 if hi else 2100
    x = sfx.bp(sfx.noise(d), 1600, 6500) * np.exp(-tt / 0.0025) * 0.65
    x += np.sin(2 * np.pi * f * tt) * np.exp(-tt / 0.005) * 0.5
    return sfx.norm(x) * vel


def snip_fx(vel=0.42):
    """Crisp dry mechanical snip / release for the 18s dashed-line break."""
    d = 0.16
    tt = sfx.t_(d)
    snap = sfx.hp(sfx.noise(d), 2200) * np.exp(-tt / 0.004) * 0.85
    body = np.sin(2 * np.pi * 1650 * tt * np.exp(-tt * 6)) * np.exp(-tt / 0.022) * 0.65
    tail = np.sin(2 * np.pi * 620 * tt) * np.exp(-tt / 0.04) * 0.35
    return sfx.norm(snap + body + tail) * vel


def build_music():
    buf = np.zeros((N, 2), dtype=np.float64)
    beat = 60.0 / 96.0  # 0.625s per beat (48 beats in 30s)

    # Neutral, analytical D Dorian / Fmaj7 harmonic progression (never below MIDI 48)
    # Bars 0-2 (0-6s): Dm9 | Bars 2-5 (6-14s): Bbmaj7 -> Am7 | Bars 5-8 (14-22s): Gm7 -> C9 | Bars 8-12 (22-30s): Fmaj9 -> Dsus2
    chords = [
        (0.0,  6.0,  [50, 57, 62, 64, 69]),
        (6.0,  10.0, [53, 57, 62, 65, 69]),
        (10.0, 14.0, [52, 57, 60, 64, 67]),
        (14.0, 17.3, [55, 58, 62, 65, 69]),
        # Real near-silence breath at 17.30 - 17.95s before the 18s severance!
        (18.0, 22.0, [52, 55, 60, 62, 67]),
        (22.0, 26.0, [53, 57, 60, 64, 69]),
        (26.0, 29.5, [50, 57, 62, 64, 69]),
    ]

    for t0, t1, notes in chords:
        pad = soft_pad(notes[1:4], t1 - t0, vel=0.085)
        sfx.add(buf, pad, t0, gain=1.0, pan=0.0)

    # Steady minimalist marimba pulse on eighth-notes (0.3125s)
    step = beat / 2.0
    t = 0.0
    idx = 0
    while t < 29.1:
        # Leave deliberate near-silence breath at 17.25 - 17.95s
        if 17.25 <= t < 17.95:
            t += step
            idx += 1
            continue

        # Find active chord
        ch = next((c[2] for c in chords if c[0] <= t < c[1]), chords[-1][2])
        # Restrained Swiss rhythmic pattern
        if idx % 2 == 0:
            note = ch[1 + (idx // 2) % 3]
            pan = -0.22 if (idx // 2) % 2 == 0 else 0.22
            vel = 0.22 if (idx % 4 == 0) else 0.14
            sfx.add(buf, marimba_note(note, 0.36, vel), t, gain=1.0, pan=pan)

        # Light off-beat upper note in Scene 2 & 3 for forward motion
        if (6.0 <= t < 17.25 or 18.0 <= t < 26.0) and idx % 4 == 3:
            sfx.add(buf, marimba_note(ch[-1] + 12, 0.28, 0.11), t, gain=1.0, pan=0.3)

        # Crisp dry Swiss pulse tick on quarter beats
        if idx % 2 == 0 and t < 28.5:
            sfx.add(buf, swiss_tick(0.065 if idx % 4 == 0 else 0.038, hi=(idx % 8 == 0)), t, gain=1.0, pan=0.0)

        # Subtle warm bass note on bar downbeats (MIDI >= 50)
        if idx % 8 == 0 and t < 27.5:
            sfx.add(buf, pulse_bass(ch[0], 0.55, 0.17), t, gain=1.0, pan=0.0)

        t += step
        idx += 1

    # Clean resonant closing harmonic note
    sfx.add(buf, marimba_note(69, 1.1, 0.22), 28.75, gain=1.0, pan=0.0)
    sfx.add(buf, marimba_note(62, 1.2, 0.18), 28.75, gain=1.0, pan=0.0)

    # High-pass to keep low-end clean and transparent
    buf[:, 0] = sfx.hp(buf[:, 0], 65)
    buf[:, 1] = sfx.hp(buf[:, 1], 65)
    return buf


def build_foley():
    buf = np.zeros((N, 2), dtype=np.float64)
    ev_path = os.path.join(HERE, "events.json")
    events = json.load(open(ev_path, encoding="utf-8")).get("ev", []) if os.path.exists(ev_path) else []

    for e in events:
        t = float(e["t"])
        kind = e.get("type", "")
        if kind == "card_in":
            sfx.add(buf, sfx.hp(sfx.thump(0.32, 95), 70), t, gain=0.45)
            sfx.add(buf, swiss_tick(0.22, hi=False), t + 0.05, gain=0.6)
        elif kind == "highlight":
            sfx.add(buf, swiss_tick(0.24, hi=True), t, gain=0.65, pan=-0.1)
        elif kind == "zoom_start":
            sfx.add(buf, sfx.lp(sfx.whoosh(0.45, 0.28), 2200), t, gain=0.42)
        elif kind == "drawer_open":
            sfx.add(buf, sfx.lp(sfx.whoosh(0.32, 0.22), 1800), t, gain=0.38)
            sfx.add(buf, swiss_tick(0.20, hi=False), t + 0.02, gain=0.55)
        elif kind == "alias_lock":
            sfx.add(buf, swiss_tick(0.28, hi=True), t, gain=0.75, pan=0.12)
            sfx.add(buf, swiss_tick(0.22, hi=True), t + 0.09, gain=0.60, pan=-0.12)
        elif kind == "wipe_nodes":
            sfx.add(buf, sfx.lp(sfx.whoosh(0.38, 0.30), 2600), t, gain=0.45)
        elif kind == "link_draw":
            for k in range(3):
                sfx.add(buf, swiss_tick(0.14, hi=False), t + k * 0.11, gain=0.5, pan=-0.2 + k * 0.2)
        elif kind == "link_sever":
            sfx.add(buf, snip_fx(0.46), t, gain=0.85, pan=0.0)
        elif kind == "clarify_in":
            sfx.add(buf, swiss_tick(0.26, hi=True), t, gain=0.7, pan=0.0)
            sfx.add(buf, sfx.hp(sfx.thump(0.26, 110), 80), t, gain=0.4)
        elif kind == "wipe_end":
            sfx.add(buf, sfx.lp(sfx.whoosh(0.35, 0.24), 2400), t, gain=0.4)
            sfx.add(buf, sfx.ding(0.18), t + 0.08, gain=0.36, pan=0.0)
    return buf


def build_voice():
    buf = np.zeros((N, 2), dtype=np.float64)
    vdir = os.path.join(HERE, "voices")
    # Load placement map written by sync step (or defaults)
    pfile = os.path.join(vdir, "placements.json")
    if os.path.exists(pfile):
        placements = json.load(open(pfile, encoding="utf-8"))
    else:
        placements = [
            {"id": "s1",  "t0": 0.30},
            {"id": "s2",  "t0": 6.30},
            {"id": "s3a", "t0": 14.15},
            {"id": "s3b", "t0": 17.90},
            {"id": "s4",  "t0": 22.30},
        ]

    for p in placements:
        wpath = os.path.join(vdir, f"{p['id']}.wav")
        if not os.path.exists(wpath):
            print("warning: missing voice file", wpath, file=sys.stderr)
            continue
        y, sr = sf.read(wpath, dtype="float32")
        if y.ndim > 1:
            y = y.mean(axis=1)
        if sr != SR:
            y = resample_poly(y, SR, sr).astype(np.float32)
        # Clean high-pass + vocal compression for broadcast clarity
        y = sfx.hp(y, 85)
        y = sfx.compress(y, thr=0.20, ratio=3.5, att=0.004, rel=0.07)
        # Normalize each clip to consistent RMS (~0.18)
        rms = float(np.sqrt(np.mean(y ** 2))) + 1e-9
        y = y * (0.18 / rms)
        sfx.add(buf, y, float(p["t0"]), gain=0.72, pan=0.0)
    return buf


def main():
    os.makedirs(os.path.join(HERE, "out"), exist_ok=True)
    voice = build_voice()
    music = build_music()
    foley = build_foley()

    # Smooth ducking envelope: duck music by ~10 dB when voice is speaking
    v_mono = np.abs(voice[:, 0]) + np.abs(voice[:, 1])
    # Envelope follower
    win = int(0.18 * SR)
    kernel = np.ones(win) / win
    v_env = np.convolve(v_mono, kernel, mode="same")
    duck = np.where(v_env > 0.015, 0.34, 1.0)
    # Smooth transitions
    smooth_k = np.ones(int(0.22 * SR)) / int(0.22 * SR)
    duck = np.convolve(duck, smooth_k, mode="same")

    music_ducked = music * duck[:, None]

    # Measure RMS balance
    v_rms = float(np.sqrt(np.mean(voice ** 2))) + 1e-9
    m_rms = float(np.sqrt(np.mean(music_ducked ** 2))) + 1e-9
    print(f"RMS voice={v_rms:.4f}, music_ducked={m_rms:.4f}, ratio={20*np.log10(v_rms/m_rms):.1f} dB")

    mix = voice + music_ducked * 0.72 + foley * 0.75
    # Short fade-out at very end (29.65..30.0s)
    fade_n = int(0.35 * SR)
    mix[-fade_n:, :] *= np.linspace(1.0, 0.0, fade_n)[:, None]

    # Per-channel look-ahead limiter
    mix[:, 0] = sfx.limit(mix[:, 0], ceil=0.90)
    mix[:, 1] = sfx.limit(mix[:, 1], ceil=0.90)

    out_wav = os.path.join(HERE, "out", "mix.wav")
    sf.write(out_wav, mix.astype(np.float32), SR, subtype="PCM_24")
    print("Wrote", out_wav, f"({DUR:.2f}s)")


if __name__ == "__main__":
    main()
