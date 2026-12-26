'use client';

import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import axios from "axios";
import ProtectedRoute from "@/components/ProtectedRoute";
import { useAuth } from "@/context/AuthContext";

const formatDate = (date) => {
    const d = new Date(date);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
};

const formatHora = (date) => new Date(date).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' });

const formatFechaHora = (date) => `${formatDate(date)} ${formatHora(date)}`;

const parseLocalDate = (dateString) => {
    const [year, month, day] = String(dateString).split('-').map(Number);
    return new Date(year, month - 1, day);
};

const formatDiaLabel = (dateString) => {
    const d = parseLocalDate(dateString);
    const label = d.toLocaleDateString('es-CL', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' });
    return label.charAt(0).toUpperCase() + label.slice(1);
};

const formatCurrency = (amount) => new Intl.NumberFormat('es-CL', {
    style: 'currency',
    currency: 'CLP',
    maximumFractionDigits: 0,
}).format(Number(amount) || 0);

const getUniqueValues = (items, selector) => (
    Array.from(
        new Set(
            (items || [])
                .map(selector)
                .map((value) => String(value ?? '').trim())
                .filter(Boolean)
        )
    )
);

const normalizeText = (value) => (
    String(value ?? '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim()
);

const parseSearchTerms = (query) => (
    normalizeText(query).split(/\s+/).filter(Boolean)
);

const itemCoincideBusqueda = (item, terminos) => {
    if (!terminos || terminos.length === 0) return true;
    const textoBuscable = [
        item?.nombre,
        item?.producto?.nombre,
        item?.codigo,
        item?.codigo_de_barras,
        item?.producto?.codigo_de_barras,
        item?.producto?.codigo,
    ]
        .map(normalizeText)
        .filter(Boolean)
        .join(' ');

    if (!textoBuscable) return false;
    return terminos.every((termino) => textoBuscable.includes(termino));
};

function ComentariosVenta({ venta, esAdmin, onComentariosActualizados }) {
    const [comentarios, setComentarios] = useState(venta.comentarios || []);
    const [texto, setTexto] = useState("");
    const [guardando, setGuardando] = useState(false);
    const [errorComentario, setErrorComentario] = useState("");

    const agregarComentario = async () => {
        const comentario = texto.trim();
        if (!comentario || guardando) return;

        setGuardando(true);
        setErrorComentario("");
        try {
            const { data } = await axios.post(`/api/ventas/${venta._id}/comentarios`, { texto: comentario });
            const nuevos = Array.isArray(data.comentarios) ? data.comentarios : [];
            setComentarios(nuevos);
            setTexto("");
            onComentariosActualizados(venta._id, nuevos);
        } catch (err) {
            setErrorComentario("No se pudo agregar el comentario");
            console.error(err);
        } finally {
            setGuardando(false);
        }
    };

    return (
        <div className="mt-3 border-t border-gray-200 pt-3">
            <p className="text-sm font-semibold text-gray-700 mb-2">Comentarios</p>
            {comentarios.length === 0 ? (
                <p className="text-xs text-gray-500 mb-2">Sin comentarios registrados.</p>
            ) : (
                <ul className="space-y-2 mb-2">
                    {comentarios.map((comentario, index) => (
                        <li key={comentario._id || index} className="bg-white border border-gray-200 rounded px-3 py-2">
                            <div className="flex flex-wrap items-center gap-2 mb-0.5">
                                <span className="text-sm font-semibold text-gray-800">{comentario.autor}</span>
                                <span className="text-xs text-gray-500">{formatFechaHora(comentario.fecha)}</span>
                            </div>
                            <p className="text-sm text-gray-700 whitespace-pre-wrap">{comentario.texto}</p>
                        </li>
                    ))}
                </ul>
            )}
            {esAdmin && (
                <div className="flex flex-col gap-2">
                    <textarea
                        rows={2}
                        placeholder="Agregar comentario (cambios, observaciones, etc.)"
                        value={texto}
                        onChange={(e) => setTexto(e.target.value)}
                        className="border border-gray-300 p-2 rounded text-sm w-full resize-y focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                    />
                    <div className="flex items-center gap-2">
                        <button
                            onClick={agregarComentario}
                            disabled={guardando || !texto.trim()}
                            className={`text-white text-sm px-3 py-1.5 rounded transition-colors ${
                                guardando || !texto.trim()
                                    ? 'bg-blue-300 cursor-not-allowed'
                                    : 'bg-blue-500 hover:bg-blue-700'
                            }`}
                        >
                            {guardando ? 'Guardando...' : 'Agregar comentario'}
                        </button>
                        {errorComentario && <span className="text-xs text-red-600">{errorComentario}</span>}
                    </div>
                </div>
            )}
        </div>
    );
}

function VentasListadoContent() {
    const { user } = useAuth();
    const esAdmin = user?.role === 'admin';
    const [ventas, setVentas] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [filtro, setFiltro] = useState("mes");
    const [fechaSeleccionada, setFechaSeleccionada] = useState(() => formatDate(new Date()));
    const [busqueda, setBusqueda] = useState("");
    const filtroPrevioRef = useRef(null);
    const [diasExpandidos, setDiasExpandidos] = useState(() => new Set());
    const [ventasExpandidas, setVentasExpandidas] = useState(() => new Set());
    const [guardandoRevisadas, setGuardandoRevisadas] = useState(() => new Set());
    const [errorRevisada, setErrorRevisada] = useState("");

    useEffect(() => {
        const fetchVentas = async () => {
            try {
                const response = await axios.get('/api/ventas');
                setVentas(response.data);
            } catch (err) {
                setError("Error al cargar las ventas");
            } finally {
                setLoading(false);
            }
        };
        fetchVentas();
    }, []);

    const eliminarVenta = async (id) => {
        if (!window.confirm("¿Estás seguro de que quieres eliminar esta venta?\n\nEl stock de tienda NO se modificará.")) {
            return;
        }

        try {
            await axios.delete(`/api/ventas?id=${id}`);
            setVentas((prevVentas) => prevVentas.filter((venta) => venta._id !== id));
            setVentasExpandidas((prev) => {
                const next = new Set(prev);
                next.delete(id);
                return next;
            });
        } catch (err) {
            setError("Error al eliminar la venta");
            console.error(err);
        }
    };

    const terminosBusqueda = useMemo(() => parseSearchTerms(busqueda), [busqueda]);
    const hayBusqueda = terminosBusqueda.length > 0;

    const handleBusquedaChange = (valor) => {
        const estabaActiva = busqueda.trim().length > 0;
        const estaraActiva = valor.trim().length > 0;

        setBusqueda(valor);

        if (!estabaActiva && estaraActiva) {
            if (filtro !== "todo") {
                filtroPrevioRef.current = filtro;
                setFiltro("todo");
            } else {
                filtroPrevioRef.current = null;
            }
        } else if (estabaActiva && !estaraActiva) {
            if (filtroPrevioRef.current) {
                setFiltro(filtroPrevioRef.current);
                filtroPrevioRef.current = null;
            }
        }
    };

    const handleFiltroChange = (nuevoFiltro) => {
        filtroPrevioRef.current = null;
        setFiltro(nuevoFiltro);
    };

    const limpiarBusqueda = () => {
        handleBusquedaChange("");
    };

    const ventasFiltradas = useMemo(() => {
        let filtradas = ventas;
        const fechaBase = parseLocalDate(fechaSeleccionada);

        if (filtro === "semana") {
            const inicioFiltro = new Date(fechaBase);
            inicioFiltro.setHours(0, 0, 0, 0);
            inicioFiltro.setDate(inicioFiltro.getDate() - 7);
            filtradas = filtradas.filter((venta) => new Date(venta.fecha) >= inicioFiltro);
        } else if (filtro === "mes") {
            const inicioFiltro = new Date(fechaBase.getFullYear(), fechaBase.getMonth(), 1);
            filtradas = filtradas.filter((venta) => new Date(venta.fecha) >= inicioFiltro);
        } else if (filtro === "fecha") {
            filtradas = filtradas.filter((venta) => formatDate(venta.fecha) === fechaSeleccionada);
        }

        if (hayBusqueda) {
            filtradas = filtradas.filter((venta) => (
                Array.isArray(venta.productos) &&
                venta.productos.some((item) => itemCoincideBusqueda(item, terminosBusqueda))
            ));
        }

        return [...filtradas].sort((a, b) => new Date(b.fecha) - new Date(a.fecha));
    }, [ventas, filtro, fechaSeleccionada, hayBusqueda, terminosBusqueda]);

    const ventasPorDia = useMemo(() => {
        const grupos = new Map();

        ventasFiltradas.forEach((venta) => {
            const dia = formatDate(venta.fecha);
            if (!grupos.has(dia)) {
                grupos.set(dia, []);
            }
            grupos.get(dia).push(venta);
        });

        return Array.from(grupos.entries())
            .sort(([diaA], [diaB]) => diaB.localeCompare(diaA))
            .map(([dia, ventasDia]) => ({
                dia,
                ventas: [...ventasDia].sort((a, b) => new Date(a.fecha) - new Date(b.fecha)),
                total: ventasDia.reduce((acc, venta) => acc + Number(venta.total || 0), 0),
                unidadesBuscadas: hayBusqueda
                    ? ventasDia.reduce((accDia, venta) => (
                        accDia + (Array.isArray(venta.productos) ? venta.productos : [])
                            .filter((item) => itemCoincideBusqueda(item, terminosBusqueda))
                            .reduce((accVenta, item) => accVenta + (Number(item?.cantidad) || 0), 0)
                    ), 0)
                    : 0,
            }));
    }, [ventasFiltradas, hayBusqueda, terminosBusqueda]);

    const totalUnidadesBuscadas = useMemo(() => (
        ventasPorDia.reduce((acc, grupo) => acc + grupo.unidadesBuscadas, 0)
    ), [ventasPorDia]);

    const toggleDia = (dia) => {
        setDiasExpandidos((prev) => {
            const next = new Set(prev);
            if (next.has(dia)) {
                next.delete(dia);
            } else {
                next.add(dia);
            }
            return next;
        });
    };

    const toggleVenta = (id) => {
        setVentasExpandidas((prev) => {
            const next = new Set(prev);
            if (next.has(id)) {
                next.delete(id);
            } else {
                next.add(id);
            }
            return next;
        });
    };

    const actualizarComentarios = (ventaId, comentarios) => {
        setVentas((prevVentas) => (
            prevVentas.map((venta) => (
                venta._id === ventaId ? { ...venta, comentarios } : venta
            ))
        ));
    };

    const toggleRevisada = async (ventaId, valorActual) => {
        if (guardandoRevisadas.has(ventaId)) return;

        const nuevoValor = !valorActual;
        setErrorRevisada("");

        setVentas((prevVentas) => (
            prevVentas.map((venta) => (
                venta._id === ventaId ? { ...venta, revisada: nuevoValor } : venta
            ))
        ));

        setGuardandoRevisadas((prev) => {
            const next = new Set(prev);
            next.add(ventaId);
            return next;
        });

        try {
            await axios.patch(`/api/ventas/${ventaId}/revisada`, { revisada: nuevoValor });
        } catch (err) {
            setVentas((prevVentas) => (
                prevVentas.map((venta) => (
                    venta._id === ventaId ? { ...venta, revisada: valorActual } : venta
                ))
            ));
            setErrorRevisada("No se pudo guardar el estado de la venta.");
            console.error(err);
        } finally {
            setGuardandoRevisadas((prev) => {
                const next = new Set(prev);
                next.delete(ventaId);
                return next;
            });
        }
    };

    const totalVentas = ventasFiltradas.reduce((acc, venta) => acc + Number(venta.total || 0), 0);

    if (loading) return <p className="text-center text-gray-500">Cargando ventas...</p>;
    if (error) return <p className="text-center text-red-500">{error}</p>;

    return (
        <div className="container mx-auto p-4">
            <h1 className="text-2xl font-bold mb-4 text-center">Listado de Ventas</h1>
            <div className="bg-white border border-gray-200 rounded-lg shadow-sm p-4 mb-4">
                <div className="flex flex-col md:flex-row gap-3 md:items-end">
                    <div className="flex-1">
                        <label
                            htmlFor="buscador-articulo-ventas"
                            className="block text-sm font-semibold text-gray-700 mb-1"
                        >
                            Buscar por artículo
                        </label>
                        <div className="relative">
                            <input
                                id="buscador-articulo-ventas"
                                type="text"
                                placeholder="Nombre o código del artículo..."
                                value={busqueda}
                                onChange={(e) => handleBusquedaChange(e.target.value)}
                                className="w-full border border-gray-300 rounded px-3 py-2 pr-9 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                            />
                            {busqueda && (
                                <button
                                    type="button"
                                    onClick={limpiarBusqueda}
                                    className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700 px-1 text-lg leading-none"
                                    title="Limpiar búsqueda"
                                    aria-label="Limpiar búsqueda"
                                >
                                    ×
                                </button>
                            )}
                        </div>
                    </div>
                    <div className="flex flex-wrap gap-2 items-end">
                        <div>
                            <label
                                htmlFor="filtro-periodo-ventas"
                                className="block text-sm font-semibold text-gray-700 mb-1"
                            >
                                Período
                            </label>
                            <select
                                id="filtro-periodo-ventas"
                                className="border border-gray-300 p-2 rounded text-sm bg-white"
                                value={filtro}
                                onChange={(e) => handleFiltroChange(e.target.value)}
                            >
                                <option value="mes">Último mes</option>
                                <option value="semana">Última semana</option>
                                <option value="fecha">Fecha específica</option>
                                <option value="todo">Todo el historial</option>
                            </select>
                        </div>
                        {filtro === "fecha" && (
                            <div>
                                <label
                                    htmlFor="fecha-especifica-ventas"
                                    className="block text-sm font-semibold text-gray-700 mb-1"
                                >
                                    Fecha
                                </label>
                                <input
                                    id="fecha-especifica-ventas"
                                    type="date"
                                    className="border border-gray-300 p-2 rounded text-sm bg-white"
                                    value={fechaSeleccionada}
                                    onChange={(e) => setFechaSeleccionada(e.target.value)}
                                />
                            </div>
                        )}
                    </div>
                </div>
                {hayBusqueda && (
                    <div className="mt-3 pt-3 border-t border-gray-100 flex flex-wrap items-center justify-between gap-2 text-sm">
                        <div className="flex flex-wrap items-center gap-2 text-gray-700">
                            <span>
                                Resultados para <strong className="text-gray-900">&ldquo;{busqueda.trim()}&rdquo;</strong>:
                            </span>
                            <span className="bg-blue-100 text-blue-800 px-2 py-0.5 rounded font-medium whitespace-nowrap">
                                {ventasPorDia.length} {ventasPorDia.length === 1 ? 'día' : 'días'}
                            </span>
                            <span className="bg-gray-100 text-gray-800 px-2 py-0.5 rounded font-medium whitespace-nowrap">
                                {ventasFiltradas.length} {ventasFiltradas.length === 1 ? 'venta' : 'ventas'}
                            </span>
                            <span className="bg-purple-100 text-purple-800 px-2 py-0.5 rounded font-medium whitespace-nowrap">
                                {totalUnidadesBuscadas} {totalUnidadesBuscadas === 1 ? 'unidad vendida' : 'unidades vendidas'}
                            </span>
                        </div>
                        <button
                            type="button"
                            onClick={limpiarBusqueda}
                            className="text-blue-600 hover:text-blue-800 font-medium text-xs"
                        >
                            Limpiar búsqueda
                        </button>
                    </div>
                )}
            </div>
            {errorRevisada && (
                <div className="mb-4 rounded border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 flex items-center justify-between gap-2">
                    <span>{errorRevisada}</span>
                    <button
                        type="button"
                        onClick={() => setErrorRevisada("")}
                        className="text-red-700 hover:text-red-900 font-semibold px-1"
                        aria-label="Cerrar aviso"
                    >
                        ×
                    </button>
                </div>
            )}
            {ventasPorDia.length === 0 ? (
                <div className="text-center text-gray-500 py-6">
                    <p>
                        {hayBusqueda
                            ? `No se encontraron ventas para "${busqueda.trim()}" en este período.`
                            : 'Aún no hay ventas en este período.'}
                    </p>
                    {hayBusqueda && filtro !== "todo" && (
                        <button
                            type="button"
                            onClick={() => handleFiltroChange("todo")}
                            className="mt-2 text-sm text-blue-600 hover:text-blue-800 font-medium underline"
                        >
                            Buscar en todo el historial
                        </button>
                    )}
                </div>
            ) : (
                <div className="grid gap-4">
                    {ventasPorDia.map(({ dia, ventas: ventasDia, total: totalDia, unidadesBuscadas }) => {
                        const diaExpandido = diasExpandidos.has(dia);

                        return (
                            <div key={dia} className="bg-white border border-gray-200 rounded-lg shadow-md overflow-hidden">
                                <button
                                    type="button"
                                    onClick={() => toggleDia(dia)}
                                    className="w-full bg-gray-100 px-4 py-3 flex flex-wrap justify-between items-center gap-2 border-b hover:bg-gray-200 transition-colors text-left cursor-pointer"
                                >
                                    <div className="flex flex-wrap items-center gap-3">
                                        <span className={`text-gray-500 transition-transform ${diaExpandido ? 'rotate-90' : ''}`}>▶</span>
                                        <span className="font-semibold text-gray-800">{formatDiaLabel(dia)}</span>
                                        <span className="text-sm bg-blue-100 text-blue-800 px-2 py-1 rounded whitespace-nowrap">
                                            {ventasDia.length} venta(s)
                                        </span>
                                        {hayBusqueda && (
                                            <span className="text-sm bg-purple-100 text-purple-800 px-2 py-1 rounded whitespace-nowrap">
                                                {unidadesBuscadas} {unidadesBuscadas === 1 ? 'unidad' : 'unidades'}
                                            </span>
                                        )}
                                    </div>
                                    <span className="font-bold text-lg text-gray-900 whitespace-nowrap">
                                        {formatCurrency(totalDia)}
                                    </span>
                                </button>

                                {diaExpandido && (
                                    <table className="w-full">
                                        <thead>
                                            <tr className="bg-gray-50 text-left text-sm text-gray-600">
                                                <th className="px-4 py-2">Hora</th>
                                                <th className="px-4 py-2">Documento</th>
                                                <th className="px-4 py-2">Pago</th>
                                                <th className="px-4 py-2 text-right">Total</th>
                                                <th className="px-4 py-2 text-right">Acciones</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {ventasDia.map((venta) => {
                                                const metodosPago = getUniqueValues(venta.productos, (item) => item.tipoPago);
                                                const numerosBoleta = getUniqueValues(venta.productos, (item) => item.numeroBoleta);
                                                const tipoDocumento = venta.productos[0]?.tipoDocumento || 'boleta';
                                                const detalleExpandido = ventasExpandidas.has(venta._id);
                                                const cantidadComentarios = Array.isArray(venta.comentarios) ? venta.comentarios.length : 0;
                                                const tieneComentarios = cantidadComentarios > 0;
                                                const ventaRevisada = Boolean(venta.revisada);
                                                const guardandoRevisada = guardandoRevisadas.has(venta._id);

                                                return (
                                                    <Fragment key={venta._id}>
                                                        <tr className={`border-t border-gray-100 transition-colors ${ventaRevisada ? 'bg-emerald-50/30 hover:bg-emerald-50/60' : 'hover:bg-gray-50'}`}>
                                                            <td className="px-4 py-2 whitespace-nowrap">{formatHora(venta.fecha)}</td>
                                                            <td className="px-4 py-2 whitespace-nowrap">
                                                                <div className="flex items-center gap-2">
                                                                    <span className="text-sm bg-blue-50 text-blue-800 px-2 py-0.5 rounded whitespace-nowrap">
                                                                        {tipoDocumento === 'factura' ? 'Factura' : 'Boleta'}: {numerosBoleta.length > 0 ? numerosBoleta.join(', ') : '-'}
                                                                    </span>
                                                                    {tieneComentarios && (
                                                                        <span
                                                                            title={`${cantidadComentarios} ${cantidadComentarios === 1 ? 'comentario' : 'comentarios'}`}
                                                                            className="inline-flex items-center gap-1 text-xs font-medium bg-amber-100 text-amber-800 border border-amber-200 px-2 py-0.5 rounded-full whitespace-nowrap"
                                                                        >
                                                                            <svg
                                                                                className="w-3 h-3 shrink-0"
                                                                                viewBox="0 0 20 20"
                                                                                fill="currentColor"
                                                                                aria-hidden="true"
                                                                            >
                                                                                <path
                                                                                    fillRule="evenodd"
                                                                                    d="M18 10c0 3.866-3.582 7-8 7a8.84 8.84 0 01-4.083-.98L2 17l1.338-3.123C2.493 12.767 2 11.434 2 10c0-3.866 3.582-7 8-7s8 3.134 8 7z"
                                                                                    clipRule="evenodd"
                                                                                />
                                                                            </svg>
                                                                            Con comentario
                                                                        </span>
                                                                    )}
                                                                </div>
                                                            </td>
                                                            <td className="px-4 py-2 whitespace-nowrap">
                                                                <span className="text-sm bg-emerald-50 text-emerald-800 px-2 py-0.5 rounded whitespace-nowrap">
                                                                    Pago: {metodosPago.length > 0 ? metodosPago.join(', ') : '-'}
                                                                </span>
                                                            </td>
                                                            <td className="px-4 py-2 text-right font-semibold whitespace-nowrap">
                                                                {formatCurrency(venta.total)}
                                                            </td>
                                                            <td className="px-4 py-2 whitespace-nowrap">
                                                                <div className="flex items-center justify-end gap-2">
                                                                    <label
                                                                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-sm border select-none transition-colors ${
                                                                            ventaRevisada
                                                                                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                                                                                : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-100'
                                                                        } ${guardandoRevisada ? 'opacity-60 cursor-wait' : 'cursor-pointer'}`}
                                                                        title={ventaRevisada ? 'Marcada como vista' : 'Marcar como vista'}
                                                                    >
                                                                        <input
                                                                            type="checkbox"
                                                                            checked={ventaRevisada}
                                                                            disabled={guardandoRevisada}
                                                                            onChange={() => toggleRevisada(venta._id, ventaRevisada)}
                                                                            className="h-4 w-4 rounded border-gray-300 accent-emerald-600 cursor-pointer"
                                                                        />
                                                                        <span>Vista</span>
                                                                    </label>
                                                                    <button
                                                                        onClick={() => toggleVenta(venta._id)}
                                                                        className="bg-gray-200 hover:bg-gray-300 text-gray-800 text-sm px-3 py-1 rounded transition-colors"
                                                                    >
                                                                        {detalleExpandido ? 'Ocultar detalle' : 'Ver detalle'}
                                                                    </button>
                                                                    {esAdmin && (
                                                                        <button
                                                                            onClick={() => eliminarVenta(venta._id)}
                                                                            className="bg-red-500 hover:bg-red-700 text-white text-sm px-3 py-1 rounded transition-colors"
                                                                            title="Eliminar venta"
                                                                        >
                                                                            Eliminar
                                                                        </button>
                                                                    )}
                                                                </div>
                                                            </td>
                                                        </tr>
                                                        {detalleExpandido && (
                                                            <tr className="bg-gray-50/60">
                                                                <td colSpan={5} className="px-4 py-3">
                                                                    <ul className="divide-y divide-gray-100">
                                                                        {venta.productos.map((item, index) => {
                                                                            const coincide = hayBusqueda && itemCoincideBusqueda(item, terminosBusqueda);

                                                                            return (
                                                                                <li
                                                                                    key={item._id || `${venta._id}-${item.producto?._id || item.codigo || index}`}
                                                                                    className={`flex items-center gap-3 py-2 ${
                                                                                        coincide ? 'bg-amber-50 border-l-4 border-amber-400 px-2 rounded' : ''
                                                                                    }`}
                                                                                >
                                                                                    <img
                                                                                        src={item.producto?.imagen || "/noimagen.png"}
                                                                                        alt={item.producto?.nombre || item.nombre}
                                                                                        className="w-10 h-10 object-cover rounded"
                                                                                    />
                                                                                    <div className="flex-1">
                                                                                        <span className="font-medium text-gray-800">
                                                                                            {item.producto ? item.producto.nombre : item.nombre} x{item.cantidad}
                                                                                        </span>
                                                                                        <span className="block text-xs text-gray-500">
                                                                                            Código: {item.codigo || item.producto?.codigo_de_barras || '-'} | Tipo venta: {item.tipoVenta === 'mayor' ? 'Por mayor' : 'Detalle'}
                                                                                        </span>
                                                                                    </div>
                                                                                    <span className="text-sm bg-gray-100 text-gray-700 px-2 py-1 rounded whitespace-nowrap">
                                                                                        {item.tipoPago || '-'}
                                                                                    </span>
                                                                                </li>
                                                                            );
                                                                        })}
                                                                    </ul>
                                                                    <ComentariosVenta
                                                                        venta={venta}
                                                                        esAdmin={esAdmin}
                                                                        onComentariosActualizados={actualizarComentarios}
                                                                    />
                                                                </td>
                                                            </tr>
                                                        )}
                                                    </Fragment>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                )}
                            </div>
                        );
                    })}
                </div>
            )}
            <div className="text-right mt-4 font-bold text-lg">
                Total de Ventas: {formatCurrency(totalVentas)}
            </div>
        </div>
    );
}

export default function VentasListadoPage() {
    return (
        <ProtectedRoute>
            <VentasListadoContent />
        </ProtectedRoute>
    );
}
