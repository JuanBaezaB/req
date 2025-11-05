import { Global, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import * as Joi from 'joi';
import { EnvironmentService } from './environment.service';
import { EnvEnum } from './types/enviroment.enum';
import { Environment } from './types/environment.type';

@Global()
@Module({
  imports: [
    ConfigModule.forRoot({
      cache: true,
      validationSchema: Joi.object<Environment, true>({
        [EnvEnum.PORT]: Joi.number().default(3000),
        [EnvEnum.LOG_LEVEL]: Joi.string().optional().default('info'),
        [EnvEnum.ENVIRONMENT]: Joi.string().optional().default('development'),
        [EnvEnum.DATABASE_PORT]: Joi.number().required(),
        [EnvEnum.DATABASE_USER]: Joi.string().required(),
        [EnvEnum.DATABASE_PASSWORD]: Joi.string().required(),
        [EnvEnum.DATABASE_DATABASE]: Joi.string().required(),
        [EnvEnum.DATABASE_SCHEMA]: Joi.string().required(),
        [EnvEnum.DATABASE_LOG]: Joi.boolean().default(false),
        [EnvEnum.DATABASE_HOST]: Joi.string().default('localhost').required(),
        [EnvEnum.AWS_S3_BUCKET_NAME_SOLICITUDES]: Joi.string().required(),
        [EnvEnum.AWS_S3_BUCKET_NAME_RESPUESTAS]: Joi.string().required(),
        [EnvEnum.AWS_S3_BUCKET_REGION]: Joi.string().required(),
        [EnvEnum.AWS_S3_ACCESS_KEY]: Joi.string().required(),
        [EnvEnum.AWS_S3_SECRET_KEY]: Joi.string().required(),
        [EnvEnum.AWS_LAMBDA_ACCESS_KEY]: Joi.string().required(),
        [EnvEnum.AWS_LAMBDA_SECRET_KEY]: Joi.string().required(),
        [EnvEnum.AWS_LAMBDA_REGION]: Joi.string().required(),
        [EnvEnum.AWS_LAMBDA_FUNCTION_NAME]: Joi.string().required(),
        [EnvEnum.INTERESADOS_GET_BY_ID_API_URL]: Joi.string().required(),
        [EnvEnum.TODO_CREATE_API_URL]: Joi.string().required(),
        [EnvEnum.TODO_UPDATE_API_URL]: Joi.string().required(),
        [EnvEnum.NOTIFICACIONES_AUTH_API_URL]: Joi.string().required(),
        [EnvEnum.NOTIFICACIONES_CLIENT_ID]: Joi.string().required(),
        [EnvEnum.NOTIFICACIONES_CLIENT_SECRET]: Joi.string().required(),
        [EnvEnum.NOTIFICACIONES_GRANT_TYPE]: Joi.string().required(),
        [EnvEnum.NOTIFICACIONES_NOTIFICAR_API_URL]: Joi.string().required(),
        [EnvEnum.NOTIFICACIONES_PUBLICAR_REQUERIMIENTO_TEMPLATE_ID]:
          Joi.string().required(),
        [EnvEnum.NOTIFICACIONES_APP_UUID]: Joi.string().required(),
        [EnvEnum.NOTIFICACIONES_ASUNTO_PUBLICAR_REQUERIMIENTO]:
          Joi.string().required(),
        [EnvEnum.NOTIFICACIONES_ASUNTO_APLAZAR_REQUERIMIENTO]:
          Joi.string().required(),
        [EnvEnum.NOTIFICACIONES_CANTIDAD_MAX_INTERESADOS_POR_ENVIO]:
          Joi.number().required().default(100),
        [EnvEnum.TODO_MAX_CONCURRENTS]: Joi.number().required().default(10),
        [EnvEnum.RESPUESTAS_MAX_CONCURRENTS]: Joi.number()
          .required()
          .default(100),
        [EnvEnum.INTERESADOS_MAX_CONCURRENTS]: Joi.number()
          .required()
          .default(10),
        [EnvEnum.TODO_AXIOS_RETRIES]: Joi.number().required().default(3),
        [EnvEnum.TODO_AXIOS_DELAY]: Joi.number().required().default(1000),
        [EnvEnum.GET_USER_INFO_API_URL]: Joi.string().required(),
        [EnvEnum.LOCAL_TIMEZONE]: Joi.string().required(),
        [EnvEnum.DESTINATARIOS_MAX_CONCURRENTS]: Joi.number()
          .required()
          .default(100),
        [EnvEnum.NOTIFICACIONES_APLAZAR_REQUERIMIENTO_TEMPLATE_ID]:
          Joi.string().required(),
        [EnvEnum.INTERESADOS_API_URL]: Joi.string().required(),
        [EnvEnum.INTERESADOS_CACHE_TTL]: Joi.number().required().default(900),
        [EnvEnum.NOTIFICACIONES_RECORDAR_RESPONDER_REQUERIMIENTO_TEMPLATE_ID]:
          Joi.string().required(),
        [EnvEnum.NOTIFICACIONES_ASUNTO_RECORDAR_RESPONDER_REQUERIMIENTO]:
          Joi.string().required(),
      }),
    }),
  ],
  providers: [EnvironmentService],
  exports: [EnvironmentService],
})
export class EnvironmentModule {}
