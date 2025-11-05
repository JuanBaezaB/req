import { Test, TestingModule } from '@nestjs/testing';
import { PresignedUrlWithMetadataDTO } from '../aws/storage/dto/presigned-url-with-metadata.dto';
import { UserInfoDto } from '../guards/dtos/user-info.dto';
import { RequestWithUserInfo } from '../guards/interfaces/request-with-user-info.interface';
import { UserInfoGuard } from '../guards/user-info.guard';
import { RequerimientoDto } from '../requerimientos/dto/requerimiento.dto';
import { RespuestaDto } from '../respuestas/dto/respuesta.dto';
import { DestinatariosController } from './destinatarios.controller';
import { DestinatariosService } from './destinatarios.service';
import { DestinatarioDto } from './dto/destinatario.dto';

describe('DestinatariosController', () => {
  let service: DestinatariosService;
  let controller: DestinatariosController;
  const mockService = {
    obtenerUltimaRespuesta: jest.fn(),
    enviarRespuesta: jest.fn(),
    obtenerUrlParaCargarArchivo: jest.fn(),
  };

  const destinatarioDto: DestinatarioDto = {
    id: '123e4567-e89b-12d3-a456-426614174000',
    interesadoId: '123e4567-e89b-12d3-a456-426614174000',
    todoId: '123e4567-e89b-12d3-a456-426614174000',
    requerimiento: {
      id: '123e4567-e89b-12d3-a456-426614174000',
    } as RequerimientoDto,
    respuestas: [
      {
        id: '123e4567-e89b-12d3-a456-426614174000',
        fecha: new Date(),
        destinatario: {
          id: '123e4567-e89b-12d3-a456-426614174000',
        } as DestinatarioDto,
        adjuntos: [],
        celdas: [],
      },
    ],
  } as DestinatarioDto;

  beforeEach(async () => {
    jest.clearAllMocks();

    const moduleBuilder = Test.createTestingModule({
      providers: [
        {
          provide: DestinatariosService,
          useValue: mockService,
        },
      ],
      controllers: [DestinatariosController],
    })
      .overrideGuard(UserInfoGuard)
      .useValue({ canActivate: jest.fn().mockResolvedValue(true) });

    const module: TestingModule = await moduleBuilder.compile();

    service = module.get<DestinatariosService>(DestinatariosService);
    controller = module.get<DestinatariosController>(DestinatariosController);
  });

  it('debería estar definido', () => {
    expect(controller).toBeDefined();
    expect(service).toBeDefined();
  });

  describe('obtenerUltimaRespuesta', () => {
    it('debería delegar en el servicio y devolver la última respuesta', async () => {
      const id = '123e4567-e89b-12d3-a456-426614174000';
      mockService.obtenerUltimaRespuesta.mockResolvedValueOnce(
        destinatarioDto.respuestas[0],
      );
      const result = await controller.obtenerUltimaRespuesta(id);
      expect(service.obtenerUltimaRespuesta).toHaveBeenCalledTimes(1);
      expect(service.obtenerUltimaRespuesta).toHaveBeenCalledWith(id);
      expect(result).toBe(destinatarioDto.respuestas[0]);
    });
  });

  describe('enviarRespuesta', () => {
    it('debería delegar en el servicio y devolver la respuesta', async () => {
      const id = '123e4567-e89b-12d3-a456-426614174000';
      const dto: RespuestaDto = { id: '123e4567-e89b-12d3-a456-426614174000' };
      mockService.enviarRespuesta.mockResolvedValueOnce(dto);
      const request = {
        userInfo: { email: 'user@example.com' } as UserInfoDto,
      } as RequestWithUserInfo;
      const result = await controller.enviarRespuesta(id, dto, request);
      expect(service.enviarRespuesta).toHaveBeenCalledTimes(1);
      expect(service.enviarRespuesta).toHaveBeenCalledWith(
        id,
        dto,
        request.userInfo,
      );
      expect(result).toBe(dto);
    });
  });

  describe('obtenerUrlParaCargarArchivo', () => {
    it('debería delegar en el servicio y devolver la url para cargar el archivo', async () => {
      const expectedResponse: PresignedUrlWithMetadataDTO = {
        url: 'https://s3.example.com/presigned-url',
        path: 'respuestas/borrador/uuid-123',
      };

      mockService.obtenerUrlParaCargarArchivo.mockResolvedValueOnce(
        expectedResponse,
      );
      const result = await controller.obtenerUrlParaCargarArchivo();

      expect(service.obtenerUrlParaCargarArchivo).toHaveBeenCalledTimes(1);
      expect(service.obtenerUrlParaCargarArchivo).toHaveBeenCalledWith();
      expect(result).toBe(expectedResponse);
    });
  });
});
