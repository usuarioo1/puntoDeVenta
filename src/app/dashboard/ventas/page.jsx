'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import axios from 'axios';
import { dashboardEndpoints } from '@/endpoints/api';
import { filterOrdenesByDate, getPresetDateRange } from './dateFilter';
import {
    calcularTotalPorMayorConEnvio,
    createProductosCatalog,
    esCompraPorMayor,
    fetchProductosCatalog,
    findBackendProduct,
    getPrecioPorMayorReal,
} from './wholesalePrices';
import {
    actualizarEstadoEnvio,
    clearLocalEnvio,
    readLocalEnvios,
    resolveEstadoEnvio,
    setLocalEnvio,
} from './envioStatus';
import ImagenModal from './ImagenModal';

export default function ListaOrdenes() {
    const router = useRouter();
    const [ordenes, setOrdenes] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [productosCatalog, setProductosCatalog] = useState(() => createProductosCatalog());
    const [loadingPreciosMayor, setLoadingPreciosMayor] = useState(false);
    const [localEnvios, setLocalEnvios] = useState({});
    const [updatingEnvio, setUpdatingEnvio] = useState({});
    const [imagenAmpliada, setImagenAmpliada] = useState(null);
    const [fechaInicio, setFechaInicio] = useState('');
    const [fechaFin, setFechaFin] = useState('');

    const fetchOrdenes = async (isActive = () => true) => {
        setLoading(true);
        setError('');
        try {
            const { data } = await axios.get(dashboardEndpoints.ordenes);
            const ordenesOrdenadas = [...(data?.info || [])].sort(
                (a, b) => new Date(b.date) - new Date(a.date)
            );
            if (isActive()) {
                setOrdenes(ordenesOrdenadas);
            }
        } catch (err) {
            if (isActive()) {
                setError(err.response?.data?.message || err.message || 'Error al obtener órdenes');
            }
        } finally {
            if (isActive()) {
                setLoading(false);
            }
        }
    };

    const handleDelete = async (ordenId) => {
        const confirmDelete = window.confirm('¿Estás seguro de que deseas eliminar esta orden?');
        if (!confirmDelete) return;

        try {
            await axios.delete(`${dashboardEndpoints.orders}/${ordenId}`);
            setOrdenes((prevOrdenes) => prevOrdenes.filter((orden) => orden._id !== ordenId));
        } catch (err) {
            setError(err.response?.data?.message || err.message || 'Error al eliminar la orden');
        }
    };

    const handleToggleEnvio = async (ordenId, checked) => {
        const previousOrden = ordenes.find((orden) => orden._id === ordenId);
        const hadLocalEntry = Object.prototype.hasOwnProperty.call(localEnvios, String(ordenId));
        const previousLocalEntry = hadLocalEntry ? localEnvios[String(ordenId)] : null;
        const optimisticFechaEnvio = checked ? new Date().toISOString() : null;

        setError('');
        setUpdatingEnvio((prev) => ({ ...prev, [ordenId]: true }));
        setOrdenes((prevOrdenes) =>
            prevOrdenes.map((orden) =>
                orden._id === ordenId
                    ? { ...orden, enviado: checked, fechaEnvio: optimisticFechaEnvio }
                    : orden
            )
        );
        setLocalEnvios((prev) => ({
            ...prev,
            [String(ordenId)]: { enviado: checked, fechaEnvio: optimisticFechaEnvio },
        }));

        try {
            const result = await actualizarEstadoEnvio({ ordenId, enviado: checked });
            setOrdenes((prevOrdenes) =>
                prevOrdenes.map((orden) =>
                    orden._id === ordenId
                        ? { ...orden, enviado: result.enviado, fechaEnvio: result.fechaEnvio }
                        : orden
                )
            );
            setLocalEnvios(readLocalEnvios());
        } catch (err) {
            setError(err.message);
            if (previousOrden) {
                setOrdenes((prevOrdenes) =>
                    prevOrdenes.map((orden) => (orden._id === ordenId ? previousOrden : orden))
                );
            }
            if (hadLocalEntry) {
                setLocalEnvios(setLocalEnvio(ordenId, previousLocalEntry));
            } else {
                setLocalEnvios(clearLocalEnvio(ordenId));
            }
        } finally {
            setUpdatingEnvio((prev) => {
                const next = { ...prev };
                delete next[ordenId];
                return next;
            });
        }
    };

    useEffect(() => {
        let active = true;
        const isActive = () => active;

        setLocalEnvios(readLocalEnvios());
        fetchOrdenes(isActive);

        setLoadingPreciosMayor(true);
        fetchProductosCatalog()
            .then((catalog) => {
                if (active) {
                    setProductosCatalog(catalog);
                }
            })
            .finally(() => {
                if (active) {
                    setLoadingPreciosMayor(false);
                }
            });

        return () => {
            active = false;
        };
    }, []);

    const filtroActivo = Boolean(fechaInicio || fechaFin);
    const rangoInvalido = Boolean(fechaInicio && fechaFin && fechaInicio > fechaFin);
    const ordenesFiltradas = useMemo(
        () => filterOrdenesByDate(ordenes, fechaInicio, fechaFin),
        [ordenes, fechaInicio, fechaFin]
    );

    const aplicarPreset = (preset) => {
        const { fechaInicio: inicio, fechaFin: fin } = getPresetDateRange(preset);
        setFechaInicio(inicio);
        setFechaFin(fin);
    };

    const limpiarFiltros = () => {
        setFechaInicio('');
        setFechaFin('');
    };

    return (
        <div className="min-h-screen flex flex-col items-center bg-gray-100 p-4 md:p-6">
            <div className="w-full max-w-7xl">
                <h1 className="text-2xl font-bold text-center mb-6">Pedidos Web</h1>

                <div className="bg-white p-4 rounded-lg shadow mb-6">
                    <div className="flex flex-col md:flex-row md:items-end gap-4">
                        <div className="flex flex-col sm:flex-row gap-4">
                            <div className="flex flex-col">
                                <label htmlFor="fecha-inicio" className="text-sm font-medium text-gray-700 mb-1">
                                    Desde
                                </label>
                                <input
                                    id="fecha-inicio"
                                    type="date"
                                    value={fechaInicio}
                                    onChange={(e) => setFechaInicio(e.target.value)}
                                    className="border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                                />
                            </div>
                            <div className="flex flex-col">
                                <label htmlFor="fecha-fin" className="text-sm font-medium text-gray-700 mb-1">
                                    Hasta
                                </label>
                                <input
                                    id="fecha-fin"
                                    type="date"
                                    value={fechaFin}
                                    onChange={(e) => setFechaFin(e.target.value)}
                                    className="border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                                />
                            </div>
                        </div>

                        <div className="flex flex-wrap gap-2">
                            <button
                                type="button"
                                onClick={() => aplicarPreset('hoy')}
                                className="bg-gray-200 hover:bg-gray-300 text-gray-800 text-sm px-3 py-2 rounded transition"
                            >
                                Hoy
                            </button>
                            <button
                                type="button"
                                onClick={() => aplicarPreset('ultimos7')}
                                className="bg-gray-200 hover:bg-gray-300 text-gray-800 text-sm px-3 py-2 rounded transition"
                            >
                                Últimos 7 días
                            </button>
                            <button
                                type="button"
                                onClick={() => aplicarPreset('esteMes')}
                                className="bg-gray-200 hover:bg-gray-300 text-gray-800 text-sm px-3 py-2 rounded transition"
                            >
                                Este mes
                            </button>
                            <button
                                type="button"
                                onClick={limpiarFiltros}
                                disabled={!filtroActivo}
                                className={`text-sm px-3 py-2 rounded transition ${
                                    filtroActivo
                                        ? 'bg-red-100 hover:bg-red-200 text-red-700'
                                        : 'bg-gray-100 text-gray-400 cursor-not-allowed'
                                }`}
                            >
                                Limpiar
                            </button>
                        </div>
                    </div>

                    {rangoInvalido && (
                        <p className="text-amber-600 text-sm mt-3">
                            La fecha inicial no puede ser posterior a la fecha final.
                        </p>
                    )}

                    {!loading && !error && (
                        <p className="text-sm text-gray-600 mt-3">
                            Mostrando {ordenesFiltradas.length} de {ordenes.length} pedidos
                        </p>
                    )}
                </div>

                {loading && <p className="text-center">Cargando órdenes...</p>}
                {error && <p className="text-red-500 text-center">{error}</p>}

                {!loading && !error && ordenesFiltradas.length === 0 && (
                    <p className="text-center text-gray-600 bg-white p-6 rounded-lg shadow">
                        {filtroActivo
                            ? 'No se encontraron pedidos para el rango de fechas seleccionado.'
                            : 'No hay pedidos registrados.'}
                    </p>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mt-4">
                    {ordenesFiltradas.map((orden) => {
                        const aplicaPorMayor = esCompraPorMayor(orden, productosCatalog);
                        const totalPorMayorConEnvio = aplicaPorMayor
                            ? calcularTotalPorMayorConEnvio(orden, productosCatalog)
                            : null;
                        const estadoEnvio = resolveEstadoEnvio(orden, localEnvios);
                        const guardandoEnvio = Boolean(updatingEnvio[orden._id]);
                        const totalUnidades = (orden.cartItems || []).reduce(
                            (sum, item) => sum + (Number(item.quantity) || 0),
                            0
                        );
                        const direccionCompleta = `${orden.direccion || ''}${
                            orden.referencia ? ` (${orden.referencia})` : ''
                        }`;

                        return (
                            <div
                                key={orden._id}
                                onClick={() => router.push(`/dashboard/ventas/${orden._id}`)}
                                className={`h-[480px] flex flex-col bg-white p-4 rounded-lg shadow-lg hover:shadow-xl transition-shadow border-l-4 overflow-hidden cursor-pointer ${
                                    estadoEnvio.enviado ? 'border-green-500' : 'border-transparent'
                                }`}
                            >
                                {/* Zona superior fija */}
                                <div className="shrink-0">
                                    <div className="flex items-start justify-between gap-2">
                                        <h3
                                            className="text-base font-bold truncate min-w-0"
                                            title={orden._id}
                                        >
                                            Orden ID: {orden._id}
                                        </h3>
                                    </div>
                                    <p className="text-xs text-gray-500">
                                        {new Date(orden.date).toLocaleString()}
                                    </p>

                                    <div
                                        className="my-2"
                                        onClick={(e) => e.stopPropagation()}
                                    >
                                        <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                                            <input
                                                type="checkbox"
                                                checked={estadoEnvio.enviado}
                                                disabled={guardandoEnvio}
                                                onChange={(e) => handleToggleEnvio(orden._id, e.target.checked)}
                                                className="h-4 w-4 accent-green-600 rounded cursor-pointer disabled:cursor-wait"
                                            />
                                            <span
                                                className={`text-sm font-semibold ${
                                                    estadoEnvio.enviado ? 'text-green-700' : 'text-gray-700'
                                                }`}
                                            >
                                                {estadoEnvio.enviado
                                                    ? 'Envío realizado'
                                                    : 'Marcar envío como realizado'}
                                            </span>
                                        </label>
                                        <p className="text-xs text-green-600 ml-6 h-4 truncate">
                                            {estadoEnvio.enviado && estadoEnvio.fechaEnvio
                                                ? `Enviado: ${new Date(estadoEnvio.fechaEnvio).toLocaleString()}`
                                                : ''}
                                        </p>
                                    </div>

                                    <div className="space-y-0.5 text-sm text-gray-700">
                                        <p className="truncate" title={orden.nombre}>
                                            <strong>Nombre:</strong> {orden.nombre}
                                        </p>
                                        <p className="truncate" title={orden.email}>
                                            <strong>Email:</strong> {orden.email}
                                        </p>
                                        <p
                                            className="truncate"
                                            title={`${orden.telefono || '-'} · ${orden.rut || '-'}`}
                                        >
                                            <strong>Tel:</strong> {orden.telefono || '-'} ·{' '}
                                            <strong>RUT:</strong> {orden.rut || '-'}
                                        </p>
                                        <p
                                            className="truncate"
                                            title={`${orden.comuna || '-'}, ${orden.region || '-'}`}
                                        >
                                            <strong>Ubicación:</strong> {orden.comuna || '-'}, {orden.region || '-'}
                                        </p>
                                        <p className="truncate" title={direccionCompleta}>
                                            <strong>Dirección:</strong> {direccionCompleta || '-'}
                                        </p>
                                    </div>

                                    <div className="mt-2 pt-2 border-t border-gray-100 text-sm">
                                        <p className="truncate">
                                            <strong>Envío:</strong> ${orden.costoEnvio} ·{' '}
                                            <strong>Total (con envío):</strong> $
                                            {(orden.total + orden.costoEnvio).toFixed(0)}
                                        </p>
                                        {aplicaPorMayor && (
                                            <p className="truncate">
                                                <strong>Total por mayor (con envío):</strong>{' '}
                                                {loadingPreciosMayor ? (
                                                    <span className="text-gray-500">Cargando...</span>
                                                ) : (
                                                    <span className="text-green-600 font-semibold">
                                                        ${totalPorMayorConEnvio}
                                                    </span>
                                                )}
                                            </p>
                                        )}
                                    </div>
                                </div>

                                {/* Zona media scrolleable */}
                                <div className="flex-1 min-h-0 flex flex-col mt-2 pt-2 border-t border-gray-100">
                                    <h4 className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-1.5 shrink-0">
                                        Productos ({totalUnidades} uds.)
                                    </h4>
                                    <ul className="flex-1 min-h-0 overflow-y-auto pr-1 space-y-1.5">
                                        {(orden.cartItems || []).map((item) => {
                                            const precioNormal = item.precio.toFixed(0);
                                            const precioPorMayorReal = getPrecioPorMayorReal(
                                                item,
                                                productosCatalog
                                            );
                                            const imagenProducto =
                                                item.img ||
                                                findBackendProduct(item, productosCatalog)?.img ||
                                                '';
                                            return (
                                                <li
                                                    key={item._id}
                                                    className="flex items-start gap-2 text-xs leading-snug"
                                                >
                                                    {imagenProducto && (
                                                        <button
                                                            type="button"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                setImagenAmpliada({
                                                                    src: imagenProducto,
                                                                    alt: item.name,
                                                                });
                                                            }}
                                                            title="Ver imagen ampliada"
                                                            className="shrink-0 cursor-zoom-in rounded border hover:ring-2 hover:ring-blue-500 transition"
                                                        >
                                                            {/* eslint-disable-next-line @next/next/no-img-element */}
                                                            <img
                                                                src={imagenProducto}
                                                                alt={item.name}
                                                                className="w-9 h-9 object-contain rounded"
                                                            />
                                                        </button>
                                                    )}
                                                    <span className="min-w-0">
                                                        {item.name} - x{item.quantity} - ${precioNormal}
                                                        {aplicaPorMayor && (
                                                            loadingPreciosMayor ? (
                                                                <span className="text-gray-500 ml-1">
                                                                    (Cargando...)
                                                                </span>
                                                            ) : precioPorMayorReal !== null ? (
                                                                <span className="text-green-600 ml-1">
                                                                    (Por mayor: ${Math.round(precioPorMayorReal)})
                                                                </span>
                                                            ) : (
                                                                <span className="text-gray-500 ml-1">
                                                                    (Sin precio por mayor)
                                                                </span>
                                                            )
                                                        )}
                                                    </span>
                                                </li>
                                            );
                                        })}
                                    </ul>
                                </div>

                                {/* Footer fijo */}
                                <div className="shrink-0 pt-3 mt-2 border-t border-gray-100 flex items-center gap-2">
                                    <Link
                                        href={`/dashboard/ventas/${orden._id}`}
                                        onClick={(e) => e.stopPropagation()}
                                        className="flex-1 text-center bg-blue-500 hover:bg-blue-600 text-white text-sm font-medium px-3 py-2 rounded transition"
                                    >
                                        Ver detalle
                                    </Link>

                                    <button
                                        type="button"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            handleDelete(orden._id);
                                        }}
                                        className="bg-red-500 hover:bg-red-600 text-white text-sm font-medium px-3 py-2 rounded transition"
                                    >
                                        Eliminar
                                    </button>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>

            <ImagenModal
                imagen={imagenAmpliada}
                onClose={() => setImagenAmpliada(null)}
            />
        </div>
    );
}
