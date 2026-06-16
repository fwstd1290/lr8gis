import * as fs from 'fs';
import * as path from 'path';
import bbox from '@turf/bbox';
import sharp from 'sharp';
import { fetchTile } from './tiling';
import {
    chooseZoomForBbox,
    lonToPixelX,
    latToPixelY,
} from '../utils/projection';

export interface RunMapOptions {
    geojsonPath?: string;
    geojsonString?: string;
    outputPath: string;
    zoom?: number;
    lineColor?: string;
    lineWidth?: number;
    fillColor?: string;
}

export interface RunMapResult {
    outputPath: string;
    width: number;
    height: number;
    zoom: number;
    bbox: [number, number, number, number];
    tilesUsed: number;
    geometryType: string;
}

function loadGeoJSON(input: string): GeoJSON.Feature | GeoJSON.FeatureCollection {
    const raw = fs.existsSync(input)
        ? fs.readFileSync(input, 'utf-8')
        : input;

    const parsed = JSON.parse(raw);

    if (!parsed?.type || !['Feature', 'FeatureCollection'].includes(parsed.type)) {
        throw new Error('GeoJSON должен быть Feature или FeatureCollection');
    }

    return parsed;
}

function extractGeometries(
    geojson: GeoJSON.Feature | GeoJSON.FeatureCollection
): GeoJSON.Geometry[] {
    return geojson.type === 'Feature'
        ? [geojson.geometry]
        : geojson.features.map(f => f.geometry);
}

function getRings(geometry: GeoJSON.Geometry): number[][][] {
    switch (geometry.type) {
        case 'Polygon':
            return geometry.coordinates;
        case 'MultiPolygon':
            return geometry.coordinates.flat();
        case 'LineString':
            return [geometry.coordinates];
        case 'MultiLineString':
            return geometry.coordinates;
        default:
            throw new Error(`Unsupported geometry: ${geometry.type}`);
    }
}

function coordsToSvgPoints(
    coords: number[][],
    zoom: number,
    originX: number,
    originY: number
): string {
    return coords
        .map(([lon, lat]) => {
            const x = lonToPixelX(lon, zoom) - originX;
            const y = latToPixelY(lat, zoom) - originY;
            return `${x.toFixed(1)},${y.toFixed(1)}`;
        })
        .join(' ');
}

export async function generateRunMap(options: RunMapOptions): Promise<RunMapResult> {
    const input = options.geojsonPath ?? options.geojsonString;
    if (!input) throw new Error('No geojson input');

    const geojson = loadGeoJSON(input);
    const geometries = extractGeometries(geojson);

    const [minLon, minLat, maxLon, maxLat] = bbox(geojson as any);

    const zoom = options.zoom ?? chooseZoomForBbox(minLon, minLat, maxLon, maxLat);

    // пиксельные координаты
    const pX1 = lonToPixelX(minLon, zoom);
    const pX2 = lonToPixelX(maxLon, zoom);
    const pY1 = latToPixelY(minLat, zoom);
    const pY2 = latToPixelY(maxLat, zoom);

    const minX = Math.min(pX1, pX2);
    const maxX = Math.max(pX1, pX2);
    const minY = Math.min(pY1, pY2);
    const maxY = Math.max(pY1, pY2);

    // размеры bbox
    const width = Math.ceil(maxX - minX);
    const height = Math.ceil(maxY - minY);

    // индексы тайлов
    const minTileX = Math.floor(minX / 256);
    const maxTileX = Math.floor(maxX / 256);
    const minTileY = Math.floor(minY / 256);
    const maxTileY = Math.floor(maxY / 256);

    // точка отсчета холста
    const tileOriginX = minTileX * 256;
    const tileOriginY = minTileY * 256;

    const cols = maxTileX - minTileX + 1;
    const rows = maxTileY - minTileY + 1;
    const fullWidth = cols * 256;
    const fullHeight = rows * 256;

    const composites: sharp.OverlayOptions[] = [];
    let tilesUsed = 0;

    for (let x = minTileX; x <= maxTileX; x++) {
        for (let y = minTileY; y <= maxTileY; y++) {
            const buffer = await fetchTile(zoom, x, y);
            tilesUsed++;

            // координаты позиционирования тайлов
            composites.push({
                input: buffer,
                left: (x - minTileX) * 256,
                top: (y - minTileY) * 256,
            });
        }
    }

    // сборка карты из тайлов
    const mapBackground = await sharp({
        create: {
            width: fullWidth,
            height: fullHeight,
            channels: 4,
            background: { r: 240, g: 240, b: 240, alpha: 1 },
        },
    })
    .composite(composites)
    .png()
    .toBuffer();

    const lineColor = options.lineColor ?? '#e63946';
    const lineWidth = options.lineWidth ?? 4;
    const fillColor = options.fillColor ?? 'rgba(230,57,70,0.25)';

    function buildSvgOverlay(): string {
        const shapes: string[] = [];

        for (const geometry of geometries) {
            const rings = getRings(geometry);

            for (const ring of rings) {
                const points = coordsToSvgPoints(ring, zoom, tileOriginX, tileOriginY);
                const isPolygon = geometry.type === 'Polygon' || geometry.type === 'MultiPolygon';

                shapes.push(
                    isPolygon
                        ? `<polygon points="${points}" fill="${fillColor}" stroke="${lineColor}" stroke-width="${lineWidth}" />`
                        : `<polyline points="${points}" fill="none" stroke="${lineColor}" stroke-width="${lineWidth}" />`
                );
            }
        }

        return `<svg xmlns="http://www.w3.org/2000/svg" width="${fullWidth}" height="${fullHeight}" viewBox="0 0 ${fullWidth} ${fullHeight}">${shapes.join('\n')}</svg>`;
    }

    const svg = buildSvgOverlay();

    // SVG поверх карты
    const mapWithTrack = await sharp(mapBackground)
        .composite([{ 
            input: Buffer.from(svg), 
            top: 0, 
            left: 0 
        }])
        .png()
        .toBuffer();

    let cropLeft = Math.floor(minX - tileOriginX);
    let cropTop = Math.floor(minY - tileOriginY);
    let finalWidth = width;
    let finalHeight = height;

    if (cropLeft < 0) cropLeft = 0;
    if (cropTop < 0) cropTop = 0;
    if (cropLeft + finalWidth > fullWidth) finalWidth = fullWidth - cropLeft;
    if (cropTop + finalHeight > fullHeight) finalHeight = fullHeight - cropTop;

    const outputDir = path.dirname(options.outputPath);
    if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir, { recursive: true });

    await sharp(mapWithTrack)
        .extract({
            left: cropLeft,
            top: cropTop,
            width: finalWidth,
            height: finalHeight
        })
        .png()
        .toFile(options.outputPath);

    return {
        outputPath: path.resolve(options.outputPath),
        width: finalWidth,
        height: finalHeight,
        zoom,
        bbox: [minLon, minLat, maxLon, maxLat],
        tilesUsed,
        geometryType: geometries.map(g => g.type).join(', '),
    };
}

export function formatRunMapResult(result: RunMapResult): string {
    return [
        `Изображение: ${result.outputPath}`,
        `Размер: ${result.width}x${result.height} px`,
        `Zoom: ${result.zoom}`,
        `Bbox: [${result.bbox.map((v) => v.toFixed(6)).join(', ')}]`,
        `Тайлов загружено: ${result.tilesUsed}`,
        `Тип геометрии: ${result.geometryType}`,
    ].join('\n');
}