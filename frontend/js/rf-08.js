// RF-08: el Técnico DAE registra inconsistencias de un censo y lo devuelve al Director.
const LONGITUD_MINIMA_DESCRIPCION = 10;
const CLAVE_ALMACEN = 'rf-08-datos';

const CAMPOS_CENSO = ['Nombre del centro', 'Código institucional', 'Cantidad de estudiantes', 'Hombres', 'Mujeres'];

const NOMBRES_ESTADO = {
    borrador: 'Borrador',
    enviado: 'Enviado',
    con_observaciones: 'Con observaciones',
    aprobado: 'Aprobado',
    rechazado: 'Rechazado'
};

// Datos simulados 

function crearDatosIniciales() {
    return {
        censo: {
            centro: 'CTP Guápiles',
            codigo: 'CE-001',
            estado: 'enviado',
            ultimaModificacion: '2026-11-24T09:30:00'
        },
        inconsistencias: [
            { id: 'inc-1', campoAfectado: 'Cantidad de estudiantes', descripcion: 'La cantidad indicada no coincide con el documento presentado. Favor revisar.', estado: 'pendiente', fecha: '2026-11-24T10:15:00' },
            { id: 'inc-2', campoAfectado: 'Código institucional', descripcion: 'El código tiene un dígito de más.', estado: 'corregida', fecha: '2026-11-23T14:00:00' }
        ],
        siguienteId: 3
    };
}

// Se guarda en localStorage para que los cambios sobrevivan al recargar la página
function cargarDatos() {
    try {
        const guardado = localStorage.getItem(CLAVE_ALMACEN);
        if (guardado) {return JSON.parse(guardado);}
    } catch (error) {
        // Si localStorage no está disponible se usan los datos iniciales
    }
    return crearDatosIniciales();
}

function guardarDatos() {
    try {
        localStorage.setItem(CLAVE_ALMACEN, JSON.stringify(datos));
    } catch (error) {
        // Si no se puede guardar, los cambios duran mientras la página esté abierta
    }
}

let datos = cargarDatos();

// Elementos de la página 

const formularioInconsistencia = document.getElementById('formulario-inconsistencia');
const selectCampoAfectado = document.getElementById('campo-afectado');
const textareaDescripcion = document.getElementById('descripcion');
const contadorDescripcion = document.getElementById('contador-descripcion');
const grupoFormulario = document.getElementById('grupo-formulario');
const tbodyInconsistencias = document.getElementById('tbody-inconsistencias');
const botonDevolver = document.getElementById('btn-devolver');
const modalDevolver = new bootstrap.Modal(document.getElementById('modal-devolver'));

//  Utilidades 

