/* Демонстрация работы приложения */

import * as path from 'path';
import { geocode, formatGeocodingResult } from './modules/geocoding';
import { coordsToTile, formatTileInfo } from './modules/tiling';
import { computeGeohash, formatGeohashResult, geohashesForBbox } from './modules/geohash';
import { buildRoute, formatRouteResult } from './modules/routing';
import { buildIsochrone, formatIsochroneResult } from './modules/isochrone';
import { generateRunMap, formatRunMapResult } from './modules/run-map';

const DATA_DIR = path.join(__dirname, '..', 'data');
const OUTPUT_DIR = path.join(__dirname, '..', 'output');

function header(n: number, title: string) {
    console.log('\n' + '='.repeat(60));
    console.log(`ПРИМЕР ${n}: ${title}`);
}

async function runDemo() {
    // Пример 1: Геокодирование
    header(1, 'Геокодирование: Кремль, Великий Новгород');
    try {
        const result = await geocode('Кремль, Великий Новгород');
        console.log(formatGeocodingResult(result));
    } catch (e) {
        console.error(`ОШИБКА: ${(e as Error).message}`);
    }

    // Пример 2: Тайлинг
    header(2, 'Тайлинг: координаты центра Великого Новгорода');
    try {
        const tile = coordsToTile(58.5213, 31.2755, 15);
        console.log(formatTileInfo(tile));
    } catch (e) {
        console.error(`ОШИБКА: ${(e as Error).message}`);
    }

    // Пример 3: Геохеш
    header(3, 'Геохеш территории пробежки');
    try {
        const point = computeGeohash(58.5213, 31.2755, 7);
        console.log(formatGeohashResult(point));
        const hashes = geohashesForBbox(31.27, 58.518, 31.285, 58.525, 6);
        console.log(`\nГеохеши bbox пробежки (точность=6): ${hashes.join(', ')}`);
    } catch (e) {
        console.error(`ОШИБКА: ${(e as Error).message}`);
    }

    // Пример 4: Маршрут
    header(4, 'Построение маршрута: Кремль - Ярославово Дворище');
    try {
        const route = await buildRoute(58.5213, 31.2755, 58.5185, 31.2845, 'walking');
        console.log(formatRouteResult(route));
    } catch (e) {
        console.error(`ОШИБКА: ${(e as Error).message}`);
    }

    // Пример 5: Изохрона
    header(5, 'Изохрона: 15 мин пешком от Кремля');
    try {
        const iso = await buildIsochrone(58.5213, 31.2755, 15, 'pedestrian');
        console.log(formatIsochroneResult(iso));
    } catch (e) {
        console.error(`ОШИБКА: ${(e as Error).message}`);
    }

    // Пример 6: Индивидуальное задание: карта пробежки
    header(6, 'Карта пробежки вокруг Кремля');
    try {
        const result = await generateRunMap({
            geojsonPath: path.join(DATA_DIR, 'run-kremlin.json'),
            outputPath: path.join(OUTPUT_DIR, 'run-kremlin.png'),
        });
        console.log(formatRunMapResult(result));
    } catch (e) {
        console.error(`ОШИБКА: ${(e as Error).message}`);
    }

    // Пример 7: Ещё одна пробежка
    header(7, 'Карта пробежки вокруг Ярославова Дворища ');
    try {
        const result = await generateRunMap({
            geojsonPath: path.join(DATA_DIR, 'run-yaroslav.json'),
            outputPath: path.join(OUTPUT_DIR, 'run-yaroslav.png'),
        });
        console.log(formatRunMapResult(result));
    } catch (e) {
        console.error(`ОШИБКА: ${(e as Error).message}`);
    }

    // Пример 8 (ошибка): несуществующий адрес
    header(8, 'ОШИБКА - геокодирование несуществующего адреса');
    try {
        await geocode('xyznonexistent12345place');
        console.log('Неожиданный успех');
    } catch (e) {
        console.error(`Ожидаемая ошибка: ${(e as Error).message}`);
    }

    // Пример 9 (ошибка): невалидный GeoJSON
    header(9, 'ОШИБКА - невалидный GeoJSON');
    try {
        await generateRunMap({
            geojsonString:
                '{"type":"Feature","geometry":{"type":"Point","coordinates":[31.27,58.52]},"properties":{}}',
            outputPath: path.join(OUTPUT_DIR, 'error-test.png'),
        });
        console.log('Неожиданный успех');
    } catch (e) {
        console.error(`Ожидаемая ошибка: ${(e as Error).message}`);
    }

    // Пример 10 (ошибка): маршрут в недоступную точку
    header(10, 'ОШИБКА - маршрут в океан');
    try {
        await buildRoute(58.52, 31.27, 0, 0, 'walking');
        console.log('Неожиданный успех');
    } catch (e) {
        console.error(`Ожидаемая ошибка: ${(e as Error).message}`);
    }

    console.log('\n' + '='.repeat(60));
    console.log(`Изображения сохранены в: ${OUTPUT_DIR}`);
}

runDemo().catch((e) => {
    console.error('Критическая ошибка:', e);
    process.exit(1);
});
