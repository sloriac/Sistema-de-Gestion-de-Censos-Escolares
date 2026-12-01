import { EstadoCensosCentro } from '../censos-centro/schemas/censos-centro.schema';

// Cantidad y porcentaje por estado. Los centros sin registro cuentan como "sin_iniciar"
export function resumir(totalCentros: number, estados: string[]) {
    const conteo = [...Object.values(EstadoCensosCentro), 'sin_iniciar'].map((estado) => {
        const cantidad = estado === 'sin_iniciar'
            ? totalCentros - estados.length
            : estados.filter((actual) => actual === estado).length;
        const porcentaje = totalCentros ? Math.round((cantidad / totalCentros) * 1000) / 10 : 0;
        return { estado, cantidad, porcentaje };
    });
    return { total: totalCentros, estados: conteo };
}
