import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { RequerimientoDto } from '../requerimientos/dto/requerimiento.dto';
import { PlazoEntity } from '../requerimientos/entities/plazo.entity';
import { PlazoDto } from './dto/plazo.dto';

@Injectable()
export class PlazosService {
  constructor(
    @InjectRepository(PlazoEntity)
    private readonly plazoRepository: Repository<PlazoEntity>,
  ) {}

  async crearPlazo(plazoDto: PlazoDto): Promise<PlazoDto> {
    const nuevoPlazo = this.plazoRepository.create(plazoDto);
    return this.plazoRepository.save(nuevoPlazo);
  }

  async eliminarPlazosDeRequerimiento(
    requerimiento: RequerimientoDto,
  ): Promise<void> {
    await this.plazoRepository.delete({ requerimiento: requerimiento });
  }
}
