import axios from 'axios';
import { dashboardProductEndpoints } from '@/endpoints/api';

export function getProductCatalogEndpoints() {
    return Object.values(dashboardProductEndpoints).filter(Boolean);
}

export function toPositiveNumber(value) {
    if (value === '' || value === null || value === undefined) return null;
    const parsed = Number(value);
    if (!Number.isFinite(parsed) || parsed <= 0) return null;
    return parsed;
}

export function createProductosCatalog(productos = []) {
    const byId = new Map();
    const byCodigo = new Map();

    for (const producto of productos) {
        if (!producto || typeof producto !== 'object') continue;

        if (producto._id !== undefined && producto._id !== null && String(producto._id).trim() !== '') {
            byId.set(String(producto._id), producto);
        }

        if (typeof producto.codigo === 'string') {
            const normalizedCodigo = producto.codigo.trim().toLowerCase();
            if (normalizedCodigo) {
                byCodigo.set(normalizedCodigo, producto);
            }
        }
    }

    return { byId, byCodigo };
}

export async function fetchProductosCatalog(
    axiosImpl = axios,
    endpoints = getProductCatalogEndpoints()
) {
    const results = await Promise.allSettled(
        endpoints.map(async (url) => {
            const { data } = await axiosImpl.get(url);
            return Array.isArray(data?.info) ? data.info : [];
        })
    );

    const allProducts = [];
    for (const result of results) {
        if (result.status === 'fulfilled' && Array.isArray(result.value)) {
            allProducts.push(...result.value);
        }
    }

    return createProductosCatalog(allProducts);
}

export function findBackendProduct(item, catalog) {
    if (!item || !catalog) return null;

    if (item._id !== undefined && item._id !== null) {
        const byIdMatch = catalog.byId?.get(String(item._id));
        if (byIdMatch) return byIdMatch;
    }

    if (typeof item.codigo === 'string') {
        const normalizedCodigo = item.codigo.trim().toLowerCase();
        if (normalizedCodigo) {
            const byCodigoMatch = catalog.byCodigo?.get(normalizedCodigo);
            if (byCodigoMatch) return byCodigoMatch;
        }
    }

    return null;
}

export function getPrecioPorMayorReal(item, catalog) {
    const precioMayorOrden = toPositiveNumber(item?.precio_por_mayor);
    if (precioMayorOrden !== null) return precioMayorOrden;

    const producto = findBackendProduct(item, catalog);
    return toPositiveNumber(producto?.precio_por_mayor);
}

export function esCompraPorMayor(orden, catalog) {
    const totalOrden = Number(orden?.total);
    if (Number.isFinite(totalOrden) && totalOrden > 100000) {
        return true;
    }

    const items = Array.isArray(orden?.cartItems) ? orden.cartItems : [];
    let subtotalNormal = 0;
    let tieneItemConPrecioMayorAplicado = false;

    for (const item of items) {
        const quantity = Number(item?.quantity) || 0;
        const producto = findBackendProduct(item, catalog);
        const precioNormalCatalogo = toPositiveNumber(producto?.precio);
        const precioItem = Number(item?.precio);
        const precioBase = precioNormalCatalogo ?? (Number.isFinite(precioItem) ? precioItem : 0);

        subtotalNormal += precioBase * quantity;

        const precioMayor = getPrecioPorMayorReal(item, catalog);
        if (
            precioMayor !== null &&
            precioNormalCatalogo !== null &&
            precioMayor < precioNormalCatalogo &&
            Number.isFinite(precioItem) &&
            Math.abs(precioItem - precioMayor) <= 1
        ) {
            tieneItemConPrecioMayorAplicado = true;
        }
    }

    return subtotalNormal > 100000 && tieneItemConPrecioMayorAplicado;
}

export function calcularTotalPorMayorConEnvio(orden, catalog) {
    const items = Array.isArray(orden?.cartItems) ? orden.cartItems : [];
    const subtotalMayor = items.reduce((sum, item) => {
        const precioMayor = getPrecioPorMayorReal(item, catalog);
        const precioItem = Number(item?.precio);
        const precioUnitario = precioMayor ?? (Number.isFinite(precioItem) ? precioItem : 0);
        const quantity = Number(item?.quantity) || 0;
        return sum + precioUnitario * quantity;
    }, 0);

    const costoEnvio = Number.isFinite(Number(orden?.costoEnvio)) ? Number(orden.costoEnvio) : 0;
    return Math.round(subtotalMayor + costoEnvio);
}
