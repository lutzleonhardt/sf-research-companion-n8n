import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const repositoryRoot = fileURLToPath(new URL('../..', import.meta.url));

/** vitest global setup: compiles the node modules, so that no test reads a stale build. */
export default function buildNodes(): void {
  execSync('npm run --silent build', { cwd: repositoryRoot, stdio: 'inherit' });
}
