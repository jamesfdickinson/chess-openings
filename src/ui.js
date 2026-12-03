import { Chess } from 'chess.js';
import { pixelPiece } from './pieces.js';
const paths = {
  more: '<g fill="currentColor" stroke="none"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></g>',
  flow: '<rect x="9" y="2" width="6" height="5" rx="1"/><path d="M12 7v5M5 16v-4h14v4"/><rect x="2" y="16" width="6" height="5" rx="1"/><rect x="16" y="16" width="6" height="5" rx="1"/>',
  pawn: '<circle cx="12" cy="6" r="3"/><path d="M10 9h4l-1 3c0 3 2 5 4 6H7c2-1 4-3 4-6zM6 18h12v3H6z"/>',
  crown: '<path d="m3 7 5 4 4-7 4 7 5-4-3 10H6zM6 20h12"/>',
  board: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/>',
  book: '<path d="M3 4c4-1 6 0 9 2 3-2 5-3 9-2v15c-4-1-6 0-9 2-3-2-5-3-9-2zM12 6v15"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v1"/>',
  chart: '<path d="M4 3v17h17M8 16v-4m5 4V8m5 8V5"/>',
  gear: '<path d="m9 4 1-2h4l1 2 2 1 2-.2 2 3.4-1.2 1.8v3l1.2 1.8-2 3.4-2-.2-2 1-1 2h-4l-1-2-2-1-2 .2-2-3.4L4.2 13v-3L3 8.2l2-3.4L7 5z"/><circle cx="12" cy="11.5" r="3"/>',
  shield: '<path d="m12 2 8 3v6c0 5-4 8-8 11-4-3-8-6-8-11V5z"/><path d="m8 11 3 3 5-6"/>',
  bolt: '<path d="m14 2-11 12h8l-1 8 11-13h-8z"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5zM3 12l9 5 9-5M3 16l9 5 9-5"/>',
  sliders:
    '<path d="M4 6h5m4 0h7M4 12h10m4 0h2M4 18h2m4 0h10"/><circle cx="11" cy="6" r="2"/><circle cx="16" cy="12" r="2"/><circle cx="8" cy="18" r="2"/>',
  eye: '<path d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  play: '<path d="m7 4 13 8-13 8z" fill="currentColor" stroke="none"/>',
  knight:
    '<path d="M5 20h14l-1-3c-1-2 2-5 0-9-1-2-4-4-7-5l.5 3-3-.5 1 2-5 6 3 2 4-3c1 2-3 4-4 5z"/><path d="M5 21h15M10.2 9h.6"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
  sound: '<path d="m3 9 4 0 5-5v16l-5-5H3zM16 8q4 4 0 8m3-11q7 7 0 14"/>',
  install: '<path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4"/>',
  mute: '<path d="M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6"/>',
  print: '<path d="M7 8V3h10v5M7 17H4V9h16v8h-3M7 14h10v7H7zM16 11h1"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  x: '<path d="m6 6 12 12m0-12L6 18"/>',
  expand: '<path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/>',
  flip: '<path d="M3 9h15l-4-4m7 10H6l4 4"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h1m-1 6h1m-1 6h1"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="m16 8-3 6-5 2 3-6z"/>',
  chevron: '<path d="m9 5 7 7-7 7"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  pin: '<path d="M5 3h14v18l-7-4-7 4z"/>',
  history: '<path d="M3 10a9 9 0 1 1 1 7M3 4v6h6M12 7v6l4 2"/>',
  search: '<circle cx="10" cy="10" r="6.5"/><path d="m15 15 6 6"/>',
  spark: '<path d="m12 2 2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 1 1 5 2c-1 1-2 1-2 3m0 3v.1"/>',
  offline: '<path d="M7 17H6a4 4 0 0 1-1-8 7 7 0 0 1 13-1 5 5 0 0 1 1 9h-1"/><path d="m9 16 2 2 5-5"/>',
};
export const icon = (name, size = 19) =>
  '<svg aria-hidden="true" width="' +
  size +
  '" height="' +
  size +
  '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">' +
  (paths[name] || '') +
  '</svg>';
