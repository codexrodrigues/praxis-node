import { Controller, Get } from '@nestjs/common';

@Controller(['version', ''])
export class VersionController {
  @Get()
  getVersion() {
    let name = '@praxis/api';
    let version = '0.0.0';
    try {
      // dist runtime: ../package.json; ts-node runtime: ../package.json as well
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const pkg = require('../package.json');
      name = pkg?.name || name;
      version = pkg?.version || version;
    } catch {}

    const sha = process.env.VERCEL_GIT_COMMIT_SHA || process.env.GITHUB_SHA || process.env.COMMIT_SHA || '';
    const commit = sha ? String(sha).slice(0, 7) : '';
    const buildTime = process.env.BUILD_TIME || new Date().toISOString();
    const runNum = process.env.BUILD_RUN_NUMBER || process.env.GITHUB_RUN_NUMBER || process.env.RUN_NUMBER || '0';
    const computedVersion = commit ? `${version}+${runNum}.${commit}` : `${version}+${runNum}`;

    return {
      name,
      version,
      computed: computedVersion,
      commit,
      buildTime,
    };
  }
}
