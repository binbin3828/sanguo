import assert from 'node:assert/strict';

function installBrowserCapture() {
  let sourceCount = 0;
  let output;
  let context;
  let active;
  const connect = GainNode.prototype.connect;
  const start = AudioBufferSourceNode.prototype.start;

  Object.defineProperty(window, 'skillAudioCount', { get: () => sourceCount });
  GainNode.prototype.connect = function (destination, ...args) {
    const result = connect.call(this, destination, ...args);
    if (!output && destination === this.context.destination) {
      output = this;
      context = this.context;
      const probe = context.createScriptProcessor(1024, 1, 1);
      probe.onaudioprocess = event => {
        if (active) {
          active.blocks.push({
            at: event.playbackTime,
            samples: Int16Array.from(event.inputBuffer.getChannelData(0), sample =>
              Math.round(Math.max(-1, Math.min(1, sample)) * 32767))
          });
        }
        event.outputBuffer.getChannelData(0).fill(0);
      };
      connect.call(output, probe);
      probe.connect(context.destination);
    }
    return result;
  };

  AudioBufferSourceNode.prototype.start = function (...args) {
    sourceCount++;
    if (active && this.context === context) {
      active.cues.push({ at: context.currentTime, offset: args[1], duration: args[2] });
    }
    return start.apply(this, args);
  };

  window.skillAudioCapture = {
    async begin() {
      if (!context) throw new Error('Game audio output is not initialized');
      await context.resume();
      const timestamp = context.getOutputTimestamp();
      const wallClock = performance.timeOrigin + timestamp.performanceTime;
      const origin = timestamp.performanceTime > 0
        ? wallClock / 1000 - timestamp.contextTime
        : (performance.timeOrigin + performance.now()) / 1000 - context.currentTime;
      active = { origin, cues: [], blocks: [] };
    },
    async end() {
      const recording = active;
      const latest = Math.max(0, ...recording.cues.map(({ at, duration }) => at + (duration ?? 0)));
      await new Promise(resolve => setTimeout(resolve, Math.max(40, (latest - context.currentTime) * 1000 + 65)));
      active = null;
      const first = recording.blocks[0]?.at;
      if (first == null) throw new Error('No PCM blocks captured from the game audio bus');
      const last = recording.blocks.at(-1);
      const rate = context.sampleRate;
      const samples = new Int16Array(Math.round((last.at - first) * rate) + last.samples.length);
      for (const block of recording.blocks) samples.set(block.samples, Math.round((block.at - first) * rate));
      const bytes = new Uint8Array(samples.buffer);
      const chunks = [];
      for (let i = 0; i < bytes.length; i += 8192) {
        chunks.push(String.fromCharCode(...bytes.subarray(i, i + 8192)));
      }
      return { rate, at: recording.origin + first, cueTimes: recording.cues.map(cue => cue.at - first), cues: recording.cues,
        pcm: btoa(chunks.join('')) };
    }
  };
}

export const browserAudioCapture = '(' + installBrowserCapture.toString() + ')()';

export function clipWithAudio(frames, recording, fps = 30) {
  assert.ok(frames.length >= 4, 'Not enough captured frames');
  const videoStart = frames[0].at;
  const audioEnd = recording.at + Buffer.from(recording.pcm, 'base64').length / (2 * recording.rate);
  const videoEnd = Math.max(frames.at(-1).at, audioEnd);
  const frameCount = Math.max(4, Math.ceil((videoEnd - videoStart) * fps) + 1);
  const videoFrames = [];
  let frame = 0;
  for (let i = 0; i < frameCount; i++) {
    const time = videoStart + (i + .5) / fps;
    while (frame + 1 < frames.length && frames[frame + 1].at <= time) frame++;
    videoFrames.push(Buffer.from(frames[frame].data, 'base64'));
  }

  const src = Buffer.from(recording.pcm, 'base64');
  const audio = Buffer.alloc(Math.ceil(frameCount / fps * recording.rate) * 2);
  const offset = Math.round((recording.at - videoStart) * recording.rate) * 2;
  const from = Math.max(0, -offset);
  const to = Math.min(src.length, from + audio.length - Math.max(0, offset));
  assert.ok(to > from, 'The audio and video windows do not overlap');
  src.copy(audio, Math.max(0, offset), from, to);

  const cueTimes = recording.cueTimes.map(cue => Number((cue + recording.at - videoStart).toFixed(3)));
  return { video: Buffer.concat(videoFrames), audio, cueTimes, duration: frameCount / fps };
}

export function peakForCue(pcm, rate, from, until) {
  let peak = 0;
  const start = Math.max(0, Math.floor(from * rate)) * 2;
  const end = Math.min(pcm.length, Math.ceil(until * rate) * 2);
  for (let i = start; i + 1 < end; i += 2) {
    peak = Math.max(peak, Math.abs(pcm.readInt16LE(i)));
  }
  return peak / 32768;
}
