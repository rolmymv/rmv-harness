// ES: Flat config de ESLint. Hace VERIFICABLE la regla de dependencia hexagonal.
// EN: ESLint flat config. Makes the hexagonal dependency rule verifiable.
import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import boundaries from 'eslint-plugin-boundaries';

export default tseslint.config(
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['src/**/*.ts', 'test/**/*.ts'],
    plugins: { boundaries },
    settings: {
      // ES: Cada carpeta de capa es un "elemento" con tipo. EN: Each layer folder is a typed element.
      'boundaries/elements': [
        { type: 'domain', pattern: 'src/budget/domain/*' },
        { type: 'application', pattern: 'src/budget/application/*' },
        { type: 'infrastructure', pattern: 'src/budget/infrastructure/*' },
        { type: 'cli', pattern: 'src/budget/cli/*' },
      ],
    },
    rules: {
      // ES: La regla de dependencia apunta SIEMPRE al dominio.
      // EN: The dependency rule always points to the domain.
      'boundaries/element-types': [
        'error',
        {
          default: 'disallow',
          rules: [
            // ES: domain es puro: no importa de ninguna otra capa. EN: domain is pure.
            { from: 'domain', allow: ['domain'] },
            // ES: application depende de domain (+ sus puertos), nunca de infra.
            // EN: application depends on domain, never on infrastructure.
            { from: 'application', allow: ['domain', 'application'] },
            // ES: infrastructure implementa puertos y mapea dominio. EN: infra implements ports.
            { from: 'infrastructure', allow: ['domain', 'application', 'infrastructure'] },
            // ES: cli/composition root ensambla todo. EN: cli/composition root wires everything.
            { from: 'cli', allow: ['domain', 'application', 'infrastructure', 'cli'] },
          ],
        },
      ],
    },
  },
  {
    // ES: Los tests pueden tocar cualquier capa. EN: Tests may reach any layer.
    files: ['test/**/*.ts'],
    rules: { 'boundaries/element-types': 'off' },
  },
  {
    ignores: ['node_modules', 'coverage', 'dist'],
  },
);
