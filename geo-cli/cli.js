#!/usr/bin/env node
/**
 * CLI: node cli.js <команда> [аргументы]
 *
 * Команды:
 *   geocode <запрос>
 *   tile <lat> <lon> [zoom]
 *   geohash <lat> <lon> [precision]
 *   route <fromLat,fromLon> <toLat,toLon>
 *   isochrone <lat> <lon> <минуты>
 *   run-map --geojson <файл> --output <файл>
 */

const path = require('path');
const { geocode, formatGeocodingResult } = require('./lib/geocoding');
const { coordsToTile, fetchTile, formatTileInfo } = require('./lib/tiling');
const { computeGeohash, formatGeohashResult } = require('./lib/geohash');
const { buildRoute, formatRouteResult } = require('./lib/routing');
const { buildIsochrone, formatIsochroneResult } = require('./lib/isochrone');
const { generateRunMap, formatRunMapResult } = require('./lib/run-map');

const [, , cmd, ...args] = process.argv;

function parseCoords(s) {
    const [lat, lon] = s.split(',').map(Number);
    if (isNaN(lat) || isNaN(lon)) throw new Error(`Формат: lat,lon (получено: ${s})`);
    return { lat, lon };
}

function getFlag(name) {
    const i = args.indexOf(name);
    return i >= 0 ? args[i + 1] : undefined;
}

async function run() {
    switch (cmd) {
        case 'geocode':
            console.log(formatGeocodingResult(await geocode(args.join(' '))));
            break;

        case 'tile': {
            const [lat, lon, zoom = '15'] = args;
            const tile = coordsToTile(+lat, +lon, +zoom);
            console.log(formatTileInfo(tile));
            await fetchTile(tile.zoom, tile.x, tile.y);
            console.log('Тайл загружен успешно');
            break;
        }

        case 'geohash': {
            const [lat, lon, prec = '7'] = args;
            console.log(formatGeohashResult(computeGeohash(+lat, +lon, +prec)));
            break;
        }

        case 'route': {
            const from = parseCoords(args[0]);
            const to = parseCoords(args[1]);
            console.log(
                formatRouteResult(
                    await buildRoute(from.lat, from.lon, to.lat, to.lon, 'walking')
                )
            );
            break;
        }

        case 'isochrone': {
            const [lat, lon, min] = args;
            console.log(formatIsochroneResult(await buildIsochrone(+lat, +lon, +min)));
            break;
        }

        case 'run-map': {
            const geojson = getFlag('--geojson');
            const output = getFlag('--output') || path.join('output', 'run-map.svg');
            const zoom = getFlag('--zoom');
            if (!geojson) throw new Error('Укажите --geojson <файл>');
            console.log(
                formatRunMapResult(
                    await generateRunMap({
                        geojsonPath: geojson,
                        outputPath: output,
                        zoom: zoom ? +zoom : undefined,
                    })
                )
            );
            break;
        }

        case 'demo':
            require('./demo');
            break;

        default:
            console.log(`Использование:
  node cli.js geocode "Кремль, Великий Новгород"
  node cli.js tile 58.5213 31.2755 15
  node cli.js geohash 58.5213 31.2755 7
  node cli.js route 58.5213,31.2755 58.5185,31.2845
  node cli.js isochrone 58.5213 31.2755 15
  node cli.js run-map --geojson data/run-kremlin.json --output output/run-kremlin.svg
  node cli.js demo`);
            process.exit(cmd ? 1 : 0);
    }
}

run().catch((e) => {
    console.error(`ОШИБКА: ${e.message}`);
    process.exit(1);
});
