import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { ZonasService } from './zonas.service';
import { CrearZonasDto } from './dto/crear-zonas.dto';
import { ActualizarZonasDto } from './dto/actualizar-zonas.dto';
import { Roles } from '../auth/decorators/roles.decorator';
import { RolUsuario } from '../usuarios/schemas/usuarios.schema';

@Controller('zonas')
export class ZonasController {
  constructor(private readonly zonasService: ZonasService) {}

  @Roles(RolUsuario.jefaturaDae)
  @Post()
  crear(@Body() dto: CrearZonasDto) {return this.zonasService.crear(dto);}
  @Get()
  listar() {return this.zonasService.listar()}
  @Get(':id')
  buscarPorId(@Param('id') id: string) {return this.zonasService.buscarPorId(id);}
  @Roles(RolUsuario.jefaturaDae)
  @Patch(':id')
  actualizar(@Param('id') id: string, @Body() dto: ActualizarZonasDto) {return this.zonasService.actualizar(id, dto);}
  @Roles(RolUsuario.jefaturaDae)
  @Delete(':id')
  eliminar(@Param('id') id: string) {return this.zonasService.eliminar(id);}
}