import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { AccesoService } from '../common/acceso.service';
import { periodoActivo } from '../common/periodo';
import { Censos } from '../censos/schemas/censos.schema';
import { FormulariosCensales } from '../formularios-censales/schemas/formularios-censales.schema';
import { Inconsistencias } from '../inconsistencias/schemas/inconsistencias.schema';
import type { UsuarioSesion } from '../auth/decorators/usuario-actual.decorator';
import { CensosCentro, EstadoCensosCentro } from './schemas/censos-centro.schema';
import { RespuestaDto } from './dto/respuesta.dto';
import { validarRespuestas } from './validar-respuestas';

@Injectable()
export class DirectorService {
    constructor(
        private readonly acceso: AccesoService,
        @InjectModel(CensosCentro.name) private readonly censosCentroModel: Model<CensosCentro>,
        @InjectModel(Censos.name) private readonly censosModel: Model<Censos>,
        @InjectModel(FormulariosCensales.name) private readonly formulariosModel: Model<FormulariosCensales>,
        @InjectModel(Inconsistencias.name) private readonly inconsistenciasModel: Model<Inconsistencias>,
    ) {}

    // RF-11: censo activo con su formulario y los datos precargados del centro
    async vigente(usuario: UsuarioSesion) {
        const centro = await this.acceso.centroDelDirector(usuario.id);
        const ahora = new Date();
        const censo = await this.censosModel
            .findOne({ fechaApertura: { $lte: ahora }, fechaCierre: { $gte: ahora } })
            .sort({ fechaApertura: -1 });
        if (!censo) throw new NotFoundException('No hay un periodo censal activo');
        const formulario = await this.formulariosModel.findById(censo.formularioId);
        if (!formulario) throw new NotFoundException('El censo no tiene un formulario disponible');

        // La primera vez crea el borrador del centro; después devuelve el mismo
        const censoCentro = await this.censosCentroModel.findOneAndUpdate(
            { censoId: censo._id, centroEducativoId: centro._id },
            { $setOnInsert: { estado: EstadoCensosCentro.borrador, respuestas: [], observaciones: [], ultimaModificacion: ahora } },
            { upsert: true, returnDocument: 'after' },
        );
        return { censo, formulario, centro, censoCentro };
    }

    // RF-13: censos enviados del centro, incluidos periodos anteriores
    async misCensos(usuario: UsuarioSesion) {
        const centro = await this.acceso.centroDelDirector(usuario.id);
        return this.censosCentroModel
            .find({ centroEducativoId: centro._id, estado: { $ne: EstadoCensosCentro.borrador } })
            .populate('censoId')
            .sort({ ultimaModificacion: -1 });
    }

    // RF-13: observaciones, motivo e inconsistencias
    async observaciones(id: string, usuario: UsuarioSesion) {
        const registro = await this.acceso.registroPermitido(id, usuario);
        const inconsistencias = await this.inconsistenciasModel.find({ censoCentroId: registro._id });
        return { estado: registro.estado, observaciones: registro.observaciones, inconsistencias };
    }

    // RF-12 y RF-14: guarda respuestas sin enviar
    async guardar(id: string, respuestas: RespuestaDto[], usuario: UsuarioSesion, estadoRequerido: EstadoCensosCentro) {
        const { registro, formulario } = await this.prepararEdicion(id, usuario, estadoRequerido);
        validarRespuestas(formulario.secciones, respuestas, false);
        registro.set({ respuestas, ultimaModificacion: new Date() });
        return registro.save();
    }

    // RF-11 y RF-14: envío o reenvío definitivo
    async enviar(id: string, usuario: UsuarioSesion, estadoRequerido: EstadoCensosCentro) {
        const { registro, formulario } = await this.prepararEdicion(id, usuario, estadoRequerido);
        validarRespuestas(formulario.secciones, registro.respuestas, true);
        const ahora = new Date();
        registro.estado = EstadoCensosCentro.enviado;
        registro.fechaEnvio = ahora;
        registro.enviadoPor = new Types.ObjectId(usuario.id);
        registro.ultimaModificacion = ahora;
        return registro.save();
    }

    // Reglas comunes: centro propio, estado correcto y periodo activo
    private async prepararEdicion(id: string, usuario: UsuarioSesion, estadoRequerido: EstadoCensosCentro) {
        const registro = await this.acceso.registroPermitido(id, usuario);
        if (registro.estado !== estadoRequerido) {
            throw new BadRequestException(`El censo debe estar en estado ${estadoRequerido} y está en ${registro.estado}`);
        }
        const censo = await this.censosModel.findById(registro.censoId);
        if (!censo || !periodoActivo(censo)) throw new BadRequestException('El periodo censal está inactivo');
        const formulario = await this.formulariosModel.findById(censo.formularioId);
        if (!formulario) throw new NotFoundException('El censo no tiene un formulario disponible');
        return { registro, formulario };
    }
}
