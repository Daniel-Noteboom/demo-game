"""Builds the recorded sound effects and writes them to sound/effects as MP3: layers of public domain recordings, with wings and
bird calls synthesised. Each file holds several takes of one effect, one after another, so that no two in a row are the same.

    pip install numpy scipy   # and ffmpeg on the PATH; see recordings.py for the recordings
    python tools/sound/effects.py

It prints the lines for EFFECTS in js/config.js.
"""
from pathlib import Path

import numpy as np
from scipy.signal import fftconvolve

from recordings import RATE, cut, faster, find, highpass, load, loudness, lowpass, mp3

OUT = Path(__file__).resolve().parents[2] / 'sound' / 'effects'
PEAK = .8
rng = np.random.default_rng(5)


def splashes(*numbers): return [find(f'40-cc0-water-splash-slime-sfx/splash_{n:02d}.ogg')[0] for n in numbers]


STEP, SNOW, CONCRETE = find('kenney_rpgaudio/*/footstep*'), find('kenney_impactsounds/*/footstep_snow*'), find('kenney_impactsounds/*/footstep_concrete*')
MUD = [find(f'25-CC0-mud-sfx/mud_{n:02d}.ogg')[0] for n in (5, 6, 8, 16, 20, 23)]
CLOTH = find('kenney_rpgaudio/*/cloth[1-4]*')
SPLASH, PLUNGE, DRIP = splashes(1, 2, 5, 14), splashes(1), splashes(9, 10)
SWISH = find('Micro Pack - Organic Wooshes/Swish *.wav')
PUNCH, SOFT_PUNCH, THUMP = find('kenney_impactsounds/*/impactPunch_heavy*'), find('kenney_impactsounds/*/impactPunch_medium*'), find('kenney_impactsounds/*/impactSoft_heavy*')
PLATE, METAL = find('kenney_impactsounds/*/impactPlate_medium*'), find('kenney_impactsounds/*/impactMetal_medium*')
WOOD, HEAVY_WOOD = find('kenney_impactsounds/*/impactWood_medium*'), find('kenney_impactsounds/*/impactWood_heavy*')
BLAST, THUNDER = find('100-CC0-SFX/explosion.ogg'), find('100-cc0-sfx-2/sfx100v2_thunder_01.ogg')
SLICE, CHOP = find('kenney_rpgaudio/*/knifeSlice*'), find('kenney_rpgaudio/*/chop*')


def one_of(recordings, spread=.1):
    """Any of them, a little faster or slower than it was recorded."""
    return faster(load(recordings[rng.integers(len(recordings))]), 1 + rng.uniform(-spread, spread))


class Take:
    """One performance of an effect, in stereo."""
    def __init__(self, seconds): self.x = np.zeros((int((seconds + 1) * RATE), 2))

    def put(self, x, gain, at=0., pan=0.):
        i = int(at * RATE)
        x = x[:len(self.x) - i]
        side = (np.clip(pan, -1, 1) + 1) * np.pi / 4
        self.x[i:i + len(x)] += gain * 1.2 * np.stack([x * np.cos(side), x * np.sin(side)], 1)


# ----- each fills in a take -----
def grass(t):
    t.put(one_of(STEP), .34)
    t.put(highpass(one_of(SNOW, .2), 900), .17, .015)
    t.put(highpass(one_of(CLOTH, .12), 1200), .03, .05)


def forest(t):
    t.put(one_of(STEP), .26)
    t.put(highpass(one_of(SNOW, .25), 700), .3, .015)
    t.put(highpass(one_of(SNOW, .3), 2500), .12, .07)


def rock(t):
    t.put(one_of(CONCRETE), .3)
    t.put(one_of(STEP), .26)


def mud(t):
    t.put(cut(one_of(MUD), .35, .06), .13)
    t.put(one_of(STEP), .3)


def water(t):
    t.put(cut(one_of(SPLASH, .15), .6, .2), .34)
    t.put(highpass(one_of(SPLASH, .2), 2500), .1, .06)


def step(t):  # someone else's
    t.put(one_of(STEP), .5)
    t.put(highpass(one_of(SNOW, .2), 900), .25)


