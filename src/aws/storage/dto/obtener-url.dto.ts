import { IsEnum, IsInt, IsOptional, IsString } from 'class-validator';
import { ActionEnum } from '../enum/action.enum';

export class ObtenerUrlDTO {
  @IsString()
  @IsEnum(ActionEnum)
  action: string;

  @IsInt()
  orden: number;

  @IsOptional()
  @IsString()
  archivo?: string;

  @IsOptional()
  @IsString()
  extension?: string;
}
