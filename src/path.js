// The learning path: opening order, line progress, and Jimmy's one suggestion.
import { practiceBySkill } from './repertoire.js';
import { branches } from './training.js';
import { trapLines } from './traps.js';

// Easy openings first, alternating White and Black within each level. Fried Liver follows the Italian it builds on.
export const pathLessons = (() => {
  const lead = ['italian', 'fried-liver', 'caro'];
  const ordered = lead.map((id) => practiceBySkill.find((lesson) => lesson.id === id)).filter(Boolean);
  for (const level of ['Beginner', 'Intermediate', 'Advanced']) {
    const rest = practiceBySkill.filter((lesson) => lesson.difficulty === level && !lead.includes(lesson.id));
    const white = rest.filter((lesson) => lesson.color === 'w');
    const black = rest.filter((lesson) => lesson.color === 'b');
    for (let i = 0; i < Math.max(white.length, black.length); i++) {
      if (white[i]) ordered.push(white[i]);
      if (black[i]) ordered.push(black[i]);
    }
  }
  return ordered;
})();

// Each opening is followed by its counter.
export const pathUnits = pathLessons.flatMap((lesson) => [
  { lesson, role: 'opening' },
  ...(branches(lesson, 'counter').length ? [{ lesson, role: 'counter' }] : []),
]);

export const unitKey = (lesson, role) => lesson.id + ':' + role;
const shortName = (name) => name.replace(/ (Game|Defense|System|Opening|Attack)$/, '');
export const unitTitle = ({ lesson, role }) => (role === 'counter' ? lesson.counter + ' vs the ' + shortName(lesson.name) : lesson.name);
export const unitShort = ({ lesson, role }) => (role === 'counter' ? 'vs ' + shortName(lesson.name) : shortName(lesson.name));

const DAY = 24 * 60 * 60 * 1000;
const fromMemory = (record) => record.result === 'complete' && record.assisted === false && !record.lockIn;

// 0 new, 1 learned with Jimmy (or only tried straight after learning), 2 done from memory later.
export function lineStates(records, lesson, role) {
  return branches(lesson, role).map((branch) => {
    const done = records.filter((r) => r.lesson === lesson.id && r.role === role && r.branch === branch.id && r.result === 'complete');
    return done.some(fromMemory) ? 2 : done.length ? 1 : 0;
  });
}

// Bonus traps use the same three states, but never count toward finishing an opening.
export function trapStates(records, lesson, role) {
  return trapLines(lesson, role).map((trap) => {
    const done = records.filter((r) => r.lesson === lesson.id && r.role === role && r.branch === trap.id && r.result === 'complete');
    return done.some(fromMemory) ? 2 : done.length ? 1 : 0;
  });
}

export function unitState(records, unit) {
  const own = records.filter((r) => r.lesson === unit.lesson.id && r.role === unit.role);
  const lines = lineStates(records, unit.lesson, unit.role);
  return {
    ...unit,
    lines,
    started: own.length > 0,
    done: lines.length > 0 && lines.every((state) => state === 2),
    lastPlayed: own.reduce((latest, r) => Math.max(latest, r.date || 0), 0),
  };
}

export function openingDone(records, lesson) {
  return pathUnits.filter((unit) => unit.lesson === lesson).every((unit) => unitState(records, unit).done);
}

export function totals(records) {
  let lines = 0,
    learned = 0;
  for (const unit of pathUnits) {
    const states = lineStates(records, unit.lesson, unit.role);
    lines += states.length;
    learned += states.filter((state) => state === 2).length;
  }
  return { lines, learned, openings: pathLessons.filter((lesson) => openingDone(records, lesson)).length };
}

// Up to 2 openings in progress. A second joins after the first line done from memory.
export function activeUnits(records) {
  const states = pathUnits.map((unit) => unitState(records, unit));
  const active = states.filter((s) => s.started && !s.done);
  const limit = records.some(fromMemory) ? 2 : 1;
  for (const s of states) {
    if (active.length >= limit) break;
    // A counter starts once its opening is finished.
    const opening = s.role === 'counter' && states.find((o) => o.lesson === s.lesson && o.role === 'opening');
    if (!s.started && !s.done && (!opening || opening.done)) active.push(s);
  }
  return active.sort((a, b) => a.lastPlayed - b.lastPlayed);
}

