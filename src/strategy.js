import { lessons } from './repertoire.js';
import { branches, fenKey, lineOptions, other } from './training.js';

let positions;
function indexStrategies() {
  const index = new Map();
  for (const lesson of lessons) {
    for (const role of ['opening', 'counter']) {
      const counter = role === 'counter';
      const san = counter ? lesson.counterMove : lesson.strengthMove;
      const text = counter ? lesson.counterPlan : lesson.strengthNote || lesson.strengths[0];
      const color = counter ? other(lesson.color) : lesson.color;
      const cue = { lesson, role, san, text };
      for (const branch of branches(lesson, role)) {
        for (const line of lineOptions(branch)) {
          const step = line.find(move => move.color === color && move.san === san);
          if (!step) continue;
          if (!index.has(step.before)) index.set(step.before, new Set());
          index.get(step.before).add(cue);
        }
      }
    }
  }
  return index;
}

export function strategyAt(fen, role, lesson, san) {
  positions ??= indexStrategies();
  for (const cue of positions.get(fenKey(fen)) || []) {
    if (cue.role === role && (!lesson || lesson.id === cue.lesson.id) && cue.san === san) return cue;
  }
}
