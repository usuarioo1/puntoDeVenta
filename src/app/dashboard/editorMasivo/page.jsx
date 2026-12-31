'use client';
import { useState } from 'react';
import axios from 'axios';
import { dashboardProductEndpoints as apiRoutes } from '@/endpoints/api';

export default function EditorMasivo() {
    const [productos, setProductos] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [ruta, setRuta] = useState('');
    const [porcentajeMasivo, setPorcentajeMasivo] = useState('');
    const [porcentajesUnitarios, setPorcentajesUnitarios] = useState({});
    const [preciosEditados, setPreciosEditados] = useState({});
    const [guardadoExitoso, setGuardadoExitoso] = useState({});

    const fetchProductos = async (selectedRoute) => {
        setLoading(true);
        setError('');
        try {
            const { data } = await axios.get(selectedRoute);
            setProductos(data?.info || []);
        } catch (err) {
            setError(err.response?.data?.message || err.message || 'Error al obtener productos');
        } finally {
            setLoading(false);
        }
    };

    const handleSubirPreciosMasivo = async () => {
        if (!porcentajeMasivo || isNaN(Number(porcentajeMasivo)) || !ruta) return;
        const factor = 1 + Number(porcentajeMasivo) / 100;
        const nuevosProductos = productos.map((p) => ({ ...p, precio: +(p.precio * factor).toFixed(2) }));
        const anteriores = productos;
        setProductos(nuevosProductos);
        setError('');
        try {
            for (const producto of nuevosProductos) {
                await axios.put(`${apiRoutes[ruta]}/${producto._id}`, { precio: producto.precio });
            }
        } catch (err) {
            setProductos(anteriores);
            setError(err.response?.data?.message || err.message || 'Error al actualizar precios masivamente');
        }
    };

    const handleBajarPreciosMasivo = async () => {
        if (!porcentajeMasivo || isNaN(Number(porcentajeMasivo)) || !ruta) return;
        const factor = 1 - Number(porcentajeMasivo) / 100;
        const nuevosProductos = productos.map((p) => ({ ...p, precio: +(p.precio * factor).toFixed(2) }));
        const anteriores = productos;
        setProductos(nuevosProductos);
        setError('');
        try {
            for (const producto of nuevosProductos) {
                await axios.put(`${apiRoutes[ruta]}/${producto._id}`, { precio: producto.precio });
            }
        } catch (err) {
            setProductos(anteriores);
            setError(err.response?.data?.message || err.message || 'Error al actualizar precios masivamente');
        }
    };

    const handleSubirPrecioUnitario = async (id) => {
        const porcentaje = porcentajesUnitarios[id];
        if (!porcentaje || isNaN(Number(porcentaje)) || !ruta) return;
        const factor = 1 + Number(porcentaje) / 100;
        const anteriores = productos;
        const nuevosProductos = productos.map((p) =>
            p._id === id ? { ...p, precio: +(p.precio * factor).toFixed(2) } : p
        );
        setProductos(nuevosProductos);
        setPorcentajesUnitarios((prev) => ({ ...prev, [id]: '' }));
        setError('');
        try {
            const productoActualizado = nuevosProductos.find((p) => p._id === id);
            await axios.put(`${apiRoutes[ruta]}/${id}`, { precio: productoActualizado.precio });
        } catch (err) {
            setProductos(anteriores);
            setError(err.response?.data?.message || err.message || 'Error al subir precio');
        }
    };

    const handleBajarPrecioUnitario = async (id) => {
        const porcentaje = porcentajesUnitarios[id];
        if (!porcentaje || isNaN(Number(porcentaje)) || !ruta) return;
        const factor = 1 - Number(porcentaje) / 100;
        const anteriores = productos;
        const nuevosProductos = productos.map((p) =>
            p._id === id ? { ...p, precio: +(p.precio * factor).toFixed(2) } : p
        );
        setProductos(nuevosProductos);
        setPorcentajesUnitarios((prev) => ({ ...prev, [id]: '' }));
        setError('');
        try {
            const productoActualizado = nuevosProductos.find((p) => p._id === id);
            await axios.put(`${apiRoutes[ruta]}/${id}`, { precio: productoActualizado.precio });
        } catch (err) {
            setProductos(anteriores);
            setError(err.response?.data?.message || err.message || 'Error al bajar precio');
        }
    };

    const handleGuardarPrecio = async (producto) => {
        const nuevoPrecio = Number(preciosEditados[producto._id]);
        if (isNaN(nuevoPrecio) || nuevoPrecio < 0 || !ruta) return;
        setError('');
        try {
            await axios.put(`${apiRoutes[ruta]}/${producto._id}`, { precio: nuevoPrecio });
            setProductos((prev) =>
                prev.map((p) => (p._id === producto._id ? { ...p, precio: nuevoPrecio } : p))
            );
            setGuardadoExitoso((prev) => ({ ...prev, [producto._id]: true }));
            setTimeout(() => {
                setGuardadoExitoso((prev) => ({ ...prev, [producto._id]: false }));
            }, 1200);
        } catch (err) {
            setError(err.response?.data?.message || err.message || 'Error al guardar el precio');
        }
    };

    const handleShowProducts = () => {
        if (ruta) {
            fetchProductos(apiRoutes[ruta]);
        } else {
            setError('Por favor, selecciona una categoría.');
        }
    };

    return (
        <div className="min-h-screen flex flex-col items-center justify-center bg-gray-100 p-4">
            <div className="flex flex-wrap items-center gap-2 mb-4">
                <input
                    type="number"
                    placeholder="% cambio masivo"
                    value={porcentajeMasivo}
                    onChange={(e) => setPorcentajeMasivo(e.target.value)}
                    className="p-2 border border-gray-300 rounded-lg w-40"
                />
                <button
                    onClick={handleSubirPreciosMasivo}
                    className="p-2 bg-green-500 text-white rounded-lg"
                >
                    Subir precios masivo
                </button>
                <button
                    onClick={handleBajarPreciosMasivo}
                    className="p-2 bg-red-500 text-white rounded-lg"
                >
                    Bajar precios masivo
                </button>
            </div>
            <select
                value={ruta}
                onChange={(e) => setRuta(e.target.value)}
                required
                className="mb-4 p-2 border border-gray-300 rounded-lg"
            >
                <option value="">Seleccionar categoría</option>
                <option value="anillos">Ofertas</option>
                <option value="aros">Aros</option>
                <option value="colgantes">Colgantes</option>
                <option value="collares">Collares</option>
                <option value="conjuntos">Conjuntos</option>
                <option value="figuras">Figuras</option>
                <option value="pulseras">Pulseras</option>
                <option value="cadenas">Cadenas</option>
                <option value="accesorios">Accesorios</option>
            </select>
            <button
                onClick={handleShowProducts}
                className="p-2 bg-blue-500 text-white rounded-lg"
                disabled={loading}
            >
                {loading ? 'Cargando...' : 'Mostrar Productos'}
            </button>

            {error && <p className="text-red-500 mt-2">{error}</p>}
            {loading && <p className="mt-2">Cargando productos...</p>}

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-4 mt-4">
                {productos.map((producto) => (
                    <div key={producto._id} className="bg-white p-4 rounded-lg shadow-lg">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                            src={producto.img}
                            alt={producto.name}
                            className="h-32 w-full object-cover rounded-md"
                        />
                        <h3 className="text-lg font-bold">{producto.name}</h3>
                        <p>codigo: {producto.codigo}</p>
                        <div className="flex items-center gap-2 mt-2">
                            <input
                                type="number"
                                value={
                                    preciosEditados[producto._id] !== undefined
                                        ? preciosEditados[producto._id]
                                        : producto.precio
                                }
                                onChange={(e) => {
                                    const value = e.target.value;
                                    setPreciosEditados((prev) => ({ ...prev, [producto._id]: value }));
                                }}
                                className="p-1 border border-gray-400 rounded w-24 font-semibold"
                                min={0}
                                step={1}
                            />
                            <button
                                className={`p-1 rounded transition-all duration-300 flex items-center gap-1 ${
                                    guardadoExitoso[producto._id]
                                        ? 'bg-green-600 text-white scale-105'
                                        : 'bg-emerald-600 text-white hover:bg-emerald-700'
                                }`}
                                onClick={() => handleGuardarPrecio(producto)}
                                disabled={guardadoExitoso[producto._id]}
                            >
                                {guardadoExitoso[producto._id] ? 'Guardado' : 'Guardar'}
                            </button>
                        </div>
                        <p className="text-gray-700 mt-1">
                            Precio por mayor: $
                            {(preciosEditados[producto._id] !== undefined
                                ? preciosEditados[producto._id]
                                : producto.precio) /
                                1.5 >=
                            0
                                ? (
                                      (preciosEditados[producto._id] !== undefined
                                          ? preciosEditados[producto._id]
                                          : producto.precio) / 1.5
                                  ).toFixed(0)
                                : 0}
                        </p>
                        <div className="flex items-center gap-2 mt-2">
                            <input
                                type="number"
                                placeholder="% cambio"
                                value={porcentajesUnitarios[producto._id] || ''}
                                onChange={(e) =>
                                    setPorcentajesUnitarios((prev) => ({
                                        ...prev,
                                        [producto._id]: e.target.value,
                                    }))
                                }
                                className="p-1 border border-gray-300 rounded w-20"
                            />
                            <button
                                onClick={() => handleSubirPrecioUnitario(producto._id)}
                                className="p-1 bg-blue-500 text-white rounded"
                            >
                                Subir
                            </button>
                            <button
                                onClick={() => handleBajarPrecioUnitario(producto._id)}
                                className="p-1 bg-red-500 text-white rounded"
                            >
                                Bajar
                            </button>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}
