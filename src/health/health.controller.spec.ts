import { Test, TestingModule } from '@nestjs/testing';
import {
  HealthCheckService,
  TypeOrmHealthIndicator,
  HealthIndicatorResult,
  HealthCheckResult,
} from '@nestjs/terminus';
import { HealthController } from './health.controller';

describe('HealthController', () => {
  let healthController: HealthController;
  let healthCheckService: HealthCheckService;
  let typeOrmHealthIndicator: TypeOrmHealthIndicator;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [
        {
          provide: HealthCheckService,
          useValue: {
            check: jest.fn(),
          },
        },
        {
          provide: TypeOrmHealthIndicator,
          useValue: {
            pingCheck: jest.fn(),
          },
        },
      ],
    }).compile();

    healthController = module.get<HealthController>(HealthController);
    healthCheckService = module.get<HealthCheckService>(HealthCheckService);
    typeOrmHealthIndicator = module.get<TypeOrmHealthIndicator>(
      TypeOrmHealthIndicator,
    );
  });

  it('should be defined', () => {
    expect(healthController).toBeDefined();
  });

  describe('check', () => {
    it('should call healthService.check with the correct indicator', async () => {
      const mockDatabaseResponse: HealthIndicatorResult = {
        database: {
          status: 'up', // HealthIndicatorStatus: 'up' | 'down'
        },
      };

      const mockHealthCheckResponse: HealthCheckResult = {
        status: 'ok', // HealthCheckStatus: 'ok' | 'error'
        info: mockDatabaseResponse,
        error: {},
        details: mockDatabaseResponse,
      };

      // Mocking the pingCheck method to return the mock response
      const pingCheckMock = jest
        .spyOn(typeOrmHealthIndicator, 'pingCheck')
        .mockResolvedValue(mockDatabaseResponse);

      // Mocking the check method to execute the pingCheck function
      jest
        .spyOn(healthCheckService, 'check')
        .mockImplementation((indicators) => {
          // Execute all health indicator functions provided
          const indicatorPromises = indicators.map((indicator) => indicator());
          return Promise.all(indicatorPromises).then(
            () => mockHealthCheckResponse,
          );
        });

      const result = await healthController.check();

      // Assertions
      expect(healthCheckService.check).toHaveBeenCalledWith([
        expect.any(Function), // Ensures the indicator functions are passed
      ]);
      expect(typeOrmHealthIndicator.pingCheck).toHaveBeenCalledWith(
        'database',
        { timeout: 1500 },
      );
      expect(result).toEqual(mockHealthCheckResponse);

      // Clean up mocks
      pingCheckMock.mockRestore();
    });
  });
});
