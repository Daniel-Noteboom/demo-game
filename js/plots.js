// Plots: in surprise Games the Gamemakers have a plan, which shows a little on day 1 and grows from then on. Nobody says which one it is
// (docs/adr/0015-a-plot-shows-itself.md). High water is js/flood.js, and the storm is in js/weather.js.
const PLOTS = { flood: 'High water', storm: 'The storm' };
const ChosenPlot = new Choice('Plot', { param: 'plot', key: 'arena-plot', options: { standard: { label: 'Standard' }, surprise: { label: 'Surprise' } }, usual: 'standard' });
// A seed ends in its plot, if it has one, so retries and saved runs keep it. ?plot=flood or ?plot=storm decides it for this visit.
const plotOf = (seed) => [params.get('plot'), String(seed).split('~')[1]].find((plot) => Object.hasOwn(PLOTS, plot)) || null;
// What to end the seed of new Games in.
const drawPlot = () => (ChosenPlot.id === 'surprise' ? `~${Phaser.Math.RND.pick(Object.keys(PLOTS))}` : '');