def plunge(t):
    t.put(load(PLUNGE[0]), .55)
    t.put(lowpass(one_of(THUMP), 260), .55)
    for _ in range(4):
        t.put(one_of(SPLASH, .2), .22, rng.uniform(.02, .3), rng.uniform(-.6, .6))
    for i in range(6):
        t.put(one_of(DRIP, .3), .12 * (1 - i * .12), .5 + i * .13 + rng.uniform(0, .08), rng.uniform(-.5, .5))


def dripping(t):
    t.put(one_of(SPLASH), .25)
    for at in np.cumsum(rng.uniform(.1, .3, 9)):
        t.put(one_of(DRIP, .35), .13 * max(0, 1 - at / 2.4), at, rng.uniform(-.4, .4))


def swing(t): t.put(one_of(SWISH), .34)


def slash(t):
    t.put(one_of(PUNCH), .5)
    t.put(lowpass(one_of(THUMP), 250), .5)
    t.put(highpass(one_of(SLICE), 1500), .3)
    t.put(cut(one_of(MUD), .16, .08), .2, .015)


def thud(t):
    t.put(one_of(PUNCH), .4)
    t.put(lowpass(one_of(THUMP), 250), .3)
    t.put(highpass(one_of(SOFT_PUNCH), 500), .5)
    t.put(highpass(one_of(CLOTH), 1200), .3)


def parry(t):
    t.put(one_of(PLATE, .04), .42)
    t.put(highpass(one_of(METAL, .04), 1800), .3, .004)
    t.put(lowpass(one_of(SOFT_PUNCH), 500), .25)


def block(t):
    t.put(one_of(HEAVY_WOOD, .06), .35)
    t.put(lowpass(one_of(PUNCH), 400), .2)
    t.put(highpass(one_of(WOOD, .08), 500), .5)
    t.put(highpass(one_of(CHOP), 1000), .3)


def bow(t):
    s = np.arange(int(.35 * RATE)) / RATE
    t.put(sum(np.sin(2 * np.pi * f * s) * np.exp(-s * fade) for f, fade in ((118, 14), (236, 20), (351, 28))) / 3, .3)
    t.put(one_of(WOOD, .05), .14)
    t.put(faster(load(SWISH[1]), 1.7), .24, .02)


def stuck(t):  # an arrow, in wood
    t.put(one_of(WOOD, .08), .4)
    t.put(lowpass(one_of(CHOP), 900), .3)


def chop(t):
    t.put(one_of(HEAVY_WOOD, .05), .3)
    t.put(one_of(CHOP, .05), .4)
    t.put(highpass(one_of(SNOW, .2), 2000), .09, .06)


def breath(t):
    n = int(.34 * RATE)
    t.put(lowpass(highpass(rng.normal(size=n), 500), 2300) * np.sin(np.pi * np.linspace(0, 1, n) ** .7) ** 2, .1)


def wingbeat(rate, weight):
    """Down hard, up softer, with no sharp edge."""
    n = int(RATE / rate)
    s = np.linspace(0, 1, n)
    beat = np.exp(-((s - .3) / .15) ** 2) + .4 * np.exp(-((s - .72) / .12) ** 2)
    return lowpass(highpass(rng.normal(size=n), 450), 1450 * weight) * beat + highpass(rng.normal(size=n), 4000) * np.sin(np.pi * s) * .015


def bird(t, at, gain, pan, drift, seconds, weight):
    """One bird leaving: its wings slow, and grow faint and dull."""
    s, pace = 0, rng.uniform(.8, 1.25)
    while s < seconds:
        gone = s / seconds
        rate = pace * (13 - 5 * gone)
        t.put(lowpass(wingbeat(rate, weight), 7000 - 4500 * gone), gain * min(1, .4 + s * 4) * (1 - gone) ** 1.1, at + s, pan + drift * gone)
        s += 1 / rate


def alarm(t, at, pan):
    s = np.arange(int(.07 * RATE)) / RATE
    for i in range(rng.integers(2, 5)):
        freq = rng.uniform(2300, 3400) * (1 + .35 * np.sin(np.pi * s / .07))
        t.put(np.sin(2 * np.pi * np.cumsum(freq) / RATE + 1.5 * np.sin(2 * np.pi * 90 * s)) * np.sin(np.pi * s / .07) ** 2, .06, at + i * rng.uniform(.09, .13), pan)


