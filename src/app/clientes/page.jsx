'use client';

import { Fragment, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import axios from "axios";
import jsPDF from "jspdf";
import JsBarcode from "jsbarcode";
import ProtectedRoute from "@/components/ProtectedRoute";

const FORM_INICIAL = {
    nombre: '',
    rut: '',
    telefono: '',
    email: '',
    direccion: '',
    notas: '',
};

const formatDate = (date) => {
    const d = new Date(date);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
};

const formatDateTime = (date) => (
    `${formatDate(date)} ${new Date(date).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' })}`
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

const generarImagenCodigoBarras = (codigo) => {
    if (!codigo || typeof codigo !== "string") return "";
    const canvas = document.createElement('canvas');
    try {
        JsBarcode(canvas, codigo, { format: "CODE128", width: 2, height: 40 });
        return canvas.toDataURL();
    } catch (error) {
        console.error("Error al generar código de barras:", error);
        return "";
    }
};

const exportarMovimientoPDF = (movimiento, clienteNombreFallback = '') => {
    const doc = new jsPDF();

    doc.setFontSize(16);
    doc.setFont("helvetica", "bold");
    doc.text('Detalle de Productos que salen de bodega', 10, 15);

    let y = 25;

    const destino = String(movimiento.destino || movimiento.clienteNombre || clienteNombreFallback || '').trim();
    if (destino) {
        doc.setFontSize(14);
        doc.setFont("helvetica", "normal");
        doc.text(`Destino: ${destino}`, 10, y);
        y += 10;
    }

    doc.setFontSize(10);
    doc.setTextColor(100);
    doc.text(`Fecha: ${formatDateTime(movimiento.fecha)}`, 10, y);
    y += 10;

    doc.setDrawColor(200);
    doc.line(10, y, 200, y);
    y += 10;

    doc.setFontSize(10);
    doc.setTextColor(100);
    doc.setFont("helvetica", "bold");

    doc.text("Cantidad", 10, y);
    doc.text("Nombre", 30, y);
    doc.text("Precio por Mayor", 95, y);
    doc.text("Código de Barras", 155, y);

    y += 8;
    doc.setFont("helvetica", "normal");
    doc.setTextColor(0);

    (movimiento.productos || []).forEach((producto) => {
        doc.text(String(producto.cantidad), 10, y);
        doc.text(producto.nombre || '-', 30, y, { maxWidth: 60 });
        doc.text(
            producto.mayorista != null ? `$${producto.mayorista}` : '-',
            95,
            y
        );

        const codigoBarras = generarImagenCodigoBarras(producto.codigo_de_barras);
        if (codigoBarras) {
            doc.addImage(codigoBarras, "PNG", 155, y - 5, 30, 15);
        }

        y += 15;

        if (y > 270) {
            doc.addPage();
            y = 20;
        }
    });

    y += 10;
    doc.setFont("helvetica", "bold");
    doc.text(`Total de productos: ${movimiento.productos?.length || 0}`, 10, y);
    doc.text(
        `Total de unidades: ${(movimiento.productos || []).reduce((total, p) => total + (Number(p.cantidad) || 0), 0)}`,
        10,
        y + 10
    );

    const slugDestino = destino
        ? `_${destino.replace(/[^a-zA-Z0-9]/g, '_')}`
        : '';
    doc.save(`movimiento_cliente${slugDestino}_${formatDate(movimiento.fecha)}.pdf`);
};

function ClientesContent() {
    const [clientes, setClientes] = useState([]);
    const [movimientos, setMovimientos] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [busqueda, setBusqueda] = useState('');

    const [mostrarForm, setMostrarForm] = useState(false);
    const [editandoId, setEditandoId] = useState(null);
    const [form, setForm] = useState(FORM_INICIAL);
    const [formError, setFormError] = useState('');
    const [guardando, setGuardando] = useState(false);

    const [clienteSeleccionadoId, setClienteSeleccionadoId] = useState('');
    const [filtroPeriodo, setFiltroPeriodo] = useState('todo');
    const [fechaSeleccionada, setFechaSeleccionada] = useState(() => formatDate(new Date()));
    const [movimientosExpandidos, setMovimientosExpandidos] = useState(() => new Set());

    const cargarDatos = async () => {
        try {
            setLoading(true);
            const [resClientes, resMovimientos] = await Promise.all([
                axios.get('/api/clientes'),
                axios.get('/api/movimientosBodega?tipo=traslado'),
            ]);
            const listaClientes = Array.isArray(resClientes.data) ? resClientes.data : [];
            const listaMovimientos = Array.isArray(resMovimientos.data) ? resMovimientos.data : [];
            setClientes(listaClientes);
            setMovimientos(listaMovimientos);
            setError('');
        } catch (err) {
            console.error(err);
            setError(err.response?.data?.error || 'Error al cargar los clientes');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        cargarDatos();
        if (typeof window !== 'undefined') {
            const idParam = new URLSearchParams(window.location.search).get('cliente');
            if (idParam) {
                setClienteSeleccionadoId(idParam);
            }
        }
    }, []);

    const limpiarForm = () => {
        setForm(FORM_INICIAL);
        setEditandoId(null);
        setFormError('');
    };

    const iniciarCreacion = () => {
        if (mostrarForm && !editandoId) {
            setMostrarForm(false);
            limpiarForm();
            return;
        }
        limpiarForm();
        setMostrarForm(true);
    };

    const iniciarEdicion = (cliente) => {
        setEditandoId(cliente._id);
        setForm({
            nombre: cliente.nombre || '',
            rut: cliente.rut || '',
            telefono: cliente.telefono || '',
            email: cliente.email || '',
            direccion: cliente.direccion || '',
            notas: cliente.notas || '',
        });
        setFormError('');
        setMostrarForm(true);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!form.nombre.trim()) {
            setFormError('El nombre del cliente es obligatorio');
            return;
        }

        setFormError('');
        setGuardando(true);
        try {
            if (editandoId) {
                const { data } = await axios.put(`/api/clientes/${editandoId}`, form);
                const actualizado = data?.cliente;
                if (actualizado) {
                    setClientes((prev) => prev
                        .map((c) => (c._id === editandoId ? actualizado : c))
                        .sort((a, b) => String(a.nombre || '').localeCompare(String(b.nombre || ''), 'es')));
                } else {
                    await cargarDatos();
                }
            } else {
                const { data } = await axios.post('/api/clientes', form);
                const creado = data?.cliente;
                if (creado) {
                    setClientes((prev) => [...prev, creado]
                        .sort((a, b) => String(a.nombre || '').localeCompare(String(b.nombre || ''), 'es')));
                    setClienteSeleccionadoId(creado._id);
                } else {
                    await cargarDatos();
                }
            }
            limpiarForm();
            setMostrarForm(false);
        } catch (err) {
            setFormError(err.response?.data?.error || 'No se pudo guardar el cliente');
        } finally {
            setGuardando(false);
        }
    };

    const eliminarCliente = async (cliente) => {
        if (!window.confirm(`¿Eliminar al cliente "${cliente.nombre}"?\n\nLos movimientos históricos ya registrados se mantendrán en el historial.`)) {
            return;
        }
        try {
            await axios.delete(`/api/clientes/${cliente._id}`);
            setClientes((prev) => prev.filter((c) => c._id !== cliente._id));
            if (clienteSeleccionadoId === cliente._id) {
                setClienteSeleccionadoId('');
            }
        } catch (err) {
            alert(err.response?.data?.error || 'Error al eliminar el cliente');
        }
    };

    const movimientosPorCliente = useMemo(() => {
        const mapa = new Map();

        movimientos.forEach((mov) => {
            const id = typeof mov.cliente === 'object' && mov.cliente !== null
                ? mov.cliente._id
                : mov.cliente;
            if (!id) return;
            const clave = String(id);
            if (!mapa.has(clave)) {
                mapa.set(clave, []);
            }
            mapa.get(clave).push(mov);
        });

        mapa.forEach((lista) => {
            lista.sort((a, b) => new Date(b.fecha) - new Date(a.fecha));
        });

        return mapa;
    }, [movimientos]);

    const clientesFiltrados = useMemo(() => {
        const terminos = normalizeText(busqueda).split(/\s+/).filter(Boolean);
        if (terminos.length === 0) return clientes;

        return clientes.filter((c) => {
            const texto = normalizeText(`${c.nombre} ${c.rut} ${c.telefono} ${c.email} ${c.direccion} ${c.notas}`);
            return terminos.every((t) => texto.includes(t));
        });
    }, [clientes, busqueda]);

    const clienteSeleccionado = useMemo(
        () => clientes.find((c) => c._id === clienteSeleccionadoId) || null,
        [clientes, clienteSeleccionadoId]
    );

    const movimientosClienteFiltrados = useMemo(() => {
        if (!clienteSeleccionado) return [];
        const base = movimientosPorCliente.get(String(clienteSeleccionado._id)) || [];
        const fechaBase = parseLocalDate(fechaSeleccionada);

        let filtrados = base;
        if (filtroPeriodo === 'semana') {
            const inicio = new Date(fechaBase);
            inicio.setHours(0, 0, 0, 0);
            inicio.setDate(inicio.getDate() - 7);
            filtrados = base.filter((m) => new Date(m.fecha) >= inicio);
        } else if (filtroPeriodo === 'mes') {
            const inicio = new Date(fechaBase.getFullYear(), fechaBase.getMonth(), 1);
            filtrados = base.filter((m) => new Date(m.fecha) >= inicio);
        } else if (filtroPeriodo === 'fecha') {
            filtrados = base.filter((m) => formatDate(m.fecha) === fechaSeleccionada);
        }

        return [...filtrados].sort((a, b) => new Date(b.fecha) - new Date(a.fecha));
    }, [clienteSeleccionado, movimientosPorCliente, filtroPeriodo, fechaSeleccionada]);

    const resumenClienteSeleccionado = useMemo(() => {
        let totalUnidades = 0;
        let totalValorMayorista = 0;

        movimientosClienteFiltrados.forEach((m) => {
            (m.productos || []).forEach((p) => {
                const cant = Number(p.cantidad) || 0;
                const precio = Number(p.mayorista) || 0;
                totalUnidades += cant;
                totalValorMayorista += cant * precio;
            });
        });

        return {
            totalEnvios: movimientosClienteFiltrados.length,
            totalUnidades,
            totalValorMayorista,
        };
    }, [movimientosClienteFiltrados]);

    const toggleDetalleMovimiento = (id) => {
        setMovimientosExpandidos((prev) => {
            const next = new Set(prev);
            if (next.has(id)) {
                next.delete(id);
            } else {
                next.add(id);
            }
            return next;
        });
    };

    return (
        <div className="container mx-auto p-4">
            <div className="flex flex-wrap justify-between items-center gap-3 mb-4">
                <div>
                    <h1 className="text-2xl font-bold text-gray-800">Clientes</h1>
                    <p className="text-sm text-gray-600">
                        Administra los datos de tus clientes y revisa el historial de productos trasladados a cada uno.
                    </p>
                </div>
                <div className="flex flex-wrap gap-2">
                    <Link
                        href="/bodega/traslado"
                        className="px-3 py-2 bg-purple-600 text-white rounded text-sm font-medium hover:bg-purple-700 transition"
                    >
                        Ir a Traslado
                    </Link>
                    <button
                        type="button"
                        onClick={iniciarCreacion}
                        className="bg-blue-600 text-white px-4 py-2 rounded text-sm font-medium hover:bg-blue-700 transition"
                    >
                        {mostrarForm && !editandoId ? 'Cancelar' : '+ Nuevo Cliente'}
                    </button>
                </div>
            </div>

            {mostrarForm && (
                <form onSubmit={handleSubmit} className="bg-white border border-gray-200 p-4 rounded-lg shadow-sm mb-6">
                    <h2 className="text-lg font-semibold text-gray-800 mb-3">
                        {editandoId ? 'Editar cliente' : 'Crear nuevo cliente'}
                    </h2>
                    {formError && (
                        <div className="bg-red-100 border border-red-400 text-red-700 px-3 py-2 rounded mb-3 text-sm">
                            {formError}
                        </div>
                    )}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div>
                            <label className="block text-xs font-semibold text-gray-600 mb-1">
                                Nombre / Razón Social *
                            </label>
                            <input
                                className="border border-gray-300 p-2 rounded w-full text-sm"
                                placeholder="Ej: Juan Pérez / Joyería Sur"
                                value={form.nombre}
                                onChange={(e) => setForm({ ...form, nombre: e.target.value })}
                                required
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-gray-600 mb-1">RUT</label>
                            <input
                                className="border border-gray-300 p-2 rounded w-full text-sm"
                                placeholder="Ej: 12.345.678-9"
                                value={form.rut}
                                onChange={(e) => setForm({ ...form, rut: e.target.value })}
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-gray-600 mb-1">Teléfono</label>
                            <input
                                className="border border-gray-300 p-2 rounded w-full text-sm"
                                placeholder="Ej: +56 9 1234 5678"
                                value={form.telefono}
                                onChange={(e) => setForm({ ...form, telefono: e.target.value })}
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-gray-600 mb-1">Email</label>
                            <input
                                className="border border-gray-300 p-2 rounded w-full text-sm"
                                type="email"
                                placeholder="correo@ejemplo.cl"
                                value={form.email}
                                onChange={(e) => setForm({ ...form, email: e.target.value })}
                            />
                        </div>
                        <div className="md:col-span-2">
                            <label className="block text-xs font-semibold text-gray-600 mb-1">Dirección / Ciudad</label>
                            <input
                                className="border border-gray-300 p-2 rounded w-full text-sm"
                                placeholder="Dirección o ciudad"
                                value={form.direccion}
                                onChange={(e) => setForm({ ...form, direccion: e.target.value })}
                            />
                        </div>
                        <div className="md:col-span-2">
                            <label className="block text-xs font-semibold text-gray-600 mb-1">Notas</label>
                            <textarea
                                rows={2}
                                className="border border-gray-300 p-2 rounded w-full text-sm resize-y"
                                placeholder="Observaciones, condiciones de pago, referencias..."
                                value={form.notas}
                                onChange={(e) => setForm({ ...form, notas: e.target.value })}
                            />
                        </div>
                    </div>
                    <div className="mt-4 flex gap-2">
                        <button
                            type="submit"
                            disabled={guardando}
                            className="bg-emerald-600 text-white px-4 py-2 rounded text-sm font-medium hover:bg-emerald-700 disabled:opacity-50 transition"
                        >
                            {guardando ? 'Guardando...' : (editandoId ? 'Actualizar cliente' : 'Crear cliente')}
                        </button>
                        <button
                            type="button"
                            onClick={() => { limpiarForm(); setMostrarForm(false); }}
                            className="bg-gray-200 text-gray-800 px-4 py-2 rounded text-sm hover:bg-gray-300 transition"
                        >
                            Cancelar
                        </button>
                    </div>
                </form>
            )}

            {error && (
                <div className="bg-red-100 border border-red-400 text-red-700 px-3 py-2 rounded mb-4 text-sm">
                    {error}
                </div>
            )}

            {/* Buscador de clientes */}
            <div className="bg-white border border-gray-200 rounded-lg shadow-sm p-3 mb-4">
                <div className="relative">
                    <input
                        type="text"
                        placeholder="Buscar cliente por nombre, RUT, teléfono, email o dirección..."
                        value={busqueda}
                        onChange={(e) => setBusqueda(e.target.value)}
                        className="w-full border border-gray-300 rounded px-3 py-2 pr-9 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                    />
                    {busqueda && (
                        <button
                            type="button"
                            onClick={() => setBusqueda('')}
                            className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700 px-1 text-lg leading-none"
                            aria-label="Limpiar búsqueda"
                        >
                            ×
                        </button>
                    )}
                </div>
            </div>

            {loading ? (
                <p className="text-center text-gray-500 py-8">Cargando clientes...</p>
            ) : clientesFiltrados.length === 0 ? (
                <div className="bg-white border border-gray-200 rounded-lg p-8 text-center text-gray-500">
                    {clientes.length === 0
                        ? 'Aún no hay clientes registrados. Crea el primero con el botón "+ Nuevo Cliente".'
                        : 'No se encontraron clientes con esa búsqueda.'}
                </div>
            ) : (
                <div className="overflow-x-auto bg-white shadow-md rounded-lg border border-gray-200 mb-6">
                    <table className="min-w-full">
                        <thead>
                            <tr className="bg-gray-200 text-gray-600 uppercase text-sm leading-normal">
                                <th className="py-3 px-4 text-left">Nombre</th>
                                <th className="py-3 px-4 text-left">RUT</th>
                                <th className="py-3 px-4 text-left">Teléfono</th>
                                <th className="py-3 px-4 text-left">Email</th>
                                <th className="py-3 px-4 text-left">Dirección</th>
                                <th className="py-3 px-4 text-left">Traslados</th>
                                <th className="py-3 px-4 text-left">Acciones</th>
                            </tr>
                        </thead>
                        <tbody className="text-gray-700 text-sm">
                            {clientesFiltrados.map((cliente) => {
                                const movsCliente = movimientosPorCliente.get(String(cliente._id)) || [];
                                const unidadesCliente = movsCliente.reduce(
                                    (acc, m) => acc + (m.productos || []).reduce((s, p) => s + (Number(p.cantidad) || 0), 0),
                                    0
                                );
                                const seleccionado = clienteSeleccionadoId === cliente._id;

                                return (
                                    <tr
                                        key={cliente._id}
                                        className={`border-b border-gray-200 transition-colors ${
                                            seleccionado ? 'bg-sky-50' : 'hover:bg-gray-50'
                                        }`}
                                    >
                                        <td className="py-3 px-4 font-semibold text-gray-900">
                                            {cliente.nombre}
                                        </td>
                                        <td className="py-3 px-4 whitespace-nowrap">{cliente.rut || '-'}</td>
                                        <td className="py-3 px-4 whitespace-nowrap">{cliente.telefono || '-'}</td>
                                        <td className="py-3 px-4">{cliente.email || '-'}</td>
                                        <td className="py-3 px-4">{cliente.direccion || '-'}</td>
                                        <td className="py-3 px-4 whitespace-nowrap">
                                            <span className={`text-xs px-2 py-1 rounded font-medium ${
                                                movsCliente.length > 0
                                                    ? 'bg-sky-100 text-sky-800'
                                                    : 'bg-gray-100 text-gray-600'
                                            }`}>
                                                {movsCliente.length} envío(s) · {unidadesCliente} unid.
                                            </span>
                                        </td>
                                        <td className="py-3 px-4 whitespace-nowrap">
                                            <div className="flex flex-wrap gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() => setClienteSeleccionadoId(seleccionado ? '' : cliente._id)}
                                                    className={`px-3 py-1 rounded text-xs font-medium transition ${
                                                        seleccionado
                                                            ? 'bg-sky-700 text-white'
                                                            : 'bg-sky-100 text-sky-800 hover:bg-sky-200'
                                                    }`}
                                                >
                                                    {seleccionado ? 'Ocultar envíos' : 'Ver envíos'}
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => iniciarEdicion(cliente)}
                                                    className="px-2.5 py-1 bg-yellow-500 text-white rounded text-xs hover:bg-yellow-600 transition"
                                                >
                                                    Editar
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => eliminarCliente(cliente)}
                                                    className="px-2.5 py-1 bg-red-500 text-white rounded text-xs hover:bg-red-600 transition"
                                                >
                                                    Eliminar
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            )}

            {/* Ficha y movimientos del cliente seleccionado */}
            {clienteSeleccionado && (
                <div className="bg-white border border-sky-200 rounded-lg shadow-md p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-gray-200 pb-4 mb-4">
                        <div>
                            <div className="flex flex-wrap items-center gap-2">
                                <h2 className="text-xl font-bold text-gray-800">{clienteSeleccionado.nombre}</h2>
                                {clienteSeleccionado.rut && (
                                    <span className="text-xs bg-gray-100 text-gray-700 px-2 py-0.5 rounded font-medium">
                                        RUT: {clienteSeleccionado.rut}
                                    </span>
                                )}
                            </div>
                            <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-gray-600 mt-1">
                                {clienteSeleccionado.telefono && <span>Tel: {clienteSeleccionado.telefono}</span>}
                                {clienteSeleccionado.email && <span>Email: {clienteSeleccionado.email}</span>}
                                {clienteSeleccionado.direccion && <span>Dirección: {clienteSeleccionado.direccion}</span>}
                            </div>
                            {clienteSeleccionado.notas && (
                                <p className="text-sm text-gray-600 mt-2 bg-gray-50 border border-gray-200 rounded px-3 py-2 whitespace-pre-wrap">
                                    {clienteSeleccionado.notas}
                                </p>
                            )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                            <select
                                className="border border-gray-300 p-2 rounded text-sm bg-white"
                                value={filtroPeriodo}
                                onChange={(e) => setFiltroPeriodo(e.target.value)}
                            >
                                <option value="todo">Todo el historial</option>
                                <option value="mes">Último mes</option>
                                <option value="semana">Última semana</option>
                                <option value="fecha">Fecha específica</option>
                            </select>
                            {filtroPeriodo === 'fecha' && (
                                <input
                                    type="date"
                                    className="border border-gray-300 p-2 rounded text-sm bg-white"
                                    value={fechaSeleccionada}
                                    onChange={(e) => setFechaSeleccionada(e.target.value)}
                                />
                            )}
                            <button
                                type="button"
                                onClick={() => setClienteSeleccionadoId('')}
                                className="px-3 py-2 bg-gray-200 text-gray-700 rounded text-sm hover:bg-gray-300 transition"
                            >
                                Cerrar
                            </button>
                        </div>
                    </div>

                    <h3 className="text-base font-semibold text-gray-800 mb-3">
                        Movimientos / Productos trasladados a {clienteSeleccionado.nombre}
                    </h3>

                    {movimientosClienteFiltrados.length === 0 ? (
                        <p className="text-center text-gray-500 py-6 text-sm">
                            No hay traslados registrados para este cliente en el período seleccionado.
                        </p>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="min-w-full bg-white border border-gray-200 rounded-lg">
                                <thead>
                                    <tr className="bg-gray-100 text-gray-600 uppercase text-xs leading-normal">
                                        <th className="py-3 px-4 text-left">Fecha</th>
                                        <th className="py-3 px-4 text-left">Destino</th>
                                        <th className="py-3 px-4 text-left">Usuario</th>
                                        <th className="py-3 px-4 text-left">Productos</th>
                                        <th className="py-3 px-4 text-left">Unidades</th>
                                        <th className="py-3 px-4 text-left">Acciones</th>
                                    </tr>
                                </thead>
                                <tbody className="text-gray-700 text-sm">
                                    {movimientosClienteFiltrados.map((movimiento) => {
                                        const expandido = movimientosExpandidos.has(movimiento._id);
                                        const productosMov = Array.isArray(movimiento.productos) ? movimiento.productos : [];
                                        const unidadesMov = productosMov.reduce((s, p) => s + (Number(p.cantidad) || 0), 0);

                                        return (
                                            <Fragment key={movimiento._id}>
                                                <tr className="border-t border-gray-200 hover:bg-gray-50">
                                                    <td className="py-3 px-4 whitespace-nowrap">{formatDateTime(movimiento.fecha)}</td>
                                                    <td className="py-3 px-4">{movimiento.destino || clienteSeleccionado.nombre}</td>
                                                    <td className="py-3 px-4">{movimiento.usuario || '-'}</td>
                                                    <td className="py-3 px-4">{movimiento.totalProductos ?? productosMov.length}</td>
                                                    <td className="py-3 px-4 font-semibold">{movimiento.totalUnidades ?? unidadesMov}</td>
                                                    <td className="py-3 px-4 whitespace-nowrap">
                                                        <div className="flex flex-wrap gap-2">
                                                            <button
                                                                type="button"
                                                                onClick={() => toggleDetalleMovimiento(movimiento._id)}
                                                                className="px-3 py-1 bg-gray-200 text-gray-800 rounded text-xs hover:bg-gray-300 transition"
                                                            >
                                                                {expandido ? 'Ocultar detalle' : 'Ver detalle'}
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => exportarMovimientoPDF(movimiento, clienteSeleccionado.nombre)}
                                                                className="px-3 py-1 bg-blue-500 text-white rounded text-xs hover:bg-blue-700 transition"
                                                            >
                                                                Exportar PDF
                                                            </button>
                                                        </div>
                                                    </td>
                                                </tr>
                                                {expandido && (
                                                    <tr className="bg-gray-50/70">
                                                        <td colSpan={6} className="px-4 py-3">
                                                            <table className="w-full text-xs bg-white border border-gray-200 rounded">
                                                                <thead>
                                                                    <tr className="bg-gray-100 text-gray-600 uppercase">
                                                                        <th className="py-2 px-3 text-left">Producto</th>
                                                                        <th className="py-2 px-3 text-left">Tipo</th>
                                                                        <th className="py-2 px-3 text-left">Código</th>
                                                                        <th className="py-2 px-3 text-right">Cantidad</th>
                                                                        <th className="py-2 px-3 text-right">Precio Mayor</th>
                                                                        <th className="py-2 px-3 text-right">Subtotal</th>
                                                                    </tr>
                                                                </thead>
                                                                <tbody>
                                                                    {productosMov.map((item, idx) => {
                                                                        const cant = Number(item.cantidad) || 0;
                                                                        const precio = item.mayorista != null ? Number(item.mayorista) : null;
                                                                        return (
                                                                            <tr key={`${movimiento._id}-${item.codigo_de_barras || idx}-${idx}`} className="border-t border-gray-100">
                                                                                <td className="py-2 px-3 font-medium text-gray-900">{item.nombre || '-'}</td>
                                                                                <td className="py-2 px-3">{item.tipo_de_joya || '-'}</td>
                                                                                <td className="py-2 px-3 text-gray-500">{item.codigo_de_barras || '-'}</td>
                                                                                <td className="py-2 px-3 text-right font-semibold">{cant}</td>
                                                                                <td className="py-2 px-3 text-right">{precio != null ? formatCurrency(precio) : '-'}</td>
                                                                                <td className="py-2 px-3 text-right font-medium">{precio != null ? formatCurrency(precio * cant) : '-'}</td>
                                                                            </tr>
                                                                        );
                                                                    })}
                                                                </tbody>
                                                            </table>
                                                        </td>
                                                    </tr>
                                                )}
                                            </Fragment>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}

                    <div className="mt-4 flex flex-wrap justify-end gap-6 text-sm font-bold text-gray-800">
                        <span>Traslados: {resumenClienteSeleccionado.totalEnvios}</span>
                        <span>Total unidades: {resumenClienteSeleccionado.totalUnidades}</span>
                        <span>Total mayorista: {formatCurrency(resumenClienteSeleccionado.totalValorMayorista)}</span>
                    </div>
                </div>
            )}
        </div>
    );
}

export default function ClientesPage() {
    return (
        <ProtectedRoute requireAdmin>
            <ClientesContent />
        </ProtectedRoute>
    );
}
