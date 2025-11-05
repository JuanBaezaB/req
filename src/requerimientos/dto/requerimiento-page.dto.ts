import { ApiProperty } from '@nestjs/swagger';
import { PageMetadataDto } from '../../pagination/dto/page-metadata.dto';
import { PageDto } from '../../pagination/dto/page.dto';
import { RequerimientoDto } from './requerimiento.dto';

export class RequerimientoPageDto extends PageDto<RequerimientoDto> {
  @ApiProperty({ type: [RequerimientoDto] })
  declare data: RequerimientoDto[];

  constructor(data: RequerimientoDto[], metadata: PageMetadataDto) {
    super(data, metadata);
  }
}
