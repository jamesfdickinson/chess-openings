import { Chess } from 'chess.js';
import { lessons } from './repertoire.js';
import { byId, lineData, lineOptions, other } from './training.js';

const placement = fen => fen.split(' ', 1)[0];
let index;

function buildIndex() {
  const anchors = new Map();
  const positions = new Map();
  const shapes = [];
  const initial = new Chess();
  const routes = [];
  function anchor(line, match) {
    const key = placement(line.at(-1).fen);
    if (!anchors.has(key)) anchors.set(key, []);
    anchors.get(key).push(match);
    routes.push(line);
  }
  for (const lesson of lessons) {
    for (const role of ['opening', 'counter']) {
      if (role === 'counter' && lesson.counterOpeningId) continue;
      const line = lineData(role === 'opening' ? lesson.identify : lesson.counterIdentify);
      const match = { lesson, role, color: role === 'opening' ? lesson.color : other(lesson.color), ply: line.length };
      anchor(line, match);
      if (role === 'opening' && lesson.id === 'french') anchor(lineData('e4 e6'), match);
      const position = new Chess(line.at(-1).fen);
      const pieces = position.board().flat().filter(piece => piece &&
        (initial.get(piece.square)?.type !== piece.type || initial.get(piece.square)?.color !== piece.color));
      // Require a characteristic setup away from the exact book. A lone c-pawn
      // or a single central pawn trade can arise in many unrelated openings.
      if (pieces.length >= 3 || (lesson.id === 'dutch' && role === 'opening'))
        shapes.push({ match, pieces });
    }
    for (const branch of [...lesson.opening, ...lesson.counterLines]) routes.push(...lineOptions(branch));
  }
  for (const line of routes) {
    const reached = new Set();
    for (const step of line) {
      const key = placement(step.fen);
      for (const match of anchors.get(key) || []) reached.add(match);
      if (!reached.size) continue;
      if (!positions.has(key)) positions.set(key, new Set());
      for (const match of reached) positions.get(key).add(match);
    }
  }
  return { anchors, positions, shapes: shapes.sort((a, b) => b.match.ply - a.match.ply) };
}

// Connections in the flow refer to a named setup actually reached on the branch.
export function connectionsAlong(line, lesson, role) {
  index ??= buildIndex();
  const found = new Set();
  for (const step of line) {
    for (const match of index.anchors.get(placement(step.fen)) || []) {
      if (match.lesson !== lesson || match.role !== role) found.add(match);
    }
  }
  return [...found];
}

function hasPiece(game, square, type, color) {
  const piece = game.get(square);
  return piece?.color === color && piece.type === type;
}
function systemOpening(game) {
  if (game.moveNumber() > 13) return;
  const white = (square, type) => hasPiece(game, square, type, 'w');
  if (!white('d4', 'p')) return;
  if (white('f4', 'b') && (white('f3', 'n') || white('e3', 'p'))) return byId.get('london');
  if (white('b2', 'b') && white('d3', 'b') && white('e3', 'p')) return byId.get('colle');
}
function exactMatches(game) {
  index ??= buildIndex();
  return [...(index.positions.get(placement(game.fen())) || [])].sort((a, b) => b.ply - a.ply);
}

export function establishedOpenings(game) {
  const matches = exactMatches(game);
  const system = systemOpening(game);
  if (system && !matches.some(match => match.lesson === system && match.role === 'opening'))
    matches.push({ lesson: system, role: 'opening', color: system.color });
  return matches;
}

export function detectOpenings(game) {
  const matches = establishedOpenings(game);
  if (game.moveNumber() <= 13) {
    for (const { match, pieces } of index.shapes) {
      if (pieces.every(p => hasPiece(game, p.square, p.type, p.color))) matches.push(match);
    }
  }
  return ['w', 'b'].map(color => matches.find(match => match.color === color)).filter(Boolean);
}
