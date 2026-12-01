#!/usr/bin/env node
// Renders src/components/bonzi/speech.txt in BonziBUDDY's original voice:
// Microsoft Agent's L&H TruVoice "Adult Male #2" (SAPI4) at pitch 140, speed 157.
//
// The text is sent to the public SAPI4 renderer at www.tetyys.com one sentence at
// a time, the clips are stitched together (with a pause at each [Animation] cue
// so Bonzi can perform it), and the result is written to public/bonzi/ along
// with a timing manifest the speech balloon uses to stay in sync with the audio.
//
// Usage: npm run bonzi:voice

import { access, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SENTENCE_GAP_SECONDS, actionSeconds, parseSpeech } from '../src/components/bonzi/speechSegments.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SPEECH_FILE = path.join(ROOT, 'src/components/bonzi/speech.txt');
const OUT_DIR = path.join(ROOT, 'public/bonzi');

const API = 'https://www.tetyys.com/SAPI4/SAPI4';
const VOICE = 'Adult Male #2, American English (TruVoice)';
const PITCH = 140;
const SPEED = 157;

// Each clip comes back with ~150 ms of lead-in and ~400 ms of tail silence.
// Keep a little of each so sentences still have a natural pause between them.
const KEEP_LEAD_MS = 40;
const KEEP_TAIL_MS = 220;
const SILENCE_THRESHOLD = 300;

// Spoken-only spelling fixes: the balloon still shows the original text.
const PRONUNCIATIONS = [
  [/\bAI\b/g, 'A.I.'],
  [/(\w)-\s/g, '$1, '], // "Will- not" -> a short pause, not a mumble
];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** SAPI4 is an ANSI-era engine: map smart punctuation to ASCII before sending. */
function toSapiText(text) {
  let spoken = text;
  for (const [pattern, replacement] of PRONUNCIATIONS) spoken = spoken.replace(pattern, replacement);
  return spoken
    .replace(/[‘’ʼ]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, ', ')
    .replace(/…/g, '...')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, ' ');
}

async function renderSegment(text, attempt = 1) {
  const url = new URL(API);
  url.searchParams.set('text', toSapiText(text));
  url.searchParams.set('voice', VOICE);
  url.searchParams.set('pitch', String(PITCH));
  url.searchParams.set('speed', String(SPEED));

  let res;
  try {
    res = await fetch(url);
  } catch (err) {
    if (attempt < 5) {
      await sleep(1000 * 2 ** (attempt - 1));
      return renderSegment(text, attempt + 1);
    }
    throw new Error(`Could not reach ${url.host}: ${err.message}`);
  }

  if (res.ok) return Buffer.from(await res.arrayBuffer());

  const body = (await res.text()).slice(0, 200);
  if ((res.status === 429 || res.status >= 500) && attempt < 5) {
    await sleep(1000 * 2 ** (attempt - 1));
    return renderSegment(text, attempt + 1);
  }
  throw new Error(`SAPI4 service returned ${res.status} (${body.trim()}) for: "${text}"`);
}

function parseWav(buf) {
  if (buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WAVE') {
    throw new Error('SAPI4 service did not return a WAV file');
  }
  let fmt;
  let data;
  for (let off = 12; off + 8 <= buf.length; ) {
    const id = buf.toString('ascii', off, off + 4);
    const size = buf.readUInt32LE(off + 4);
    const body = buf.subarray(off + 8, Math.min(off + 8 + size, buf.length));
    if (id === 'fmt ') fmt = body;
    if (id === 'data') data = body;
    off += 8 + size + (size & 1);
  }
  if (!fmt || !data) throw new Error('WAV file is missing its fmt or data chunk');
  const format = fmt.readUInt16LE(0);
  const channels = fmt.readUInt16LE(2);
  const sampleRate = fmt.readUInt32LE(4);
  const bitsPerSample = fmt.readUInt16LE(14);
  if (format !== 1 || bitsPerSample !== 16) {
    throw new Error(`Unexpected WAV format (format ${format}, ${bitsPerSample}-bit)`);
  }
  return { fmt, data, channels, sampleRate, blockAlign: channels * 2 };
}

/** Trim leading/trailing silence down to KEEP_LEAD_MS / KEEP_TAIL_MS. */
function trimSilence(wav) {
  const { data, sampleRate, blockAlign, channels } = wav;
  const frames = Math.floor(data.length / blockAlign);
  const loud = (i) => {
    for (let c = 0; c < channels; c++) {
      if (Math.abs(data.readInt16LE(i * blockAlign + c * 2)) > SILENCE_THRESHOLD) return true;
    }
    return false;
  };
  let first = 0;
  while (first < frames && !loud(first)) first++;
  if (first === frames) return data;
  let last = frames - 1;
  while (last > first && !loud(last)) last--;

  const start = Math.max(0, first - Math.round((KEEP_LEAD_MS / 1000) * sampleRate));
  const end = Math.min(frames, last + 1 + Math.round((KEEP_TAIL_MS / 1000) * sampleRate));
  return data.subarray(start * blockAlign, end * blockAlign);
}

