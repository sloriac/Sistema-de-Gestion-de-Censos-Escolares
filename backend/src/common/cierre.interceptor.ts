import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Censos, EstadosCenso } from '../censos/schemas/censos.schema';
import { CensosCentro, EstadoCensosCentro } from '../censos-centro/schemas/censos-centro.schema';

// Cierre automático: antes de cada petición pone al día los estados según las fechas
@Injectable()
export class CierreInterceptor implements NestInterceptor {
    constructor(
        @InjectModel(Censos.name) private readonly censosModel: Model<Censos>,
        @InjectModel(CensosCentro.name) private readonly censosCentroModel: Model<CensosCentro>,
    ) {}

    async intercept(_context: ExecutionContext, next: CallHandler) {
        const ahora = new Date();
        await this.censosModel.updateMany({ fechaCierre: { $lt: ahora } }, { estado: EstadosCenso.cerrado });
        await this.censosModel.updateMany({ fechaApertura: { $lte: ahora }, fechaCierre: { $gte: ahora } }, { estado: EstadosCenso.abierto });
        await this.censosModel.updateMany({ fechaApertura: { $gt: ahora } }, { estado: EstadosCenso.programado });

        // Al cerrar, cada censo conserva su estado, salvo los que quedaron con observaciones
        const cerrados = await this.censosModel.find({ estado: EstadosCenso.cerrado }).distinct('_id');
        await this.censosCentroModel.updateMany(
            { censoId: { $in: cerrados }, estado: EstadoCensosCentro.conObservaciones },
            { estado: EstadoCensosCentro.rechazado, ultimaModificacion: ahora },
        );
        return next.handle();
    }
}
