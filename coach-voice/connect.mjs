import { createCoachPlayer } from './player.mjs';

// ---------------------------------------------------------------------------
// Phrase matching. Pure functions with no DOM access, shared by the runtime
// (connectCoach below) and the build-time coverage report (coverage.mjs), so
// "covered" means exactly what the browser will do.
// ---------------------------------------------------------------------------

export const normalize = text => String(text).trim().toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, ' ');

// A word may contain apostrophes and joining hyphens or en dashes (Caro-Kann, Colle–Zukertort, O-O).
const WORD = /[\p{L}\p{N}]+(?:['’‘\-‐‑–][\p{L}\p{N}]+)*/gu;
// Sentence and clause marks. A dash left outside a word is a clause break.
const BOUNDARY = /[.!?,;:—―–-]/;
const word = text => text.toLowerCase().replace(/[’‘]/g, "'").replace(/[‐‑–]/g, '-');

// Split text into word tokens with character offsets into the original text. Punctuation is not
// a token; it only marks the boundary after a word (`mark`). The end of the text is a boundary.
export function tokenize(text) {
  text = String(text);
  const tokens = [...text.matchAll(WORD)].map(m => ({ word: word(m[0]), start: m.index, end: m.index + m[0].length }));
  tokens.forEach((token, i) => {
    const between = text.slice(token.end, tokens[i + 1]?.start ?? text.length);
    token.mark = between.match(BOUNDARY)?.[0] ?? '';
    token.after = Boolean(token.mark) || i === tokens.length - 1;
    token.tail = between.match(/^\S*/)[0]; // punctuation and closing quotes attached to the word
  });
  return tokens;
}

// Index every clip's caption `text` (never `spoken`). Clips with the same normalized text are
// takes of one entry; the runtime picks among them.
export function createPhraseIndex(clips = []) {
  const root = { next: new Map(), entries: [] };
  const byId = new Map(), byText = new Map();
  function add(clip) {
    if (typeof clip?.text !== 'string' || !clip.id) return;
    byId.set(clip.id, clip);
    const key = normalize(clip.text);
    let entry = byText.get(key);
    if (!entry) {
      const tokens = tokenize(clip.text);
      entry = { key, mark: tokens.at(-1)?.mark ?? '', size: tokens.length, clips: [] };
      byText.set(key, entry);
      let node = root;
      for (const { word } of tokens) {
        if (!node.next.has(word)) node.next.set(word, { next: new Map(), entries: [] });
        node = node.next.get(word);
      }
      if (tokens.length) node.entries.push(entry);
    }
    entry.clips.push(clip);
  }
  for (const clip of clips) add(clip);
  return { root, byId, byText, add };
}

// Prefer an entry whose text ends on punctuation, then one whose mark equals the caption's mark there.
const score = (entry, mark) => (entry.mark ? 2 : 0) + (entry.mark === mark ? 1 : 0);
const chooseEntry = (entries, mark) => entries.reduce((best, entry) => score(entry, mark) > score(best, mark) ? entry : best);
const firstTake = clips => clips[0];
const baseId = id => String(id).replace(/~\d+$/, '');

function sliceTokens(text, tokens, from, to) {
  const last = tokens[to - 1];
  return text.slice(tokens[from].start, last.end + last.tail.length).trim();
}

// Cover the caption with recorded entries, left to right, taking the longest entry that matches the
// following word tokens. Punctuation never has to match. An entry of fewer than 2 words is accepted
// only when the caption has a sentence/clause boundary (or the text edge) on both sides of it.
// Unmatched words between entries are joined into one gap.
// Returns [{ from, to, entry?, clip?, text }] with token indices; `text` is the caption's own slice.
export function phraseSegments(text, index, { pick = firstTake } = {}) {
  text = String(text ?? '');
  const tokens = tokenize(text);
  const segments = [];
  for (let i = 0; i < tokens.length;) {
    const open = i === 0 || tokens[i - 1].after;
    let node = index.root, best;
    for (let j = i; j < tokens.length; j++) {
      node = node.next.get(tokens[j].word);
      if (!node) break;
      if (!node.entries.length || (j === i && !(open && tokens[j].after))) continue;
      best = { to: j + 1, entry: chooseEntry(node.entries, tokens[j].mark) };
    }
    if (best) {
      segments.push({ from: i, ...best });
      i = best.to;
    } else {
      const gap = segments.at(-1);
      if (gap && !gap.entry) gap.to = ++i;
      else segments.push({ from: i, to: ++i });
    }
  }
  if (!tokens.length && text.trim()) return [{ from: 0, to: 0, text: text.trim() }];
  return segments.map(segment => {
    const result = { ...segment, text: sliceTokens(text, tokens, segment.from, segment.to) };
    if (segment.entry) result.clip = pick(segment.entry.clips, segment.entry.key);
    return result;
  });
}

// The playback plan: [{ clip?, text }] in order. Parts without a clip go to the device voice.
// `id` is only a hint: it plays directly when that clip's text matches the whole caption.
export function phraseSequence(text, index, { id, pick = firstTake } = {}) {
  const named = id == null ? undefined : index.byId.get(id);
  if (named && normalize(named.text) === normalize(text)) {
    const entry = index.byText.get(normalize(named.text));
    return [{ clip: pick(entry.clips, entry.key), text: String(text).trim() }];
  }
  return phraseSegments(text, index, { pick }).map(({ clip, text }) => clip ? { clip, text } : { text });
}

// Pick one take at random, never the one played last for that text when there are two or more.
export function createTakePicker(random = Math.random) {
  const last = new Map();
  return (clips, key = normalize(clips[0]?.text ?? '')) => {
    if (clips.length < 2) return clips[0];
    const options = clips.filter(clip => clip !== last.get(key));
    const clip = options[Math.min(options.length - 1, Math.floor(random() * options.length))];
    last.set(key, clip);
    return clip;
  };
}

// Development builds only: remember every text part that reaches the device voice.
// Vite replaces import.meta.env at build time (DEV is false in production builds); under plain
// Node import.meta.env is undefined, so this stays off there too.
const logMissing = import.meta.env?.DEV === true;
function noteMissing(text) {
  if (!logMissing || typeof window === 'undefined') return;
  const missing = (window.__missingVoice ??= new Set());
  if (missing.has(text)) return;
  missing.add(text);
  console.info('[coach-voice] No recording, using the device voice:', JSON.stringify(text));
}

function playUntilEnded(audio, signal, timeout) {
  return new Promise(resolve => {
    const listeners = new AbortController();
    function finish(ok) {
      listeners.abort();
      clearTimeout(timer);
      signal.removeEventListener('abort', interrupted);
      if (!ok) audio.pause();
      resolve(ok);
    }
    const interrupted = () => finish(false);
    let timer = setTimeout(interrupted, timeout);
    let lastTime = audio.currentTime;
    audio.addEventListener('timeupdate', () => {
      if (audio.currentTime === lastTime) return;
      lastTime = audio.currentTime;
      clearTimeout(timer);
      timer = setTimeout(interrupted, timeout);
    }, { signal: listeners.signal });
    audio.addEventListener('ended', () => finish(true), { signal: listeners.signal });
    audio.addEventListener('error', interrupted, { signal: listeners.signal });
    signal.addEventListener('abort', interrupted, { once: true });
    audio.play().catch(() => { if (!listeners.signal.aborted) interrupted(); });
  });
}

function speakFallback(text, signal) {
  const synth = window.speechSynthesis;
  if (!synth) return;
  const voice = synth.getVoices().find(v => v.localService && v.lang.startsWith('en'));
  if (!voice && !navigator.onLine) return;
  const line = new SpeechSynthesisUtterance(text);
  if (voice) line.voice = voice;
  line.rate = 1.07;
  return new Promise(resolve => {
    function finish() {
      clearTimeout(timer);
      signal.removeEventListener('abort', cancel);
      line.onstart = line.onboundary = line.onend = line.onerror = null;
      resolve();
    }
    function cancel() { finish(); synth.cancel(); }
    // Recover from an unresponsive device voice, allowing slow speech to finish.
    let timer;
    function watchProgress() {
      clearTimeout(timer);
      timer = setTimeout(cancel, Math.max(10000, text.split(/\s+/).length * 1200));
    }
    watchProgress();
    line.onstart = line.onboundary = watchProgress;
    line.onend = line.onerror = finish;
    signal.addEventListener('abort', cancel, { once: true });
    synth.speak(line);
  });
}

export function connectCoach(profile, baseURL = document.baseURI) {
  const root = new URL(profile.directory + '/', baseURL);
  const packURL = new URL(profile.pack, root);
  const audio = new Audio();
  const portrait = document.createElement('div');
  portrait.className = 'coach-sprite';
  portrait.setAttribute('role', 'img');
  portrait.setAttribute('aria-label', profile.name);
  const still = new Image();
  // Only clips that exist in the loaded pack can match. Catalog rows that are not built yet
  // simply fall back to the device voice until the next voice build.
  let index = createPhraseIndex();
  const pick = createTakePicker();
  let pack, player, slot, face, speech, sheetReady = false, animated = false;

  function paint() {
    const hasStill = profile.stills?.[face] || profile.stills?.idle;
    const node = sheetReady && (animated || !hasStill) ? portrait : still;
    if (slot && slot.firstChild !== node) slot.replaceChildren(node);
  }
  function rest() { animated = false; paint(); }
  function showGesture() {
    if (!slot || !player || !sheetReady || speech) return;
    const id = profile.gestures?.[face] ?? face;
    if (Object.hasOwn(pack.artwork.gestures || {}, id)) {
      animated = true;
      player.gesture(id);
    } else {
      player.stop();
      animated = false;
    }
    paint();
  }
  const ready = (async () => {
    const response = await fetch(packURL, { signal: AbortSignal.timeout(4000) });
    if (!response.ok) return;
    pack = await response.json();
    if (pack.version !== 1 || !Array.isArray(pack.clips)) return;
    index = createPhraseIndex(pack.clips.filter(clip => typeof clip.text === 'string' && clip.audio && clip.id));
    if (!pack.artwork?.sheet || !Object.hasOwn(pack.artwork.poses || {}, pack.artwork.rest)) return;
    player = createCoachPlayer(portrait, audio, pack, packURL, { onGestureEnd: rest });
    const image = new Image();
    image.src = new URL(pack.artwork.sheet, packURL).href;
    image.decode().then(() => { sheetReady = true; showGesture(); paint(); }).catch(() => {});
  })().catch(() => {}); // Static stills, legacy recordings and text remain available.

  function mount(target, nextFace = 'idle') {
    slot = target;
    if (!slot) { face = undefined; return; }
    if (nextFace !== face) {
      face = nextFace;
      const file = profile.stills?.[face] || profile.stills?.idle;
      if (file) still.src = new URL(file, root).href;
      still.alt = profile.name + (face === 'idle' ? ' watching' : ', ' + face);
      if (speech) player?.setEmotion(profile.emotions?.[face]);
      showGesture();
    }
    paint();
  }
  function stop() {
    speech?.abort();
    speech = undefined;
    player?.stop();
    rest();
  }
  async function say(text, id) {
    stop();
    const turn = new AbortController();
    speech = turn;
    const { signal } = turn;
    try {
      await ready;
      const named = id == null ? undefined : index.byId.get(id);
      const parts = phraseSequence(text, index, { id, pick });
      for (const part of parts) {
        if (signal.aborted) return;
        const clip = part.clip;
        if (clip) {
          if (player && Array.isArray(clip.cues) && Object.hasOwn(pack.artwork.poses, clip.pose)) {
            player.select(clip.id);
            player.setEmotion(profile.emotions?.[face]);
            animated = true;
            paint();
          } else audio.src = new URL(clip.audio, packURL).href;
          const played = await playUntilEnded(audio, signal, (clip.duration + 5) * 1000);
          if (signal.aborted) return;
          rest();
          if (played) continue;
        }
        const legacy = profile.recordings?.[clip ? baseId(clip.id) : !named && parts.length === 1 && id];
        if (legacy && await playUntilEnded(new Audio(new URL(legacy, root).href), signal, 15000)) continue;
        if (signal.aborted) return;
        noteMissing(part.text);
        await speakFallback(part.text, signal);
      }
    } finally {
      if (speech === turn) { speech = undefined; rest(); }
    }
  }
  return { say, stop, mount };
}
