import { Module } from '@nestjs/common';
import { EnvironmentModule } from './config/environment.module';
import { FormulariosModule } from './formularios/formularios.module';
import { HealthModule } from './health/health.module';
import { LoggerModule } from './logger/logger.module';
import { RequerimientosModule } from './requerimientos/requerimientos.module';
import { OrmModule } from './typeorm/typeorm.module';

@Module({
  imports: [
    OrmModule,
    EnvironmentModule,
    HealthModule,
    LoggerModule,
    RequerimientosModule,
    FormulariosModule,
  ],
  controllers: [],
  providers: [],
})
export class AppModule {}
