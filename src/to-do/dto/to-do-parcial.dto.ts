import { PartialType } from '@nestjs/swagger';
import { ToDoDto } from './to-do.dto';

export class ToDoParcialDTO extends PartialType(ToDoDto) {}
