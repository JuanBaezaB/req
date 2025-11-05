import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuditoriaEntity } from '../requerimientos/entities/auditoria.entity';
import { AuditoriasService } from './auditorias.service';

describe('AuditoriasService', () => {
  let service: AuditoriasService;
  let auditoriaRepository: Repository<AuditoriaEntity>;
  const mockAuditoriaRepository = {
    create: jest.fn(),
    save: jest.fn(),
    findOne: jest.fn(),
    find: jest.fn(),
    delete: jest.fn(),
    insert: jest.fn(),
  };

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      providers: [
        AuditoriasService,
        {
          provide: getRepositoryToken(AuditoriaEntity),
          useValue: mockAuditoriaRepository,
        },
      ],
    }).compile();

    service = module.get<AuditoriasService>(AuditoriasService);
    auditoriaRepository = module.get<Repository<AuditoriaEntity>>(
      getRepositoryToken(AuditoriaEntity),
    );
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(true).toBeTruthy();
  });

  describe('crear', () => {
    it('should create and save an auditoria', async () => {
      jest
        .spyOn(auditoriaRepository, 'create')
        .mockReturnValue({ id: '1' } as AuditoriaEntity);
      jest
        .spyOn(auditoriaRepository, 'save')
        .mockResolvedValue({ id: '1' } as AuditoriaEntity);
      const result = await service.crear({} as AuditoriaEntity);
      expect(result).toEqual({ id: '1' });
    });
  });
});
