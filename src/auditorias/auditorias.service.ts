import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuditoriaEntity } from '../requerimientos/entities/auditoria.entity';
import { AuditoriaDto } from './dto/auditoria.dto';

@Injectable()
export class AuditoriasService {
  constructor(
    @InjectRepository(AuditoriaEntity)
    private readonly auditoriaRepository: Repository<AuditoriaEntity>,
  ) {}

  crear(auditoriaDto: AuditoriaDto): Promise<AuditoriaDto> {
    auditoriaDto.createdAt = new Date();
    const auditoria = this.auditoriaRepository.create(auditoriaDto);
    return this.auditoriaRepository.save(auditoria);
  }
}
