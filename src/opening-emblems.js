// Each pair is the opening followed by its taught counter. The center designs
// use the same 24-unit drawing area so they stay legible on the board and in print.
const catalogs = {
  italian: [
    ['A bishop sights the king’s weak point.', 'M3 20V9l9-6 9 6v11M2 20h20M8 20v-6a4 4 0 0 1 8 0v6M6 9h12'],
    ['Two knights race to meet the bishop.', 'M3 18h7l-1-3 1-6-4-4v4l-4 5 2 1 3-2M13 18h7l-1-3 1-6-4-4v4l-4 5 2 1 3-2M2 21h19'],
  ],
  london: [
    ['Let the bishop out before the gates close.', 'M7 21V8h10v13M5 8l7-6 7 6zM12 10v3h3M5 21h14M10 21v-4h4v4'],
    ['Strike at the foot of the pawn chain.', 'M3 19h7v-4h5v-4h6M3 5l8 8m-1-5 1 5-5-1'],
  ],
  caro: [
    ['A firm center with a door for the bishop.', 'M3 20V8h4V5h4v3h3V5h4v3h3v12H3zM10 20v-6a2 2 0 0 1 4 0v6'],
    ['Take space and deny the knight its post.', 'M5 20v-7l7-8 7 8v7M9 20v-6l3-4 3 4v6'],
  ],
  sicilian: [
    ['A flank pawn picks a fight in the center.', 'M2 19l6-10 3 4 3-9 8 15zM6 13l2 1 2-2m2-2 2 2 2-3'],
    ['Give the d-pawn a running start.', 'M3 20h18M5 17v-6l3-3 3 3v6M14 17V7l3-4 3 4v10'],
  ],
  'fried-liver': [
    ['A knight draws the king into the open.', 'M11 21c-6 0-9-6-5-12l2 3c0-4 4-6 4-10 5 3 4 8 5 10l2-3c5 8-1 12-8 12zM10 18l2-5 2 4'],
    ['Chase away the knight’s bishop escort.', 'M3 18h5l4-6-4-6H3m8 12h4l5-6-5-6h-4'],
  ],
  colle: [
    ['Two bishops line up on the kingside.', 'M2 20l4-7 4 7zM4 11l3-6 3 6-3 3zM13 19l4-7 4 7zM15 10l3-7 3 7-3 3z'],
    ['Open the c-file before the bishops settle.', 'M3 19h6V5H3m18 0h-6v14h6M12 4v5m0 4v6'],
  ],
  scotch: [
    ['Clear the center for a knight.', 'M3 15l6-8 4 5 3-7 5 10M3 19h18M8 11l2 2 2-2'],
    ['Bring the bishop to bear on the central knight.', 'M3 5c8 0 15 7 16 15L3 5zm0 0 4 11 12 4M4 20 18 6m-4 0h4v4'],
  ],
  'queens-gambit': [
    ['Offer a wing pawn for the center.', 'M3 7l5 4 4-7 4 7 5-4-3 10H6zM6 20h12'],
  ],
  'queens-gambit-declined': [
    ['Hold the center with a pawn beside it.', 'M3 20h18M5 17v-5h5v5m4 0v-5h5v5M4 11l3-5 4 5m2 0 4-5 3 5'],
    ['Trade on d5 and turn to the c-file.', 'M5 20V6m-3 3 3-4 3 4m2 8 9-9m-5 0h5v5M10 21h11'],
  ],
  'ruy-lopez': [
    ['Challenge the knight guarding the center.', 'M5 19 19 5M5 7l4 1-1 4-4-1zM12 16l4-4 4 4-4 4z'],
    ['Ask the bishop where it wants to stand.', 'M3 18l7-7 3 3L6 21zM10 11l5-7 5-1-1 5-6 6M16 7l1-1'],
  ],
  english: [
    ['Claim the center from the wing.', 'M3 16c7 0 10-10 18-12-1 7-5 13-15 14M4 21l12-12M9 16l6-1'],
    ['Mirror the flank pawn and match its reach.', 'M12 3v18M3 7l6 5-6 5zm18 0-6 5 6 5z'],
  ],
  vienna: [
    ['One knight out, the f-pawn free.', 'M5 19h14l-1-4 1-6-7-6v4L8 6l1 3-5 5 3 2 5-4M5 21h14'],
    ['Test the center before the attack grows.', 'M5 20V6l7-3 7 3v14M9 20V9l3-2 3 2v11M3 20h18'],
  ],
  french: [
    ['Undermine the base of the pawn chain.', 'M12 21V4m0-2-3 5 3 6 3-6zM11 15C5 6 1 10 5 14l4 2m4-1c6-9 10-5 6-1l-4 2M7 18h10'],
    ['Hold the front pawn by supporting its base.', 'M2 20h6v-5h5v-5h6V5h3M3 15l3-3m3-2 3-3m3-2 3-3'],
  ],
  scandinavian: [
    ['The queen steps out to reclaim a pawn.', 'M2 14q10 5 20-1l-5 7H8zM12 14V3l7 9h-7M9 5l-4 6h4z'],
    ['Develop a knight while chasing the queen.', 'M3 17h9V9h7m-4-4 5 4-5 4M3 21h12'],
  ],
  'kings-indian': [
    ['Let the center grow, then strike at it.', 'M3 20h18M5 17v-5h14v5M7 11c0-4 5-5 5-9 0 4 5 5 5 9M12 15v2'],
    ['Castle behind a broad pawn center.', 'M3 17V9h4V6h3v3h4V6h3v3h4v8zM3 20h18M7 13h2m6 0h2'],
  ],
  slav: [
    ['Support the d-pawn and free the light bishop.', 'M3 19h18M5 16l7-12 7 12zM9 16l3-5 3 5'],
    ['Trade central pawns and free the bishops.', 'M3 8h15l-4-4m7 12H6l4 4M18 8l-4 4M6 16l4-4'],
  ],
  pirc: [
    ['Invite a big center, then chip away.', 'M3 20l7-16 4 8 3-4 5 12zM7 11l3 2 2-3'],
    ['Three pawns lay claim to the center.', 'M4 20V9m-2 2 2-4 2 4m6 9V5m-3 2 3-5 3 5m5 13V9m-2 2 2-4 2 4'],
  ],
  'kings-gambit': [
    ['Offer the f-pawn to open the king’s file.', 'M12 2v6M9 5h6M5 10l4 2 3-4 3 4 4-2-2 7H7zM7 20h10'],
    ['Take the offered pawn and challenge the center.', 'M3 17l4-3 4 2 7-4 3 2-9 7-8-1M9 11l1-3a3 3 0 1 1 4 0l1 3z'],
  ],
  catalan: [
    ['A long diagonal gives the bishop reach.', 'M3 20 20 3M4 11V4h7M13 20h7v-7M8 16l-4-1m4 1 1 4'],
    ['Take on c4 and develop while White recovers.', 'M3 20V5l7-2v15zM11 5h9v15h-9M6 12h1'],
  ],
  petrov: [
    ['Answer a knight threat with a knight threat.', 'M3 7h6l3 5 3-5h6M3 17h6l3-5 3 5h6M6 4 3 7l3 3m12 4 3 3-3 3'],
    ['Drive the knight from its central post.', 'M3 20l8-8m-2-3 6 6M11 12l4-8 6-2-2 6-8 4zM4 16l4 4'],
  ],
  dutch: [
    ['The f-pawn stakes a claim on e4.', 'M9 20l1-7h4l1 7M6 20h12M12 11 4 7l2-3 6 7zm0 0 4-9 3 2-7 7zm0 0 9 3-2 3-7-6zm0 0-7 6-2-3z'],
    ['Give a pawn to open lines toward the king.', 'M4 20l5-7-5-2 14-9-5 9 6 1z'],
  ],
};

