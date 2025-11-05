import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { RequerimientoEntity } from './requerimiento.entity';
import { RespuestaEntity } from './respuesta.entity';

@Entity('adjuntos')
// @Index('adjuntos_respuesta_id_n_index', ['respuesta', 'nombre', 'extension', 'path', 'titulo', 'orden', 'id', 'requerimiento', 'requerimientoSolicitudAdjunto'])
export class AdjuntoEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 255, nullable: false })
  nombre: string;

  @Column({ type: 'varchar', length: 50, nullable: true })
  titulo: string;

  @Column({ type: 'varchar', length: 255, nullable: false })
  extension: string;

  @Column({ type: 'varchar', length: 2048, nullable: false })
  path: string;

  @Column({ type: 'int', nullable: false, default: 1 })
  orden: number;

  @ManyToOne(
    () => RequerimientoEntity,
    (requerimiento) => requerimiento.adjuntos,
    { nullable: true },
  )
  @Index('adjuntos_requerimiento_id_index', { unique: false })
  @JoinColumn({
    name: 'requerimiento_id',
    foreignKeyConstraintName: 'adjuntos_requerimientos_foreign',
  })
  requerimiento?: RequerimientoEntity;

  @OneToOne(
    () => RequerimientoEntity,
    (requerimiento) => requerimiento.adjuntoSolicitud,
    {
      nullable: true,
    },
  )
  @Index('adjuntos_requerimiento_id_solicitud_adjunto_index', {
    unique: false,
  })
  @JoinColumn({
    name: 'requerimiento_id_solicitud_adjunto',
    foreignKeyConstraintName:
      'adjuntos_requerimientos_solicitud_adjunto_foreign',
  })
  requerimientoSolicitudAdjunto?: RequerimientoEntity;

  @ManyToOne(() => RespuestaEntity, (respuesta) => respuesta.adjuntos, {
    nullable: true,
    onDelete: 'CASCADE',
  })
  @Index('adjuntos_respuesta_id_index', { unique: false })
  @JoinColumn({
    name: 'respuesta_id',
    foreignKeyConstraintName: 'adjuntos_respuestas_foreign',
  })
  respuesta?: RespuestaEntity;
}
