// RF-02: la Jefatura DAE revisa la estructura de los formularios, los aprueba o los rechaza
// y, una vez aprobados, los habilita creando el período censal (RF-03).

const vistaLista = document.getElementById('vista-lista');
const vistaRevision = document.getElementById('vista-revision');
const tituloPagina = document.getElementById('titulo-pagina');
const botonVolver = document.getElementById('btn-volver');
const botonAprobar = document.getElementById('btn-aprobar');
const botonRechazar = document.getElementById('btn-rechazar');
const botonConfirmarAprobar = document.getElementById('btn-confirmar-aprobar');
const botonConfirmarRechazar = document.getElementById('btn-confirmar-rechazar');
const botonConfirmarHabilitar = document.getElementById('btn-confirmar-habilitar');
const inputMotivoRechazo = document.getElementById('motivo-rechazo');
const mensajeResultado = document.getElementById('mensaje-resultado');

const modalAprobar = new bootstrap.Modal(document.getElementById('modal-aprobar'));
const modalRechazar = new bootstrap.Modal(document.getElementById('modal-rechazar'));
const modalHabilitar = new bootstrap.Modal(document.getElementById('modal-habilitar'));

const NOMBRES_TIPO = {texto: 'Texto', numero: 'Número', fecha: 'Fecha', seleccion: 'Selección'};

// Estados que entrega el backend
const ESTADOS = {
    borrador: 'Borrador',
    pendiente: 'Pendiente de aprobación',
    aprobado: 'Aprobado',
    rechazado: 'Rechazado'
};

const CLASE_ESTADO = {
    pendiente: 'estado-pendiente',
    aprobado: 'estado-aprobado'
};

const MIN_CARACTERES_MOTIVO = 10;

// Listas que vienen del backend
let pendientes = [];   // GET /formularios/pendientes
let aprobados = [];    // aprobados que todavía no tienen un período censal

// Formulario que se está revisando o habilitando (el objeto completo del backend)
let formularioActivo = null;

//Mensajes de resultado (exito / error)
function mostrarMensaje(texto, tipo) {
    mensajeResultado.textContent = texto;
    mensajeResultado.className = `alert alert-${tipo}`;
}

function ocultarMensaje() {
    mensajeResultado.className = 'alert d-none';
    mensajeResultado.textContent = '';
}

//Pone el nombre del formulario activo en los modales
function ponerNombreEnModales(nombre) {
    document.querySelectorAll('.nombre-modal').forEach((elemento) => {
        elemento.textContent = nombre;
    });
}

//---------- Datos del backend ----------

// Pide las listas actualizadas. Un formulario aprobado "por habilitar" es el que aún no tiene censo
async function cargarListas() {
    try {
        const [listaPendientes, listaAprobados, censos] = await Promise.all([
            FormularioCensal.consultar('/formularios/pendientes'),
            FormularioCensal.consultar('/formularios?estado=aprobado'),
            FormularioCensal.consultar('/censos')
        ]);
        const conCenso = new Set(censos.map((censo) => censo.formularioId));

        pendientes = listaPendientes;
        aprobados = listaAprobados.filter((f) => !conCenso.has(f._id));
    } catch (error) {
        pendientes = [];
        aprobados = [];
        mostrarMensaje(error.message, 'danger');
    }
    dibujarLista();
}

//---------- Vista 1: Lista ----------
function crearItemLista(formulario, textoAccion, claseAccion) {
    const copia = document.getElementById('plantilla-item-lista').content.cloneNode(true);
    const totalCampos = formulario.secciones.reduce((total, s) => total + s.campos.length, 0);

    copia.querySelector('.nombre-item').textContent = formulario.nombre;
    copia.querySelector('.detalle-item').textContent =
        `${formulario.secciones.length} secciones · ${totalCampos} campos` + (formulario.esPlantilla ? ' · Plantilla' : '');

    const boton = copia.querySelector('.accion-item');
    boton.textContent = textoAccion;
    boton.classList.add(claseAccion);
    boton.dataset.formularioId = formulario._id;
    return copia;
}

function dibujarLista() {
    const listaPendientes = document.getElementById('lista-pendientes');
    const listaAprobados = document.getElementById('lista-aprobados');
    listaPendientes.replaceChildren();
    listaAprobados.replaceChildren();

    pendientes.forEach((f) => listaPendientes.appendChild(crearItemLista(f, 'Revisar', 'btn-revisar')));
    aprobados.forEach((f) => listaAprobados.appendChild(crearItemLista(f, 'Habilitar', 'btn-habilitar')));

    document.getElementById('sin-pendientes').classList.toggle('d-none', pendientes.length > 0);
    document.getElementById('sin-aprobados').classList.toggle('d-none', aprobados.length > 0);
}

function mostrarLista() {
    formularioActivo = null;
    vistaRevision.hidden = true;
    vistaLista.hidden = false;
    tituloPagina.textContent = 'Formularios Censales por Revisar';
    dibujarLista();
}

