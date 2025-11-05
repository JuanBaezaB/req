import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsEmail, IsOptional, IsString } from 'class-validator';

export class UserInfoDto {
  @ApiProperty({
    description:
      'Identificador único del usuario (subject) en el sistema de autenticación.',
    example: '123',
    type: String,
  })
  @IsString()
  sub: string;

  @ApiProperty({
    description: 'Sitio web asociado al perfil del usuario.',
    example: 'https://cliente.cl',
    required: false,
    type: String,
  })
  @IsString()
  @IsOptional()
  website?: string;

  @ApiProperty({
    description: 'Apodo o nombre de usuario público.',
    example: 'QA OMNICANAL 3',
    type: String,
  })
  @IsString()
  nickname: string;

  @ApiProperty({
    description: 'Nombre completo del usuario.',
    example: 'QA OMNICANAL 3',
    type: String,
  })
  @IsString()
  name: string;

  @ApiProperty({
    description:
      'Lista de claims adicionales (roles, permisos, etc.) asociados al usuario.',
    example: ['role:admin', 'scope:read'],
    type: [String],
    default: [],
  })
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  claims: string[] = [];

  @ApiProperty({
    description:
      'Nombre de usuario preferido (usado para login o identificación legible).',
    example: 'QA_OMNICANAL_3',
    type: String,
  })
  @IsString()
  preferred_username: string;

  @ApiProperty({
    description: 'Nombre de pila o nombres del usuario.',
    example: 'QA OMNICANAL 3',
    type: String,
  })
  @IsString()
  given_name: string;

  @ApiProperty({
    description: 'Dirección de correo electrónico del usuario.',
    example: 'ext_prueba@cliente.cl',
    type: String,
    format: 'email',
  })
  @IsEmail()
  email: string;
}
