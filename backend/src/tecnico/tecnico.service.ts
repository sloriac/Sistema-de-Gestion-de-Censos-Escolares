import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { AccesoService } from '../common/acceso.service';
import { periodoActivo } from '../common/periodo';
import { Censos } from '../censos/schemas/censos.schema';
import { CensosCentro, EstadoCensosCentro } from '../censos-centro/schemas/censos-centro.schema';
import { EstadoInconsistencia, Inconsistencias } from '../inconsistencias/schemas/inconsistencias.schema';
import type { UsuarioSesion } from '../auth/decorators/usuario-actual.decorator';

@Injectable()
export class TecnicoService {
    constructor(
        private readonly acceso: AccesoService,
        @InjectModel(CensosCentro.name) private readonly censosCentroModel: Model<CensosCentro>,
        @InjectModel(Censos.name) private readonly censosModel: Model<Censos>,
        @InjectModel(Inconsistencias.name) private readonly inconsistenciasModel: Model<Inconsistencias>,
    ) {}

    // RF-07: censos de los centros asignados
    async listar(tecnicoId: string, estado?: EstadoCensosCentro) {
        const centros = await this.acceso.centrosDelTecnico(tecnicoId);
        return this.censosCentroModel
            .find({ centroEducativoId: { $in: centros.map((c) => c._id) }, ...(estado && { estado }) })
            .populate('censoId')
            .populate('centroEducativoId')
            .sort({ ultimaModificacion: -1 });
    }

    async aprobar(id: string, usuario: UsuarioSesion) {
        const registro = await this.revisable(id, usuario);
        const pendientes = await this.inconsistenciasModel.exists({ censoCentroId: registro._id, estado: EstadoInconsistencia.pendiente });
        if (pendientes) throw new BadRequestException('No se puede aprobar: hay inconsistencias pendientes');
        registro.estado = EstadoCensosCentro.aprobado;
        registro.ultimaModificacion = new Date();
        return registro.save();
    }

    async rechazar(id: string, motivo: string, usuario: UsuarioSesion) {
        const registro = await this.revisable(id, usuario);
        const ahora = new Date();
        registro.estado = EstadoCensosCentro.rechazado;
        registro.observaciones.push({ mensaje: motivo, autorId: new Types.ObjectId(usuario.id), fecha: ahora });
        registro.ultimaModificacion = ahora;
        return registro.save();
    }

    // Solo centros asignados, censos enviados y periodo activo
    private async revisable(id: string, usuario: UsuarioSesion) {
        const registro = await this.acceso.registroPermitido(id, usuario);
        if (registro.estado !== EstadoCensosCentro.enviado) {
            throw new BadRequestException('Solo se pueden revisar censos enviados');
        }
        const censo = await this.censosModel.findById(registro.censoId);
        if (!censo || !periodoActivo(censo)) throw new BadRequestException('No se puede revisar fuera del periodo censal');
        return registro;
    }
}