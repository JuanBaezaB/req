import { ApiProperty } from '@nestjs/swagger';
import { IsArray } from 'class-validator';
import { PageMetadataDto } from './page-metadata.dto';

export class PageDto<T> {
  @ApiProperty({
    isArray: true,
  })
  @IsArray()
  data: T[];

  @ApiProperty({
    type: PageMetadataDto,
  })
  readonly metadata: PageMetadataDto;

  constructor(data: T[], metadata: PageMetadataDto) {
    this.data = data;
    this.metadata = metadata;
  }
}
