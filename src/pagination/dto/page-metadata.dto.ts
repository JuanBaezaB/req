import { ApiProperty } from '@nestjs/swagger';
import { PageOptionsDto } from './page-options.dto';

export class PageMetadataDto {
  @ApiProperty({
    description: 'Cantidad total de elementos (en todas las páginas)',
    example: 100,
  })
  readonly totalItems: number;

  @ApiProperty({
    description: 'Página actual',
    type: Number,
    example: 1,
  })
  readonly currentPage: number;

  @ApiProperty({
    description: 'Cantidad de elementos por página',
    type: Number,
    example: 10,
  })
  readonly itemsPerPage: number;

  @ApiProperty({
    description: 'Total de páginas disponibles',
    type: Number,
    example: 4,
  })
  readonly totalPages: number;

  @ApiProperty({
    description: 'Indica si existe una página anterior',
    type: Boolean,
    example: true,
  })
  readonly hasPrevious: boolean;

  @ApiProperty({
    description: 'Indica si existe una página siguiente',
    type: Boolean,
    example: true,
  })
  readonly hasNext: boolean;

  constructor({
    pageOptionsDto,
    itemCount,
  }: {
    pageOptionsDto: PageOptionsDto;
    itemCount: number;
  }) {
    this.currentPage = pageOptionsDto.pagina;
    this.itemsPerPage = pageOptionsDto.limite;
    this.totalItems = itemCount;
    this.totalPages = Math.ceil(this.totalItems / this.itemsPerPage);
    this.hasPrevious = this.currentPage > 1;
    this.hasNext = this.currentPage < this.totalPages;
  }
}