function unitStep(s) {
  if (!s.started) return { mode: 'intro', index: 0 };
  const next = s.lines.indexOf(0);
  if (next >= 0) return { mode: 'learn', index: next };
  return { mode: 'memory' };
}

export function continueOpening(records) {
  for (const record of records) {
    const unit = pathUnits.find(u => u.lesson.id === record.lesson && u.role === record.role);
    if (!unit) continue;
    if (record.result !== 'complete') {
      return { unit, mode: 'resume', record };
    }
    return { unit, ...unitStep(unitState(records, unit)) };
  }
  return suggestions([])[0];
}

// What Jimmy says for a suggestion. coach-voice/captions.mjs uses this too.
export function describe(suggestion, firstVisit) {
  const { mode, unit } = suggestion;
  if (mode === 'quiz') return 'Quiz time: can you name these openings?';
  if (mode === 'trap') return 'Bonus: a trap in the ' + shortName(unit.lesson.name) + '.';
  const title = unitTitle(unit);
  if (mode === 'check') return 'Quick check: ' + title + ' from memory.';
  if (mode === 'memory') return 'Next up: ' + title + ' from memory.';
  const count = branches(unit.lesson, unit.role).length;
  if (mode === 'intro' && firstVisit) return 'I’m Jimmy. Want to learn the ' + shortName(unit.lesson.name) + '? Or just make a move and play.';
  if (mode === 'intro') return unit.role === 'counter'
    ? 'Next up: how to face the ' + unit.lesson.name + '.'
    : 'Next up: a new opening, the ' + unit.lesson.name + '.';
  return 'Next up: ' + title + ', line ' + (suggestion.index + 1) + ' of ' + count + '.';
}

// Jimmy's suggestions, best first. "Other" shows the next one in the list.
export function suggestions(records, runs = [], now = Date.now()) {
  const active = activeUnits(records);
  const latest = [...records].sort((a, b) => (b.date || 0) - (a.date || 0))[0];
  const lastKey = latest && latest.lesson + ':' + latest.role;
  const list = active.map((s) => ({ ...unitStep(s), unit: { lesson: s.lesson, role: s.role } }));

  const done = pathUnits.map((unit) => unitState(records, unit)).filter((s) => s.done);
  const stale = done.filter((s) => now - s.lastPlayed > 7 * DAY).sort((a, b) => a.lastPlayed - b.lastPlayed)[0];
  const finishes = records.filter((r) => r.result === 'complete').length;
  if (stale && (finishes % 4 === 3 || !list.length)) list.unshift({ mode: 'check', unit: { lesson: stale.lesson, role: stale.role } });

  // Right after you finish an opening or counter, offer its bonus trap once.
  const justDone = latest && done.find((s) => unitKey(s.lesson, s.role) === lastKey);
  const trapIndex = justDone ? trapStates(records, justDone.lesson, justDone.role).indexOf(0) : -1;
  if (trapIndex >= 0) list.unshift({ mode: 'trap', unit: { lesson: justDone.lesson, role: justDone.role }, index: trapIndex });

  const finishedOpenings = pathLessons.filter((lesson) => openingDone(records, lesson));
  const lastFinish = Math.max(0, ...done.map((s) => s.lastPlayed));
  if (finishedOpenings.length && finishedOpenings.length % 3 === 0 && !runs.some((run) => run.date > lastFinish))
    list.unshift({ mode: 'quiz', unit: { lesson: finishedOpenings.at(-1), role: 'opening' } });
  if (!list.length) list.push({ mode: 'quiz', unit: { lesson: pathLessons[0], role: 'opening' } });

  // Keep the current opening first while it has work left. Other suggestions stay available.
  const current = list.findIndex(({ mode, unit }) =>
    (mode === 'learn' || mode === 'memory') && unitKey(unit.lesson, unit.role) === lastKey);
  if (current > 0) list.unshift(...list.splice(current, 1));

  const firstVisit = records.length === 0;
  return list.map((s) => ({ ...s, text: describe(s, firstVisit) }));
}

// Jimmy's one-line intro to an opening or counter.
export function introText(unit) {
  const count = branches(unit.lesson, unit.role).length;
  const l = unit.lesson;
  const pitch = unit.role === 'counter' ? l.counterPrompt || l.counterPlan.split('. ')[0] + '.' : l.strengths[0];
  return unitTitle(unit) + '. ' + pitch + ' ' + count + (count === 1 ? ' line' : ' lines') + ' to learn.';
}
