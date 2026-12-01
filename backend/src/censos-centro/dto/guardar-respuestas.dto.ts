import { Type } from 'class-transformer';
import { IsArray, ValidateNested } from 'class-validator';
import { RespuestaDto } from './respuesta.dto';

export class GuardarRespuestasDto {
    @IsArray({ message: 'Las respuestas deben ser una lista' })
    @ValidateNested({ each: true })
    @Type(() => RespuestaDto)
    respuestas: RespuestaDto[];
}
