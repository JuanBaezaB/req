import { HttpModule } from '@nestjs/axios';
import { CacheModule } from '@nestjs/cache-manager';
import { Module } from '@nestjs/common';
import { InteresadosService } from './interesados.service';

@Module({
  imports: [HttpModule, CacheModule.register()],
  providers: [InteresadosService],
  exports: [InteresadosService],
})
export class InteresadosModule {}
