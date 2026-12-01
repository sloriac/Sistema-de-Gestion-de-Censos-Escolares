import { Body, Controller, Get, Param, Post, Put, Query } from '@nestjs/common';
import { CensosService } from './censos.service';
import { CrearCensosDto } from './dto/crear-censos.dto';
import { ActualizarCensosDto } from './dto/actualizar-censos.dto';
import { EstadoCensosDto } from './dto/estado-censos.dto';
import { Roles } from '../auth/decorators/roles.decorator';
import { RolUsuario } from '../usuarios/schemas/usuarios.schema';
import { DirectorService } from '../censos-centro/director.service';
import { UsuarioActual } from '../auth/decorators/usuario-actual.decorator';
import type { UsuarioSesion } from '../auth/decorators/usuario-actual.decorator';

@Controller('censos')
export class CensosController {
  constructor(
    private readonly censosService: CensosService,
    private readonly directorService: DirectorService,
  ) {}

  @Roles(RolUsuario.jefaturaDae)
  @Post()
  crear(@Body() dto: CrearCensosDto) {return this.censosService.crear(dto);}
  @Get()
  listar() {return this.censosService.listar();}
  // Las rutas fijas van antes de ':id'
  @Roles(RolUsuario.jefaturaDae)
  @Get('proximos-a-cerrar')
  proximosACerrar() {return this.censosService.proximosACerrar();}
  @Roles(RolUsuario.jefaturaDae)
  @Get('estado')
  resumenEstados(@Query() filtros: EstadoCensosDto) {return this.censosService.resumenEstados(filtros);}
  @Roles(RolUsuario.jefaturaDae)
  @Get(':id/centros')
  estadoPorCentro(@Param('id') id: string) {return this.censosService.estadoPorCentro(id);}
  @Roles(RolUsuario.director)
  @Get('vigente')
  vigente(@UsuarioActual() usuario: UsuarioSesion) {return this.directorService.vigente(usuario);}
  @Get(':id')
  buscarPorId(@Param('id') id: string) {return this.censosService.buscarPorId(id)}
  @Roles(RolUsuario.jefaturaDae)
  @Put(':id/fechas')
  actualizar(@Param('id') id: string, @Body() dto: ActualizarCensosDto) {return this.censosService.actualizar(id, dto);}


}

