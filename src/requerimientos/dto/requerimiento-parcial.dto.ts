import { PartialType } from '@nestjs/swagger';
import { RequerimientoDto } from './requerimiento.dto';

export class RequerimientoParcialDto extends PartialType(RequerimientoDto) {}
