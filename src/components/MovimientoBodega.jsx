'use client';
import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import Link from 'next/link';
import jsPDF from 'jspdf';
import axios from 'axios';
import JsBarcode from 'jsbarcode';
import { useBodega } from '@/context/BodegaContext';

const normalizarCodigo = (codigo) => String(codigo ?? '').trim();
const descontarStockMasivoApi = '/api/productosPuntoDeVenta/descontarStockMasivo';
const abastecerTiendaApi = '/api/productosPuntoDeVenta/abastecerTienda';

// Convierte cualquier valor (string, objeto, array, etc.) en texto legible, evitando "[object Object]"
const formatearValor = (valor) => {
    if (typeof valor === 'string') return valor;
    if (valor == null) return '';
    try {
        return JSON.stringify(valor);
    } catch {
        return String(valor);
    }
};

// Extrae un mensaje de error legible de cualquier forma de error de axios
const extraerMensajeError = (error) => {
    const data = error?.response?.data;
    const candidatos = [data?.error, data?.mensaje, data?.message, data?.detalles, error?.message];
    for (const candidato of candidatos) {
        const texto = formatearValor(candidato);
        if (texto) return texto;
    }
    return 'Error desconocido';
};

// Procesar los productos seleccionados en lotes pequeños: cada petición es corta
// y no se corta por tiempos de espera de la red, aunque el backend tarde en procesar todo
const TAMANO_LOTE_ACCION = 10;
const TIMEOUT_ACCION_MONTO_MS = 180000;

const CONFIG_MODO = {
    traslado: {
        titulo: 'Traslado de Bodega',
        subtitulo: 'Selecciona productos de bodega para trasladar. Las unidades se descontarán del stock de bodega. Cada escaneo suma 1 unidad automáticamente.',
        etiquetaAccion: 'Descontar Stock',
        cargandoAccion: 'Descontando...',
        tituloResultados: 'Resultados del Descuento de Stock',
        exitososTitulo: 'Productos descontados exitosamente:',
        confirmacion: (n) => `¿Estás seguro de que quieres descontar ${n} producto(s) del stock de bodega?`,
        tituloPDF: 'Detalle de Productos que salen de bodega',
        api: descontarStockMasivoApi,
        esAbastecer: false,
        colorAccion: 'bg-emerald-500 hover:bg-emerald-700',
    },
    abastecer: {
        titulo: 'Abastecer Tienda',
        subtitulo: 'Selecciona productos de bodega para mover unidades al stock de tienda. Cada escaneo suma 1 unidad automáticamente.',
        etiquetaAccion: 'Abastecer Tienda',
        cargandoAccion: 'Abasteciendo...',
        tituloResultados: 'Resultados del Abastecimiento de Tienda',
        exitososTitulo: 'Productos abastecidos exitosamente:',
        confirmacion: (n) => `¿Estás seguro de que quieres abastecer la tienda con ${n} producto(s) seleccionado(s)? Se descontarán de bodega y se sumarán al stock de tienda.`,
        tituloPDF: 'Detalle de Productos que salen de bodega hacia tienda',
        api: abastecerTiendaApi,
        esAbastecer: true,
        colorAccion: 'bg-indigo-500 hover:bg-indigo-700',
    },
};

