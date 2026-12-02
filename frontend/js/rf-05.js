const totalCentros = document.getElementById('total-centros');
const totalAprobados = document.getElementById('total-completados');
const totalPendientes = document.getElementById('total-pendientes');
const porcentajeAvance = document.getElementById('porcentaje-avance');
const barraAvance = document.getElementById('barra-avance');
const tablaEstados = document.getElementById('tabla-estados');
const filtroRegion = document.getElementById('filtro-region');
const filtroCentro = document.getElementById('filtro-centro');
const mensajeDatos = document.getElementById('mensaje-datos');
const mensajeError = document.getElementById('mensaje');
const nombrePeriodo = document.getElementById('nombre-periodo');
const ultimaActualizacion = document.getElementById('ultima-actualizacion');
const botonVolver = document.getElementById('btn-volver')

const SEGUNDOS_ACTUALIZACION = 60;

// Los estados del backend se agrupan en 4, igual que en RF-06 (decisión del cliente):
// pendiente = sin_iniciar | en proceso = borrador, enviado o con_observaciones
// completado = aprobado | rechazado se muestra aparte
const ESTADOS = [
    { clave: 'pendiente', texto: 'Pendiente' },
    { clave: 'en_proceso', texto: 'En proceso' },
    { clave: 'completado', texto: 'Aprobado' },
    { clave: 'rechazado', texto: 'Rechazado' }
];

const GRUPO_DE_ESTADO = {
    sin_iniciar: 'pendiente',
    borrador: 'en_proceso',
    enviado: 'en_proceso',
    con_observaciones: 'en_proceso',
    aprobado: 'completado',
    rechazado: 'rechazado'
};

// Un registro por centro educativo, del censo más reciente: { centro, censoCentroId, estado }
let registros = [];

//Datos
function obtenerRegion(registro) {
    return registro.centro.zonaId?.region ?? 'Sin región';
}

// El censo actual es el que abrió más recientemente
function buscarCensoActual(censos) {
    return [...censos].sort((a, b) => b.fechaApertura.localeCompare(a.fechaApertura))[0];
}

async function cargarRegistros() {
    const censos = await FormularioCensal.consultar('/censos');
    const censo = buscarCensoActual(censos);
    if (!censo) {
        registros = [];
        nombrePeriodo.textContent = 'Sin período censal';
        return;
    }
    nombrePeriodo.textContent = censo.periodo;
    registros = await FormularioCensal.consultar(`/censos/${censo._id}/centros`);
}

//filtros
function llenarSelect(select, opciones, textoTodos) {
    const seleccionPrevia = select.value;
    select.replaceChildren(new Option(textoTodos, ''));
    opciones.forEach(o => select.appendChild(new Option(o.texto, o.valor)));

    // Si la opción que estaba elegida sigue existiendo, se mantiene
    if (opciones.some(o => o.valor === seleccionPrevia)) {
        select.value = seleccionPrevia;
    }
}

function llenarRegiones() {
    const regiones = [...new Set(registros.map(obtenerRegion))];
    regiones.sort((a, b) => a.localeCompare(b, 'es'));
    llenarSelect(filtroRegion, regiones.map(r => ({ valor: r, texto: r })), 'Todas las regiones');
}

function llenarCentros() {
    const region = filtroRegion.value;
    const delaRegion = registros.filter(r => region === '' || obtenerRegion(r) === region);
    delaRegion.sort((a, b) => a.centro.nombre.localeCompare(b.centro.nombre, 'es'));
    llenarSelect(filtroCentro, delaRegion.map(r => ({ valor: r.centro._id, texto: r.centro.nombre })), 'Todos los centros');
}

function obtenerRegistrosFiltrados() {
    const region = filtroRegion.value;
    const idCentro = filtroCentro.value;
    return registros.filter(r =>
        (region === '' || obtenerRegion(r) === region) &&
        (idCentro === '' || r.centro._id === idCentro)
    );
}

//resumen
function dibujarResumen() {
    const lista = obtenerRegistrosFiltrados();
    const total = lista.length;

    const conteo = { pendiente: 0, en_proceso: 0, completado: 0, rechazado: 0 };
    lista.forEach(r => {
        const grupo = GRUPO_DE_ESTADO[r.estado];
        if (grupo) {conteo[grupo]++;}
    });

    const calcularPorcentaje = cantidad => total === 0 ? 0 : Math.round((cantidad * 100) / total);

    totalCentros.textContent = total;
    totalAprobados.textContent = conteo.completado;
    totalPendientes.textContent = conteo.pendiente;

    const avance = calcularPorcentaje(conteo.completado);
    porcentajeAvance.textContent = avance;
    barraAvance.style.width = avance + '%';
    barraAvance.setAttribute('aria-valuenow', avance);

    tablaEstados.replaceChildren();
    ESTADOS.forEach(estado => {
        const fila = tablaEstados.insertRow();
        fila.insertCell().textContent = estado.texto;
        fila.insertCell().textContent = conteo[estado.clave];
        fila.insertCell().textContent = calcularPorcentaje(conteo[estado.clave]) + '%';
    });

    mensajeDatos.classList.toggle('d-none', registros.length > 0);
    ultimaActualizacion.textContent = new Date().toLocaleTimeString('es-CR');
}

//actualización sin recargar la página
async function actualizar() {
    try {
        await cargarRegistros();
        mensajeError.classList.add('d-none');
        llenarRegiones();
        llenarCentros();
        dibujarResumen();
    } catch (error) {
        FormularioCensal.mostrarMensaje(error.message, 'danger');
    }
}

filtroRegion.addEventListener('change', () => {
    llenarCentros();
    dibujarResumen();
});
filtroCentro.addEventListener('change', dibujarResumen);

botonVolver.addEventListener('click', () => {window.location.href = 'inicio.html';});

actualizar();
setInterval(actualizar, SEGUNDOS_ACTUALIZACION * 1000);
