import { useEffect, useState, useRef } from 'react';
import { load } from '@2gis/mapgl';
import { useMapglContext } from './MapglContext';
import { Clusterer } from '@2gis/mapgl-clusterer';
import { RulerControl } from '@2gis/mapgl-ruler';
import { Directions } from '@2gis/mapgl-directions';
import { useControlRotateClockwise } from './useControlRotateClockwise';
import { ControlRotateCounterclockwise } from './ControlRotateConterclockwise';
import { MapWrapper } from './MapWrapper';

import { FeatureCollection, Geometry, GeoJsonProperties } from 'geojson';
import geoData from './data/data.json';

export const MAP_CENTER = [31.269816, 58.522857];

// стили карт
const CUSTOM_STYLE_ID = '28c408cb-b6f9-45d1-bea4-4a2cd06fc630';
const LIGHT_STYLE_ID = 'e98cfb96-b93c-4c94-97a1-7253fdc5a1df';

// слой дтп - точки
const dtpLayer = {
    id: 'dtp-data-layer',
    filter: ['match', ['sourceAttr', 'visible'], [true], true, false],
    type: 'point',
    style: {
        iconImage: [
            'match',
            ['get', 'severity'],
            ['Легкий'], 'dtp_l',
            ['Тяжёлый'], 'dtp_m',
            ['С погибшими'], 'dtp_h',
            'dtp_l'
        ],
        iconWidth: 35,
        iconPriority: 100,
        textField: ['get', 'severity'],
        textFont: ['Noto_Sans'],
        textColor: '#080808',
        textHaloColor: '#ffffff',
        textHaloWidth: 1,
        textPriority: 100,
    },
};

// слой дтп - тепловая карта
const heatmapLayer = {
    id: 'dtp-heatmap-layer',
    filter: ['match', ['sourceAttr', 'visible'], [true], true, false],
    type: 'heatmap',
    style: {
        color: [
            'interpolate', ['linear'], ['heatmap-density'],
            0, 'rgba(0, 0, 0, 0)',
            0.2, '#ca562c',
            0.4, '#de8a5a',
            0.6, '#edbb8a',
            0.8, '#f6edbd',
            1, 'rgba(255, 255, 255, 1)'
        ],
        radius: 25,
        intensity: 0.8,
        opacity: 0.8,
        downscale: 1,
    },
};