function MovimientoBodegaContent({ modo }) {
    const config = CONFIG_MODO[modo] ?? CONFIG_MODO.traslado;
    const {
        todosLosProductos,
        productosCargados,
        asegurarProductos,
        actualizarProductosEnCache,
    } = useBodega();
    const [productos, setProductos] = useState([]);
    const [codigoManual, setCodigoManual] = useState("");
    const [cargandoProducto, setCargandoProducto] = useState(false);
    const [productosSeleccionados, setProductosSeleccionados] = useState(new Set());
    const [descontandoStock, setDescontandoStock] = useState(false);
    const [mostrarResultados, setMostrarResultados] = useState(false);
    const [resultadosDescuento, setResultadosDescuento] = useState({ exitosos: [], errores: [] });
    const [progresoLote, setProgresoLote] = useState(null);
    const [productosSinStock, setProductosSinStock] = useState([]);
    const [errorGeneral, setErrorGeneral] = useState("");
    const [tituloPDF, setTituloPDF] = useState(""); // Nuevo estado para el título del PDF
    const [paraTienda, setParaTienda] = useState(false);
    const [clientes, setClientes] = useState([]);
    const [cargandoClientes, setCargandoClientes] = useState(false);
    const [clienteId, setClienteId] = useState("");
    const destinoAutoRef = useRef("");
    const inputRef = useRef(null);
    const ultimaBusquedaRef = useRef({ codigo: '', ts: 0 });
    const [codigoFlash, setCodigoFlash] = useState(null);
    const flashTimeoutRef = useRef(null);

    useEffect(() => () => clearTimeout(flashTimeoutRef.current), []);

    const productosPorCodigo = useMemo(() => {
        const indice = new Map();

        todosLosProductos.forEach((producto) => {
            const codigo = normalizarCodigo(producto?.codigo_de_barras);
            if (codigo) indice.set(codigo, producto);
        });

        return indice;
    }, [todosLosProductos]);

    const limpiarCamposTraslado = () => {
        setProductos([]);
        setProductosSeleccionados(new Set());
        setCodigoManual("");
        setTituloPDF("");
        setParaTienda(false);
        setClienteId("");
        destinoAutoRef.current = "";
        if (inputRef.current) {
            inputRef.current.focus();
        }
    };

    const handleClienteChange = (nuevoClienteId) => {
        setClienteId(nuevoClienteId);

        if (nuevoClienteId) {
            setParaTienda(false);
            const clienteSeleccionado = clientes.find((c) => c._id === nuevoClienteId);
            const nombreCliente = clienteSeleccionado?.nombre?.trim() || "";
            if (nombreCliente && (!tituloPDF.trim() || tituloPDF.trim() === destinoAutoRef.current)) {
                setTituloPDF(nombreCliente);
                destinoAutoRef.current = nombreCliente;
            }
        } else if (tituloPDF.trim() === destinoAutoRef.current) {
            setTituloPDF("");
            destinoAutoRef.current = "";
        }
    };

    const handleToggleParaTienda = (checked) => {
        setParaTienda(checked);
        if (checked) {
            setClienteId("");
            if (!tituloPDF.trim() || tituloPDF.trim() === destinoAutoRef.current) {
                setTituloPDF("Tienda");
                destinoAutoRef.current = "Tienda";
            }
        } else if (tituloPDF.trim() === "Tienda" || tituloPDF.trim() === destinoAutoRef.current) {
            setTituloPDF("");
            destinoAutoRef.current = "";
        }
    };

    const cerrarResultadosYResetearVista = () => {
        setMostrarResultados(false);
        setErrorGeneral("");
        limpiarCamposTraslado();
    };

    // Enfocar automáticamente el campo de entrada al cargar la página
    useEffect(() => {
        if (inputRef.current) {
            inputRef.current.focus();
        }
    }, []);

    // Cargar clientes disponibles cuando estamos en modo traslado
    useEffect(() => {
        if (config.esAbastecer) return;
        let cancelado = false;

        const cargarClientes = async () => {
            setCargandoClientes(true);
            try {
                const { data } = await axios.get('/api/clientes');
                if (!cancelado) {
                    setClientes(Array.isArray(data) ? data : []);
                }
            } catch (error) {
                console.warn('No se pudieron cargar los clientes:', error);
            } finally {
                if (!cancelado) setCargandoClientes(false);
            }
        };

        cargarClientes();
        return () => {
            cancelado = true;
        };
    }, [config.esAbastecer]);

    const obtenerProductoPorCodigo = useCallback(async (codigo) => {
        const normalizado = normalizarCodigo(codigo);
        if (!normalizado) return null;

        const encontradoEnCache = productosPorCodigo.get(normalizado);
        if (encontradoEnCache) {
            return encontradoEnCache;
        }

        if (!productosCargados) {
            const catalogo = await asegurarProductos();
            return catalogo.find(
                (producto) => normalizarCodigo(producto?.codigo_de_barras) === normalizado
            ) || null;
        }

        return null;
    }, [asegurarProductos, productosCargados, productosPorCodigo]);

    // Buscar producto por código
    const buscarProducto = async (codigoIngresado) => {
        const codigo = normalizarCodigo(codigoIngresado);
        if (!codigo) return;

        const ahora = Date.now();
        if (
            ultimaBusquedaRef.current.codigo === codigo &&
            ahora - ultimaBusquedaRef.current.ts < 500
        ) {
            return;
        }
        ultimaBusquedaRef.current = { codigo, ts: ahora };

        setCargandoProducto(true);
        try {
            const encontrado = await obtenerProductoPorCodigo(codigo);

            if (encontrado) {
                agregarProductoALista(encontrado, 1);
                setCodigoManual("");
            } else {
                alert("Producto no encontrado");
                setCodigoManual("");
            }
        } catch (error) {
            console.error("Error al buscar producto:", error);
            alert("Error al buscar el producto");
        } finally {
            setCargandoProducto(false);
            if (inputRef.current) {
                inputRef.current.focus();
            }
        }
    };

    // Agregar unidades de un producto a la lista (o sumar si ya existe)
    const agregarProductoALista = (encontrado, unidades) => {
        const codigoProducto = normalizarCodigo(encontrado.codigo_de_barras);

        setProductos((prev) => {
            const existe = prev.some(
                (p) => normalizarCodigo(p.codigo_de_barras) === codigoProducto
            );
            if (existe) {
                return prev.map((p) =>
                    normalizarCodigo(p.codigo_de_barras) === codigoProducto
                        ? { ...p, cantidad: p.cantidad + unidades }
                        : p
                );
            }
            return [...prev, { ...encontrado, cantidad: unidades }];
        });

        setCodigoFlash(codigoProducto);
        if (flashTimeoutRef.current) {
            clearTimeout(flashTimeoutRef.current);
        }
        flashTimeoutRef.current = setTimeout(() => setCodigoFlash(null), 1200);

        setTimeout(() => {
            const fila = document.querySelector(
                `[data-codigo-barras="${CSS.escape(codigoProducto)}"]`
            );
            fila?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        }, 50);
    };

    // Manejar cambio en el campo de código
    const handleCodigoChange = (e) => {
        const codigo = normalizarCodigo(e.target.value);
        setCodigoManual(codigo);

        if (codigo.length === 13) {
            buscarProducto(codigo);
        }
    };

    // Manejar envío manual del formulario
    const handleManualSubmit = (e) => {
        e.preventDefault();
        const codigo = normalizarCodigo(codigoManual);
        if (codigo) {
            buscarProducto(codigo);
        }
    };

    // Manejar selección de productos
    const toggleSeleccionProducto = (codigoBarras) => {
        const nuevasSelecciones = new Set(productosSeleccionados);
        if (nuevasSelecciones.has(codigoBarras)) {
            nuevasSelecciones.delete(codigoBarras);
        } else {
            nuevasSelecciones.add(codigoBarras);
        }
        setProductosSeleccionados(nuevasSelecciones);
    };

    // Seleccionar todos o ninguno
    const toggleSeleccionarTodos = () => {
        if (productosSeleccionados.size === productos.length) {
            setProductosSeleccionados(new Set());
        } else {
            setProductosSeleccionados(new Set(productos.map(p => p.codigo_de_barras)));
        }
    };

    // Procesar productos seleccionados según el modo de la página
    const ejecutarAccion = async () => {
        if (productosSeleccionados.size === 0) {
            alert("No hay productos seleccionados");
            return;
        }

        const seleccionados = productos.filter(p => productosSeleccionados.has(p.codigo_de_barras));

        // Validación previa: advertir ANTES de confirmar si algún producto no tiene stock suficiente
        const sinStock = seleccionados.filter(p => p.cantidad > p.stock);
        if (sinStock.length > 0) {
            setProductosSinStock(sinStock);
            return;
        }

        if (!window.confirm(config.confirmacion(productosSeleccionados.size))) return;

        setDescontandoStock(true);
        setErrorGeneral("");

        // Dividir en lotes: cada petición procesa pocos productos y termina rápido,
        // evitando que la conexión se corte y se muestre error aunque todo se procese
        const lotes = [];
        for (let i = 0; i < seleccionados.length; i += TAMANO_LOTE_ACCION) {
            lotes.push(seleccionados.slice(i, i + TAMANO_LOTE_ACCION));
        }

        const exitososAcumulados = [];
        const erroresAcumulados = [];

        for (let i = 0; i < lotes.length; i++) {
            setProgresoLote({ actual: i + 1, total: lotes.length });

            try {
                const response = await axios.put(
                    config.api,
                    { productos: lotes[i].map(p => ({ id: p._id, cantidad: p.cantidad })) },
                    { timeout: TIMEOUT_ACCION_MONTO_MS }
                );

                const data = response.data ?? {};
                exitososAcumulados.push(...(Array.isArray(data.exitosos) ? data.exitosos : []));
                erroresAcumulados.push(...(Array.isArray(data.errores) ? data.errores : []));
            } catch (errorLote) {
                // Un lote puede fallar sin bloquear a los demás; se acumula para el resumen
                console.error(`Error al procesar el lote ${i + 1} de ${lotes.length}:`, errorLote);
                const data = errorLote?.response?.data;
                const huboRespuestaDetallada =
                    Array.isArray(data?.exitosos) || Array.isArray(data?.errores);

                exitososAcumulados.push(...(Array.isArray(data?.exitosos) ? data.exitosos : []));
                erroresAcumulados.push(...(Array.isArray(data?.errores) ? data.errores : []));

                if (!huboRespuestaDetallada) {
                    const mensajeErrorLote = extraerMensajeError(errorLote);
                    lotes[i].forEach((p) =>
                        erroresAcumulados.push({ id: p._id, nombre: p.nombre, error: mensajeErrorLote })
                    );
                }
            }
        }

        setProgresoLote(null);

        if (exitososAcumulados.length > 0) {
            const productosActualizados = exitososAcumulados.map((item) => (
                config.esAbastecer
                    ? {
                        _id: item.id,
                        stock: item.stockBodegaActual,
                        stock_tienda: item.stockTiendaActual,
                    }
                    : {
                        _id: item.id,
                        stock: item.stockActual,
                    }
            ));
            actualizarProductosEnCache(productosActualizados);
        }

        await registrarMovimiento(exitososAcumulados);

        setResultadosDescuento({
            exitosos: exitososAcumulados,
            errores: erroresAcumulados,
            totalProcesados: seleccionados.length,
            totalExitosos: exitososAcumulados.length,
            totalErrores: erroresAcumulados.length,
        });

        if (erroresAcumulados.length > 0) {
            setErrorGeneral("Algunos productos no se pudieron procesar. Revisa el detalle antes de repetir la operación.");
        }

        setMostrarResultados(true);
        setDescontandoStock(false);
    };

    // Eliminar producto de la lista
    const eliminarProducto = (codigoBarras) => {
        setProductos(productos.filter(p => p.codigo_de_barras !== codigoBarras));
        const nuevasSelecciones = new Set(productosSeleccionados);
        nuevasSelecciones.delete(codigoBarras);
        setProductosSeleccionados(nuevasSelecciones);
    };

    // Guardar en el historial un registro del movimiento que salió de bodega
    const registrarMovimiento = async (productosExitosos) => {
        if (!productosExitosos || productosExitosos.length === 0) return;

        try {
            const mayoristaPorId = new Map(
                productos
                    .filter(p => p._id)
                    .map(p => [String(p._id), p.mayorista])
            );
            const tipoPorId = new Map(
                productos
                    .filter(p => p._id)
                    .map(p => [String(p._id), p.tipo_de_joya])
            );

            await axios.post('/api/movimientosBodega', {
                tipo: modo,
                destino: tituloPDF.trim(),
                paraTienda: !config.esAbastecer && paraTienda,
                cliente: !config.esAbastecer && !paraTienda && clienteId ? clienteId : null,
                productos: productosExitosos.map((item) => ({
                    id: item.id,
                    nombre: item.nombre,
                    codigo_de_barras: item.codigo_de_barras,
                    tipo_de_joya: tipoPorId.get(String(item.id)) || '',
                    cantidad: item.cantidadDescontada ?? item.cantidadTransferida,
                    mayorista: mayoristaPorId.get(String(item.id)),
                })),
            });
        } catch (error) {
            console.warn('No se pudo registrar el movimiento en el historial:', error);
        }
    };

    // Generar código de barras
    const generarCodigoDeBarras = (codigo) => {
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

    // Exportar a PDF
    const exportarPDF = () => {
        const doc = new jsPDF();

        // Título principal
        doc.setFontSize(16);
        doc.setFont("helvetica", "bold");
        doc.text(config.tituloPDF, 10, 15);

        let y = 25;

        // Título personalizado si existe
        if (tituloPDF.trim()) {
            doc.setFontSize(14);
            doc.setFont("helvetica", "normal");
            doc.text(`Destino: ${tituloPDF.trim()}`, 10, y);
            y += 10;
        }

        // Fecha actual
        doc.setFontSize(10);
        doc.setTextColor(100);
        const fechaActual = new Date().toLocaleDateString('es-ES');
        doc.text(`Fecha: ${fechaActual}`, 10, y);
        y += 10;

        // Separador
        doc.setDrawColor(200);
        doc.line(10, y, 200, y);
        y += 10;

        // Encabezados de la tabla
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

        // Productos
        productos.forEach((producto) => {
            doc.text(String(producto.cantidad), 10, y);
            doc.text(producto.nombre, 30, y);
            doc.text(`$${producto.mayorista}`, 95, y);

            const codigoBarras = generarCodigoDeBarras(producto.codigo_de_barras);
            if (codigoBarras) {
                doc.addImage(codigoBarras, "PNG", 155, y - 5, 30, 15);
            }

            y += 15;

            // Nueva página si es necesario
            if (y > 270) {
                doc.addPage();
                y = 20;
            }
        });

        // Total de productos
        y += 10;
        doc.setFont("helvetica", "bold");
        doc.text(`Total de productos: ${productos.length}`, 10, y);
        doc.text(`Total de unidades: ${productos.reduce((total, p) => total + p.cantidad, 0)}`, 10, y + 10);

        // Nombre del archivo con título si existe
        const nombreArchivo = tituloPDF.trim()
            ? `productos_${tituloPDF.trim().replace(/[^a-zA-Z0-9]/g, '_')}.pdf`
            : "detalle_productos.pdf";

        doc.save(nombreArchivo);
    };

    return (
        <div className="p-6 bg-gray-100 min-h-screen">
            <h1 className="text-3xl font-bold mb-6 text-center text-gray-800">
                {config.titulo}
            </h1>
            <p className="mb-6 text-center text-sm text-gray-600">
                {config.subtitulo}
            </p>

            {/* Campo para destino / cliente */}
            <div className="mb-4 flex justify-center">
                <div className="w-full max-w-md space-y-3">
                    {!config.esAbastecer && (
                        <div>
                            <div className="flex items-center justify-between mb-1.5">
                                <label
                                    htmlFor="select-cliente-traslado"
                                    className="block text-sm font-medium text-gray-700"
                                >
                                    Cliente (destino de los productos)
                                </label>
                                <Link
                                    href="/clientes"
                                    className="text-xs font-medium text-blue-600 hover:text-blue-800 underline"
                                >
                                    Administrar clientes
                                </Link>
                            </div>
                            <select
                                id="select-cliente-traslado"
                                value={clienteId}
                                onChange={(e) => handleClienteChange(e.target.value)}
                                disabled={cargandoClientes}
                                className="w-full p-3 border border-gray-300 bg-white rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
                            >
                                <option value="">
                                    {cargandoClientes
                                        ? 'Cargando clientes...'
                                        : '-- Sin cliente (destino manual) --'}
                                </option>
                                {clientes.map((c) => (
                                    <option key={c._id} value={c._id}>
                                        {c.nombre}{c.rut ? ` (${c.rut})` : ''}
                                    </option>
                                ))}
                            </select>
                        </div>
                    )}
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                            Título del PDF (Destino de los productos)
                        </label>
                        <input
                            type="text"
                            value={tituloPDF}
                            onChange={(e) => setTituloPDF(e.target.value)}
                            placeholder="Ej: Cliente Juan Pérez, Sucursal Norte, etc."
                            className="w-full p-3 border border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
                        />
                    </div>
                    {!config.esAbastecer && (
                        <label
                            className={`flex items-start gap-3 p-3 rounded-md border cursor-pointer transition-colors ${
                                paraTienda
                                    ? 'bg-teal-50 border-teal-300'
                                    : 'bg-white border-gray-300 hover:bg-gray-50'
                            }`}
                        >
                            <input
                                type="checkbox"
                                checked={paraTienda}
                                onChange={(e) => handleToggleParaTienda(e.target.checked)}
                                className="mt-0.5 h-4 w-4 rounded border-gray-300 accent-teal-600 cursor-pointer"
                            />
                            <div className="text-sm">
                                <span className="font-semibold text-gray-800 block">
                                    Para tienda (registrar en Productos a Tienda)
                                </span>
                                <span className="text-xs text-gray-600">
                                    Registra la salida en la planilla de ingresos a tienda sin modificar el stock de tienda.
                                </span>
                            </div>
                        </label>
                    )}
                </div>
            </div>

            {/* Formulario de búsqueda */}
            <form onSubmit={handleManualSubmit} className="mb-4 flex justify-center gap-2">
                <input
                    type="text"
                    value={codigoManual}
                    onChange={handleCodigoChange}
                    placeholder="Escanear o ingresar código de barras"
                    className="p-2 border rounded-md shadow-sm"
                    ref={inputRef}
                    disabled={cargandoProducto}
                />
                <button
                    type="submit"
                    className={`px-4 py-2 text-white rounded-md transition flex items-center justify-center min-w-[150px] ${
                        cargandoProducto ? 'bg-gray-400' : 'bg-green-500 hover:bg-green-700'
                    }`}
                    disabled={cargandoProducto}
                >
                    {cargandoProducto ? (
                        <>
                            <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                            </svg>
                            Buscando...
                        </>
                    ) : (
                        'Buscar Producto'
                    )}
                </button>
            </form>

            {/* Modal de advertencia por stock insuficiente (antes de confirmar) */}
            {productosSinStock.length > 0 && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                    <div className="bg-white p-6 rounded-lg shadow-lg max-w-lg w-full max-h-96 overflow-y-auto">
                        <h3 className="text-lg font-bold text-red-600 mb-2">
                            Stock insuficiente
                        </h3>
                        <p className="text-sm text-gray-600 mb-4">
                            Los siguientes productos no tienen suficiente stock en bodega para la cantidad
                            solicitada. Ajusta la cantidad en la tabla o elimínalos de la lista antes de continuar.
                            No se descontó nada todavía.
                        </p>
                        <div className="space-y-2 mb-4">
                            {productosSinStock.map((p) => (
                                <div
                                    key={p._id}
                                    className="p-3 rounded bg-red-50 border border-red-200 text-sm text-gray-800"
                                >
                                    <span className="font-semibold">{p.nombre}</span>
                                    <span className="block text-red-700">
                                        Solicitado: <b>{p.cantidad}</b> | Disponible en bodega: <b>{p.stock}</b>
                                    </span>
                                </div>
                            ))}
                        </div>
                        <div className="flex justify-end">
                            <button
                                onClick={() => setProductosSinStock([])}
                                className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
                            >
                                Entendido
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal de resultados del descuento */}
            {mostrarResultados && (() => {
                const listaExitosos = resultadosDescuento.exitosos || [];
                const listaErrores = resultadosDescuento.errores || [];
                const totalProcesados = resultadosDescuento.totalProcesados ?? (listaExitosos.length + listaErrores.length);
                const totalExitosos = resultadosDescuento.totalExitosos ?? listaExitosos.length;
                const totalErrores = resultadosDescuento.totalErrores ?? listaErrores.length;

                return (
                    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                        <div className="bg-white p-6 rounded-lg shadow-lg max-w-2xl w-full max-h-96 overflow-y-auto">
                            <h3 className="text-lg font-medium mb-4">{config.tituloResultados}</h3>

                            {errorGeneral && (
                                <div className="mb-4 p-3 rounded bg-red-100 border border-red-300 text-red-800 text-sm font-medium">
                                    {errorGeneral}
                                </div>
                            )}

                            <div className="mb-4">
                                <p className="text-sm text-gray-600">
                                    Total procesados: {totalProcesados} |
                                    Exitosos: {totalExitosos} |
                                    Errores: {totalErrores}
                                </p>
                            </div>

                            {listaExitosos.length > 0 && (
                                <div className="mb-4">
                                    <h4 className="font-medium text-green-600 mb-2">{config.exitososTitulo}</h4>
                                    <div className="space-y-1">
                                        {listaExitosos.map((item, index) => (
                                            <p key={index} className="text-sm text-green-700">
                                                {config.esAbastecer
                                                    ? `${item.nombre}: +${item.cantidadTransferida} tienda (Bodega: ${item.stockBodegaAnterior} → ${item.stockBodegaActual} | Tienda: ${item.stockTiendaAnterior} → ${item.stockTiendaActual})`
                                                    : `${item.nombre}: -${item.cantidadDescontada} bodega (Stock: ${item.stockAnterior} → ${item.stockActual})`}
                                            </p>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {listaErrores.length > 0 && (
                                <div className="mb-4">
                                    <h4 className="font-medium text-red-600 mb-2">Errores:</h4>
                                    <div className="space-y-1">
                                        {listaErrores.map((error, index) => (
                                            <p key={index} className="text-sm text-red-700">
                                                {error.nombre || error.id}: {formatearValor(error.error) || 'Error desconocido'}
                                            </p>
                                        ))}
                                    </div>
                                </div>
                            )}

                            <div className="flex justify-end">
                                <button
                                    onClick={cerrarResultadosYResetearVista}
                                    className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
                                >
                                    OK
                                </button>
                            </div>
                        </div>
                    </div>
                );
            })()}

            {/* Botones de acción */}
            <div className="flex justify-center gap-4 mb-6">
                <button
                    onClick={exportarPDF}
                    disabled={productos.length === 0}
                    className={`px-6 py-2 text-white font-semibold rounded-lg shadow-md transition ${
                        productos.length === 0 ? 'bg-gray-400 cursor-not-allowed' : 'bg-blue-500 hover:bg-blue-700'
                    }`}
                >
                    Exportar a PDF
                </button>

                <button
                    onClick={ejecutarAccion}
                    disabled={productosSeleccionados.size === 0 || descontandoStock}
                    className={`px-6 py-2 text-white font-semibold rounded-lg shadow-md transition flex items-center justify-center min-w-[200px] ${
                        productosSeleccionados.size === 0 || descontandoStock
                            ? 'bg-gray-400 cursor-not-allowed'
                            : config.colorAccion
                    }`}
                >
                    {descontandoStock ? (
                        <>
                            <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                            </svg>
                            {progresoLote
                                ? `${config.cargandoAccion.replace('...', '...')} (lote ${progresoLote.actual} de ${progresoLote.total})`
                                : config.cargandoAccion}
                        </>
                    ) : (
                        `${config.etiquetaAccion} (${productosSeleccionados.size})`
                    )}
                </button>
            </div>

            {/* Tabla de productos */}
            {productos.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                    {cargandoProducto ? (
                        <div className="inline-flex items-center">
                            <svg className="animate-spin h-5 w-5 mr-3 text-blue-500" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                            </svg>
                            Buscando producto...
                        </div>
                    ) : (
                        "No hay productos agregados"
                    )}
                </div>
            ) : (
                <div className="overflow-x-auto">
                    <div className="mb-4 flex items-center gap-4">
                        <button
                            onClick={toggleSeleccionarTodos}
                            className="px-4 py-2 bg-gray-500 text-white rounded hover:bg-gray-600 transition"
                        >
                            {productosSeleccionados.size === productos.length ? 'Deseleccionar Todos' : 'Seleccionar Todos'}
                        </button>
                        <span className="text-sm text-gray-600">
                            {productosSeleccionados.size} de {productos.length} productos seleccionados
                        </span>
                    </div>

                    <table className="min-w-full bg-white shadow-md rounded-lg">
                        <thead>
                            <tr className="bg-gray-200 text-gray-600 uppercase text-sm leading-normal">
                                <th className="py-3 px-6 text-left">Seleccionar</th>
                                <th className="py-3 px-6 text-left">Cantidad</th>
                                {!config.esAbastecer && (
                                    <>
                                        <th className="py-3 px-6 text-left">Stock Bodega</th>
                                        <th className="py-3 px-6 text-left">Restante</th>
                                    </>
                                )}
                                <th className="py-3 px-6 text-left">Nombre</th>
                                <th className="py-3 px-6 text-left">Precio Bodega</th>
                                <th className="py-3 px-6 text-left">Precio por Mayor</th>
                                <th className="py-3 px-6 text-left">Código de Barras</th>
                                <th className="py-3 px-6 text-left">Acciones</th>
                            </tr>
                        </thead>
                        <tbody className="text-gray-700 text-sm">
                            {productos.map((producto, index) => (
                                <tr
                                    key={index}
                                    data-codigo-barras={producto.codigo_de_barras}
                                    className={`border-b border-gray-200 hover:bg-gray-100 ${
                                        codigoFlash === normalizarCodigo(producto.codigo_de_barras)
                                            ? 'animate-pulse bg-yellow-100'
                                            : productosSeleccionados.has(producto.codigo_de_barras)
                                                ? 'bg-blue-50'
                                                : ''
                                    }`}
                                >
                                    <td className="py-3 px-6">
                                        <input
                                            type="checkbox"
                                            checked={productosSeleccionados.has(producto.codigo_de_barras)}
                                            onChange={() => toggleSeleccionProducto(producto.codigo_de_barras)}
                                            className="w-4 h-4 text-blue-600 bg-gray-100 border-gray-300 rounded focus:ring-blue-500"
                                        />
                                    </td>
                                    <td className="py-3 px-6">
                                        <input
                                            type="number"
                                            min="1"
                                            max={producto.stock}
                                            value={producto.cantidad}
                                            onChange={(e) => {
                                                const newCantidad = Math.max(1, Math.min(producto.stock, parseInt(e.target.value) || 1));
                                                setProductos(productos.map(p =>
                                                    p.codigo_de_barras === producto.codigo_de_barras
                                                        ? { ...p, cantidad: newCantidad }
                                                        : p
                                                ));
                                            }}
                                            className="w-16 p-1 border rounded"
                                        />
                                    </td>
                                    {!config.esAbastecer && (
                                        <>
                                            <td className="py-3 px-6">{producto.stock}</td>
                                            <td className={`py-3 px-6 ${
                                                producto.stock - producto.cantidad < 0
                                                    ? 'font-semibold text-red-600'
                                                    : ''
                                            }`}>
                                                {producto.stock - producto.cantidad}
                                            </td>
                                        </>
                                    )}
                                    <td className="py-3 px-6">{producto.nombre}</td>
                                    <td className="py-3 px-6">${producto.preferentes}</td>
                                    <td className="py-3 px-6">${producto.mayorista}</td>
                                    <td className="py-3 px-6">
                                        {producto.codigo_de_barras && (
                                            <img
                                                src={generarCodigoDeBarras(producto.codigo_de_barras)}
                                                alt="Código de Barras"
                                                className="w-24 h-12 object-cover"
                                            />
                                        )}
                                    </td>
                                    <td className="py-3 px-6">
                                        <button
                                            onClick={() => eliminarProducto(producto.codigo_de_barras)}
                                            className="px-3 py-1 bg-red-500 text-white rounded text-xs hover:bg-red-600 transition"
                                        >
                                            Eliminar
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}

export default function MovimientoBodega({ modo }) {
    return <MovimientoBodegaContent modo={modo} />;
}
