import { lessons, lessonsBySkill, practiceBySkill } from './repertoire.js';
import { branches, lineData, moveReason, numbered, seatName, other } from './training.js';
import { icon, esc, button, diagram, timeText } from './ui.js';
import { history } from './storage.js';
import { openingIdentity } from './opening-emblems.js';
const skillIcons = { Beginner: 'pawn', Intermediate: 'knight', Advanced: 'crown' };
const difficultyLabel = level => level === 'Beginner' ? 'Easy' : level;
export const levelTag = (level) =>
  '<span class="level ' + level.toLowerCase() + '">' + icon(skillIcons[level], 15) + difficultyLabel(level) + '</span>';
export function masteryCounts(attempts, role) {
  const counts = new Map();
  for (const attempt of attempts) {
    if (attempt.role === role && attempt.result === 'complete' && attempt.assisted === false)
      counts.set(attempt.lesson, Math.min(5, (counts.get(attempt.lesson) || 0) + 1));
  }
  return counts;
}
export function masteryStars(count = 0) {
  const label = count + ' of 5 mastery stars';
  return '<span class="mastery-stars" role="img" aria-label="' + label + '" title="' + label +
    '"><span aria-hidden="true">' + '★'.repeat(count) + '☆'.repeat(5 - count) + '</span></span>';
}
const normalize = text => text.toLowerCase().replace(/['’]/g, '');
const lessonLabel = lesson => normalize([lesson.name, lesson.counter, lesson.difficulty, difficultyLabel(lesson.difficulty)].join(' '));
const matchesVariation = (lesson, role, query) => branches(lesson, role).some(line =>
  normalize(line.miniName + ' ' + line.name).includes(query));

function libraryEntries(role, visibleLessons, showLevel) {
  return visibleLessons.map(lesson => {
    const identity = openingIdentity(lesson, role);
    const color = role === 'counter' ? other(lesson.color) : lesson.color;
    const example = branches(lesson, role)[0]?.moves || (role === 'counter' ? lesson.counterIdentify : lesson.identify);
    const line = lineData(example);
    const last = line.at(-1);
    const description = difficultyLabel(lesson.difficulty) + '. Example position after ' +
      numbered([last], line.length - 1) + ', ' + seatName(color) + ' at the bottom.';
    const opening = '<button class="picker-row" data-act="pick:' + lesson.id + '" aria-label="Practice ' + esc(identity.name) +
      '" aria-description="' + esc(description) + '"><span class="picker-preview" aria-hidden="true">' +
      diagram(last.fen, color, [last.from, last.to]) + '</span><span class="picker-label"><b>' +
      esc(identity.name) + '</b>' + (showLevel ? levelTag(lesson.difficulty) : '') + '</span></button>';
    const studyAction = 'study:' + lesson.id + (role === 'counter' ? ':counter' : '');
    return '<section class="picker-family" data-practice-role="' + role + '" aria-label="' + esc(identity.name) + '">' + opening +
      '<button class="study-link" data-act="' + studyAction + '" aria-haspopup="dialog" aria-label="Details for ' +
      esc(identity.name) + '">' + icon('info', 16) + 'Details</button></section>';
  }).join('');
}
function suggestedLessons(role) {
  const attempts = history('drill').filter(record => record.role === role);
  const counts = masteryCounts(attempts, role);
  const ids = new Set([...attempts.map(record => record.lesson), 'italian', 'caro', ...practiceBySkill.map(l => l.id)]);
  const ordered = [...ids].map(id => practiceBySkill.find(l => l.id === id)).filter(Boolean);
  const unfinished = ordered.filter(lesson => counts.get(lesson.id) !== 5);
  return (unfinished.length ? unfinished : ordered).slice(0, 2);
}
export function openingPicker({ role, guided, browsing }, filter) {
  const query = normalize(filter.trim());
  const visibleLessons = browsing ? practiceBySkill.filter(lesson => lessonLabel(lesson).includes(query) ||
    matchesVariation(lesson, role, query)) : suggestedLessons(role);
  const rows = browsing ? Object.keys(skillIcons).map(level => {
    const group = visibleLessons.filter(lesson => lesson.difficulty === level);
    if (!group.length) return '';
    const id = 'library-' + level.toLowerCase();
    return '<section class="skill-group" aria-labelledby="' + id + '"><h2 id="' + id + '">' +
      levelTag(level) + '</h2>' + libraryEntries(role, group, false) + '</section>';
  }).join('') : libraryEntries(role, visibleLessons, true);
  const searchLabel = 'Search ' + role + 's';
  return '<div class="page-title library-title"><h1>' + (guided ? 'Learn ' : 'Play ') + role + 's</h1></div>' +
    '<div class="opening-picker">' +
    (browsing ? button('browse-lessons', 'Back to suggestions', 'browse-lessons') +
      '<div class="picker-tools"><label class="search">' + icon('search') + '<input id="library-search" type="search" placeholder="' + searchLabel + '" aria-label="' + searchLabel + '" value="' +
      esc(filter) + '"></label>' + button('pick:random', 'Random', 'secondary', 'layers') + '</div>' :
      '<p class="mode-tip">' + (guided ? 'Pick one. Jimmy will walk you through it.' : 'Pick one to play from memory.') + '</p>') +
    (rows || '<p>No lessons match your search.</p>') +
    (browsing ? '' : button('browse-lessons', 'Browse all ' + role + 's', 'browse-lessons', 'list')) + '</div>';
}
function studyPosition(step, index, color) {
  const move = esc(numbered([step], index));
  return diagram(step.fen, color, [step.from, step.to]) +
    '<figcaption><strong>' + move + '</strong> · ' + step.from + ' → ' + step.to +
    '<br>' + seatName(other(step.color)) + ' to move</figcaption>';
}
function illustratedSteps(lesson, branch, line, start, end, color) {
  if (start >= end) return '';
  const selected = end - 1;
  const rows = line.slice(start, end).map((step, i) => {
    const index = start + i;
    return '<li><button type="button" data-act="study-move:' + index + '" aria-pressed="' +
      (index === selected) + '">' + esc(numbered([step], index)) + '</button><span>' +
      esc(moveReason(lesson, branch, step, line)) + '</span></li>';
  }).join('');
  return '<div class="study-sequence" data-line="' + esc(branch.moves) + '" data-color="' + color + '">' +
    '<figure class="study-position">' + studyPosition(line[selected], selected, color) + '</figure>' +
    '<ol class="step-list">' + rows + '</ol></div>';
}
export function selectStudyMove(button, index) {
  const sequence = button.closest('.study-sequence');
  const step = lineData(sequence.dataset.line)[index];
  sequence.querySelector('[aria-pressed="true"]').setAttribute('aria-pressed', 'false');
  button.setAttribute('aria-pressed', 'true');
  sequence.querySelector('figure').innerHTML = studyPosition(step, index, sequence.dataset.color);
}
export function studyContent(lesson, focusRole, selectedBranch, picker) {
  const focus = openingIdentity(lesson, focusRole);
  const completions = picker ? history('drill').filter(attempt => attempt.lesson === lesson.id &&
    attempt.role === picker.role && attempt.result === 'complete' && typeof attempt.assisted === 'boolean') : [];
  function variationPractice(role, branch) {
    if (role !== picker?.role) return '';
    const records = completions.filter(attempt => attempt.branch === branch.id);
    const latest = records[0];
    const status = records.some(record => !record.assisted) ? 'Independent' :
      latest ? (latest.guided === false ? 'Assisted' : 'Guided') : 'To do';
    return '<div class="variation-practice">' +
      button('pick:' + lesson.id + ':' + branch.id, picker.guided ? 'Learn this variation' : 'Play this variation', 'secondary', 'play') +
      '<small>' + esc(status) + '</small></div>';
  }
  let position = lineData(lesson.identify);
  const sections = (focusRole ? [focusRole] : ['opening', 'counter'])
    .map((role) => {
      const color = role === 'opening' ? lesson.color : other(lesson.color);
      const group = branches(lesson, role).filter(b => !selectedBranch || b.id === selectedBranch);
      const lines = group.map((b) => lineData(b.moves));
      if (!lines.length) return '';
      let shared = 0;
      while (lines[0][shared] && lines.every((l) => l[shared]?.san === lines[0][shared].san)) shared++;
      if (focusRole === 'counter' && shared) position = lines[0].slice(0, shared);
      return (
        '<section class="study-section"><h3>' +
        (role === 'opening' ? 'Play the opening' : 'Play the counter') +
        ' <small>as ' +
        seatName(color) +
        '</small></h3>' +
        '<h4>' + (role === 'counter' ? 'When to use this counter' : 'Opening strengths') + '</h4><p>' +
        esc(role === 'counter' ? lesson.counterPlan : lesson.strengths.join(' ')) + '</p>' +
        (shared && lines.length > 1
          ? '<h4>Shared moves</h4>' + illustratedSteps(lesson, group[0], lines[0], 0, shared, color)
          : '') +
        group
          .map(
            (branch, i) =>
              '<article class="study-branch"><h4>' +
              esc(branch.miniName) +
              '</h4><span class="variation-reference">' + esc(branch.name) + '</span><p>' +
              esc(branch.why) +
              '</p>' +
              illustratedSteps(lesson, branch, lines[i], lines.length === 1 ? 0 : shared, lines[i].length, color) +
              (branch.alternatives?.length
                ? '<p><b>Also accepted</b> ' +
                  branch.alternatives.map((m) => esc(numbered(lineData(m)))).join(' · ') +
                  '</p>'
                : '') +
              variationPractice(role, branch) + '</article>',
          )
          .join('') +
        '</section>'
      );
    })
    .join('');
  return (
    '<div class="study-top"><div>' +
    levelTag(lesson.difficulty) +
    '<div class="library-identity">' + focus.emblem + '<div><h2>' + esc(focus.name) +
    '</h2><span class="opening-tagline">' + esc(focus.tagline) + '</span></div></div><p>' +
    esc(focusRole === 'counter' ? 'Against ' + lesson.name : lesson.idea) +
    '</p>' + (!focusRole ? '<p><b>Counter</b> ' + esc(lesson.counter) + '</p>' : '') +
    (picker ? '<p class="study-mastery">' + masteryStars(masteryCounts(completions, picker.role).get(lesson.id)) +
      ' Earn a star each time you finish without help.</p>' : '') +
    '<p class="notation">' +
    esc(numbered(position)) +
    '</p></div><figure>' +
    diagram(position.at(-1).fen, focusRole === 'counter' ? other(lesson.color) : lesson.color) +
    '<figcaption>' +
    seatName(other(position.at(-1).color)) +
    ' to move</figcaption></figure></div>' +
    '<div class="study-actions">' +
    button('print', 'Print study sheet', 'secondary', 'print') + button('flow:' + lesson.id, 'Opening flow', 'secondary', 'flow') +
    '</div>' + (sections ? '<p class="study-instruction">Select a move to see its position on the diagram.</p>' : '') +
    sections +
    '<p class="notation-key"><b>Notation</b> K king · Q queen · R rook · B bishop · N knight. Pawns use their destination square. × or x means capture, + means check, # means mate, O-O means castle kingside. An ellipsis marks Black’s move.</p>'
  );
}
export function runTable(run) {
  return (
    '<div class="run-table">' +
    run.results
      .map((r, i) => {
        const target = lessons.find((l) => l.id === r.target),
          guess = lessons.find((l) => l.id === r.guess);
        return (
          '<div><span class="round-num">' +
          (i + 1) +
          '</span><span>' +
          esc(target?.name) +
          '<small>' +
          (r.correct ? 'Correct' : 'Guessed ' + esc(guess?.name)) +
          '</small></span><b>' +
          timeText(r.ms) +
          '</b><span class="' +
          (r.correct ? 'positive' : 'negative') +
          '">' +
          icon(r.correct ? 'check' : 'x', 16) +
          '</span></div>'
        );
      })
      .join('') +
    '</div>'
  );
}
export function progressPage(tab, lessonId, role) {
  const drills = history('drill'),
    runs = history('run'),
    lesson = lessons.find((l) => l.id === lessonId) || lessons[0];
  const complete = drills.filter((d) => d.result === 'complete' && !d.assisted),
    perfect = runs.filter((r) => r.score === 7).sort((a, b) => a.total - b.total);
  const summary =
    '<div class="metrics"><div><span>Independent completions</span><strong>' +
    complete.length +
    '</strong></div><div><span>Recognition runs</span><strong>' +
    runs.length +
    '</strong></div><div><span>Fastest perfect run</span><strong>' +
    (perfect.length ? timeText(perfect[0].total) : '—') +
    '</strong></div></div>';
  const head =
    '<div class="page-title"><div><h1>Your progress</h1></div></div>' +
    summary +
    '<div class="view-tabs">' +
    button('progress:lines', 'Opening practice', tab === 'lines' ? 'active' : '', 'layers') +
    button('progress:runs', 'Recognition history', tab === 'runs' ? 'active' : '', 'clock') +
    '</div>';
  if (tab === 'runs')
    return (
      head +
      (runs.length
        ? runs
            .map(
              (r) =>
                '<details class="panel past-run"><summary>' +
                icon('clock') +
                '<span>' +
                new Date(r.date).toLocaleString() +
                '</span><b>' +
                r.score +
                '/7 · ' +
                timeText(r.total) +
                '</b></summary>' +
                runTable(r) +
                '</details>',
            )
            .join('')
        : '<div class="panel empty"><h2>No runs yet</h2><p>Finish a Quick recognition run to save your time and score here.</p></div>')
    );
  const records = drills.filter((r) => r.lesson === lesson.id && r.role === role);
  const group = branches(lesson, role);
  const covered = group.filter((b) =>
    records.some((r) => r.branch === b.id && r.result === 'complete' && !r.assisted),
  ).length;
  return (
    head +
    '<section class="panel progress-detail"><div class="two-fields"><label>Opening<select id="progress-lesson">' +
    lessonsBySkill.filter(l => !l.referenceOnly || l === lesson || drills.some(record => record.lesson === l.id))
      .map(
        (l) =>
          '<option value="' +
          l.id +
          '" ' +
          (l === lesson ? 'selected' : '') +
          '>' +
          esc(l.name) +
          '</option>',
      )
      .join('') +
    '</select></label><label>Role<select id="progress-role"><option value="opening">Play the opening</option><option value="counter" ' +
    (role === 'counter' ? 'selected' : '') +
    '>Play the counter</option></select></label></div><div class="row spread"><h2>' +
    esc(lesson.name) +
    '</h2>' + (group.length ? '<strong>' + covered + ' / ' + group.length + ' lines</strong>' : '') +
    '</div>' + (group.length ? '<progress value="' + covered + '" max="' + group.length + '"></progress>' : '') +
    '<p class="muted">' +
    (records.length ? 'Last practiced ' + new Date(records[0].date).toLocaleString() : 'Not practiced') +
    ' · ' +
    records.filter((r) => r.assisted).length +
    ' assisted attempts · ' +
    records.filter((r) => !r.assisted && r.result !== 'diverted').length +
    ' independent attempts</p>' +
    group
      .map((b) => {
        const rows = records.filter((r) => r.branch === b.id);
        const count = rows.filter((r) => r.result === 'complete' && !r.assisted).length;
        return (
          '<div class="progress-line"><div><strong>' +
          esc(b.miniName) +
          '</strong><span class="variation-reference">' + esc(b.name) + '</span><small>' +
          rows.filter((r) => r.assisted).length +
          ' assisted · ' +
          rows.filter((r) => !r.assisted && r.result !== 'diverted').length +
          ' independent · ' +
          count +
          ' independently completed</small></div>' +
          button(
            'drill-line:' + lesson.id + ':' + role + ':' + b.id,
            'Practice this line',
            'text-button',
            'play',
          ) +
          '</div>'
        );
      })
      .join('') +
    '</section>'
  );
}
