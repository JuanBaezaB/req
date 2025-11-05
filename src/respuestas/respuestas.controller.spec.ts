import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { DestinatarioDto } from '../destinatarios/dto/destinatario.dto';
import { UserInfoGuard } from '../guards/user-info.guard';
import { RespuestaDto } from './dto/respuesta.dto';
import { RespuestasController } from './respuestas.controller';
import { RespuestasService } from './respuestas.service';

const respuestaDtoMock: RespuestaDto = {
  id: '1',
  destinatario: { id: '1' } as DestinatarioDto,
  fecha: new Date(),
  celdas: [],
  adjuntos: [],
};

const obtenerUrlDtoMock = {
  action: 'GET',
  orden: 1,
  archivo: 'file',
  extension: 'pdf',
};

const urlDtoMock = { url: 'https://mock.url' };

describe('RespuestasController', () => {
  let controller: RespuestasController;
  let service: RespuestasService;

  const mockRespuestasService = {
    obtenerRespuesta: jest.fn(),
    obtenerUrlParaDescargarArchivo: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [RespuestasController],
      providers: [
        {
          provide: RespuestasService,
          useValue: mockRespuestasService,
        },
      ],
    })
      .overrideGuard(UserInfoGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<RespuestasController>(RespuestasController);
    service = module.get<RespuestasService>(RespuestasService);
    jest.clearAllMocks();
  });

  beforeAll(() => {
    jest.clearAllMocks();
  });

  it('debería estar definido', () => {
    expect(controller).toBeDefined();
  });

  describe('obtenerRespuesta', () => {
    it('debería retornar una respuesta correctamente', async () => {
      mockRespuestasService.obtenerRespuesta.mockResolvedValue(
        respuestaDtoMock,
      );
      const result = await controller.obtenerRespuesta('1');
      expect(result).toEqual(respuestaDtoMock);
      expect(service.obtenerRespuesta).toHaveBeenCalledWith('1');
    });

    it('debería propagar el error si el servicio lanza NotFoundException', async () => {
      mockRespuestasService.obtenerRespuesta.mockRejectedValue(
        new NotFoundException(),
      );
      await expect(controller.obtenerRespuesta('1')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('debería propagar el error si el servicio lanza un error genérico', async () => {
      mockRespuestasService.obtenerRespuesta.mockRejectedValue(
        new Error('Error genérico'),
      );
      await expect(controller.obtenerRespuesta('1')).rejects.toThrow(
        'Error genérico',
      );
    });
  });

  describe('obtenerUrl', () => {
    it('debería retornar una url correctamente', async () => {
      mockRespuestasService.obtenerUrlParaDescargarArchivo.mockResolvedValue(
        urlDtoMock,
      );
      const result = await controller.obtenerUrlParaDescargarArchivo(
        '1',
        obtenerUrlDtoMock,
      );
      expect(result).toEqual(urlDtoMock);
      expect(service.obtenerUrlParaDescargarArchivo).toHaveBeenCalledWith(
        '1',
        obtenerUrlDtoMock,
      );
    });

    it('debería propagar el error si el servicio lanza NotFoundException', async () => {
      mockRespuestasService.obtenerUrlParaDescargarArchivo.mockRejectedValue(
        new NotFoundException(),
      );
      await expect(
        controller.obtenerUrlParaDescargarArchivo('1', obtenerUrlDtoMock),
      ).rejects.toThrow(NotFoundException);
    });

    it('debería propagar el error si el servicio lanza un error genérico', async () => {
      mockRespuestasService.obtenerUrlParaDescargarArchivo.mockRejectedValue(
        new Error('Error genérico'),
      );
      await expect(
        controller.obtenerUrlParaDescargarArchivo('1', obtenerUrlDtoMock),
      ).rejects.toThrow('Error genérico');
    });

    it('debería obtener URL con diferentes parámetros', async () => {
      const differentDto = {
        action: 'PUT',
        orden: 2,
        archivo: 'documento',
        extension: 'docx',
      };
      mockRespuestasService.obtenerUrlParaDescargarArchivo.mockResolvedValue(
        urlDtoMock,
      );

      const result = await controller.obtenerUrlParaDescargarArchivo(
        '2',
        differentDto,
      );

      expect(result).toEqual(urlDtoMock);
      expect(service.obtenerUrlParaDescargarArchivo).toHaveBeenCalledWith(
        '2',
        differentDto,
      );
    });
  });
});
