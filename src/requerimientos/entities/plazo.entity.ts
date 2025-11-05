import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { RequerimientoEntity } from './requerimiento.entity';

@Entity('plazos')
@Index('plazos_requerimiento_id_fecha_vencimiento_index', [
  'requerimiento',
  'fechaVencimiento',
])
export class PlazoEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'datetime', nullable: true, name: 'fecha_vencimiento' })
  @Index('plazos_fecha_vencimiento_index', { unique: false })
  fechaVencimiento: Date;

  @Column({ type: 'tinyint', nullable: true })
  version: number;

  @ManyToOne(
    () => RequerimientoEntity,
    (requerimiento) => requerimiento.plazos,
    {
      nullable: false,
      onDelete: 'CASCADE',
    },
  )
  @Index('plazos_requerimiento_id_index', { unique: false })
  @JoinColumn({
    name: 'requerimiento_id',
    foreignKeyConstraintName: 'plazos_requerimientos_foreign',
  })
  requerimiento: RequerimientoEntity;
}
