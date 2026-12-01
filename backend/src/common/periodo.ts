// Un censo está activo entre su fecha de apertura y la de cierre
export function periodoActivo(censo: { fechaApertura: Date; fechaCierre: Date }, ahora = new Date()) {
    return censo.fechaApertura <= ahora && ahora <= censo.fechaCierre;
}
