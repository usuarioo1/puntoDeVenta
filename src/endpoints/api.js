const publicApiBase = process.env.NEXT_PUBLIC_API || process.env.NEXT_PUBLIC_AP || '';
const normalizedApiBase = publicApiBase.replace(/\/+$/, '');

const buildEndpoint = (envOverride, path) =>
    envOverride || (normalizedApiBase ? `${normalizedApiBase}${path}` : path);

export const apiBase = publicApiBase;
export const apiVentas = process.env.API_VENTAS || publicApiBase;

export const dashboardProductEndpoints = {
    anillos: buildEndpoint(process.env.NEXT_PUBLIC_API_ANILLOS, '/anillos'),
    aros: buildEndpoint(process.env.NEXT_PUBLIC_API_AROS, '/aros'),
    colgantes: buildEndpoint(process.env.NEXT_PUBLIC_API_COLGANTES, '/colgantes'),
    collares: buildEndpoint(process.env.NEXT_PUBLIC_API_COLLARES, '/collares'),
    conjuntos: buildEndpoint(process.env.NEXT_PUBLIC_API_CONJUNTOS, '/conjuntos'),
    figuras: buildEndpoint(process.env.NEXT_PUBLIC_API_FIGURAS, '/figuras'),
    pulseras: buildEndpoint(process.env.NEXT_PUBLIC_API_PULSERAS, '/pulseras'),
    cadenas: buildEndpoint(process.env.NEXT_PUBLIC_API_CADENAS, '/cadenas'),
    accesorios: buildEndpoint(process.env.NEXT_PUBLIC_API_ACCESORIOS, '/accesorios'),
};

export const dashboardEndpoints = {
    ...dashboardProductEndpoints,
    contactos: buildEndpoint(process.env.NEXT_PUBLIC_API_CONTACTO, '/contactos'),
    ordenes: buildEndpoint(process.env.NEXT_PUBLIC_API_ORDENES, '/save_order'),
    orders: buildEndpoint(process.env.NEXT_PUBLIC_API_ORDENES_DELETE, '/orders'),
    tracking: buildEndpoint(process.env.NEXT_PUBLIC_API_TRACKING, '/send-tracking'),
};