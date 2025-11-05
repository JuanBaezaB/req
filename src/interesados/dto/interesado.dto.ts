import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Expose } from 'class-transformer';
import { IsEmail, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class InteresadoDto {
  @ApiProperty({
    type: String,
  })
  @IsString()
  @IsNotEmpty()
  @Expose()
  id: string;

  @ApiPropertyOptional({
    type: String,
  })
  @IsString()
  @IsOptional()
  @Expose()
  rutEmpresa?: string;

  @ApiPropertyOptional({
    type: String,
  })
  @IsString()
  @IsOptional()
  @Expose()
  nombreFantasia?: string;

  @ApiProperty({
    type: String,
    format: 'email',
    example: 'correo@titular.cl',
  })
  @IsEmail()
  @IsString()
  @IsOptional()
  @Expose()
  correoTitular?: string;

  @ApiPropertyOptional({
    type: String,
    format: 'email',
    example: 'correo@suplente.cl',
  })
  @IsEmail()
  @IsString()
  @IsOptional()
  @Expose()
  correoSuplente?: string;

  @ApiPropertyOptional({
    type: String,
    format: 'email',
    example: 'correo@facturacion.cl',
  })
  @IsEmail()
  @IsString()
  @IsOptional()
  @Expose()
  correoFacturacion?: string;

  @ApiPropertyOptional({
    type: String,
    format: 'email',
    example: 'correo@gerente.cl',
  })
  @IsEmail()
  @IsString()
  @IsOptional()
  @Expose()
  correoGerente?: string;
}
