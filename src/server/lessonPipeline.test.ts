import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import {
  extractWavDurationSec,
  sanitizeSimulationPayload,
  transcodeVideoToMp4,
} from './lessonPipeline.ts';

const execFileAsync = promisify(execFile);

test('extractWavDurationSec reads RIFF WAV byteRate and calculates accurate seconds', () => {
  const buf = Buffer.alloc(44 + 48000 * 3); // 3 seconds of 24kHz mono 16-bit PCM
  buf.write('RIFF', 0, 'ascii');
  buf.writeUInt32LE(36 + 48000 * 3, 4);
  buf.write('WAVE', 8, 'ascii');
  buf.write('fmt ', 12, 'ascii');
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(24000, 24);
  buf.writeUInt32LE(48000, 28); // byteRate
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36, 'ascii');
  buf.writeUInt32LE(48000 * 3, 40);

  const dur = extractWavDurationSec(buf.toString('base64'));
  assert.equal(dur, 3);
});

test('sanitizeSimulationPayload validates slider-math and quiz-countdown safely', () => {
  const sim = sanitizeSimulationPayload(
    {
      type: 'slider-math',
      title: 'تغير مساحة الدائرة',
      paramLabel: 'نصف القطر',
      paramSymbol: 'نق',
      min: 2,
      max: 10,
      relationKind: 'circle-area',
      formulaDisplay: 'م = ط × نق²',
    },
    'الدائرة'
  );
  assert.equal(sim?.type, 'slider-math');
  if (sim?.type === 'slider-math') {
    assert.equal(sim.relationKind, 'circle-area');
    assert.equal(sim.min, 2);
  }

  const bad = sanitizeSimulationPayload({ type: 'unknown-sim' }, 'x');
  assert.equal(bad, undefined);
});

test('transcodeVideoToMp4 produces a verified H.264/AAC MP4 with ffprobe confirmation', async () => {
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'afh-test-src-'));
  const sampleWebm = path.join(tmp, 'sample.webm');
  try {
    await execFileAsync('/usr/bin/ffmpeg', [
      '-y',
      '-f',
      'lavfi',
      '-i',
      'color=c=white:s=640x360:r=30:d=1',
      '-f',
      'lavfi',
      '-i',
      'anullsrc=r=44100:cl=mono',
      '-t',
      '1',
      '-c:v',
      'libvpx',
      '-c:a',
      'libopus',
      sampleWebm,
    ]);
    const inputBuf = await fs.readFile(sampleWebm);
    const result = await transcodeVideoToMp4({
      inputBuffer: inputBuf,
      width: 640,
      height: 360,
      fps: 30,
    });

    assert.ok(result.mp4Buffer.length > 1000);
    assert.equal(result.hasVideo, true);
    assert.equal(result.hasAudio, true);
    assert.equal(result.width, 640);
    assert.equal(result.height, 360);
    assert.ok(result.durationSec >= 0.8);
  } finally {
    await fs.rm(tmp, { recursive: true, force: true }).catch(() => {});
  }
});
