import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { addTransactionalDataSource } from 'typeorm-transactional';
import { EnvironmentService } from '../config/environment.service';
import { EnvEnum } from '../config/types/enviroment.enum';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      useFactory: async (configService: EnvironmentService) => ({
        type: 'mssql',
        host: configService.get(EnvEnum.DATABASE_HOST),
        port: configService.get(EnvEnum.DATABASE_PORT),
        username: configService.get(EnvEnum.DATABASE_USER),
        password: configService.get(EnvEnum.DATABASE_PASSWORD),
        database: configService.get(EnvEnum.DATABASE_DATABASE),
        schema: configService.get(EnvEnum.DATABASE_SCHEMA),
        keepConnectionAlive: true,
        synchronize: configService.isDev(),
        autoLoadEntities: true,
        options: {
          encrypt: false,
        },
        logging: configService.isDev(),
      }),
      async dataSourceFactory(options) {
        if (!options) {
          throw new Error('Invalid options passed');
        }
        return addTransactionalDataSource(new DataSource(options));
      },
      inject: [EnvironmentService],
    }),
  ],
})
export class OrmModule {}
