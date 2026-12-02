// ChessAndrew's RMS thresholds, measured on the final decoded 16 kHz mono PCM.
export function mouthTrack(pcm) {
  const windowBytes = 1600; // 50 ms of signed 16-bit little-endian samples
  const duration = pcm.length / 32000;
  if (!duration || duration > 120 || pcm.length % 2) throw Error('Invalid clip length.');
  const levels = [];
  for (let start = 0; start < pcm.length; start += windowBytes) {
    const end = Math.min(start + windowBytes, pcm.length);
    let energy = 0;
    for (let i = start; i < end; i += 2) energy += (pcm.readInt16LE(i) / 32768) ** 2;
    levels.push(Math.sqrt(energy / ((end - start) / 2)));
  }
  const sorted = [...levels].sort((a, b) => a - b);
  const peak = sorted[Math.floor(sorted.length * 0.95)];
  const cues = [];
  for (const [index, level] of levels.entries()) {
    const mouth = level < Math.max(0.008, peak * 0.13) ? 0 : level > peak * 0.6 ? 2 : 1;
    if (cues.at(-1)?.mouth !== mouth) cues.push({ at: index / 20, mouth });
  }
  if (!cues.some(cue => cue.mouth > 0)) throw Error('The generated clip is silent.');
  cues.push({ at: duration, mouth: 0 });
  return { duration, cues };
}
