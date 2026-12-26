import { NextResponse } from 'next/server';

async function authHeader(request) {
    return request.headers.get('authorization') || '';
}

export async function PATCH(request, { params }) {
    try {
        const { id } = await params;
        const body = await request.json();

        const res = await fetch(`${process.env.API_VENTAS}/productosPuntoDeVenta/movimientos/${id}/paraTienda`, {
            method: 'PATCH',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': await authHeader(request)
            },
            body: JSON.stringify({ paraTienda: Boolean(body?.paraTienda) }),
            cache: 'no-store'
        });

        const texto = await res.text();
        let data;
        try {
            data = JSON.parse(texto);
        } catch {
            data = {
                error: 'El backend respondió con un formato inesperado',
                detalles: texto?.slice(0, 300) || 'Respuesta vacía'
            };
        }
        return NextResponse.json(data, { status: res.status });
    } catch (error) {
        console.error('Error al actualizar el estado paraTienda del movimiento:', error);
        return NextResponse.json(
            { error: 'No se pudo actualizar el movimiento', detalles: error.message },
            { status: 500 }
        );
    }
}
