// Pass a square portrait element, an HTMLAudioElement and a parsed pack.
// baseURL is the URL of pack.json (or the directory URL with a trailing slash).
export function createCoachPlayer(portrait, audio, pack, baseURL, { onGestureEnd } = {}) {
  const { artwork } = pack;
  const clips = new Map(pack.clips.map(clip => [clip.id, clip]));
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let clip, emotion, gesture, gestureStart, frame;
  portrait.style.backgroundImage = 'url("' + new URL(artwork.sheet, baseURL).href + '")';
  portrait.style.backgroundSize = '300% ' + artwork.rows * 100 + '%';
  portrait.style.backgroundRepeat = 'no-repeat';

  function draw(row, column) {
    const y = artwork.rows === 1 ? 0 : row * 100 / (artwork.rows - 1);
    portrait.style.backgroundPosition = column * 50 + '% ' + y + '%';
  }
  function refresh() {
    cancelAnimationFrame(frame);
    if (gesture) {
      const index = Math.floor((performance.now() - gestureStart) / (1000 * gesture.step));
      if (index < gesture.frames.length && !motion.matches) {
        draw(gesture.row, gesture.frames[index]);
        frame = requestAnimationFrame(refresh);
        return;
      }
      gesture = undefined;
      onGestureEnd?.();
    }
    let mouth = 0;
    if (clip && !audio.paused && !audio.ended && !audio.error && !motion.matches) {
      const time = audio.currentTime;
      mouth = clip.cues.findLast(cue => cue.at <= time)?.mouth ?? 0;
      frame = requestAnimationFrame(refresh);
    }
    draw(artwork.poses[emotion || clip?.pose || artwork.rest], mouth);
  }
  function syncMedia() {
    if (!audio.paused) gesture = undefined;
    refresh();
  }
  const events = ['play', 'playing', 'pause', 'seeking', 'seeked', 'ended', 'error', 'emptied'];
  for (const event of events) audio.addEventListener(event, syncMedia);
  motion.addEventListener('change', refresh);
  function stop() {
    gesture = undefined;
    emotion = undefined;
    audio.pause();
    if (clip) audio.currentTime = 0;
    clip = undefined;
    audio.removeAttribute('src');
    audio.load();
    refresh();
  }
  function select(id) {
    const next = clips.get(id);
    if (!next) throw Error('Unknown clip: ' + id);
    stop();
    clip = next;
    audio.src = new URL(clip.audio, baseURL).href;
    refresh();
    return clip;
  }
  refresh();
  return {
    select, stop,
    setEmotion(name) {
      emotion = Object.hasOwn(artwork.poses, name) ? name : undefined;
      refresh();
    },
    play(id) { select(id); return audio.play(); },
    gesture(id) {
      if (!Object.hasOwn(artwork.gestures || {}, id)) throw Error('Unknown gesture: ' + id);
      stop();
      gesture = artwork.gestures[id];
      gestureStart = performance.now();
      refresh();
    },
    dispose() {
      for (const event of events) audio.removeEventListener(event, syncMedia);
      motion.removeEventListener('change', refresh);
      stop();
    }
  };
}
