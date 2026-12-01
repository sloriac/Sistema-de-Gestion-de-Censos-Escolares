import { ForbiddenException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { AccesoService } from '../common/acceso.service';
import { Censos } from '../censos/schemas/censos.schema';
import { CensosCentro } from '../censos-centro/schemas/censos-centro.schema';

@Injectable()
export class SupervisorService {
    constructor(
        private readonly acceso: AccesoService,
        @InjectModel(Censos.name) private readonly censosModel: Model<Censos>,
        @InjectModel(CensosCentro.name) private readonly censosCentroModel: Model<CensosCentro>,
    ) {}

    // RF-15: centros de la zona asignada
    async centros(supervisorId: string) {
        return this.acceso.centrosDelSupervisor(supervisorId);
    }

    // RF-15: estado de los censos de esos centros
    async avance(supervisorId: string, centroId?: string) {
        let centros = await this.acceso.centrosDelSupervisor(supervisorId);
        if (centroId) {
            centros = centros.filter((centro) => centro.id === centroId);
            if (centros.length === 0) throw new ForbiddenException('Ese centro no pertenece a su zona');
        }
        const censos = await this.censosModel.find().sort({ fechaApertura: -1 });
        const registros = await this.censosCentroModel.find({ centroEducativoId: { $in: centros.map((c) => c._id) } });

        return censos.flatMap((censo) => centros.map((centro) => {
            const registro = registros.find((r) => r.censoId.toString() === censo.id && r.centroEducativoId.toString() === centro.id);
            return { periodo: censo.periodo, codigo: centro.codigo, centro: centro.nombre, estado: registro?.estado ?? 'sin_iniciar' };
        }));
    }
}