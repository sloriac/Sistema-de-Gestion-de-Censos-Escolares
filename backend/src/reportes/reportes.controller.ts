import { Controller, Get, Query } from '@nestjs/common';
import { Roles } from '../auth/decorators/roles.decorator';
import { RolUsuario } from '../usuarios/schemas/usuarios.schema';
import { ReportesService } from './reportes.service';
import { EstadisticosDto, ExportarEstadisticosDto } from './dto/estadisticos.dto';

@Controller('reportes')
export class ReportesController {
    constructor(private readonly reportesService: ReportesService) {}

    @Roles(RolUsuario.jefaturaDae)
    @Get('estadisticos')
    estadisticos(@Query() filtros: EstadisticosDto) {return this.reportesService.estadisticos(filtros.periodos);}

    @Roles(RolUsuario.jefaturaDae)
    @Get('estadisticos/exportar')
    exportarEstadisticos(@Query() filtros: ExportarEstadisticosDto) {
        return this.reportesService.exportarEstadisticos(filtros.formato, filtros.periodos);
    }
}
