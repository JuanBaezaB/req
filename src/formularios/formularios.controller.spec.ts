import { Test, TestingModule } from '@nestjs/testing';
import { FormularioDto } from './dto/formulario.dto';
import { FormulariosController } from './formularios.controller';
import { FormulariosService } from './formularios.service';

describe('FormulariosController', () => {
  let service: FormulariosService;
  let controller: FormulariosController;
  const mockService = {
    obtenerFormulario: jest.fn(),
    obtenerFormularios: jest.fn(),
  } as jest.Mocked<
    Pick<FormulariosService, 'obtenerFormulario' | 'obtenerFormularios'>
  >;

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        {
          provide: FormulariosService,
          useValue: mockService,
        },
      ],
      controllers: [FormulariosController],
    }).compile();

    service = module.get<FormulariosService>(FormulariosService);
    controller = module.get<FormulariosController>(FormulariosController);
  });

  it('debería estar definido', () => {
    expect(controller).toBeDefined();
    expect(service).toBeDefined();
  });

  describe('obtenerFormulario', () => {
    it('debería delegar en el servicio y devolver el formulario', async () => {
      const id = '123e4567-e89b-12d3-a456-426614174000';
      const dto: FormularioDto = { id, nombre: 'Formulario X', columnas: [] };
      mockService.obtenerFormulario.mockResolvedValueOnce(dto);

      const result = await controller.obtenerFormulario(id);

      expect(service.obtenerFormulario).toHaveBeenCalledTimes(1);
      expect(service.obtenerFormulario).toHaveBeenCalledWith(id);
      expect(result).toBe(dto);
    });
  });

  describe('obtenerFormularios', () => {
    it('debería delegar en el servicio y devolver los formularios', async () => {
      const dto: FormularioDto[] = [
        {
          id: '123e4567-e89b-12d3-a456-426614174000',
          nombre: 'Formulario X',
          columnas: [],
        },
      ];
      mockService.obtenerFormularios.mockResolvedValueOnce(dto);
      const result = await controller.obtenerFormularios();
      expect(service.obtenerFormularios).toHaveBeenCalledTimes(1);
      expect(service.obtenerFormularios).toHaveBeenCalledWith();
      expect(result).toBe(dto);
    });
  });
});
