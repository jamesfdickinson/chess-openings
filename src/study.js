import { lessons } from './repertoire.js';
import { branches, lineData, moveReason, numbered, seatName, other } from './training.js';
import { icon, esc, button, diagram, timeText } from './ui.js';
import { openingIdentity } from './opening-emblems.js';
import { flowTree } from './flow.js';
import { trapLines } from './traps.js';
import { trapStates, pathLessons, lineStates, unitState, openingDone, totals, activeUnits } from './path.js';

const skillIcons = { Beginner: 'pawn', Intermediate: 'knight', Advanced: 'crown' };
const difficultyLabel = (level) => (level === 'Beginner' ? 'Easy' : level);
export const levelTag = (level) =>
  '<span class="level ' + level.toLowerCase() + '">' + icon(skillIcons[level], 15) + difficultyLabel(level) + '</span>';

// ○ new · ◐ learned with Jimmy · ● done from memory
export function dots(states) {
  const marks = states.map((state) => (state === 2 ? '●' : state === 1 ? '◐' : '○')).join('');
  const done = states.filter((state) => state === 2).length;
  return '<span class="dots" role="img" aria-label="' + done + ' of ' + states.length + ' lines from memory">' + marks + '</span>';
}

export function openingsPage(records, filter = 'all') {
  const { lines, learned, openings } = totals(records);
  const active = new Set(activeUnits(records).map((unit) => unit.lesson.id + ':' + unit.role));
  const chip = (value, label) =>
    '<button class="chip' + (filter === value ? ' on' : '') + '" data-act="openings-filter:' + value + '" aria-pressed="' +
    (filter === value) + '">' + label + '</button>';
  const rows = pathLessons
    .filter((lesson) => filter === 'all' || lesson.color === filter)
    .map((lesson) => {
      const gold = openingDone(records, lesson);
      const row = (role) => {
        const unit = unitState(records, { lesson, role });
        const name = role === 'counter' ? 'vs it: ' + lesson.counter : lesson.name;
        const side = seatName(role === 'counter' ? other(lesson.color) : lesson.color);
        const tag = active.has(lesson.id + ':' + role) ? '<span class="tag">In progress</span>' : '';
        return '<button class="opening-row' + (role === 'counter' ? ' counter' : '') + (gold ? ' gold' : '') +
          '" data-act="opening:' + lesson.id + '"><span><b>' + esc(name) + (gold && role === 'opening' ? ' ★' : '') + '</b>' + tag +
          '<small>' + side + '</small></span>' + dots(unit.lines) + '</button>';
      };
      return row('opening') + (branches(lesson, 'counter').length ? row('counter') : '');
    })
    .join('');
  return '<div class="page-title"><h1>Openings</h1></div>' + (learned ? '<p class="muted">' + learned + ' of ' + lines + ' lines from memory' +
    (openings ? ' · ' + openings + ' complete ★' : '') + '</p>' : '') + '<div class="chips">' + chip('all', 'All') + chip('w', 'White') +
    chip('b', 'Black') + '</div><section class="panel opening-list">' + rows + '</section>';
}

export function openingPage(lesson, records) {
  const section = (role) => {
    const group = branches(lesson, role);
    if (!group.length) return '';
    const states = lineStates(records, lesson, role);
    const title = role === 'counter' ? 'vs it: ' + lesson.counter : 'Your lines';
    const side = seatName(role === 'counter' ? other(lesson.color) : lesson.color);
    return '<section class="panel line-list"><h2>' + esc(title) + ' <small>' + side + '</small> ' + dots(states) + '</h2>' +
      (role === 'counter' ? '<p>' + esc(lesson.counterPlan) + '</p>' : '') +
      group.map((branch, i) =>
        '<div class="line-row"><span><b>' + esc(branch.miniName) + '</b><small>' + esc(numbered(lineData(branch.moves))) +
        '</small></span>' + dots([states[i]]) +
        button('play-line:' + lesson.id + ':' + role + ':' + branch.id + ':' + (states[i] ? 'memory' : 'guided'), 'Play', 'secondary') +
        '</div>').join('') + '</section>';
  };
  const identity = openingIdentity(lesson, 'opening');
  return '<div class="page-title opening-title"><div>' + levelTag(lesson.difficulty) + '<h1>' + esc(lesson.name) + '</h1></div>' +
    button('print', 'Print', 'secondary', 'print') + '</div>' +
    '<section class="panel"><div class="library-identity">' + identity.emblem + '<span class="opening-tagline">' + esc(identity.tagline) +
    '</span></div><h2>When to use it</h2><p>' + esc(lesson.idea) + ' ' + esc(lesson.strengths.join(' ')) + '</p></section>' +
    section('opening') + section('counter') + trapSection(lesson, records) +
    '<section class="opening-tree"><h2>Move tree</h2>' + flowTree(lesson) + '</section>' +
    '<details class="study-sheet"><summary>Move by move</summary>' + studyContent(lesson) + '</details>';
}

