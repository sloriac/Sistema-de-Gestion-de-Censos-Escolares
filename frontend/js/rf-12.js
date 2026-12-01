// RF-12: guardar el formulario censal como borrador
const formulario = document.getElementById('formulario-censal');
const contenedorSecciones = document.getElementById('secciones');
const estadoPeriodo = document.getElementById('estado-periodo');
const estadoBorrador = document.getElementById('estado-borrador');
const botonBorrador = document.getElementById('btn-borrador');
const botonIrEnviar = document.getElementById('btn-ir-enviar');
const botonVolver = document.getElementById('btn-volver');

// Registro del censo de este centro (censoCentro en el backend)
let registroId = null;

const MENSAJES_ESTADO = {
    enviado: 'El censo ya fue enviado y está en revisión. No se puede modificar el borrador.',
    con_observaciones: 'El censo tiene observaciones. Corríjalo en la opción "Corregir censo".',
    aprobado: 'El censo ya fue aprobado.',
    rechazado: 'El censo fue rechazado.'
};

function mostrarEstadoPeriodo(texto, tipo) {
    estadoPeriodo.textContent = texto;
    estadoPeriodo.className = 'alert alert-' + tipo;
}

function mostrarFechaBorrador(fecha) {
    estadoBorrador.textContent = 'Borrador guardado el ' + FormularioCensal.formatearFecha(fecha);
    estadoBorrador.classList.remove('d-none');
}

function ocuparBotones(ocupado) {
    botonBorrador.disabled = ocupado;
    botonIrEnviar.disabled = ocupado;
}

async function cargarCenso() {
    try {
        const { censo, formulario: estructura, centro, censoCentro } = await FormularioCensal.consultar('/censos/vigente');
        registroId = censoCentro._id;

        FormularioCensal.mostrarCentro(centro);
        FormularioCensal.dibujar(contenedorSecciones, estructura.secciones, censoCentro.respuestas);
        formulario.classList.remove('d-none');

        // Solo un censo en borrador se puede modificar
        if (censoCentro.estado !== 'borrador') {
            mostrarEstadoPeriodo(MENSAJES_ESTADO[censoCentro.estado], 'warning');
            FormularioCensal.bloquear(true);
            ocuparBotones(true);
            return;
        }

        mostrarEstadoPeriodo(
            `Período censal ${censo.periodo} activo. Cierra: ${FormularioCensal.formatearFecha(censo.fechaCierre)}`,
            'success'
        );
        if (censoCentro.respuestas.length > 0) mostrarFechaBorrador(censoCentro.ultimaModificacion);
    } catch (error) {
        // Sin periodo activo el backend no entrega el formulario, así que no se puede modificar
        mostrarEstadoPeriodo(error.message + '. No es posible modificar el borrador.', 'danger');
    }
}

// Devuelve true si se guardó
async function guardarBorrador() {
    if (!FormularioCensal.validar(false)) {
        FormularioCensal.mostrarMensaje('Revise los campos marcados en rojo.', 'danger');
        return false;
    }

    ocuparBotones(true);
    try {
        const registro = await FormularioCensal.consultar(`/censos-centro/${registroId}/borrador`, {
            method: 'PUT',
            body: JSON.stringify({ respuestas: FormularioCensal.leerRespuestas() })
        });
        mostrarFechaBorrador(registro.ultimaModificacion);
        FormularioCensal.mostrarMensaje('El borrador se guardó correctamente. Puede continuar después.', 'success');
        return true;
    } catch (error) {
        FormularioCensal.mostrarMensaje(error.message, 'danger');
        return false;
    } finally {
        ocuparBotones(false);
    }
}

formulario.addEventListener('submit', evento => {
    evento.preventDefault();
    guardarBorrador();
});

// Guarda primero para no perder lo escrito y pasa a la pantalla de envío (RF-11)
botonIrEnviar.addEventListener('click', async () => {
    if (await guardarBorrador()) location.href = 'rf-11.html';
});

botonVolver.addEventListener('click', () => location.href = 'inicio.html');

cargarCenso();