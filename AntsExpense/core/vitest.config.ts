import { defineConfig } from 'vitest/config';

// ES: Config de Vitest. Umbral duro >=80% SOLO en domain/ y application/.
// EN: Vitest config. Hard >=80% threshold ONLY on domain/ and application/.
export default defineConfig({
  // ES: node:sqlite es un built-in -> no lo procese Vite, déjelo a Node. EN: leave built-in to Node.
  ssr: {
    external: ['node:sqlite'],
  },
  test: {
    server: {
      deps: {
        external: ['node:sqlite'],
      },
    },
    include: ['test/**/*.test.ts'],
    environment: 'node',
    // ES: node:sqlite es experimental en Node 22/24 -> pasa el flag a los workers.
    // EN: node:sqlite is experimental on Node 22/24 -> pass the flag to workers.
    pool: 'forks',
    poolOptions: {
      forks: {
        execArgv: ['--experimental-sqlite'],
      },
    },
    coverage: {
      provider: 'v8',
      // ES: El umbral mide SOLO lógica de negocio (dominio + aplicación).
      // EN: Threshold measures ONLY business logic (domain + application).
      include: ['src/budget/domain/**', 'src/budget/application/**'],
      // ES: Adaptador SQLite, composición y CLI fuera del umbral (cubiertos por contract test/smoke).
      // EN: SQLite adapter, composition and CLI excluded from threshold.
      exclude: [
        'src/budget/infrastructure/**',
        'src/budget/cli/**',
        '**/*.test.ts',
        '**/index.ts',
      ],
      reporter: ['text', 'text-summary'],
      thresholds: {
        lines: 80,
        branches: 80,
        functions: 80,
        statements: 80,
      },
    },
  },
});
