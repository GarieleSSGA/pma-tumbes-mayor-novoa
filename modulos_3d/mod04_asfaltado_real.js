/**
 * mod04_asfaltado_real.js
 * Módulo 04 3D: Imprimación Asfáltica MC-30, Curado (24-48h) y Carpeta Asfáltica en Caliente
 * (Mes 3 del Cronograma PMA) sobre la reconstrucción 3D de la Calle Mayor Novoa (Tumbes):
 *  - Etapa 0: Camión Imprimador EHR-600 aplicando emulsión MC-30 (1.2 L/m²)
 *  - Etapa 1: Curado y Secado 24-48h con barricadas de cierre y conos
 *  - Etapa 2: Tren de 4 Maquinarias de Asfaltado (Volquete Alimentador -> Pavimentadora CAT AP355F
 *             -> Rodillo Liso SINOMACH -> Rodillo Neumático CAT CW34) + Técnico control térmico ≤ 155 °C
 *  - Bahía de Bandejas Antiderrame MC-30 + Extintor PQS 12 kg
 *  - Estación TM-100D7G + PQ200 + Davis Pro2 midiendo gases (SO₂, NO₂, CO, COV) en vereda Norte
 */

window.Mod04AsfaltadoReal = (function () {
    'use strict';

    let scene, camera, renderer, controls, canvasEl;
    let clock = new THREE.Clock();
    let currentStage = 2;
    let progress = 0.28;
    let isPlaying = true;
    let gasControlOn = true;
    let spillControlOn = true;
    let elapsed = 0;

    const Z_LANE = -0.45;
    const STAGES_META = [
        { name: 'Etapa 1: Imprimación Asfáltica (MC-30)', badge: 'ETAPA 1 DE 3 · IMPRIMACIÓN', desc: 'Camión Imprimador EHR-600 aplicando emulsión MC-30 (1.2 L/m²) sobre la base granular compactada, con bandejas antiderrame.' },
        { name: 'Etapa 2: Curado y Secado (24 a 48 h)', badge: 'ETAPA 2 DE 3 · CURADO 24–48 H', desc: 'Cierre vial preventivo con barricadas hasta la evaporación total de solventes y curado del riego de imprimación.' },
        { name: 'Etapa 3: Tendido y Compactación MAC (145 °C)', badge: 'ETAPA 3 DE 3 · ASFALTADO', desc: 'Volquete alimentador, Pavimentadora CAT AP355F, Rodillo Liso SINOMACH y Rodillo Neumático CAT con control térmico ≤ 155 °C.' }
    ];

    let primedMat, primedStrip, primedFullRoad, hotAsphaltStrip, sealedAsphaltStrip;
    let primerTruck, primerWheels = [], primerSprayGeo, primerSprayPhases = [], primerSprayCount = 220;
    let curingProps, pavingConvoyGroup;
    let feederWheels = [], smoothDrum, smoothRearWheels = [], pneuWheels = [];
    let steamGeo, steamMat, steamPhases = [], steamCount = 100;
    let spillTraysGroup, uncontainedPatch, davisAnem;

    function createDecal(text, bg, fg, accent) {
        const c = document.createElement('canvas'); c.width = 512; c.height = 128;
        const ctx = c.getContext('2d');
        ctx.fillStyle = bg; ctx.fillRect(0, 0, 512, 128);
        if (accent) { ctx.fillStyle = accent; ctx.fillRect(0, 96, 512, 18); }
        ctx.fillStyle = fg; ctx.font = '900 50px "Segoe UI", Arial, sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(text, 256, 56);
        const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t;
    }

    function createWheel(r, w, rimHex, tireMat, withLugs) {
        const wg = new THREE.Group();
        const tire = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 22).rotateX(Math.PI / 2), tireMat);
        tire.castShadow = true; wg.add(tire);
        const rim = new THREE.Mesh(
            new THREE.CylinderGeometry(r * 0.56, r * 0.56, w + 0.02, 14).rotateX(Math.PI / 2),
            new THREE.MeshStandardMaterial({ color: rimHex, roughness: 0.3, metalness: 0.65 })
        );
        wg.add(rim);
        if (withLugs !== false) {
            for (let i = 0; i < 10; i++) {
                const a = (i / 10) * Math.PI * 2;
                const lug = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.03, w * 0.85), tireMat);
                lug.position.set(Math.cos(a) * r, Math.sin(a) * r, 0); lug.rotation.z = a; wg.add(lug);
            }
        }
        return wg;
    }

    function buildBaseAndStrips() {
        const baseMat = new THREE.MeshStandardMaterial({ color: 0x9aa0a6, roughness: 0.90 });
        const baseRoad = new THREE.Mesh(new THREE.BoxGeometry(46.0, 0.14, 9.0), baseMat);
        baseRoad.position.set(5.0, -0.07, 0); baseRoad.receiveShadow = true;
        scene.add(baseRoad);

        primedMat = new THREE.MeshStandardMaterial({ color: 0x201a16, roughness: 0.25, metalness: 0.12 });
        // Etapa 0 (Imprimación activa): SOLO el ancho exacto de la flauta del imprimador (4.20 m en Z_LANE)
        primedStrip = new THREE.Mesh(new THREE.BoxGeometry(1, 0.014, 4.20), primedMat);
        primedStrip.position.set(0, 0.008, Z_LANE); primedStrip.receiveShadow = true; primedStrip.visible = false;

        // Etapas 1 y 2 (Curado y Asfaltado): TODA la calzada de 9.0 m ya imprimada y lista de la etapa anterior
        primedFullRoad = new THREE.Mesh(new THREE.BoxGeometry(46.0, 0.014, 8.96), primedMat);
        primedFullRoad.position.set(5.0, 0.008, 0); primedFullRoad.receiveShadow = true; primedFullRoad.visible = false;

        const hotTex = window.PBRTextures.createAsphaltTextures(14, 2);
        // Carpeta caliente: EXACTAMENTE el ancho de la regla extendedora CAT AP355F (4.35 m en Z_LANE)
        hotAsphaltStrip = new THREE.Mesh(
            new THREE.BoxGeometry(1, 0.072, 4.35),
            new THREE.MeshStandardMaterial({ map: hotTex.map, color: 0x1e2024, roughness: 0.78 })
        );
        hotAsphaltStrip.position.set(0, 0.044, Z_LANE); hotAsphaltStrip.receiveShadow = true; hotAsphaltStrip.visible = false;

        // Carpeta sellada: EXACTAMENTE el ancho de paso de los rodillos (2.26 m en Z_LANE)
        sealedAsphaltStrip = new THREE.Mesh(
            new THREE.BoxGeometry(1, 0.076, 2.26),
            new THREE.MeshStandardMaterial({ map: hotTex.map, color: 0x15171a, roughness: 0.45, metalness: 0.12 })
        );
        sealedAsphaltStrip.position.set(0, 0.046, Z_LANE); sealedAsphaltStrip.receiveShadow = true; sealedAsphaltStrip.visible = false;

        scene.add(primedStrip, primedFullRoad, hotAsphaltStrip, sealedAsphaltStrip);
    }

    function buildPrimerTruck() {
        primerTruck = new THREE.Group();
        primerTruck.position.set(14.0, 0, Z_LANE);
        const matNavy = new THREE.MeshStandardMaterial({ color: 0x133a5c, roughness: 0.36 });
        const matWhite = new THREE.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.32 });
        const matYellow = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.4 });
        const matChas = new THREE.MeshStandardMaterial({ color: 0x1f2429, roughness: 0.6 });
        const matTire = new THREE.MeshStandardMaterial({ color: 0x16171a, roughness: 0.88 });

        [{ x: -2.55, z: 0.96 }, { x: -2.55, z: -0.96 }, { x: 0.85, z: 0.98 }, { x: 0.85, z: -0.98 }, { x: 2.05, z: 0.98 }, { x: 2.05, z: -0.98 }].forEach((p) => {
            const w = createWheel(0.50, 0.36, 0xd1d5db, matTire, true);
            w.position.set(p.x, 0.50, p.z); primerTruck.add(w); primerWheels.push(w);
        });
        const chas = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.24, 1.45), matChas); chas.position.set(-0.2, 0.86, 0);
        const cab = new THREE.Mesh(new THREE.BoxGeometry(1.95, 1.85, 2.26), matNavy); cab.position.set(-2.45, 1.88, 0); cab.castShadow = true;
        const win = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.72, 2.08), new THREE.MeshStandardMaterial({ color: 0x1c2833 }));
        win.position.set(-3.41, 2.26, 0);
        const tank = new THREE.Mesh(new THREE.CylinderGeometry(1.04, 1.04, 3.85, 24).rotateZ(Math.PI / 2), matWhite);
        tank.position.set(0.65, 1.98, 0); tank.castShadow = true;
        const capF = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 0.32, 24).rotateZ(Math.PI / 2), matNavy); capF.position.set(-1.32, 1.98, 0);
        const capR = capF.clone(); capR.position.set(2.65, 1.98, 0);
        const dec = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.35), new THREE.MeshStandardMaterial({ map: createDecal('EHR-600 · MC-30', '#133a5c', '#ffffff', null) }));
        dec.position.set(0.65, 2.02, 1.06);
        const pump = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.45, 14).rotateX(Math.PI / 2), matYellow);
        pump.position.set(3.05, 1.35, 0.35);
        [-1.08, 1.08].forEach((z) => {
            const rail = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.22, 0.06), matWhite);
            rail.position.set(-0.8, 0.95, z); primerTruck.add(rail);
        });
        const sprayBar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 4.20), matYellow); sprayBar.position.set(3.38, 0.42, 0);
        primerTruck.add(chas, cab, win, tank, capF, capR, dec, pump, sprayBar);

        primerSprayGeo = new THREE.BufferGeometry();
        primerSprayPhases = Array.from({ length: primerSprayCount }, () => Math.random());
        primerSprayGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(primerSprayCount * 3), 3));
        primerTruck.add(new THREE.Points(primerSprayGeo, new THREE.PointsMaterial({ color: 0x1a1410, size: 0.12, transparent: true, opacity: 0.80, depthWrite: false })));
        scene.add(primerTruck);
    }

    function buildCuringProps() {
        curingProps = new THREE.Group();
        const T = window.PBRTextures;
        const signMat = new THREE.MeshStandardMaterial({
            map: T.createSignTexture('IMPRIMACIÓN FRESCA MC-30', 'CURADO 24 - 48 HORAS · NO TRANSITAR', '#f8fafc', '#b91c1c', '#ea580c')
        });
        const matDark = new THREE.MeshStandardMaterial({ color: 0x1e293b });
        [-10.0, 6.0, 20.0].forEach((bx) => {
            const bar = new THREE.Group(); bar.position.set(bx, 0.01, 0);
            [-1.3, 1.3].forEach((bz) => {
                const p = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.1, 0.08), matDark); p.position.set(0, 0.55, bz); bar.add(p);
            });
            const board = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.78, 2.75), signMat);
            board.position.set(0, 0.82, 0); board.castShadow = true; bar.add(board);
            curingProps.add(bar);
        });
        curingProps.visible = false;
        scene.add(curingProps);
    }

    function buildPavingConvoy() {
        pavingConvoyGroup = new THREE.Group();
        pavingConvoyGroup.position.set(14.0, 0, Z_LANE);
        scene.add(pavingConvoyGroup);

        const matCat = new THREE.MeshStandardMaterial({ color: 0xe6a817, roughness: 0.36, metalness: 0.22 });
        const matYellow = new THREE.MeshStandardMaterial({ color: 0xf4c414, roughness: 0.36 });
        const matBlack = new THREE.MeshStandardMaterial({ color: 0x1a1d21, roughness: 0.6 });
        const matGray = new THREE.MeshStandardMaterial({ color: 0xb0b6be, roughness: 0.42 });
        const matWhite = new THREE.MeshStandardMaterial({ color: 0xf1f3f5, roughness: 0.35 });
        const matSteel = new THREE.MeshStandardMaterial({ color: 0xb0b7bf, roughness: 0.25, metalness: 0.85 });
        const matTire = new THREE.MeshStandardMaterial({ color: 0x16171a, roughness: 0.88 });
        const matGlass = new THREE.MeshPhysicalMaterial({ color: 0x8bc2cf, transparent: true, opacity: 0.44 });

        // 1. VOLQUETE ALIMENTADOR (x_local = -10.8) — Pistón cromado, parabrisas y parrilla completos
        const feeder = new THREE.Group(); feeder.position.set(-10.8, 0, 0);
        const matChrome = new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.18, metalness: 0.9 });
        [{ x: -2.45, z: 0.96 }, { x: -2.45, z: -0.96 }, { x: 0.85, z: 0.98 }, { x: 0.85, z: -0.98 }, { x: 2.05, z: 0.98 }, { x: 2.05, z: -0.98 }].forEach((p) => {
            const w = createWheel(0.50, 0.36, 0xcbd2d9, matTire, true); w.position.set(p.x, 0.50, p.z); feeder.add(w); feederWheels.push(w);
        });
        const fChas = new THREE.Mesh(new THREE.BoxGeometry(6.1, 0.24, 1.45), matBlack); fChas.position.set(-0.15, 0.86, 0);
        const fCab = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.85, 2.26), matWhite); fCab.position.set(-2.35, 1.88, 0); fCab.castShadow = true;
        const fWin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.72, 2.08), new THREE.MeshStandardMaterial({ color: 0x1c2833 }));
        fWin.position.set(-3.31, 2.24, 0);
        const fGrille = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.62, 1.65), matBlack); fGrille.position.set(-3.31, 1.42, 0);
        const hoist = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 2.25, 14), matChrome);
        hoist.position.set(-0.75, 1.85, 0); hoist.rotation.z = 0.22;
        const bedPivot = new THREE.Group(); bedPivot.position.set(2.55, 1.22, 0); bedPivot.rotation.z = -0.42;
        const bedBox = new THREE.Mesh(new THREE.BoxGeometry(4.1, 1.25, 2.32), matGray); bedBox.position.set(-2.05, 0.65, 0); bedBox.castShadow = true;
        const mixP = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.45, 2.1), new THREE.MeshStandardMaterial({ color: 0x151618 }));
        mixP.position.set(-0.65, 1.2, 0);
        bedPivot.add(bedBox, mixP);
        feeder.add(fChas, fCab, fWin, fGrille, hoist, bedPivot);
        pavingConvoyGroup.add(feeder);

        // 2. PAVIMENTADORA CAT AP355F (x_local = -5.4) — Pilares canopy, operador y mezcla en tolva completos
        const paver = new THREE.Group(); paver.position.set(-5.4, 0, 0);
        [-0.95, 0.95].forEach((z) => {
            const tr = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.48, 0.38), matBlack); tr.position.set(0.1, 0.24, z); tr.castShadow = true; paver.add(tr);
        });
        const hFloor = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.22, 2.25), matBlack); hFloor.position.set(-1.35, 0.68, 0);
        const hL = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.92, 0.14), matCat); hL.position.set(-1.35, 1.05, 1.15); hL.castShadow = true;
        const hR = hL.clone(); hR.position.set(-1.35, 1.05, -1.15);
        const mixHop = new THREE.Mesh(new THREE.SphereGeometry(0.95, 14, 10), new THREE.MeshStandardMaterial({ color: 0x151618, roughness: 0.95 }));
        mixHop.scale.set(0.95, 0.48, 1.05); mixHop.position.set(-1.35, 0.95, 0);
        const eng = new THREE.Mesh(new THREE.BoxGeometry(1.85, 1.18, 2.05), matCat); eng.position.set(0.55, 1.15, 0); eng.castShadow = true;
        const pRoof = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.11, 2.15), matCat); pRoof.position.set(0.85, 3.12, 0); pRoof.castShadow = true;
        [[-0.02, 0.92], [-0.02, -0.92], [1.65, 0.92], [1.65, -0.92]].forEach(([px, pz]) => {
            const pil = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.42, 0.06), matBlack);
            pil.position.set(px, 2.40, pz); paver.add(pil);
        });
        const opT = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.55, 0.36), new THREE.MeshStandardMaterial({ color: 0xb7e322 }));
        opT.position.set(0.95, 2.12, 0.45);
        const opH = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 12), new THREE.MeshStandardMaterial({ color: 0xd9a787 }));
        opH.position.set(0.95, 2.52, 0.45);
        const paverDecMat = new THREE.MeshStandardMaterial({ map: createDecal('CAT AP355F', '#e6a817', '#181a1d', '#d94b1e') });
        const decP = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 0.44), paverDecMat); decP.position.set(-1.35, 1.08, 1.23);
        const decPR = decP.clone(); decPR.rotation.y = Math.PI; decPR.position.set(-1.35, 1.08, -1.23);
        const screed = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.45, 4.35), matBlack); screed.position.set(2.25, 0.30, 0); screed.castShadow = true;
        paver.add(hFloor, hL, hR, mixHop, eng, pRoof, opT, opH, decP, decPR, screed);

        // Técnico controlando temperatura (≤ 155 °C) al lado de la regla
        const tTech = new THREE.Group(); tTech.position.set(2.2, 0.05, 2.55);
        const tL = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.78, 0.22), new THREE.MeshStandardMaterial({ color: 0x1e3a5f })); tL.position.y = 0.39;
        const tT = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.54, 0.24), new THREE.MeshStandardMaterial({ color: 0xf97316 })); tT.position.y = 1.05;
        const tH = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), new THREE.MeshStandardMaterial({ color: 0xd9a787 })); tH.position.y = 1.44;
        const tCap = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xffffff })); tCap.position.y = 1.48;
        tTech.add(tL, tT, tH, tCap);
        paver.add(tTech);

        steamGeo = new THREE.BufferGeometry();
        steamPhases = Array.from({ length: steamCount }, () => Math.random());
        steamGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(steamCount * 3), 3));
        steamMat = new THREE.PointsMaterial({ color: 0xf8fafc, size: 0.38, transparent: true, opacity: 0.26, depthWrite: false });
        paver.add(new THREE.Points(steamGeo, steamMat));
        pavingConvoyGroup.add(paver);

        // 3. RODILLO LISO SINOMACH (x_local = +2.4, y = 0.075) — Yugo completo, articulación central, pilares, capó y baliza
        const sRoll = new THREE.Group(); sRoll.position.set(2.4, 0.075, 0);
        smoothDrum = new THREE.Group(); smoothDrum.position.set(-1.65, 0.72, 0);
        const sDrumCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 2.14, 24).rotateX(Math.PI / 2), matSteel);
        sDrumCyl.castShadow = true;
        const sDrumCore = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 2.16, 20).rotateX(Math.PI / 2), matYellow);
        smoothDrum.add(sDrumCyl, sDrumCore);
        sRoll.add(smoothDrum);
        const sinoMat = new THREE.MeshStandardMaterial({ map: createDecal('SINOMACH', '#f4c414', '#181a1d', '#181a1d') });
        const yF = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.72, 2.48), matYellow); yF.position.set(-2.48, 0.76, 0); yF.castShadow = true;
        sRoll.add(yF);
        [-1.18, 1.18].forEach((z) => {
            const ys = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.68, 0.18), matYellow); ys.position.set(-1.65, 0.76, z); ys.castShadow = true;
            const dec = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.44), sinoMat);
            dec.rotation.y = z < 0 ? Math.PI : 0; dec.position.set(-1.65, 0.76, z + (z < 0 ? -0.1 : 0.1));
            sRoll.add(ys, dec);
        });
        const sPivot = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.48, 0.90), matBlack); sPivot.position.set(-0.45, 0.92, 0); sPivot.castShadow = true;
        const rF = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.52, 1.48), matYellow); rF.position.set(0.95, 1.05, 0); rF.castShadow = true;
        const rC = new THREE.Mesh(new THREE.BoxGeometry(1.18, 1.38, 1.32), matGlass); rC.position.set(0.28, 2.02, 0);
        const rR = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.12, 1.44), matBlack); rR.position.set(0.28, 2.75, 0); rR.castShadow = true;
        [[-0.25, 0.64], [-0.25, -0.64], [0.85, 0.64], [0.85, -0.64]].forEach(([px, pz]) => {
            const pil = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.40, 0.08), matBlack);
            pil.position.set(px + 0.28, 2.02, pz); sRoll.add(pil);
        });
        const sHood = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.92, 1.38), matYellow); sHood.position.set(1.55, 1.62, 0); sHood.rotation.z = -0.18; sHood.castShadow = true;
        const sBeacon = new THREE.Mesh(
            new THREE.CylinderGeometry(0.06, 0.07, 0.12, 12),
            new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 0.7 })
        );
        sBeacon.position.set(0.28, 2.86, 0);
        sRoll.add(sPivot, rF, rC, rR, sHood, sBeacon);
        [0.95, -0.95].forEach((z) => {
            const rw = createWheel(0.68, 0.52, 0x2a2e33, matTire, true); rw.position.set(1.48, 0.68, z); sRoll.add(rw); smoothRearWheels.push(rw);
        });
        pavingConvoyGroup.add(sRoll);

        // 4. RODILLO NEUMÁTICO CAT (x_local = +10.2, y = 0.075) — Capó delantero, pilares, capó trasero y decales CAT
        const pRoll = new THREE.Group(); pRoll.position.set(10.2, 0.075, 0);
        [-0.66, -0.22, 0.22, 0.66].forEach((z) => {
            const wf = createWheel(0.54, 0.38, 0x2a2e33, matTire, false); wf.position.set(-1.35, 0.54, z); pRoll.add(wf); pneuWheels.push(wf);
            const wr = createWheel(0.54, 0.38, 0x2a2e33, matTire, false); wr.position.set(1.35, 0.54, z); pRoll.add(wr); pneuWheels.push(wr);
        });
        const pBody = new THREE.Mesh(new THREE.BoxGeometry(3.75, 0.78, 1.88), matCat); pBody.position.set(0, 1.28, 0); pBody.castShadow = true;
        const pFrontHood = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.24, 1.84), matBlack); pFrontHood.position.set(-1.2, 1.72, 0); pFrontHood.rotation.z = 0.16;
        const pCab = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.48, 1.72), matGlass); pCab.position.set(0.15, 2.38, 0);
        const pneuRoof = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.11, 1.82), matBlack); pneuRoof.position.set(0.15, 3.16, 0); pneuRoof.castShadow = true;
        [[-0.55, 0.84], [-0.55, -0.84], [0.85, 0.84], [0.85, -0.84]].forEach(([px, pz]) => {
            const pil = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.50, 0.07), matBlack);
            pil.position.set(px + 0.15, 2.38, pz); pRoll.add(pil);
        });
        const pRearCowl = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.78, 1.78), matCat); pRearCowl.position.set(1.35, 1.92, 0); pRearCowl.rotation.z = -0.35; pRearCowl.castShadow = true;
        const catPneuMat = new THREE.MeshStandardMaterial({ map: createDecal('CAT', '#e6a817', '#181a1d', null) });
        [-0.95, 0.95].forEach((z) => {
            const dec = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.34), catPneuMat);
            dec.rotation.y = z < 0 ? Math.PI : 0; dec.position.set(0.1, 1.32, z); pRoll.add(dec);
        });
        pRoll.add(pBody, pFrontHood, pCab, pneuRoof, pRearCowl);
        pavingConvoyGroup.add(pRoll);
    }

    function buildSpillBayAndGasMonitoring() {
        const T = window.PBRTextures;
        // Bandejas antiderrame MC-30 + Extintor PQS 12 kg en x = -16.2, z = +3.15
        spillTraysGroup = new THREE.Group();
        spillTraysGroup.position.set(-16.2, 0.01, 3.15);
        const tray = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.08, 1.5), new THREE.MeshStandardMaterial({ color: 0x1e293b }));
        tray.position.y = 0.04;
        const rim = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.12, 1.6), new THREE.MeshStandardMaterial({ color: 0xfacc15, wireframe: true }));
        rim.position.y = 0.06;
        const ext = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.62, 12), new THREE.MeshStandardMaterial({ color: 0xdc2626 }));
        ext.position.set(1.2, 0.38, 0);
        const sign = new THREE.Mesh(
            new THREE.BoxGeometry(2.1, 0.62, 0.05),
            new THREE.MeshStandardMaterial({ map: T.createSignTexture('BANDEJA ANTIDERRAME MC-30', 'EXTINTOR PQS 12 KG · CONTINGENCIAS', '#7f1d1d', '#ffffff', '#facc15') })
        );
        sign.position.set(0, 1.35, -0.65);
        spillTraysGroup.add(tray, rim, ext, sign);
        scene.add(spillTraysGroup);

        uncontainedPatch = new THREE.Mesh(
            new THREE.CylinderGeometry(1.1, 1.2, 0.02, 14),
            new THREE.MeshStandardMaterial({ color: 0x110d0a, roughness: 0.15 })
        );
        uncontainedPatch.position.set(-16.2, 0.015, 3.15);
        uncontainedPatch.visible = false;
        scene.add(uncontainedPatch);

        // Estación de Monitoreo en vereda Norte (x = 4.0, z = -6.85) con Tren 100D7G activo
        const mon = new THREE.Group();
        mon.position.set(4.0, 0.18, -6.85);
        const gPost = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.95, 10), new THREE.MeshStandardMaterial({ color: 0x181a1d }));
        gPost.position.set(0, 0.475, 0);
        const gBox = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.56, 0.20), new THREE.MeshStandardMaterial({ color: 0xe12d1c }));
        gBox.position.set(0, 1.25, 0); gBox.castShadow = true;
        const dMast = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.35, 10), new THREE.MeshStandardMaterial({ color: 0xa6aeb8, metalness: 0.8 }));
        dMast.position.set(1.5, 1.175, 0);
        davisAnem = new THREE.Group(); davisAnem.position.set(1.32, 2.40, 0);
        for (let c = 0; c < 3; c++) {
            const a = (c / 3) * Math.PI * 2;
            const cup = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), new THREE.MeshStandardMaterial({ color: 0x181a1d }));
            cup.position.set(Math.cos(a) * 0.11, 0, Math.sin(a) * 0.11); davisAnem.add(cup);
        }
        mon.add(gPost, gBox, dMast, davisAnem);
        scene.add(mon);
    }

    function init(canvasId) {
        canvasEl = document.getElementById(canvasId);
        if (!canvasEl) return;
        renderer = new THREE.WebGLRenderer({ canvas: canvasEl, antialias: true, powerPreference: 'high-performance' });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        renderer.outputEncoding = THREE.sRGBEncoding;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.05;
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;

        scene = new THREE.Scene();
        scene.background = new THREE.Color(0xcbe0f0);
        scene.fog = new THREE.FogExp2(0xcbe0f0, 0.0055);

        camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.1, 220);
        controls = new THREE.OrbitControls(camera, renderer.domElement);
        controls.enableDamping = true; controls.dampingFactor = 0.07;
        controls.maxPolarAngle = Math.PI / 2 - 0.03;
        controls.minDistance = 2.5; controls.maxDistance = 68;

        scene.add(new THREE.HemisphereLight(0xf6fbff, 0x6b6358, 0.94));
        const sun = new THREE.DirectionalLight(0xfff6e6, 1.38);
        sun.position.set(18, 30, 20); sun.castShadow = true;
        sun.shadow.mapSize.set(2048, 2048);
        const d = 38;
        sun.shadow.camera.left = -d; sun.shadow.camera.right = d;
        sun.shadow.camera.top = d; sun.shadow.camera.bottom = -d;
        sun.shadow.bias = -0.0004;
        sun.shadow.normalBias = 0.04;
        scene.add(sun);

        window.EntornoUrbanoTumbes.buildCalleMayorNovoa(scene, { cleanReconstructionBed: true });
        window.ObraProvisionalPMA.buildCompletedPrelimSite(scene);
        buildBaseAndStrips();
        buildPrimerTruck();
        buildCuringProps();
        buildPavingConvoy();
        buildSpillBayAndGasMonitoring();

        setStage(2, true);
        resize();
        window.addEventListener('resize', resize);
        animate();
    }

    function setStage(idx, updateCam) {
        currentStage = Math.max(0, Math.min(2, idx));
        progress = 0.28; isPlaying = true;
        primerTruck.visible = (currentStage === 0);
        curingProps.visible = (currentStage === 1);
        pavingConvoyGroup.visible = (currentStage === 2);

        if (currentStage === 0) {
            primedMat.roughness = 0.22;
            primedFullRoad.visible = false;
            primedStrip.visible = true;
            hotAsphaltStrip.visible = false; sealedAsphaltStrip.visible = false;
            if (updateCam !== false) setCamera('imprimador');
        } else if (currentStage === 1) {
            primedStrip.visible = false;
            primedFullRoad.visible = true;
            hotAsphaltStrip.visible = false; sealedAsphaltStrip.visible = false;
            if (updateCam !== false) setCamera('general');
        } else {
            primedStrip.visible = false;
            primedFullRoad.visible = true;
            primedMat.roughness = 0.80;
            if (updateCam !== false) setCamera('general');
        }
        return STAGES_META[currentStage];
    }

    function updateSim(dt) {
        elapsed += dt;
        if (isPlaying) {
            progress += dt * (currentStage === 1 ? 0.055 : 0.025);
            if (progress > 1.0) progress = 0.05;
        }

        if (currentStage === 0) {
            const newX = 18.0 - 28.0 * progress;
            const dx = primerTruck.position.x - newX;
            primerTruck.position.x = newX;
            primerWheels.forEach((w) => { w.rotation.z += dx / 0.50; });
            const barX = newX + 3.38;
            const len = Math.max(0.1, 27.8 - barX);
            primedStrip.visible = len > 0.2;
            primedStrip.scale.x = len; primedStrip.position.x = barX + len / 2;

            const arr = primerSprayGeo.attributes.position.array;
            for (let i = 0; i < primerSprayCount; i++) {
                if (isPlaying) primerSprayPhases[i] = (primerSprayPhases[i] + dt * 2.4) % 1;
                const u = primerSprayPhases[i];
                arr[i * 3] = 3.38 + u * 0.45;
                arr[i * 3 + 1] = 0.42 * (1 - u) + 0.01;
                arr[i * 3 + 2] = ((i % 20) / 19 - 0.5) * 4.0 * (1 + u * 0.12);
            }
            primerSprayGeo.attributes.position.needsUpdate = true;
        } else if (currentStage === 1) {
            primedMat.roughness = 0.22 + 0.58 * progress;
        } else {
            const newX = 14.5 - 18.5 * progress;
            const dx = pavingConvoyGroup.position.x - newX;
            pavingConvoyGroup.position.x = newX;
            if (isPlaying) {
                feederWheels.forEach((w) => { w.rotation.z += dx / 0.50; });
                smoothRearWheels.forEach((w) => { w.rotation.z += dx / 0.68; });
                smoothDrum.rotation.z += dx / 0.72;
                smoothDrum.position.y = 0.72 + Math.sin(elapsed * 40.0) * 0.008;
                pneuWheels.forEach((w) => { w.rotation.z += dx / 0.54; });
            }
            const screedX = newX - 3.15;
            const hotLen = Math.max(0.1, 27.8 - screedX);
            hotAsphaltStrip.visible = hotLen > 0.2;
            hotAsphaltStrip.scale.x = hotLen; hotAsphaltStrip.position.x = screedX + hotLen / 2;

            const pneuX = newX + 11.55;
            const sealLen = Math.max(0.1, 27.8 - pneuX);
            sealedAsphaltStrip.visible = sealLen > 0.2;
            sealedAsphaltStrip.scale.x = sealLen; sealedAsphaltStrip.position.x = pneuX + sealLen / 2;

            const sArr = steamGeo.attributes.position.array;
            for (let i = 0; i < steamCount; i++) {
                if (isPlaying) steamPhases[i] = (steamPhases[i] + dt * (gasControlOn ? 0.55 : 1.0)) % 1;
                const u = steamPhases[i];
                sArr[i * 3] = (i % 2 === 0 ? 2.25 : -1.35) + Math.sin(i * 4.1) * 0.45;
                sArr[i * 3 + 1] = 0.55 + u * (gasControlOn ? 1.35 : 2.6);
                sArr[i * 3 + 2] = Math.cos(i * 2.9) * (i % 2 === 0 ? 1.8 : 0.8);
            }
            steamGeo.attributes.position.needsUpdate = true;
        }
        if (davisAnem) davisAnem.rotation.y += dt * 5.2;
        if (window.onMod04Progress) window.onMod04Progress(progress, currentStage);
    }

    function togglePlay() { isPlaying = !isPlaying; return isPlaying; }
    function reset() { progress = 0.08; isPlaying = true; updateSim(0.01); return true; }
    function toggleGasControl() {
        gasControlOn = !gasControlOn;
        steamMat.color.setHex(gasControlOn ? 0xf8fafc : 0x302c26);
        steamMat.opacity = gasControlOn ? 0.24 : 0.72;
        steamMat.size = gasControlOn ? 0.38 : 0.72;
        return gasControlOn;
    }
    function toggleSpillControl() {
        spillControlOn = !spillControlOn;
        spillTraysGroup.visible = spillControlOn;
        uncontainedPatch.visible = !spillControlOn;
        return spillControlOn;
    }

    function setCamera(mode) {
        if (mode === 'imprimador') {
            if (currentStage !== 0) setStage(0, false);
            const px = primerTruck.position.x;
            camera.position.set(px + 6.5, 3.0, 6.2);
            controls.target.set(px + 0.5, 1.3, Z_LANE);
        } else if (mode === 'pavimentadora') {
            if (currentStage !== 2) setStage(2, false);
            const cx = pavingConvoyGroup.position.x;
            camera.position.set(cx - 8.2, 3.2, 6.2);
            controls.target.set(cx - 7.5, 1.4, Z_LANE);
        } else if (mode === 'rodillos') {
            if (currentStage !== 2) setStage(2, false);
            const cx = pavingConvoyGroup.position.x;
            camera.position.set(cx + 5.8, 3.2, 6.4);
            controls.target.set(cx + 6.0, 1.25, Z_LANE);
        } else if (mode === 'monitoreo_gases') {
            camera.position.set(4.5, 2.15, -2.5);
            controls.target.set(4.0, 1.35, -6.85);
        } else {
            const tx = currentStage === 0 ? primerTruck.position.x : (currentStage === 2 ? pavingConvoyGroup.position.x : 2.0);
            camera.position.set(tx - 2.5, 8.8, 15.0);
            controls.target.set(tx, 1.0, Z_LANE);
        }
        controls.update();
    }

    function resize() {
        if (!canvasEl || !renderer) return;
        const parent = canvasEl.parentElement;
        const w = parent.clientWidth || 800, h = parent.clientHeight || 550;
        camera.aspect = w / h; camera.updateProjectionMatrix(); renderer.setSize(w, h);
    }

    function animate() {
        requestAnimationFrame(animate);
        updateSim(Math.min(clock.getDelta(), 0.05));
        controls.update();
        renderer.render(scene, camera);
    }

    return { init, setStage, togglePlay, reset, toggleGasControl, toggleSpillControl, setCamera, resize, STAGES_META };
})();
