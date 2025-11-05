import { LambdaClient } from '@aws-sdk/client-lambda';
import { Module } from '@nestjs/common';
import { EnvironmentService } from '../../config/environment.service';
import { EnvEnum } from '../../config/types/enviroment.enum';
import { LambdaService } from './lambda.service';

@Module({
  providers: [
    LambdaService,
    {
      provide: 'LAMBDA_CLIENT',
      useFactory: async (configService: EnvironmentService) => {
        return new LambdaClient({
          region: `${configService.get(EnvEnum.AWS_LAMBDA_REGION)}`,
          credentials: {
            accessKeyId: `${configService.get(EnvEnum.AWS_LAMBDA_ACCESS_KEY)}`,
            secretAccessKey: `${configService.get(EnvEnum.AWS_LAMBDA_SECRET_KEY)}`,
          },
        });
      },
      inject: [EnvironmentService],
    },
  ],
  exports: [LambdaService],
})
export class LambdaModule {}
