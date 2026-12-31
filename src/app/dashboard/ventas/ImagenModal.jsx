'use client';
import { useEffect } from 'react';

export default function ImagenModal({ imagen, onClose }) {
    const src = imagen?.src;
    const alt = imagen?.alt || 'Producto';

    useEffect(() => {
        if (!src) return;

        const handleKeyDown = (event) => {
            if (event.key === 'Escape') {
                onClose();
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [src, onClose]);

    if (!src) return null;

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
            onClick={onClose}
            role="dialog"
            aria-modal="true"
            aria-label={alt}
        >
            <div
                className="relative flex flex-col items-center max-w-[90vw] max-h-[90vh]"
                onClick={(event) => event.stopPropagation()}
            >
                <button
                    type="button"
                    onClick={onClose}
                    aria-label="Cerrar imagen"
                    className="absolute -top-3 -right-3 bg-white text-gray-800 hover:bg-gray-200 rounded-full w-9 h-9 flex items-center justify-center font-bold shadow-lg transition"
                >
                    ✕
                </button>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                    src={src}
                    alt={alt}
                    className="max-h-[85vh] max-w-[90vw] object-contain rounded-lg bg-white shadow-2xl"
                />
                {imagen?.alt && (
                    <p className="mt-3 text-white text-sm text-center max-w-[90vw]">
                        {imagen.alt}
                    </p>
                )}
            </div>
        </div>
    );
}
