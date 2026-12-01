import { Controller, Get, Query } from '@nestjs/common';
import { Roles } from '../auth/decorators/roles.decorator';
import { RolUsuario } from '../usuarios/schemas/usuarios.schema';
import { ReportesService } from './reportes.service';
import { EstadisticosDto, ExportarEstadisticosDto } from './dto/estadisticos.dto';
import { AvanceDto } from './dto/avance.dto';
import { ExportarZonaDto, ZonaDto } from './dto/zona.dto';
import { UsuarioActual } from '../auth/decorators/usuario-actual.decorator';
import type { UsuarioSesion } from '../auth/decorators/usuario-actual.decorator';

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

    @Roles(RolUsuario.tecnicoDae)
    @Get('avance')
    avance(@Query() filtros: AvanceDto, @UsuarioActual() usuario: UsuarioSesion) {
        return this.reportesService.avance(usuario.id, filtros.centroId);
    }

    @Roles(RolUsuario.supervisor)
    @Get('zona')
    zona(@Query() filtros: ZonaDto, @UsuarioActual() usuario: UsuarioSesion) {
        return this.reportesService.zona(usuario.id, filtros.zonaId);
    }

    @Roles(RolUsuario.supervisor)
    @Get('zona/exportar')
    exportarZona(@Query() filtros: ExportarZonaDto, @UsuarioActual() usuario: UsuarioSesion) {
        return this.reportesService.exportarZona(usuario.id, filtros.formato, filtros.zonaId);
    }
}