// How hard the Games are: one of DIFFICULTIES (js/config.js), chosen before they start and kept until they end, retries included.
const ChosenDifficulty = new Choice('Difficulty', { param: 'difficulty', key: 'arena-difficulty', options: DIFFICULTIES, usual: 'medium' });
// From here on CFG says what this mode says, so a rule reads its numbers there as it does any other.
function setDifficulty(id) { Object.assign(CFG, { DIFFICULTY: id }, DIFFICULTIES[id].sets); }
setDifficulty(ChosenDifficulty.id);

// How many there are of something to eat or drink in these Games, from how many there are on medium.
const plenty = (usual) => Math.max(1, Math.round(usual * CFG.PLENTY));

// What a mode means for you, in words, from the numbers it sets.
function factsOf({ sets: { LONE_HUNTERS, CLOSED_AFTER, PONDS, PLENTY, BLOWS } }) {
  return {
    hunters: AI_ROSTER.filter((r) => r.pack).length + LONE_HUNTERS, closedBy: CLOSED_AFTER.length + 1, ponds: PONDS,
    food: PLENTY > 1 ? 'more food' : PLENTY === 1 ? 'usual food' : PLENTY > 0.5 ? 'less food' : 'half the food',
    blows: BLOWS === 1 ? 'full harm' : `${Math.round(Math.abs(BLOWS - 1) * 100)}% ${BLOWS < 1 ? 'less' : 'more'} harm`,
  };
}
