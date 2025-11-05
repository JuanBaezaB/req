import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { RequerimientoEntity } from './requerimiento.entity';
import { RespuestaEntity } from './respuesta.entity';

@Entity('destinatarios')
@Index('destinatarios_requerimiento_id_interesado_id_index', [
  'id',
  'requerimiento',
  'interesadoId',
  'todoId',
])
export class DestinatarioEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uniqueidentifier', nullable: false, name: 'interesado_id' })
  interesadoId: string;

  @Column({ type: 'uniqueidentifier', nullable: true, name: 'todo_id' })
  todoId: string;

  @ManyToOne(
    () => RequerimientoEntity,
    (requerimiento) => requerimiento.destinatarios,
    {
      nullable: false,
      onDelete: 'CASCADE',
    },
  )
  @Index('destinatarios_requerimiento_id_index', { unique: false })
  @JoinColumn({
    name: 'requerimiento_id',
    foreignKeyConstraintName: 'destinatarios_requerimientos_foreign',
  })
  requerimiento: RequerimientoEntity;

  @OneToMany(() => RespuestaEntity, (respuesta) => respuesta.destinatario, {
    cascade: true,
    nullable: true,
  })
  respuestas: RespuestaEntity[];
}
