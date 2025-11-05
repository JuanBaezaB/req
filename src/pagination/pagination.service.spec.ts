import { Test, TestingModule } from '@nestjs/testing';
import { SelectQueryBuilder } from 'typeorm';
import { PageMetadataDto } from './dto/page-metadata.dto';
import { PageOptionsDto } from './dto/page-options.dto';
import { PageDto } from './dto/page.dto';
import { PaginationService } from './pagination.service';

interface MockEntity {
  id: number;
  name: string;
}

const mockQueryBuilder = () => ({
  take: jest.fn().mockReturnThis(),
  skip: jest.fn().mockReturnThis(),
  getManyAndCount: jest.fn(),
});

type MockQueryBuilder = ReturnType<typeof mockQueryBuilder>;

describe('PaginationService', () => {
  let service: PaginationService;
  let queryBuilder: MockQueryBuilder;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [PaginationService],
    }).compile();

    service = module.get<PaginationService>(PaginationService);
    queryBuilder = mockQueryBuilder();
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('paginate', () => {
    it('should return paginated results with correct metadata for first page', async () => {
      // Arrange
      const mockEntities: MockEntity[] = [
        { id: 1, name: 'Entity 1' },
        { id: 2, name: 'Entity 2' },
      ];
      const totalItems = 25;
      const pageOptions = new PageOptionsDto();
      Object.assign(pageOptions, { pagina: 1, limite: 10 });

      queryBuilder.getManyAndCount.mockResolvedValue([
        mockEntities,
        totalItems,
      ]);

      // Act
      const result = await service.paginate(
        queryBuilder as unknown as SelectQueryBuilder<MockEntity>,
        pageOptions,
      );

      // Assert
      expect(queryBuilder.take).toHaveBeenCalledWith(10);
      expect(queryBuilder.skip).toHaveBeenCalledWith(0);
      expect(result).toBeInstanceOf(PageDto);
      expect(result.data).toEqual(mockEntities);
      expect(result.metadata.currentPage).toBe(1);
      expect(result.metadata.itemsPerPage).toBe(10);
      expect(result.metadata.totalItems).toBe(25);
      expect(result.metadata.totalPages).toBe(3);
      expect(result.metadata.hasPrevious).toBe(false);
      expect(result.metadata.hasNext).toBe(true);
    });

    it('should return paginated results with correct metadata for middle page', async () => {
      // Arrange
      const mockEntities: MockEntity[] = [
        { id: 11, name: 'Entity 11' },
        { id: 12, name: 'Entity 12' },
      ];
      const totalItems = 25;
      const pageOptions = new PageOptionsDto();
      Object.assign(pageOptions, { pagina: 2, limite: 10 });

      queryBuilder.getManyAndCount.mockResolvedValue([
        mockEntities,
        totalItems,
      ]);

      // Act
      const result = await service.paginate(
        queryBuilder as unknown as SelectQueryBuilder<MockEntity>,
        pageOptions,
      );

      // Assert
      expect(queryBuilder.take).toHaveBeenCalledWith(10);
      expect(queryBuilder.skip).toHaveBeenCalledWith(10);
      expect(result.metadata.currentPage).toBe(2);
      expect(result.metadata.hasPrevious).toBe(true);
      expect(result.metadata.hasNext).toBe(true);
    });

    it('should return paginated results with correct metadata for last page', async () => {
      // Arrange
      const mockEntities: MockEntity[] = [
        { id: 21, name: 'Entity 21' },
        { id: 22, name: 'Entity 22' },
      ];
      const totalItems = 25;
      const pageOptions = new PageOptionsDto();
      Object.assign(pageOptions, { pagina: 3, limite: 10 });

      queryBuilder.getManyAndCount.mockResolvedValue([
        mockEntities,
        totalItems,
      ]);

      // Act
      const result = await service.paginate(
        queryBuilder as unknown as SelectQueryBuilder<MockEntity>,
        pageOptions,
      );

      // Assert
      expect(queryBuilder.take).toHaveBeenCalledWith(10);
      expect(queryBuilder.skip).toHaveBeenCalledWith(20);
      expect(result.metadata.currentPage).toBe(3);
      expect(result.metadata.hasPrevious).toBe(true);
      expect(result.metadata.hasNext).toBe(false);
    });

    it('should handle empty results', async () => {
      // Arrange
      const mockEntities: MockEntity[] = [];
      const totalItems = 0;
      const pageOptions = new PageOptionsDto();
      Object.assign(pageOptions, { pagina: 1, limite: 10 });

      queryBuilder.getManyAndCount.mockResolvedValue([
        mockEntities,
        totalItems,
      ]);

      // Act
      const result = await service.paginate(
        queryBuilder as unknown as SelectQueryBuilder<MockEntity>,
        pageOptions,
      );

      // Assert
      expect(result.data).toEqual([]);
      expect(result.metadata.totalItems).toBe(0);
      expect(result.metadata.totalPages).toBe(0);
      expect(result.metadata.hasPrevious).toBe(false);
      expect(result.metadata.hasNext).toBe(false);
    });

    it('should handle custom page size', async () => {
      // Arrange
      const mockEntities: MockEntity[] = [
        { id: 1, name: 'Entity 1' },
        { id: 2, name: 'Entity 2' },
        { id: 3, name: 'Entity 3' },
        { id: 4, name: 'Entity 4' },
        { id: 5, name: 'Entity 5' },
      ];
      const totalItems = 100;
      const pageOptions = new PageOptionsDto();
      Object.assign(pageOptions, { pagina: 1, limite: 5 });

      queryBuilder.getManyAndCount.mockResolvedValue([
        mockEntities,
        totalItems,
      ]);

      // Act
      const result = await service.paginate(
        queryBuilder as unknown as SelectQueryBuilder<MockEntity>,
        pageOptions,
      );

      // Assert
      expect(queryBuilder.take).toHaveBeenCalledWith(5);
      expect(queryBuilder.skip).toHaveBeenCalledWith(0);
      expect(result.metadata.itemsPerPage).toBe(5);
      expect(result.metadata.totalPages).toBe(20);
    });

    it('should handle single item result', async () => {
      // Arrange
      const mockEntities: MockEntity[] = [{ id: 1, name: 'Only Entity' }];
      const totalItems = 1;
      const pageOptions = new PageOptionsDto();
      Object.assign(pageOptions, { pagina: 1, limite: 10 });

      queryBuilder.getManyAndCount.mockResolvedValue([
        mockEntities,
        totalItems,
      ]);

      // Act
      const result = await service.paginate(
        queryBuilder as unknown as SelectQueryBuilder<MockEntity>,
        pageOptions,
      );

      // Assert
      expect(result.data).toHaveLength(1);
      expect(result.metadata.totalItems).toBe(1);
      expect(result.metadata.totalPages).toBe(1);
      expect(result.metadata.hasPrevious).toBe(false);
      expect(result.metadata.hasNext).toBe(false);
    });

    it('should handle exact page division', async () => {
      // Arrange
      const mockEntities: MockEntity[] = [
        { id: 1, name: 'Entity 1' },
        { id: 2, name: 'Entity 2' },
      ];
      const totalItems = 20; // Exactly 2 pages with limit 10
      const pageOptions = new PageOptionsDto();
      Object.assign(pageOptions, { pagina: 2, limite: 10 });

      queryBuilder.getManyAndCount.mockResolvedValue([
        mockEntities,
        totalItems,
      ]);

      // Act
      const result = await service.paginate(
        queryBuilder as unknown as SelectQueryBuilder<MockEntity>,
        pageOptions,
      );

      // Assert
      expect(result.metadata.totalPages).toBe(2);
      expect(result.metadata.hasNext).toBe(false);
    });
  });

  describe('skip (private method)', () => {
    it('should calculate correct skip value for page 1', () => {
      // Arrange & Act
      const result = service['skip'](1, 10);

      // Assert
      expect(result).toBe(0);
    });

    it('should calculate correct skip value for page 2', () => {
      // Arrange & Act
      const result = service['skip'](2, 10);

      // Assert
      expect(result).toBe(10);
    });

    it('should calculate correct skip value for page 5 with limit 20', () => {
      // Arrange & Act
      const result = service['skip'](5, 20);

      // Assert
      expect(result).toBe(80);
    });

    it('should handle page 1 with any limit', () => {
      // Arrange & Act
      const result1 = service['skip'](1, 5);
      const result2 = service['skip'](1, 100);

      // Assert
      expect(result1).toBe(0);
      expect(result2).toBe(0);
    });
  });
});

