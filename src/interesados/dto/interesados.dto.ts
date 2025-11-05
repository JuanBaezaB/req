import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsNotEmpty } from 'class-validator';
import { InteresadoDto } from './interesado.dto';

export class InteresadosDto {
  @ApiProperty({
    type: InteresadoDto,
    isArray: true,
  })
  @IsArray()
  @IsNotEmpty()
  interesados: InteresadoDto[];
}
