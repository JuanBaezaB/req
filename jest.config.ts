// jest.config.ts
import type { Config } from '@jest/types';
// Determinar si estamos en CI (GitLab CI/CD)
// secretlint-disable-next-line
const coverage = process.env.CI ? 90 : 20;
// Sync object
const config: Config.InitialOptions = {
  moduleFileExtensions: ['js', 'json', 'ts'],
  rootDir: 'src',
  testRegex: '.*\\.spec\\.ts$',
  transform: {
    '^.+\\.(t|j)s$': 'ts-jest',
  },
  collectCoverageFrom: ['**/*.(t|j)s'],
  coveragePathIgnorePatterns: [
    'src/main.ts',
    '.module.ts',
    'celdas/validators',
    'notificaciones/strategies',
    'notificaciones/factories',
    '.enum.ts',
    'src/exception-filters',
    'src/config',
    '.dto.ts',
    '.entity.ts',
    '.decorator.ts',
    '.interface.ts',
    'headers.request.ts',
  ],
  coverageReporters: ['text', 'text-summary', 'clover', 'cobertura'],
  coverageDirectory: '../coverage',
  testEnvironment: 'node',
  coverageThreshold: {
    global: {
      branches: coverage,
      functions: coverage,
      lines: coverage,
      statements: coverage,
    },
  },
  reporters: [
    'default',
    [
      'jest-junit',
      {
        suiteName: 'jest tests',
        outputDirectory: './test/',
        outputName: 'junit.xml',
      },
    ],
  ],
};
export default config;
