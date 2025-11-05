import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { AdjuntoEntity } from './adjunto.entity';
import { CeldaEntity } from './celda.entity';
import { DestinatarioEntity } from './destinatario.entity';

@Entity('respuestas')
@Index('respuestas_destinatario_id_fecha_index', ['destinatario', 'fecha'])
export class RespuestaEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({
    type: 'datetime',
    nullable: true,
  })
  fecha: Date;

  @ManyToOne(
    () => DestinatarioEntity,
    (destinatario) => destinatario.respuestas,
    {
      nullable: false,
      onDelete: 'CASCADE',
    },
  )
  @Index('respuestas_destinatario_id_index', { unique: false })
  @JoinColumn({
    name: 'destinatario_id',
    foreignKeyConstraintName: 'respuestas_destinatarios_foreign',
  })
  destinatario: DestinatarioEntity;

  @OneToMany(() => AdjuntoEntity, (adjunto) => adjunto.respuesta, {
    cascade: true,
    nullable: true,
  })
  adjuntos: AdjuntoEntity[];

  @OneToMany(() => CeldaEntity, (celda) => celda.respuesta, {
    cascade: true,
    nullable: true,
  })
  celdas: CeldaEntity[];
}
