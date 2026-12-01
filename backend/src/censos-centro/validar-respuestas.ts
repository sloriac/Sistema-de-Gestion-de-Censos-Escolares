import { BadRequestException } from '@nestjs/common';
import { Seccion, TipoDato } from '../formularios-censales/schemas/formularios-censales.schema';
import { Respuesta } from './schemas/censos-centro.schema';

const estaVacio = (valor: unknown) => valor === undefined || valor === null || (typeof valor === 'string' && valor.trim() === '');

function tipoCorrecto(valor: unknown, tipo: TipoDato) {
    if (tipo === TipoDato.numero) return typeof valor === 'number' && Number.isFinite(valor);
    if (tipo === TipoDato.fecha) return typeof valor === 'string' && !Number.isNaN(Date.parse(valor));
    return typeof valor === 'string';
}

// Compara las respuestas con el formulario. Los obligatorios solo se exigen al enviar
export function validarRespuestas(secciones: Seccion[], respuestas: Respuesta[], exigirObligatorios: boolean) {
    const clave = (seccion: string, campo: string) => `${seccion}|${campo}`;
    const campos = new Map(secciones.flatMap((s) => s.campos.map((c) => [clave(s.nombre, c.nombreCampo), c] as const)));
    const contestadas = new Set<string>();
    const vistas = new Set<string>();

    for (const { seccion, nombreCampo, valor } of respuestas) {
        const llave = clave(seccion, nombreCampo);
        const campo = campos.get(llave);
        if (!campo) throw new BadRequestException(`El campo "${nombreCampo}" no existe en la sección "${seccion}"`);
        if (vistas.has(llave)) throw new BadRequestException(`El campo "${nombreCampo}" está repetido`);
        vistas.add(llave);
        if (estaVacio(valor)) continue;
        if (!tipoCorrecto(valor, campo.tipoDato)) {
            throw new BadRequestException(`El campo "${nombreCampo}" debe ser de tipo ${campo.tipoDato}`);
        }
        contestadas.add(llave);
    }

    if (!exigirObligatorios) return;
    const faltantes = [...campos].filter(([llave, campo]) => campo.obligatorio && !contestadas.has(llave));
    if (faltantes.length > 0) {
        throw new BadRequestException(`Faltan campos obligatorios: ${faltantes.map(([, campo]) => campo.nombreCampo).join(', ')}`);
    }
}
