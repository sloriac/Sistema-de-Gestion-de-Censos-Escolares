import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { EstadoInconsistencia, Inconsistencias, InconsistenciasDocument } from './schemas/inconsistencias.schema';
import { EstadoCensosCentro } from '../censos-centro/schemas/censos-centro.schema';
import { Censos } from '../censos/schemas/censos.schema';
import { AccesoService } from '../common/acceso.service';
import { periodoActivo } from '../common/periodo';
import type { UsuarioSesion } from '../auth/decorators/usuario-actual.decorator';
import { CrearInconsistenciasDto } from './dto/crear-inconsistencias.dto';

@Injectable()
export class InconsistenciasService {
    constructor(
        @InjectModel(Inconsistencias.name) private readonly inconsistenciasModel: Model<InconsistenciasDocument>,
        @InjectModel(Censos.name) private readonly censosModel: Model<Censos>,
        private readonly acceso: AccesoService,
    ) {}

    async crear(censoCentroId: string, dto: CrearInconsistenciasDto, usuario: UsuarioSesion) {
        const censo = await this.enviadoPermitido(censoCentroId, usuario);
        return this.inconsistenciasModel.create({ ...dto, censoCentroId: censo._id, tecnicoId: new Types.ObjectId(usuario.id) });
    }

    async listarPorCenso(censoCentroId: string, usuario: UsuarioSesion) {
        const censo = await this.acceso.registroPermitido(censoCentroId, usuario);
        return this.inconsistenciasModel.find({ censoCentroId: censo._id });
    }

    async marcarCorregida(id: string, usuario: UsuarioSesion) {
        this.acceso.validarId(id);
        const inconsistencia = await this.inconsistenciasModel.findById(id);
        if (!inconsistencia) throw new NotFoundException('Inconsistencia no encontrada');
        // Confirma que el censo sea de un centro asignado
        await this.acceso.registroPermitido(inconsistencia.censoCentroId.toString(), usuario);
        inconsistencia.estado = EstadoInconsistencia.corregida;
        return inconsistencia.save();
    }

    async devolver(censoCentroId: string, usuario: UsuarioSesion) {
        const censo = await this.enviadoPermitido(censoCentroId, usuario);
        const hayPendientes = await this.inconsistenciasModel.exists({ censoCentroId: censo._id, estado: EstadoInconsistencia.pendiente });
        if (!hayPendientes) throw new BadRequestException('No se puede devolver el censo porque no tiene inconsistencias pendientes');
        censo.estado = EstadoCensosCentro.conObservaciones;
        censo.ultimaModificacion = new Date();
        return censo.save();
    }

    // Centro asignado, censo enviado y periodo activo
    private async enviadoPermitido(censoCentroId: string, usuario: UsuarioSesion) {
        const registro = await this.acceso.registroPermitido(censoCentroId, usuario);
        if (registro.estado !== EstadoCensosCentro.enviado) throw new BadRequestException('El censo debe estar enviado');
        const censo = await this.censosModel.findById(registro.censoId);
        if (!censo || !periodoActivo(censo)) throw new BadRequestException('No se puede revisar fuera del periodo censal');
        return registro;
    }
}