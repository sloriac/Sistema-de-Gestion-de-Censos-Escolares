import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Inconsistencias, InconsistenciasSchema } from '../inconsistencias/schemas/inconsistencias.schema';
import { ReportesController } from './reportes.controller';
import { ReportesService } from './reportes.service';

@Module({
    imports: [MongooseModule.forFeature([{ name: Inconsistencias.name, schema: InconsistenciasSchema }])],
    controllers: [ReportesController],
    providers: [ReportesService],
})
export class ReportesModule {}