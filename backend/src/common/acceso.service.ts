import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { isValidObjectId, Model } from 'mongoose';
import { CentrosEducativos } from '../centros-educativos/schemas/centros-educativos.schema';
import { CensosCentro } from '../censos-centro/schemas/censos-centro.schema';
import { RolUsuario, Usuarios } from '../usuarios/schemas/usuarios.schema';
import type { UsuarioSesion } from '../auth/decorators/usuario-actual.decorator';

// Reglas de "quién puede ver qué centro", en un solo lugar
@Injectable()
export class AccesoService {
    constructor(
        @InjectModel(CentrosEducativos.name) private readonly centrosModel: Model<CentrosEducativos>,
        @InjectModel(CensosCentro.name) private readonly censosCentroModel: Model<CensosCentro>,
        @InjectModel(Usuarios.name) private readonly usuariosModel: Model<Usuarios>,
    ) {}

    validarId(id: string) {
        if (!isValidObjectId(id)) throw new BadRequestException('El id no es valido');
    }

    async centroDelDirector(directorId: string) {
        const centro = await this.centrosModel.findOne({ directorId }).populate('zonaId');
        if (!centro) throw new NotFoundException('No tiene un centro educativo asignado');
        return centro;
    }

    async centrosDelTecnico(tecnicoId: string) {
        return this.centrosModel.find({ tecnicoId }).populate('zonaId').sort({ nombre: 1 });
    }

    async zonaDelSupervisor(supervisorId: string) {
        const supervisor = await this.usuariosModel.findById(supervisorId);
        if (!supervisor?.zonaId) throw new NotFoundException('No tiene una zona asignada');
        return supervisor.zonaId.toString();
    }

    async centrosDelSupervisor(supervisorId: string) {
        const zonaId = await this.zonaDelSupervisor(supervisorId);
        return this.centrosModel.find({ zonaId }).populate('zonaId').sort({ nombre: 1 });
    }

    async verificarCentro(centroId: string, usuario: UsuarioSesion) {
        if (usuario.rol === RolUsuario.jefaturaDae) return;
        let filtro: { directorId: string } | { tecnicoId: string } | { zonaId: string };
        if (usuario.rol === RolUsuario.director) filtro = { directorId: usuario.id };
        else if (usuario.rol === RolUsuario.tecnicoDae) filtro = { tecnicoId: usuario.id };
        else filtro = { zonaId: await this.zonaDelSupervisor(usuario.id) };

        const permitido = await this.centrosModel.exists({ _id: centroId, ...filtro });
        if (!permitido) throw new ForbiddenException('No tiene acceso a este centro educativo');
    }

    // Busca el censo de un centro y confirma que el usuario pueda usarlo
    async registroPermitido(id: string, usuario: UsuarioSesion) {
        this.validarId(id);
        const registro = await this.censosCentroModel.findById(id);
        if (!registro) throw new NotFoundException('El censo del centro no existe');
        await this.verificarCentro(registro.centroEducativoId.toString(), usuario);
        return registro;
    }
}
