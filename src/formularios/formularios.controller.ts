import { Controller, Get, Param, ParseUUIDPipe } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiInternalServerErrorResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { FormularioDto } from './dto/formulario.dto';
import { FormulariosService } from './formularios.service';

@Controller({
  path: 'formularios',
  version: '1',
})
@ApiTags('Formularios')
export class FormulariosController {
  constructor(private readonly formulariosService: FormulariosService) {}

  @Get('/:id')
  @ApiOperation({
    description:
      'Obtiene el detalle completo de un formulario por su ID, incluyendo sus columnas asociadas.',
    summary: 'Obtener formulario por ID',
    operationId: 'get-obtener-formulario',
  })
  @ApiOkResponse({
    type: FormularioDto,
  })
  @ApiBadRequestResponse({
    description: 'Bad request error',
  })
  @ApiNotFoundResponse({
    description: 'Not found',
  })
  @ApiInternalServerErrorResponse({
    description: 'Internal server error',
  })
  @ApiParam({
    name: 'id',
    required: true,
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  obtenerFormulario(
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<FormularioDto> {
    return this.formulariosService.obtenerFormulario(id);
  }

  @Get()
  @ApiOperation({
    description:
      'Obtiene todos los formularios incluyendo sus columnas asociadas.',
    summary: 'Obtener formularios',
    operationId: 'get-obtener-formularios',
  })
  @ApiOkResponse({
    type: FormularioDto,
    isArray: true,
  })
  @ApiBadRequestResponse({
    description: 'Bad request error',
  })
  @ApiInternalServerErrorResponse({
    description: 'Internal server error',
  })
  obtenerFormularios(): Promise<FormularioDto[]> {
    return this.formulariosService.obtenerFormularios();
  }
}
