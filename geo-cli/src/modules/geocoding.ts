/* Геокодирование через OpenStreetMap */

export interface GeocodingResult {
    query: string;
    lat: number;
    lon: number;
    displayName: string;
    type: string;
    boundingBox: [number, number, number, number];
}

export async function geocode(query: string): Promise<GeocodingResult> {
    const url = new URL('https://nominatim.openstreetmap.org/search');
    url.searchParams.set('q', query);
    url.searchParams.set('format', 'json');
    url.searchParams.set('limit', '1');
    url.searchParams.set('addressdetails', '1');

    const response = await fetch(url.toString(), {
        headers: { 'User-Agent': 'mapgl-geo-cli/1.0 (educational project)' },
    });

    if (!response.ok) {
        throw new Error(`Nominatim HTTP ${response.status}: ${response.statusText}`);
    }

    const data = (await response.json()) as Array<{
        lat: string;
        lon: string;
        display_name: string;
        type: string;
        boundingbox: [string, string, string, string];
    }>;

    if (!data.length) {
        throw new Error(`Адрес не найден: "${query}"`);
    }

    const item = data[0];
    return {
        query,
        lat: parseFloat(item.lat),
        lon: parseFloat(item.lon),
        displayName: item.display_name,
        type: item.type,
        boundingBox: item.boundingbox.map(Number) as [number, number, number, number],
    };
}

export function formatGeocodingResult(result: GeocodingResult): string {
    return [
        `Запрос: ${result.query}`,
        `Координаты: ${result.lat.toFixed(6)}, ${result.lon.toFixed(6)}`,
        `Тип: ${result.type}`,
        `Адрес: ${result.displayName}`,
        `Bounding box: [${result.boundingBox.join(', ')}]`,
    ].join('\n');
}
