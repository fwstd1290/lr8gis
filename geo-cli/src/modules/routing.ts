/* Построение маршрутов через Open Source Routing Machine */

export interface RouteResult {
    from: { lat: number; lon: number };
    to: { lat: number; lon: number };
    distanceMeters: number;
    durationSeconds: number;
    geometry: GeoJSON.LineString;
}

const OSRM_BASE = 'https://router.project-osrm.org';

export async function buildRoute(
    fromLat: number,
    fromLon: number,
    toLat: number,
    toLon: number,
    profile: 'driving' | 'walking' | 'cycling' = 'walking'
): Promise<RouteResult> {
    const coords = `${fromLon},${fromLat};${toLon},${toLat}`;
    const url = `${OSRM_BASE}/route/v1/${profile}/${coords}?overview=full&geometries=geojson&steps=true`;

    const response = await fetch(url, {
        headers: { 'User-Agent': 'mapgl-geo-cli/1.0 (educational project)' },
    });

    if (!response.ok) {
        throw new Error(`OSRM HTTP ${response.status}: ${response.statusText}`);
    }

    const data = (await response.json()) as {
        code: string;
        message?: string;
        routes?: Array<{
            distance: number;
            duration: number;
            geometry: GeoJSON.LineString;
        }>;
    };

    if (data.code !== 'Ok' || !data.routes?.length) {
        throw new Error(`Маршрут не найден: ${data.message ?? data.code}`);
    }

    const route = data.routes[0];

    return {
        from: { lat: fromLat, lon: fromLon },
        to: { lat: toLat, lon: toLon },
        distanceMeters: route.distance,
        durationSeconds: route.duration,
        geometry: route.geometry,
    };
}

export function formatRouteResult(result: RouteResult): string {
    const km = (result.distanceMeters / 1000).toFixed(2);
    const min = Math.round(result.durationSeconds / 60);

    const fullJson = JSON.stringify(result.geometry, null, 2);
    const prettyGeoJSON = fullJson.replace(/\[\s+([-+]?\d+\.\d+),\s+([-+]?\d+\.\d+)\s+\]/g, '[$1, $2]');

    return [
        `От: ${result.from.lat}, ${result.from.lon}`,
        `До: ${result.to.lat}, ${result.to.lon}`,
        `Расстояние: ${km} км (${result.distanceMeters.toFixed(0)} м)`,
        `Время: ${min} мин (${result.durationSeconds.toFixed(0)} с)`,
        `GeoJSON Геометрия:`,
        prettyGeoJSON
    ]
        .filter(Boolean)
        .join('\n');
}
