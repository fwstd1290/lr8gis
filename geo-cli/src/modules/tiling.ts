/* Работа с тайлами OpenStreetMap */

import { lonToTileX, latToTileY, TILE_SIZE } from '../utils/projection';

export interface TileInfo {
    zoom: number;
    x: number;
    y: number;
    url: string;
}

export function getTileUrl(zoom: number, x: number, y: number): string {
    return `https://tile.openstreetmap.org/${zoom}/${x}/${y}.png`;
}

export function coordsToTile(lat: number, lon: number, zoom: number): TileInfo {
    const x = Math.floor(lonToTileX(lon, zoom));
    const y = Math.floor(latToTileY(lat, zoom));
    return { zoom, x, y, url: getTileUrl(zoom, x, y) };
}

export async function fetchTile(zoom: number, x: number, y: number): Promise<Buffer> {
    const url = getTileUrl(zoom, x, y);
    const response = await fetch(url, {
        headers: { 'User-Agent': 'mapgl-geo-cli/1.0 (educational project)' },
    });

    if (!response.ok) {
        throw new Error(`Тайл недоступен: ${url} (HTTP ${response.status})`);
    }

    return Buffer.from(await response.arrayBuffer());
}

export function getTilesForBbox(
    minLon: number,
    minLat: number,
    maxLon: number,
    maxLat: number,
    zoom: number
): TileInfo[] {
    const minX = Math.floor(lonToTileX(minLon, zoom));
    const maxX = Math.floor(lonToTileX(maxLon, zoom));
    const minY = Math.floor(latToTileY(maxLat, zoom));
    const maxY = Math.floor(latToTileY(minLat, zoom));

    const tiles: TileInfo[] = [];
    for (let x = minX; x <= maxX; x++) {
        for (let y = minY; y <= maxY; y++) {
            tiles.push({ zoom, x, y, url: getTileUrl(zoom, x, y) });
        }
    }
    return tiles;
}

export function formatTileInfo(tile: TileInfo): string {
    return [
        `Zoom: ${tile.zoom}`,
        `Tile X/Y: ${tile.x}/${tile.y}`,
        `URL: ${tile.url}`,
        `Размер тайла: ${TILE_SIZE}x${TILE_SIZE} px`,
    ].join('\n');
}