function buildWav(fmt, pcm) {
  const header = Buffer.alloc(12 + 8 + fmt.length + 8);
  header.write('RIFF', 0, 'ascii');
  header.writeUInt32LE(header.length - 8 + pcm.length, 4);
  header.write('WAVE', 8, 'ascii');
  header.write('fmt ', 12, 'ascii');
  header.writeUInt32LE(fmt.length, 16);
  fmt.copy(header, 20);
  header.write('data', 20 + fmt.length, 'ascii');
  header.writeUInt32LE(pcm.length, 24 + fmt.length);
  return Buffer.concat([header, pcm]);
}

function hasFfmpeg() {
  return spawnSync('ffmpeg', ['-version'], { stdio: 'ignore' }).status === 0;
}

async function removeIfExists(file) {
  try {
    await access(file);
    await rm(file);
  } catch {
    // nothing to remove
  }
}

async function main() {
  const text = (await readFile(SPEECH_FILE, 'utf8')).trim();
  const items = parseSpeech(text);
  const spokenCount = items.filter((item) => 'text' in item).length;
  if (spokenCount === 0) {
    throw new Error(`${path.relative(ROOT, SPEECH_FILE)} is empty: write Bonzi's speech there first.`);
  }

  console.log(`Rendering ${spokenCount} segment(s) as "${VOICE}" (pitch ${PITCH}, speed ${SPEED})...`);
  const clips = [];
  let format;
  let rendered = 0;
  for (const item of items) {
    if ('action' in item) {
      clips.push({ action: item.action });
      continue;
    }
    if (rendered > 0) await sleep(300); // be gentle with the free service
    const wav = parseWav(await renderSegment(item.text));
    if (!format) format = wav;
    else if (wav.sampleRate !== format.sampleRate || wav.channels !== format.channels) {
      throw new Error('SAPI4 service returned clips in different formats');
    }
    clips.push({ text: item.text, pcm: trimSilence(wav) });
    rendered++;
    console.log(`  [${rendered}/${spokenCount}] ${item.text}`);
  }

  const bytesPerSecond = format.sampleRate * format.blockAlign;
  const pcmParts = [];
  const segments = [];
  const actions = [];
  let cursor = 0;
  const silence = (seconds) => {
    const bytes = Math.round(seconds * format.sampleRate) * format.blockAlign;
    pcmParts.push(Buffer.alloc(bytes));
    cursor += bytes / bytesPerSecond;
  };
  clips.forEach((clip, i) => {
    const start = cursor;
    if (clip.action) {
      // Silence while Bonzi performs the cue.
      const seconds = actionSeconds(clip.action);
      silence(seconds);
      actions.push({ name: clip.action, start: round(start), end: round(cursor) });
      console.log(`  [cue] ${clip.action} (${seconds}s pause)`);
    } else {
      pcmParts.push(clip.pcm);
      cursor += clip.pcm.length / bytesPerSecond;
      segments.push({ text: clip.text, start: round(start), end: round(cursor) });
      // A beat between sentences (cues already bring their own pause).
      if (clips[i + 1]?.text) silence(SENTENCE_GAP_SECONDS);
    }
  });

  await mkdir(OUT_DIR, { recursive: true });
  const wavPath = path.join(OUT_DIR, 'speech.wav');
  const mp3Path = path.join(OUT_DIR, 'speech.mp3');
  await writeFile(wavPath, buildWav(format.fmt, Buffer.concat(pcmParts)));

  let audio = 'speech.wav';
  if (hasFfmpeg()) {
    // The engine outputs 11 kHz audio; 22 kHz MP3 is universally playable and ~4x smaller.
    const result = spawnSync(
      'ffmpeg',
      ['-y', '-loglevel', 'error', '-i', wavPath, '-ar', '22050', '-ac', '1', '-b:a', '48k', mp3Path],
      { stdio: 'inherit' },
    );
    if (result.status === 0) {
      await rm(wavPath);
      audio = 'speech.mp3';
    }
  } else {
    console.log('ffmpeg not found: keeping WAV output (install ffmpeg for a smaller MP3).');
  }
  if (audio === 'speech.wav') await removeIfExists(mp3Path);

  const manifest = {
    voice: VOICE,
    pitch: PITCH,
    speed: SPEED,
    text,
    audio,
    duration: round(cursor),
    segments,
    actions,
  };
  await writeFile(path.join(OUT_DIR, 'speech.json'), `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(`Done: public/bonzi/${audio} (${cursor.toFixed(1)}s) + public/bonzi/speech.json`);
}

function round(n) {
  return Math.round(n * 1000) / 1000;
}

main().catch((err) => {
  console.error(`bonzi:voice failed: ${err.message}`);
  process.exit(1);
});
