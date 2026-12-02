import { other } from './training.js';

export function continuationPlan({ game, player, lesson, role, branch }) {
  if (game.turn() !== player || game.isGameOver()) return '';
  if (game.isCheck()) return 'Your king is in check. Look for a safe capture, a block, or a king move before returning to your plan.';
  if (lesson.id === 'queens-gambit' && role === 'opening' && branch?.id === 'accepted') {
    const bishop = game.get('c4');
    if (bishop?.color === player && bishop.type === 'b' && game.isAttacked('c4', 'b')) {
      return 'Black is attacking your bishop on c4. Look for a safe square or a favorable trade, then turn back to developing your queenside.';
    }
    const legal = game.moves();
    const knight = game.get('b1');
    if (legal.includes('O-O') && legal.includes('Nc3') && knight?.type === 'n' && knight.color === player) {
      return 'Castle kingside (O-O) to get your king safe. Then look for Nc3. From c3 your knight supports the e4 pawn push, which can open a diagonal for your c1 bishop.';
    }
    return 'Keep d4 defended and bring your queenside pieces out. Look for a safe e4 push to gain space in the center.';
  }
  return lesson.followUp[role];
}

// Identify specific features of the player's position while the opening is being played.
function benefitsOnBoard(game, player) {
  const white = player === 'w';
  const home = white ? '1' : '8';
  const shield = white ? '2' : '7';
  const space = white ? '4' : '5';
  const beyond = white ? '5' : '4';
  function owns(square, type) {
    const piece = game.get(square);
    return piece?.color === player && piece.type === type;
  }
  const benefits = [];
  for (const [kingFile, files] of [['g', 'fgh'], ['c', 'bcd']]) {
    if (owns(kingFile + home, 'k') && [...files].every(file => owns(file + shield, 'p'))) {
      benefits.push('Your king on ' + kingFile + home + ' still has its three-pawn shield from the opening.');
    }
  }
  if (owns('c' + space, 'p')) {
    benefits.push('Your opening still gives you queenside space. Your c-pawn covers b' + beyond + ' and d' + beyond + '.');
  }
  if (owns('d' + space, 'p') && owns('e' + space, 'p')) {
    benefits.push('Those two center pawns from your opening still give your pieces room to move.');
  }
  const supportRank = white ? '3' : '6';
  for (const file of ['c', 'e']) {
    if (owns('d' + space, 'p') && owns(file + supportRank, 'p')) {
      benefits.push('Your opening center is holding up. The pawn on ' + file + supportRank + ' still backs up d' + space + '.');
    }
  }
  const target = white ? 'f7' : 'f2';
  const pawn = game.get(target);
  if (pawn?.color === other(player) && pawn.type === 'p' &&
      game.attackers(target, player).some(square => owns(square, 'b'))) {
    benefits.push('Your opening bishop still puts pressure on their ' + target + ' pawn.');
  }
  return benefits;
}

export function laterOpeningBenefit(session, move, opening) {
  if (!opening || session.versusOpening || session.benefitRemark || move.color === session.player) return;
  const { game, player } = session;
  const turn = game.moveNumber();
  const inOpening = turn <= 11;
  if (!session.openingBenefits || session.openingBenefits.opening !== opening.id) {
    if (!inOpening) return;
    session.openingBenefits = { opening: opening.id, firstSeen: new Map() };
  }
  const { firstSeen } = session.openingBenefits;
  if (!inOpening && !firstSeen.size) return;
  const current = benefitsOnBoard(game, player);
  for (const clue of firstSeen.keys()) {
    if (!current.includes(clue)) firstSeen.delete(clue);
  }
  if (inOpening) {
    for (const clue of current) {
      if (!firstSeen.has(clue)) firstSeen.set(clue, turn);
    }
    return;
  }
  const retained = current.filter(clue => firstSeen.has(clue) && turn - firstSeen.get(clue) >= 4);
  if (!retained.length || move.captured || game.isCheck() || game.isGameOver()) return;
  const underThreat = game.board().flat().some(piece =>
    piece?.color === player && !['p', 'k'].includes(piece.type) &&
    game.isAttacked(piece.square, other(player)) && !game.isAttacked(piece.square, player));
  if (underThreat) return;
  session.benefitRemark = retained[Math.floor(Math.random() * retained.length)];
  return session.benefitRemark;
}
