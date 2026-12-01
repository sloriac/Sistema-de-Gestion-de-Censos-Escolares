import { Body, Controller, Get, Param, Patch, Query } from '@nestjs/common';
import { Roles } from '../auth/decorators/roles.decorator';
import { UsuarioActual } from '../auth/decorators/usuario-actual.decorator';
import type { UsuarioSesion } from '../auth/decorators/usuario-actual.decorator';
import { RolUsuario } from '../usuarios/schemas/usuarios.schema';
import { TecnicoService } from './tecnico.service';
import { FiltrarCensosTecnicoDto, RechazarCensoDto } from './dto/tecnico.dto';

// Controller vacío porque las rutas empiezan distinto
@Roles(RolUsuario.tecnicoDae)
@Controller()
export class TecnicoController {
    constructor(private readonly tecnicoService: TecnicoService) {}

    @Get('tecnico/censos')
    listar(@Query() filtros: FiltrarCensosTecnicoDto, @UsuarioActual() usuario: UsuarioSesion) {
        return this.tecnicoService.listar(usuario.id, filtros.estado);
    }

    @Patch('censos-centro/:id/aprobar')
    aprobar(@Param('id') id: string, @UsuarioActual() usuario: UsuarioSesion) {return this.tecnicoService.aprobar(id, usuario);}

    @Patch('censos-centro/:id/rechazar')
    rechazar(@Param('id') id: string, @Body() dto: RechazarCensoDto, @UsuarioActual() usuario: UsuarioSesion) {
        return this.tecnicoService.rechazar(id, dto.motivo, usuario);
    }
}