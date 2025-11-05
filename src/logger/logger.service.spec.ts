import { Test, TestingModule } from '@nestjs/testing';
import { Logger } from 'winston';
import { EnvironmentService } from '../config/environment.service';
import { LoggerService } from './logger.service';

describe('LoggerService', () => {
  let service: LoggerService;
  let mockLogger: jest.Mocked<Logger>;
  let mockEnvironmentService: jest.Mocked<EnvironmentService>;

  const headers = {
    Authorization: 'Bearer test-token',
  } as unknown as Headers;

  beforeEach(async () => {
    mockLogger = {
      info: jest.fn(),
      error: jest.fn(),
      warn: jest.fn(),
      debug: jest.fn(),
      verbose: jest.fn(),
    } as unknown as jest.Mocked<Logger>;

    mockEnvironmentService = {
      get: jest.fn().mockReturnValue('info'),
      isProd: jest.fn().mockReturnValue(false),
    } as unknown as jest.Mocked<EnvironmentService>;

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LoggerService,
        {
          provide: EnvironmentService,
          useValue: mockEnvironmentService,
        },
      ],
      exports: [LoggerService],
    })
      .overrideProvider(LoggerService)
      .useValue(new LoggerService(mockEnvironmentService))
      .compile();

    service = module.get<LoggerService>(LoggerService);
    service['logger'] = mockLogger;
  });

  beforeAll(() => {
    jest.clearAllMocks();
  });

  it('The service should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('info', () => {
    it('should log info messages with headers', () => {
      const message = 'Test info message';
      service.info(message, headers);
      expect(mockLogger.info).toHaveBeenCalledTimes(1);
    });

    it('should log info messages without headers', () => {
      const message = 'Test info message without headers';
      service.info(message);
      expect(mockLogger.info).toHaveBeenCalledTimes(1);
    });
  });

  describe('error', () => {
    it('should log error messages with exception and headers', () => {
      const message = 'Test error message';
      const exception = new Error('Test exception');
      service.error(message, exception, headers);
      expect(mockLogger.error).toHaveBeenCalledTimes(1);
    });

    it('should log error messages with exception only', () => {
      const message = 'Test error message';
      const exception = new Error('Test exception');
      service.error(message, exception);
      expect(mockLogger.error).toHaveBeenCalledTimes(1);
    });
  });

  describe('warn', () => {
    it('should log warning messages', () => {
      const message = 'Test warn message';
      service.warn(message);
      expect(mockLogger.warn).toHaveBeenCalledTimes(1);
    });
  });

  describe('debug', () => {
    it('should log debug messages', () => {
      const message = 'Test debug message';
      service.debug(message);
      expect(mockLogger.debug).toHaveBeenCalledTimes(1);
    });
  });

  describe('verbose', () => {
    it('should log verbose messages', () => {
      const message = 'Test verbose message';
      service.verbose(message);
      expect(mockLogger.verbose).toHaveBeenCalledTimes(1);
    });
  });
});