const kinds = {
  attack: ['Attacking opening', 'M5 19 17 7M12 6h6v6M5 13l6 6'],
  defense: ['Defensive opening', 'M12 3 20 6v5q0 6-8 10-8-4-8-10V6z'],
  counter: ['Counter', 'M9 4 3 10l6 6M4 10h10q6 0 6 7v2'],
};

export function openingIdentity(lesson, role = 'opening') {
  const counter = role === 'counter';
  const [tagline, motif] = counter && lesson.counterOpeningId
    ? catalogs[lesson.counterOpeningId][0] : catalogs[lesson.id][counter ? 1 : 0];
  const kind = counter ? 'counter' : lesson.color === 'w' ? 'attack' : 'defense';
  const [label, mark] = kinds[kind];
  const emblem = '<svg class="opening-emblem ' + kind + '" viewBox="0 0 44 44" role="img" aria-label="' +
    label + '"><title>' + label + '</title><path class="emblem-frame" d="M6 2h25l5 5v24l-5 5H6l-4-4V6z"/>' +
    '<g class="emblem-lines" transform="translate(6 6)"><path d="' + motif + '"/></g>' +
    '<rect class="emblem-mark" x="25" y="25" width="18" height="18" rx="4"/>' +
    '<path class="emblem-sign" transform="translate(26 26) scale(.66)" d="' + mark + '"/></svg>';
  return { name: counter ? lesson.counter : lesson.name, tagline, emblem };
}
