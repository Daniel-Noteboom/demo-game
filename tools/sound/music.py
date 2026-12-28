"""Composes the game's music and writes it to sound/music as MP3. Every piece is original.

    pip install numpy scipy soundfile   # and ffmpeg on the PATH
    python tools/sound/music.py
"""
import subprocess
from pathlib import Path

import numpy as np
from scipy.signal import butter, fftconvolve, sosfilt

RATE = 44100
OUT = Path(__file__).resolve().parents[2] / 'sound' / 'music'
rng = np.random.default_rng(7)


# ----- instruments: each returns stereo samples -----
def lowpass(x, freq): return sosfilt(butter(2, freq, 'low', fs=RATE, output='sos'), x, axis=0)
def highpass(x, freq): return sosfilt(butter(2, freq, 'high', fs=RATE, output='sos'), x, axis=0)
def pitch(note): return 440 * 2 ** ((note - 69) / 12)  # from a MIDI note number


def swell(n, attack, release):
    e = np.ones(n)
    a = min(int(attack * RATE), n // 2)
    r = min(int(release * RATE), n - a)
    e[:a] = np.linspace(0, 1, a) ** 1.5
    e[n - r:] *= np.linspace(1, 0, r) ** 1.5
    return e[:, None]


def saws(freq, n, detune):
    """Several slightly detuned sawtooths, spread from left to right."""
    t = np.arange(n) / RATE
    out = np.zeros((n, 2))
    for i, cents in enumerate(detune):
        wave = 2 * ((t * freq * 2 ** (cents / 1200) + rng.random()) % 1) - 1
        side = .5 + .38 * np.sin(i * 2.1)
        out += wave[:, None] * [1 - side, side]
    return out / len(detune)


def strings(note, seconds, attack=.35, release=.6, bright=1500):
    n = int(seconds * RATE)
    return lowpass(saws(pitch(note), n, (-7, -3, 0, 4, 8)), bright) * swell(n, attack, release)


def brass(note, seconds):
    n = int(seconds * RATE)
    x = saws(pitch(note), n, (-4, 0, 4))
    opening = np.clip(np.linspace(0, seconds / .35, n), 0, 1)[:, None] * .7
    return (lowpass(x, 450) * (1 - opening) + lowpass(x, min(6 * pitch(note), 5000)) * opening) * swell(n, .07, .3)


def drum(freq, seconds=1.6, stick=1.):
    t = np.arange(int(seconds * RATE)) / RATE
    x = np.sin(2 * np.pi * (freq * t + freq * .09 * (1 - np.exp(-t * 18)))) * np.exp(-t * 3.4)
    x += lowpass(rng.normal(size=len(t)), 700) * np.exp(-t * 26) * stick
    return np.stack([x, x], 1)


def bell(note, seconds):
    n = int(seconds * RATE)
    t = np.arange(n) / RATE
    x = sum(np.sin(2 * np.pi * pitch(note) * h * t) * a * np.exp(-t * k) for h, a, k in ((1, 1, 1), (2.01, .35, 1.8), (3.02, .12, 3)))
    return np.stack([x, x], 1) * swell(n, .01, .4)


# ----- mixing: every piece is a loop, so whatever rings past the end carries on at the start -----
class Loop:
    def __init__(self, tempo, bars):
        self.beat = 60 / tempo
        self.bars = bars
        self.mix = np.zeros((round(bars * 4 * self.beat * RATE), 2))

    def put(self, x, bar, beat=0, gain=1.):
        at = round((bar * 4 + beat) * self.beat * RATE)
        np.add.at(self.mix, np.arange(at, at + len(x)) % len(self.mix), x * gain)

    def finish(self, hall, wet):
        n = len(self.mix)
        ir = lowpass(rng.normal(size=(int(hall * RATE), 2)), 3800)
        ir *= np.exp(-np.arange(len(ir)) / RATE * 5 / hall)[:, None]
        ir /= np.sqrt((ir ** 2).sum(0))
        thrice = np.tile(self.mix, (3, 1))
        x = highpass(thrice * (1 - wet * .4) + fftconvolve(thrice, ir, axes=0)[:3 * n] * wet, 40)
        # a little more at both ends, so that the loop never touches the silence an MP3 adds there
        x = x[n - LEAD:2 * n + LEAD]
        x *= LOUDNESS / np.sqrt((x ** 2).mean())
        return np.tanh(x)  # rounds off the odd peak


LEAD = RATE // 2  # js/recordings.js skips this much
LOUDNESS = .1  # how loud each plays in the game is up to MUSIC in js/config.js


# ----- the pieces, all in D minor and built on the anthem's first notes: D, F, A -----
def anthem():
    loop = Loop(66, 10)
    chords = [(38, [57, 62, 65]), (34, [58, 62, 65]), (31, [58, 62, 67]), (33, [57, 61, 64]), (38, [57, 62, 65]), (29, [57, 60, 65]), (31, [55, 58, 62]), (33, [57, 61, 64]), (38, [57, 62, 66])]
    for bar, (low, upper) in enumerate(chords):
        length = 4 * loop.beat * (1.12 if bar < 8 else 1.5)
        loop.put(strings(low, length, bright=700), bar, 0, .5)
        loop.put(strings(low + 12, length, bright=900), bar, 0, .35)
        for note in upper:
            loop.put(strings(note, length, .3, .7, 1300 + 120 * bar), bar, 0, .17 + .012 * bar)
        loop.put(drum(pitch(low if low > 33 else low + 12)), bar, 0, .5)
        loop.put(drum(73), bar, 2.5, .14)
        loop.put(drum(73), bar, 3, .24)
    melody = [(0, 1.5, 62), (1.5, .5, 65), (2, 2, 69), (4, 1.5, 70), (5.5, .5, 69), (6, 2, 65), (8, 1.5, 67), (9.5, .5, 70), (10, 1, 74), (11, 1, 72), (12, 3.6, 69),
              (16, 1.5, 62), (17.5, .5, 65), (18, 2, 69), (20, 1.5, 72), (21.5, .5, 70), (22, 2, 69), (24, 1, 67), (25, 1, 70), (26, 2, 74), (28, 2, 73), (30, 2, 76), (32, 5, 74)]
    for beat, beats, note in melody:
        loop.put(brass(note - 12, beats * loop.beat * 1.05), 0, beat, .5)
        if beat >= 16:
            loop.put(brass(note, beats * loop.beat * 1.05), 0, beat, .3)
    for i in range(24):  # a roll into the last chord
        loop.put(drum(98, .5, .8), 0, 31 + i / 24, .01 + .012 * i)
    return loop.finish(3, .34)


def calm():
    loop = Loop(60, 12)
    for i, notes in enumerate([(50, 57, 65, 69), (46, 58, 65, 69), (53, 57, 60, 69), (48, 55, 64, 67), (43, 58, 62, 70), (45, 57, 62, 64)]):
        for k, note in enumerate(notes):
            loop.put(strings(note, 10, 3, 3.5, 1100), 2 * i, 0, .13 if k else .2)
            loop.put(bell(note + 12, 3), 2 * i, 1 + k * .5, .035)
    for beat, note in ((8, 74), (9.5, 77), (10, 81), (16, 82), (17.5, 81), (18, 77), (28, 79), (29.5, 77), (30, 76), (36, 74), (37.5, 77), (38, 74), (44, 73), (46, 69)):
        loop.put(bell(note, 3.5), 0, beat, .06)
    return loop.finish(3.5, .45)


def night():
    loop = Loop(60, 12)
    for note, gain in ((50, .2), (57, .14), (62, .07)):  # overlapping, so the drone never stops
        for k in range(6):
            loop.put(strings(note, 12, 4, 4, 480), 2 * k, 0, gain * (1.2 if k % 2 else .8))
    for beat, note in ((3, 74), (5.2, 69), (6.6, 72), (13, 67), (15.4, 69), (22, 77), (24, 74), (25.4, 69), (34, 65), (36, 62), (42, 68), (43.5, 69)):
        loop.put(bell(note, 4.5), 0, beat, .05)
    for beat, note in ((10, 65), (20, 64), (30, 60)):
        loop.put(strings(note, 8, 3, 4, 900), 0, beat, .1)
    return loop.finish(4, .5)


def wary():
    loop = Loop(66, 8)
    for bar in range(8):
        for beat in (0, 2):  # a heartbeat
            loop.put(drum(58, 1., .3), bar, beat, .4)
            loop.put(drum(52, 1., .2), bar, beat + .45, .24)
        for note in ((62, 63), (62, 65))[bar // 2 % 2]:
            x = strings(note, 5 * loop.beat, 1.2, 1.2, 1300)
            loop.put(x * (.7 + .3 * np.sin(2 * np.pi * 7 * np.arange(len(x)) / RATE))[:, None], bar, 0, .13)
        loop.put(strings((50, 51)[bar % 4 == 3], 4.6 * loop.beat, .6, .8, 600), bar, 0, .3)
    for bar, beat, note in ((1, 2, 74), (1, 3, 75), (3, 2.5, 69), (5, 2, 77), (5, 3, 75), (7, 2.5, 68)):
        loop.put(bell(note, 2.5), bar, beat, .06)
    return loop.finish(2.4, .3)


def bolt():
    loop = Loop(150, 16)
    for bar in range(16):
        root = (62, 62, 58, 57)[bar // 4]
        for i, step in enumerate((0, 3, 7, 12, 7, 3, 7, 3)):
            loop.put(bell(root + step + 12 * (bar % 4 == 3), .5), bar, i / 2, .11 + .05 * (i % 4 == 0))
            loop.put(strings(root - 12, loop.beat * .4, .01, .1, 1200), bar, i / 2, .26)
        for beat, gain in ((0, .5), (1.5, .25), (2, .35), (3, .25), (3.5, .3)):
            loop.put(drum(92, .5, 1.2), bar, beat, gain)
        if bar % 4 == 0:
            loop.put(strings(root + 12, 16 * loop.beat, 3, 1, 2000), bar, 0, .14)
    return loop.finish(1.6, .2)


def battle():
    loop = Loop(120, 16)
    for bar in range(16):
        for i, note in enumerate((38, 38, 39, 38, 38, 41, 39, 38)):
            loop.put(strings(note + 12, loop.beat * .42, .012, .12, 1300), bar, i / 2, .55)
            loop.put(strings(note, loop.beat * .42, .012, .12, 700), bar, i / 2, .35)
        for beat, gain in ((0, 1), (1.5, .55), (2.5, .7), (3.5, .4)):
            loop.put(drum(60, 1.), bar, beat, .5 * gain)
        if bar % 2 == 0:
            for note in ((62, 68), (63, 69), (62, 65), (63, 67))[bar // 2 % 4]:
                x = strings(note, 8 * loop.beat, 1.2, .8, 1900)
                loop.put(x * (.7 + .3 * np.sin(2 * np.pi * 9 * np.arange(len(x)) / RATE))[:, None], bar, 0, .2)
        if bar % 4 == 0:
            for note, gain in ((38, .6), (45, .3), (50, .25)):
                loop.put(brass(note, 2.5 * loop.beat), bar, 0, gain)
    return loop.finish(1.8, .2)


def cornucopia():
    loop = Loop(96, 16)
    for bar in range(16):
        low = (38, 34, 31, 33)[bar // 2 % 4]
        for beat, gain in ((0, 1), (1.5, .7), (3, .85), (3.5, .4)):  # three, three, two
            loop.put(drum(66), bar, beat, .5 * gain)
            loop.put(strings(low + 12, loop.beat * .9, .02, .2, 1100), bar, beat, .5 * gain)
        for i in range(8):
            loop.put(drum(150, .25, 1.4), bar, i / 2, .07)
        for step in (12, 19, 24):
            loop.put(strings(low + step + 12, 4.4 * loop.beat, .4, .6, 1500), bar, 0, .1)
    melody = [(0, 1.5, 50), (1.5, .5, 53), (2, 2, 57), (4, 3.5, 57), (8, 1.5, 58), (9.5, .5, 57), (10, 5, 53), (16, 1.5, 55), (17.5, .5, 58), (18, 2, 62), (20, 3.5, 60), (24, 2, 61), (26, 2, 57), (28, 3.5, 64)]
    for beat, beats, note in melody:
        for again in (0, 8):
            loop.put(brass(note, beats * loop.beat), again, beat, .45)
            if again:
                loop.put(brass(note + 12, beats * loop.beat), again, beat, .25)
    return loop.finish(2.6, .28)


def save_mp3(x, path, kbps):
    path.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(RATE), '-ac', '2', '-i', '-', '-b:a', f'{kbps}k', str(path)], input=x.astype('<f4').tobytes(), check=True)


if __name__ == '__main__':
    for piece in (anthem, calm, night, wary, bolt, battle, cornucopia):
        save_mp3(piece(), OUT / f'{piece.__name__}.mp3', 96)