// Tests para los DTOs
describe('PageOptionsDto', () => {
  it('should have default values', () => {
    // Arrange & Act
    const pageOptions = new PageOptionsDto();

    // Assert
    expect(pageOptions.pagina).toBe(1);
    expect(pageOptions.limite).toBe(10);
  });
});

describe('PageMetadataDto', () => {
  it('should calculate metadata correctly for first page', () => {
    // Arrange
    const pageOptions = new PageOptionsDto();
    Object.assign(pageOptions, { pagina: 1, limite: 10 });

    // Act
    const metadata = new PageMetadataDto({
      pageOptionsDto: pageOptions,
      itemCount: 25,
    });

    // Assert
    expect(metadata.currentPage).toBe(1);
    expect(metadata.itemsPerPage).toBe(10);
    expect(metadata.totalItems).toBe(25);
    expect(metadata.totalPages).toBe(3);
    expect(metadata.hasPrevious).toBe(false);
    expect(metadata.hasNext).toBe(true);
  });

  it('should calculate metadata correctly for last page', () => {
    // Arrange
    const pageOptions = new PageOptionsDto();
    Object.assign(pageOptions, { pagina: 3, limite: 10 });

    // Act
    const metadata = new PageMetadataDto({
      pageOptionsDto: pageOptions,
      itemCount: 25,
    });

    // Assert
    expect(metadata.currentPage).toBe(3);
    expect(metadata.hasPrevious).toBe(true);
    expect(metadata.hasNext).toBe(false);
  });

  it('should handle exact division of pages', () => {
    // Arrange
    const pageOptions = new PageOptionsDto();
    Object.assign(pageOptions, { pagina: 2, limite: 10 });

    // Act
    const metadata = new PageMetadataDto({
      pageOptionsDto: pageOptions,
      itemCount: 20,
    });

    // Assert
    expect(metadata.totalPages).toBe(2);
    expect(metadata.hasNext).toBe(false);
  });

  it('should handle single page scenario', () => {
    // Arrange
    const pageOptions = new PageOptionsDto();
    Object.assign(pageOptions, { pagina: 1, limite: 10 });

    // Act
    const metadata = new PageMetadataDto({
      pageOptionsDto: pageOptions,
      itemCount: 5,
    });

    // Assert
    expect(metadata.totalPages).toBe(1);
    expect(metadata.hasPrevious).toBe(false);
    expect(metadata.hasNext).toBe(false);
  });
});

describe('PageDto', () => {
  it('should create instance with data and metadata', () => {
    // Arrange
    const mockData = [{ id: 1, name: 'Test' }];
    const mockMetadata = new PageMetadataDto({
      pageOptionsDto: Object.assign(new PageOptionsDto(), {
        pagina: 1,
        limite: 10,
      }),
      itemCount: 1,
    });

    // Act
    const pageDto = new PageDto(mockData, mockMetadata);

    // Assert
    expect(pageDto.data).toEqual(mockData);
    expect(pageDto.metadata).toEqual(mockMetadata);
  });

  it('should handle empty data array', () => {
    // Arrange
    const mockData = [];
    const mockMetadata = new PageMetadataDto({
      pageOptionsDto: Object.assign(new PageOptionsDto(), {
        pagina: 1,
        limite: 10,
      }),
      itemCount: 0,
    });

    // Act
    const pageDto = new PageDto(mockData, mockMetadata);

    // Assert
    expect(pageDto.data).toEqual([]);
    expect(pageDto.metadata.totalItems).toBe(0);
  });
});
