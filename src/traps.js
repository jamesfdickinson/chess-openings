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
      'd4 d5 c4 e6 Nc3 Nf6 Bg5 Nbd7 cxd5 exd5': 'Retake. Now d5 looks loose. That’s the bait.',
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
  'sicilian:opening': [{
    id: 'trap-siberian',
    miniName: 'Siberian trap',
    name: 'Siberian Trap',
    moves: 'e4 c5 d4 cxd4 c3 dxc3 Nxc3 Nc6 Nf3 e6 Bc4 Qc7 O-O Nf6 Qe2 Ng4 h3 Nd4 Nxd4 Qh2#',
    at: 17,
    tip: 'Nd4! It hits the queen, and Qh2 is mate.',
    notes: {
      'e4 c5 d4 cxd4 c3 dxc3': 'Take the gambit pawn.',
      'e4 c5 d4 cxd4 c3 dxc3 Nxc3 Nc6 Nf3 e6 Bc4 Qc7': 'Your queen eyes the diagonal down to h2.',
      'e4 c5 d4 cxd4 c3 dxc3 Nxc3 Nc6 Nf3 e6 Bc4 Qc7 O-O Nf6 Qe2 Ng4': 'Aim the knight at h2 too.',
      'e4 c5 d4 cxd4 c3 dxc3 Nxc3 Nc6 Nf3 e6 Bc4 Qc7 O-O Nf6 Qe2 Ng4 h3 Nd4': 'Hit the queen. If Nxd4, Qh2 is mate.',
    },
    why: 'Checkmate! The knight on g4 guards h2.',
  }],
  'fried-liver:counter': [{
    id: 'trap-rb8',
    miniName: 'Don’t take the bishop',
    name: 'Two Knights, 8.Qf3',
    moves: 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Na5 Bb5+ c6 dxc6 bxc6 Qf3 Rb8',
    at: 15,
    tip: 'Don’t take the bishop: Qxa8 wins the rook. Play Rb8.',
    notes: {
      'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Na5 Bb5+ c6 dxc6 bxc6': 'Retake. Now the b5 bishop is attacked.',
    },
    why: 'Save the rook first. The bishop on b5 is still attacked.',
  }],
  'ruy-lopez:counter': [{
    id: 'trap-noahs-ark',
    miniName: 'Noah’s Ark',
    name: 'Noah’s Ark Trap',
    moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 d6 d4 b5 Bb3 Nxd4 Nxd4 exd4 Qxd4 c5 Qd5 Be6 Qc6+ Bd7 Qd5 c4',
    at: 15,
    tip: 'Qxd4 walks into Noah’s Ark. Play c5, then c4.',
    notes: {
      'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 d6 d4 b5': 'Kick the bishop back to b3.',
      'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 d6 d4 b5 Bb3 Nxd4': 'Trade on d4. This sets the trap.',
      'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 d6 d4 b5 Bb3 Nxd4 Nxd4 exd4 Qxd4 c5': 'Hit the queen with the c-pawn.',
      'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 d6 d4 b5 Bb3 Nxd4 Nxd4 exd4 Qxd4 c5 Qd5 Be6': 'Chase the queen again.',
      'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 d6 d4 b5 Bb3 Nxd4 Nxd4 exd4 Qxd4 c5 Qd5 Be6 Qc6+ Bd7': 'Block, and keep hitting the queen.',
    },
    why: 'c4 traps the bishop on b3. It has no way out.',
  }],
  'vienna:opening': [{
    id: 'trap-f7-mate',
    miniName: 'Mate on f7',
    name: 'Vienna, 4.Qh5',
    moves: 'e4 e5 Nc3 Nf6 Bc4 Nxe4 Qh5 Nf6 Qxf7#',
    at: 8,
    tip: 'Qxf7 is mate!',
    notes: {
      'e4 e5 Nc3 Nf6 Bc4 Nxe4 Qh5': 'Threat: Qxf7 mate. Black must guard f7.',
    },
    why: 'Checkmate! The bishop on c4 guards f7.',
  }],
  'french:opening': [{
    id: 'trap-milner-barry',
    miniName: 'Don’t grab d4',
    name: 'Advance French, 6.Bd3',
    moves: 'e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6 Bd3 cxd4 cxd4 Bd7',
    at: 13,
    tip: 'Not Nxd4: Bb5+ uncovers your queen. Play Bd7.',
    notes: {
      'e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6 Bd3 cxd4': 'Trade pawns first.',
    },
    why: 'Bd7 stops Bb5+. Now d4 is a real target.',
  }],
  'queens-gambit:opening': [{
    id: 'trap-qga-b5',
    miniName: 'Punish …b5',
    name: 'Queen’s Gambit Accepted, 3…b5',
    moves: 'd4 d5 c4 dxc4 e3 b5 a4 c6 axb5 cxb5 Qf3',
    at: 6,
    tip: 'Holding the pawn with b5 fails. Play a4.',
    notes: {
      'd4 d5 c4 dxc4 e3 b5 a4': 'Hit the b5 pawn.',
      'd4 d5 c4 dxc4 e3 b5 a4 c6 axb5': 'Take. After cxb5 the long diagonal opens.',
    },
    why: 'Qf3 hits the rook on a8. Black loses material.',
  }],
  'dutch:counter': [{
    id: 'trap-bg6-mate',
    miniName: 'Mate on g6',
    name: 'Dutch, 2.Bg5',
    moves: 'd4 f5 Bg5 h6 Bh4 g5 Bg3 f4 e3 h5 Bd3 Rh6 Qxh5+ Rxh5 Bg6#',
    at: 12,
    tip: 'Qxh5+! If the rook takes, Bg6 is mate.',
    notes: {
      'd4 f5 Bg5': 'Develop and hit the e7 pawn.',
      'd4 f5 Bg5 h6 Bh4 g5 Bg3': 'Keep the bishop on its diagonal.',
      'd4 f5 Bg5 h6 Bh4 g5 Bg3 f4 e3': 'Hit the f4 pawn.',
      'd4 f5 Bg5 h6 Bh4 g5 Bg3 f4 e3 h5 Bd3': 'Aim at g6 and the open king.',
      'd4 f5 Bg5 h6 Bh4 g5 Bg3 f4 e3 h5 Bd3 Rh6 Qxh5+': 'Give the queen. If Rxh5, Bg6 is mate.',
    },
    why: 'Checkmate! The king is boxed in by its own pawns.',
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
