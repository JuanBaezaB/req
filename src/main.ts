import { ValidationPipe, VersioningType } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import {
  initializeTransactionalContext,
  StorageDriver,
} from 'typeorm-transactional';
import { AppModule } from './app.module';
import { EnvironmentService } from './config/environment.service';
import { EnvEnum } from './config/types/enviroment.enum';
import { AllExceptionsFilter } from './exception-filters/all-exception.filter';
import { LoggerService } from './logger/logger.service';

async function bootstrap() {
  initializeTransactionalContext({ storageDriver: StorageDriver.AUTO });

  const app = await NestFactory.create(AppModule);
  const configService = app.get<EnvironmentService>(EnvironmentService);
  const loggerService = app.get<LoggerService>(LoggerService);

  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
    }),
  );

  app.use(helmet()); // revisar con mirko

  app.enableCors({ origin: true });

  app.useGlobalFilters(new AllExceptionsFilter(loggerService, configService));

  app.enableVersioning({
    type: VersioningType.URI,
  });

  if (configService.isDev()) {
    const options = new DocumentBuilder()
      .setTitle('Servicio de requerimientos')
      .setDescription('Servicio de requerimientos')
      .setVersion('0.0.1')
      .addTag('Requerimientos')
      .addBearerAuth()
      .build();
    const document = SwaggerModule.createDocument(app, options);
    SwaggerModule.setup('api', app, document);
  }

  await app.listen(configService.get(EnvEnum.PORT));
}
bootstrap();
