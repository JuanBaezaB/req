import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DeleteResult, Repository } from 'typeorm';
import { RequerimientoDto } from '../requerimientos/dto/requerimiento.dto';
import { PlazoEntity } from '../requerimientos/entities/plazo.entity';
import { PlazoDto } from './dto/plazo.dto';
import { PlazosService } from './plazos.service';

describe('PlazosService', () => {
  let service: PlazosService;
  let plazoRepository: Repository<PlazoEntity>;
  const mockPlazoRepository = {
    create: jest.fn(),
    save: jest.fn(),
    delete: jest.fn(),
  };

  const mockPlazo: PlazoDto = {
    id: '1',
    version: 1,
    fechaVencimiento: new Date(),
    requerimiento: { id: '1', titulo: 'test' } as RequerimientoDto,
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        PlazosService,
        {
          provide: getRepositoryToken(PlazoEntity),
          useValue: mockPlazoRepository,
        },
      ],
    }).compile();
    service = moduleRef.get<PlazosService>(PlazosService);
    plazoRepository = moduleRef.get<Repository<PlazoEntity>>(
      getRepositoryToken(PlazoEntity),
    );
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('crearPlazo', () => {
    it('should create and save an plazo', async () => {
      jest
        .spyOn(plazoRepository, 'create')
        .mockReturnValue(mockPlazo as unknown as PlazoEntity);
      jest
        .spyOn(plazoRepository, 'save')
        .mockResolvedValue(mockPlazo as unknown as PlazoEntity);
      const result = await service.crearPlazo(mockPlazo);
      expect(result).toEqual(mockPlazo);
    });
  });

  describe('eliminarPlazosDeRequerimiento', () => {
    it('debería eliminar plazos por requerimiento y solicitud de plazo', async () => {
      const deleteSpy = jest
        .spyOn(plazoRepository, 'delete')
        .mockResolvedValue({} as DeleteResult);
      const requerimiento: RequerimientoDto = {
        id: 'req123',
        titulo: 'Req',
        plazos: [],
      };
      await service.eliminarPlazosDeRequerimiento(requerimiento);
      expect(deleteSpy).toHaveBeenCalledWith({ requerimiento });
      expect(deleteSpy).toHaveBeenCalledTimes(1);
    });
  });
});
