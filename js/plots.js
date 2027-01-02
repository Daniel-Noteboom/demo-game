// Plots: in surprise Games the Gamemakers have a plan, which shows a little on day 1 and grows from then on. Nobody says which one it is
// (docs/adr/0016-a-plot-shows-itself.md). They are in js/flood.js, js/storm.js, js/drought.js and js/snow.js.
const PLOTS = { flood: 'High water', storm: 'The storm', drought: 'The drought', snow: 'First snow' };
const ChosenPlot = new Choice('Plot', { param: 'plot', key: 'arena-plot', options: { standard: { label: 'Standard' }, surprise: { label: 'Surprise' } }, usual: 'standard' });
// A seed ends in its plot, if it has one, so retries and saved runs keep it. ?plot=flood, storm, drought or snow decides it for this visit.
const plotOf = (seed) => (Object.hasOwn(PLOTS, params.get('plot')) ? params.get('plot') : markOf(seed, PLOTS)) || null;
// What to end the seed of new Games in.
const drawPlot = ({ plots }) => (ChosenPlot.id === 'surprise' && plots.length ? `~${Phaser.Math.RND.pick(plots)}` : '');
