// The 9-quest chain. Each quest has one objective type the state machine
// understands: talk, fragments, beacons, fetch, repair, checkpoints, survey.

import { landmarkById, npcById, BEACONS, CHECKPOINTS, SURVEY_POINTS } from './config.js';

export const QUESTS = [
  {
    id: 'q1-broker',
    title: 'A Blank Atlas',
    giver: 'mara',
    objective: { type: 'talk', npc: 'mara' },
    text: 'Speak with Mara Venn at the Tidal Market',
    detail: 'The chart broker hires cartographers who still own dry boots.',
    reward: 'Mara\u2019s commission',
  },
  {
    id: 'q2-fragments',
    title: 'Scattered Coastline',
    giver: 'mara',
    objective: { type: 'fragments', count: 3 },
    text: 'Recover 3 chart fragments from the Saltmere Flats',
    detail: 'Brass-cornered pages glint in the white pans south-west.',
    reward: '3 chart fragments',
  },
  {
    id: 'q3-widow',
    title: 'The Salt Widow Pays',
    giver: 'ibo',
    objective: { type: 'talk', npc: 'ibo' },
    text: 'Deliver the fragments to Ibo Salt at Salt Widow Spire',
    detail: 'Ibo keeps the brine ledger and pays in brass tokens.',
    reward: '4 brass tokens',
  },
  {
    id: 'q4-beacons',
    title: 'Light the Channel',
    giver: 'sena',
    objective: { type: 'beacons', count: 3 },
    text: 'Light 3 channel beacons (Reeds, Ford, Gull)',
    detail: 'Press E at each beacon brazier. The fleet steers by them.',
    reward: 'Channel lit',
  },
  {
    id: 'q5-crank',
    title: 'A Handle for the Tidegate',
    giver: 'yuna',
    objective: { type: 'talk', npc: 'yuna' },
    text: 'Fetch the crank handle from Yuna Dune at the Cartwright Yard',
    detail: 'Cross the Amber Dunes — the wind-cart eats distance.',
    reward: 'Crank handle',
  },
  {
    id: 'q6-repair',
    title: 'Turn the Tidegate',
    giver: 'pavel',
    objective: { type: 'repair', landmark: 'tidegate' },
    text: 'Fit the handle and turn the Broken Tidegate crank (E)',
    detail: 'Pavel\u2019s grandfather cast it. Make it sing again.',
    reward: 'Tidegate turning',
  },
  {
    id: 'q7-race',
    title: 'The Checkpoint Route',
    giver: 'orla',
    objective: { type: 'checkpoints', count: 4 },
    text: 'Ride the 4 checkpoint route: Causeway → Tidegate → Library → Lighthouse',
    detail: 'Orla marks atlases only for riders who finish the route.',
    reward: 'Orla\u2019s mark',
  },
  {
    id: 'q8-survey',
    title: 'Three True Sights',
    giver: 'theo',
    objective: { type: 'survey', count: 3 },
    text: 'Survey 3 sight points (Observatory, Bell Tower, Monsoon Watch)',
    detail: 'Stand at each sight and press E to take the bearing.',
    reward: 'True bearings',
  },
  {
    id: 'q9-cairn',
    title: 'Leave a Stone',
    giver: 'asha',
    objective: { type: 'talk', npc: 'asha' },
    text: 'Finish the chart with Asha Monsoon, then leave a stone at the Cairn',
    detail: 'A finished atlas is a promise the next traveller can keep.',
    reward: 'The Tideline Atlas, complete',
  },
];

export function questByIndex(i) {
  return QUESTS[i] || null;
}

// Where the compass / minimap / full-map route should point right now.
export function objectiveTarget(state) {
  const quest = QUESTS[state.questIndex];
  if (!quest) {
    const cairn = landmarkById('cairn');
    return { x: cairn.x, y: cairn.y, label: "Chartmaker's Cairn" };
  }
  const o = quest.objective;
  if (o.type === 'talk') {
    const npc = npcById(o.npc);
    const lm = landmarkById(npc.landmark);
    return { x: lm.x + npc.dx, y: lm.y + npc.dy, label: npc.name + ' · ' + lm.name };
  }
  if (o.type === 'fragments') {
    const next = state.fragments.find((f) => !f.taken);
    if (next) return { x: next.x, y: next.y, label: 'Chart fragment' };
    const lm = landmarkById('widow');
    return { x: lm.x, y: lm.y, label: lm.name };
  }
  if (o.type === 'beacons') {
    const next = BEACONS.find((b) => !state.beaconsLit[b.id]);
    if (next) return { x: next.x, y: next.y, label: next.name };
  }
  if (o.type === 'repair') {
    const lm = landmarkById(o.landmark);
    return { x: lm.x, y: lm.y + 60, label: lm.name + ' crank' };
  }
  if (o.type === 'checkpoints') {
    const cp = CHECKPOINTS[state.checkpointIndex];
    if (cp) return { x: cp.x, y: cp.y, label: cp.name };
  }
  if (o.type === 'survey') {
    const sp = SURVEY_POINTS[state.surveyIndex];
    if (sp) return { x: sp.x, y: sp.y, label: sp.name };
  }
  const lm = landmarkById('cairn');
  return { x: lm.x, y: lm.y, label: lm.name };
}

export function objectiveProgress(state) {
  const quest = QUESTS[state.questIndex];
  if (!quest) return { done: QUESTS.length, total: QUESTS.length, label: 'Atlas complete' };
  const o = quest.objective;
  if (o.type === 'fragments') {
    return { done: Math.min(state.fragmentsHeld, o.count), total: o.count, label: 'fragments' };
  }
  if (o.type === 'beacons') {
    const lit = BEACONS.filter((b) => state.beaconsLit[b.id]).length;
    return { done: lit, total: o.count, label: 'beacons lit' };
  }
  if (o.type === 'checkpoints') {
    return { done: state.checkpointIndex, total: o.count, label: 'checkpoints' };
  }
  if (o.type === 'survey') {
    return { done: state.surveyIndex, total: o.count, label: 'sights surveyed' };
  }
  return { done: 0, total: 1, label: 'objective' };
}
