// RF-11: completar y enviar el formulario censal

const formulario = document.getElementById('formulario-censal');
const contenedorSecciones = document.getElementById('secciones');
const estadoPeriodo = document.getElementById('estado-periodo');
const estadoBorrador = document.getElementById('estado-borrador');
const botonBorrador = document.getElementById('btn-borrador');
const botonEnviar = document.getElementById('btn-enviar');
const botonConfirmar = document.getElementById('btn-confirmar');
const botonVolver = document.getElementById('btn-volver');

let registroId = null;

const MENSAJES_ESTADO = {
    enviado: 'El censo ya fue enviado y está en revisión.',
    con_observaciones: 'El censo tiene observaciones. Corríjalo en la opción "Corregir censo".',
    aprobado: 'El censo ya fue aprobado.',
    rechazado: 'El censo fue rechazado.'
};

function mostrarEstadoPeriodo(texto, tipo) {
    estadoPeriodo.textContent = texto;
    estadoPeriodo.className = 'alert alert-' + tipo;
}

function mostrarFechaBorrador(fecha) {
    estadoBorrador.textContent =
        'Borrador guardado el ' + FormularioCensal.formatearFecha(fecha);

    estadoBorrador.classList.remove('d-none');
}

function bloquearEdicion(bloqueado) {
    FormularioCensal.bloquear(bloqueado);
    botonBorrador.disabled = bloqueado;
    botonEnviar.disabled = bloqueado;
}

function ocuparBotones(ocupado) {
    botonBorrador.disabled = ocupado;
    botonEnviar.disabled = ocupado;
}

async function cargarCenso() {
    try {
        const {
            censo,
            formulario: estructura,
            centro,
            censoCentro
        } = await FormularioCensal.consultar('/censos/vigente');

        registroId = censoCentro._id;

        FormularioCensal.mostrarCentro(centro);

        FormularioCensal.dibujar(
            contenedorSecciones,
            estructura.secciones,
            censoCentro.respuestas || []
        );

        if (censoCentro.estado !== 'borrador') {
            formulario.classList.add('d-none');

            mostrarEstadoPeriodo(
                MENSAJES_ESTADO[censoCentro.estado] ||
                'El censo no está disponible para edición.',
                'warning'
            );

            bloquearEdicion(true);
            return;
        }

        formulario.classList.remove('d-none');

        mostrarEstadoPeriodo(
            `Período censal ${censo.periodo} activo. Cierra: ` +
            FormularioCensal.formatearFecha(censo.fechaCierre),
            'success'
        );

        if (censoCentro.respuestas && censoCentro.respuestas.length > 0) {
            mostrarFechaBorrador(censoCentro.ultimaModificacion);
        }

    } catch (error) {
        formulario.classList.add('d-none');

        mostrarEstadoPeriodo(
            error.message + '. No es posible modificar el censo.',
            'danger'
        );
    }
}

// Guarda las respuestas antes del envío
async function guardarBorrador() {
    if (!FormularioCensal.validar(false)) {
        FormularioCensal.mostrarMensaje(
            'Revise los campos marcados en rojo.',
            'danger'
        );
        return false;
    }

    ocuparBotones(true);

    try {
        const registro = await FormularioCensal.consultar(
            `/censos-centro/${registroId}/borrador`,
            {
                method: 'PUT',
                body: JSON.stringify({
                    respuestas: FormularioCensal.leerRespuestas()
                })
            }
        );

        mostrarFechaBorrador(registro.ultimaModificacion);

        FormularioCensal.mostrarMensaje(
            'El borrador se guardó correctamente.',
            'success'
        );

        return true;

    } catch (error) {
        FormularioCensal.mostrarMensaje(error.message, 'danger');
        return false;

    } finally {
        ocuparBotones(false);
    }
}

// Envía el censo al Técnico de la DAE
async function enviarCenso() {
    if (!await guardarBorrador()) {
        return;
    }

    ocuparBotones(true);

    try {
        await FormularioCensal.consultar(
            `/censos-centro/${registroId}/enviar`,
            { method: 'POST' }
        );

        bloquearEdicion(true);
        estadoBorrador.classList.add('d-none');

        mostrarEstadoPeriodo(
            MENSAJES_ESTADO.enviado,
            'success'
        );

        FormularioCensal.mostrarMensaje(
            'El censo se envió correctamente.',
            'success'
        );

    } catch (error) {
        ocuparBotones(false);
        FormularioCensal.mostrarMensaje(error.message, 'danger');
    }
}

// Guardar borrador
botonBorrador.addEventListener('click', guardarBorrador);

// Validar los campos antes de mostrar la confirmación
formulario.addEventListener('submit', evento => {
    evento.preventDefault();

    if (!FormularioCensal.validar(true)) {
        FormularioCensal.mostrarMensaje(
            'Complete los campos obligatorios antes de enviar.',
            'danger'
        );
        return;
    }

    const modal = document.getElementById('modal-confirmacion');
    bootstrap.Modal.getOrCreateInstance(modal).show();
});

// Confirmar el envío
botonConfirmar.addEventListener('click', () => {
    const modal = document.getElementById('modal-confirmacion');
    bootstrap.Modal.getOrCreateInstance(modal).hide();

    enviarCenso();
});

// Regresar al menú principal
botonVolver.addEventListener('click', () => {
    location.href = 'inicio.html';
});

// Inicializar pantalla
cargarCenso();
