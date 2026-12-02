// Pixel chess set from ChessAndrew.
const piecePaths = {
  p: 'M7 3h4v1h1v4h-1v1H7V8H6V4h1z M7 10h4v3h1v1h2v2H4v-2h2v-1h1z',
  r: 'M3 2h3v3h2V2h2v3h2V2h3v6h-2v5h1v1h1v2H3v-2h1v-1h1V8H3z',
  n: 'M8 2h5v2h1v2h1v8h1v2H3v-2h2v-2h2v-2h2V8H6v2H3V6h2V4h3z',
  b: 'M8 1h2v2h2v2h-2v2H8v2h2V7h3v3h-2v3h2v1h2v2H3v-2h2v-1h2v-3H5V5h1V3h2z',
  q: 'M1 3h2v3h2V2h2v4h1V0h2v6h1V2h2v4h2V3h2v4h-2v2h-2v2h-1v2h1v1h2v2H3v-2h2v-1h1v-2H5V9H3V7H1z',
  k: 'M8 0h2v2h3v2h-3v2H8V4H5V2h3z M4 7h10v2h-2v4h1v1h2v2H3v-2h2v-1h1V9H4z',
};
export function pixelPiece(piece) {
  return `<svg class="piece ${piece.color === 'w' ? 'white-piece' : 'black-piece'}" viewBox="0 0 18 18" shape-rendering="crispEdges" aria-hidden="true"><path d="${piecePaths[piece.type]}"/>${piece.type === 'n' ? '<path class="piece-eye" d="M10 4h1v1h-1z"/>' : ''}${piece.type === 'q' ? '<path class="piece-detail" d="M5 8h8v1H5z M8 10h2v2H8z"/>' : ''}<path class="piece-detail" d="M5 14h8v1H5z"/></svg>`;
}
