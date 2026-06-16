/* Построение изохрон через OpenStreetMap*/

export interface IsochroneResult {
    lat: number;
    lon: number;
    timeMinutes: number;
    mode: string;
    geojson: GeoJSON.FeatureCollection;
    areaSqKm: number;
}

const VALHALLA_URL = 'https://valhalla1.openstreetmap.de/isochrone';

export async function buildIsochrone(
    lat: number,
    lon: number,
    timeMinutes: number,
    mode: 'pedestrian' | 'bicycle' | 'auto' = 'pedestrian'
): Promise<IsochroneResult> {
    const body = {
        locations: [{ lat, lon }],
        costing: mode,
        contours: [{ time: timeMinutes, color: 'ff0000' }],
        polygons: true,
    };

    const response = await fetch(VALHALLA_URL, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'User-Agent': 'mapgl-geo-cli/1.0 (educational project)',
        },
        body: JSON.stringify(body),
    });

    if (!response.ok) {
        const text = await response.text();
        throw new Error(`Valhalla HTTP ${response.status}: ${text.slice(0, 200)}`);
    }

    const geojson = (await response.json()) as GeoJSON.FeatureCollection;

    if (!geojson.features?.length) {
        throw new Error('Изохрона не построена: пустой ответ');
    }

    const areaSqKm = estimatePolygonArea(geojson);

    return { lat, lon, timeMinutes, mode, geojson, areaSqKm };
}

/* Приблизительная площадь полигона в км^2 */
function estimatePolygonArea(geojson: GeoJSON.FeatureCollection): number {
    const feature = geojson.features.find((f) => f.geometry.type === 'Polygon');
    if (!feature || feature.geometry.type !== 'Polygon') return 0;

    const ring = feature.geometry.coordinates[0];
    let area = 0;
    const R = 6371;

    for (let i = 0; i < ring.length - 1; i++) {
        const [lon1, lat1] = ring[i];
        const [lon2, lat2] = ring[i + 1];
        area +=
            ((lon2 - lon1) * Math.PI) / 180 *
            (2 + Math.sin((lat1 * Math.PI) / 180) + Math.sin((lat2 * Math.PI) / 180));
    }
    return Math.abs((area * R * R) / 2);
}

export function formatIsochroneResult(result: IsochroneResult): string {

    const fullJson = JSON.stringify(result.geojson, null, 2);
    const prettyGeoJSON = fullJson.replace(/\[\s+([-+]?\d+\.\d+),\s+([-+]?\d+\.\d+)\s+\]/g, '[$1, $2]');

    return [
        `Центр: ${result.lat}, ${result.lon}`,
        `Время: ${result.timeMinutes} мин`,
        `Режим: ${result.mode}`,
        `Площадь зоны: ~${result.areaSqKm.toFixed(2)} км²`,
        `Полигонов: ${result.geojson.features.length}`,
        `GeoJSON Изохроны:`,
        prettyGeoJSON
    ].join('\n');
}
