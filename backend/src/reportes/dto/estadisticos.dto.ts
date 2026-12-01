import { IsIn, IsOptional, Matches } from 'class-validator';
import type { Formato } from '../../common/exportar';

export class EstadisticosDto {
    // Cantidad de periodos censales a incluir, desde el más reciente
    @IsOptional()
    @Matches(/^[1-9]\d*$/, { message: 'periodos debe ser un número mayor que 0' })
    periodos?: string;
}

export class ExportarEstadisticosDto extends EstadisticosDto {
    @IsIn(['pdf', 'xlsx'], { message: 'El formato debe ser pdf o xlsx' })
    formato: Formato;
}
