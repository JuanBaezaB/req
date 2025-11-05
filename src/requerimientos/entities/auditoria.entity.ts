import { Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';
import { TablaEnum } from '../../auditorias/enum/tabla.enum';

@Entity('auditorias')
export class AuditoriaEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({
    enum: TablaEnum,
    length: 25,
    name: 'parent_type',
    comment: 'tabla en la que se hizo alguna operacion',
  })
  parentType: string;

  @Index('auditorias_parent_id_index', { unique: false })
  @Column({
    name: 'parent_id',
    type: 'uniqueidentifier',
    comment: 'id de la fila creada o afectada',
  })
  parentId: string;

  @Column({
    type: 'datetime',
    name: 'created_at',
  })
  createdAt: Date;

  @Column({ type: 'varchar', length: 255, nullable: true })
  email: string;

  @Column({
    type: 'nvarchar',
    length: 'max',
    name: 'datos_envios',
    nullable: true,
  })
  datosEnviados: string;

  @Column({
    type: 'nvarchar',
    length: 'max',
    name: 'datos_recibidos',
    nullable: true,
  })
  datosRecibidos: string;
}
