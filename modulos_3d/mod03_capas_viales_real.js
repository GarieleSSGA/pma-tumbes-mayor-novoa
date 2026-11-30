/**
 * mod03_capas_viales_real.js
 * Módulo 03 3D: Conformación de Subrasante, Subbase y Base Granular (Mes 2 del Cronograma PMA)
 * sobre la reconstrucción 3D de la Calle Mayor Novoa (Cercado de Tumbes):
 *  - 3 Capas estructurales seleccionables (Subrasante 95%, Subbase 98%, Base Chancada 100% Proctor)
 *  - Convoy sincronizado de 3 maquinarias:
 *      1. Motoniveladora CAT (perfilado con cuchilla)
 *      2. Camión Cisterna de Riego TR-01 (aspersión de agua para control de polvo y humedad óptima)
 *      3. Rodillo Vibratorio SINOMACH (compactación con tambor vibratorio)
 *  - Ensayo de Densidad de Campo (Cono de Arena + técnico) detrás del rodillo
 *  - Verificación de Maquinaria ≤ 4 años + Diésel DB5 S-50 (TR-02)
 */

window.Mod03CapasVialesReal = (function () {
    'use strict';

    let scene, camera, renderer, controls, canvasEl;
    let clock = new THREE.Clock();
    let isPlaying = true;
    let progress = 0.25;
    let currentLayer = 0;
    let sprayOn = true;
    let fuelOk = true;
    let elapsed = 0;

    const speed = 0.030;
    const startX = 14.8;
    const endX = -6.0;
    const stripStartX = 27.6;
    const stripWidth = 8.90;
    const Z_LANE = -0.45;

    const LAYERS_META = [
        { name: 'Capa 1: Subrasante (Tierra Natural)', req: '≥ 95% Proctor', desc: 'Escarificado, humedecimiento y compactación del terreno natural antes de colocar material granular.' },
        { name: 'Capa 2: Subbase Granular (Piedra Gruesa)', req: '≥ 98% Proctor', desc: 'Extendido, riego de control de polvo (TR-01) y compactación de subbase granular.' },
        { name: 'Capa 3: Base Granular (Piedra Fina Chancada)', req: '≥ 100% Proctor', desc: 'Conformación final de base chancada lista para imprimación asfáltica MC-30.' }
    ];

    let layerSets = [];
    let ungradedMat, spreadMat, wetMat, compactedMat;
    let ungradedStrip, spreadStrip, wetStrip, compactedStrip;
    let convoyGroup, graderWheels = [], tankerWheels = [], rollerRearWheels = [], rollerDrum;
    let sprayGeo, sprayPhases = [], sprayCount = 220, sprayGroup;
    let dustGeo, dustMat, exhaustGeo, exhaustMat;
    let densityTest, davisAnem;

    function createLayerTex(type) {
        const c = document.createElement('canvas');
        c.width = 512; c.height = 512;
        const ctx = c.getContext('2d');
        if (type === 'subrasante') {
            ctx.fillStyle = '#6e5035'; ctx.fillRect(0, 0, 512, 512);
            for (let i = 0; i < 6000; i++) {
                ctx.fillStyle = Math.random() > 0.5 ? 'rgba(138,104,70,0.42)' : 'rgba(66,46,28,0.42)';
                ctx.fillRect(Math.random() * 512, Math.random() * 512, 2.5, 2);
            }
        } else if (type === 'subbase') {
            ctx.fillStyle = '#7d756b'; ctx.fillRect(0, 0, 512, 512);
            const shades = ['#9b9388', '#686056', '#8a8278', '#564f46', '#a8a196'];
            for (let i = 0; i < 1600; i++) {
                const x = Math.random() * 512, y = Math.random() * 512, r = 4 + Math.random() * 7;
                ctx.fillStyle = shades[i % shades.length];
                ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + r, y + (Math.random() - 0.5) * r);
                ctx.lineTo(x + r * 0.6, y + r); ctx.lineTo(x - r * 0.4, y + r * 0.7); ctx.closePath(); ctx.fill();
            }
        } else {
            ctx.fillStyle = '#9aa0a6'; ctx.fillRect(0, 0, 512, 512);
            const shades = ['#b4bac0', '#7e858c', '#c7ccd1', '#697077', '#8c939b'];
            for (let i = 0; i < 5500; i++) {
                const sz = 2 + Math.random() * 3.5;
                ctx.fillStyle = shades[i % shades.length];
                ctx.fillRect(Math.random() * 512, Math.random() * 512, sz, sz * 0.85);
            }
        }
        const map = new THREE.CanvasTexture(c);
        map.wrapS = THREE.RepeatWrapping; map.wrapT = THREE.RepeatWrapping;
        map.repeat.set(12, 3); map.encoding = THREE.sRGBEncoding;
        const bumpMap = new THREE.CanvasTexture(c);
        bumpMap.wrapS = THREE.RepeatWrapping; bumpMap.wrapT = THREE.RepeatWrapping;
        bumpMap.repeat.set(12, 3);
        return { map, bumpMap };
    }

    function createDecal(text, bg, fg, accent) {
        const c = document.createElement('canvas'); c.width = 512; c.height = 128;
        const ctx = c.getContext('2d');
        ctx.fillStyle = bg; ctx.fillRect(0, 0, 512, 128);
        if (accent) { ctx.fillStyle = accent; ctx.fillRect(0, 96, 512, 18); }
        ctx.fillStyle = fg; ctx.font = '900 52px "Segoe UI", Arial, sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(text, 256, 56);
        const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t;
    }

    function createHeavyWheel(r, w, rimHex, tireMat) {
        const wg = new THREE.Group();
        const tire = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 22).rotateX(Math.PI / 2), tireMat);
        tire.castShadow = true; wg.add(tire);
        const rim = new THREE.Mesh(
            new THREE.CylinderGeometry(r * 0.56, r * 0.56, w + 0.02, 14).rotateX(Math.PI / 2),
            new THREE.MeshStandardMaterial({ color: rimHex, roughness: 0.35, metalness: 0.45 })
        );
        wg.add(rim);
        for (let i = 0; i < 10; i++) {
            const a = (i / 10) * Math.PI * 2;
            const lug = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, w * 0.88), tireMat);
            lug.position.set(Math.cos(a) * r, Math.sin(a) * r, 0); lug.rotation.z = a;
            wg.add(lug);
        }
        return wg;
    }

    function buildLayersAndStrip() {
        layerSets = [createLayerTex('subrasante'), createLayerTex('subbase'), createLayerTex('base')];
        ungradedMat = new THREE.MeshStandardMaterial({ map: layerSets[0].map, bumpMap: layerSets[0].bumpMap, bumpScale: 0.04, roughness: 0.94 });
        spreadMat = new THREE.MeshStandardMaterial({
            map: layerSets[1].map, bumpMap: layerSets[1].bumpMap, bumpScale: 0.05, roughness: 0.92,
            polygonOffset: true, polygonOffsetFactor: -1
        });
        wetMat = new THREE.MeshStandardMaterial({
            map: layerSets[0].map, bumpMap: layerSets[0].bumpMap, bumpScale: 0.03, color: 0x6f7378, roughness: 0.52, metalness: 0.08,
            polygonOffset: true, polygonOffsetFactor: -2
        });
        compactedMat = new THREE.MeshStandardMaterial({
            map: layerSets[0].map, bumpMap: layerSets[0].bumpMap, bumpScale: 0.015, color: 0xb2b7bc, roughness: 0.72,
            polygonOffset: true, polygonOffsetFactor: -3
        });

        // Fondo de la etapa anterior (46 m x 8.90 m): Marrón en Capas 1 y 2, Subbase en Capa 3
        ungradedStrip = new THREE.Mesh(new THREE.BoxGeometry(46.0, 0.10, stripWidth), ungradedMat);
        ungradedStrip.position.set(5.0, -0.05, 0); ungradedStrip.receiveShadow = true;

        // Franja de material NUEVO dispersado por la cuchilla de la Motoniveladora CAT (4.30 m en Z_LANE)
        spreadStrip = new THREE.Mesh(new THREE.BoxGeometry(1, 0.018, 4.30), spreadMat);
        spreadStrip.position.set(0, 0.010, Z_LANE); spreadStrip.receiveShadow = true; spreadStrip.visible = false;

        // Franja humedecida: EXACTAMENTE el ancho de la flauta regadora de la cisterna (4.20 m en Z_LANE)
        wetStrip = new THREE.Mesh(new THREE.BoxGeometry(1, 0.014, 4.20), wetMat);
        wetStrip.position.set(0, 0.022, Z_LANE); wetStrip.receiveShadow = true; wetStrip.visible = false;

        // Franja compactada: EXACTAMENTE el ancho del tambor del rodillo SINOMACH (2.28 m en Z_LANE)
        compactedStrip = new THREE.Mesh(new THREE.BoxGeometry(1, 0.016, 2.28), compactedMat);
        compactedStrip.position.set(0, 0.032, Z_LANE); compactedStrip.receiveShadow = true; compactedStrip.visible = false;

        scene.add(ungradedStrip, spreadStrip, wetStrip, compactedStrip);
    }

    function buildConvoy() {
        convoyGroup = new THREE.Group();
        convoyGroup.position.set(startX, 0, Z_LANE);
        scene.add(convoyGroup);

        const matCat = new THREE.MeshStandardMaterial({ color: 0xe6a817, roughness: 0.38, metalness: 0.22 });
        const matYellow = new THREE.MeshStandardMaterial({ color: 0xf4c414, roughness: 0.36, metalness: 0.2 });
        const matBlack = new THREE.MeshStandardMaterial({ color: 0x1e2126, roughness: 0.55, metalness: 0.35 });
        const matTire = new THREE.MeshStandardMaterial({ color: 0x17181b, roughness: 0.88 });
        const matSteel = new THREE.MeshStandardMaterial({ color: 0x9aa2ab, roughness: 0.3, metalness: 0.78 });
        const matGlass = new THREE.MeshPhysicalMaterial({ color: 0x8ab8c4, transparent: true, opacity: 0.45, roughness: 0.1 });

        // 1. MOTONIVELADORA CAT (x_local = -8.2) — Geometría completa sin huecos
        const grader = new THREE.Group();
        grader.position.set(-8.2, 0, 0);
        [
            { x: -2.85, z: 0.92 }, { x: -2.85, z: -0.92 },
            { x: 0.95, z: 0.95 }, { x: 0.95, z: -0.95 },
            { x: 2.25, z: 0.95 }, { x: 2.25, z: -0.95 }
        ].forEach((p) => {
            const w = createHeavyWheel(0.58, 0.42, 0xe6a817, matTire);
            w.position.set(p.x, 0.58, p.z); grader.add(w); graderWheels.push(w);
        });
        [-0.72, 0.72].forEach((z) => {
            const tandem = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.42, 0.32), matCat);
            tandem.position.set(1.6, 0.62, z); tandem.castShadow = true; grader.add(tandem);
        });
        const frontAxle = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 1.85), matCat);
        frontAxle.position.set(-2.85, 0.62, 0);
        const nosePost = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.05, 0.52), matCat);
        nosePost.position.set(-2.82, 1.25, 0); nosePost.castShadow = true;
        const neck = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.36, 0.44), matCat);
        neck.position.set(-1.35, 1.62, 0); neck.rotation.z = -0.14; neck.castShadow = true;
        const topBeam = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.14, 0.46), matBlack);
        topBeam.position.set(-1.32, 1.84, 0); topBeam.rotation.z = -0.14;
        const cabG = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.48, 1.28), matGlass);
        cabG.position.set(0.15, 2.15, 0);
        const roofG = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.12, 1.42), matCat);
        roofG.position.set(0.15, 2.94, 0); roofG.castShadow = true;
        [[-0.4, 0.62], [-0.4, -0.62], [0.7, 0.62], [0.7, -0.62]].forEach(([px, pz]) => {
            const pil = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.52, 0.08), matBlack);
            pil.position.set(px + 0.15, 2.15, pz); grader.add(pil);
        });
        const hood = new THREE.Mesh(new THREE.BoxGeometry(2.05, 1.15, 1.32), matCat);
        hood.position.set(1.75, 1.65, 0); hood.castShadow = true;
        const catMat = new THREE.MeshStandardMaterial({ map: createDecal('CAT', '#e6a817', '#181a1d', '#181a1d') });
        const decL = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.45), catMat); decL.position.set(1.75, 1.78, 0.67);
        const decR = decL.clone(); decR.rotation.y = Math.PI; decR.position.set(1.75, 1.78, -0.67);
        const exG = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.85, 10), matBlack); exG.position.set(1.15, 2.55, 0.35);
        const circle = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.14, 18), matBlack);
        circle.position.set(-1.15, 0.72, 0);
        [-0.45, 0.45].forEach((z) => {
            const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.95, 10), matBlack);
            cyl.position.set(-1.05, 1.18, z); grader.add(cyl);
        });
        const bladeGroup = new THREE.Group();
        bladeGroup.position.set(-1.15, 0.32, 0); bladeGroup.rotation.y = 0.42;
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.56, 3.45), matCat); blade.castShadow = true;
        const cutEdge = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 3.46), matSteel); cutEdge.position.y = -0.26;
        bladeGroup.add(blade, cutEdge);
        grader.add(frontAxle, nosePost, neck, topBeam, cabG, roofG, hood, decL, decR, exG, circle, bladeGroup);
        convoyGroup.add(grader);

        // 2. CAMIÓN CISTERNA DE RIEGO TR-01 (x_local = 0.0)
        const tanker = new THREE.Group();
        const matGreen = new THREE.MeshStandardMaterial({ color: 0x1b5e38, roughness: 0.42 });
        const matWhite = new THREE.MeshStandardMaterial({ color: 0xf1f3f5, roughness: 0.32 });
        [
            { x: -2.55, z: 0.96 }, { x: -2.55, z: -0.96 },
            { x: 0.85, z: 0.98 }, { x: 0.85, z: -0.98 },
            { x: 2.05, z: 0.98 }, { x: 2.05, z: -0.98 }
        ].forEach((p) => {
            const w = createHeavyWheel(0.50, 0.36, 0xbec4cc, matTire);
            w.position.set(p.x, 0.50, p.z); tanker.add(w); tankerWheels.push(w);
        });
        const chas = new THREE.Mesh(new THREE.BoxGeometry(6.3, 0.24, 1.45), matBlack); chas.position.set(-0.2, 0.86, 0);
        const cabT = new THREE.Mesh(new THREE.BoxGeometry(1.95, 1.82, 2.24), matWhite); cabT.position.set(-2.45, 1.88, 0); cabT.castShadow = true;
        const winT = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.72, 2.06), new THREE.MeshStandardMaterial({ color: 0x1c2833 }));
        winT.position.set(-3.41, 2.25, 0);
        const grilleT = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.62, 1.65), matBlack);
        grilleT.position.set(-3.41, 1.42, 0);
        const tank = new THREE.Mesh(new THREE.CylinderGeometry(1.04, 1.04, 4.15, 24).rotateZ(Math.PI / 2), matSteel);
        tank.position.set(0.75, 1.98, 0); tank.castShadow = true;
        const capF = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 0.25, 24).rotateZ(Math.PI / 2), matGreen);
        capF.position.set(-1.35, 1.98, 0);
        const capR = capF.clone(); capR.position.set(2.85, 1.98, 0);
        const rearBox = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.15, 0.75), matGreen);
        rearBox.position.set(3.02, 1.42, 0);
        const ladderL = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.45, 8), matSteel);
        ladderL.position.set(3.06, 2.45, 0.22);
        const ladderR = ladderL.clone(); ladderR.position.set(3.06, 2.45, -0.22);
        const tankDecal = new THREE.Mesh(
            new THREE.PlaneGeometry(2.6, 0.55),
            new THREE.MeshStandardMaterial({ map: createDecal('RIEGO POLVO · TR-01', '#1b5e38', '#ffffff', '#34d399') })
        );
        tankDecal.position.set(0.75, 2.02, 1.06);
        const sprayBar = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 4.20, 12).rotateX(Math.PI / 2), matBlack);
        sprayBar.position.set(3.28, 0.52, 0);
        tanker.add(chas, cabT, winT, grilleT, tank, capF, capR, rearBox, ladderL, ladderR, tankDecal, sprayBar);

        // Abanicos de agua visibles + gotas animadas
        sprayGroup = new THREE.Group();
        const fanMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false });
        for (let sz = -1.6; sz <= 1.61; sz += 0.8) {
            const fan = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.65, 12, 1, true), fanMat);
            fan.position.set(3.45, 0.25, sz); fan.rotation.z = 0.32;
            sprayGroup.add(fan);
        }
        sprayGeo = new THREE.BufferGeometry();
        sprayPhases = Array.from({ length: sprayCount }, () => Math.random());
        sprayGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(sprayCount * 3), 3));
        sprayGroup.add(new THREE.Points(sprayGeo, new THREE.PointsMaterial({ color: 0xbae6fd, size: 0.14, transparent: true, opacity: 0.72, depthWrite: false })));
        tanker.add(sprayGroup);
        convoyGroup.add(tanker);

        // 3. RODILLO VIBRATORIO SINOMACH (x_local = +8.4) — Articulación central, pilares y baliza completos
        const roller = new THREE.Group();
        roller.position.set(8.4, 0, 0);
        rollerDrum = new THREE.Group();
        rollerDrum.position.set(-1.65, 0.72, 0);
        const drumCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 2.14, 28).rotateX(Math.PI / 2), matSteel);
        drumCyl.castShadow = true;
        const drumCore = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 2.16, 22).rotateX(Math.PI / 2), matYellow);
        rollerDrum.add(drumCyl, drumCore);
        roller.add(rollerDrum);

        const sinoMat = new THREE.MeshStandardMaterial({ map: createDecal('SINOMACH', '#f4c414', '#181a1d', '#181a1d') });
        const yokeF = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.72, 2.48), matYellow); yokeF.position.set(-2.48, 0.76, 0); yokeF.castShadow = true;
        roller.add(yokeF);
        [-1.18, 1.18].forEach((z) => {
            const ys = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.68, 0.18), matYellow); ys.position.set(-1.65, 0.76, z); ys.castShadow = true;
            const dec = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.44), sinoMat);
            dec.rotation.y = z < 0 ? Math.PI : 0; dec.position.set(-1.65, 0.76, z + (z < 0 ? -0.1 : 0.1));
            roller.add(ys, dec);
        });
        // Articulación central negra conectando tambor y chasis trasero (sin hueco!)
        const pivot = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.48, 0.90), matBlack);
        pivot.position.set(-0.45, 0.92, 0); pivot.castShadow = true;
        const rFrame = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.52, 1.48), matYellow); rFrame.position.set(0.95, 1.05, 0); rFrame.castShadow = true;
        const rCab = new THREE.Mesh(new THREE.BoxGeometry(1.18, 1.38, 1.32), matGlass); rCab.position.set(0.28, 2.02, 0);
        const rRoof = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.12, 1.44), matBlack); rRoof.position.set(0.28, 2.75, 0); rRoof.castShadow = true;
        [[-0.25, 0.64], [-0.25, -0.64], [0.85, 0.64], [0.85, -0.64]].forEach(([px, pz]) => {
            const pil = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.40, 0.08), matBlack);
            pil.position.set(px + 0.28, 2.02, pz); roller.add(pil);
        });
        const rHood = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.92, 1.38), matYellow); rHood.position.set(1.55, 1.62, 0); rHood.rotation.z = -0.18; rHood.castShadow = true;
        const rEx = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.75, 10), matBlack); rEx.position.set(1.42, 2.38, -0.30);
        const beacon = new THREE.Mesh(
            new THREE.CylinderGeometry(0.06, 0.07, 0.12, 12),
            new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 0.7 })
        );
        beacon.position.set(0.28, 2.86, 0);
        roller.add(pivot, rFrame, rCab, rRoof, rHood, rEx, beacon);
        [0.95, -0.95].forEach((z) => {
            const rw = createHeavyWheel(0.68, 0.52, 0x2a2e33, matTire);
            rw.position.set(1.48, 0.68, z); roller.add(rw); rollerRearWheels.push(rw);
        });
        convoyGroup.add(roller);

        // Polvo + escapes diésel
        dustGeo = new THREE.BufferGeometry();
        const dPos = new Float32Array(140 * 3);
        for (let i = 0; i < 140; i++) {
            dPos[i * 3] = (i < 70 ? -9.3 : 6.8) + (Math.random() - 0.5) * 2.4;
            dPos[i * 3 + 1] = 0.15 + Math.random() * 1.3;
            dPos[i * 3 + 2] = (Math.random() - 0.5) * 3.0;
        }
        dustGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3));
        dustMat = new THREE.PointsMaterial({ color: 0xa1886a, size: 0.70, transparent: true, opacity: 0.16, depthWrite: false });
        convoyGroup.add(new THREE.Points(dustGeo, dustMat));

        exhaustGeo = new THREE.BufferGeometry();
        const exPos = new Float32Array(60 * 3);
        for (let i = 0; i < 60; i++) {
            exPos[i * 3] = (i < 30 ? -7.05 : 9.8) + Math.random() * 0.7;
            exPos[i * 3 + 1] = 2.95 + Math.random() * 1.5;
            exPos[i * 3 + 2] = (i < 30 ? 0.35 : -0.3) + (Math.random() - 0.5) * 0.35;
        }
        exhaustGeo.setAttribute('position', new THREE.BufferAttribute(exPos, 3));
        exhaustMat = new THREE.PointsMaterial({ color: 0xd1d5db, size: 0.44, transparent: true, opacity: 0.12, depthWrite: false });
        convoyGroup.add(new THREE.Points(exhaustGeo, exhaustMat));
    }

    function buildDensityAndSupport() {
        // Ensayo de Densidad de Campo (Cono de Arena) en x = 23.2, z = -0.45
        densityTest = new THREE.Group();
        densityTest.position.set(23.2, 0.01, Z_LANE);
        const matAlum = new THREE.MeshStandardMaterial({ color: 0xd1d5db, metalness: 0.8, roughness: 0.28 });
        const plate = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.025, 0.42), matAlum); plate.position.y = 0.0125;
        const coneL = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.20, 18), matAlum); coneL.position.y = 0.12;
        const jug = new THREE.Mesh(
            new THREE.CylinderGeometry(0.13, 0.13, 0.34, 18),
            new THREE.MeshPhysicalMaterial({ color: 0xfef3c7, transparent: true, opacity: 0.78 })
        );
        jug.position.y = 0.50;
        const box = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.18, 0.32), new THREE.MeshStandardMaterial({ color: 0xeab308 }));
        box.position.set(0.65, 0.09, 0.45);
        // Técnico laboratorista
        const legs = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.82, 0.22), new THREE.MeshStandardMaterial({ color: 0x1e3a5f }));
        legs.position.set(-0.65, 0.41, -0.55);
        const vest = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.58, 0.24), new THREE.MeshStandardMaterial({ color: 0xb7e322 }));
        vest.position.set(-0.65, 1.11, -0.55);
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 12), new THREE.MeshStandardMaterial({ color: 0xd9a787 }));
        head.position.set(-0.65, 1.52, -0.55);
        const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xffffff }));
        helmet.position.set(-0.65, 1.56, -0.55);
        densityTest.add(plate, coneL, jug, box, legs, vest, head, helmet);
        scene.add(densityTest);

        // Estación de monitoreo compacta en vereda Norte (x = 5.0, z = -6.85)
        const mon = new THREE.Group();
        mon.position.set(5.0, 0.18, -6.85);
        const pq = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.38, 0.28), new THREE.MeshStandardMaterial({ color: 0xf1f5f9 }));
        pq.position.set(-1.3, 1.2, 0);
        const pqP = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.0, 8), new THREE.MeshStandardMaterial({ color: 0x181a1d }));
        pqP.position.set(-1.3, 0.5, 0);
        const dMast = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.35, 10), new THREE.MeshStandardMaterial({ color: 0xa6aeb8, metalness: 0.8 }));
        dMast.position.set(1.2, 1.175, 0);
        davisAnem = new THREE.Group(); davisAnem.position.set(1.02, 2.40, 0);
        for (let c = 0; c < 3; c++) {
            const a = (c / 3) * Math.PI * 2;
            const cup = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), new THREE.MeshStandardMaterial({ color: 0x181a1d }));
            cup.position.set(Math.cos(a) * 0.11, 0, Math.sin(a) * 0.11); davisAnem.add(cup);
        }
        mon.add(pq, pqP, dMast, davisAnem);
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
        sun.shadow.bias = -0.0015;
        sun.shadow.normalBias = 0.06;
        scene.add(sun);

        window.EntornoUrbanoTumbes.buildCalleMayorNovoa(scene, { cleanReconstructionBed: true });
        window.ObraProvisionalPMA.buildCompletedPrelimSite(scene);
        buildLayersAndStrip();
        buildConvoy();
        buildDensityAndSupport();

        setLayer(0, false);
        setCamera('general');
        resize();
        window.addEventListener('resize', resize);
        animate();
    }

    function setLayer(idx, resetProg) {
        currentLayer = Math.max(0, Math.min(2, idx));
        // Fondo: Etapa 0 (Subrasante) = Marrón; Etapa 1 (Subbase) = Marrón (de la etapa anterior!); Etapa 2 (Base) = Subbase (piedra gruesa lista!)
        const bgSet = layerSets[Math.max(0, currentLayer - 1)];
        const activeSet = layerSets[currentLayer];
        ungradedMat.map = bgSet.map; ungradedMat.bumpMap = bgSet.bumpMap; ungradedMat.needsUpdate = true;
        [spreadMat, wetMat, compactedMat].forEach((m) => {
            m.map = activeSet.map; m.bumpMap = activeSet.bumpMap; m.needsUpdate = true;
        });
        const elev = currentLayer * 0.035;
        ungradedStrip.position.y = -0.05 + elev;
        spreadStrip.position.y = 0.010 + elev;
        wetStrip.position.y = 0.022 + elev;
        compactedStrip.position.y = 0.032 + elev;
        convoyGroup.position.y = elev;
        densityTest.position.y = elev + 0.04;
        if (resetProg !== false) { progress = 0.25; isPlaying = true; }
        return LAYERS_META[currentLayer];
    }

    function updateSim(dt) {
        if (!convoyGroup) return;
        elapsed += dt;
        const prevX = convoyGroup.position.x;
        if (isPlaying) {
            progress += speed * dt;
            if (progress > 1.0) progress = 0.05;
        }
        const newX = startX + (endX - startX) * progress;
        const dx = prevX - newX;
        convoyGroup.position.x = newX;

        if (isPlaying && Math.abs(dx) < 1.5) {
            graderWheels.forEach((w) => { w.rotation.z += dx / 0.58; });
            tankerWheels.forEach((w) => { w.rotation.z += dx / 0.50; });
            rollerRearWheels.forEach((w) => { w.rotation.z += dx / 0.68; });
            rollerDrum.rotation.z += dx / 0.72;
            rollerDrum.position.y = 0.72 + Math.sin(elapsed * 42.0) * 0.008;
        }

        // Franja de material dispersado detrás de la cuchilla de la Motoniveladora CAT (x_local = -9.35) en Capas 2 y 3
        const bladeWorldX = newX - 9.35;
        const spreadLen = Math.max(0.1, stripStartX - bladeWorldX);
        spreadStrip.visible = (currentLayer > 0) && spreadLen > 0.2;
        if (spreadStrip.visible) { spreadStrip.scale.x = spreadLen; spreadStrip.position.x = bladeWorldX + spreadLen / 2; }

        const sprayWorldX = newX + 3.28;
        const wetLen = Math.max(0.1, stripStartX - sprayWorldX);
        wetStrip.visible = sprayOn && wetLen > 0.2;
        if (wetStrip.visible) { wetStrip.scale.x = wetLen; wetStrip.position.x = sprayWorldX + wetLen / 2; }

        const drumWorldX = newX + 6.75;
        const compLen = Math.max(0.1, stripStartX - drumWorldX);
        compactedStrip.visible = compLen > 0.2;
        if (compactedStrip.visible) { compactedStrip.scale.x = compLen; compactedStrip.position.x = drumWorldX + compLen / 2; }

        densityTest.visible = (drumWorldX < 21.5);

        const dArr = dustGeo.attributes.position.array;
        for (let i = 0; i < dArr.length / 3; i++) {
            dArr[i * 3 + 1] += dt * (sprayOn ? 0.35 : 0.90);
            if (dArr[i * 3 + 1] > (sprayOn ? 0.9 : 2.1)) dArr[i * 3 + 1] = 0.15 + Math.random() * 0.25;
        }
        dustGeo.attributes.position.needsUpdate = true;

        const exArr = exhaustGeo.attributes.position.array;
        for (let i = 0; i < exArr.length / 3; i++) {
            exArr[i * 3 + 1] += dt * (fuelOk ? 1.0 : 1.5);
            if (exArr[i * 3 + 1] > 4.7) exArr[i * 3 + 1] = 2.95 + Math.random() * 0.2;
        }
        exhaustGeo.attributes.position.needsUpdate = true;

        if (sprayOn) {
            const sArr = sprayGeo.attributes.position.array;
            for (let i = 0; i < sprayCount; i++) {
                if (isPlaying) sprayPhases[i] = (sprayPhases[i] + dt * 2.2) % 1;
                const u = sprayPhases[i];
                sArr[i * 3] = 3.28 + u * 0.65;
                sArr[i * 3 + 1] = 0.52 * (1 - u) + 0.02;
                sArr[i * 3 + 2] = ((i % 20) / 19 - 0.5) * 4.0 * (1 + u * 0.15);
            }
            sprayGeo.attributes.position.needsUpdate = true;
        }
        if (davisAnem) davisAnem.rotation.y += dt * 5.2;
        if (window.onMod03Progress) window.onMod03Progress(progress, densityTest.visible, LAYERS_META[currentLayer].req);
    }

    function togglePlay() { isPlaying = !isPlaying; return isPlaying; }
    function reset() { progress = 0.05; isPlaying = true; updateSim(0.01); return true; }
    function toggleSpray() {
        sprayOn = !sprayOn;
        sprayGroup.visible = sprayOn;
        dustMat.opacity = sprayOn ? 0.16 : 0.65;
        return sprayOn;
    }
    function toggleFuel() {
        fuelOk = !fuelOk;
        exhaustMat.color.setHex(fuelOk ? 0xd1d5db : 0x1c1e22);
        exhaustMat.opacity = fuelOk ? 0.12 : 0.72;
        exhaustMat.size = fuelOk ? 0.44 : 0.76;
        return fuelOk;
    }
    function setCamera(mode) {
        const cx = convoyGroup ? convoyGroup.position.x : startX;
        const cy = convoyGroup ? convoyGroup.position.y : 0;
        if (mode === 'motoniveladora') {
            camera.position.set(cx - 13.0, cy + 2.8, 4.8);
            controls.target.set(cx - 8.2, cy + 1.15, Z_LANE);
        } else if (mode === 'cisterna') {
            camera.position.set(cx + 5.8, cy + 2.6, 4.6);
            controls.target.set(cx + 1.5, cy + 1.15, Z_LANE);
        } else if (mode === 'rodillo') {
            camera.position.set(cx + 4.8, cy + 2.6, 4.6);
            controls.target.set(cx + 8.4, cy + 1.15, Z_LANE);
        } else if (mode === 'densidad') {
            densityTest.visible = true;
            camera.position.set(25.2, cy + 1.85, 2.8);
            controls.target.set(23.2, cy + 0.6, Z_LANE);
        } else {
            camera.position.set(cx - 2.0, cy + 8.5, 14.8);
            controls.target.set(cx + 0.5, cy + 1.0, Z_LANE);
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

    return { init, setLayer, togglePlay, reset, toggleSpray, toggleFuel, setCamera, resize, LAYERS_META };
})();
