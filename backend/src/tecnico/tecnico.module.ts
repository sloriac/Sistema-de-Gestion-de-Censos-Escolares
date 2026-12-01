import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Inconsistencias, InconsistenciasSchema } from '../inconsistencias/schemas/inconsistencias.schema';
import { TecnicoController } from './tecnico.controller';
import { TecnicoService } from './tecnico.service';

@Module({
    imports: [MongooseModule.forFeature([{ name: Inconsistencias.name, schema: InconsistenciasSchema }])],
    controllers: [TecnicoController],
    providers: [TecnicoService],
})
export class TecnicoModule {}