function formatearFecha(iso) {
    return new Date(iso).toLocaleDateString('es-CR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function formatearFechaHora(iso) {
    return new Date(iso).toLocaleString('es-CR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

// Badge del estado del censo: siempre con texto y color
function crearBadgeEstado(estado) {
    const badge = document.createElement('span');
    badge.className = 'badge badge-estado badge-estado-' + estado.replace(/_/g, '-');
    badge.textContent = NOMBRES_ESTADO[estado];
    return badge;
}

function crearOpcion(valor, texto) {
    const opcion = document.createElement('option');
    opcion.value = valor;
    opcion.textContent = texto;
    return opcion;
}

function mostrarToast(texto, tipo) {
    const toast = document.getElementById('toast-mensaje');
    document.getElementById('toast-texto').textContent = texto;
    toast.classList.toggle('text-bg-danger', tipo === 'error');
    toast.classList.toggle('text-bg-success', tipo !== 'error');
    bootstrap.Toast.getOrCreateInstance(toast).show();
}

// Misma convención que rf-01.js: el error de un campo con id "x" va en "error-x"
function resaltarError(campo, mensaje) {
    campo.classList.remove('is-valid');
    campo.classList.add('is-invalid');
    document.getElementById('error-' + campo.id).textContent = mensaje;
}

function resaltarExito(campo) {
    campo.classList.remove('is-invalid');
    campo.classList.add('is-valid');
    document.getElementById('error-' + campo.id).textContent = '';
}

function aplicarValidacion(campo, mensajeError) {
    if (mensajeError !== '') {resaltarError(campo, mensajeError);}
    else {resaltarExito(campo);}
}

function limpiarValidacion(campo) {
    campo.classList.remove('is-valid', 'is-invalid');
    document.getElementById('error-' + campo.id).textContent = '';
}

// Validaciones (devuelven '' si todo está bien)

function validarCampoAfectado(valor) {
    if (valor === '') {return 'Seleccione el campo donde está la inconsistencia.';}
    return '';
}

function validarDescripcion(texto) {
    if (texto === '') {return 'Describa qué está mal y cómo corregirlo.';}
    if (texto.length < LONGITUD_MINIMA_DESCRIPCION) {
        return `La descripción debe tener al menos ${LONGITUD_MINIMA_DESCRIPCION} caracteres.`;
    }
    return '';
}

//  Dibujar la pantalla 

// Solo se registran inconsistencias mientras el censo está "enviado" (en revisión)
function censoEnRevision() {
    return datos.censo.estado === 'enviado';
}

function contarPendientes() {
    return datos.inconsistencias.filter((i) => i.estado === 'pendiente').length;
}

function llenarCamposAfectados() {
    selectCampoAfectado.replaceChildren(crearOpcion('', 'Seleccione un campo'));
    CAMPOS_CENSO.forEach((campo) => {
        selectCampoAfectado.appendChild(crearOpcion(campo, campo));
    });
}

function dibujarCabecera() {
    document.getElementById('centro-nombre').textContent = datos.censo.centro;
    document.getElementById('centro-codigo').textContent = datos.censo.codigo;
    document.getElementById('centro-estado').replaceChildren(crearBadgeEstado(datos.censo.estado));
    document.getElementById('centro-fecha').textContent = formatearFechaHora(datos.censo.ultimaModificacion);

    const aviso = document.getElementById('aviso-no-revisable');
    grupoFormulario.disabled = !censoEnRevision();
    aviso.hidden = censoEnRevision();
    if (!censoEnRevision()) {
        aviso.textContent = `Este censo está en estado "${NOMBRES_ESTADO[datos.censo.estado]}". Solo se pueden registrar inconsistencias mientras esté "Enviado".`;
    }
}

function dibujarInconsistencias() {
    tbodyInconsistencias.replaceChildren();
    document.getElementById('sin-inconsistencias').hidden = datos.inconsistencias.length > 0;

    // Las más recientes primero
    const ordenadas = [...datos.inconsistencias].sort((a, b) => new Date(b.fecha) - new Date(a.fecha));

    ordenadas.forEach((inconsistencia) => {
        const copia = document.getElementById('plantilla-inconsistencia').content.cloneNode(true);
        copia.querySelector('.inc-campo').textContent = inconsistencia.campoAfectado;
        copia.querySelector('.inc-descripcion').textContent = inconsistencia.descripcion;
        copia.querySelector('.inc-fecha').textContent = formatearFecha(inconsistencia.fecha);

        // El estado de la inconsistencia (pendiente o corregida) lleva texto y color
        const badge = copia.querySelector('.inc-estado');
        const corregida = inconsistencia.estado === 'corregida';
        badge.textContent = corregida ? 'Corregida' : 'Pendiente';
        badge.classList.add(corregida ? 'text-bg-success' : 'text-bg-warning');

        const botonCorregir = copia.querySelector('.inc-corregir');
        botonCorregir.dataset.id = inconsistencia.id;
        botonCorregir.hidden = corregida;

        tbodyInconsistencias.appendChild(copia);
    });
}

function dibujarBotonDevolver() {
    const pendientes = contarPendientes();
    const ayuda = document.getElementById('ayuda-devolver');

    botonDevolver.disabled = !(censoEnRevision() && pendientes > 0);

    if (!censoEnRevision()) {ayuda.textContent = 'El censo ya no está en revisión.';}
    else if (pendientes === 0) {ayuda.textContent = 'Registre al menos una inconsistencia para poder devolver el censo.';}
    else {ayuda.textContent = `${pendientes} inconsistencia(s) pendiente(s) de devolver al Director.`;}
}

function dibujarTodo() {
    dibujarCabecera();
    dibujarInconsistencias();
    dibujarBotonDevolver();
}

function actualizarContador() {
    contadorDescripcion.textContent = `${textareaDescripcion.value.length} / ${textareaDescripcion.maxLength}`;
}

function limpiarFormulario() {
    selectCampoAfectado.value = '';
    textareaDescripcion.value = '';
    limpiarValidacion(selectCampoAfectado);
    limpiarValidacion(textareaDescripcion);
    actualizarContador();
}

//  Eventos 

textareaDescripcion.addEventListener('input', actualizarContador);
document.getElementById('btn-cancelar').addEventListener('click', limpiarFormulario);

// Guardar una inconsistencia
formularioInconsistencia.addEventListener('submit', (evento) => {
    evento.preventDefault();

    const campoAfectado = selectCampoAfectado.value;
    const descripcion = textareaDescripcion.value.trim();

    const errorCampo = validarCampoAfectado(campoAfectado);
    const errorDescripcion = validarDescripcion(descripcion);
    aplicarValidacion(selectCampoAfectado, errorCampo);
    aplicarValidacion(textareaDescripcion, errorDescripcion);
    if (errorCampo !== '' || errorDescripcion !== '') {return;}

    datos.inconsistencias.push({
        id: 'inc-' + datos.siguienteId++,
        campoAfectado,
        descripcion,
        estado: 'pendiente',
        fecha: new Date().toISOString()
    });
    guardarDatos();

    mostrarToast('Inconsistencia registrada correctamente.');
    limpiarFormulario();
    dibujarTodo();
});

// Marcar como corregida (un solo escuchador para todos los botones de la tabla)
tbodyInconsistencias.addEventListener('click', (evento) => {
    const boton = evento.target.closest('.inc-corregir');
    if (!boton) {return;}

    const inconsistencia = datos.inconsistencias.find((i) => i.id === boton.dataset.id);
    inconsistencia.estado = 'corregida';
    guardarDatos();

    mostrarToast('Inconsistencia marcada como corregida.');
    dibujarTodo();
});

// Devolver con observaciones: primero se pide confirmación
botonDevolver.addEventListener('click', () => {
    document.getElementById('texto-modal-devolver').textContent =
        `Se devolverán ${contarPendientes()} inconsistencia(s) pendiente(s) al Director de ${datos.censo.centro}. El censo pasará al estado "Con observaciones".`;
    modalDevolver.show();
});

document.getElementById('btn-confirmar-devolver').addEventListener('click', () => {
    datos.censo.estado = 'con_observaciones';
    guardarDatos();

    modalDevolver.hide();
    mostrarToast('Censo devuelto al Director con observaciones.');
    dibujarTodo();
});

document.getElementById('btn-reiniciar').addEventListener('click', () => {
    datos = crearDatosIniciales();
    guardarDatos();
    limpiarFormulario();
    dibujarTodo();
    mostrarToast('Datos de prueba reiniciados.');
});

// Inicio 
llenarCamposAfectados();
actualizarContador();
dibujarTodo();
