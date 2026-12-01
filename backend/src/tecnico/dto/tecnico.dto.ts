import { Transform } from 'class-transformer';
import { IsIn, IsOptional, IsString, MinLength } from 'class-validator';
import { EstadoCensosCentro } from '../../censos-centro/schemas/censos-centro.schema';

export class FiltrarCensosTecnicoDto {
    @IsOptional()
    @IsIn(Object.values(EstadoCensosCentro), { message: 'El estado no es válido' })
    estado?: EstadoCensosCentro;
}

export class RechazarCensoDto {
    @Transform(({value}) => typeof value === 'string' ? value.trim() : value)
    @IsString({ message: 'El motivo debe ser texto' })
    @MinLength(10, { message: 'El motivo debe tener al menos 10 caracteres' })
    motivo: string;
}