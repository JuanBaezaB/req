import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { RequerimientoDto } from '../requerimientos/dto/requerimiento.dto';
import { AdjuntoEntity } from '../requerimientos/entities/adjunto.entity';
import { RespuestaDto } from '../respuestas/dto/respuesta.dto';
import { AdjuntoDto } from './dto/adjunto.dto';

@Injectable()
export class AdjuntosService {
  constructor(
    @InjectRepository(AdjuntoEntity)
    private readonly adjuntoRepository: Repository<AdjuntoEntity>,
  ) {}

  async crearAdjunto(adjuntoDto: AdjuntoDto): Promise<AdjuntoEntity> {
    const adjunto = this.adjuntoRepository.create(adjuntoDto);
    return this.adjuntoRepository.save(adjunto);
  }

  async insertarAdjuntos(adjuntos: AdjuntoDto[]): Promise<AdjuntoDto[]> {
    if (!adjuntos || adjuntos.length === 0) return [];
    const result = await this.adjuntoRepository.insert(adjuntos);
    return result.identifiers.map((adjunto, index) => {
      adjuntos[index].id = adjunto.id;
      return adjuntos[index];
    });
  }

  async eliminarAdjunto(adjuntoId: string): Promise<void> {
    await this.adjuntoRepository.delete({
      id: adjuntoId,
    });
  }

  async eliminarAdjuntosDeRespuesta(respuesta: RespuestaDto): Promise<void> {
    await this.adjuntoRepository.delete({
      respuesta: respuesta,
    });
  }

  async eliminarAdjuntosDeRequerimiento(
    requerimiento: RequerimientoDto,
  ): Promise<void> {
    await this.adjuntoRepository.delete({
      requerimiento,
    });
    await this.adjuntoRepository.delete({
      requerimientoSolicitudAdjunto: requerimiento,
    });
  }
}
