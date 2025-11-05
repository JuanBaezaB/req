import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { TipoColumnaEnum } from '../../formularios/enum/tipo-columna.enum';
import { FormularioEntity } from './formulario.entity';

@Entity('columnas')
export class ColumnaEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'int', nullable: false })
  numero: number;

  @Column({ type: 'varchar', length: 255, nullable: false })
  nombre: string;

  @Column({
    enum: TipoColumnaEnum,
    length: 15,
    nullable: true,
  })
  tipo: TipoColumnaEnum;

  @Column({ type: 'bit', nullable: false, default: true })
  respuesta: boolean;

  @Column({ type: 'bit', nullable: false, default: true })
  visible: boolean;

  @ManyToOne(() => FormularioEntity, (formulario) => formulario.columnas)
  @Index('columnas_formulario_id_index', { unique: false })
  @JoinColumn({
    name: 'formulario_id',
    foreignKeyConstraintName: 'columnas_formularios_foreign',
  })
  formulario: FormularioEntity;
}
