export const TILE_SIZE = 256;

export function lonToTileX(lon: number, zoom: number): number {
    return ((lon + 180) / 360) * Math.pow(2, zoom);
}

export function latToTileY(lat: number, zoom: number): number {
    const latRad = (lat * Math.PI) / 180;
    return (
        ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) *
        Math.pow(2, zoom)
    );
}

export function lonToPixelX(lon: number, zoom: number): number {
    return lonToTileX(lon, zoom) * TILE_SIZE;
}

export function latToPixelY(lat: number, zoom: number): number {
    return latToTileY(lat, zoom) * TILE_SIZE;
}

export function chooseZoomForBbox(
    minLon: number,
    minLat: number,
    maxLon: number,
    maxLat: number,
    maxImageSize = 2048
): number {
    for (let zoom = 18; zoom >= 10; zoom--) {
        const width = lonToPixelX(maxLon, zoom) - lonToPixelX(minLon, zoom);
        const height = latToPixelY(minLat, zoom) - latToPixelY(maxLat, zoom);

        if (width > 0 && height > 0 && width <= maxImageSize && height <= maxImageSize) {
            return zoom;
        }
    }
    return 10;
}