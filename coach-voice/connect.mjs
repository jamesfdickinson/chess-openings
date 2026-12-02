import { createCoachPlayer } from './player.mjs';

const normalize = text => text.trim().toLowerCase().replaceAll('’', "'").replace(/\s+/g, ' ');

// Match the longest recorded run of complete sentences. Keep unrecorded text intact for speech.
function phraseSequence(text, byText) {
  const sentences = text.trim().split(/(?<=[.!?])\s+/);
  const parts = [];
  for (let i = 0; i < sentences.length;) {
    let end = sentences.length, clip;
    while (end > i && !(clip = byText.get(normalize(sentences.slice(i, end).join(' '))))) end--;
    if (clip) {
      parts.push({ clip, text: clip.text });
      i = end;
    } else {
      const last = parts.at(-1);
      if (last && !last.clip) last.text += ' ' + sentences[i++];
      else parts.push({ text: sentences[i++] });
    }
  }
  return parts;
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
  const byId = new Map(), byText = new Map();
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
    for (const clip of pack.clips) {
      if (typeof clip.text !== 'string' || !clip.audio || !clip.id) continue;
      byId.set(clip.id, clip);
      byText.set(normalize(clip.text), clip);
    }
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
      const named = byId.get(id);
      const parts = named && normalize(named.text) === normalize(text)
        ? [{ clip: named, text }] : phraseSequence(text, byText);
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
        const legacy = profile.recordings?.[clip?.id || (!named && parts.length === 1 && id)];
        if (legacy && await playUntilEnded(new Audio(new URL(legacy, root).href), signal, 15000)) continue;
        if (!signal.aborted) await speakFallback(part.text, signal);
      }
    } finally {
      if (speech === turn) { speech = undefined; rest(); }
    }
  }
  return { say, stop, mount };
}
