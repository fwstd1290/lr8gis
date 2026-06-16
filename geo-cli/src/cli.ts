import { Command } from 'commander';
import { geocode, formatGeocodingResult } from './modules/geocoding';
import { coordsToTile, formatTileInfo } from './modules/tiling';
import { computeGeohash, formatGeohashResult } from './modules/geohash';
import { buildRoute, formatRouteResult } from './modules/routing';
import { buildIsochrone, formatIsochroneResult } from './modules/isochrone';
import { generateRunMap, formatRunMapResult } from './modules/run-map';

const program = new Command();

program
    .name('geo-cli')
    .description('Консольное приложение для работы с гео-API')
    .version('1.0.0');

program
    .command('geocode <query>')
    .description('Геокодирование адреса (Nominatim/OSM)')
    .action(async (query: string) => {
        try {
            const result = await geocode(query);
            console.log(formatGeocodingResult(result));
        } catch (err) {
            console.error(`ОШИБКА: ${(err as Error).message}`);
            process.exit(1);
        }
    });

program
    .command('tile <lat> <lon> [zoom]')
    .description('Получение информации о тайле карты (OSM)')
    .action(async (lat: string, lon: string, zoom = '15') => {
        try {
            const tile = coordsToTile(parseFloat(lat), parseFloat(lon), parseInt(zoom, 10));
            console.log(formatTileInfo(tile));
            const { fetchTile } = await import('./modules/tiling');
            await fetchTile(tile.zoom, tile.x, tile.y);
            console.log('Тайл успешно загружен');
        } catch (err) {
            console.error(`ОШИБКА: ${(err as Error).message}`);
            process.exit(1);
        }
    });

program
    .command('geohash <lat> <lon> [precision]')
    .description('Определение геохеша точки')
    .action((lat: string, lon: string, precision = '7') => {
        try {
            const result = computeGeohash(
                parseFloat(lat),
                parseFloat(lon),
                parseInt(precision, 10)
            );
            console.log(formatGeohashResult(result));
        } catch (err) {
            console.error(`ОШИБКА: ${(err as Error).message}`);
            process.exit(1);
        }
    });

program
    .command('route <from> <to>')
    .description('Построение маршрута (OSRM). Формат: lat,lon')
    .option('-p, --profile <profile>', 'Профиль: walking, driving, cycling', 'walking')
    .action(async (from: string, to: string, opts: { profile: string }) => {
        try {
            const [fromLat, fromLon] = from.split(',').map(Number);
            const [toLat, toLon] = to.split(',').map(Number);
            if ([fromLat, fromLon, toLat, toLon].some(isNaN)) {
                throw new Error('Формат координат: lat,lon (например 58.52,31.27)');
            }
            const profile = opts.profile as 'walking' | 'driving' | 'cycling';
            const result = await buildRoute(fromLat, fromLon, toLat, toLon, profile);
            console.log(formatRouteResult(result));
        } catch (err) {
            console.error(`ОШИБКА: ${(err as Error).message}`);
            process.exit(1);
        }
    });

program
    .command('isochrone <lat> <lon> <minutes>')
    .description('Построение изохроны (Valhalla/OSM)')
    .option('-m, --mode <mode>', 'Режим: pedestrian, bicycle, auto', 'pedestrian')
    .action(async (lat: string, lon: string, minutes: string, opts: { mode: string }) => {
        try {
            const result = await buildIsochrone(
                parseFloat(lat),
                parseFloat(lon),
                parseInt(minutes, 10),
                opts.mode as 'pedestrian' | 'bicycle' | 'auto'
            );
            console.log(formatIsochroneResult(result));
        } catch (err) {
            console.error(`ОШИБКА: ${(err as Error).message}`);
            process.exit(1);
        }
    });

program
    .command('run-map')
    .description('Генерация карты пробежки из тайлов с GeoJSON (индивидуальное задание)')
    .requiredOption('-o, --output <path>', 'Путь для сохранения PNG')
    .option('-g, --geojson <path>', 'Путь к файлу GeoJSON')
    .option('-d, --data <json>', 'GeoJSON строка')
    .option('-z, --zoom <zoom>', 'Уровень zoom (авто по умолчанию)')
    .action(async (opts: { output: string; geojson?: string; data?: string; zoom?: string }) => {
        try {
            const result = await generateRunMap({
                geojsonPath: opts.geojson,
                geojsonString: opts.data,
                outputPath: opts.output,
                zoom: opts.zoom ? parseInt(opts.zoom, 10) : undefined,
            });
            console.log(formatRunMapResult(result));
        } catch (err) {
            console.error(`ОШИБКА: ${(err as Error).message}`);
            process.exit(1);
        }
    });

program.parse();