export const esc = (value) =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
export const media = (name) => './media/' + name;
export const pieceNames = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
const materialValues = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
export function materialRows(game, moves) {
  const captures = { w: {}, b: {} };
  for (const { color, captured } of moves) {
    if (captured) captures[color][captured] = (captures[color][captured] || 0) + 1;
  }
  let whiteLead = 0;
  for (const piece of game.board().flat()) {
    if (piece) whiteLead += materialValues[piece.type] * (piece.color === 'w' ? 1 : -1);
  }
  const rows = {};
  for (const color of ['w', 'b']) {
    const lead = color === 'w' ? whiteLead : -whiteLead;
    const score = lead > 0 ? '+' + lead : lead < 0 ? '−' + Math.abs(lead) : '0';
    const names = [];
    const icons = [];
    for (const type of Object.keys(materialValues)) {
      const count = captures[color][type];
      if (!count) continue;
      names.push(count + ' ' + pieceNames[type] + (count > 1 ? 's' : ''));
      icons.push('<span class="capture-group">' + pixelPiece({ type, color: color === 'w' ? 'b' : 'w' }) +
        (count > 1 ? '<span>×' + count + '</span>' : '') + '</span>');
    }
    const label = (color === 'w' ? 'White' : 'Black') + ' captured ' + (names.join(', ') || 'no pieces') +
      '. Material ' + score + '.';
    rows[color] = '<span class="material-row" role="img" aria-label="' + label + '" title="' + label + '">' +
      icons.join('') + '<span class="material-score">' + score + ' pt' + (Math.abs(lead) === 1 ? '' : 's') + '</span></span>';
  }
  return rows;
}
export function boardHtml(
  game,
  orientation = 'w',
  { selected = '', hints = [], legal = [], last = [], interactive = false, diagram = false } = {},
) {
  const files = (orientation === 'w' ? 'abcdefgh' : 'hgfedcba').split('');
  const ranks = orientation === 'w' ? [8, 7, 6, 5, 4, 3, 2, 1] : [1, 2, 3, 4, 5, 6, 7, 8];
  const origin = new Set(hints.map((h) => h.from));
  const dest = new Set(hints.filter((h) => !selected || h.from === selected).map((h) => h.to));
  return (
    '<div class="board-frame' +
    (diagram ? ' diagram' : '') +
    '"><div class="rank-labels">' +
    ranks.map((n) => '<span>' + n + '</span>').join('') +
    '</div><div class="squares" aria-label="Chessboard">' +
    ranks
      .flatMap((rank) =>
        files.map((file) => {
          const square = file + rank,
            piece = game.get(square),
            dark = (file.charCodeAt(0) - 97 + rank) % 2 === 1;
          const classes = [
            'square',
            dark ? 'dark' : 'light',
            selected === square ? 'selected' : '',
            origin.has(square) ? 'hint-from' : '',
            dest.has(square) ? 'hint-to' : '',
            legal.includes(square) ? 'legal' : '',
            last.includes(square) ? 'last' : '',
            square === last[0] ? 'last-from' : '',
          ].join(' ');
          const label =
            square +
              (piece ? ', ' + (piece.color === 'w' ? 'white ' : 'black ') + pieceNames[piece.type] : '') +
            (square === last[0] ? ', last move started here' : '') +
            (origin.has(square) ? ', suggested piece' : '') +
            (dest.has(square) ? ', suggested destination' : '');
          const tag = interactive ? 'button' : 'div';
          return (
            '<' +
            tag +
            ' class="' +
            classes +
            '" data-square="' +
            square +
            '" ' +
            (interactive ? 'aria-label="' + label + '"' : '') +
            '>' +
            (piece
              ? diagram
                ? '<img draggable="false" alt="' +
                  label +
                  '" src="' +
                  media('pieces/' + piece.color + piece.type.toUpperCase() + '.png') +
                  '">'
                : pixelPiece(piece)
              : '') +
            (dest.has(square) || legal.includes(square) ? '<i></i>' : '') +
            '</' +
            tag +
            '>'
          );
        }),
      )
      .join('') +
    '</div><div class="file-labels">' +
    files.map((file) => '<span>' + file + '</span>').join('') +
    '</div></div>'
  );
}
export function diagram(fen, orientation, last = []) {
  return boardHtml(new Chess(fen), orientation, { diagram: true, last });
}
export function animateMove(move, orientation) {
  if (!move || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const element = document.querySelector('#live-board [data-square="' + move.to + '"] .piece');
  if (!element) return;
  const direction = orientation === 'w' ? 1 : -1;
  const dx = (move.from.charCodeAt(0) - move.to.charCodeAt(0)) * direction;
  const dy = (Number(move.to[1]) - Number(move.from[1])) * direction;
  const size = element.parentElement.getBoundingClientRect().width;
  element.animate(
    [
      { transform: 'translate(' + dx * size + 'px,' + dy * size + 'px)' },
      { transform: 'translate(0,0)' },
    ],
    { duration: 180, easing: 'ease-out' },
  );
}
export const button = (action, label, style = 'secondary', symbol = '') =>
  '<button type="button" class="' +
  style +
  '" data-act="' +
  action +
  '">' +
  (symbol ? icon(symbol) : '') +
  label +
  '</button>';
export const choice = (value, label, selected) =>
  '<option value="' + esc(value) + '" ' + (selected ? 'selected' : '') + '>' + esc(label) + '</option>';
export const timeText = (ms) => {
  const s = Math.floor(ms / 100) / 10;
  return Math.floor(s / 60) + ':' + (s % 60).toFixed(1).padStart(4, '0');
};
