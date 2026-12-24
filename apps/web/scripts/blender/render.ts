/**
 * Middle part of `pnpm art:3d`: photographs the scenes with Blender. Without names it takes all of them, about 25 minutes with a graphics card.
 *   pnpm art:render                       everything
 *   pnpm art:render scenes course-a1      one picture of one module
 * BLENDER names the program when it is not on the PATH.
 */
import { spawn } from 'node:child_process';
import path from 'node:path';

const blender = process.env.BLENDER ?? 'blender';
const run = (module: string, names: string[]) =>
  new Promise<void>((done, fail) => {
    const script = path.join(import.meta.dirname, 'run.py');
    const task = spawn(blender, ['-b', '--factory-startup', '--python-exit-code', '1', '-P', script, '--', module, ...names], {
      stdio: ['ignore', 'pipe', 'inherit'],
    });
    task.stdout.on('data', (text: Buffer) => {
      for (const line of text.toString().split('\n')) if (/^PICTURE|Error|Traceback/.test(line)) console.log(line.trim());
    });
    task.on('error', () => fail(new Error(`Blender did not start. Set BLENDER to the path of blender.exe (now: ${blender}).`)));
    task.on('exit', (code) => (code ? fail(new Error(`${module} stopped with code ${code}`)) : done()));
  });

const [module, ...names] = process.argv.slice(2);
if (module) await run(module, names);
else {
  // Two at a time: one alone leaves the graphics card idle while it builds the next scene.
  const queue = ['heroes', 'characters', 'scenes', 'medals', 'models'];
  await Promise.all(
    [0, 1].map(async () => {
      for (let next = queue.shift(); next; next = queue.shift()) await run(next, []);
    }),
  );
}