export default function Mapgl() {
    const { setMapglContext } = useMapglContext();

    const [showPoints, setShowPoints] = useState<boolean>(true);
    const [showHeatmap, setShowHeatmap] = useState<boolean>(false);
    const [currentStyle, setCurrentStyle] = useState<string>(CUSTOM_STYLE_ID);

    const [globeEnabled, setGlobeEnabled] = useState<boolean>(false);       // глобус
    const [immersiveRoads, setImmersiveRoads] = useState<boolean>(false);   // иммерсивные дороги
    const [trafficEnabled, setTrafficEnabled] = useState<boolean>(false);   // пробки

    const [mapInstance, setMapInstance] = useState<mapgl.Map | undefined>(undefined);
    const mapglRef = useRef<any>(undefined);
    const isFirstMount = useRef(true);

    const isLightStyle = currentStyle === LIGHT_STYLE_ID;

    // добавление слоев при первой отрисовке и при смене стиля
    const addLayersToMap = (map: mapgl.Map, mapglLib: any) => {
        const data: FeatureCollection<Geometry, GeoJsonProperties> =
            geoData as FeatureCollection<Geometry, GeoJsonProperties>;

        new mapglLib.GeoJsonSource(map, {
            data,
            attributes: { visible: true },
        });

        try { map.addLayer(dtpLayer as any); } catch (e) {}
        try { map.addLayer(heatmapLayer as any); } catch (e) {}
    };

    // инициализация карты
    useEffect(() => {
        let map: mapgl.Map | undefined = undefined;
        let directions: Directions | undefined = undefined;
        let clusterer: Clusterer | undefined = undefined;

        load().then((mapgl) => {
            mapglRef.current = mapgl;

            map = new mapgl.Map('map-container', {
                center: MAP_CENTER,
                zoom: 13,
                pitch: 85,
                maxPitch: 120,
                key: 'cad858d3-0d31-4c63-9c11-74ffcb8452f6',
                style: CUSTOM_STYLE_ID,
                styleState: {
                    globeEnabled: false,
                    immersiveRoadsOn: false,
                },
            });

            map.on('click', (e) => console.log(e));

            const rulerControl = new RulerControl(map, { position: 'centerRight' });
            clusterer = new Clusterer(map, { radius: 60 });

            map.once('styleload', () => {
                if (!map) return;
                addLayersToMap(map, mapgl);
                (map as any).hideLayers({ id: 'dtp-heatmap-layer' });
            });

            setMapInstance(map);

            setMapglContext({
                mapglInstance: map,
                rulerControl,
                mapgl,
            });
        });

        return () => {
            directions && directions.clear();
            clusterer && clusterer.destroy();
            map && map.destroy();
            setMapglContext({ mapglInstance: undefined, mapgl: undefined });
        };
    }, [setMapglContext]);

    // переключение стиля карты
    useEffect(() => {
        if (!mapInstance) return;

        if (isFirstMount.current) {
            isFirstMount.current = false;
            return;
        }

        // сброс настроек при переключении на кастом
        if (currentStyle === CUSTOM_STYLE_ID) {
            setGlobeEnabled(false);
            setImmersiveRoads(false);
            setTrafficEnabled(false);
        }

        (mapInstance as any).setStyle(currentStyle);

        mapInstance.once('styleload', () => {
            if (!mapInstance || !mapglRef.current) return;

            // слои
            addLayersToMap(mapInstance, mapglRef.current);

            // UI слои
            if (showPoints) {
                (mapInstance as any).showLayers({ id: 'dtp-data-layer' });
            } else {
                (mapInstance as any).hideLayers({ id: 'dtp-data-layer' });
            }

            if (showHeatmap) {
                (mapInstance as any).showLayers({ id: 'dtp-heatmap-layer' });
            } else {
                (mapInstance as any).hideLayers({ id: 'dtp-heatmap-layer' });
            }

            mapInstance.patchStyleState({
                globeEnabled,
                immersiveRoadsOn: immersiveRoads,
            });

            // трафик
            if (trafficEnabled) {
                mapInstance.showTraffic();
            } else {
                mapInstance.hideTraffic();
            }
        });
    }, [currentStyle, mapInstance]);

    // точки дтп
    useEffect(() => {
        if (!mapInstance) return;
        if (showPoints) (mapInstance as any).showLayers({ id: 'dtp-data-layer' });
        else (mapInstance as any).hideLayers({ id: 'dtp-data-layer' });
    }, [showPoints, mapInstance]);

    // тепловая карта дтп
    useEffect(() => {
        if (!mapInstance) return;
        if (showHeatmap) (mapInstance as any).showLayers({ id: 'dtp-heatmap-layer' });
        else (mapInstance as any).hideLayers({ id: 'dtp-heatmap-layer' });
    }, [showHeatmap, mapInstance]);

    // глобус
    useEffect(() => {
        if (!mapInstance) return;
        mapInstance.patchStyleState({ globeEnabled });
        if (globeEnabled) {
            mapInstance.setZoom(4);
        } else {
            mapInstance.setZoom(13);
        }
    }, [globeEnabled, mapInstance]);

    // иммерсивные дороги
    useEffect(() => {
        if (!mapInstance) return;
        mapInstance.patchStyleState({ immersiveRoadsOn: immersiveRoads });
    }, [immersiveRoads, mapInstance]);

    // пробки
    useEffect(() => {
        if (!mapInstance) return;
        if (trafficEnabled) {
            (mapInstance as any).showTraffic();
        } else {
            (mapInstance as any).hideTraffic();
        }
    }, [trafficEnabled, mapInstance]);

    useControlRotateClockwise();

    return (
        <>
            <div style={{
                position: 'absolute',
                top: '70px',
                left: '50px',
                zIndex: 1000,
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
                backgroundColor: 'rgba(255, 255, 255, 0.95)',
                padding: '14px',
                borderRadius: '10px',
                boxShadow: '0 2px 10px rgba(0,0,0,0.2)',
                minWidth: '230px',
                maxHeight: 'calc(100vh - 90px)',
                overflowY: 'auto',
            }}>

                <SectionLabel>Отображение ДТП:</SectionLabel>
                <div style={rowStyle}>
                    <ToggleBtn active={showPoints} color="#278bc2" onClick={() => setShowPoints(v => !v)}>
                        Точки
                    </ToggleBtn>
                    <ToggleBtn active={showHeatmap} color="#ff5500" onClick={() => setShowHeatmap(v => !v)}>
                        Тепловая карта
                    </ToggleBtn>
                </div>

                <Divider />

                <SectionLabel>Стиль карты:</SectionLabel>
                <div style={rowStyle}>
                    <ToggleBtn flex active={currentStyle === CUSTOM_STYLE_ID} color="#de8a5a" onClick={() => setCurrentStyle(CUSTOM_STYLE_ID)}>
                        Кастомный
                    </ToggleBtn>
                    <ToggleBtn flex active={currentStyle === LIGHT_STYLE_ID} color="#4CAF50" onClick={() => setCurrentStyle(LIGHT_STYLE_ID)}>
                        Шаблонный
                    </ToggleBtn>
                </div>

                {isLightStyle && (
                    <>
                        <Divider />
                        <SectionLabel>Настройки:</SectionLabel>

                        <ToggleBtn active={globeEnabled} color="#1a73e8" onClick={() => setGlobeEnabled(v => !v)}>
                            Глобус
                        </ToggleBtn>
                        <ToggleBtn active={immersiveRoads} color="#1a73e8" onClick={() => setImmersiveRoads(v => !v)}>
                            Иммерсивные дороги
                        </ToggleBtn>
                        <ToggleBtn active={trafficEnabled} color="#1a73e8" onClick={() => setTrafficEnabled(v => !v)}>
                            Пробки
                        </ToggleBtn>
                    </>
                )}
            </div>

            <MapWrapper />
            <ControlRotateCounterclockwise />
        </>
    );
}


