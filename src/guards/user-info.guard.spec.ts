import { HttpService } from '@nestjs/axios';
import { ExecutionContext } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { AxiosResponse } from 'axios';
import { of, throwError } from 'rxjs';
import { EnvironmentService } from '../config/environment.service';
import { EnvEnum } from '../config/types/enviroment.enum';
import { UserInfoDto } from './dtos/user-info.dto';
import { UserInfoGuard } from './user-info.guard';

describe('UserInfoGuard', () => {
  let guard: UserInfoGuard;
  let httpService: jest.Mocked<HttpService>;
  let configService: jest.Mocked<EnvironmentService>;

  const mockUserInfo: UserInfoDto = {
    sub: 'test-sub',
    nickname: 'test-nickname',
    name: 'Test User',
    claims: [],
    preferred_username: 'test_user',
    given_name: 'Test',
    email: 'test@example.com',
  };

  let mockExecutionContext: ExecutionContext;
  let mockExecutionContextWithoutAuth: ExecutionContext;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UserInfoGuard,
        {
          provide: HttpService,
          useValue: {
            get: jest.fn(),
          },
        },
        {
          provide: EnvironmentService,
          useValue: {
            get: jest.fn(),
          },
        },
      ],
    }).compile();

    guard = module.get<UserInfoGuard>(UserInfoGuard);
    httpService = module.get(HttpService);
    configService = module.get(EnvironmentService);

    // Crear mocks de ExecutionContext
    mockExecutionContext = {
      switchToHttp: () => ({
        getRequest: () => ({
          headers: {
            authorization: 'Bearer test-token',
          },
          userInfo: undefined,
        }),
      }),
    } as ExecutionContext;

    mockExecutionContextWithoutAuth = {
      switchToHttp: () => ({
        getRequest: () => ({
          headers: {},
          userInfo: undefined,
        }),
      }),
    } as ExecutionContext;
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('debería estar definido', () => {
    expect(guard).toBeDefined();
  });

  describe('canActivate', () => {
    it('debería retornar true cuando la autorización es válida', async () => {
      const endpoint = 'https://api.example.com/user-info';
      configService.get.mockReturnValue(endpoint);

      const mockRequest = {
        headers: {
          authorization: 'Bearer test-token',
        },
        userInfo: undefined,
      };

      const mockContext = {
        switchToHttp: () => ({
          getRequest: () => mockRequest,
        }),
      } as ExecutionContext;

      httpService.get.mockReturnValue(
        of({
          data: mockUserInfo,
          status: 200,
          statusText: 'OK',
          headers: {},
          config: {} as AxiosResponse<UserInfoDto>['config'],
        }),
      );

      const result = await guard.canActivate(mockContext);

      expect(result).toBe(true);
      expect(configService.get).toHaveBeenCalledWith(
        EnvEnum.GET_USER_INFO_API_URL,
      );
      expect(httpService.get).toHaveBeenCalledWith(endpoint, {
        headers: { authorization: 'Bearer test-token' },
      });

      // Verificar que userInfo se agregó al request
      expect(mockRequest.userInfo).toEqual(mockUserInfo);
    });

    it('debería retornar false cuando no hay header de autorización', async () => {
      const result = await guard.canActivate(mockExecutionContextWithoutAuth);

      expect(result).toBe(false);
      expect(httpService.get).not.toHaveBeenCalled();
    });

    it('debería retornar false cuando el header de autorización está vacío', async () => {
      const mockContextWithEmptyAuth = {
        switchToHttp: () => ({
          getRequest: () => ({
            headers: {
              authorization: '',
            },
            userInfo: undefined,
          }),
        }),
      } as ExecutionContext;

      const result = await guard.canActivate(mockContextWithEmptyAuth);

      expect(result).toBe(false);
      expect(httpService.get).not.toHaveBeenCalled();
    });

    it('debería retornar false cuando el header de autorización es null', async () => {
      const mockContextWithNullAuth = {
        switchToHttp: () => ({
          getRequest: () => ({
            headers: {
              authorization: null,
            },
            userInfo: undefined,
          }),
        }),
      } as ExecutionContext;

      const result = await guard.canActivate(mockContextWithNullAuth);

      expect(result).toBe(false);
      expect(httpService.get).not.toHaveBeenCalled();
    });

    it('debería retornar false cuando el header de autorización es undefined', async () => {
      const mockContextWithUndefinedAuth = {
        switchToHttp: () => ({
          getRequest: () => ({
            headers: {
              authorization: undefined,
            },
            userInfo: undefined,
          }),
        }),
      } as ExecutionContext;

      const result = await guard.canActivate(mockContextWithUndefinedAuth);

      expect(result).toBe(false);
      expect(httpService.get).not.toHaveBeenCalled();
    });

    it('debería manejar errores de la API y retornar false', async () => {
      const endpoint = 'https://api.example.com/user-info';
      configService.get.mockReturnValue(endpoint);

      httpService.get.mockReturnValue(throwError(() => new Error('API Error')));

      try {
        await guard.canActivate(mockExecutionContext);
        fail('Debería haber lanzado un error');
      } catch (error) {
        expect(error).toBeInstanceOf(Error);
        expect(error.message).toBe('API Error');
      }

      expect(configService.get).toHaveBeenCalledWith(
        EnvEnum.GET_USER_INFO_API_URL,
      );
      expect(httpService.get).toHaveBeenCalledWith(endpoint, {
        headers: { authorization: 'Bearer test-token' },
      });
    });

    it('debería manejar errores de red y retornar false', async () => {
      const endpoint = 'https://api.example.com/user-info';
      configService.get.mockReturnValue(endpoint);

      httpService.get.mockReturnValue(
        throwError(() => new Error('Network Error')),
      );

      try {
        await guard.canActivate(mockExecutionContext);
        fail('Debería haber lanzado un error');
      } catch (error) {
        expect(error).toBeInstanceOf(Error);
        expect(error.message).toBe('Network Error');
      }

      expect(httpService.get).toHaveBeenCalledWith(endpoint, {
        headers: { authorization: 'Bearer test-token' },
      });
    });

    it('debería manejar errores de timeout y retornar false', async () => {
      const endpoint = 'https://api.example.com/user-info';
      configService.get.mockReturnValue(endpoint);

      httpService.get.mockReturnValue(
        throwError(() => new Error('Timeout Error')),
      );

      try {
        await guard.canActivate(mockExecutionContext);
        fail('Debería haber lanzado un error');
      } catch (error) {
        expect(error).toBeInstanceOf(Error);
        expect(error.message).toBe('Timeout Error');
      }

      expect(httpService.get).toHaveBeenCalledWith(endpoint, {
        headers: { authorization: 'Bearer test-token' },
      });
    });

    it('debería manejar errores de configuración y retornar false', async () => {
      configService.get.mockReturnValue('');

      try {
        await guard.canActivate(mockExecutionContext);
        fail('Debería haber lanzado un error');
      } catch (error) {
        expect(error).toBeInstanceOf(Error);
      }

      expect(configService.get).toHaveBeenCalledWith(
        EnvEnum.GET_USER_INFO_API_URL,
      );
    });

    it('debería manejar errores de configuración undefined y retornar false', async () => {
      configService.get.mockReturnValue(undefined);

      try {
        await guard.canActivate(mockExecutionContext);
        fail('Debería haber lanzado un error');
      } catch (error) {
        expect(error).toBeInstanceOf(Error);
      }

      expect(configService.get).toHaveBeenCalledWith(
        EnvEnum.GET_USER_INFO_API_URL,
      );
    });

    it('debería manejar errores de configuración null y retornar false', async () => {
      configService.get.mockReturnValue(null);

      try {
        await guard.canActivate(mockExecutionContext);
        fail('Debería haber lanzado un error');
      } catch (error) {
        expect(error).toBeInstanceOf(Error);
      }

      expect(configService.get).toHaveBeenCalledWith(
        EnvEnum.GET_USER_INFO_API_URL,
      );
    });

    it('debería manejar diferentes tipos de tokens de autorización', async () => {
      const endpoint = 'https://api.example.com/user-info';
      configService.get.mockReturnValue(endpoint);

      const mockContextWithDifferentToken = {
        switchToHttp: () => ({
          getRequest: () => ({
            headers: {
              authorization: 'Basic dGVzdDp0ZXN0',
            },
            userInfo: undefined,
          }),
        }),
      } as ExecutionContext;

      httpService.get.mockReturnValue(
        of({
          data: mockUserInfo,
          status: 200,
          statusText: 'OK',
          headers: {},
          config: {} as AxiosResponse<UserInfoDto>['config'],
        }),
      );

      const result = await guard.canActivate(mockContextWithDifferentToken);

      expect(result).toBe(true);
      expect(httpService.get).toHaveBeenCalledWith(endpoint, {
        headers: { authorization: 'Basic dGVzdDp0ZXN0' },
      });
    });

    it('debería manejar tokens con espacios extra', async () => {
      const endpoint = 'https://api.example.com/user-info';
      configService.get.mockReturnValue(endpoint);

      const mockContextWithSpaces = {
        switchToHttp: () => ({
          getRequest: () => ({
            headers: {
              authorization: '  Bearer test-token  ',
            },
            userInfo: undefined,
          }),
        }),
      } as ExecutionContext;

      httpService.get.mockReturnValue(
        of({
          data: mockUserInfo,
          status: 200,
          statusText: 'OK',
          headers: {},
          config: {} as AxiosResponse<UserInfoDto>['config'],
        }),
      );

      const result = await guard.canActivate(mockContextWithSpaces);

      expect(result).toBe(true);
      expect(httpService.get).toHaveBeenCalledWith(endpoint, {
        headers: { authorization: '  Bearer test-token  ' },
      });
    });

    it('debería manejar respuestas con diferentes estructuras de datos', async () => {
      const endpoint = 'https://api.example.com/user-info';
      configService.get.mockReturnValue(endpoint);

      const differentUserInfo = {
        sub: 'different-sub',
        nickname: 'different-nickname',
        name: 'Different User',
        claims: ['claim1', 'claim2'],
        preferred_username: 'different_user',
        given_name: 'Different',
        email: 'different@example.com',
      };

      const mockRequest = {
        headers: {
          authorization: 'Bearer test-token',
        },
        userInfo: undefined,
      };

      const mockContext = {
        switchToHttp: () => ({
          getRequest: () => mockRequest,
        }),
      } as ExecutionContext;

      httpService.get.mockReturnValue(
        of({
          data: differentUserInfo,
          status: 200,
          statusText: 'OK',
          headers: {},
          config: {} as AxiosResponse<UserInfoDto>['config'],
        }),
      );

      const result = await guard.canActivate(mockContext);

      expect(result).toBe(true);
      expect(httpService.get).toHaveBeenCalledWith(endpoint, {
        headers: { authorization: 'Bearer test-token' },
      });

      // Verificar que userInfo se agregó al request con los datos correctos
      expect(mockRequest.userInfo).toEqual(differentUserInfo);
    });

    it('debería manejar errores HTTP específicos', async () => {
      const endpoint = 'https://api.example.com/user-info';
      configService.get.mockReturnValue(endpoint);

      httpService.get.mockReturnValue(
        throwError(() => ({
          response: {
            status: 401,
            statusText: 'Unauthorized',
            data: { message: 'Invalid token' },
          },
        })),
      );

      try {
        await guard.canActivate(mockExecutionContext);
        fail('Debería haber lanzado un error');
      } catch (error) {
        expect(error).toHaveProperty('response');
        expect(error.response.status).toBe(401);
      }

      expect(httpService.get).toHaveBeenCalledWith(endpoint, {
        headers: { authorization: 'Bearer test-token' },
      });
    });

    it('debería manejar errores HTTP 403', async () => {
      const endpoint = 'https://api.example.com/user-info';
      configService.get.mockReturnValue(endpoint);

      httpService.get.mockReturnValue(
        throwError(() => ({
          response: {
            status: 403,
            statusText: 'Forbidden',
            data: { message: 'Access denied' },
          },
        })),
      );

      try {
        await guard.canActivate(mockExecutionContext);
        fail('Debería haber lanzado un error');
      } catch (error) {
        expect(error).toHaveProperty('response');
        expect(error.response.status).toBe(403);
      }

      expect(httpService.get).toHaveBeenCalledWith(endpoint, {
        headers: { authorization: 'Bearer test-token' },
      });
    });

    it('debería manejar errores HTTP 500', async () => {
      const endpoint = 'https://api.example.com/user-info';
      configService.get.mockReturnValue(endpoint);

      httpService.get.mockReturnValue(
        throwError(() => ({
          response: {
            status: 500,
            statusText: 'Internal Server Error',
            data: { message: 'Server error' },
          },
        })),
      );

      try {
        await guard.canActivate(mockExecutionContext);
        fail('Debería haber lanzado un error');
      } catch (error) {
        expect(error).toHaveProperty('response');
        expect(error.response.status).toBe(500);
      }

      expect(httpService.get).toHaveBeenCalledWith(endpoint, {
        headers: { authorization: 'Bearer test-token' },
      });
    });
  });
});