// Bonus traps for either side, below the lines. They don't count toward the gold star.
function trapSection(lesson, records) {
  const rows = ['opening', 'counter'].flatMap((role) => {
    const states = trapStates(records, lesson, role);
    const side = seatName(role === 'counter' ? other(lesson.color) : lesson.color);
    return trapLines(lesson, role).map((trap, i) =>
      '<div class="line-row"><span><b>' + esc(trap.miniName) + '</b><small>' + (trap.name.toLowerCase() === trap.miniName.toLowerCase() ? '' : esc(trap.name) + ' · ') + side + '</small></span>' +
      dots([states[i]]) + button('play-line:' + lesson.id + ':' + role + ':' + trap.id + ':' + (states[i] ? 'memory' : 'guided'), 'Play', 'secondary') +
      '</div>');
  });
  return rows.length ? '<section class="panel line-list"><h2>Traps <small>Bonus</small></h2>' + rows.join('') + '</section>' : '';
}

function studyPosition(step, index, color) {
  const move = esc(numbered([step], index));
  return diagram(step.fen, color, [step.from, step.to]) +
    '<figcaption><strong>' + move + '</strong> · ' + step.from + ' → ' + step.to +
    '<br>' + seatName(other(step.color)) + ' to move</figcaption>';
}
function illustratedSteps(lesson, branch, line, start, end, color) {
  if (start >= end) return '';
  const selected = end - 1;
  const rows = line.slice(start, end).map((step, i) => {
    const index = start + i;
    return '<li><button type="button" data-act="study-move:' + index + '" aria-pressed="' +
      (index === selected) + '">' + esc(numbered([step], index)) + '</button><span>' +
      esc(moveReason(lesson, branch, step, line)) + '</span></li>';
  }).join('');
  return '<div class="study-sequence" data-line="' + esc(branch.moves) + '" data-color="' + color + '">' +
    '<figure class="study-position">' + studyPosition(line[selected], selected, color) + '</figure>' +
    '<ol class="step-list">' + rows + '</ol></div>';
}
export function selectStudyMove(button, index) {
  const sequence = button.closest('.study-sequence');
  const step = lineData(sequence.dataset.line)[index];
  sequence.querySelector('[aria-pressed="true"]').setAttribute('aria-pressed', 'false');
  button.setAttribute('aria-pressed', 'true');
  sequence.querySelector('figure').innerHTML = studyPosition(step, index, sequence.dataset.color);
}
// The printable move-by-move sheet for both sides of an opening.
export function studyContent(lesson) {
  const sections = ['opening', 'counter']
    .map((role) => {
      const color = role === 'opening' ? lesson.color : other(lesson.color);
      const group = branches(lesson, role);
      const lines = group.map((b) => lineData(b.moves));
      if (!lines.length) return '';
      let shared = 0;
      while (lines[0][shared] && lines.every((l) => l[shared]?.san === lines[0][shared].san)) shared++;
      return (
        '<section class="study-section"><h3>' + (role === 'opening' ? 'Play the opening' : 'Play the counter') +
        ' <small>as ' + seatName(color) + '</small></h3>' +
        (shared && lines.length > 1 ? '<h4>Shared moves</h4>' + illustratedSteps(lesson, group[0], lines[0], 0, shared, color) : '') +
        group.map((branch, i) =>
          '<article class="study-branch"><h4>' + esc(branch.miniName) + '</h4><span class="variation-reference">' +
          esc(branch.name) + '</span><p>' + esc(branch.why) + '</p>' +
          illustratedSteps(lesson, branch, lines[i], lines.length === 1 ? 0 : shared, lines[i].length, color) +
          (branch.alternatives?.length
            ? '<p><b>Also accepted</b> ' + branch.alternatives.map((m) => esc(numbered(lineData(m)))).join(' · ') + '</p>'
            : '') + '</article>').join('') +
        '</section>'
      );
    })
    .join('');
  return '<p class="study-instruction">Select a move to see its position on the diagram.</p>' + sections +
    '<p class="notation-key"><b>Notation</b> K king · Q queen · R rook · B bishop · N knight. Pawns use their destination square. × or x means capture, + means check, # means mate, O-O means castle kingside. An ellipsis marks Black’s move.</p>';
}

export function runTable(run) {
  return '<div class="run-table">' + run.results.map((r, i) => {
    const target = lessons.find((l) => l.id === r.target),
      guess = lessons.find((l) => l.id === r.guess);
    return '<div><span class="round-num">' + (i + 1) + '</span><span>' + esc(target?.name) + '<small>' +
      (r.correct ? 'Correct' : 'Guessed ' + esc(guess?.name)) + '</small></span><b>' + timeText(r.ms) +
      '</b><span class="' + (r.correct ? 'positive' : 'negative') + '">' + icon(r.correct ? 'check' : 'x', 16) + '</span></div>';
  }).join('') + '</div>';
}