const rowStyle: React.CSSProperties = {
    display: 'flex',
    gap: '6px',
    flexWrap: 'wrap',
};

function SectionLabel({ children, accent }: { children: React.ReactNode; accent?: boolean }) {
    return (
        <span style={{ fontSize: '12px', fontWeight: 'bold', color: accent ? '#4CAF50' : '#555' }}>
            {children}
        </span>
    );
}

function SubLabel({ children }: { children: React.ReactNode }) {
    return (
        <span style={{ fontSize: '11px', fontWeight: '600', color: '#777', marginTop: '2px' }}>
            {children}
        </span>
    );
}

function ToggleBtn({
    children,
    active,
    color,
    onClick,
    flex,
}: {
    children: React.ReactNode;
    active: boolean;
    color: string;
    onClick: () => void;
    flex?: boolean;
}) {
    return (
        <button
            onClick={onClick}
            style={{
                ...(flex ? { flex: 1 } : {}),
                padding: '6px 10px',
                fontSize: '12px',
                cursor: 'pointer',
                border: `1px solid ${active ? color : '#ccc'}`,
                borderRadius: '4px',
                backgroundColor: active ? color : '#fff',
                color: active ? '#fff' : '#333',
                transition: 'all 0.2s ease',
                whiteSpace: 'nowrap',
            }}
        >
            {children}
        </button>
    );
}

function Divider() {
    return <div style={{ borderTop: '1px solid #e0e0e0', margin: '2px 0' }} />;
}