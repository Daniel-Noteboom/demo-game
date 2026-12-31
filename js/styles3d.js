// How the 3D views can be drawn: the classic facets, or one of the smooth styles. Every style shows the same models in the same places, so what
// you can see and how the Games play out never depend on it. 2D has only its own.
//   light     the light through the day, as [until this share of it, { sky, ground, sun and their power, and where the sun stands }]
//   smooth    whether models are rounded, with leafy plants and smooth people (js/plants3d.js, js/people3d.js)
//   finish    what is done to the whole picture afterwards (js/finish3d.js); the classic style has none
//   tone      how far every model's colour moves, as shares of { hue, saturation, lightness }
//   leaf      how large leaves are, next to the smooth style's
//   woven     whether cloth shows its threads, and the ground its grain
//   glow      how strongly the sun shines through leaves and haze
const CLASSIC_NIGHT = { sky: '#7f93cf', ground: '#2f3a4a', skyPower: 1.25, sun: '#9db6ff', sunPower: 1.1, from: [-8, 18, 6] };
const STYLES = {
  classic: {
    label: 'Classic',
    light: [
      [0.5, { sky: '#e8f2ff', ground: '#77804f', skyPower: 1.9, sun: '#fff1d6', sunPower: 2.9, from: [9, 20, 7] }],
      [0.8, { sky: '#c9a3b4', ground: '#6a5140', skyPower: 1.9, sun: '#ffa765', sunPower: 2.9, from: [15, 9, 5] }],
      [1, CLASSIC_NIGHT],
    ],
  },
  smooth: {
    label: 'Smooth', smooth: true, leaf: 1, woven: true, glow: 0.16,
    finish: { shade: 2.4, bloom: 0.6, exposure: 1.25, saturation: 0.06, contrast: 0.06 },
    light: [
      [0.5, { sky: '#bcd2f2', ground: '#a0a070', skyPower: 2.7, sun: '#ffd9a0', sunPower: 5.2, from: [16, 11, 9] }],
      [0.8, { sky: '#c9a3b4', ground: '#a07c62', skyPower: 2.6, sun: '#ff9248', sunPower: 5, from: [18, 6, 7] }],
      [1, CLASSIC_NIGHT],
    ],
  },
  storybook: {
    label: 'Storybook', smooth: true, leaf: 1.5, glow: 0.24, tone: { hue: -0.012, saturation: 0, lightness: 0.025 },
    finish: { shade: 1.4, bloom: 0.9, exposure: 1.2, saturation: 0.12, contrast: 0.02 },
    light: [
      [0.5, { sky: '#f6dcc4', ground: '#d8b98a', skyPower: 2.7, sun: '#ffd08a', sunPower: 4.2, from: [17, 9, 9] }],
      [0.8, { sky: '#d9a6c4', ground: '#b98670', skyPower: 2.8, sun: '#ff8a5c', sunPower: 4.6, from: [18, 5, 7] }],
      [1, CLASSIC_NIGHT],
    ],
  },
  comic: {
    label: 'Comic', smooth: true, leaf: 1.7, glow: 0.1, tone: { hue: 0, saturation: 0, lightness: 0.02 },
    finish: { shade: 0, bloom: 0.2, exposure: 1, saturation: -0.04, contrast: 0.06, ink: 0.95, bands: 5 },
    light: [
      [0.5, { sky: '#cfe2ff', ground: '#a8a884', skyPower: 2.6, sun: '#fff0cc', sunPower: 4.6, from: [13, 14, 8] }],
      [0.8, { sky: '#cfa3c0', ground: '#94705f', skyPower: 2.4, sun: '#ff9a50', sunPower: 4.6, from: [17, 7, 6] }],
      [1, CLASSIC_NIGHT],
    ],
  },
};
const ChosenLook = new Choice('Look', { param: 'look', key: 'arena-look', options: STYLES, usual: 'classic' });
