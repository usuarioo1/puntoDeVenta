import { NextResponse } from 'next/server';

async function authHeader(request) {
    return request.headers.get('authorization') || '';
}

export async function PATCH(request, { params }) {
    try {
        const { id } = await params;
        const cuerpo = await request.json();
        const res = await fetch(`${process.env.API_VENTAS}/ventas/${id}/revisada`, {
            method: 'PATCH',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': await authHeader(request)
            },
            body: JSON.stringify({ revisada: Boolean(cuerpo?.revisada) }),
        });
        const data = await res.json();
        return NextResponse.json(data, { status: res.status });
    } catch (error) {
        return NextResponse.json(
            { error: 'No se pudo actualizar el estado de revisión', detalles: error.message },
            { status: 500 }
        );
    }
}
