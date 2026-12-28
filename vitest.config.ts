import { defineConfig } from 'vitest/config';
import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-plugin';

export default defineConfig(async () => {
  const migrations = await readD1Migrations('migrations');
  return {
    plugins: [
      cloudflareTest({
        remoteBindings: false,
        wrangler: { configPath: './wrangler.jsonc' },
        miniflare: { bindings: { TEST_MIGRATIONS: migrations, SERVER_SECRET: 'test-secret', JUDGE_FAKE: '1', JUDGE_PASS: 'test-judge-pass' } },
      }),
    ],
    test: {
      include: ['server/test/**/*.test.ts'],
      setupFiles: ['server/test/setup.ts'],
    },
  };
});
