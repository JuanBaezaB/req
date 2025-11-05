import { Column, Entity, OneToMany, PrimaryGeneratedColumn } from 'typeorm';
import { ColumnaEntity } from './columna.entity';
import { RequerimientoEntity } from './requerimiento.entity';

@Entity('formularios')
export class FormularioEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 255, nullable: false })
  nombre: string;

  @OneToMany(() => ColumnaEntity, (columna) => columna.formulario)
  columnas: ColumnaEntity[];

  @OneToMany(
    () => RequerimientoEntity,
    (requerimiento) => requerimiento.formulario,
    {
      nullable: true,
      onDelete: 'CASCADE',
    },
  )
  requerimientos: RequerimientoEntity[];
}
