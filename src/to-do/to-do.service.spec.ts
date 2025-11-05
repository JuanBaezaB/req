import { HttpService } from '@nestjs/axios';
import { Test, TestingModule } from '@nestjs/testing';
import { AxiosResponse } from 'axios';
import axiosRetry from 'axios-retry';
import { of, throwError } from 'rxjs';
import { EnvironmentService } from '../config/environment.service';
import { EnvEnum } from '../config/types/enviroment.enum';
import { DestinatarioDto } from '../destinatarios/dto/destinatario.dto';
import { LoggerService } from '../logger/logger.service';
import { PlazoDto } from '../plazos/dto/plazo.dto';
import { RequerimientoDto } from '../requerimientos/dto/requerimiento.dto';
import { RequerimientoEntity } from '../requerimientos/entities/requerimiento.entity';
import { ToDoParcialDTO } from './dto/to-do-parcial.dto';
import { ToDoDto } from './dto/to-do.dto';
import { ToDoService } from './to-do.service';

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

describe('ToDoService', () => {
  let service: ToDoService;
  let httpService: HttpService;
  let configService: EnvironmentService;
  let loggerService: LoggerService;

  const mockHttpService = {
    post: jest.fn(),
    patch: jest.fn(),
    axiosRef: {},
  };
  const mockConfigService = {
    get: jest.fn(),
  };

  const mockLoggerService = {
    error: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ToDoService,
        { provide: HttpService, useValue: mockHttpService },
        { provide: EnvironmentService, useValue: mockConfigService },
        { provide: LoggerService, useValue: mockLoggerService },
      ],
    }).compile();

    service = module.get<ToDoService>(ToDoService);
    httpService = module.get<HttpService>(HttpService);
    configService = module.get<EnvironmentService>(EnvironmentService);
    loggerService = module.get<LoggerService>(LoggerService);
    jest.clearAllMocks();
  });

  it('debería estar definido', () => {
    expect(service).toBeDefined();
  });

  // Nota: No existe limit/pLimit en el servicio; se omite prueba de inicialización de limit.

  describe('Configuración de axios-retry', () => {
    it('debería configurar axios-retry con los parámetros correctos', () => {
      mockConfigService.get.mockImplementation((key: EnvEnum) => {
        if (key === EnvEnum.TODO_AXIOS_RETRIES) return 3;
        if (key === EnvEnum.TODO_AXIOS_DELAY) return 1000;
        return undefined;
      });
      new ToDoService(httpService, configService, loggerService);
      // Verificar que axios-retry fue configurado
      expect(axiosRetry).toHaveBeenCalledWith(httpService.axiosRef, {
        retries: 3,
        retryDelay: expect.any(Function),
        retryCondition: expect.any(Function),
      });
    });

    it('debería retry solo en errores de red para peticiones POST', () => {
      mockConfigService.get.mockImplementation((key: EnvEnum) => {
        if (key === EnvEnum.TODO_AXIOS_RETRIES) return 3;
        if (key === EnvEnum.TODO_AXIOS_DELAY) return 1000;
        return undefined;
      });

      new ToDoService(httpService, configService, loggerService);
      // Verificar la condición de retry
      const mockCalls = (axiosRetry as unknown as jest.Mock).mock.calls;
      const retryConfig = mockCalls[mockCalls.length - 1][1];
      const retryCondition = retryConfig.retryCondition;

      const networkError = {
        config: { method: 'POST' },
        isNetworkError: true,
      };
      const nonNetworkError = {
        config: { method: 'POST' },
        isNetworkError: false,
      };
      const getError = {
        config: { method: 'GET' },
        isNetworkError: true,
      };
      expect(retryCondition(networkError)).toBe(true);
      expect(retryCondition(nonNetworkError)).toBe(false);
      expect(retryCondition(getError)).toBe(false);
    });

    it('debería configurar el retryDelay correctamente', () => {
      mockConfigService.get.mockImplementation((key: EnvEnum) => {
        if (key === EnvEnum.TODO_AXIOS_RETRIES) return 3;
        if (key === EnvEnum.TODO_AXIOS_DELAY) return 1000;
        return undefined;
      });
      new ToDoService(httpService, configService, loggerService);
      const mockCalls = (axiosRetry as unknown as jest.Mock).mock.calls;
      const retryConfig = mockCalls[mockCalls.length - 1][1];
      const retryDelay = retryConfig.retryDelay;
      const delay = retryDelay();
      expect(delay).toBe(1000);
      expect(typeof delay).toBe('number');
    });
  });

  describe('crearToDo', () => {
    it('debería crear un ToDo correctamente', async () => {
      const id = '123';
      const toDoDto: ToDoDto = {
        titulo: 'Titulo',
        descripcion: 'Desc',
        metadata: '{}',
        url: '/url',
        fecha: new Date(),
        interesadoId: 'int1',
      };
      const endpoint = 'http://api/todo/123';
      const response = {
        data: { ...toDoDto, id: 'todo-id' },
      } as AxiosResponse<ToDoDto>;

      mockConfigService.get.mockReturnValue('http://api/todo/{id}');
      mockHttpService.post.mockReturnValue(of(response));

      const result = await service.crearToDo(id, toDoDto);

      expect(mockConfigService.get).toHaveBeenCalledWith(
        EnvEnum.TODO_CREATE_API_URL,
      );
      expect(mockHttpService.post).toHaveBeenCalledWith(endpoint, toDoDto);
      expect(result).toEqual({ ...toDoDto, id: 'todo-id' });
    });

    it('debería propagar errores de la petición', async () => {
      const id = '123';
      const toDoDto: ToDoDto = {
        titulo: 'Titulo',
        descripcion: 'Desc',
        metadata: '{}',
        url: '/url',
        fecha: new Date(),
        interesadoId: 'int1',
      };
      jest
        .spyOn(httpService, 'post')
        .mockReturnValue(throwError(() => new Error('error')));
      jest.spyOn(configService, 'get').mockReturnValue('http://api/todo/{id}');

      await expect(service.crearToDo(id, toDoDto)).rejects.toThrow('error');
    });
  });

  describe('actualizarTodo', () => {
    it('debería actualizar un ToDo correctamente', async () => {
      const id = '123';
      const parcial = { fecha: new Date('2024-05-01') } as ToDoParcialDTO;
      const endpoint = 'http://api/todo/123';
      const response = {
        data: { id: '123', titulo: 't', descripcion: 'd' },
      } as AxiosResponse<ToDoDto>;

      mockConfigService.get.mockReturnValue('http://api/todo/{id}');
      mockHttpService.patch.mockReturnValue(of(response));

      const result = await service.actualizarTodo(id, parcial);

      expect(mockConfigService.get).toHaveBeenCalledWith(
        EnvEnum.TODO_UPDATE_API_URL,
      );
      expect(mockHttpService.patch).toHaveBeenCalledWith(endpoint, parcial);
      expect(result).toEqual(response.data);
    });

    it('debería propagar errores en actualizarTodo', async () => {
      const id = '123';
      const parcial = { fecha: new Date('2024-05-01') } as ToDoParcialDTO;
      mockConfigService.get.mockReturnValue('http://api/todo/{id}');
      mockHttpService.patch.mockReturnValue(
        throwError(() => new Error('patch-error')),
      );

      await expect(service.actualizarTodo(id, parcial)).rejects.toThrow(
        'patch-error',
      );
    });
  });

  describe('crearToDosDeRequerimiento', () => {
    it('debería crear todos los ToDos para las respuestas', async () => {
      const destinatarios: DestinatarioDto[] = [
        {
          id: 'r1',
          interesadoId: 'i1',
          todoId: 'todo-1',
          respuestas: [],
          destinatario: { id: 'dest-1' } as DestinatarioDto,
          adjuntos: [],
          celdas: [],
        } as DestinatarioDto,
        {
          id: 'r2',
          interesadoId: 'i2',
          todoId: 'todo-2',
          respuestas: [],
          destinatario: { id: 'dest-2' } as DestinatarioDto,
          adjuntos: [],
          celdas: [],
        } as DestinatarioDto,
      ];
      const requerimiento: RequerimientoEntity = {
        id: 'req1',
        titulo: 'Titulo',
        referencia: 'Ref',
        destinatarios,
        plazos: [
          {
            id: 'plazo-1',
            version: 1,
            fechaVencimiento: new Date(),
          },
        ],
      } as RequerimientoEntity;
      const toDoDto1 = {
        titulo: requerimiento.titulo,
        descripcion: requerimiento.referencia,
        metadata: JSON.stringify({ metadata: { destinatarioId: 'r1' } }),
        url: `/requerimiento/detail/req1`,
        interesadoId: 'i1',
        fecha: requerimiento.plazos[0].fechaVencimiento,
      };
      const toDoDto2 = {
        titulo: requerimiento.titulo,
        descripcion: requerimiento.referencia,
        metadata: JSON.stringify({ metadata: { destinatarioId: 'r2' } }),
        url: `/requerimiento/detail/req1`,
        interesadoId: 'i2',
        fecha: requerimiento.plazos[0].fechaVencimiento,
      };

      mockConfigService.get.mockReturnValue(10); // MAX_CONCURRENTS
      const spy = jest.spyOn(service, 'crearToDo');
      spy.mockResolvedValueOnce({ ...toDoDto1, id: 'todo1' });
      spy.mockResolvedValueOnce({ ...toDoDto2, id: 'todo2' });

      await service.crearToDosDeRequerimiento(requerimiento);

      expect(spy).toHaveBeenCalledTimes(2);
      expect(spy).toHaveBeenCalledWith('i1', toDoDto1);
      expect(spy).toHaveBeenCalledWith('i2', toDoDto2);
    });

    it('debería manejar correctamente cuando no hay respuestas', async () => {
      const requerimiento: RequerimientoEntity = {
        id: 'req1',
        titulo: 'Titulo',
        referencia: 'Ref',
        destinatarios: [],
        plazos: [
          {
            id: 'plazo-1',
            version: 1,
            fechaVencimiento: new Date(),
          },
        ],
      } as RequerimientoEntity;

      mockConfigService.get.mockReturnValue(10); // MAX_CONCURRENTS
      const spy = jest.spyOn(service, 'crearToDo');

      await service.crearToDosDeRequerimiento(requerimiento);

      expect(spy).not.toHaveBeenCalled();
    });

    it('debería procesar respuestas en bloques cuando hay más respuestas que MAX_CONCURRENTS', async () => {
      const destinatarios: DestinatarioDto[] = [
        {
          id: 'r1',
          interesadoId: 'i1',
          todoId: 'todo-1',
          respuestas: [],
          destinatario: { id: 'dest-1' } as DestinatarioDto,
          adjuntos: [],
          celdas: [],
        } as DestinatarioDto,
        {
          id: 'r2',
          interesadoId: 'i2',
          todoId: 'todo-2',
          respuestas: [],
          destinatario: { id: 'dest-2' } as DestinatarioDto,
          adjuntos: [],
          celdas: [],
        } as DestinatarioDto,
        {
          id: 'r3',
          interesadoId: 'i3',
          todoId: 'todo-3',
          destinatario: { id: 'dest-3' } as DestinatarioDto,
          adjuntos: [],
          celdas: [],
        } as DestinatarioDto,
        {
          id: 'r4',
          interesadoId: 'i4',
          todoId: 'todo-4',
          destinatario: { id: 'dest-4' } as DestinatarioDto,
          adjuntos: [],
          celdas: [],
        } as DestinatarioDto,
        {
          id: 'r5',
          interesadoId: 'i5',
          todoId: 'todo-5',
          destinatario: { id: 'dest-5' } as DestinatarioDto,
          adjuntos: [],
          celdas: [],
        } as DestinatarioDto,
      ];
      const requerimiento: RequerimientoEntity = {
        id: 'req1',
        titulo: 'Titulo',
        referencia: 'Ref',
        destinatarios,
        plazos: [
          {
            id: 'plazo-1',
            version: 1,
            fechaVencimiento: new Date(),
          },
        ],
      } as RequerimientoEntity;

      mockConfigService.get.mockReturnValue(2); // MAX_CONCURRENTS = 2
      const spy = jest.spyOn(service, 'crearToDo');

      // Mock para cada llamada
      spy.mockResolvedValueOnce({ id: 'todo1' } as ToDoDto);
      spy.mockResolvedValueOnce({ id: 'todo2' } as ToDoDto);
      spy.mockResolvedValueOnce({ id: 'todo3' } as ToDoDto);
      spy.mockResolvedValueOnce({ id: 'todo4' } as ToDoDto);
      spy.mockResolvedValueOnce({ id: 'todo5' } as ToDoDto);

      await service.crearToDosDeRequerimiento(requerimiento);

      expect(spy).toHaveBeenCalledTimes(5);
    });

    it('debería manejar errores al crear ToDos', async () => {
      const destinatarios: DestinatarioDto[] = [
        {
          id: 'r1',
          interesadoId: 'i1',
          todoId: 'todo-1',
          respuestas: [],
          destinatario: { id: 'dest-1' } as DestinatarioDto,
          adjuntos: [],
          celdas: [],
        } as DestinatarioDto,
        {
          id: 'r2',
          interesadoId: 'i2',
          todoId: 'todo-2',
          respuestas: [],
          destinatario: { id: 'dest-2' } as DestinatarioDto,
          adjuntos: [],
          celdas: [],
        } as DestinatarioDto,
      ];
      const requerimiento: RequerimientoEntity = {
        id: 'req1',
        titulo: 'Titulo',
        referencia: 'Ref',
        destinatarios,
        plazos: [
          {
            id: 'plazo-1',
            version: 1,
            fechaVencimiento: new Date(),
          },
        ],
      } as RequerimientoEntity;

      mockConfigService.get.mockReturnValue(10); // MAX_CONCURRENTS
      const spy = jest.spyOn(service, 'crearToDo');
      const error = new Error('Error al crear ToDo');

      spy.mockRejectedValueOnce(error);
      spy.mockResolvedValueOnce({ id: 'todo2' } as ToDoDto);

      await service.crearToDosDeRequerimiento(requerimiento);

      expect(spy).toHaveBeenCalledTimes(2);
      expect(mockLoggerService.error).toHaveBeenCalledWith(
        'Error al crear ToDo para el destinatario r1',
        error,
      );
    });

    it('covers line 75 - reduce with multiple plazos and different versions', async () => {
      const destinatarios: DestinatarioDto[] = [
        {
          id: 'r1',
          interesadoId: 'i1',
          todoId: 'todo-1',
          respuestas: [],
          destinatario: { id: 'dest-1' } as DestinatarioDto,
          adjuntos: [],
          celdas: [],
        } as DestinatarioDto,
      ];
      const requerimiento: RequerimientoEntity = {
        id: 'req1',
        titulo: 'Titulo',
        referencia: 'Ref',
        destinatarios,
        plazos: [
          {
            id: 'plazo-1',
            version: 1,
            fechaVencimiento: new Date('2024-01-01'),
          },
          {
            id: 'plazo-2',
            version: 3,
            fechaVencimiento: new Date('2024-03-01'),
          },
          {
            id: 'plazo-3',
            version: 2,
            fechaVencimiento: new Date('2024-02-01'),
          },
        ],
      } as RequerimientoEntity;

      mockConfigService.get.mockReturnValue(10); // MAX_CONCURRENTS
      const spy = jest.spyOn(service, 'crearToDo');
      spy.mockResolvedValueOnce({ id: 'todo1' } as ToDoDto);

      await service.crearToDosDeRequerimiento(requerimiento);

      expect(spy).toHaveBeenCalledWith(
        'i1',
        expect.objectContaining({
          titulo: 'Titulo',
          descripcion: 'Ref',
          interesadoId: 'i1',
          fecha: new Date('2024-03-01'), // Should use the plazo with version 3 (highest)
        }),
      );
    });

    it('should handle requerimiento with no plazos', async () => {
      const destinatarios: DestinatarioDto[] = [
        {
          id: 'r1',
          interesadoId: 'i1',
          todoId: 'todo-1',
          respuestas: [],
          destinatario: { id: 'dest-1' } as DestinatarioDto,
          adjuntos: [],
          celdas: [],
        } as DestinatarioDto,
      ];
      const requerimiento: RequerimientoEntity = {
        id: 'req1',
        titulo: 'Titulo',
        referencia: 'Ref',
        destinatarios,
        plazos: undefined,
      } as RequerimientoEntity;

      mockConfigService.get.mockReturnValue(10);
      const spy = jest.spyOn(service, 'crearToDo');
      spy.mockResolvedValueOnce({ id: 'todo1' } as ToDoDto);

      await service.crearToDosDeRequerimiento(requerimiento);

      expect(spy).toHaveBeenCalledWith(
        'i1',
        expect.objectContaining({
          titulo: 'Titulo',
          descripcion: 'Ref',
          interesadoId: 'i1',
          fecha: undefined,
        }),
      );
    });

    it('should handle requerimiento with empty plazos array', async () => {
      const destinatarios: DestinatarioDto[] = [
        {
          id: 'r1',
          interesadoId: 'i1',
          todoId: 'todo-1',
          respuestas: [],
          destinatario: { id: 'dest-1' } as DestinatarioDto,
          adjuntos: [],
          celdas: [],
        } as DestinatarioDto,
      ];
      const requerimiento: RequerimientoEntity = {
        id: 'req1',
        titulo: 'Titulo',
        referencia: 'Ref',
        destinatarios,
        plazos: [],
      } as RequerimientoEntity;

      mockConfigService.get.mockReturnValue(10);
      const spy = jest.spyOn(service, 'crearToDo');
      spy.mockResolvedValueOnce({ id: 'todo1' } as ToDoDto);

      await service.crearToDosDeRequerimiento(requerimiento);

      expect(spy).toHaveBeenCalledWith(
        'i1',
        expect.objectContaining({
          titulo: 'Titulo',
          descripcion: 'Ref',
          interesadoId: 'i1',
          fecha: undefined,
        }),
      );
    });
  });

  describe('actualizarFechaDeTodos', () => {
    it('debería actualizar solo destinatarios con todoId', async () => {
      const destinatarios: DestinatarioDto[] = [
        { id: 'd1', interesadoId: 'i1', todoId: 't1' } as DestinatarioDto,
        { id: 'd2', interesadoId: 'i2', todoId: undefined } as DestinatarioDto,
        { id: 'd3', interesadoId: 'i3', todoId: 't3' } as DestinatarioDto,
      ];
      const requerimiento = {
        id: 'req1',
        titulo: 't',
        referencia: 'r',
        destinatarios,
      } as unknown as RequerimientoEntity;
      const plazo = { fechaVencimiento: new Date('2024-06-01') } as PlazoDto;

      const spy = jest.spyOn(service, 'actualizarTodo');
      spy.mockResolvedValue({} as ToDoDto);

      await service.actualizarFechaDeTodos(
        requerimiento as unknown as RequerimientoDto,
        plazo,
      );

      expect(spy).toHaveBeenCalledTimes(2);
      expect(spy).toHaveBeenCalledWith('t1', { fecha: plazo.fechaVencimiento });
      expect(spy).toHaveBeenCalledWith('t3', { fecha: plazo.fechaVencimiento });
    });

    it('debería registrar error si actualizarTodo falla', async () => {
      const destinatarios: DestinatarioDto[] = [
        { id: 'd1', interesadoId: 'i1', todoId: 't1' } as DestinatarioDto,
      ];
      const requerimiento = {
        id: 'req1',
        titulo: 't',
        referencia: 'r',
        destinatarios,
      } as unknown as RequerimientoEntity;
      const plazo = { fechaVencimiento: new Date('2024-06-01') } as PlazoDto;

      jest.spyOn(service, 'actualizarTodo').mockRejectedValue(new Error('x'));

      await service.actualizarFechaDeTodos(
        requerimiento as unknown as RequerimientoDto,
        plazo,
      );

      expect(mockLoggerService.error).toHaveBeenCalledWith(
        'Error al actualizar ToDo para el destinatario d1',
        expect.any(Error),
      );
    });
  });
});
