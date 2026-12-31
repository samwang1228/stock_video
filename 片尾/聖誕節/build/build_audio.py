"""Build 48kHz stereo WAV for 紹年股神 Shorts Christmas Special Outro.
Original procedural winter celesta / bell motif (D major pentatonic) + broadcast TTS voice.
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
DUR = 8.8
VOICE_START = 1.35


def midi_to_hz(m):
    return 440.0 * (2.0 ** ((m - 69.0) / 12.0))


def celesta_note(midi, dur=1.6, bright=1.0):
    """Crisp crystalline celesta / music-box bell tone with subtle metallic overtones."""
    n = int(round(dur * SR))
    tt = np.arange(n) / SR
    f = midi_to_hz(midi)
    env_main = np.exp(-tt * 2.6) * (1.0 - np.exp(-tt * 220.0))
    env_hi = np.exp(-tt * 6.8) * (1.0 - np.exp(-tt * 320.0))
    sig = (
        0.72 * np.sin(2 * np.pi * f * tt) * env_main
        + 0.22 * bright * np.sin(2 * np.pi * (f * 2.0) * tt) * np.exp(-tt * 4.2)
        + 0.10 * bright * np.sin(2 * np.pi * (f * 4.0) * tt) * env_hi
        + 0.04 * bright * np.sin(2 * np.pi * (f * 5.42) * tt) * env_hi
    )
    return sig.astype(np.float32)


def make_festive_bed(dur):
    """Original sparkling winter celesta motif + warm Dmaj pad (no copyrighted carol melody)."""
    n = int(round(dur * SR))
    bed = np.zeros((n, 2), dtype=np.float64)

    # Warm airy pad (D3, A3, F#4, E4 — Dmaj9 harmony, gently filtered)
    tt = np.arange(n) / SR
    pad_freqs = [midi_to_hz(50), midi_to_hz(57), midi_to_hz(66), midi_to_hz(64)]
    pad_mono = np.zeros(n, dtype=np.float64)
    for i, pf in enumerate(pad_freqs):
        lfo = 0.88 + 0.12 * np.sin(2 * np.pi * (0.18 + i * 0.04) * tt + i)
        pad_mono += np.sin(2 * np.pi * pf * tt) * lfo * (0.36 if i < 2 else 0.22)
    pad_mono = sfx.lp(pad_mono.astype(np.float32), 900)
    pad_mono = sfx.hp(pad_mono, 60)
    pad_env = np.clip(tt / 0.8, 0.0, 1.0) * np.clip((dur - tt) / 1.1, 0.0, 1.0)
    pad_mono *= pad_env * 0.055
    bed[:, 0] += pad_mono
    bed[:, 1] += pad_mono

    # Subtle circuit-building ticks during tree assembly (0.15s..1.15s)
    for k, at in enumerate([0.15, 0.35, 0.55, 0.75, 0.95]):
        tick = celesta_note(62 + (k % 3) * 4, dur=0.45, bright=0.7) * 0.08
        sfx.add(bed, tick, at, gain=0.45, pan=-0.3 + 0.15 * k)

    # Original sparkling D-major pentatonic star-ignition arpeggio right at t = 1.35s
    star_notes = [
        (1.30, 74, 2.2, -0.25, 0.34),  # D5
        (1.37, 78, 2.2,  0.10, 0.32),  # F#5
        (1.44, 81, 2.2,  0.28, 0.34),  # A5
        (1.52, 86, 2.6,  0.00, 0.38),  # D6 (sparkle peak!)
        (1.62, 90, 2.2, -0.20, 0.24),  # F#6 shimmer
    ]
    for at, m, d, pan, g in star_notes:
        sfx.add(bed, celesta_note(m, dur=d, bright=1.25), at, gain=g, pan=pan)

    # Soft sparse chimes gently accompanying the voice (kept well ducked!)
    soft_motif = [
        (2.45, 76, 1.6, -0.35, 0.14),  # E5
        (3.15, 78, 1.6,  0.35, 0.14),  # F#5
        (4.05, 81, 1.7, -0.25, 0.13),  # A5
        (4.95, 74, 1.6,  0.25, 0.13),  # D5
        (5.95, 78, 1.8, -0.30, 0.14),  # F#5
        (6.85, 83, 1.8,  0.30, 0.14),  # B5
        # Resolving warm Dmaj9 sparkle tail after voice ends (~8.12s)
        (8.05, 74, 1.2, -0.20, 0.24),  # D5
        (8.12, 78, 1.2,  0.15, 0.22),  # F#5
        (8.20, 81, 1.2, -0.10, 0.22),  # A5
        (8.28, 88, 1.2,  0.25, 0.20),  # E6
    ]
    for at, m, d, pan, g in soft_motif:
        if at < dur:
            sfx.add(bed, celesta_note(m, dur=min(d, dur - at), bright=0.95), at, gain=g, pan=pan)

    # Gentle edge fade-in / fade-out
    fi = int(0.18 * SR)
    fo = int(0.45 * SR)
    bed[:fi] *= np.linspace(0.0, 1.0, fi)[:, None]
    bed[-fo:] *= np.linspace(1.0, 0.0, fo)[:, None]
    return bed


def main():
    vpath = os.path.join(HERE, "voices", "outro_xmas_01.wav")
    adir = os.path.join(HERE, "audio")
    os.makedirs(adir, exist_ok=True)

    y, sr = sf.read(vpath, dtype="float32")
    if y.ndim > 1:
        y = y.mean(axis=1)
    if sr != SR:
        y = resample_poly(y, SR, sr).astype(np.float32)

    y = sfx.hp(y, 85)
    y = sfx.compress(y, thr=0.20, ratio=3.5, att=0.004, rel=0.07)
    rms = float(np.sqrt(np.mean(y ** 2))) + 1e-9
    y = y * (0.18 / rms)

    n = int(round(DUR * SR))
    voice_buf = np.zeros((n, 2), dtype=np.float64)
    sfx.add(voice_buf, y, VOICE_START, gain=0.82, pan=0.0)

    bed = make_festive_bed(DUR)
    # Normalize bed gently so voice stays crisp and clearly dominant
    v_rms = float(np.sqrt(np.mean(voice_buf[int(VOICE_START*SR):int((VOICE_START+6.7)*SR)] ** 2))) + 1e-9
    b_mid_rms = float(np.sqrt(np.mean(bed[int(VOICE_START*SR):int((VOICE_START+6.7)*SR)] ** 2))) + 1e-9
    if b_mid_rms > v_rms * 0.14:
        bed *= (v_rms * 0.13) / b_mid_rms

    mix = voice_buf + bed
    mix[:, 0] = sfx.limit(mix[:, 0], ceil=0.89)
    mix[:, 1] = sfx.limit(mix[:, 1], ceil=0.89)

    b_final_rms = float(np.sqrt(np.mean(bed[int(VOICE_START*SR):int((VOICE_START+6.7)*SR)] ** 2))) + 1e-9
    out_wav = os.path.join(adir, "outro_xmas.wav")
    sf.write(out_wav, mix.astype(np.float32), SR, subtype="PCM_24")
    print(f"OK outro_xmas.wav ({DUR:.1f}s) | voice_rms={v_rms:.4f} bed_under_voice_rms={b_final_rms:.4f} ({100*b_final_rms/v_rms:.1f}%)")


if __name__ == "__main__":
    main()
