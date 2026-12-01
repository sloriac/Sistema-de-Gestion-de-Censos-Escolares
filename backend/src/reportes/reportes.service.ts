import { ForbiddenException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Censos } from '../censos/schemas/censos.schema';
import { CensosCentro } from '../censos-centro/schemas/censos-centro.schema';
import { CentrosEducativos } from '../centros-educativos/schemas/centros-educativos.schema';
import { exportarTabla, Formato } from '../common/exportar';
import { resumir } from './resumen';
import { Inconsistencias } from '../inconsistencias/schemas/inconsistencias.schema';
import { AccesoService } from '../common/acceso.service';

@Injectable()
export class ReportesService {
    constructor(
        @InjectModel(Censos.name) private readonly censosModel: Model<Censos>,
        @InjectModel(CensosCentro.name) private readonly censosCentroModel: Model<CensosCentro>,
        @InjectModel(CentrosEducativos.name) private readonly centrosModel: Model<CentrosEducativos>,
        @InjectModel(Inconsistencias.name) private readonly inconsistenciasModel: Model<Inconsistencias>,
        private readonly acceso: AccesoService,
    ) {}

    // RF-06: consolidado nacional y por región de los últimos periodos
    async estadisticos(periodos?: string) {
        const censos = await this.censosModel.find().sort({ fechaApertura: -1 }).limit(Number(periodos ?? 1));
        const centros = await this.centrosModel.find().populate<{ zonaId: { region: string } }>('zonaId');
        const regiones = [...new Set(centros.map((centro) => centro.zonaId?.region ?? 'Sin región'))].sort();

        const resultado = [];
        for (const censo of censos) {
            const registros = await this.censosCentroModel.find({ censoId: censo._id });
            const estadoPorCentro = new Map(registros.map((r) => [r.centroEducativoId.toString(), r.estado as string]));
            const resumenDe = (lista: typeof centros) => resumir(
                lista.length,
                lista.flatMap((centro) => estadoPorCentro.get(centro.id) ?? []),
            );
            const completo = censo.fechaCierre < new Date();
            resultado.push({
                periodo: censo.periodo,
                completo,
                aviso: completo ? 'Datos completos' : 'Faltan datos: el periodo censal no ha cerrado',
                nacional: resumenDe(centros),
                regiones: regiones.map((region) => ({
                    region,
                    ...resumenDe(centros.filter((centro) => (centro.zonaId?.region ?? 'Sin región') === region)),
                })),
            });
        }
        return { periodos: resultado };
    }

    async exportarEstadisticos(formato: Formato, periodos?: string) {
        const datos = await this.estadisticos(periodos);
        const filas = datos.periodos.flatMap((periodo) =>
            [{ region: 'Nacional', ...periodo.nacional }, ...periodo.regiones].flatMap((grupo) =>
                grupo.estados.map((e) => [periodo.periodo, periodo.aviso, grupo.region, e.estado, e.cantidad, `${e.porcentaje}%`]),
            ),
        );
        return exportarTabla('reporte-estadistico', ['Periodo', 'Datos', 'Región', 'Estado', 'Cantidad', 'Porcentaje'], filas, formato);
    }

    // RF-09: avance de los centros asignados al Técnico, o de uno solo
    async avance(tecnicoId: string, centroId?: string) {
        let centros = await this.acceso.centrosDelTecnico(tecnicoId);
        if (centroId) {
            centros = centros.filter((centro) => centro.id === centroId);
            if (centros.length === 0) throw new ForbiddenException('Ese centro no está asignado a usted');
        }
        const censos = await this.censosModel.find().sort({ fechaApertura: -1 });
        const registros = await this.censosCentroModel.find({ centroEducativoId: { $in: centros.map((c) => c._id) } });
        const inconsistencias = await this.inconsistenciasModel.find({ censoCentroId: { $in: registros.map((r) => r._id) } });

        return censos.flatMap((censo) => centros.map((centro) => {
            const registro = registros.find((r) => r.censoId.toString() === censo.id && r.centroEducativoId.toString() === centro.id);
            return {
                periodo: censo.periodo,
                codigo: centro.codigo,
                centro: centro.nombre,
                estado: registro?.estado ?? 'sin_iniciar',
                observaciones: registro?.observaciones.map((o) => o.mensaje) ?? [],
                inconsistencias: inconsistencias
                    .filter((i) => i.censoCentroId.toString() === registro?.id)
                    .map((i) => ({ campo: i.campoAfectado, descripcion: i.descripcion, estado: i.estado })),
            };
        }));
    }

    // RF-16: consolidado de la zona del Supervisor
    async zona(supervisorId: string, zonaPedida?: string) {
        const zonaId = await this.acceso.zonaDelSupervisor(supervisorId);
        if (zonaPedida && zonaPedida !== zonaId) throw new ForbiddenException('Solo puede ver reportes de su zona');
        const centros = await this.acceso.centrosDelSupervisor(supervisorId);
        const censos = await this.censosModel.find().sort({ fechaApertura: -1 });
        const registros = await this.censosCentroModel.find({ centroEducativoId: { $in: centros.map((c) => c._id) } });

        return {
            zonaId,
            periodos: censos.map((censo) => {
                const detalle = centros.map((centro) => {
                    const registro = registros.find((r) => r.censoId.toString() === censo.id && r.centroEducativoId.toString() === centro.id);
                    return { codigo: centro.codigo, centro: centro.nombre, estado: (registro?.estado ?? 'sin_iniciar') as string };
                });
                const conRegistro = detalle.map((d) => d.estado).filter((estado) => estado !== 'sin_iniciar');
                return { periodo: censo.periodo, ...resumir(centros.length, conRegistro), centros: detalle };
            }),
        };
    }

    async exportarZona(supervisorId: string, formato: Formato, zonaPedida?: string) {
        const reporte = await this.zona(supervisorId, zonaPedida);
        const filas = reporte.periodos.flatMap((p) => p.centros.map((c) => [p.periodo, c.codigo, c.centro, c.estado]));
        return exportarTabla('reporte-de-zona', ['Periodo', 'Código', 'Centro educativo', 'Estado'], filas, formato);
    }
}