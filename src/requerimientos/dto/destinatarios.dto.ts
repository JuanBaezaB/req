import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsArray, IsNotEmpty, ValidateNested } from 'class-validator';
import { DestinatarioDto } from '../../destinatarios/dto/destinatario.dto';

export class DestinatariosDto {
  @ApiProperty({
    type: () => DestinatarioDto,
    isArray: true,
    description: 'Destinatarios',
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DestinatarioDto)
  @IsNotEmpty()
  destinatarios: DestinatarioDto[];
}
