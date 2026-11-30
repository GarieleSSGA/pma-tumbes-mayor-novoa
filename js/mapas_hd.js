/**
 * mapas_hd.js
 * Controlador de Mapas Satelitales HD de Google Maps (Retina scale=2)
 * para las Láminas 02 (Ubicación) y 03 (Zoom Calle Real).
 */

window.MapasHDController = (function () {
    'use strict';

    let map2 = null, map3 = null;
    let tiles2Hyb, tiles2Sat, dmeLayer2 = null;
    let tiles3Hyb, tiles3Sat, aidLayer3, aiiLayer3, schoolsLayer3;

    function createGoogleTile(lyrs) {
        return L.tileLayer(`https://mt1.google.com/vt/lyrs=${lyrs}&x={x}&y={y}&z={z}&scale=2`, {
            maxZoom: 21,
            maxNativeZoom: 20,
            detectRetina: true,
            attribution: 'Google Maps HD'
        });
    }

    function initMaps() {
        const gis = window.PMA_NUEVO_DATA.gis;

        // ---- MAPA 2: UBICACIÓN REAL EN CERCADO DE TUMBES ----
        map2 = L.map('mapUbicacion', { zoomControl: true, maxZoom: 21 }).setView([-3.5660, -80.4560], 17);
        tiles2Hyb = createGoogleTile('y');
        tiles2Sat = createGoogleTile('s');
        tiles2Hyb.addTo(map2);

        // Resplandor exterior + eje vial exacto Calle Mayor Novoa
        L.polyline(gis.tramoMayorNovoa, { color: '#ffffff', weight: 10, opacity: 0.75 }).addTo(map2);
        const mainLine2 = L.polyline(gis.tramoMayorNovoa, { color: '#00c778', weight: 6, opacity: 0.98 }).addTo(map2);

        L.circleMarker(gis.tramoMayorNovoa[0], {
            radius: 7, color: '#ffffff', weight: 2.5, fillColor: '#101c19', fillOpacity: 1
        }).bindPopup('<b>Inicio:</b> Intersección Calle Bolívar').addTo(map2);

        L.circleMarker(gis.tramoMayorNovoa[gis.tramoMayorNovoa.length - 1], {
            radius: 7, color: '#ffffff', weight: 2.5, fillColor: '#e11d48', fillOpacity: 1
        }).bindPopup('<b>Fin:</b> Intersección Jr. Francisco Navarrete').addTo(map2);

        dmeLayer2 = L.layerGroup([
            L.polyline(gis.rutaDME, { color: '#ffa400', weight: 4.5, dashArray: '9 7', opacity: 0.95 }),
            L.circleMarker(gis.rutaDME[gis.rutaDME.length - 1], {
                radius: 8, color: '#ffffff', weight: 2, fillColor: '#ffa400', fillOpacity: 1
            }).bindPopup('<b>DME Autorizado</b> (5 km SE vía Pampa Grande)')
        ]);

        map2.fitBounds(mainLine2.getBounds().pad(0.45));

        // ---- MAPA 3: ZOOM HD REALISTA DE LA CALLE ----
        map3 = L.map('mapZoomTramo', { zoomControl: true, maxZoom: 21 }).setView([-3.5660, -80.4560], 19);
        tiles3Sat = createGoogleTile('s');
        tiles3Hyb = createGoogleTile('y');
        tiles3Sat.addTo(map3); // Satélite puro HD por defecto para que la calle se vea limpia y realista

        aiiLayer3 = L.polygon(gis.aiiPoligono, {
            color: '#ffa400', weight: 2, dashArray: '6 5', fillColor: '#ffa400', fillOpacity: 0.12
        }).addTo(map3);

        aidLayer3 = L.polygon(gis.aidMayorNovoa, {
            color: '#00e07f', weight: 2.5, fillColor: '#00e07f', fillOpacity: 0.34
        }).addTo(map3);

        const zoomRoadLine = L.polyline(gis.tramoMayorNovoa, {
            color: '#00e07f', weight: 5, opacity: 0.95
        }).addTo(map3);

        schoolsLayer3 = L.layerGroup().addTo(map3);
        gis.colegios.forEach(col => {
            const icon = L.divIcon({
                className: 'school-pin-hd',
                html: `<div style="width:26px;height:26px;border-radius:50%;background:#101c19;color:#fff;border:2.5px solid #00e07f;display:flex;align-items:center;justify-content:center;font-weight:900;font-size:11px;box-shadow:0 3px 10px rgba(0,0,0,0.45);">${col.num}</div>`,
                iconSize: [26, 26],
                iconAnchor: [13, 13]
            });
            L.marker(col.coords, { icon })
                .bindPopup(`<b>${col.nombre}</b><br>${col.alumnos}<br><small>${col.norma}</small>`)
                .addTo(schoolsLayer3);
        });

        map3.fitBounds(zoomRoadLine.getBounds().pad(0.18));
    }

    function setBaseMap2(mode) {
        if (!map2) return;
        if (mode === 'sat') {
            map2.removeLayer(tiles2Hyb);
            tiles2Sat.addTo(map2);
        } else {
            map2.removeLayer(tiles2Sat);
            tiles2Hyb.addTo(map2);
        }
    }

    function toggleDME2(show) {
        if (!map2 || !dmeLayer2) return;
        if (show) {
            dmeLayer2.addTo(map2);
            map2.fitBounds(L.polyline(window.PMA_NUEVO_DATA.gis.rutaDME).getBounds().pad(0.12));
        } else {
            map2.removeLayer(dmeLayer2);
            map2.fitBounds(L.polyline(window.PMA_NUEVO_DATA.gis.tramoMayorNovoa).getBounds().pad(0.45));
        }
    }

    function setBaseMap3(mode) {
        if (!map3) return;
        if (mode === 'hyb') {
            map3.removeLayer(tiles3Sat);
            tiles3Hyb.addTo(map3);
        } else {
            map3.removeLayer(tiles3Hyb);
            tiles3Sat.addTo(map3);
        }
    }

    function toggleLayer3(layerName, show) {
        if (!map3) return;
        const mapLayer = layerName === 'aid' ? aidLayer3 : (layerName === 'aii' ? aiiLayer3 : schoolsLayer3);
        if (!mapLayer) return;
        if (show) mapLayer.addTo(map3);
        else map3.removeLayer(mapLayer);
    }

    function resetZoom3() {
        if (!map3) return;
        map3.fitBounds(L.polyline(window.PMA_NUEVO_DATA.gis.tramoMayorNovoa).getBounds().pad(0.18));
    }

    function invalidate(slideIdx) {
        setTimeout(() => {
            if (slideIdx === 1 && map2) {
                map2.invalidateSize();
                map2.fitBounds(L.polyline(window.PMA_NUEVO_DATA.gis.tramoMayorNovoa).getBounds().pad(0.45));
            }
            if (slideIdx === 2 && map3) {
                map3.invalidateSize();
                map3.fitBounds(L.polyline(window.PMA_NUEVO_DATA.gis.tramoMayorNovoa).getBounds().pad(0.18));
            }
        }, 80);
    }

    return { initMaps, setBaseMap2, toggleDME2, setBaseMap3, toggleLayer3, resetZoom3, invalidate };
})();
