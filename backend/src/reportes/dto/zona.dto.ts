import { SupervisorModule } from './supervisor/supervisor.module';
SupervisorModule,
import { IsIn, IsMongoId, IsOptional } from 'class-validator';
import type { Formato } from '../../common/exportar';

export class ZonaDto {
    // Opcional: si se envía, debe ser la zona asignada
    @IsOptional()
    @IsMongoId({ message: 'La zona no es válida' })
    zonaId?: string;
}

export class ExportarZonaDto extends ZonaDto {
    @IsIn(['pdf', 'xlsx'], { message: 'El formato debe ser pdf o xlsx' })
    formato: Formato;
}