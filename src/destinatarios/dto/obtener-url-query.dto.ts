import { ApiProperty } from '@nestjs/swagger';
import { IsString } from 'class-validator';

export class ObtenerUrlQueryDto {
  @ApiProperty({
    description: 'Nombre del archivo',
    name: 'archivo',
    required: true,
    type: String,
    example: 'nombre-del-archivo',
  })
  @IsString()
  archivo: string;

  @ApiProperty({
    description: 'Extensión del archivo',
    example: 'pdf',
    name: 'extension',
    required: true,
    type: String,
  })
  @IsString()
  extension: string;
}
