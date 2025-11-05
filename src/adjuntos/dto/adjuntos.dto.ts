import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsNotEmpty } from 'class-validator';
import { AdjuntoDto } from './adjunto.dto';

export class AdjuntosDto {
  @ApiProperty({
    type: AdjuntoDto,
    isArray: true,
  })
  @IsArray()
  @IsNotEmpty()
  adjuntos: AdjuntoDto[];
}
