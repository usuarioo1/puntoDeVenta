import { NextResponse } from 'next/server';

async function authHeader(request) {
    return request.headers.get('authorization') || '';
}

export async function POST(request, { params }) {
    try {
        const { id } = await params;
        const cuerpo = await request.json();
        const res = await fetch(`${process.env.API_VENTAS}/ventas/${id}/comentarios`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': await authHeader(request)
            },
            body: JSON.stringify({ texto: cuerpo?.texto }),
        });
        const data = await res.json();
        return NextResponse.json(data, { status: res.status });
    } catch (error) {
        return NextResponse.json(
            { error: 'No se pudo agregar el comentario', detalles: error.message },
            { status: 500 }
        );
    }
}
