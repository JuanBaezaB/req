import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ColumnaEntity } from '../requerimientos/entities/columna.entity';
import { FormularioEntity } from '../requerimientos/entities/formulario.entity';
import { FormularioDto } from './dto/formulario.dto';
import { FormulariosService } from './formularios.service';

describe('FormulariosService', () => {
  let service: FormulariosService;
  let repository: jest.Mocked<Repository<FormularioEntity>>;
  const mockRepository = () => ({
    findOne: jest.fn(),
    find: jest.fn(),
  });

  const mockFormulario: Partial<FormularioEntity> = {
    id: '00000000-0000-0000-0000-000000000000',
    nombre: 'Formulario de prueba',
    columnas: [{ id: 'c1', nombre: 'Col 1' } as ColumnaEntity],
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FormulariosService,
        {
          provide: getRepositoryToken(FormularioEntity),
          useValue: mockRepository(),
        },
      ],
    }).compile();

    service = module.get<FormulariosService>(FormulariosService);
    repository = module.get(getRepositoryToken(FormularioEntity));
  });

  it('debería estar definido', () => {
    expect(service).toBeDefined();
    expect(repository).toBeDefined();
  });

  describe('obtenerFormulario', () => {
    it('debería consultar el repositorio con relaciones y mapear a DTO', async () => {
      (repository.findOne as jest.Mock).mockResolvedValueOnce(mockFormulario);

      const result = await service.obtenerFormulario(mockFormulario.id);

      expect(repository.findOne).toHaveBeenCalledTimes(1);
      expect(repository.findOne).toHaveBeenCalledWith({
        where: { id: mockFormulario.id },
        relations: ['columnas'],
      });
      expect(result).toEqual(
        expect.objectContaining<FormularioDto>({
          id: mockFormulario.id,
          nombre: 'Formulario de prueba',
          columnas: expect.any(Array),
        }),
      );
    });

    it('debería devolver un NotFoundException si el formulario no existe', async () => {
      (repository.findOne as jest.Mock).mockResolvedValueOnce(undefined);

      await expect(
        service.obtenerFormulario(mockFormulario.id),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('obtenerFormularios', () => {
    it('debería obtener todos los formularios con sus columnas asociadas', async () => {
      (repository.find as jest.Mock).mockResolvedValueOnce([mockFormulario]);

      const result = await service.obtenerFormularios();

      expect(repository.find).toHaveBeenCalledTimes(1);
      expect(repository.find).toHaveBeenCalledWith({
        relations: ['columnas'],
      });
      expect(result).toEqual([
        expect.objectContaining<FormularioDto>({
          id: mockFormulario.id,
          nombre: 'Formulario de prueba',
          columnas: expect.any(Array),
        }),
      ]);
    });
  });
});
