import { Global, Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { MongooseModule } from '@nestjs/mongoose';
import { Censos, CensosSchema } from '../censos/schemas/censos.schema';
import { CensosCentro, CensosCentroSchema } from '../censos-centro/schemas/censos-centro.schema';
import { CentrosEducativos, CentrosEducativosSchema } from '../centros-educativos/schemas/centros-educativos.schema';
import { Usuarios, UsuariosSchema } from '../usuarios/schemas/usuarios.schema';
import { AccesoService } from './acceso.service';
import { CierreInterceptor } from './cierre.interceptor';

// Global: cualquier módulo puede usar AccesoService y estos modelos
@Global()
@Module({
    imports: [MongooseModule.forFeature([
        { name: Censos.name, schema: CensosSchema },
        { name: CensosCentro.name, schema: CensosCentroSchema },
        { name: CentrosEducativos.name, schema: CentrosEducativosSchema },
        { name: Usuarios.name, schema: UsuariosSchema },
    ])],
    providers: [AccesoService, { provide: APP_INTERCEPTOR, useClass: CierreInterceptor }],
    exports: [AccesoService, MongooseModule],
})
export class CommonModule {}
