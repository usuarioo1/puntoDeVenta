const DATE_INPUT_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

export function formatLocalDateInput(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

export function parseLocalDateBoundary(dateStr, endOfDay = false) {
    if (!dateStr) return null;

    const match = DATE_INPUT_REGEX.exec(dateStr);
    if (!match) return null;

    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);

    const boundary = new Date(
        year,
        month - 1,
        day,
        endOfDay ? 23 : 0,
        endOfDay ? 59 : 0,
        endOfDay ? 59 : 0,
        endOfDay ? 999 : 0
    );

    if (
        boundary.getFullYear() !== year ||
        boundary.getMonth() !== month - 1 ||
        boundary.getDate() !== day
    ) {
        return null;
    }

    return boundary;
}

export function filterOrdenesByDate(ordenes, fechaInicio, fechaFin) {
    if (!fechaInicio && !fechaFin) return ordenes;

    const startBoundary = parseLocalDateBoundary(fechaInicio, false);
    const endBoundary = parseLocalDateBoundary(fechaFin, true);

    if (startBoundary && endBoundary && startBoundary > endBoundary) {
        return [];
    }

    return ordenes.filter((orden) => {
        const fechaOrden = new Date(orden.date);
        if (Number.isNaN(fechaOrden.getTime())) return false;
        if (startBoundary && fechaOrden < startBoundary) return false;
        if (endBoundary && fechaOrden > endBoundary) return false;
        return true;
    });
}

export function getPresetDateRange(preset, now = new Date()) {
    const year = now.getFullYear();
    const month = now.getMonth();
    const day = now.getDate();

    switch (preset) {
        case 'hoy': {
            const hoy = formatLocalDateInput(now);
            return { fechaInicio: hoy, fechaFin: hoy };
        }
        case 'ultimos7': {
            const inicio = new Date(year, month, day - 6);
            return {
                fechaInicio: formatLocalDateInput(inicio),
                fechaFin: formatLocalDateInput(now),
            };
        }
        case 'esteMes': {
            const inicio = new Date(year, month, 1);
            const fin = new Date(year, month + 1, 0);
            return {
                fechaInicio: formatLocalDateInput(inicio),
                fechaFin: formatLocalDateInput(fin),
            };
        }
        default:
            return { fechaInicio: '', fechaFin: '' };
    }
}
