/* Определение геохеша территории */

import ngeohash from 'ngeohash';

export interface GeohashResult {
    lat: number;
    lon: number;
    precision: number;
    geohash: string;
    neighbors: string[];
    bbox: { minLat: number; minLon: number; maxLat: number; maxLon: number };
}

export function computeGeohash(lat: number, lon: number, precision = 7): GeohashResult {
    const geohash = ngeohash.encode(lat, lon, precision);
    const bbox = ngeohash.decode_bbox(geohash);
    const neighbors = ngeohash.neighbors(geohash);

    return {
        lat,
        lon,
        precision,
        geohash,
        neighbors,
        bbox: {
            minLat: bbox[0],
            minLon: bbox[1],
            maxLat: bbox[2],
            maxLon: bbox[3],
        },
    };
}

/* Геохеши, покрывающие bounding box территории */
export function geohashesForBbox(
    minLon: number,
    minLat: number,
    maxLon: number,
    maxLat: number,
    precision = 6
): string[] {
    const hashes = new Set<string>();
    const step = ngeohash.decode_bbox(ngeohash.encode(minLat, minLon, precision));
    const latStep = step[2] - step[0];
    const lonStep = step[3] - step[1];

    for (let lat = minLat; lat <= maxLat; lat += latStep) {
        for (let lon = minLon; lon <= maxLon; lon += lonStep) {
            hashes.add(ngeohash.encode(lat, lon, precision));
        }
    }
    return Array.from(hashes);
}

export function formatGeohashResult(result: GeohashResult): string {
    return [
        `Точка: ${result.lat.toFixed(6)}, ${result.lon.toFixed(6)}`,
        `Точность: ${result.precision}`,
        `Геохеш: ${result.geohash}`,
        `Bbox геохеша: [${result.bbox.minLat.toFixed(5)}, ${result.bbox.minLon.toFixed(5)}, ${result.bbox.maxLat.toFixed(5)}, ${result.bbox.maxLon.toFixed(5)}]`,
        `Соседи: ${result.neighbors.join(', ')}`
    ].join('\n');
}
