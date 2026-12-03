// What to do next, once a line is finished. Keyed lesson:role:branch.
// One short line each, written for the position where that line ends.
export const linePlans = {
  'italian:opening:piano': 'If Black takes on d4, retake with the c-pawn, then castle.',
  'italian:opening:two-knights': 'Play c3 and Re1, then aim for d4.',
  'italian:opening:hungarian': 'You own the center. Castle next, then develop with Nc3.',
  'italian:counter:quiet': 'Castle next, and keep e5 well defended.',
  'italian:counter:knight-attack': 'Expect Bb5+. Block with c6, then develop quickly.',

  'london:opening:quiet': 'Develop with Bd3 and Nbd2, then castle.',
  'london:opening:break': 'Next Ngf3 and Bd3, then castle. Keep d4 solid.',
  'london:opening:mirror': 'Play Qb3 to hit b7, then develop and castle.',
  'london:counter:c3': 'Next e6, then Bd6 to challenge the f4 bishop.',
  'london:counter:nf3': 'Your queen hits b2. Develop with e6 and keep the pressure.',

  'caro:opening:advance': 'Next c5 to hit d4, then Nc6 and Qb6.',
  'caro:opening:exchange': 'Develop with Nf6 and Bg4, then castle.',
  'caro:opening:classical': 'Expect Ng3. Drop the bishop to g6, then develop.',
  'caro:counter:bishop': 'Castle, then c3 to keep d4 strong.',
  'caro:counter:c5': 'Develop fast and keep the e5 pawn safe.',

  'sicilian:opening:open': 'Expect Nc3. Then develop and castle. The c-file is yours.',
  'sicilian:opening:alapin': 'When White retakes on d4, hit e5 with d6 or Nc6.',
  'sicilian:opening:closed': 'Next d6 and e6, then Nge7 and castle.',
  'sicilian:counter:nf6': 'If Black takes on d4, retake with the c-pawn and develop.',
  'sicilian:counter:d5': 'Develop with Nf3 and Be3, then castle.',

  'fried-liver:opening:sacrifice': 'Pile up on the pinned d5 knight, then open lines with d4.',
  'fried-liver:opening:sidestep': 'You’re a pawn up. Castle soon and expect e4 to chase your knight.',
  'fried-liver:counter:bishop-check': 'You’re ahead in development. Use h6 and e4 to chase the g5 knight.',
  'fried-liver:counter:bishop-d3': 'Material is even. Develop, castle, and watch f7.',

  'colle:opening:knight': 'Next Nbd2, then aim for e4 or Ne5.',
  'colle:opening:bishop': 'Next Nbd2 and Ne5. Then think about f4.',
  'colle:counter:castle': 'Castle next, then play b6 and Bb7.',
  'colle:counter:bishop': 'Castle, then play b6 and Bb7 to fight for e4.',

  'scotch:opening:classical': 'Develop with Bc4 or Be2, then castle.',
  'scotch:opening:schmidt': 'After the knight moves, Qe2 and c4 keep the pressure.',
  'scotch:counter:be3': 'Castle next. Then look for d5 to open the center.',
  'scotch:counter:exchange': 'Develop with Be6 and Ne7, then castle.',

  'queens-gambit:opening:declined': 'Next e3 and Nf3, then Bd3 and castle.',
  'queens-gambit:opening:accepted': 'Castle, then aim for e4 to open the center.',
  'queens-gambit:opening:slav': 'Next e3, then Bd3 and castle.',
  'queens-gambit:counter:pin': 'Castle next, then Nbd7 and c6 for a solid center.',
  'queens-gambit:counter:exchange': 'Next Be7 and castle, then Nbd7 and Re8.',

  'queens-gambit-declined:opening:pin': 'Castle next, then Nbd7 and c6 for a solid center.',
  'queens-gambit-declined:opening:exchange': 'Next Be7 and castle, then Nbd7 and Re8.',
  'queens-gambit-declined:counter:bishop': 'Next Bd3 and Qc2, then castle.',
  'queens-gambit-declined:counter:pawn': 'Next e3 and Bd3, then castle. Later push b4 and b5.',

  'ruy-lopez:opening:morphy': 'Expect b5. Drop the bishop to b3, then c3 and d4.',
  'ruy-lopez:opening:berlin': 'Castle next, then build up for d4.',
  'ruy-lopez:opening:steinitz': 'Castle next. Keep pressure on e5 with Re1.',
  'ruy-lopez:counter:retreat': 'Next b5 and d6, then castle.',
  'ruy-lopez:counter:exchange': 'Your bishops are strong. Develop with Be6 and Bd6, then castle.',

  'english:opening:symmetry': 'Next Nf3 and castle, then a3 and b4.',
  'english:opening:reversed': 'After Nxd5, finish with Bg2, Nf3 and castle.',
  'english:opening:knights': 'This is now a Queen’s Gambit. Next Bg5, then e3.',
  'english:counter:nc3': 'Next e6 and Nge7, then castle.',
  'english:counter:nf3': 'Next g6 or e6, then castle. Watch out for Nb5.',

  'vienna:opening:falkbeer': 'Black must guard f7. Keep pressing with Bb3 and Nb5.',
  'vienna:opening:max-lange': 'Next f4 or Nf3, then castle.',
  'vienna:counter:gambit': 'Develop fast with Be7 and castle. Your e4 knight is strong.',
  'vienna:counter:bishop': 'Next Nc6, then g6 to kick the queen.',

  'french:opening:advance': 'Next Qb6 to pile on d4, then Bd7.',
  'french:opening:exchange': 'Next Ne7 and castle. Mirror White’s setup.',
  'french:opening:classical': 'Next c5 to hit d4, then Nc6.',
  'french:counter:queen': 'Next b4 to gain space, then Bd3 and castle.',
  'french:counter:bishop': 'Castle next, and keep d4 protected.',

  'scandinavian:opening:queen': 'Next Bf5, then c6 and e6.',
  'scandinavian:opening:center': 'Castle long next to pile on d4.',
  'scandinavian:counter:qa5': 'Next Bc4 and Bd2, then castle.',
  'scandinavian:counter:qd8': 'Next Bc4 and castle. You’re ahead in space.',
  'scandinavian:counter:qd6': 'Next Bc4 or Be2, then castle. Watch for Nb5.',

  'kings-indian:opening:classical': 'If White plays d5, prepare f5 with Ne8 or Nfd7.',
  'kings-indian:opening:saemisch': 'If White plays d5, play e6 to open lines.',
  'kings-indian:opening:four-pawns': 'If White plays d5, play e6 and open the center.',
  'kings-indian:counter:e5': 'The knight must move. Then attack on the queenside with c5.',
  'kings-indian:counter:c5': 'Next Re1, then decide on the d5 tension.',

  'slav:opening:exchange': 'Next Bf5 and e6, then castle.',
  'slav:opening:main': 'Next e6 and Bb4, then castle.',
  'slav:opening:slow': 'Next Nbd7 and Bd6, then castle.',
  'slav:counter:knight': 'Next Nf3 and Bd3, then castle and aim for Rc1.',
  'slav:counter:bishop': 'Next Qb3 to hit b7, then Nf3 and castle.',

  'petrov:opening:classical': 'Next Bd6 or Be7, then castle.',
  'petrov:opening:modern': 'Next Nd7 or Nc6 to challenge e5, then castle.',
  'petrov:opening:three-knights': 'Castle next, then d6. Mirror White’s setup.',
  'petrov:counter:d5': 'Next O-O and c4 to hit the center.',
  'petrov:counter:bishop': 'Castle next, then Re1 to pressure the e4 knight.',

  'dutch:opening:fianchetto': 'Castle next, then d6 and aim for e5.',
  'dutch:opening:staunton': 'Next Bf5 and e6 to hold the extra pawn.',
  'dutch:opening:knight': 'Castle next, then d6 and look for Ne4.',
  'dutch:counter:nf6': 'Next f3 to win back the e4 pawn.',
  'dutch:counter:d5': 'After g6, Qxd5 wins back the pawn.',
};

export const linePlan = (lesson, role, branch) => (branch && linePlans[lesson.id + ':' + role + ':' + branch.id]) || '';
