// Every caption the app can hand to coach.say(), for the voice coverage report (coverage.mjs).
//
// The app builds most captions at runtime from opening data, so scanning the source for string
// literals can't find them. This module rebuilds them from the same repertoire data as the app
// (src/repertoire.js) using copies of the app's caption templates. src/play.js and src/main.js
// need a DOM and Workers, so they are not imported here.
//
// Keep the TEMPLATES block below in step with the app when a spoken caption changes.
import { Chess } from 'chess.js';
import { lessons, practiceLessons } from '../src/repertoire.js';
import { pathUnits, describe, introText } from '../src/path.js';
import { branches } from '../src/training.js';
import { linePlans } from '../src/line-plans.js';
import { traps } from '../src/traps.js';

// ============================================================================================
// TEMPLATES: mirror the app's spoken caption strings. Source locations are noted per entry.
// ============================================================================================
const anyOf = list => list; // The app picks one at random; coverage needs every option.
export const TEMPLATES = {
  // src/play.js greetPlayer()
  greetOpening: lesson => 'Let’s play the ' + lesson.name + '.',
  greetCounter: lesson => 'You’re facing the ' + lesson.name + '. Choose your reply.',
  greetGuidedCounter: lesson => 'Let’s counter the ' + lesson.name + '. ' + (lesson.counterPrompt || 'Try the ' + lesson.counter + '.'),
  greetLines: anyOf([
    'Watch their setup. We’ll look for your counter.', 'Let’s see if you can spot their opening.',
    'Let’s play. Get your pieces working together.', 'Let’s get your opening in place.',
  ]),

  // src/training.js playedOpening() / openingAnnouncement()
  playedOpening: (lesson, plan) => 'You played ' + (lesson.id === 'petrov' ? lesson.name : 'the ' + lesson.name) + '. ' + plan,
  facingOpening: lesson => 'They’re playing the ' + lesson.name + '.',
  // Plans an announcement can carry: the strategy text or any listed strength.
  announcementPlans: lesson => [lesson.strengthNote, ...lesson.strengths].filter(Boolean),

  // src/strategy.js indexStrategies(): spoken by src/play.js explainStrategy() and src/free-play.js
  strategyTexts: lesson => [lesson.counterPlan, lesson.strengthNote || lesson.strengths[0]],

  // src/play.js giveGuidedReminder()
  reminderTexts: lesson => [
    lesson.strengths?.[0], ...(lesson.reminders || []), lesson.idea, ...lesson.opening.map(b => b.why),
    ...(lesson.counterLines || []).map(b => b.why), ...lesson.counterAdvice,
  ],

  // src/free-play.js counterGameReaction()
  compliments: anyOf(['Nicely played.', 'Good eye.', 'I like that one.']),

  // src/play.js updatePractice(): board reactions outside the taught line
  boardRemarks: anyOf(['Block, move, or take?', 'King tucked away. Look at the rook.', 'Hmm. Can you take back?']),

  // src/play.js completionRemark()
  completionGameOver: 'You’ve got the line. That’s game!',
  completionIntros: anyOf(['You’ve got it. Play on!', 'That’s the line. Keep playing.', 'Nicely played. Carry on!']),
  completionBenefits: [
    ...['d4', 'e4', 'd5', 'e5'].flatMap(square => [
      'Your knight has a central post on ' + square + '.',
      'Your ' + square + ' pawn gives you space in the center.',
    ]),
    ...['f7', 'f2'].map(target => 'Your bishop has an eye on ' + target + '.'),
  ],

  // src/play.js positionQuestion(): the prompt and the answer are spoken (the clue is not)
  questionItalianPrompt: 'Tap the black pawn your bishop on c4 attacks.',
  questionItalianAnswer: 'Yes! Your bishop on c4 puts pressure on f7.',
  questionDefenderPrompt: square => 'Tap a piece or pawn that protects your pawn on ' + square + '.',
  questionDefenderAnswer: square => 'Exactly. That defender could recapture on ' + square + '.',
  questionDefenderSquares: ['e4', 'd4', 'e5', 'd5'],
  questionLastMovePrompt: 'Which square did your last move land on? Tap it on the board.',
  questionLastMoveAnswer: (square, reason) => 'Yes, ' + square + '. ' + reason,

  // src/opening-benefit.js benefitsOnBoard(), spoken via laterOpeningBenefit()
  laterBenefits: ['w', 'b'].flatMap(color => {
    const white = color === 'w';
    const [home, space, beyond, support, target] = white ? ['1', '4', '5', '3', 'f7'] : ['8', '5', '4', '6', 'f2'];
    return [
      ...['g', 'c'].map(file => 'Your king on ' + file + home + ' still has its three-pawn shield from the opening.'),
      'Your opening still gives you queenside space. Your c-pawn covers b' + beyond + ' and d' + beyond + '.',
      'Those two center pawns from your opening still give your pieces room to move.',
      ...['c', 'e'].map(file => 'Your opening center is holding up. The pawn on ' + file + support + ' still backs up d' + space + '.'),
      'Your opening bishop still puts pressure on their ' + target + ' pawn.',
    ];
  }),

  // src/play.js guess(): recognition quiz feedback with each clue (src/storage.js nextRecognitionClue)
  recognition: (lesson, correct, clue) => (correct ? 'Correct! ' : 'Not quite. ') + 'That’s the ' + lesson.name + '. ' + clue,

  // src/play.js playSquare() and src/main.js memoryPanel(): strict lessons.
  strictLessons: anyOf([
    'Not the line. Try again.',
    'Here it is. Play the highlighted move.',
    'From memory now. Milo plays his side of the line.',
  ]),
  // Jimmy's suggestion and opening intro come straight from src/path.js (describe, introText).
};
// ============================================================================================

