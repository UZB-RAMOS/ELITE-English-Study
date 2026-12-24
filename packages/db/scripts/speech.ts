/**
 * Records the SAMPLE lesson audio with a voice of Windows: `pnpm speech`. Existing files are kept, so real recordings are safe.
 * The school should replace these files with a real speaker before the launch (docs/ASSETS.md).
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spokenTexts } from '../prisma/content';

if (process.platform !== 'win32') throw new Error('The sample voice needs Windows. Without the files the site reads the text with the voice of the browser.');
const root = path.resolve(import.meta.dirname, '../../../apps/web/public');
const jobs = spokenTexts()
  .map((item) => ({ file: path.join(root, item.path), text: item.text }))
  .filter(({ file }) => !existsSync(file));
for (const { file } of jobs) mkdirSync(path.dirname(file), { recursive: true });
const list = path.join(mkdtempSync(path.join(tmpdir(), 'speech-')), 'jobs.json');
writeFileSync(list, JSON.stringify(jobs));
const script = `
Add-Type -AssemblyName System.Speech
$voice = New-Object System.Speech.Synthesis.SpeechSynthesizer
$voice.SelectVoiceByHints('NotSet', 'NotSet', 0, [Globalization.CultureInfo]'en-US')
$voice.Rate = -1
$format = New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo(16000, 'Sixteen', 'Mono')
foreach ($job in (Get-Content -Raw -Encoding UTF8 $env:SPEECH_JOBS | ConvertFrom-Json)) {
  $voice.SetOutputToWaveFile($job.file, $format)
  $voice.Speak($job.text)
}
$voice.Dispose()`;
const run = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-EncodedCommand', Buffer.from(script, 'utf16le').toString('base64')], {
  env: { ...process.env, SPEECH_JOBS: list },
  encoding: 'utf8',
});
const missing = jobs.filter(({ file }) => !existsSync(file));
if (missing.length) throw new Error(`${missing.length} files were not recorded. ${run.stderr.slice(0, 500)}`);
console.log(`${jobs.length} sample recordings are ready`);
