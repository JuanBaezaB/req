import { Injectable } from '@nestjs/common';
import { ObjectLiteral, SelectQueryBuilder } from 'typeorm';
import { PageMetadataDto } from './dto/page-metadata.dto';
import { PageOptionsDto } from './dto/page-options.dto';
import { PageDto } from './dto/page.dto';

@Injectable()
export class PaginationService {
  async paginate<T extends ObjectLiteral>(
    queryBuilder: SelectQueryBuilder<T>,
    pageOptionsDto: PageOptionsDto,
  ): Promise<PageDto<T>> {
    const { limite: limit, pagina: page } = pageOptionsDto;
    queryBuilder.take(limit).skip(this.skip(page, limit));
    const [entities, itemCount] = await queryBuilder.getManyAndCount();
    const pageMetaDto = new PageMetadataDto({ itemCount, pageOptionsDto });
    return new PageDto<T>(entities, pageMetaDto);
  }

  private skip(page: number, take: number): number {
    return (page - 1) * take;
  }
}
