"""Public domain (CC0) recordings to build sounds from, and what the scripts here do to them.

    git clone https://github.com/lavenderdotpet/CC0-Public-Domain-Sounds   # then point CC0_SOUNDS at it
"""
import os
import subprocess
from functools import cache
from pathlib import Path

import numpy as np
from scipy.signal import butter, sosfilt

RATE = 44100


def mp3(x, path, kbps, rate=RATE):
    path.parent.mkdir(parents=True, exist_ok=True)
    channels = str(x.shape[1] if x.ndim == 2 else 1)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(RATE), '-ac', channels, '-i', '-', '-ar', str(rate), '-b:a', f'{kbps}k', str(path)], input=x.astype('<f4').tobytes(), check=True)


def find(pattern):
    """The recordings whose path matches, in order."""
    home = Path(os.environ['CC0_SOUNDS'])
    found = sorted(home.glob(pattern))
    assert found, f'no {pattern} in {home}'
    return found


@cache
def load(path):
    """Mono samples from where the sound begins, peaking at 1."""
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(path), '-ac', '1', '-ar', str(RATE), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, '<f4').astype(float)
    peak = np.abs(x).max()
    return x[max(0, np.flatnonzero(np.abs(x) > .02 * peak)[0] - 60):] / peak


def lowpass(x, freq): return sosfilt(butter(2, freq, 'low', fs=RATE, output='sos'), x, axis=0)
def highpass(x, freq): return sosfilt(butter(2, freq, 'high', fs=RATE, output='sos'), x, axis=0)
def faster(x, rate): return np.interp(np.arange(0, len(x) - 1, rate), np.arange(len(x)), x)


def cut(x, seconds, fade):
    """The first few seconds, fading out over the last `fade` of them."""
    x = x[:int(seconds * RATE)].copy()
    n = min(len(x), int(fade * RATE))
    x[len(x) - n:] = (x[len(x) - n:].T * np.linspace(1, 0, n)).T
    return x


def loudness(x):
    """The loudest tenth of a second in dB, counting only what small speakers can play."""
    x = highpass(highpass(x, 400), 400)
    n = RATE // 10
    power = (x ** 2 if x.ndim == 1 else (x ** 2).mean(1))[:len(x) // n * n].reshape(-1, n).mean(1).max()
    return 10 * np.log10(power) - (3 if x.ndim == 1 else 0)  # a mono file is shared between two ears
