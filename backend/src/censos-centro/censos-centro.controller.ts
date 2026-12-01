import { Body, Controller, Get, HttpCode, Param, Post, Put } from '@nestjs/common';
import { CensosCentroService } from './censos-centro.service';
import { DirectorService } from './director.service';
import { CrearCensosCentroDto } from './dto/crear-censos-centro.dto';
import { ActualizarCensosCentroDto } from './dto/actualizar-censos-centro.dto';
import { GuardarRespuestasDto } from './dto/guardar-respuestas.dto';
import { EstadoCensosCentro } from './schemas/censos-centro.schema';
import { Roles } from '../auth/decorators/roles.decorator';
import { UsuarioActual } from '../auth/decorators/usuario-actual.decorator';
import type { UsuarioSesion } from '../auth/decorators/usuario-actual.decorator';
import { RolUsuario } from '../usuarios/schemas/usuarios.schema';

@Controller('censos-centro')
export class CensosCentroController {
  constructor(
    private readonly censosCentroService: CensosCentroService,
    private readonly directorService: DirectorService,
  ) {}

  // CRUD básico: no está en la EDS, queda solo para la Jefatura
  @Roles(RolUsuario.jefaturaDae)
  @Post()
  crear(@Body() dto: CrearCensosCentroDto) {return this.censosCentroService.crear(dto);}
  @Roles(RolUsuario.jefaturaDae)
  @Get()
  listar() {return this.censosCentroService.listar();}
  @Roles(RolUsuario.jefaturaDae)
  @Put(':id')
  actualizar(@Param('id') id: string, @Body() dto: ActualizarCensosCentroDto) {return this.censosCentroService.actualizar(id, dto);}

  // 'mis-censos' va antes de ':id'
  @Roles(RolUsuario.director)
  @Get('mis-censos')
  misCensos(@UsuarioActual() usuario: UsuarioSesion) {return this.directorService.misCensos(usuario);}

  // Cualquier rol, pero solo sobre sus centros
  @Get(':id')
  buscarPorId(@Param('id') id: string, @UsuarioActual() usuario: UsuarioSesion) {return this.censosCentroService.buscarPermitido(id, usuario);}

  @Roles(RolUsuario.director)
  @Get(':id/observaciones')
  observaciones(@Param('id') id: string, @UsuarioActual() usuario: UsuarioSesion) {return this.directorService.observaciones(id, usuario);}

  @Roles(RolUsuario.director)
  @Put(':id/borrador')
  borrador(@Param('id') id: string, @Body() dto: GuardarRespuestasDto, @UsuarioActual() usuario: UsuarioSesion) {
    return this.directorService.guardar(id, dto.respuestas, usuario, EstadoCensosCentro.borrador);
  }

  @Roles(RolUsuario.director)
  @Post(':id/enviar')
  @HttpCode(200)
  enviar(@Param('id') id: string, @UsuarioActual() usuario: UsuarioSesion) {
    return this.directorService.enviar(id, usuario, EstadoCensosCentro.borrador);
  }

  @Roles(RolUsuario.director)
  @Put(':id/corregir')
  corregir(@Param('id') id: string, @Body() dto: GuardarRespuestasDto, @UsuarioActual() usuario: UsuarioSesion) {
    return this.directorService.guardar(id, dto.respuestas, usuario, EstadoCensosCentro.conObservaciones);
  }

  @Roles(RolUsuario.director)
  @Post(':id/reenviar')
  @HttpCode(200)
  reenviar(@Param('id') id: string, @UsuarioActual() usuario: UsuarioSesion) {
    return this.directorService.enviar(id, usuario, EstadoCensosCentro.conObservaciones);
  }
}