def flock(t):
    for _ in range(11):
        bird(t, rng.uniform(0, .65), .75 * rng.uniform(.4, 1), rng.uniform(-.35, .35), rng.uniform(-.7, .7), rng.uniform(1.4, 3), rng.uniform(.85, 1.2))
    for _ in range(5):
        alarm(t, rng.uniform(.05, 1.5), rng.uniform(-.6, .6))


def flutter(t): bird(t, 0, .6, 0, .4, .9, 1.1)


def cannon(t):
    """A big gun a long way off: the blast, dulled by the distance, then its echoes off the hills, each later, fainter and duller."""
    s = np.arange(int(1.6 * RATE)) / RATE
    thump = np.sin(2 * np.pi * np.cumsum(58 + 60 * np.exp(-s * 10)) / RATE) * np.exp(-s * 4) * np.minimum(1, s / .004)
    blast = faster(load(BLAST[0]), rng.uniform(.5, .58))
    t.put(thump, .3)
    t.put(highpass(lowpass(blast, 2200), 70), 1)
    at, side = 0, rng.choice([-1, 1])
    for i in range(5):
        at += rng.uniform(.3, .5)
        side = -side
        t.put(highpass(lowpass(blast, 1500 * .8 ** i), 70), .6 * .72 ** i, at, side * rng.uniform(.4, .8))
    rumble = highpass(lowpass(faster(load(THUNDER[0]), rng.uniform(.75, .9)), 900), 60)
    fading = np.arange(len(rumble)) / RATE
    t.put(rumble * np.minimum(1, fading / .25) * np.exp(-fading * .3), .5, .1)


# What, takes, seconds each, how loud (see loudness; the battle music's loud moments are about -38), and whether it spreads across both ears.
EFFECTS = [
    (grass, 6, .6, -27, False), (forest, 6, .6, -27, False), (rock, 6, .6, -27, False), (mud, 6, .6, -27, False), (water, 6, .8, -25, False), (step, 6, .6, -23, False),
    (plunge, 2, 2.4, -19, True), (dripping, 2, 2.6, -27, True), (swing, 5, .5, -25, False), (slash, 5, .7, -19, False), (thud, 4, .6, -21, False),
    (parry, 4, 1.1, -19, False), (block, 4, .7, -21, False), (bow, 3, .7, -22, False), (stuck, 4, .6, -23, False), (chop, 5, .6, -23, False), (breath, 4, .5, -31, False),
    (flock, 3, 4.2, -17, True), (flutter, 2, 1.2, -23, True), (cannon, 3, 5.5, -21, True),
]


def open_air(x):
    """A little of the open around it."""
    n = int(.9 * RATE)
    echo = lowpass(np.random.default_rng(1).normal(size=(n, 2)), 3000) * np.exp(-7 * np.arange(n) / RATE)[:, None]
    return x + .07 * fftconvolve(x, echo / np.sqrt((echo ** 2).sum(0)), axes=0)[:len(x)]


def carry(x):
    """Makes it carry on small speakers, which play little below 400 Hz: more edge, and the peak pressed into the body of the sound."""
    x = x + .8 * highpass(x, 1000)
    return np.tanh(2.5 * x / np.abs(x).max()) / np.tanh(2.5)


def build(fill, takes, seconds, loud, wide):
    def perform():
        t = Take(seconds)
        fill(t)
        x = open_air(t.x)
        x = cut(carry(x if wide else x.sum(1)), seconds - .08, .1)  # the gap keeps takes apart, however a browser decodes them
        return np.concatenate([x, np.zeros((int(seconds * RATE) - len(x), *x.shape[1:]))])
    performed = [PEAK * perform() for _ in range(takes)]
    level = 10 ** ((loud - np.median([loudness(x) for x in performed])) / 20)
    mp3(np.concatenate(performed), OUT / f'{fill.__name__}.mp3', 128 if wide else 80)
    print(f'  {fill.__name__}: {{ takes: {takes}, seconds: {seconds}, level: {level:.2f} }},')


if __name__ == '__main__':
    for effect in EFFECTS:
        build(*effect)
