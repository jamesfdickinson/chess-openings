import { Chess } from 'chess.js';
import { lessons, practiceLessons } from './repertoire.js';

export const byId = new Map(lessons.map((lesson) => [lesson.id, lesson]));
export const other = (color) => (color === 'w' ? 'b' : 'w');
export const seatName = (color) => (color === 'w' ? 'White' : 'Black');
export function playedOpening(lesson, strength) {
  const name = lesson.id === 'petrov' ? lesson.name : 'the ' + lesson.name;
  const plan = strength || lesson.strengths[Math.floor(Math.random() * lesson.strengths.length)];
  return 'You played ' + name + '. ' + plan;
}
export function openingAnnouncement(session, lesson, strength) {
  const text = lesson.color === session.player ? playedOpening(lesson, strength) : 'They’re playing the ' + lesson.name + '.';
  return lessonCaption(session, lesson, 'opening', text);
}
export function lessonCaption(session, lesson, role, text) {
  // An earlier announcement can still be visible while the next one waits for audio.
  session.openingCaptions = new Map(session.openingCaptions).set(text, lesson.id + ':' + role);
  return text;
}
export const fenKey = (fen) => fen.split(' ').slice(0, 4).join(' ');
export const positionKey = (game) => fenKey(game.fen());
export const shuffled = (values) => {
  const items = [...values];
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
};

const compiled = new Map();
export function lineData(moves) {
  if (compiled.has(moves)) return compiled.get(moves);
  const game = new Chess();
  const steps = moves
    .trim()
    .split(/\s+/)
    .map((san) => {
      const before = positionKey(game);
      const move = game.move(san);
      return {
        san: move.san,
        from: move.from,
        to: move.to,
        color: move.color,
        before,
        after: positionKey(game),
        fen: game.fen(),
      };
    });
  compiled.set(moves, steps);
  return steps;
}
export function branches(lesson, role) {
  return role === 'counter' ? lesson.counterLines ?? [] : lesson.opening;
}
export function lineOptions(branch) {
  return [branch.moves, ...(branch.alternatives || [])].map(lineData);
}
export function variationAt(game, lesson, role) {
  const key = positionKey(game);
  const matches = branches(lesson, role).filter(branch =>
    lineOptions(branch).some(line => line.some(step => step.after === key)));
  return matches.length === 1 ? matches[0] : null;
}
export function pathsAt(game, group) {
  const key = positionKey(game);
  const matches = [];
  for (const branch of group) {
    for (const line of lineOptions(branch)) {
      const index = line.findIndex((step) => step.before === key);
      if (index >= 0) matches.push({ branch, line, index, step: line[index] });
    }
  }
  return matches;
}
export function completedBranch(game, group, preferred) {
  const key = positionKey(game);
  const ordered = preferred ? [preferred, ...group.filter((branch) => branch !== preferred)] : group;
  const exact = ordered.find((branch) =>
    lineOptions(branch).some((line) => line.at(-1).after === key),
  );
  return exact || null;
}
export function rankBranches(group, records, seen) {
  const ranked = shuffled(group).map((branch) => {
    const history = records.filter((record) => record.branch === branch.id);
    const completed = history.some((record) => record.result === 'complete' && !record.assisted);
    return { branch, count: seen[branch.id] || 0, completed };
  });
  // Cover the whole repertoire before repeating. In later cycles revisit weaker lines first.
  ranked.sort((a, b) => a.count - b.count || Number(a.completed) - Number(b.completed));
  return ranked.map((item) => item.branch);
}
const sharedStart = (a, b) => {
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  return i;
};
// Quiz rounds favor the openings you know. Wrong answers are look-alikes that share the first moves.
export function roundDeck(enabled) {
  const active = shuffled(practiceLessons.filter((item) => enabled.includes(item.id)));
  const extras = shuffled(practiceLessons.filter((item) => !enabled.includes(item.id)));
  const family = (id) =>
    ['italian', 'fried-liver'].includes(id)
      ? 'italian'
      : ['queens-gambit', 'queens-gambit-declined', 'slav', 'catalan'].includes(id)
        ? 'queen-pawn'
        : id;
  return shuffled([...active, ...extras].slice(0, 7)).map((lesson) => {
    const moves = lineData(lesson.identify).map((step) => step.san);
    const distractors = shuffled(practiceLessons.filter((item) => family(item.id) !== family(lesson.id)))
      .map((item) => {
        const other = lineData(item.identify).map((step) => step.san);
        return { item, shared: sharedStart(moves, other), prefix: sharedStart(moves, other) === other.length };
      })
      // An opening whose moves all appear at the start of this one would also be a right answer.
      .filter((entry) => !entry.prefix)
      .sort((a, b) => b.shared - a.shared)
      .slice(0, 3)
      .map((entry) => entry.item);
    return {
      id: lesson.id,
      moves,
      options: shuffled([lesson, ...distractors]).map((item) => item.id),
    };
  });
}
export function moveReason(lesson, branch, step, line) {
  const prefix = line
    .slice(0, line.indexOf(step) + 1)
    .map((item) => item.san)
    .join(' ');
  // Trap lines carry their own notes, matched by the whole move list only.
  const note = branch.trap ? branch.notes?.[prefix] : lesson.notes?.[prefix] || lesson.notes?.[step.san];
  if (note) return note;
  if (step === line.at(-1)) return branch.why;
  if (step.san === 'O-O' || step.san === 'O-O-O')
    return 'Castle to shelter the king and bring a rook closer to the center.';
  if (step.san.includes('+')) return 'The check gives the opponent an immediate threat to answer.';
  if (step.san.includes('x')) return 'This capture changes which pieces and pawns control the center.';
  if (/^[NB]/.test(step.san) && ['1', '8'].includes(step.from[1]))
    return 'Bring another piece into play where it can influence the center.';
  return '';
}
export function numbered(steps, offset = 0) {
  return steps
    .map((item, i) => {
      const ply = offset + i;
      return (
        (ply % 2 === 0
          ? Math.floor(ply / 2 + 1) + '. '
          : i === 0
            ? Math.floor(ply / 2 + 1) + '... '
            : '') + (item.san || item)
      );
    })
    .join(' ');
}
export function recognized(game) {
  const key = positionKey(game);
  return lessons.find((lesson) => lineData(lesson.identify).at(-1).after === key);
}

// These setup objectives also allow quiet deviations by the other side.
export function setupGoal(game, lesson, role, branch, player, history) {
  if (role !== 'opening' || !['london', 'colle'].includes(lesson.id) || game.isCheck()) return false;
  const line = lineData(branch.moves);
  const last = new Chess(line.at(-1).fen);
  const expected = last
    .board()
    .flat()
    .filter((piece) => piece?.color === player && !['1', '2'].includes(piece.square[1]));
  if (
    expected.length < 3 ||
    !expected.every(
      (piece) => game.get(piece.square)?.type === piece.type && game.get(piece.square)?.color === player,
    )
  )
    return false;
  // Require the opponent's characteristic branch moves too.
  return line.filter((step) => step.color !== player).every((step) => history.includes(step.san));
}
