import { lessons, lessonsBySkill } from './repertoire.js';
import { byId, branches, lineData, numbered, other, seatName } from './training.js';
import { openingIdentity } from './opening-emblems.js';
import { connectionsAlong } from './opening-positions.js';
import { choice, diagram, esc, icon } from './ui.js';

// Show the first move that distinguishes this branch from every sibling.
export function branchForks(lesson, role) {
  const group = branches(lesson, role);
  const lines = group.map(branch => lineData(branch.moves));
  return lines.map((line, i) => {
    let fork = 0;
    for (const sibling of lines) {
      if (sibling === line) continue;
      let j = 0;
      while (line[j] && sibling[j]?.san === line[j].san) j++;
      fork = Math.max(fork, j);
    }
    const ply = Math.min(fork + 1, line.length);
    return { branch: group[i], step: line[ply - 1], ply, continuation: line.slice(ply - 1) };
  });
}

function thumbnail(step, ply, color) {
  const move = numbered([step], ply - 1);
  return '<figure class="flow-position"><div role="img" aria-label="Position after ' + esc(move) +
    ', ' + seatName(color) + ' at the bottom">' + diagram(step.fen, color, [step.from, step.to]) +
    '</div><figcaption>' + esc(move) + '</figcaption></figure>';
}

function node(lesson, role, matches, board) {
  const { name, tagline, emblem } = openingIdentity(lesson, role);
  const color = role === 'opening' ? lesson.color : other(lesson.color);
  const active = matches.some(match => match.lesson === lesson && match.role === role);
  const line = lineData(role === 'opening' ? lesson.identify : lesson.counterIdentify);
  const id = 'flow-' + lesson.id + '-' + role;
  return '<section class="flow-node' + (active ? ' on-board' : '') + '" tabindex="-1" id="' + id + '" aria-labelledby="' + id + '-name">' +
    '<div class="flow-node-head"><div class="flow-node-copy"><span class="flow-role"><i class="disc ' + color +
    '"></i>' + seatName(color) + ' · ' + (role === 'opening' ? 'Opening' : 'Counter') +
    (active ? '<b>' + icon('check', 13) + ' On board</b>' : '') + '</span><div class="flow-name">' +
    emblem + '<h2 id="' + id + '-name">' + esc(name) + '</h2></div><p>' + esc(tagline) + '</p></div>' +
    thumbnail(line.at(-1), line.length, color) + '</div>' +
    '<div class="flow-branches" aria-label="' + esc(name) + ' branches">' +
    branchForks(lesson, role).map(({ branch, step, ply, continuation }) => {
      const current = active && continuation.some(s => s.fen.split(' ', 1)[0] === board);
      const links = connectionsAlong(continuation, lesson, role).map(match =>
        '<button class="flow-link" data-act="flow-jump:' + match.lesson.id + ':' + match.role + '">' +
        esc(openingIdentity(match.lesson, match.role).name) + icon('chevron', 11) + '</button>');
      return '<div class="flow-branch"' + (current ? ' aria-current="true"' : '') + '>' +
        thumbnail(step, ply, color) + '<span title="' + esc(branch.name) + '">' + esc(branch.miniName) + '</span>' +
        links.join('') + '</div>';
    }).join('') +
    '</div></section>';
}

export function flowPage(matches, selected, game, fallback) {
  const live = [...new Set(matches.map(match => match.lesson))];
  const board = game?.fen().split(' ', 1)[0];
  const displayed = selected ? [byId.get(selected)] : live.length ? live : [fallback || lessons[0]];
  const selectedId = selected || (live.length ? '' : displayed[0].id);
  return '<section class="opening-flow"><div class="page-title"><h1>Opening flow</h1></div>' +
    '<div class="flow-controls"><label>Explore opening<select id="flow-lesson">' +
    (live.length ? choice('', 'Current board', !selectedId) : '') +
    lessonsBySkill.filter(l => !l.referenceOnly || l.id === selectedId).map(l => choice(l.id, l.name, selectedId === l.id)).join('') +
    '</select></label>' + (live.length ? '<div class="flow-current"><span>On the board</span>' +
      matches.map(({ lesson, role }) => {
        const { emblem, name } = openingIdentity(lesson, role);
        return '<button data-act="flow-jump:' + lesson.id + ':' + role + '">' + emblem + esc(name) + '</button>';
      }).join('') +
      '</div>' : '') + '</div>' +
    displayed.map(lesson => '<article class="flow-family">' + node(lesson, 'opening', matches, board) +
      '<div class="flow-reply"><span class="flow-connector">Counter to ' + esc(lesson.name) + '</span>' +
      (lesson.counterOpeningId
        ? '<button class="flow-link" data-act="flow-jump:' + lesson.counterOpeningId + ':opening">' +
          esc(lesson.counter) + icon('chevron', 13) + '</button>'
        : node(lesson, 'counter', matches, board)) + '</div></article>').join('') + '</section>';
}

// The move tree for one opening and its counter, without the page controls.
export function flowTree(lesson) {
  return '<article class="flow-family">' + node(lesson, 'opening', [], '') +
    '<div class="flow-reply"><span class="flow-connector">Counter to ' + esc(lesson.name) + '</span>' +
    (lesson.counterOpeningId
      ? '<button class="flow-link" data-act="opening:' + lesson.counterOpeningId + '">' +
        esc(lesson.counter) + icon('chevron', 13) + '</button>'
      : node(lesson, 'counter', [], '')) + '</div></article>';
}
