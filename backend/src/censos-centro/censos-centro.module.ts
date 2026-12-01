import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { CensosCentroService } from './censos-centro.service';
import { CensosCentroController } from './censos-centro.controller';
import { CensosCentro, CensosCentroSchema } from './schemas/censos-centro.schema';
import { DirectorService } from './director.service';
import { FormulariosCensales, FormulariosCensalesSchema } from '../formularios-censales/schemas/formularios-censales.schema';
import { Inconsistencias, InconsistenciasSchema } from '../inconsistencias/schemas/inconsistencias.schema';

@Module({
  imports: [MongooseModule.forFeature([
    { name: CensosCentro.name, schema: CensosCentroSchema },
    { name: FormulariosCensales.name, schema: FormulariosCensalesSchema },
    { name: Inconsistencias.name, schema: InconsistenciasSchema },
  ])],
  controllers: [CensosCentroController],
  providers: [CensosCentroService, DirectorService],
  exports: [DirectorService],
})
export class CensosCentroModule {}
