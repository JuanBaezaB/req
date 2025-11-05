import { ApiProperty } from '@nestjs/swagger';
import { Expose } from 'class-transformer';
import { IsNotEmpty, IsString } from 'class-validator';

export class PresignedUrlWithMetadataDTO {
  @ApiProperty({
    description: 'URL prefirmada para subir o descargar un archivo',
    example:
      'https://mi-bucket.s3.amazonaws.com/carpeta/archivo.pdf?X-Amz-Algorithm=...',
    type: String,
  })
  @IsString()
  @Expose()
  @IsNotEmpty()
  url: string;

  @ApiProperty({
    description:
      'Ruta interna (key) del archivo en el almacenamiento (por ejemplo, en S3)',
    example:
      'documentos/requerimientos/CA3518FE-019F-F011-877B-005056AFADFF.pdf',
    type: String,
  })
  @Expose()
  @IsString()
  @IsNotEmpty()
  path: string;
}
