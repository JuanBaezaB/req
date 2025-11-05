import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsArray, IsNotEmpty, IsString, ValidateNested } from 'class-validator';

export class OutputDto {
  @ApiProperty({
    type: String,
    description: 'Bucket',
  })
  @IsString()
  @IsNotEmpty()
  bucket: string;

  @ApiProperty({
    type: String,
    description: 'Key',
  })
  @IsString()
  @IsNotEmpty()
  key: string;
}
export class SourceDto {
  @ApiProperty({
    type: String,
    description: 'Bucket',
  })
  @IsString()
  @IsNotEmpty()
  bucket: string;

  @ApiProperty({
    type: String,
    description: 'Key',
  })
  @IsString()
  @IsNotEmpty()
  key: string;

  @ApiProperty({
    type: String,
    description: 'Archive path',
  })
  @IsString()
  @IsNotEmpty()
  archivePath: string;
}

export class CompressDto {
  @ApiProperty({
    type: () => OutputDto,
    description: 'Output',
  })
  @ValidateNested()
  @Type(() => OutputDto)
  @IsNotEmpty()
  outputs: OutputDto;

  @ApiProperty({
    type: () => SourceDto,
    isArray: true,
    description: 'Source',
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SourceDto)
  @IsNotEmpty()
  sources: SourceDto[];
}
