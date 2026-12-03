import { lineData, positionKey } from './training.js';

// Bonus trap lines. Milo plays a common mistake and you punish it, or you learn the safe reply to a trap.
// Traps don't count toward finishing an opening. They live on each opening's page and in Jimmy's tips.
// Keyed lesson:role, like line plans. `at` is the move after which Jimmy gives `tip` in a free game.
export const traps = {
  'italian:opening': [{
    id: 'trap-shilling',
    miniName: 'Don’t grab e5',
    name: 'Blackburne Shilling Gambit',
    moves: 'e4 e5 Nf3 Nc6 Bc4 Nd4 Nxd4 exd4 O-O',
    at: 6,
    tip: 'Don’t take e5. Qg5 hits g2. Trade knights instead.',
    notes: {
      'e4 e5 Nf3 Nc6 Bc4 Nd4 Nxd4': 'Trade the knight. Nxe5 looks free, but Qg5 wins.',
    },
    why: 'Castle. Black’s early knight jump gained nothing.',
  }],
  'italian:counter': [{
    id: 'trap-scholar',
    miniName: 'Stop Scholar’s mate',
    name: 'Scholar’s Mate',
    moves: 'e4 e5 Bc4 Nc6 Qh5 g6 Qf3 Nf6',
    at: 5,
    tip: 'Watch f7! Block the queen with g6.',
    notes: {
      'e4 e5 Bc4 Nc6': 'Develop and defend e5.',
      'e4 e5 Bc4 Nc6 Qh5 g6': 'Block the queen. Nf6 now would allow Qxf7 mate.',
    },
    why: 'Shield f7 for good. Now the early queen gets chased.',
  }],
  'caro:opening': [{
    id: 'trap-smothered',
    miniName: 'Dodge the Nd6 mate',
    name: 'Smothered mate on d6',
    moves: 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nd7 Qe2 Ndf6',
    at: 9,
    tip: 'Careful: Ngf6 allows Nd6 mate. Play Ndf6.',
    notes: {
      'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nd7': 'Prepare a knight on f6 to challenge e4.',
    },
    why: 'Use the d7 knight. After Ngf6, Nd6 would be mate.',
  }],
  'queens-gambit-declined:opening': [{
    id: 'trap-elephant',
    miniName: 'Elephant trap',
    name: 'Elephant Trap',
    moves: 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Nbd7 cxd5 exd5 Nxd5 Nxd5 Bxd8 Bb4+ Qd2 Bxd2+ Kxd2 Kxd8',
    at: 11,
    tip: 'That knight grab is a trap. Take it: Nxd5!',
    notes: {
      'd4 d5 c4 e6 Nc3 Nf6 Bg5 Nbd7': 'Nbd7 looks like it drops d5. It sets a trap.',
      'd4 d5 c4 e6 Nc3 Nf6 Bg5 Nbd7 cxd5 exd5 Nxd5 Nxd5': 'Take the knight! Your queen hangs, but you hit back.',
      'd4 d5 c4 e6 Nc3 Nf6 Bg5 Nbd7 cxd5 exd5 Nxd5 Nxd5 Bxd8 Bb4+': 'Check first. White must block with the queen.',
      'd4 d5 c4 e6 Nc3 Nf6 Bg5 Nbd7 cxd5 exd5 Nxd5 Nxd5 Bxd8 Bb4+ Qd2 Bxd2+': 'Take the queen with check.',
    },
    why: 'Win back your queen. You’re a knight up.',
  }],
  'petrov:counter': [{
    id: 'trap-copycat',
    miniName: 'Punish the copycat',
    name: 'Copycat trap',
    moves: 'e4 e5 Nf3 Nf6 Nxe5 Nxe4 Qe2 Nf6 Nc6+',
    at: 8,
    tip: 'Nc6+ is a discovered check. It wins the queen.',
    notes: {
      'e4 e5 Nf3 Nf6 Nxe5 Nxe4 Qe2': 'Hit the e4 knight and line up on the black king.',
    },
    why: 'Discovered check! Your knight also hits the queen on d8.',
  }],
  'london:opening': [{
    id: 'trap-englund',
    miniName: 'Sidestep the Englund',
    name: 'Englund Gambit trap',
    moves: 'd4 e5 dxe5 Nc6 Nf3 Qe7 Nc3',
    at: 6,
    tip: 'Not Bf4 yet: Qb4+ wins b2. Play Nc3.',
    notes: {
      'd4 e5 dxe5': 'Take the pawn Black offers.',
      'd4 e5 dxe5 Nc6 Nf3': 'Defend the pawn on e5.',
    },
    why: 'Develop first. Bf4 now walks into Qb4+ and Qxb2.',
  }],
};

for (const list of Object.values(traps)) for (const trap of list) trap.trap = true;
export const trapLines = (lesson, role) => traps[lesson.id + ':' + role] || [];

// The trap whose mistake is on the board right now, with the player to answer it.
const cues = new Map();
for (const list of Object.values(traps))
  for (const trap of list) cues.set(lineData(trap.moves)[trap.at - 1].after, trap);
export function trapOnBoard(game, player) {
  return game.turn() === player ? cues.get(positionKey(game)) || null : null;
}
