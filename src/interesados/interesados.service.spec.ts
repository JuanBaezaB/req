import { HttpService } from '@nestjs/axios';
import { Cache, CACHE_MANAGER } from '@nestjs/cache-manager';
import { Test } from '@nestjs/testing';
import { AxiosResponse } from 'axios';
import axiosRetry from 'axios-retry';
import { of, throwError } from 'rxjs';
import { EnvironmentService } from '../config/environment.service';
import { EnvEnum } from '../config/types/enviroment.enum';
import NotificacionesEnum from '../notificaciones/enum/notificaciones.enum';
import { RequerimientoDto } from '../requerimientos/dto/requerimiento.dto';
import { InteresadoDto } from './dto/interesado.dto';
import { InteresadosService } from './interesados.service';

jest.mock('axios-retry', () => {
  const isNetworkError = jest.fn().mockImplementation((error) => {
    return error.isNetworkError;
  });
  return {
    __esModule: true,
    default: jest.fn(),
    isNetworkError,
  };
});

describe('InteresadosService', () => {
  let service: InteresadosService;
  let httpService: HttpService;
  let configService: EnvironmentService;
  let cacheManager: Cache;

  const mockEnvironmentService = {
    get: jest.fn(),
  };

  const mockHttpService = {
    get: jest.fn(),
    axiosRef: {},
  };

  const mockCacheManager = {
    get: jest.fn(),
    set: jest.fn(),
  };

  const mockInteresados: InteresadoDto[] = [
    {
      id: '1',
      rutEmpresa: '12345678',
      correoTitular: 'test1@test.com',
      correoSuplente: 'sup1@test.com',
      correoFacturacion: 'fact1@test.com',
      correoGerente: 'ger1@test.com',
    },
    {
      id: '2',
      rutEmpresa: '87654321',
      correoTitular: 'test2@test.com',
      correoSuplente: 'sup2@test.com',
      correoFacturacion: 'fact2@test.com',
      correoGerente: 'ger2@test.com',
    },
  ];

  beforeEach(async () => {
    jest.clearAllMocks();

    const moduleRef = await Test.createTestingModule({
      providers: [
        InteresadosService,
        {
          provide: HttpService,
          useValue: mockHttpService,
        },
        {
          provide: EnvironmentService,
          useValue: mockEnvironmentService,
        },
        {
          provide: CACHE_MANAGER,
          useValue: mockCacheManager,
        },
      ],
    }).compile();

    service = moduleRef.get<InteresadosService>(InteresadosService);
    configService = moduleRef.get<EnvironmentService>(EnvironmentService);
    httpService = moduleRef.get<HttpService>(HttpService);
    cacheManager = moduleRef.get(CACHE_MANAGER);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('constructor', () => {
    it('should configure axios-retry with proper options', () => {
      const axiosRetryMock = axiosRetry as unknown as jest.Mock;
      const lastCall =
        axiosRetryMock.mock.calls[axiosRetryMock.mock.calls.length - 1];
      const [, options] = lastCall;

      // Mock environment service responses
      mockEnvironmentService.get.mockImplementation((key: EnvEnum) => {
        if (key === EnvEnum.TODO_AXIOS_DELAY) return 100;
        if (key === EnvEnum.TODO_AXIOS_RETRIES) return 3;
        return undefined;
      });

      // Verify retryDelay uses environment value
      expect(options.retryDelay()).toBe(100);

      // Verify retryCondition only for GET and network error
      const ok = options.retryCondition({
        config: { method: 'get' },
        isNetworkError: true,
      });
      const notGet = options.retryCondition({
        config: { method: 'post' },
        isNetworkError: true,
      });
      const notNetwork = options.retryCondition({
        config: { method: 'get' },
        isNetworkError: false,
      });
      const noConfig = options.retryCondition({
        isNetworkError: true,
      });

      expect(ok).toBe(true);
      expect(notGet).toBe(false);
      expect(notNetwork).toBe(false);
      expect(noConfig).toBe(false);
    });
  });

  describe('obtenerInteresado', () => {
    it('should get an interesado successfully', async () => {
      const interesadoData: InteresadoDto = {
        id: '1',
        rutEmpresa: '12345678',
        correoTitular: 'test@test.com',
      };

      const response: AxiosResponse<{ interesado: InteresadoDto }> = {
        data: { interesado: interesadoData },
        status: 200,
        statusText: 'OK',
        headers: {},
        config: {} as AxiosResponse<{ interesado: InteresadoDto }>['config'],
      };

      jest.spyOn(httpService, 'get').mockReturnValue(of(response));
      jest
        .spyOn(mockEnvironmentService, 'get')
        .mockReturnValueOnce('http://localhost:3000/interesados/{id}');

      const result = await service.obtenerInteresado('1');

      expect(httpService.get).toHaveBeenCalledWith(
        'http://localhost:3000/interesados/1',
      );
      expect(result).toEqual(interesadoData);
    });

    it('should handle HTTP errors', async () => {
      const error = new Error('Network error');
      jest.spyOn(httpService, 'get').mockReturnValue(throwError(() => error));
      jest
        .spyOn(mockEnvironmentService, 'get')
        .mockReturnValueOnce('http://localhost:3000/interesados/{id}');

      await expect(service.obtenerInteresado('1')).rejects.toThrow(
        'Network error',
      );
    });
  });

  describe('obtenerInteresados', () => {
    it('should return cached data when available', async () => {
      const cachedData = [mockInteresados[0]];
      const endpoint = 'http://localhost:3000/interesados';

      mockCacheManager.get.mockResolvedValue(cachedData);
      jest
        .spyOn(mockEnvironmentService, 'get')
        .mockReturnValueOnce(endpoint)
        .mockReturnValueOnce(3600);

      const result = await service.obtenerInteresados();

      expect(cacheManager.get).toHaveBeenCalledWith(endpoint);
      expect(result).toEqual(cachedData);
      expect(httpService.get).not.toHaveBeenCalled();
    });

    it('should fetch from API and cache when no cached data', async () => {
      const endpoint = 'http://localhost:3000/interesados';
      const cacheTTL = 3600;

      const response: AxiosResponse<InteresadoDto[]> = {
        data: mockInteresados,
        status: 200,
        statusText: 'OK',
        headers: {},
        config: {} as AxiosResponse<InteresadoDto[]>['config'],
      };

      mockCacheManager.get.mockResolvedValue(null);
      jest.spyOn(httpService, 'get').mockReturnValue(of(response));
      jest
        .spyOn(mockEnvironmentService, 'get')
        .mockReturnValueOnce(endpoint)
        .mockReturnValueOnce(cacheTTL);

      const result = await service.obtenerInteresados();

      expect(cacheManager.get).toHaveBeenCalledWith(endpoint);
      expect(httpService.get).toHaveBeenCalledWith(endpoint);
      expect(cacheManager.set).toHaveBeenCalledWith(
        endpoint,
        mockInteresados,
        cacheTTL,
      );
      expect(result).toEqual(mockInteresados);
    });

    it('should handle HTTP errors', async () => {
      const endpoint = 'http://localhost:3000/interesados';
      const error = new Error('Network error');

      mockCacheManager.get.mockResolvedValue(null);
      jest.spyOn(httpService, 'get').mockReturnValue(throwError(() => error));
      jest
        .spyOn(mockEnvironmentService, 'get')
        .mockReturnValueOnce(endpoint)
        .mockReturnValueOnce(3600);

      await expect(service.obtenerInteresados()).rejects.toThrow(
        'Network error',
      );
    });
  });

  describe('obtenerInteresadosMap', () => {
    it('should return a Map with interesados', async () => {
      jest
        .spyOn(service, 'obtenerInteresados')
        .mockResolvedValue(mockInteresados);

      const result = await service.obtenerInteresadosMap();

      expect(result).toBeInstanceOf(Map);
      expect(result.get('1')).toEqual(mockInteresados[0]);
      expect(result.get('2')).toEqual(mockInteresados[1]);
    });

    it('should handle empty interesados array', async () => {
      jest.spyOn(service, 'obtenerInteresados').mockResolvedValue([]);

      const result = await service.obtenerInteresadosMap();

      expect(result).toBeInstanceOf(Map);
      expect(result.size).toBe(0);
    });
  });

  describe('obtenerInteresadosPorIds', () => {
    it('should get interesados by IDs in batches', async () => {
      const ids = ['1', '2', '3', '4', '5'];
      const MAX_BLOQUE = 2;

      jest.spyOn(configService, 'get').mockReturnValue(MAX_BLOQUE);
      jest
        .spyOn(service, 'obtenerInteresado')
        .mockResolvedValueOnce(mockInteresados[0])
        .mockResolvedValueOnce(mockInteresados[1])
        .mockResolvedValueOnce(mockInteresados[0])
        .mockResolvedValueOnce(mockInteresados[1])
        .mockResolvedValueOnce(mockInteresados[0]);

      const result = await service.obtenerInteresadosPorIds(ids);

      expect(configService.get).toHaveBeenCalledWith(
        EnvEnum.INTERESADOS_MAX_CONCURRENTS,
      );
      expect(service.obtenerInteresado).toHaveBeenCalledTimes(5);
      expect(result).toHaveLength(5);
    });

    it('should filter out null results from failed requests', async () => {
      const ids = ['1', '2', '3'];
      const MAX_BLOQUE = 2;

      jest.spyOn(configService, 'get').mockReturnValue(MAX_BLOQUE);
      jest
        .spyOn(service, 'obtenerInteresado')
        .mockResolvedValueOnce(mockInteresados[0])
        .mockRejectedValueOnce(new Error('Not found'))
        .mockResolvedValueOnce(mockInteresados[1]);

      const result = await service.obtenerInteresadosPorIds(ids);

      expect(service.obtenerInteresado).toHaveBeenCalledTimes(3);
      expect(result).toHaveLength(2);
      expect(result).toEqual([mockInteresados[0], mockInteresados[1]]);
    });

    it('should handle empty IDs array', async () => {
      jest.spyOn(configService, 'get').mockReturnValue(2);
      const obtenerInteresadoSpy = jest.spyOn(service, 'obtenerInteresado');

      const result = await service.obtenerInteresadosPorIds([]);

      expect(result).toEqual([]);
      expect(obtenerInteresadoSpy).not.toHaveBeenCalled();
    });

    it('should handle single batch when IDs fit in one batch', async () => {
      const ids = ['1', '2'];
      const MAX_BLOQUE = 5;

      jest.spyOn(configService, 'get').mockReturnValue(MAX_BLOQUE);
      jest
        .spyOn(service, 'obtenerInteresado')
        .mockResolvedValueOnce(mockInteresados[0])
        .mockResolvedValueOnce(mockInteresados[1]);

      const result = await service.obtenerInteresadosPorIds(ids);

      expect(service.obtenerInteresado).toHaveBeenCalledTimes(2);
      expect(result).toEqual(mockInteresados);
    });
  });

  describe('obtenerCorreosDeInteresados', () => {
    const mockRequerimiento: RequerimientoDto = {
      titulo: 'Test Requerimiento',
      notificaciones: 0,
    };

    it('should return titular emails when TITULAR flag is set', () => {
      const requerimiento = {
        ...mockRequerimiento,
        notificaciones: NotificacionesEnum.TITULAR,
      };
      const interesados = [mockInteresados[0]];

      const result = service.obtenerCorreosDeInteresados(
        requerimiento,
        interesados,
      );

      expect(result).toEqual([mockInteresados[0].correoTitular]);
    });

    it('should return suplente emails when SUPLENTE flag is set', () => {
      const requerimiento = {
        ...mockRequerimiento,
        notificaciones: NotificacionesEnum.SUPLENTE,
      };
      const interesados = [mockInteresados[0]];

      const result = service.obtenerCorreosDeInteresados(
        requerimiento,
        interesados,
      );

      expect(result).toEqual([mockInteresados[0].correoSuplente]);
    });

    it('should return facturacion emails when FACTURACION flag is set', () => {
      const requerimiento = {
        ...mockRequerimiento,
        notificaciones: NotificacionesEnum.FACTURACION,
      };
      const interesados = [mockInteresados[0]];

      const result = service.obtenerCorreosDeInteresados(
        requerimiento,
        interesados,
      );

      expect(result).toEqual([mockInteresados[0].correoFacturacion]);
    });

    it('should return gerente emails when GERENTE_GENERAL flag is set', () => {
      const requerimiento = {
        ...mockRequerimiento,
        notificaciones: NotificacionesEnum.GERENTE_GENERAL,
      };
      const interesados = [mockInteresados[0]];

      const result = service.obtenerCorreosDeInteresados(
        requerimiento,
        interesados,
      );

      expect(result).toEqual([mockInteresados[0].correoGerente]);
    });

    it('should return all flagged emails when multiple flags are set', () => {
      const requerimiento = {
        ...mockRequerimiento,
        notificaciones:
          NotificacionesEnum.TITULAR |
          NotificacionesEnum.SUPLENTE |
          NotificacionesEnum.FACTURACION |
          NotificacionesEnum.GERENTE_GENERAL,
      };
      const interesados = [mockInteresados[0]];

      const result = service.obtenerCorreosDeInteresados(
        requerimiento,
        interesados,
      );

      expect(result).toEqual([
        mockInteresados[0].correoTitular,
        mockInteresados[0].correoSuplente,
        mockInteresados[0].correoFacturacion,
        mockInteresados[0].correoGerente,
      ]);
    });

    it('should filter out null and empty emails', () => {
      const interesados: InteresadoDto[] = [
        {
          id: '1',
          rutEmpresa: '123',
          correoTitular: 'tit1@test.com',
          correoSuplente: '',
          correoFacturacion: 'fact1@test.com',
          correoGerente: null as unknown as string,
        },
        {
          id: '2',
          rutEmpresa: '456',
          correoTitular: 'tit2@test.com',
          correoSuplente: 'sup2@test.com',
          correoFacturacion: undefined as unknown as string,
          correoGerente: 'ger2@test.com',
        },
      ];

      const requerimiento = {
        ...mockRequerimiento,
        notificaciones:
          NotificacionesEnum.TITULAR |
          NotificacionesEnum.SUPLENTE |
          NotificacionesEnum.FACTURACION |
          NotificacionesEnum.GERENTE_GENERAL,
      };

      const result = service.obtenerCorreosDeInteresados(
        requerimiento,
        interesados,
      );

      expect(result).toEqual([
        'tit1@test.com',
        'fact1@test.com',
        'tit2@test.com',
        'sup2@test.com',
        'ger2@test.com',
      ]);
    });

    it('should return empty array when no flags are set', () => {
      const requerimiento = { ...mockRequerimiento, notificaciones: 0 };
      const interesados = [mockInteresados[0]];

      const result = service.obtenerCorreosDeInteresados(
        requerimiento,
        interesados,
      );

      expect(result).toEqual([]);
    });

    it('should handle empty interesados array', () => {
      const requerimiento = {
        ...mockRequerimiento,
        notificaciones: NotificacionesEnum.TITULAR,
      };

      const result = service.obtenerCorreosDeInteresados(requerimiento, []);

      expect(result).toEqual([]);
    });

    it('should handle interesados with whitespace-only emails', () => {
      const interesados: InteresadoDto[] = [
        {
          id: '1',
          rutEmpresa: '123',
          correoTitular: '   ',
          correoSuplente: 'valid@test.com',
          correoFacturacion: undefined as unknown as string,
          correoGerente: undefined as unknown as string,
        },
      ];

      const requerimiento = {
        ...mockRequerimiento,
        notificaciones:
          NotificacionesEnum.TITULAR | NotificacionesEnum.SUPLENTE,
      };

      const result = service.obtenerCorreosDeInteresados(
        requerimiento,
        interesados,
      );

      expect(result).toEqual(['valid@test.com']);
    });

    it('should handle interesados with mixed valid and invalid emails', () => {
      const interesados: InteresadoDto[] = [
        {
          id: '1',
          rutEmpresa: '123',
          correoTitular: 'tit1@test.com',
          correoSuplente: null as unknown as string,
          correoFacturacion: '',
          correoGerente: 'ger1@test.com',
        },
        {
          id: '2',
          rutEmpresa: '456',
          correoTitular: undefined as unknown as string,
          correoSuplente: 'sup2@test.com',
          correoFacturacion: '   ',
          correoGerente: null as unknown as string,
        },
      ];

      const requerimiento = {
        ...mockRequerimiento,
        notificaciones:
          NotificacionesEnum.TITULAR |
          NotificacionesEnum.SUPLENTE |
          NotificacionesEnum.FACTURACION |
          NotificacionesEnum.GERENTE_GENERAL,
      };

      const result = service.obtenerCorreosDeInteresados(
        requerimiento,
        interesados,
      );

      expect(result).toEqual([
        'tit1@test.com',
        'ger1@test.com',
        'sup2@test.com',
      ]);
    });
  });
});
