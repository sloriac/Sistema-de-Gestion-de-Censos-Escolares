const usuarioActual = Sesion.obtenerUsuario();

// Si no hay usuario, sesion.js ya está redirigiendo al login
if (usuarioActual) {
    mostrarInicio(usuarioActual);
}

function mostrarInicio(usuario) {
    const menu = document.getElementById('menu-lateral');
    const tarjetas = document.getElementById('tarjetas');
    const plantillaMenu = document.getElementById('plantilla-menu');
    const plantillaTarjeta = document.getElementById('plantilla-tarjeta');

    document.getElementById('saludo').textContent = 'Bienvenido, ' + usuario.nombre;
    document.getElementById('rol-usuario').textContent = usuario.rol;

    // Solo se dibujan las opciones del rol: las de otros roles ni existen en la página
    Sesion.obtenerMenu(usuario.rol).forEach(opcion => {
        const enlace = plantillaMenu.content.cloneNode(true);
        const ancla = enlace.querySelector('a');
        ancla.textContent = opcion.nombre;
        ancla.href = opcion.pagina;
        menu.appendChild(enlace);

        const tarjeta = plantillaTarjeta.content.cloneNode(true);
        tarjeta.querySelector('.card-title').textContent = opcion.nombre;
        tarjeta.querySelector('.card-text').textContent = opcion.descripcion;
        tarjeta.querySelector('a').href = opcion.pagina;
        tarjetas.appendChild(tarjeta);
    });
}
