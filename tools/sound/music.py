"""Composes the game's music and writes it to sound/music as MP3. Every piece is original.

    pip install numpy scipy   # and ffmpeg on the PATH; see recordings.py for the drum hits in the battle
    python tools/sound/music.py [piece ...]
"""
import sys
from pathlib import Path

import numpy as np
from scipy.signal import fftconvolve

from recordings import RATE, faster, find, highpass, load, lowpass, mp3

OUT = Path(__file__).resolve().parents[2] / 'sound' / 'music'
rng = np.random.default_rng(7)


# ----- instruments: each returns stereo samples -----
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


# ----- the pieces, all but the last in D minor and built on the anthem's first notes: D, F, A -----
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


# The fight, and the same tune for a fight you are losing: as long and as fast, so the game can cross from one to the other mid-bar.
def battle(): return fight(False)
def fierce(): return fight(True)


def fight(losing):
    hits = np.random.default_rng(11)

    def hit(recordings, bar, beat, gain, pan=0., rate=1.):
        x = faster(load(recordings[hits.integers(len(recordings))]), rate)
        loop.put(np.stack([x * (1 - pan), x * (1 + pan)], 1), bar, beat, gain)

    def stab(note, beats):
        x = brass(note, beats * loop.beat)
        return x * np.exp(-2.2 * np.arange(len(x)) / RATE)[:, None]

    loop = Loop(150, 20)
    thump, punch, wood, plank, clang = (find(f'kenney_impactsounds/*/impact{kind}*') for kind in ('Soft_heavy', 'Punch_heavy', 'Wood_heavy', 'Plank_medium', 'Mining'))
    for bar in range(20):
        root = (38, 38, 34, 36, 38, 38, 41, 33, 38, 38)[bar // 2]
        minor = root in (38, 41, 33)
        for i in range(8):  # galloping low strings
            note = root + (12 if root < 36 else 0) + (0, 0, 12, 0, 0, 7, 0, 12)[i]
            loop.put(strings(note, loop.beat * .42, .008, .08, 3200), bar, i / 2, .75 * (1.35 if i % 4 == 0 else 1))
            loop.put(strings(note - 12 if note > 45 else note, loop.beat * .42, .008, .08, 800), bar, i / 2, .16)
        for beat, gain in ((0, 1), (1.5, .7), (2.5, .6), (3, .9), (3.5, .5)):  # big drums, each with a real blow at the front
            loop.put(drum(54, 1.2), bar, beat, .3 * gain)
            hit(thump, bar, beat, .3 * gain, rate=.8)
            hit(punch, bar, beat, .3 * gain, rate=.7)
        for beat in (1, 2.75, 3) if losing else (1, 3):
            hit(wood, bar, beat, .34, .3, .7)
            hit(plank, bar, beat, .26, -.3, .8)
        ticks = 16 if losing else 8
        for i in range(ticks):
            loop.put(drum(130, .25, 1.5), bar, i * 4 / ticks, .09 * (1.6 if i % 4 == 0 else 1))
        if bar % 2 == 0:
            for note in (root + 12, root + 19):
                loop.put(stab(note, 2), bar, 0, .6)
            loop.put(stab(root + 24, 1.2), bar, 0, .6)
            loop.put(stab(root + 25, 1.2), bar, 1.5, .45)
        for note in (65, 74) if bar >= 10 else (62, 69):  # shivering high strings
            x = strings(note + (0 if root in (38, 36, 41) else 1), 4.3 * loop.beat, .2, .4, 2300 if losing else 1700)
            loop.put(x * (.65 + .35 * np.sin(2 * np.pi * 12 * np.arange(len(x)) / RATE))[:, None], bar, 0, .3)
        if losing:
            hit(clang, bar, 0, .3, .4, .6)
            for i in range(16):
                loop.put(strings(root + 24 + (0, 3 if minor else 4, 7, 3 if minor else 4)[i % 4], loop.beat * .22, .005, .05, 3400), bar, i / 4, .34 * (1.4 if i % 4 == 0 else 1))
    melody = [(8, 3, 62), (11, 1, 65), (12, 4, 69), (16, 3, 70), (19, 1, 69), (20, 4, 67), (24, 2, 69), (26, 2, 65), (28, 4, 64), (40, 3, 62), (43, 1, 65),
              (44, 4, 69), (48, 3, 74), (51, 1, 72), (52, 4, 70), (56, 2, 69), (58, 2, 72), (60, 4, 73), (64, 6, 74), (72, 3, 77), (75, 1, 76), (76, 4, 73)]
    for beat, beats, note in melody:
        loop.put(brass(note - 12, beats * loop.beat * 1.05), 0, beat, .55)
        if losing or beat >= 40:
            loop.put(brass(note, beats * loop.beat * 1.05), 0, beat, .55)
    for i in range(16):  # rolling back into the start
        loop.put(drum(92, .4, 1.2), 19, i / 4, .03 + .02 * i)
    return loop.finish(1.7, .2)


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


def showtime():
    """The victor's interview: a small band on the night's big show, easy enough to talk over, and in the anthem's other key, F."""
    loop = Loop(112, 16)
    chords = [(41, (57, 60, 64, 67)), (38, (57, 60, 62, 65)), (43, (58, 62, 65, 69)), (36, (58, 62, 64, 69))]  # F, D minor, G minor, C, each for two bars
    walks = [(0, 4, 7, 9, 12, 9, 7, 4), (0, 3, 7, 10, 12, 10, 7, 3), (0, 3, 7, 10, 12, 10, 7, 3), (0, 4, 7, 10, 12, 10, 7, 4)]
    swing = .64  # where the second half of a beat falls
    for bar in range(16):
        which = bar // 2 % 4
        root, upper = chords[which]
        for beat in range(4):  # a walking bass
            x = strings(root + walks[which][beat + 4 * (bar % 2)], loop.beat * .95, .006, .12, 700)
            loop.put(x * np.exp(-2.5 * np.arange(len(x)) / RATE)[:, None], bar, beat, .62)
            for at, gain in ((beat, .05), (beat + swing, .03 if beat % 2 else 0)):  # brushes
                n = int(.09 * RATE)
                tick = highpass(rng.normal(size=n), 5000) * np.exp(-np.arange(n) / RATE * 45)
                loop.put(np.stack([tick * .8, tick], 1), bar, at, gain * (1.5 if beat % 2 else 1))
        for at, gain in ((swing, .05), (2 + swing, .04)) if bar % 2 else ((0, .06), (1 + swing, .05)):  # a vibraphone
            for note in upper:
                loop.put(bell(note, 1.6), bar, at, gain)
        if bar % 8 >= 6:  # the brass answers
            for at, note in ((0, 69), (swing, 72), (1 + swing, 74 if bar % 2 else 70)):
                for under in (0, -5, -9):
                    loop.put(brass(note + under, loop.beat * .4), bar, at, .1)
    for beat, beats, note in ((32, .6, 72), (32 + swing, 1, 69), (34, 1.6, 65), (36, .6, 67), (36 + swing, 2.5, 69), (40, .6, 70), (40 + swing, 1, 67), (42, 1.6, 65), (44, .6, 64), (44 + swing, 2.5, 67)):
        loop.put(bell(note + 12, beats * loop.beat + 1), 0, beat, .09)
    return loop.finish(1.4, .2)


if __name__ == '__main__':
    pieces = (anthem, calm, night, wary, bolt, battle, fierce, cornucopia, showtime)
    for piece in pieces:
        if piece.__name__ in (sys.argv[1:] or [piece.__name__]):
            mp3(piece(), OUT / f'{piece.__name__}.mp3', 96)
