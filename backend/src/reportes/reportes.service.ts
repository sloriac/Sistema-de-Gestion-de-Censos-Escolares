import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Censos } from '../censos/schemas/censos.schema';
import { CensosCentro } from '../censos-centro/schemas/censos-centro.schema';
import { CentrosEducativos } from '../centros-educativos/schemas/centros-educativos.schema';
import { exportarTabla, Formato } from '../common/exportar';
import { resumir } from './resumen';

@Injectable()
export class ReportesService {
    constructor(
        @InjectModel(Censos.name) private readonly censosModel: Model<Censos>,
        @InjectModel(CensosCentro.name) private readonly censosCentroModel: Model<CensosCentro>,
        @InjectModel(CentrosEducativos.name) private readonly centrosModel: Model<CentrosEducativos>,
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
}
