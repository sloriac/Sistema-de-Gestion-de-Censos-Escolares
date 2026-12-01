import { StreamableFile } from '@nestjs/common';
import { Workbook } from 'exceljs';
// pdfmake no trae tipos, por eso se carga con require
const pdfmake = require('pdfmake');

pdfmake.setFonts({
    Helvetica: { normal: 'Helvetica', bold: 'Helvetica-Bold', italics: 'Helvetica-Oblique', bolditalics: 'Helvetica-BoldOblique' },
});
// El documento no usa archivos ni direcciones externas
pdfmake.setUrlAccessPolicy(() => false);

export type Formato = 'pdf' | 'xlsx';

// Convierte una tabla en un archivo PDF o Excel para descargar
export async function exportarTabla(nombre: string, encabezados: string[], filas: (string | number)[][], formato: Formato) {
    if (formato === 'xlsx') {
        const libro = new Workbook();
        const hoja = libro.addWorksheet('Reporte');
        hoja.addRow(encabezados).font = { bold: true };
        filas.forEach((fila) => hoja.addRow(fila));
        hoja.columns.forEach((columna) => (columna.width = 24));
        const contenido = Buffer.from(await libro.xlsx.writeBuffer());
        return new StreamableFile(contenido, {
            type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            disposition: `attachment; filename="${nombre}.xlsx"`,
        });
    }

    const documento = pdfmake.createPdf({
        pageOrientation: 'landscape',
        defaultStyle: { font: 'Helvetica', fontSize: 9 },
        content: [
            { text: nombre.replace(/-/g, ' ').toUpperCase(), fontSize: 14, bold: true, margin: [0, 0, 0, 10] },
            { table: { headerRows: 1, body: [encabezados.map((texto) => ({ text: texto, bold: true })), ...filas.map((fila) => fila.map(String))] } },
        ],
    });
    const contenido: Buffer = await documento.getBuffer();
    return new StreamableFile(contenido, { type: 'application/pdf', disposition: `attachment; filename="${nombre}.pdf"` });
}
