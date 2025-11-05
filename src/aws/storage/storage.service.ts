import {
  CopyObjectCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { Inject, Injectable } from '@nestjs/common';
import { PresignedUrlDTO } from './dto/presigned-url.dto';

@Injectable()
export class StorageService {
  constructor(@Inject('S3_CLIENT') private readonly s3Client: S3Client) {}

  async obtenerUrlParaCargarArchivo(
    bucketName: string,
    key: string,
  ): Promise<PresignedUrlDTO> {
    const command = new PutObjectCommand({
      Bucket: bucketName,
      Key: key,
    });
    const url = await getSignedUrl(this.s3Client, command, {
      expiresIn: 60,
    });
    return { url };
  }

  async obtenerUrlParaDescargarArchivo(
    bucketName: string,
    key: string,
  ): Promise<PresignedUrlDTO> {
    const command = new GetObjectCommand({
      Bucket: bucketName,
      Key: key,
    });
    const url = await getSignedUrl(this.s3Client, command, {
      expiresIn: 60,
    });

    return { url };
  }

  async copiarArchivo(
    bucketName: string,
    sourceKey: string,
    destinationKey: string,
  ): Promise<void> {
    const command = new CopyObjectCommand({
      Bucket: bucketName,
      CopySource: bucketName + '/' + sourceKey,
      Key: destinationKey,
    });
    await this.s3Client.send(command);
  }

  async moverArchivo(
    bucketName: string,
    sourceKey: string,
    destinationKey: string,
  ): Promise<void> {
    await this.copiarArchivo(bucketName, sourceKey, destinationKey);
    await this.eliminarArchivo(bucketName, sourceKey);
  }

  private async eliminarArchivo(
    bucketName: string,
    key: string,
  ): Promise<void> {
    const command = new DeleteObjectCommand({
      Bucket: bucketName,
      Key: key,
    });
    await this.s3Client.send(command);
  }
}
