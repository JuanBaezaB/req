import { S3Client } from '@aws-sdk/client-s3';
import { Module } from '@nestjs/common';
import { EnvironmentService } from '../../config/environment.service';
import { EnvEnum } from '../../config/types/enviroment.enum';
import { StorageService } from './storage.service';

@Module({
  providers: [
    StorageService,
    {
      provide: 'S3_CLIENT',
      useFactory: async (configService: EnvironmentService) => {
        return new S3Client({
          region: `${configService.get(EnvEnum.AWS_S3_BUCKET_REGION)}`,
          credentials: {
            accessKeyId: `${configService.get(EnvEnum.AWS_S3_ACCESS_KEY)}`,
            secretAccessKey: `${configService.get(EnvEnum.AWS_S3_SECRET_KEY)}`,
          },
        });
      },
      inject: [EnvironmentService],
    },
  ],
  exports: [StorageService],
})
export class StorageModule {}
