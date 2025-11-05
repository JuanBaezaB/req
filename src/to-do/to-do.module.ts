import { HttpModule } from '@nestjs/axios';
import { Module } from '@nestjs/common';
import { ToDoService } from './to-do.service';

@Module({
  imports: [HttpModule],
  providers: [ToDoService],
  exports: [ToDoService],
})
export class ToDoModule {}