//---------- Vista 2: Revision ----------
function dibujarSeccion(seccion, indice) {
    const copia = document.getElementById('plantilla-seccion').content.cloneNode(true);
    const idPanel = 'revision-seccion' + indice;

    const boton = copia.querySelector('.boton-seccion');
    const panel = copia.querySelector('.panel-seccion');
    panel.id = idPanel;
    boton.dataset.bsTarget = '#' + idPanel;
    boton.setAttribute('aria-controls', idPanel);
    boton.textContent = `${indice}. ${seccion.nombre}`;

    const lista = copia.querySelector('.lista-campos');
    seccion.campos.forEach((campo) => {
        const copiaCampo = document.getElementById('plantilla-campo').content.cloneNode(true);
        copiaCampo.querySelector('.nombre-campo').textContent = campo.nombreCampo;
        copiaCampo.querySelector('.tipo-campo').textContent = NOMBRES_TIPO[campo.tipoDato];
        copiaCampo.querySelector('.obligatorio-campo').textContent = campo.obligatorio ? 'Obligatorio' : 'Opcional';
        lista.appendChild(copiaCampo);
    });

    document.getElementById('acordion-revision').appendChild(copia);
}

function mostrarRevision(formulario) {
    formularioActivo = formulario;
    ocultarMensaje();

    document.getElementById('nombre-revision').textContent = formulario.nombre;
    const estado = document.getElementById('estado-revision');
    estado.textContent = ESTADOS[formulario.estado];
    estado.className = 'badge ' + CLASE_ESTADO[formulario.estado];

    document.getElementById('acordion-revision').replaceChildren();
    formulario.secciones.forEach((seccion, i) => dibujarSeccion(seccion, i + 1));

    tituloPagina.textContent = 'Revisar Formulario Censal';
    vistaLista.hidden = true;
    vistaRevision.hidden = false;
}

//---------- Validaciones ----------
function validarMotivoRechazo(motivo) {
    if (motivo === '') {return 'Escriba el motivo del rechazo. Ejemplo: Falta la sección de matrícula';}
    if (motivo.length < MIN_CARACTERES_MOTIVO) {return `El motivo debe tener al menos ${MIN_CARACTERES_MOTIVO} caracteres`;}
    return '';
}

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

//---------- Escuchadores ----------

//Botones "Revisar" y "Habilitar" de la lista
vistaLista.addEventListener('click', (evento) => {
    const botonRevisar = evento.target.closest('.btn-revisar');
    const botonHabilitar = evento.target.closest('.btn-habilitar');

    if (botonRevisar) {
        mostrarRevision(pendientes.find((f) => f._id === botonRevisar.dataset.formularioId));
    }

    if (botonHabilitar) {
        formularioActivo = aprobados.find((f) => f._id === botonHabilitar.dataset.formularioId);
        ponerNombreEnModales(formularioActivo.nombre);
        modalHabilitar.show();
    }
});

botonVolver.addEventListener('click', () => {
    if (!vistaRevision.hidden) {
        ocultarMensaje();
        mostrarLista();
    } else {
        window.location.href = 'inicio.html';
    }
});

//Aprobar
botonAprobar.addEventListener('click', () => {
    ponerNombreEnModales(formularioActivo.nombre);
    modalAprobar.show();
});

botonConfirmarAprobar.addEventListener('click', async () => {
    const formulario = formularioActivo;
    botonConfirmarAprobar.disabled = true;

    try {
        await FormularioCensal.consultar(`/formularios/${formulario._id}/aprobar`, {method: 'PATCH'});
        modalAprobar.hide();
        await cargarListas();
        mostrarLista();
        mostrarMensaje(`El formulario "${formulario.nombre}" fue aprobado. Ya puede habilitarlo para los centros educativos.`, 'success');
    } catch (error) {
        // Por ejemplo, otra persona ya lo había aprobado o rechazado: se recarga para ver el estado real
        modalAprobar.hide();
        await cargarListas();
        mostrarLista();
        mostrarMensaje(error.message, 'danger');
    } finally {
        botonConfirmarAprobar.disabled = false;
    }
});

//Rechazar
botonRechazar.addEventListener('click', () => {
    ponerNombreEnModales(formularioActivo.nombre);

    //Limpia el campo y los errores
    inputMotivoRechazo.value = '';
    inputMotivoRechazo.classList.remove('is-valid');
    inputMotivoRechazo.classList.remove('is-invalid');
    document.getElementById('error-motivo-rechazo').textContent = '';

    modalRechazar.show();
});

botonConfirmarRechazar.addEventListener('click', async () => {
    const motivo = inputMotivoRechazo.value.trim();
    const errorMotivo = validarMotivoRechazo(motivo);

    if (errorMotivo !== '') {
        resaltarError(inputMotivoRechazo, errorMotivo);
        return;
    }
    resaltarExito(inputMotivoRechazo);

    const formulario = formularioActivo;
    botonConfirmarRechazar.disabled = true;

    try {
        // El backend espera el motivo en el campo "motivoRechazo"
        await FormularioCensal.consultar(`/formularios/${formulario._id}/rechazar`, {
            method: 'PATCH',
            body: JSON.stringify({motivoRechazo: motivo})
        });
        modalRechazar.hide();
        await cargarListas();
        mostrarLista();
        mostrarMensaje(`El formulario "${formulario.nombre}" fue rechazado. Puede corregirlo en "Formularios" y volver a enviarlo.`, 'warning');
    } catch (error) {
        // El modal sigue abierto para no perder el motivo escrito
        resaltarError(inputMotivoRechazo, error.message);
    } finally {
        botonConfirmarRechazar.disabled = false;
    }
});

//Habilitar: el censo se abre al definir su período, así que se continúa en RF-03
botonConfirmarHabilitar.addEventListener('click', () => {
    window.location.href = `rf-03.html?formulario=${encodeURIComponent(formularioActivo._id)}`;
});

cargarListas();
