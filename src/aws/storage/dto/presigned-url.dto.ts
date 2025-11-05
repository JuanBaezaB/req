import { ApiProperty } from '@nestjs/swagger';
import { Expose } from 'class-transformer';
import { IsNotEmpty, IsString } from 'class-validator';

export class PresignedUrlDTO {
  @ApiProperty({
    description: 'URL prefirmada para subir o descargar un archivo',
    example: 'https://example.com/url-prefirmada',
    name: 'url',
    type: String,
  })
  @IsString()
  @Expose()
  @IsNotEmpty()
  url: string;
}
