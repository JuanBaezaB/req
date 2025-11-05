import { ApiProperty } from '@nestjs/swagger';
import { Expose } from 'class-transformer';
import { IsString, MaxLength } from 'class-validator';

export class AdjuntoDto {
  @ApiProperty({
    description: 'ID de la respuesta',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsString()
  @MaxLength(255)
  @Expose()
  destinatarioId: string;
}
