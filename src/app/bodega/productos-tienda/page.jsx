'use client';

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import axios from "axios";
import ProtectedRoute from "@/components/ProtectedRoute";
import { useBodega } from "@/context/BodegaContext";

const formatDateISO = (date) => {
    const d = new Date(date);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
};

const formatDateCL = (date) => {
    const d = new Date(date);
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    return `${day}/${month}/${year}`;
};

const formatDateTime = (date) => (
    `${formatDateCL(date)} ${new Date(date).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' })}`
);

const parseLocalDate = (dateString) => {
    const [year, month, day] = String(dateString).split('-').map(Number);
    return new Date(year, month - 1, day);
};

const formatCurrency = (amount) => new Intl.NumberFormat('es-CL', {
    style: 'currency',
    currency: 'CLP',
    maximumFractionDigits: 0,
}).format(Number(amount) || 0);

const normalizeText = (value) => (
    String(value ?? '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim()
);

const escapeCsvValue = (value) => {
    const texto = String(value ?? '').replace(/\r?\n/g, ' ');
    if (/[;"\n]/.test(texto)) {
        return `"${texto.replace(/"/g, '""')}"`;
    }
    return texto;
};

function ProductosTiendaContent() {
    const { todosLosProductos } = useBodega();
    const [movimientos, setMovimientos] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [busqueda, setBusqueda] = useState("");
    const [filtroTipo, setFiltroTipo] = useState("todos");
    const [filtroPeriodo, setFiltroPeriodo] = useState("todo");
    const [fechaSeleccionada, setFechaSeleccionada] = useState(() => formatDateISO(new Date()));

    useEffect(() => {
        const fetchMovimientos = async () => {
            try {
                const response = await axios.get('/api/movimientosBodega?paraTienda=true');
                const lista = Array.isArray(response.data) ? response.data : [];
                setMovimientos(lista.filter((m) => m?.tipo === 'traslado' && m?.paraTienda === true));
            } catch (err) {
                setError("Error al cargar los productos que van a tienda");
                console.error(err);
            } finally {
                setLoading(false);
            }
        };
        fetchMovimientos();
    }, []);

    const catalogoPorIdYCodigo = useMemo(() => {
        const porId = new Map();
        const porCodigo = new Map();

        todosLosProductos.forEach((producto) => {
            if (producto?._id) porId.set(String(producto._id), producto);
            const codigo = String(producto?.codigo_de_barras ?? '').trim();
            if (codigo) porCodigo.set(codigo, producto);
        });

        return { porId, porCodigo };
    }, [todosLosProductos]);

    const filas = useMemo(() => {
        const resultado = [];

        movimientos.forEach((movimiento) => {
            const lista = Array.isArray(movimiento.productos) ? movimiento.productos : [];
            lista.forEach((item, index) => {
                const productoId = item?.producto ? String(item.producto) : '';
                const codigo = String(item?.codigo_de_barras ?? '').trim();
                const prodCatalogo =
                    (productoId && catalogoPorIdYCodigo.porId.get(productoId)) ||
                    (codigo && catalogoPorIdYCodigo.porCodigo.get(codigo)) ||
                    null;

                const tipoRaw = String(item?.tipo_de_joya || prodCatalogo?.tipo_de_joya || '').trim();
                const tipo = tipoRaw ? tipoRaw.toUpperCase() : 'SIN TIPO';
                const nombre = String(item?.nombre || prodCatalogo?.nombre || '').trim() || '-';
                const precioBruto = item?.mayorista ?? prodCatalogo?.mayorista;
                const precio = Number.isFinite(Number(precioBruto)) ? Number(precioBruto) : null;
                const cantidad = Number(item?.cantidad) || 0;

                resultado.push({
                    key: `${movimiento._id}-${productoId || codigo || index}-${index}`,
                    movimientoId: movimiento._id,
                    fecha: movimiento.fecha,
                    fechaISO: formatDateISO(movimiento.fecha),
                    tipo,
                    producto: nombre,
                    codigo,
                    precio,
                    cantidad,
                    movimiento: 'ENTRADA',
                    destino: movimiento.destino || '',
                });
            });
        });

        return resultado.sort((a, b) => new Date(b.fecha) - new Date(a.fecha));
    }, [movimientos, catalogoPorIdYCodigo]);

    const tiposDisponibles = useMemo(() => (
        Array.from(new Set(filas.map((f) => f.tipo))).sort((a, b) => a.localeCompare(b, 'es'))
    ), [filas]);

    const filasFiltradas = useMemo(() => {
        let resultado = filas;
        const fechaBase = parseLocalDate(fechaSeleccionada);

        if (filtroPeriodo === "semana") {
            const inicioFiltro = new Date(fechaBase);
            inicioFiltro.setHours(0, 0, 0, 0);
            inicioFiltro.setDate(inicioFiltro.getDate() - 7);
            resultado = resultado.filter((f) => new Date(f.fecha) >= inicioFiltro);
        } else if (filtroPeriodo === "mes") {
            const inicioFiltro = new Date(fechaBase.getFullYear(), fechaBase.getMonth(), 1);
            resultado = resultado.filter((f) => new Date(f.fecha) >= inicioFiltro);
        } else if (filtroPeriodo === "fecha") {
            resultado = resultado.filter((f) => f.fechaISO === fechaSeleccionada);
        }

        if (filtroTipo !== 'todos') {
            resultado = resultado.filter((f) => f.tipo === filtroTipo);
        }

        const terminos = normalizeText(busqueda).split(/\s+/).filter(Boolean);
        if (terminos.length > 0) {
            resultado = resultado.filter((f) => {
                const texto = normalizeText(`${f.producto} ${f.codigo} ${f.tipo}`);
                return terminos.every((t) => texto.includes(t));
            });
        }

        return resultado;
    }, [filas, filtroPeriodo, fechaSeleccionada, filtroTipo, busqueda]);

    const resumenPorTipo = useMemo(() => {
        const mapa = new Map();

        filasFiltradas.forEach((fila) => {
            const actual = mapa.get(fila.tipo) || { tipo: fila.tipo, cantidad: 0, valor: 0 };
            actual.cantidad += fila.cantidad;
            actual.valor += (fila.precio ?? 0) * fila.cantidad;
            mapa.set(fila.tipo, actual);
        });

        return Array.from(mapa.values()).sort((a, b) => b.cantidad - a.cantidad || a.tipo.localeCompare(b.tipo, 'es'));
    }, [filasFiltradas]);

    const totalUnidades = useMemo(
        () => filasFiltradas.reduce((acc, f) => acc + f.cantidad, 0),
        [filasFiltradas]
    );

    const totalValor = useMemo(
        () => filasFiltradas.reduce((acc, f) => acc + ((f.precio ?? 0) * f.cantidad), 0),
        [filasFiltradas]
    );

    const exportarCSV = () => {
        if (filasFiltradas.length === 0) return;

        const encabezados = ['Fecha', 'Tipo', 'Producto', 'Precio', 'Cantidad', 'Movimiento'];
        const lineas = [
            encabezados.join(';'),
            ...filasFiltradas.map((f) => ([
                formatDateCL(f.fecha),
                f.tipo,
                f.producto,
                f.precio != null ? f.precio : '',
                f.cantidad,
                f.movimiento,
            ].map(escapeCsvValue).join(';'))),
        ];

        const contenido = `\uFEFF${lineas.join('\r\n')}`;
        const blob = new Blob([contenido], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const enlace = document.createElement('a');
        enlace.href = url;
        enlace.download = `productos_a_tienda_${formatDateISO(new Date())}.csv`;
        document.body.appendChild(enlace);
        enlace.click();
        document.body.removeChild(enlace);
        URL.revokeObjectURL(url);
    };

    if (loading) return <p className="text-center text-gray-500 py-8">Cargando productos a tienda...</p>;
    if (error) return <p className="text-center text-red-500 py-8">{error}</p>;

    return (
        <div className="container mx-auto p-4">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div>
                    <h1 className="text-2xl font-bold text-gray-800">Productos a Tienda</h1>
                    <p className="text-sm text-gray-600">
                        Registro de entradas desde Traslado de Bodega marcadas &ldquo;Para tienda&rdquo; (precio mayorista, sin modificar stock de tienda).
                    </p>
                </div>
                <div className="flex flex-wrap gap-2">
                    <button
                        type="button"
                        onClick={exportarCSV}
                        disabled={filasFiltradas.length === 0}
                        className={`px-3 py-2 rounded text-sm font-medium text-white transition ${
                            filasFiltradas.length === 0
                                ? 'bg-gray-400 cursor-not-allowed'
                                : 'bg-emerald-600 hover:bg-emerald-700'
                        }`}
                    >
                        Exportar Excel (CSV)
                    </button>
                    <Link
                        href="/bodega/traslado"
                        className="px-3 py-2 bg-purple-600 text-white rounded text-sm font-medium hover:bg-purple-700 transition"
                    >
                        + Nuevo Traslado
                    </Link>
                    <Link
                        href="/bodega/movimientos"
                        className="px-3 py-2 bg-gray-200 text-gray-800 rounded text-sm font-medium hover:bg-gray-300 transition"
                    >
                        Movimientos
                    </Link>
                </div>
            </div>

            {/* Filtros */}
            <div className="bg-white border border-gray-200 rounded-lg shadow-sm p-4 mb-4">
                <div className="flex flex-col md:flex-row gap-3 md:items-end">
                    <div className="flex-1">
                        <label
                            htmlFor="buscador-productos-tienda"
                            className="block text-sm font-semibold text-gray-700 mb-1"
                        >
                            Buscar producto o código
                        </label>
                        <div className="relative">
                            <input
                                id="buscador-productos-tienda"
                                type="text"
                                placeholder="Nombre, código de barras o tipo..."
                                value={busqueda}
                                onChange={(e) => setBusqueda(e.target.value)}
                                className="w-full border border-gray-300 rounded px-3 py-2 pr-9 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/50"
                            />
                            {busqueda && (
                                <button
                                    type="button"
                                    onClick={() => setBusqueda("")}
                                    className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700 px-1 text-lg leading-none"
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
                                htmlFor="filtro-tipo-productos-tienda"
                                className="block text-sm font-semibold text-gray-700 mb-1"
                            >
                                Tipo
                            </label>
                            <select
                                id="filtro-tipo-productos-tienda"
                                className="border border-gray-300 p-2 rounded text-sm bg-white"
                                value={filtroTipo}
                                onChange={(e) => setFiltroTipo(e.target.value)}
                            >
                                <option value="todos">Todos los tipos</option>
                                {tiposDisponibles.map((t) => (
                                    <option key={t} value={t}>{t}</option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label
                                htmlFor="filtro-periodo-productos-tienda"
                                className="block text-sm font-semibold text-gray-700 mb-1"
                            >
                                Período
                            </label>
                            <select
                                id="filtro-periodo-productos-tienda"
                                className="border border-gray-300 p-2 rounded text-sm bg-white"
                                value={filtroPeriodo}
                                onChange={(e) => setFiltroPeriodo(e.target.value)}
                            >
                                <option value="todo">Todo el historial</option>
                                <option value="mes">Último mes</option>
                                <option value="semana">Última semana</option>
                                <option value="fecha">Fecha específica</option>
                            </select>
                        </div>

                        {filtroPeriodo === "fecha" && (
                            <div>
                                <label
                                    htmlFor="fecha-productos-tienda"
                                    className="block text-sm font-semibold text-gray-700 mb-1"
                                >
                                    Fecha
                                </label>
                                <input
                                    id="fecha-productos-tienda"
                                    type="date"
                                    className="border border-gray-300 p-2 rounded text-sm bg-white"
                                    value={fechaSeleccionada}
                                    onChange={(e) => setFechaSeleccionada(e.target.value)}
                                />
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Resumen por Tipo (equivalente a CONSULTA X DIA del Excel) */}
            {resumenPorTipo.length > 0 && (
                <div className="bg-white border border-gray-200 rounded-lg shadow-sm p-4 mb-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                        <h2 className="text-sm font-semibold text-gray-700 uppercase tracking-wide">
                            Resumen por Tipo (Entradas)
                        </h2>
                        <div className="flex flex-wrap items-center gap-3 text-sm">
                            <span className="bg-teal-100 text-teal-800 px-2.5 py-1 rounded font-semibold">
                                {totalUnidades} unidades
                            </span>
                            <span className="bg-gray-100 text-gray-800 px-2.5 py-1 rounded font-semibold">
                                Total mayorista: {formatCurrency(totalValor)}
                            </span>
                        </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        {resumenPorTipo.map((item) => {
                            const activo = filtroTipo === item.tipo;
                            return (
                                <button
                                    key={item.tipo}
                                    type="button"
                                    onClick={() => setFiltroTipo(activo ? 'todos' : item.tipo)}
                                    className={`px-3 py-1.5 rounded-lg border text-sm transition flex items-center gap-2 ${
                                        activo
                                            ? 'bg-teal-600 text-white border-teal-600'
                                            : 'bg-gray-50 text-gray-800 border-gray-200 hover:bg-gray-100'
                                    }`}
                                    title={activo ? 'Quitar filtro de tipo' : `Filtrar por ${item.tipo}`}
                                >
                                    <span className="font-semibold">{item.tipo}</span>
                                    <span className={`px-1.5 py-0.5 rounded text-xs font-bold ${
                                        activo ? 'bg-teal-700 text-white' : 'bg-teal-100 text-teal-800'
                                    }`}>
                                        {item.cantidad}
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                </div>
            )}

            {/* Tabla estilo Excel */}
            {filasFiltradas.length === 0 ? (
                <div className="bg-white border border-gray-200 rounded-lg p-8 text-center text-gray-500">
                    {filas.length === 0 ? (
                        <p>
                            Aún no hay productos marcados &ldquo;Para tienda&rdquo;. Puedes marcarlos al descontar stock en{' '}
                            <Link href="/bodega/traslado" className="text-teal-600 underline font-medium">
                                Traslado
                            </Link>{' '}
                            o desde{' '}
                            <Link href="/bodega/movimientos" className="text-teal-600 underline font-medium">
                                Movimientos
                            </Link>.
                        </p>
                    ) : (
                        <p>No hay registros que coincidan con los filtros seleccionados.</p>
                    )}
                </div>
            ) : (
                <div className="overflow-x-auto bg-white shadow-md rounded-lg border border-gray-200">
                    <table className="min-w-full">
                        <thead>
                            <tr className="bg-gray-200 text-gray-600 uppercase text-sm leading-normal">
                                <th className="py-3 px-4 text-left">Fecha</th>
                                <th className="py-3 px-4 text-left">Tipo</th>
                                <th className="py-3 px-4 text-left">Producto</th>
                                <th className="py-3 px-4 text-right">Precio</th>
                                <th className="py-3 px-4 text-right">Cantidad</th>
                                <th className="py-3 px-4 text-center">Movimiento</th>
                            </tr>
                        </thead>
                        <tbody className="text-gray-700 text-sm">
                            {filasFiltradas.map((fila) => (
                                <tr key={fila.key} className="border-b border-gray-200 hover:bg-gray-50">
                                    <td className="py-2.5 px-4 whitespace-nowrap" title={formatDateTime(fila.fecha)}>
                                        {formatDateCL(fila.fecha)}
                                    </td>
                                    <td className="py-2.5 px-4 whitespace-nowrap">
                                        <span className="text-xs font-semibold bg-gray-100 text-gray-800 px-2 py-0.5 rounded">
                                            {fila.tipo}
                                        </span>
                                    </td>
                                    <td className="py-2.5 px-4">
                                        <span className="font-medium text-gray-900">{fila.producto}</span>
                                        {fila.codigo && (
                                            <span className="block text-xs text-gray-500">{fila.codigo}</span>
                                        )}
                                    </td>
                                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                                        {fila.precio != null ? formatCurrency(fila.precio) : '-'}
                                    </td>
                                    <td className="py-2.5 px-4 text-right font-semibold whitespace-nowrap">
                                        {fila.cantidad}
                                    </td>
                                    <td className="py-2.5 px-4 text-center whitespace-nowrap">
                                        <span className="text-xs font-semibold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded">
                                            {fila.movimiento}
                                        </span>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            <div className="mt-4 flex flex-wrap justify-end gap-6 text-sm md:text-base font-bold text-gray-800">
                <span>Registros: {filasFiltradas.length}</span>
                <span>Total Unidades: {totalUnidades}</span>
                <span>Total Mayorista: {formatCurrency(totalValor)}</span>
            </div>
        </div>
    );
}

export default function ProductosTiendaPage() {
    return (
        <ProtectedRoute requireAdmin>
            <ProductosTiendaContent />
        </ProtectedRoute>
    );
}
