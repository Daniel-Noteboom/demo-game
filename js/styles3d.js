// How the 3D views can be drawn: the classic facets, or a smooth cartoon. Both show the same models in the same places, so what
// you can see and how the Games play out never depend on it. 2D has only its own.
//   light     the light through the day, as [until this share of it, { sky, ground, sun and their power, and where the sun stands }]
//   smooth    whether models are rounded, with leafy plants, woven cloth and livelier people (js/plants3d.js, js/people3d.js)
//   finish    what is done to the whole picture afterwards (js/finish3d.js); the classic style has none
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
    label: 'Smooth', smooth: true, glow: 0.16,
    finish: { shade: 2.4, bloom: 0.6, exposure: 1.25, saturation: 0.06, contrast: 0.06 },
    light: [
      [0.5, { sky: '#bcd2f2', ground: '#a0a070', skyPower: 2.7, sun: '#ffd9a0', sunPower: 5.2, from: [16, 11, 9] }],
      [0.8, { sky: '#c9a3b4', ground: '#a07c62', skyPower: 2.6, sun: '#ff9248', sunPower: 5, from: [18, 6, 7] }],
      [1, CLASSIC_NIGHT],
    ],
  },
};
const ChosenLook = new Choice('Look', { param: 'look', key: 'arena-look', options: STYLES, usual: 'classic' });
