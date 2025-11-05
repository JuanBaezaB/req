import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  OneToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import EstadoEnum from '../enum/estado.enum';
import TipoRequerimientoEnum from '../enum/tipo-requerimiento.enum';
import { AdjuntoEntity } from './adjunto.entity';
import { CeldaEntity } from './celda.entity';
import { DestinatarioEntity } from './destinatario.entity';
import { FormularioEntity } from './formulario.entity';
import { PlazoEntity } from './plazo.entity';

@Entity('requerimientos')
export class RequerimientoEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({
    type: 'integer',
    generated: 'increment',
    nullable: false,
  })
  @Index('requerimientos_correlativo_index', { unique: true })
  correlativo?: number;

  @Column({ type: 'varchar', length: 100, nullable: false })
  titulo: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  referencia?: string;

  @Column({ type: 'varchar', length: 4000, nullable: true })
  solicitud?: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  norma?: string;

  @Column({
    enum: TipoRequerimientoEnum,
    length: 25,
    nullable: true,
  })
  tipo: TipoRequerimientoEnum;

  @Column({
    type: 'varchar',
    length: 255,
    nullable: true,
    name: 'sub_norma',
  })
  subNorma: string;

  @Column({ type: 'datetime', nullable: true, name: 'publicacion' })
  @Index('requerimientos_publicacion_index', { unique: false })
  publicacion: Date;

  @Column({ type: 'tinyint', nullable: true, name: 'notificaciones' })
  notificaciones: number;

  @Column({
    enum: EstadoEnum,
    default: EstadoEnum.BORRADOR,
    length: 15,
  })
  @Index('requerimientos_estado_index', { unique: false })
  estado: EstadoEnum;

  @OneToMany(() => AdjuntoEntity, (adjunto) => adjunto.requerimiento)
  adjuntos: AdjuntoEntity[];

  @OneToOne(
    () => AdjuntoEntity,
    (adjunto) => adjunto.requerimientoSolicitudAdjunto,
  )
  adjuntoSolicitud?: AdjuntoEntity;

  @OneToMany(() => CeldaEntity, (celda) => celda.requerimiento, {
    cascade: true,
    nullable: true,
  })
  celdas: CeldaEntity[];

  @ManyToOne(
    () => FormularioEntity,
    (formulario) => formulario.requerimientos,
    {
      cascade: true,
      nullable: true,
    },
  )
  @Index('requerimientos_formulario_id_index', { unique: false })
  @JoinColumn({
    name: 'formulario_id',
    foreignKeyConstraintName: 'requerimientos_formularios_foreign',
  })
  formulario: FormularioEntity;

  @OneToMany(() => PlazoEntity, (plazo) => plazo.requerimiento, {
    cascade: true,
    nullable: true,
  })
  plazos: PlazoEntity[];

  @OneToMany(
    () => DestinatarioEntity,
    (destinatario) => destinatario.requerimiento,
    {
      cascade: true,
      nullable: true,
    },
  )
  destinatarios: DestinatarioEntity[];
}
