import { spawn } from 'node:child_process';

const processes = [];

function launch(name, command, args) {
  const proc = spawn(command, args, {
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });
  proc.on('exit', (code) => {
    if (code !== null && code !== 0) {
      console.error(`[${name}] exited with code ${code}`);
    }
  });
  processes.push(proc);
  return proc;
}

launch('backend', 'npm', ['--prefix', 'backend', 'run', 'dev']);
launch('frontend', 'npm', ['--prefix', 'frontend', 'run', 'dev']);

function shutdown() {
  for (const proc of processes) {
    if (!proc.killed) {
      proc.kill();
    }
  }
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
