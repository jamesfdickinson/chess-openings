const prefix = 'chess-openings:';
function read(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(prefix + key)) ?? fallback;
  } catch {
    return fallback;
  }
}
function save(key, value) {
  localStorage.setItem(prefix + key, JSON.stringify(value));
}
const originalStarters = ['italian', 'london', 'caro', 'sicilian'];
export const defaults = {
  poolVersion: 2,
  enabled: [...originalStarters, 'colle', 'fried-liver'],
  lesson: 'italian',
  role: 'opening',
  guided: true,
  strength: 'Intermediate',
  mute: false,
  hideCoach: false,
};
export function preferences() {
  const saved = read('settings', {});
  // Older releases saved the default pool even when only the sound or skill changed.
  if (!saved.poolVersion && saved.enabled?.length === originalStarters.length &&
      originalStarters.every((id, i) => saved.enabled[i] === id)) delete saved.enabled;
  return { ...defaults, ...saved };
}
export const setPref = (key, value) => save('settings', { ...preferences(), [key]: value });
export const saveDrill = (record) => save('drill:' + record.id, record);
export const saveRun = (record) => save('run:' + record.id, record);
export function nextGuidedReminder(lesson, choices) {
  const key = 'reminders:' + lesson;
  const recent = read(key, []);
  const text = choices.find(line => line && !recent.includes(line)) ||
    recent.find(line => choices.includes(line));
  if (text) save(key, [...recent.filter(line => line !== text), text]);
  return text;
}
export function nextRecognitionClue(lesson) {
  const key = 'last-clue:' + lesson.id;
  const previous = read(key, '');
  const choices = lesson.recognitionClues.filter((clue) => clue !== previous);
  const clue = choices[Math.floor(Math.random() * choices.length)];
  save(key, clue);
  return clue;
}
export function history(kind) {
  let keys;
  try { keys = Object.keys(localStorage); } catch { return []; }
  return keys
    .filter((key) => key.startsWith(prefix + kind + ':'))
    .map((key) => read(key.slice(prefix.length), null))
    .filter(Boolean)
    .sort((a, b) => b.date - a.date);
}
export const exposure = (lesson, role) => read('seen:' + lesson + ':' + role, {});
export function visitBranch(lesson, role, branch) {
  const key = 'seen:' + lesson + ':' + role;
  const counts = read(key, {});
  counts[branch] = (counts[branch] || 0) + 1;
  save(key, counts);
}
export const uid = () =>
  globalThis.crypto?.randomUUID?.() || Date.now().toString(36) + Math.random().toString(36).slice(2);
