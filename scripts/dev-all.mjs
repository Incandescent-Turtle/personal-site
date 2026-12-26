import { spawn } from 'node:child_process';

const servers = ['dev:backend', 'dev'].map((script) =>
	spawn('npm', ['run', script], { detached: true, stdio: ['ignore', 'inherit', 'inherit'] }),
);

function stopAll() {
	for (const { pid } of servers) {
		try {
			process.kill(-pid, 'SIGTERM');
		} catch {
		}
	}
}

for (const server of servers) server.on('exit', stopAll);
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, stopAll);
