// RF-10: el Director ve la información precargada de su centro (solo lectura) al iniciar un censo
const botonVolver = document.getElementById('btn-volver');
const botonContinuar = document.getElementById('btn-continuar');

async function cargarCentro() {
    // Sin datos del centro no tiene sentido continuar
    botonContinuar.disabled = true;
    try {
        // El backend busca el centro por el Director que inició sesión
        const centro = await FormularioCensal.consultar('/centros-educativos/mi-centro');
        FormularioCensal.mostrarCentro(centro);
        botonContinuar.disabled = false;
    } catch (error) {
        FormularioCensal.mostrarMensaje(error.message, 'danger');
    }
}

// "Continuar" lleva a completar el formulario del período vigente (RF-11)
botonContinuar.addEventListener('click', () => {
    window.location.href = 'rf-11.html';
});

botonVolver.addEventListener('click', () => {
    window.location.href = 'inicio.html';
});

cargarCentro();
