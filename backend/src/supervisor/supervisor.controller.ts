import { Controller, Get, Query } from '@nestjs/common';
import { Roles } from '../auth/decorators/roles.decorator';
import { UsuarioActual } from '../auth/decorators/usuario-actual.decorator';
import type { UsuarioSesion } from '../auth/decorators/usuario-actual.decorator';
import { RolUsuario } from '../usuarios/schemas/usuarios.schema';
import { AvanceDto } from '../reportes/dto/avance.dto';
import { SupervisorService } from './supervisor.service';

@Roles(RolUsuario.supervisor)
@Controller('supervisor')
export class SupervisorController {
    constructor(private readonly supervisorService: SupervisorService) {}

    @Get('centros')
    centros(@UsuarioActual() usuario: UsuarioSesion) {return this.supervisorService.centros(usuario.id);}

    @Get('avance')
    avance(@Query() filtros: AvanceDto, @UsuarioActual() usuario: UsuarioSesion) {
        return this.supervisorService.avance(usuario.id, filtros.centroId);
    }
}