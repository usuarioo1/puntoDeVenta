'use client';
import React, { useState, useEffect, useRef } from 'react';
import { useParams } from 'next/navigation';
import axios from 'axios';
import { dashboardEndpoints } from '@/endpoints/api';
import EtiquetaEnvio from '@/components/EtiquetaEnvio';
import { getVentaById } from '../apiVenta';
import ImagenModal from '../ImagenModal';
import {
    actualizarEstadoEnvio,
    clearLocalEnvio,
    readLocalEnvios,
    resolveEstadoEnvio,
    setLocalEnvio,
} from '../envioStatus';

export default function DetallesVenta() {
    const params = useParams();
    const ventaId = Array.isArray(params?.ventaId) ? params.ventaId[0] : params?.ventaId;

    const [venta, setVenta] = useState(null);
    const [loading, setLoading] = useState(true);
    const [localEnvios, setLocalEnvios] = useState({});
    const [updatingEnvio, setUpdatingEnvio] = useState(false);
    const [imagenAmpliada, setImagenAmpliada] = useState(null);
    const etiquetaRef = useRef();

    const handleImprimirEtiqueta = () => {
        if (!etiquetaRef.current) return;
        const printContents = etiquetaRef.current.innerHTML;
        const win = window.open('', '', 'height=600,width=400');
        win.document.write('<html><head><title>Etiqueta de Envío</title>');
        win.document.write('</head><body>');
        win.document.write(printContents);
        win.document.write('</body></html>');
        win.document.close();
        win.focus();
        win.print();
        win.close();
    };

    const [trackingCode, setTrackingCode] = useState('');
    const [emailSent, setEmailSent] = useState(false);
    const [customEmail, setCustomEmail] = useState('');
    const [shippingMethod, setShippingMethod] = useState('');

    useEffect(() => {
        setLocalEnvios(readLocalEnvios());

        const fetchVenta = async () => {
            setLoading(true);
            try {
                const data = await getVentaById(ventaId);
                if (data) {
                    setVenta(data);
                }
            } catch (error) {
                console.error('Error al obtener la venta:', error);
            } finally {
                setLoading(false);
            }
        };

        if (ventaId) {
            fetchVenta();
        } else {
            setLoading(false);
        }
    }, [ventaId]);

    const handleToggleEnvio = async (checked) => {
        if (!venta?._id) return;
        const previousVenta = venta;
        const key = String(venta._id);
        const hadLocalEntry = Object.prototype.hasOwnProperty.call(localEnvios, key);
        const previousLocalEntry = hadLocalEntry ? localEnvios[key] : null;
        const optimisticFechaEnvio = checked ? new Date().toISOString() : null;

        setUpdatingEnvio(true);
        setVenta((prev) => ({
            ...prev,
            enviado: checked,
            fechaEnvio: optimisticFechaEnvio,
        }));
        setLocalEnvios((prev) => ({
            ...prev,
            [key]: { enviado: checked, fechaEnvio: optimisticFechaEnvio },
        }));

        try {
            const result = await actualizarEstadoEnvio({ ordenId: venta._id, enviado: checked });
            setVenta((prev) => ({
                ...prev,
                enviado: result.enviado,
                fechaEnvio: result.fechaEnvio,
            }));
            setLocalEnvios(readLocalEnvios());
        } catch (error) {
            console.error('Error al actualizar el estado de envío:', error);
            alert('Hubo un error al actualizar el estado de envío');
            setVenta(previousVenta);
            if (hadLocalEntry) {
                setLocalEnvios(setLocalEnvio(venta._id, previousLocalEntry));
            } else {
                setLocalEnvios(clearLocalEnvio(venta._id));
            }
        } finally {
            setUpdatingEnvio(false);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (!trackingCode) {
            alert('Por favor, ingresa el código de seguimiento');
            return;
        }

        const emailToSend = customEmail || venta.email;

        const orderDetails = venta.cartItems.map((item) => ({
            ...item,
            precio: venta.total > 100000 ? Math.floor(item.precio / 1.5) : item.precio,
            precioOriginal: item.precio,
            esPrecioPorMayor: venta.total > 100000,
        }));

        const subtotal =
            venta.total > 100000
                ? venta.cartItems.reduce(
                      (sum, item) => sum + Math.floor(item.precio / 1.5) * item.quantity,
                      0
                  )
                : venta.total;

        try {
            await axios.post(dashboardEndpoints.tracking, {
                email: emailToSend,
                trackingCode,
                orderDetails,
                shippingMethod,
                subtotal,
                costoEnvio: venta.costoEnvio,
                total: subtotal + venta.costoEnvio,
                esPrecioPorMayor: venta.total > 100000,
            });

            setEmailSent(true);
            alert('Correo enviado con éxito');
        } catch (error) {
            console.error('Error al enviar el correo:', error);
            alert('Hubo un error al enviar el correo');
        }
    };

    if (loading) {
        return <div className="p-8 text-center text-gray-600">Cargando venta...</div>;
    }

    if (!venta) {
        return (
            <div className="p-8 text-center">
                <h2 className="text-xl font-semibold text-gray-700">Venta no encontrada</h2>
            </div>
        );
    }

    const estadoEnvio = resolveEstadoEnvio(venta, localEnvios);

    return (
        <div className="bg-white shadow-lg rounded-lg overflow-hidden w-11/12 md:w-9/12 m-auto mt-10 mb-20">
            <div className="w-full md:flex">
                <div className="w-full md:w-1/4 p-4 flex flex-col items-center border-r border-gray-200">
                    <div ref={etiquetaRef}>
                        <EtiquetaEnvio
                            venta={{
                                ...venta,
                                trackingCode,
                                shippingMethod,
                            }}
                        />
                    </div>
                    <button
                        onClick={handleImprimirEtiqueta}
                        className="mt-4 px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700"
                    >
                        Imprimir Etiqueta
                    </button>
                    {Array.isArray(venta.conFactura) && venta.conFactura.length > 0 && (
                        <div className="mt-6 w-full bg-yellow-50 border border-yellow-400 rounded p-4 text-sm">
                            <h3 className="font-bold text-yellow-800 mb-2">Datos para Factura</h3>
                            <div><strong>Razón Social:</strong> {venta.conFactura[0].razonSocial || '-'}</div>
                            <div><strong>RUT Empresa:</strong> {venta.conFactura[0].rutEmpresa || '-'}</div>
                            <div><strong>Dirección Empresa:</strong> {venta.conFactura[0].direccionEmpresa || '-'}</div>
                            <div><strong>Comuna Empresa:</strong> {venta.conFactura[0].comunaEmpresa || '-'}</div>
                            <div><strong>Giro Empresa:</strong> {venta.conFactura[0].giroEmpresa || '-'}</div>
                            <div><strong>Región Empresa:</strong> {venta.conFactura[0].regionEmpresa || '-'}</div>
                        </div>
                    )}
                </div>
                <div className="w-full md:w-3/4 p-4 md:pl-8 flex flex-col justify-start items-start">
                    <h2 className="text-gray-800 font-semibold text-3xl">Venta ID: {venta._id}</h2>

                    <div className="mt-3">
                        <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                            <input
                                type="checkbox"
                                checked={estadoEnvio.enviado}
                                disabled={updatingEnvio}
                                onChange={(e) => handleToggleEnvio(e.target.checked)}
                                className="h-5 w-5 accent-green-600 rounded cursor-pointer disabled:cursor-wait"
                            />
                            <span
                                className={`font-semibold ${
                                    estadoEnvio.enviado ? 'text-green-700' : 'text-gray-700'
                                }`}
                            >
                                {estadoEnvio.enviado
                                    ? 'Envío realizado'
                                    : 'Marcar envío como realizado'}
                            </span>
                        </label>
                        {estadoEnvio.enviado && estadoEnvio.fechaEnvio && (
                            <p className="text-sm text-green-600 ml-7">
                                Enviado: {new Date(estadoEnvio.fechaEnvio).toLocaleString()}
                            </p>
                        )}
                    </div>

                    <p className="text-gray-600 mt-2"><strong>Nombre:</strong> {venta.nombre}</p>
                    <p className="text-gray-600 mt-2"><strong>Email (original):</strong> {venta.email}</p>
                    <p className="text-gray-600 mt-2"><strong>Teléfono:</strong> {venta.telefono}</p>
                    <p className="text-gray-600 mt-2"><strong>Costo de envío:</strong> ${venta.costoEnvio.toFixed(0)}</p>
                    <p className="text-gray-600 mt-2"><strong>Total con envío:</strong> ${(venta.total + venta.costoEnvio).toFixed(0)}</p>
                    {venta.total > 100000 && (
                        <p className="text-gray-600 mt-2">
                            <strong>Total por mayor con envío:</strong>{' '}
                            <span className="text-green-600">
                                ${(venta.cartItems.reduce((sum, item) => sum + (item.precio / 1.5) * item.quantity, 0) + venta.costoEnvio).toFixed(0)}
                            </span>
                        </p>
                    )}
                    <p className="text-gray-600 mt-2"><strong>Fecha:</strong> {new Date(venta.date).toLocaleString()}</p>
                    <h4 className="font-semibold mt-2">Productos:</h4>
                    <ul className="list-disc list-inside">
                        {venta.cartItems.map((item) => {
                            const precioNormal = item.precio.toFixed(0);
                            const precioPorMayor = venta.total > 100000 ? (item.precio / 1.5).toFixed(0) : null;
                            return (
                                <li key={item._id} className="flex items-center gap-2 mb-2">
                                    {item.img && (
                                        <button
                                            type="button"
                                            onClick={() => setImagenAmpliada({ src: item.img, alt: item.name })}
                                            title="Ver imagen ampliada"
                                            className="shrink-0 cursor-zoom-in rounded hover:ring-2 hover:ring-blue-500 transition mr-2"
                                        >
                                            {/* eslint-disable-next-line @next/next/no-img-element */}
                                            <img src={item.img} alt={item.name} className="w-12 h-12 object-contain border rounded" />
                                        </button>
                                    )}
                                    <span>
                                        {item.name} - Cantidad: {item.quantity} -
                                        Precio: ${precioNormal} -
                                        codigo : {item.codigo}
                                        {precioPorMayor && (
                                            <span className="text-green-600 ml-2">
                                                (Por mayor: ${precioPorMayor})
                                            </span>
                                        )}
                                    </span>
                                </li>
                            );
                        })}
                    </ul>

                    <form onSubmit={handleSubmit} className="mt-4 w-full">
                        <div className="mb-4">
                            <label className="block text-gray-700">Correo electrónico (opcional):</label>
                            <input
                                type="email"
                                value={customEmail}
                                onChange={(e) => setCustomEmail(e.target.value)}
                                placeholder="Correo del cliente o deja vacío para usar el original"
                                className="mt-1 p-2 border border-gray-300 rounded-md w-full"
                            />
                        </div>
                        <div className="mb-4">
                            <label className="block text-gray-700">Código de seguimiento:</label>
                            <input
                                type="text"
                                value={trackingCode}
                                onChange={(e) => setTrackingCode(e.target.value)}
                                className="mt-1 p-2 border border-gray-300 rounded-md w-full"
                                required
                            />
                        </div>
                        <div className="mb-4">
                            <label className="block text-gray-700">Método de envío:</label>
                            <select
                                value={shippingMethod}
                                onChange={(e) => setShippingMethod(e.target.value)}
                                className="mt-1 p-2 border border-gray-300 rounded-md w-full"
                                required
                            >
                                <option value="">Seleccione un método</option>
                                <option value="chilexpress">Chilexpress</option>
                                <option value="starken">Starken</option>
                                <option value="otro">Otro</option>
                            </select>
                        </div>
                        <button
                            type="submit"
                            className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
                        >
                            Enviar código de seguimiento
                        </button>
                    </form>

                    {emailSent && <p className="mt-4 text-green-500">Correo enviado con éxito</p>}
                </div>
            </div>

            <ImagenModal
                imagen={imagenAmpliada}
                onClose={() => setImagenAmpliada(null)}
            />
        </div>
    );
}
