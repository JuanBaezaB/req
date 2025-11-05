import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { RequerimientoEntity } from './requerimiento.entity';
import { RespuestaEntity } from './respuesta.entity';

@Entity('celdas')
export class CeldaEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'int', nullable: false })
  fila: number;

  @Column({ type: 'int', nullable: false })
  columna: number;

  @Column({ type: 'varchar', length: 'max', nullable: true })
  valor: string;

  @ManyToOne(
    () => RequerimientoEntity,
    (requerimiento) => requerimiento.celdas,
    { nullable: true },
  )
  @JoinColumn({
    name: 'requerimiento_id',
    foreignKeyConstraintName: 'celdas_requerimientos_foreign',
  })
  @Index('celdas_requerimiento_id_index', { unique: false })
  requerimiento?: RequerimientoEntity;

  @ManyToOne(() => RespuestaEntity, (respuesta) => respuesta.celdas, {
    nullable: true,
    onDelete: 'CASCADE',
  })
  @JoinColumn({
    name: 'respuesta_id',
    foreignKeyConstraintName: 'celdas_respuestas_foreign',
  })
  @Index('celdas_respuesta_id_index', { unique: false })
  respuesta?: RespuestaEntity;
}
