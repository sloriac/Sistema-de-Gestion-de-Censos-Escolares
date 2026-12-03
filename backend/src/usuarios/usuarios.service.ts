import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { RolUsuario, Usuarios, UsuariosDocument } from './schemas/usuarios.schema';
import { isValidObjectId, Model } from 'mongoose';
import { CrearUsuariosDto } from './dto/crear-usuarios.dto';
import bcrypt from 'bcrypt';
import { ActualizarUsuariosDto } from './dto/actualizar-usuarios.dto';
import { CambiarUsuariosDto } from './dto/cambiar-usuarios.dto';
import { CentrosEducativos } from '../centros-educativos/schemas/centros-educativos.schema';

const saltRounds = 10;

@Injectable()
export class UsuariosService {
    //Inyeccion del modelo
    constructor(
        @InjectModel(Usuarios.name) private readonly usuariosModel: Model<UsuariosDocument>,
        @InjectModel(CentrosEducativos.name) private readonly centrosModel: Model<CentrosEducativos>,
    ) {}

    //Metodos CRUD

    //C - CREATE
    async crear(dto: CrearUsuariosDto) {
        const { centroId, centrosIds, ...datos } = dto;
        const correoExistente = await this.usuariosModel.findOne({ correoInstitucional: dto.correoInstitucional})
        if (correoExistente) {throw new ConflictException('El correo institucional ingresado ya se encuentra en la base de datos');}
        // Se valida la asignacion antes de crear el usuario, para no dejar usuarios a medias
        await this.validarAsignacion(dto);
        const contrasenaHasheada = await bcrypt.hash(dto.contrasena, saltRounds); 
        const usuarioCreado = await this.usuariosModel.create({...datos, contrasena: contrasenaHasheada, estado: dto.estado?? true});  
        // Se liga el usuario a su(s) centro(s) en centrosEducativos
        if (dto.rol === RolUsuario.director) {
            await this.centrosModel.updateOne({ _id: centroId }, { directorId: usuarioCreado._id });
        } else if (dto.rol === RolUsuario.tecnicoDae) {
            await this.centrosModel.updateMany({ _id: { $in: centrosIds } }, { tecnicoId: usuarioCreado._id });
        }
        const objetoUsuarioACrear = usuarioCreado.toObject()
        const { contrasena, ...usuarioSinContrasena } = objetoUsuarioACrear;
        return usuarioSinContrasena;
    }

    // Reglas de asignacion segun el rol
    private async validarAsignacion(dto: CrearUsuariosDto) {
        if (dto.rol === RolUsuario.supervisor && !dto.zonaId) {
            throw new BadRequestException('El Supervisor debe tener una zona asignada');
        }
        if (dto.rol === RolUsuario.director) {
            if (!dto.centroId) throw new BadRequestException('El Director debe tener un centro educativo asignado');
            const centro = await this.centrosModel.findById(dto.centroId);
            if (!centro) throw new NotFoundException('El centro educativo no existe');
            if (centro.directorId) throw new ConflictException('Ese centro educativo ya tiene un Director asignado');
        }
        if (dto.rol === RolUsuario.tecnicoDae) {
            const ids = [...new Set(dto.centrosIds ?? [])];
            if (ids.length === 0) throw new BadRequestException('El Técnico DAE debe tener al menos un centro educativo asignado');
            const centros = await this.centrosModel.find({ _id: { $in: ids } });
            if (centros.length !== ids.length) throw new NotFoundException('Alguno de los centros educativos no existe');
            if (centros.some((centro) => centro.tecnicoId)) {
                throw new ConflictException('Alguno de los centros educativos ya tiene un Técnico DAE asignado');
            }
        }
    }
    //R - READ 
    async listar() {return this.usuariosModel.find().select('-contrasena')}
    //R - READ - un usuario
    async buscarPorId(id: string) {
        this.validarId(id);
        const usuario = await this.usuariosModel.findById(id).select('-contrasena');
        if (!usuario) throw new NotFoundException('El usuario no existe en la base de datos');
        return usuario;
    }
    //U - UPDATE
    async actualizar(id: string, dto: ActualizarUsuariosDto) {
        this.validarId(id);
        if (dto.correoInstitucional) {
            const correoBuscado = await this.usuariosModel.findOne({
                correoInstitucional: dto.correoInstitucional, _id: {$ne: id}});
            if (correoBuscado) {throw new ConflictException('Ya hay un usuario con este correo electronico')};
        }
        const usuario = await this.usuariosModel.findByIdAndUpdate(id, dto, {
            returnDocument: 'after',
            runValidators: true,
        }).select('-contrasena');
        if (!usuario) throw new NotFoundException('El usuario no existe en la base de datos');
        return usuario;
    }

    //U - UPDATE 
    async cambiarRol(id: string, dto: CambiarUsuariosDto) {
        this.validarId(id);
        const anterior = await this.usuariosModel.findById(id);
        if (!anterior) {throw new NotFoundException('El usuario buscado no se encuentra en la base de datos');}

        // Al cambiar de rol se pierden las asignaciones
        if (anterior.rol !== dto.rol) {
            await this.centrosModel.updateMany({ directorId: id }, { $unset: { directorId: 1 } });
            await this.centrosModel.updateMany({ tecnicoId: id }, { $unset: { tecnicoId: 1 } });
            await this.usuariosModel.updateOne({ _id: id }, { $unset: { zonaId: 1 } });
        }

        return this.usuariosModel.findByIdAndUpdate(id, dto, {
            returnDocument: 'after',
            runValidators: true,
        }).select('-contrasena');
    }


    //validacion del id
    private validarId(id: string) {
        if (!isValidObjectId(id)) throw new BadRequestException('El id no es valido');
    }
}
