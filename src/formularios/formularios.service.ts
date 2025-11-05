import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { plainToInstance } from 'class-transformer';
import { Repository } from 'typeorm';
import { FormularioEntity } from '../requerimientos/entities/formulario.entity';
import { FormularioDto } from './dto/formulario.dto';

@Injectable()
export class FormulariosService {
  constructor(
    @InjectRepository(FormularioEntity)
    private readonly formularioRepository: Repository<FormularioEntity>,
  ) {}

  async obtenerFormulario(id: string): Promise<FormularioDto> {
    const formulario = await this.formularioRepository.findOne({
      where: { id },
      relations: ['columnas'],
    });

    if (!formulario) {
      throw new NotFoundException('Formulario no encontrado');
    }

    return plainToInstance(FormularioDto, formulario, {
      excludeExtraneousValues: true,
    });
  }

  async obtenerFormularios(): Promise<FormularioDto[]> {
    const formularios = await this.formularioRepository.find({
      relations: ['columnas'],
    });
    return plainToInstance(FormularioDto, formularios, {
      excludeExtraneousValues: true,
    });
  }
}
