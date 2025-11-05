import {
  CopyObjectCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { Test, TestingModule } from '@nestjs/testing';
import { EnvironmentService } from '../../config/environment.service';
import { StorageService } from './storage.service';

jest.mock('@aws-sdk/s3-request-presigner', () => ({
  getSignedUrl: jest.fn(),
}));

const mockS3Client = {
  send: jest.fn(),
};

const mockConfigService = {
  get: jest.fn(),
};

describe('StorageService', () => {
  let service: StorageService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StorageService,
        { provide: 'S3_CLIENT', useValue: mockS3Client },
        { provide: EnvironmentService, useValue: mockConfigService },
      ],
    }).compile();

    service = module.get<StorageService>(StorageService);
    jest.clearAllMocks();
  });

  it('debe ser definido', () => {
    expect(service).toBeDefined();
  });

  describe('eliminarArchivo', () => {
    it('debe eliminar el archivo del bucket', async () => {
      mockS3Client.send.mockResolvedValue({});
      await service['eliminarArchivo']('bucket', 'key');
      expect(mockS3Client.send).toHaveBeenCalledWith(
        expect.any(DeleteObjectCommand),
      );
      const commandLlamado = mockS3Client.send.mock
        .calls[0][0] as DeleteObjectCommand;
      expect(commandLlamado.input).toEqual({ Bucket: 'bucket', Key: 'key' });
    });
  });

  describe('obtenerUrlParaCargarArchivo', () => {
    it('debe retornar una URL firmada para cargar un archivo', async () => {
      const urlMock = 'https://url-firmada-carga';
      (getSignedUrl as jest.Mock).mockResolvedValue(urlMock);
      const resultado = await service.obtenerUrlParaCargarArchivo(
        'mi-bucket',
        'mi-key',
      );
      expect(getSignedUrl).toHaveBeenCalledWith(
        mockS3Client,
        expect.any(PutObjectCommand),
        { expiresIn: 60 },
      );
      const commandLlamado = (getSignedUrl as jest.Mock).mock
        .calls[0][1] as PutObjectCommand;
      expect(commandLlamado.input).toEqual({
        Bucket: 'mi-bucket',
        Key: 'mi-key',
      });
      expect(resultado).toEqual({ url: urlMock });
    });
  });

  describe('obtenerUrlParaDescargarArchivo', () => {
    it('debe retornar una URL firmada para descargar un archivo', async () => {
      const urlMock = 'https://url-firmada-descarga';
      (getSignedUrl as jest.Mock).mockResolvedValue(urlMock);
      const resultado = await service.obtenerUrlParaDescargarArchivo(
        'mi-bucket',
        'mi-key',
      );
      expect(getSignedUrl).toHaveBeenCalledWith(
        mockS3Client,
        expect.any(GetObjectCommand),
        { expiresIn: 60 },
      );
      const commandLlamado = (getSignedUrl as jest.Mock).mock
        .calls[0][1] as GetObjectCommand;
      expect(commandLlamado.input).toEqual({
        Bucket: 'mi-bucket',
        Key: 'mi-key',
      });
      expect(resultado).toEqual({ url: urlMock });
    });
  });

  describe('copiarArchivo', () => {
    it('debe copiar el archivo a un nuevo key', async () => {
      mockS3Client.send.mockResolvedValue({});
      await service.copiarArchivo('bucket-x', 'old/key.txt', 'new/key.txt');

      expect(mockS3Client.send).toHaveBeenCalledWith(
        expect.any(CopyObjectCommand),
      );
      const commandLlamado = mockS3Client.send.mock
        .calls[0][0] as CopyObjectCommand;
      expect(commandLlamado.input).toEqual({
        Bucket: 'bucket-x',
        CopySource: 'bucket-x/old/key.txt',
        Key: 'new/key.txt',
      });
    });
  });

  describe('moverArchivo', () => {
    it('debe mover el archivo a un nuevo key', async () => {
      mockS3Client.send.mockResolvedValue({});
      await service.moverArchivo('bucket-x', 'old/key.txt', 'new/key.txt');
      expect(mockS3Client.send).toHaveBeenCalledWith(
        expect.any(CopyObjectCommand),
      );
    });

    it('debe eliminar el archivo original', async () => {
      mockS3Client.send.mockResolvedValue({});
      await service.moverArchivo('bucket-x', 'old/key.txt', 'new/key.txt');
      expect(mockS3Client.send).toHaveBeenCalledWith(
        expect.any(DeleteObjectCommand),
      );
    });
  });
});
