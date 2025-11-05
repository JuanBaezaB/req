import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsArray, IsObject, IsString, ValidateNested } from 'class-validator';
import { SubstitutionsDto } from './substitution.dto';

export class NotificacionDto {
  @ApiProperty({
    type: String,
    isArray: true,
  })
  @IsString({ each: true })
  @IsArray()
  emails: string[];

  @ApiProperty({
    type: String,
  })
  @IsString()
  template_id: string;

  @ApiProperty({
    type: String,
  })
  @IsString()
  app_uuid: string;

  @ApiProperty({
    type: SubstitutionsDto,
  })
  @IsObject()
  @Type(() => SubstitutionsDto)
  @ValidateNested()
  substitutions: SubstitutionsDto;
}
