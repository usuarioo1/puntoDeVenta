import axios from 'axios';
import { dashboardEndpoints } from '@/endpoints/api';

export const STORAGE_KEY = 'ventas_envios_pendientes_v1';

function getStorage(storage) {
    if (storage) return storage;
    if (typeof window !== 'undefined' && window.localStorage) {
        return window.localStorage;
    }
    return null;
}

export function readLocalEnvios(storage) {
    const targetStorage = getStorage(storage);
    if (!targetStorage) return {};

    try {
        const raw = targetStorage.getItem(STORAGE_KEY);
        if (!raw) return {};
        const parsed = JSON.parse(raw);
        return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    } catch {
        return {};
    }
}

export function writeLocalEnvios(map, storage) {
    const targetStorage = getStorage(storage);
    if (!targetStorage) return;

    try {
        targetStorage.setItem(STORAGE_KEY, JSON.stringify(map || {}));
    } catch {
        // Ignore storage quota or access errors
    }
}

export function setLocalEnvio(ordenId, estado, storage) {
    if (!ordenId) return {};
    const current = readLocalEnvios(storage);
    const next = {
        ...current,
        [String(ordenId)]: {
            enviado: Boolean(estado?.enviado),
            fechaEnvio: estado?.fechaEnvio || null,
        },
    };
    writeLocalEnvios(next, storage);
    return next;
}

export function clearLocalEnvio(ordenId, storage) {
    if (!ordenId) return {};
    const current = readLocalEnvios(storage);
    const key = String(ordenId);
    if (!Object.prototype.hasOwnProperty.call(current, key)) {
        return current;
    }
    const next = { ...current };
    delete next[key];
    writeLocalEnvios(next, storage);
    return next;
}

export function resolveEstadoEnvio(orden, localEnviosMap = {}) {
    const key = orden?._id !== undefined && orden?._id !== null ? String(orden._id) : null;
    if (key && localEnviosMap && Object.prototype.hasOwnProperty.call(localEnviosMap, key)) {
        const entry = localEnviosMap[key];
        return {
            enviado: Boolean(entry?.enviado),
            fechaEnvio: entry?.fechaEnvio || null,
            synced: false,
        };
    }

    if (typeof orden?.enviado === 'boolean') {
        return {
            enviado: orden.enviado,
            fechaEnvio: orden.fechaEnvio || null,
            synced: true,
        };
    }

    return {
        enviado: false,
        fechaEnvio: null,
        synced: true,
    };
}

export async function actualizarEstadoEnvio({
    ordenId,
    enviado,
    axiosImpl = axios,
    apiBase = dashboardEndpoints.orders,
    storage,
}) {
    const enviadoBool = Boolean(enviado);
    const fechaEnvioLocal = enviadoBool ? new Date().toISOString() : null;

    setLocalEnvio(ordenId, { enviado: enviadoBool, fechaEnvio: fechaEnvioLocal }, storage);

    if (!apiBase) {
        return {
            enviado: enviadoBool,
            fechaEnvio: fechaEnvioLocal,
            persistedInBackend: false,
        };
    }

    try {
        const { data } = await axiosImpl.patch(`${apiBase}/${ordenId}/envio`, {
            enviado: enviadoBool,
        });

        if (typeof data?.order?.enviado === 'boolean') {
            clearLocalEnvio(ordenId, storage);
            return {
                enviado: data.order.enviado,
                fechaEnvio: data.order.fechaEnvio || null,
                persistedInBackend: true,
            };
        }

        return {
            enviado: enviadoBool,
            fechaEnvio: fechaEnvioLocal,
            persistedInBackend: false,
        };
    } catch (error) {
        const status = error?.response?.status;
        if (status === 404) {
            return {
                enviado: enviadoBool,
                fechaEnvio: fechaEnvioLocal,
                persistedInBackend: false,
            };
        }

        if (status) {
            throw new Error(`Error al actualizar el estado de envío (${status})`);
        }

        return {
            enviado: enviadoBool,
            fechaEnvio: fechaEnvioLocal,
            persistedInBackend: false,
        };
    }
}
