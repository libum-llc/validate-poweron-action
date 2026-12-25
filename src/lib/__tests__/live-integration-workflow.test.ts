import { readFileSync } from 'fs';
import * as path from 'path';
const { load } = require('js-yaml');
const workflow = load(
  readFileSync(
    path.join(__dirname, '../../../.github/workflows/live-integration.yml'),
    'utf8',
  ),
);
const job = workflow.jobs.symitar;
const steps = job.steps as Array<{
  id?: string;
  uses?: string;
  run?: string;
  if?: string;
  'continue-on-error'?: boolean;
  with?: Record<string, string>;
  env?: Record<string, string>;
}>;
const actions = steps.filter((step) => step.uses === './');

describe('live connector coverage and authentication safety', () => {
  it('bounds credential-free preflight without selecting Windows WSL Bash', () => {
    const preflight = job.steps.find(
      (step: { run?: string }) =>
        step.run === 'node scripts/integration/preflight.js',
    );
    expect(preflight['timeout-minutes']).toBe(1);
    expect(preflight.shell).toBeUndefined();
  });
  it('only accepts main pushes and main dispatches', () => {
    expect(Object.keys(workflow.on).sort()).toEqual([
      'push',
      'workflow_dispatch',
    ]);
    expect(workflow.on.push.branches).toEqual(['main']);
    expect(job.if).toContain("github.ref == 'refs/heads/main'");
    expect(job.if).toContain('github.run_attempt == 1');
    expect(job.strategy).toBeUndefined();
    expect(workflow.concurrency['cancel-in-progress']).toBe(false);
  });
  it('tests the committed bundle through only the default connector', () => {
    for (const step of actions) {
      expect(step.with?.['ssh-host-key']).toBe(
        '${{ vars.SYMITAR_SSH_HOST_KEY }}',
      );
      expect(step.with).not.toHaveProperty('connection-type');
      expect(step.with).not.toHaveProperty('symitar-app-port');
      expect(step.with?.['api-key']).toBe('poweron-pipelines-live-test-only');
      expect(step.env?.NODE_OPTIONS).toBe(
        '--require ./scripts/integration/preload-license.js',
      );
      for (const key of [
        'ssh-password',
        'symitar-user-password',
        'symitar-hostname',
        'ssh-username',
        'sym-number',
        'symitar-user-number',
      ])
        expect(step.with?.[key]).toMatch(/^\$\{\{ secrets\./);
    }
    expect(steps.some((step) => step.run?.includes('pnpm build'))).toBe(false);
  });
  it('never runs a connecting step unconditionally after failure', () => {
    for (const step of steps.filter(
      (s) =>
        s.uses === './' ||
        /fixtures.js (check-absent|cleanup)/.test(s.run || ''),
    )) {
      expect(step.if).toBeUndefined();
    }
  });
  it('retains hash comparison, no-op, real git selection, and aggregated compiler failures', () => {
    expect(actions.map((step) => step.id)).toEqual([
      'valid',
      'noop',
      'git_selection',
      'invalid_selection',
    ]);
    expect(actions[2].with?.['target-branch']).toBe('live-fixture-base');
    expect(actions[2].with?.['validate-ignore']).toContain('\n');
    expect(actions[3].with?.['preserve-server-files']).toContain('\n');
    expect(actions.filter((step) => step['continue-on-error'])).toEqual([
      actions.at(-1),
    ]);
    expect(
      steps.find((step) => step.env?.EXPECTED === 'failure/2/0/2'),
    ).toBeDefined();
  });
});

describe('publication controls', () => {
  const readWorkflow = (name: string) =>
    load(
      readFileSync(
        path.join(__dirname, '../../../.github/workflows', name),
        'utf8',
      ),
    );

  it('verifies the same revision before granting write access', () => {
    const release = readWorkflow('publish.yml');
    expect(release.permissions).toEqual({ contents: 'read' });
    expect(release.jobs.verify.uses).toBe('./.github/workflows/ci.yml');
    expect(release.jobs.publish.needs).toBe('verify');
    expect(release.jobs.publish.if).toBe("github.ref == 'refs/heads/main'");
    expect(release.jobs.publish.steps[0].with['persist-credentials']).toBe(
      false,
    );
  });

  it('keeps the private package store out of Actions caches', () => {
    const ci = readWorkflow('ci.yml');
    const setup = ci.jobs.test.steps.find((step: { uses?: string }) =>
      step.uses?.startsWith('actions/setup-node@'),
    );
    expect(setup.with).not.toHaveProperty('cache');
    expect(setup.with['package-manager-cache']).toBe(false);
  });
});