// src/training.js moveReason() for the final move of a line (always the case for the question).
function finalMoveReason(lesson, branch) {
  const game = new Chess();
  const moves = branch.moves.split(/\s+/).filter(Boolean).map(san => game.move(san));
  const last = moves.at(-1);
  const prefix = moves.map(move => move.san).join(' ');
  return { square: last.to, reason: lesson.notes?.[prefix] || lesson.notes?.[last.san] || branch.why };
}

// Each caption with where it comes from: [{ text, source }]. Duplicates are removed.
export function captionEntries() {
  const T = TEMPLATES, out = new Map();
  const add = (source, text) => {
    if (typeof text === 'string' && text.trim() && !out.has(text)) out.set(text, { text, source });
  };
  for (const text of T.greetLines) add('greeting', text);
  for (const text of T.compliments) add('compliment', text);
  for (const text of T.boardRemarks) add('board remark', text);
  add('completion', T.completionGameOver);
  for (const intro of T.completionIntros) {
    add('completion', intro);
    for (const benefit of T.completionBenefits) add('completion', intro + ' ' + benefit);
  }
  add('question', T.questionItalianPrompt);
  add('question', T.questionItalianAnswer);
  for (const square of T.questionDefenderSquares) {
    add('question', T.questionDefenderPrompt(square));
    add('question', T.questionDefenderAnswer(square));
  }
  add('question', T.questionLastMovePrompt);
  for (const text of T.laterBenefits) add('opening benefit', text);

  for (const lesson of lessons) {
    const tag = kind => kind + ': ' + lesson.id;
    add(tag('greeting'), T.greetOpening(lesson));
    add(tag('greeting'), T.greetCounter(lesson));
    add(tag('greeting'), T.greetGuidedCounter(lesson));
    add(tag('announcement'), T.facingOpening(lesson));
    for (const plan of T.announcementPlans(lesson)) add(tag('announcement'), T.playedOpening(lesson, plan));
    for (const text of T.strategyTexts(lesson)) add(tag('strategy'), text);
    for (const text of T.reminderTexts(lesson)) add(tag('reminder'), text);
    for (const clue of lesson.recognitionClues) {
      add(tag('recognition'), T.recognition(lesson, true, clue));
      add(tag('recognition'), T.recognition(lesson, false, clue));
    }
    for (const branch of lesson.opening) {
      const { square, reason } = finalMoveReason(lesson, branch);
      add(tag('question'), T.questionLastMoveAnswer(square, reason));
    }
  }
  for (const line of T.strictLessons) add('strict', line);
  // src/main.js completePanel(): the plan on the line card (src/line-plans.js).
  for (const [key, plan] of Object.entries(linePlans)) add('plan: ' + key, plan);
  // src/traps.js: free-game tips, move notes, and the line card for each bonus trap.
  for (const [key, list] of Object.entries(traps))
    for (const trap of list) {
      for (const text of [trap.tip, ...Object.values(trap.notes), trap.why]) add('trap: ' + key, text);
      const [id, role] = key.split(':');
      add('trap: ' + key, describe({ mode: 'trap', unit: { lesson: lessons.find((l) => l.id === id), role } }, false));
    }
  // Every suggestion Jimmy can make on the board, and every intro.
  add('welcome', describe({ mode: 'intro', unit: pathUnits[0] }, true));
  add('quiz', describe({ mode: 'quiz' }, false));
  for (const unit of pathUnits) {
    const tag = kind => kind + ': ' + unit.lesson.id + ':' + unit.role;
    const count = branches(unit.lesson, unit.role).length;
    for (const mode of ['intro', 'memory', 'check']) add(tag(mode), describe({ mode, unit }, false));
    for (let index = 0; index < count; index++) add(tag('learn'), describe({ mode: 'learn', unit, index }, false));
    add(tag('intro'), introText(unit));
  }
  return [...out.values()];
}

// Every caption string the app can say.
export function allCaptions() {
  return captionEntries().map(entry => entry.text);
}
