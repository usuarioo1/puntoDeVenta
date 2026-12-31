'use client';
import { useState } from 'react';
import axios from 'axios';
import { dashboardProductEndpoints as apiRoutes } from '@/endpoints/api';

export default function EditorFacil() {
    const [productos, setProductos] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [ruta, setRuta] = useState('');
    const [editandoId, setEditandoId] = useState(null);
    const [productoEditado, setProductoEditado] = useState({});

    const toOptionalNumber = (value) => {
        if (value === '' || value === null || value === undefined) return undefined;
        const parsedValue = Number(value);
        return Number.isNaN(parsedValue) ? undefined : parsedValue;
    };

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

    const handleCategoriaClick = (categoria) => {
        setRuta(categoria);
        fetchProductos(apiRoutes[categoria]);
        setEditandoId(null);
    };

    const handleEditarClick = (producto) => {
        setEditandoId(producto._id);
        setProductoEditado({
            ...producto,
            precio_por_mayor:
                producto.precio_por_mayor !== undefined && producto.precio_por_mayor !== null
                    ? producto.precio_por_mayor
                    : '',
        });
    };

    const handleCancelar = () => {
        setEditandoId(null);
        setProductoEditado({});
    };

    const handleChange = (e) => {
        setProductoEditado({
            ...productoEditado,
            [e.target.name]: e.target.value,
        });
    };

    const handleGuardar = async (id) => {
        setLoading(true);
        setError('');
        try {
            const payload = {
                ...productoEditado,
                precio: toOptionalNumber(productoEditado.precio),
                precio_por_mayor: toOptionalNumber(productoEditado.precio_por_mayor),
                stock: toOptionalNumber(productoEditado.stock),
            };

            const { data } = await axios.put(`${apiRoutes[ruta]}/${id}`, payload);
            const productoActualizado = data?.info || payload;

            setProductos((prevProductos) =>
                prevProductos.map((p) =>
                    p._id === id ? { ...p, ...productoActualizado } : p
                )
            );
            setEditandoId(null);
            setProductoEditado({});
            alert('Producto actualizado con éxito');
        } catch (err) {
            setError(err.response?.data?.message || err.message || 'Error al actualizar producto');
            alert('Error al actualizar el producto');
        } finally {
            setLoading(false);
        }
    };

    const categorias = [
        { key: 'anillos', label: 'Ofertas' },
        { key: 'aros', label: 'Aros' },
        { key: 'colgantes', label: 'Colgantes' },
        { key: 'collares', label: 'Collares' },
        { key: 'conjuntos', label: 'Conjuntos' },
        { key: 'figuras', label: 'Figuras' },
        { key: 'pulseras', label: 'Pulseras' },
        { key: 'cadenas', label: 'Cadenas' },
        { key: 'accesorios', label: 'Accesorios' },
    ];

    return (
        <div className="min-h-screen bg-gray-100 p-6">
            <h1 className="text-3xl font-bold text-center mb-6">Editor Fácil por item</h1>

            <div className="flex flex-wrap justify-center gap-3 mb-6">
                {categorias.map((cat) => (
                    <button
                        key={cat.key}
                        onClick={() => handleCategoriaClick(cat.key)}
                        className={`px-6 py-3 rounded-lg font-semibold transition-all ${
                            ruta === cat.key
                                ? 'bg-blue-600 text-white'
                                : 'bg-white text-blue-600 hover:bg-blue-100'
                        }`}
                    >
                        {cat.label}
                    </button>
                ))}
            </div>

            {error && <p className="text-red-500 text-center mb-4">{error}</p>}
            {loading && <p className="text-center">Cargando productos...</p>}

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
                {productos.map((producto) => (
                    <div key={producto._id} className="bg-white rounded-lg shadow-lg overflow-hidden">
                        {editandoId === producto._id ? (
                            <div className="p-4">
                                <h3 className="text-lg font-bold mb-3">Editando Producto</h3>

                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Nombre
                                </label>
                                <input
                                    type="text"
                                    name="name"
                                    value={productoEditado.name || ''}
                                    onChange={handleChange}
                                    className="w-full p-2 mb-3 border border-gray-300 rounded-lg"
                                />

                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Descripción
                                </label>
                                <textarea
                                    name="descripcion"
                                    value={productoEditado.descripcion || ''}
                                    onChange={handleChange}
                                    className="w-full p-2 mb-3 border border-gray-300 rounded-lg"
                                    rows="2"
                                />

                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Precio Detalle
                                </label>
                                <input
                                    type="number"
                                    name="precio"
                                    value={productoEditado.precio ?? ''}
                                    onChange={handleChange}
                                    className="w-full p-2 mb-3 border border-gray-300 rounded-lg"
                                />

                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Precio Mayor
                                </label>
                                <input
                                    type="number"
                                    name="precio_por_mayor"
                                    value={productoEditado.precio_por_mayor ?? ''}
                                    onChange={handleChange}
                                    className="w-full p-2 mb-3 border border-gray-300 rounded-lg"
                                />

                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Código
                                </label>
                                <input
                                    type="text"
                                    name="codigo"
                                    value={productoEditado.codigo || ''}
                                    onChange={handleChange}
                                    className="w-full p-2 mb-3 border border-gray-300 rounded-lg"
                                />

                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Stock
                                </label>
                                <input
                                    type="number"
                                    name="stock"
                                    value={productoEditado.stock ?? ''}
                                    onChange={handleChange}
                                    className="w-full p-2 mb-3 border border-gray-300 rounded-lg"
                                />

                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                    URL de Imagen
                                </label>
                                <input
                                    type="text"
                                    name="img"
                                    value={productoEditado.img || ''}
                                    onChange={handleChange}
                                    className="w-full p-2 mb-4 border border-gray-300 rounded-lg"
                                />

                                <div className="flex gap-2">
                                    <button
                                        onClick={() => handleGuardar(producto._id)}
                                        className="flex-1 bg-green-600 text-white py-2 rounded-lg hover:bg-green-700 transition"
                                        disabled={loading}
                                    >
                                        {loading ? 'Guardando...' : 'Guardar'}
                                    </button>
                                    <button
                                        onClick={handleCancelar}
                                        className="flex-1 bg-gray-500 text-white py-2 rounded-lg hover:bg-gray-600 transition"
                                    >
                                        Cancelar
                                    </button>
                                </div>
                            </div>
                        ) : (
                            <>
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                    src={producto.img}
                                    alt={producto.name}
                                    className="w-full h-48 object-cover"
                                />
                                <div className="p-4">
                                    <h3 className="text-lg font-bold mb-2">{producto.name}</h3>
                                    <p className="text-sm text-gray-600 mb-2">
                                        {producto.descripcion}
                                    </p>
                                    <p className="text-sm text-gray-500 mb-1">
                                        <span className="font-semibold">Código:</span> {producto.codigo}
                                    </p>
                                    <p className="text-sm text-gray-500 mb-1">
                                        <span className="font-semibold">Stock:</span> {producto.stock}
                                    </p>
                                    <div className="flex gap-4 mb-3">
                                        <div>
                                            <p className="text-xs text-gray-500">Precio Detalle</p>
                                            <p className="text-lg font-bold text-blue-600">
                                                ${producto.precio ? Number(producto.precio).toFixed(0) : '0'}
                                            </p>
                                        </div>
                                        <div>
                                            <p className="text-xs text-gray-500">Precio Mayor</p>
                                            <p className="text-lg font-bold text-green-600">
                                                ${producto.precio_por_mayor !== undefined && producto.precio_por_mayor !== null
                                                    ? Number(producto.precio_por_mayor).toFixed(0)
                                                    : '0'}
                                            </p>
                                        </div>
                                    </div>
                                    <button
                                        onClick={() => handleEditarClick(producto)}
                                        className="w-full bg-yellow-600 text-white py-2 rounded-lg hover:bg-yellow-700 transition"
                                    >
                                        Editar
                                    </button>
                                </div>
                            </>
                        )}
                    </div>
                ))}
            </div>

            {productos.length === 0 && !loading && ruta && (
                <p className="text-center text-gray-500 mt-8">
                    No se encontraron productos en esta categoría
                </p>
            )}

            {!ruta && (
                <p className="text-center text-gray-500 mt-8">
                    Selecciona una categoría para ver los productos
                </p>
            )}
        </div>
    );
}
