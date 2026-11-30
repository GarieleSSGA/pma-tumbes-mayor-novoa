/**
 * mod02_fresadora_real.js
 * Módulo 02 3D: Fresado Asfáltico (Wirtgen W 210 Fi) + Volquete + Control de Polvo y Gases
 * sobre la reconstrucción 3D de la Calle Mayor Novoa (Tumbes):
 *  - Convoy avanzando sobre la pista destruida (z = -1.45), fresando baches y dejando subbase escarificada
 *  - Sistema visible de aspersión interna de agua (boquillas azules, abanicos de agua y gotas TR-01)
 *  - Volquete con montículo creciente, chorro parabólico y toldo húmedo (TR-04)
 *  - Bahía de Mantenimiento Preventivo (TR-02): Técnico cambiando filtros de aire y combustible +
 *    Surtidor de Diésel DB5 S-50 (<50 ppm azufre) de Grifo Certificado sobre bandeja antiderrame
 *  - Estación PQ200 + 100D7G + Davis midiendo en la vereda Norte durante el fresado
 */

window.Mod02FresadoraReal = (function () {
    'use strict';

    let scene, camera, renderer, controls, canvasEl;
    let clock = new THREE.Clock();
    let isPlaying = true;
    let progress = 0.28;
    const speed = 0.042;
    const startX = 16.5;
    const endX = -2.5;
    const cutStartX = 24.5;
    const Z_LANE = -1.45;

    let sprayOn = true;
    let fuelFilterOk = true;
    let tarpOn = true;

    let potholes = [];
    let milledGroup, milledTex;
    let convoyGroup, drumGroup, beltTex, beltChunks = [];
    let truckWheels = [], moundGroup, tarpMesh;
    let waterGroup, waterGeo, dustGroup, dustGeo;
    let exhaustMillerGeo, exhaustMillerMat, exhaustTruckGeo, exhaustTruckMat;
    let streamGeo, streamPhases = [], streamCount = 130, streamTipLocal;
    let mechArm, davisAnem;

    function createWirtgenDecal(text, bgColor, textColor, stripeColor) {
        const c = document.createElement('canvas');
        c.width = 512; c.height = 128;
        const ctx = c.getContext('2d');
        ctx.fillStyle = bgColor;
        ctx.fillRect(0, 0, 512, 128);
        if (stripeColor) {
            ctx.fillStyle = stripeColor;
            ctx.fillRect(0, 14, 512, 12);
            ctx.fillStyle = '#333840';
            ctx.fillRect(0, 28, 512, 5);
        }
        ctx.fillStyle = textColor;
        ctx.font = 'bold 42px "Segoe UI", Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, 256, 78);
        const tex = new THREE.CanvasTexture(c);
        tex.encoding = THREE.sRGBEncoding;
        return tex;
    }

    function createMilledTex() {
        const c = document.createElement('canvas');
        c.width = 512; c.height = 512;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#6d5137';
        ctx.fillRect(0, 0, 512, 512);
        for (let y = 0; y < 512; y += 6) {
            ctx.fillStyle = (y % 12 === 0) ? '#5c422b' : '#664a31';
            ctx.fillRect(0, y, 512, 3);
            ctx.fillStyle = '#483320';
            ctx.fillRect(0, y + 3, 512, 2);
        }
        for (let i = 0; i < 6000; i++) {
            ctx.fillStyle = Math.random() > 0.45 ? 'rgba(143,115,84,0.42)' : 'rgba(62,43,27,0.42)';
            ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
        }
        const map = new THREE.CanvasTexture(c);
        map.wrapS = THREE.RepeatWrapping; map.wrapT = THREE.RepeatWrapping;
        map.repeat.set(8, 2); map.encoding = THREE.sRGBEncoding;
        return map;
    }

    function createRibbedBeltTex() {
        const c = document.createElement('canvas');
        c.width = 256; c.height = 256;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#181a1d'; ctx.fillRect(0, 0, 256, 256);
        ctx.strokeStyle = '#2d3138'; ctx.lineWidth = 6;
        for (let y = 0; y < 256; y += 32) {
            ctx.beginPath(); ctx.moveTo(0, y + 16); ctx.lineTo(128, y); ctx.lineTo(256, y + 16); ctx.stroke();
        }
        const t = new THREE.CanvasTexture(c);
        t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping;
        t.repeat.set(1, 10); t.encoding = THREE.sRGBEncoding;
        return t;
    }

    function buildMilledStrip() {
        milledTex = createMilledTex();
        const milledMat = new THREE.MeshStandardMaterial({ map: milledTex, bumpMap: milledTex, bumpScale: 0.05, roughness: 0.92 });
        milledGroup = new THREE.Group();
        const slab = new THREE.Mesh(new THREE.BoxGeometry(1, 0.036, 2.20), milledMat);
        slab.position.set(0, 0.018, Z_LANE);
        slab.receiveShadow = true;
        milledGroup.add(slab);

        const edgeMat = new THREE.MeshStandardMaterial({ color: 0x3a2a1d, roughness: 0.95 });
        const eN = new THREE.Mesh(new THREE.BoxGeometry(1, 0.052, 0.06), edgeMat);
        eN.position.set(0, 0.026, Z_LANE - 1.12);
        const eS = new THREE.Mesh(new THREE.BoxGeometry(1, 0.052, 0.06), edgeMat);
        eS.position.set(0, 0.026, Z_LANE + 1.12);
        milledGroup.add(eN, eS);
        milledGroup.visible = false;
        scene.add(milledGroup);
    }

    function buildConvoy() {
        convoyGroup = new THREE.Group();
        convoyGroup.position.set(startX, 0, 0);
        scene.add(convoyGroup);

        const matWhite = new THREE.MeshStandardMaterial({ color: 0xecedf0, roughness: 0.35, metalness: 0.15 });
        const matCharcoal = new THREE.MeshStandardMaterial({ color: 0x2c3138, roughness: 0.55, metalness: 0.45 });
        const matDarkSteel = new THREE.MeshStandardMaterial({ color: 0x1a1d22, roughness: 0.65, metalness: 0.6 });
        const matRubber = new THREE.MeshStandardMaterial({ color: 0x16171a, roughness: 0.9 });
        const matOrange = new THREE.MeshStandardMaterial({ color: 0xd94b1e, roughness: 0.4 });
        const matYellow = new THREE.MeshStandardMaterial({ color: 0xe6a119, roughness: 0.45 });
        const matChrome = new THREE.MeshStandardMaterial({ color: 0xd0d7de, roughness: 0.2, metalness: 0.9 });
        const matBluePipe = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.3, metalness: 0.4 });
        const matGlass = new THREE.MeshPhysicalMaterial({ color: 0xc2d4e0, transparent: true, opacity: 0.32, roughness: 0.1 });

        // --------------------------------------------------------------------
        // A. FRESADORA WIRTGEN W 210 Fi (centrada en z = Z_LANE)
        // --------------------------------------------------------------------
        const miller = new THREE.Group();
        miller.position.set(0, 0, Z_LANE + 0.55); // Offset porque el modelo original está centrado en z = -0.55
        convoyGroup.add(miller);

        function createTrack(x, z, isRear) {
            const tr = new THREE.Group();
            tr.position.set(x, 0, z);
            const belt = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.44, 0.32), matRubber);
            belt.position.y = 0.22; belt.castShadow = true; tr.add(belt);
            const wGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.33, 18).rotateX(Math.PI / 2);
            const wf = new THREE.Mesh(wGeo, matRubber); wf.position.set(-0.52, 0.22, 0);
            const wr = new THREE.Mesh(wGeo, matRubber); wr.position.set(0.52, 0.22, 0);
            const frame = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.18, 0.36), matYellow); frame.position.y = 0.23;
            const legH = isRear ? 0.52 : 0.48;
            const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, legH, 14), matCharcoal);
            leg.position.y = 0.42 + legH / 2; leg.castShadow = true;
            const piston = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.26, 12), matChrome);
            piston.position.y = 0.35;
            tr.add(wf, wr, frame, leg, piston);
            return tr;
        }
        miller.add(createTrack(1.75, 0.38, false));
        miller.add(createTrack(1.75, -1.48, false));
        miller.add(createTrack(5.65, 0.38, true));
        miller.add(createTrack(5.65, -1.48, true));

        const drumHousing = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.88, 2.12), matCharcoal);
        drumHousing.position.set(3.85, 0.44, -0.55); drumHousing.castShadow = true;
        miller.add(drumHousing);

        // Tambor fresador giratorio con picas naranjas
        drumGroup = new THREE.Group();
        drumGroup.position.set(3.85, 0.36, -0.55);
        drumGroup.add(new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 2.02, 24).rotateX(Math.PI / 2), matDarkSteel));
        const toothGeo = new THREE.ConeGeometry(0.032, 0.09, 6);
        for (let i = 0; i < 14; i++) {
            const ang = (i / 14) * Math.PI * 2;
            const t = new THREE.Mesh(toothGeo, matOrange);
            t.position.set(Math.cos(ang) * 0.38, Math.sin(ang) * 0.38, ((i % 7) - 3) * 0.28);
            t.rotation.z = ang - Math.PI / 2;
            drumGroup.add(t);
        }
        miller.add(drumGroup);

        // Chasis y carrocería Wirtgen
        const lowerFrame = new THREE.Mesh(new THREE.BoxGeometry(4.9, 0.42, 1.98), matCharcoal);
        lowerFrame.position.set(3.7, 0.86, -0.55); lowerFrame.castShadow = true;
        miller.add(lowerFrame);

        const noseShape = new THREE.Shape();
        noseShape.moveTo(0, 0); noseShape.lineTo(1.75, 0); noseShape.lineTo(1.75, 1.05);
        noseShape.lineTo(0.55, 0.92); noseShape.lineTo(0, 0.48); noseShape.closePath();
        const nose = new THREE.Mesh(new THREE.ExtrudeGeometry(noseShape, { depth: 1.96, bevelEnabled: false }), matWhite);
        nose.position.set(1.45, 0.98, -1.53); nose.castShadow = true;
        miller.add(nose);

        const rearBody = new THREE.Mesh(new THREE.BoxGeometry(2.05, 1.18, 2.02), matWhite);
        rearBody.position.set(5.35, 1.62, -0.55); rearBody.castShadow = true;
        miller.add(rearBody);

        const wirtgenTex = createWirtgenDecal('WIRTGEN W 210 Fi', '#ecedf0', '#1f2328', '#d94b1e');
        const panelL = new THREE.Mesh(new THREE.PlaneGeometry(1.85, 0.48), new THREE.MeshStandardMaterial({ map: wirtgenTex }));
        panelL.position.set(5.35, 1.85, 0.47);
        const panelR = panelL.clone();
        panelR.rotation.y = Math.PI; panelR.position.set(5.35, 1.85, -1.57);
        miller.add(panelL, panelR);

        // Tanque de agua azul integrado + barras y 8 boquillas visibles de aspersión (TR-01)
        const waterTank = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.42, 1.80), matBluePipe);
        waterTank.position.set(2.45, 1.72, -0.55); waterTank.castShadow = true;
        const tankLbl = new THREE.Mesh(
            new THREE.PlaneGeometry(0.90, 0.24),
            new THREE.MeshStandardMaterial({ map: createWirtgenDecal('ASPERSIÓN TR-01', '#0284c7', '#ffffff', null) })
        );
        tankLbl.position.set(2.45, 1.72, 0.36);
        miller.add(waterTank, tankLbl);

        // Barra rociadora frontal del tambor + 5 boquillas + manguera azul
        const sprayBar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.25, 10).rotateX(Math.PI / 2), matBluePipe);
        sprayBar.position.set(2.96, 0.62, -0.55);
        miller.add(sprayBar);

        const sprayHose = new THREE.Mesh(
            new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
                new THREE.Vector3(2.45, 1.52, 0.32),
                new THREE.Vector3(2.65, 1.05, 0.52),
                new THREE.Vector3(2.96, 0.62, 0.48)
            ]), 12, 0.025, 8, false),
            matBluePipe
        );
        miller.add(sprayHose);

        // Tubo de escape trasero
        const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.72, 12), matDarkSteel);
        exhaust.position.set(5.8, 2.52, -0.15);
        miller.add(exhaust);

        // Operador + Canopy
        const platform = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.12, 2.04), matCharcoal);
        platform.position.set(3.75, 1.62, -0.55);
        const roof = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.11, 2.16), matCharcoal);
        roof.position.set(3.78, 3.35, -0.55); roof.castShadow = true;
        miller.add(platform, roof);
        [[3.02, 2.48, 0.45], [3.02, 2.48, -1.55], [4.52, 2.48, 0.45], [4.52, 2.48, -1.55]].forEach(([px, py, pz]) => {
            const p = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.72, 0.06), matDarkSteel);
            p.position.set(px, py, pz); miller.add(p);
        });
        const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.03, 1.45, 1.94), matGlass);
        windshield.position.set(3.04, 2.55, -0.55);
        const opBody = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.95, 0.36), new THREE.MeshStandardMaterial({ color: 0xb7e322 }));
        opBody.position.set(3.85, 2.18, -0.15);
        const opHead = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 12), new THREE.MeshStandardMaterial({ color: 0xd9a787 }));
        opHead.position.set(3.85, 2.78, -0.15);
        miller.add(windshield, opBody, opHead);

        // Faja transportadora inclinada (6.45 m)
        const conveyorGroup = new THREE.Group();
        conveyorGroup.position.set(1.45, 0.95, -0.55);
        conveyorGroup.rotation.z = -0.44;
        const convLength = 6.45;
        const convBed = new THREE.Mesh(new THREE.BoxGeometry(convLength, 0.28, 0.86), matCharcoal);
        convBed.position.set(-convLength / 2, 0, 0); convBed.castShadow = true;
        const convSideMat = new THREE.MeshStandardMaterial({ map: createWirtgenDecal('WIRTGEN', '#3b414a', '#e6e8eb', null) });
        const sideL = new THREE.Mesh(new THREE.BoxGeometry(convLength, 0.36, 0.06), convSideMat);
        sideL.position.set(-convLength / 2, 0.16, 0.45);
        const sideR = sideL.clone(); sideR.position.set(-convLength / 2, 0.16, -0.45);
        beltTex = createRibbedBeltTex();
        const beltMesh = new THREE.Mesh(new THREE.PlaneGeometry(convLength - 0.1, 0.78), new THREE.MeshStandardMaterial({ map: beltTex, roughness: 0.85 }));
        beltMesh.rotation.x = -Math.PI / 2; beltMesh.position.set(-convLength / 2, 0.16, 0);
        conveyorGroup.add(convBed, sideL, sideR, beltMesh);

        const chunkGeo = new THREE.DodecahedronGeometry(0.11, 0);
        const chunkMat = new THREE.MeshStandardMaterial({ color: 0x16171a, roughness: 0.95 });
        for (let i = 0; i < 16; i++) {
            const ch = new THREE.Mesh(chunkGeo, chunkMat);
            ch.scale.set(1.2, 0.55, 1.4);
            ch.position.set(-0.4 - i * 0.36, 0.21, Math.sin(i * 2.1) * 0.18);
            conveyorGroup.add(ch);
            beltChunks.push({ mesh: ch, u: i / 16 });
        }
        miller.add(conveyorGroup);

        streamTipLocal = new THREE.Vector3(
            1.45 - Math.cos(0.44) * convLength,
            0.95 + Math.sin(0.44) * convLength + 0.12,
            Z_LANE
        );

        // --- SISTEMA VISIBLE DE ASPERSIÓN DE AGUA (Boquillas + Abanicos translúcidos + Gotas) ---
        waterGroup = new THREE.Group();
        const fanMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false });
        for (let nz = -1.45; nz <= 0.36; nz += 0.45) {
            const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.032, 0.08, 8), matChrome);
            nozzle.position.set(2.96, 0.57, nz);
            nozzle.rotation.z = -0.35;
            waterGroup.add(nozzle);

            const fan = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.62, 12, 1, true), fanMat);
            fan.position.set(3.08, 0.28, nz);
            fan.rotation.z = -0.32;
            waterGroup.add(fan);
        }
        // Boquilla y abanico adicional en la punta de descarga de la faja
        const tipNoz = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.10, 8), matBluePipe);
        tipNoz.position.set(streamTipLocal.x + 0.15, streamTipLocal.y + 0.12, -0.55);
        const tipFan = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.05, 14, 1, true), fanMat);
        tipFan.position.set(streamTipLocal.x - 0.15, streamTipLocal.y - 0.35, -0.55);
        waterGroup.add(tipNoz, tipFan);

        waterGeo = new THREE.BufferGeometry();
        const wPos = new Float32Array(180 * 3);
        for (let i = 0; i < 180; i++) {
            const atTip = i > 130;
            wPos[i * 3] = (atTip ? streamTipLocal.x - 0.2 : 3.25) + (Math.random() - 0.5) * 1.4;
            wPos[i * 3 + 1] = (atTip ? streamTipLocal.y - 0.6 : 0.10) + Math.random() * 0.65;
            wPos[i * 3 + 2] = -0.55 + (Math.random() - 0.5) * 2.1;
        }
        waterGeo.setAttribute('position', new THREE.BufferAttribute(wPos, 3));
        waterGroup.add(new THREE.Points(waterGeo, new THREE.PointsMaterial({ color: 0xbae6fd, size: 0.14, transparent: true, opacity: 0.72, depthWrite: false })));
        miller.add(waterGroup);

        // Nube de polvo pesada (solo visible si se apaga la aspersión)
        dustGroup = new THREE.Group();
        dustGeo = new THREE.BufferGeometry();
        const dPos = new Float32Array(180 * 3);
        for (let i = 0; i < 180; i++) {
            const atTip = i > 125;
            dPos[i * 3] = (atTip ? streamTipLocal.x - 0.3 : 3.85) + (Math.random() - 0.5) * 2.5;
            dPos[i * 3 + 1] = (atTip ? 3.2 : 0.35) + Math.random() * 2.2;
            dPos[i * 3 + 2] = -0.55 + (Math.random() - 0.5) * 2.8;
        }
        dustGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3));
        dustGroup.add(new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: 0xa18666, size: 0.78, transparent: true, opacity: 0.62, depthWrite: false })));
        dustGroup.visible = false;
        miller.add(dustGroup);

        // Escape diésel de la Fresadora
        exhaustMillerGeo = new THREE.BufferGeometry();
        const emPos = new Float32Array(50 * 3);
        for (let i = 0; i < 50; i++) {
            emPos[i * 3] = 5.8 + Math.random() * 0.6;
            emPos[i * 3 + 1] = 2.88 + Math.random() * 1.8;
            emPos[i * 3 + 2] = -0.15 + (Math.random() - 0.5) * 0.35;
        }
        exhaustMillerGeo.setAttribute('position', new THREE.BufferAttribute(emPos, 3));
        exhaustMillerMat = new THREE.PointsMaterial({ color: 0xd1d5db, size: 0.44, transparent: true, opacity: 0.12, depthWrite: false });
        miller.add(new THREE.Points(exhaustMillerGeo, exhaustMillerMat));

        // --------------------------------------------------------------------
        // B. VOLQUETE DELANTERO CON TOLDO HÚMEDO (TR-04) Y ESCAPE VERTICAL
        // --------------------------------------------------------------------
        const truck = new THREE.Group();
        truck.position.set(0, 0, Z_LANE + 0.55);
        convoyGroup.add(truck);

        const matGray = new THREE.MeshStandardMaterial({ color: 0x9fa5ad, roughness: 0.42, metalness: 0.35 });
        const matChassis = new THREE.MeshStandardMaterial({ color: 0x262a30, roughness: 0.65, metalness: 0.5 });
        const matCab = new THREE.MeshStandardMaterial({ color: 0xf1f3f5, roughness: 0.32 });
        const matRim = new THREE.MeshStandardMaterial({ color: 0xbac0c7, roughness: 0.3, metalness: 0.75 });

        function addWheelPair(x, isDual) {
            const ax = new THREE.Group();
            ax.position.set(x, 0.52, -0.55);
            const zs = isDual ? [1.02, 0.68, -0.68, -1.02] : [1.0, -1.0];
            zs.forEach((zPos) => {
                const wg = new THREE.Group(); wg.position.set(0, 0, zPos);
                const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.32, 22).rotateX(Math.PI / 2), matRubber);
                tire.castShadow = true;
                const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.34, 14).rotateX(Math.PI / 2), matRim);
                wg.add(tire, rim);
                ax.add(wg);
                truckWheels.push(wg);
            });
            truck.add(ax);
        }
        addWheelPair(-5.1, true); addWheelPair(-6.45, true); addWheelPair(-8.9, true); addWheelPair(-11.1, false);

        const bedFloor = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.18, 2.42), matGray);
        bedFloor.position.set(-6.85, 1.12, -0.55); bedFloor.castShadow = true;
        const bedSideL = new THREE.Mesh(new THREE.BoxGeometry(5.5, 1.38, 0.12), matGray);
        bedSideL.position.set(-6.85, 1.88, 0.62); bedSideL.castShadow = true;
        const bedSideR = bedSideL.clone(); bedSideR.position.set(-6.85, 1.88, -1.72);
        const stripeL = new THREE.Mesh(new THREE.BoxGeometry(5.48, 0.11, 0.14), matOrange);
        stripeL.position.set(-6.85, 1.92, 0.62);
        const stripeR = stripeL.clone(); stripeR.position.set(-6.85, 1.92, -1.72);
        const tailgate = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.36, 2.38), matGray);
        tailgate.position.set(-4.15, 1.88, -0.55);
        const frontWall = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.48, 2.42), matGray);
        frontWall.position.set(-9.55, 1.94, -0.55);
        const cab = new THREE.Mesh(new THREE.BoxGeometry(2.15, 1.85, 2.36), matCab);
        cab.position.set(-10.85, 1.95, -0.55); cab.castShadow = true;
        const winCab = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.78, 2.18), new THREE.MeshStandardMaterial({ color: 0x1b2631 }));
        winCab.position.set(-11.90, 2.35, -0.55);
        const truckPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 1.25, 10), matChrome);
        truckPipe.position.set(-9.75, 2.85, 0.45);
        truck.add(bedFloor, bedSideL, bedSideR, stripeL, stripeR, tailgate, frontWall, cab, winCab, truckPipe);

        moundGroup = new THREE.Group();
        moundGroup.position.set(-6.85, 1.25, -0.55);
        const m1 = new THREE.Mesh(new THREE.SphereGeometry(1.05, 16, 12), new THREE.MeshStandardMaterial({ color: 0x1b1d20, roughness: 0.96 }));
        m1.scale.set(1.75, 0.85, 0.94); m1.position.y = 0.35;
        moundGroup.add(m1);
        truck.add(moundGroup);

        tarpMesh = new THREE.Mesh(
            new THREE.BoxGeometry(5.38, 0.09, 2.38),
            new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.72 })
        );
        tarpMesh.position.set(-6.85, 2.61, -0.55);
        tarpMesh.castShadow = true;
        truck.add(tarpMesh);

        // Escape diésel del Volquete
        exhaustTruckGeo = new THREE.BufferGeometry();
        const etPos = new Float32Array(45 * 3);
        for (let i = 0; i < 45; i++) {
            etPos[i * 3] = -9.75 + Math.random() * 0.5;
            etPos[i * 3 + 1] = 3.45 + Math.random() * 1.7;
            etPos[i * 3 + 2] = 0.45 + (Math.random() - 0.5) * 0.3;
        }
        exhaustTruckGeo.setAttribute('position', new THREE.BufferAttribute(etPos, 3));
        exhaustTruckMat = new THREE.PointsMaterial({ color: 0xd1d5db, size: 0.42, transparent: true, opacity: 0.12, depthWrite: false });
        truck.add(new THREE.Points(exhaustTruckGeo, exhaustTruckMat));

        // Chorro parabólico de RAP desde punta de faja hacia la tolva
        streamGeo = new THREE.BufferGeometry();
        streamGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(streamCount * 3), 3));
        streamPhases = Array.from({ length: streamCount }, () => Math.random());
        convoyGroup.add(new THREE.Points(streamGeo, new THREE.PointsMaterial({ color: 0x16171b, size: 0.24, transparent: true, opacity: 0.94 })));
    }

    // ========================================================================
    // BAHÍA DE MANTENIMIENTO PREVENTIVO (TR-02): FILTROS + DIÉSEL DB5 S-50
    // Ubicada en x = -14.8, z = +2.65 (sobre bandeja antiderrame, separada del carril de fresado)
    // ========================================================================
    function buildMaintenanceAndFuelBay() {
        const T = window.PBRTextures;
        const bay = new THREE.Group();
        bay.position.set(-14.8, 0.0, 2.65);

        const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.6, roughness: 0.38 });
        const yellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.5 });

        // Bandeja metálica antiderrame impermeable
        const tray = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.08, 2.3), new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 }));
        tray.position.y = 0.04; tray.receiveShadow = true;
        bay.add(tray);
        [[0, -1.10, 5.2, 0.10], [0, 1.10, 5.2, 0.10], [-2.55, 0, 0.10, 2.3], [2.55, 0, 0.10, 2.3]].forEach(([bx, bz, bw, bd]) => {
            const b = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.14, bd), yellowMat);
            b.position.set(bx, 0.09, bz); bay.add(b);
        });

        // 1. Surtidor / Skid de Diésel DB5 S-50 (< 50 ppm azufre) de Grifo Certificado
        const tank = new THREE.Mesh(
            new THREE.BoxGeometry(1.55, 1.25, 1.05),
            new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.4, metalness: 0.2 })
        );
        tank.position.set(-1.35, 0.72, 0); tank.castShadow = true;
        bay.add(tank);

        const dieselSign = new THREE.Mesh(
            new THREE.BoxGeometry(1.65, 0.62, 0.05),
            new THREE.MeshStandardMaterial({ map: T.createSignTexture('DIÉSEL DB5 S-50 (<50 ppm)', 'GRIFO CERTIFICADO · BAJO AZUFRE', '#064e3b', '#ffffff', '#34d399') })
        );
        dieselSign.position.set(-1.35, 1.72, 0); dieselSign.castShadow = true;
        bay.add(dieselSign);

        const pump = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.92, 0.36), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 }));
        pump.position.set(-0.32, 0.54, 0.25); pump.castShadow = true;
        bay.add(pump);

        // 2. Mesa de trabajo + Filtros de Aire y Combustible (nuevos y usados) + Técnico en EPP
        const bench = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.88, 0.85), steelMat);
        bench.position.set(1.25, 0.52, -0.35); bench.castShadow = true;
        bay.add(bench);

        // Filtro de Aire cilíndrico limpio (amarillo/blanco) y Filtro de Combustible nuevo
        const airFilterNew = new THREE.Mesh(
            new THREE.CylinderGeometry(0.14, 0.14, 0.34, 16),
            new THREE.MeshStandardMaterial({ color: 0xfde047, roughness: 0.5 })
        );
        airFilterNew.position.set(0.82, 1.14, -0.35); airFilterNew.castShadow = true;
        const fuelFilterNew = new THREE.Mesh(
            new THREE.CylinderGeometry(0.075, 0.075, 0.22, 14),
            new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.35 })
        );
        fuelFilterNew.position.set(1.16, 1.07, -0.35);
        // Filtro usado sucio separado en bandeja roja para ir al cilindro de Residuos Peligrosos
        const dirtyFilter = new THREE.Mesh(
            new THREE.CylinderGeometry(0.13, 0.13, 0.30, 14),
            new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.9 })
        );
        dirtyFilter.position.set(1.75, 1.12, -0.35);
        const toolbox = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.24, 0.24), new THREE.MeshStandardMaterial({ color: 0xdc2626 }));
        toolbox.position.set(1.48, 1.08, -0.45);
        bay.add(airFilterNew, fuelFilterNew, dirtyFilter, toolbox);

        const filterSign = new THREE.Mesh(
            new THREE.BoxGeometry(2.15, 0.68, 0.05),
            new THREE.MeshStandardMaterial({ map: T.createSignTexture('CAMBIO DE FILTROS (TR-02)', 'AIRE Y COMBUSTIBLE · CONTROL DE GASES', '#1e3a8a', '#ffffff', '#60a5fa') })
        );
        filterSign.position.set(1.25, 1.98, -0.68); filterSign.castShadow = true;
        bay.add(filterSign);

        // Técnico Mecánico en EPP revisando y cambiando los filtros
        const tech = new THREE.Group();
        tech.position.set(1.18, 0.08, 0.38);
        const legs = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.78, 0.24), new THREE.MeshStandardMaterial({ color: 0x1e3a5f }));
        legs.position.y = 0.39; legs.castShadow = true;
        const torso = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.56, 0.26), new THREE.MeshStandardMaterial({ color: 0xf97316 }));
        torso.position.y = 1.06; torso.castShadow = true;
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 12), new THREE.MeshStandardMaterial({ color: 0xd9a787 }));
        head.position.y = 1.46;
        const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.135, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xffffff }));
        helmet.position.y = 1.50;

        mechArm = new THREE.Group();
        mechArm.position.set(0.22, 1.24, -0.10);
        const armMesh = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.45, 0.11), new THREE.MeshStandardMaterial({ color: 0x1e3a5f }));
        armMesh.position.set(0, -0.18, -0.18);
        armMesh.rotation.x = Math.PI / 3;
        mechArm.add(armMesh);
        tech.add(legs, torso, head, helmet, mechArm);
        bay.add(tech);

        scene.add(bay);
    }

    // Estación de Monitoreo PQ200 + 100D7G + Davis en vereda Norte midiendo durante el fresado
    function buildSidewalkMonitoring() {
        const mon = new THREE.Group();
        mon.position.set(4.0, 0.18, -6.85);
        const matBlack = new THREE.MeshStandardMaterial({ color: 0x181a1d, roughness: 0.5 });
        const matWhite = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.35 });
        const matRed = new THREE.MeshStandardMaterial({ color: 0xe12d1c, roughness: 0.4 });
        const matSteel = new THREE.MeshStandardMaterial({ color: 0xa6aeb8, metalness: 0.8, roughness: 0.3 });

        // PQ200 compacto (partículas PM10/PM2.5)
        const pqPost = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 1.05, 10), matBlack);
        pqPost.position.set(-1.4, 0.525, 0);
        const pqBox = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.38, 0.28), matWhite);
        pqBox.position.set(-1.4, 1.22, 0); pqBox.castShadow = true;
        const pqMast = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.88, 12), matSteel);
        pqMast.position.set(-1.3, 1.85, 0);
        const pqHead = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.13, 0.10, 16), matBlack);
        pqHead.position.set(-1.3, 2.32, 0);
        mon.add(pqPost, pqBox, pqMast, pqHead);

        // Tren 100D7G (gases)
        const gPost = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.95, 10), matBlack);
        gPost.position.set(0, 0.475, 0);
        const gBox = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.54, 0.20), matRed);
        gBox.position.set(0, 1.25, 0); gBox.castShadow = true;
        mon.add(gPost, gBox);

        // Davis Pro2
        const dMast = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.028, 2.35, 12), matSteel);
        dMast.position.set(1.4, 1.175, 0);
        davisAnem = new THREE.Group();
        davisAnem.position.set(1.22, 2.40, 0);
        for (let c = 0; c < 3; c++) {
            const a = (c / 3) * Math.PI * 2;
            const cup = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), matBlack);
            cup.position.set(Math.cos(a) * 0.11, 0, Math.sin(a) * 0.11);
            davisAnem.add(cup);
        }
        mon.add(dMast, davisAnem);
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
        controls.enableDamping = true;
        controls.dampingFactor = 0.07;
        controls.maxPolarAngle = Math.PI / 2 - 0.03;
        controls.minDistance = 2.5;
        controls.maxDistance = 68;

        scene.add(new THREE.HemisphereLight(0xf6fbff, 0x6b6358, 0.94));
        const sun = new THREE.DirectionalLight(0xfff6e6, 1.38);
        sun.position.set(18, 30, 20);
        sun.castShadow = true;
        sun.shadow.mapSize.set(2048, 2048);
        const d = 38;
        sun.shadow.camera.left = -d; sun.shadow.camera.right = d;
        sun.shadow.camera.top = d; sun.shadow.camera.bottom = -d;
        sun.shadow.bias = -0.0005;
        scene.add(sun);

        const city = window.EntornoUrbanoTumbes.buildCalleMayorNovoa(scene);
        potholes = city.potholes || [];
        window.ObraProvisionalPMA.buildCompletedPrelimSite(scene);
        buildMilledStrip();
        buildConvoy();
        buildMaintenanceAndFuelBay();
        buildSidewalkMonitoring();

        updateSimulation(0.01);
        setCamera('convoy');
        resize();
        window.addEventListener('resize', resize);
        animate();
    }

    function updateSimulation(dt) {
        if (!convoyGroup) return;
        const prevX = convoyGroup.position.x;
        if (isPlaying) {
            progress += speed * dt;
            if (progress > 1.0) {
                progress = 0.0;
                potholes.forEach((p) => { p.group.visible = true; });
            }
        }
        const newX = startX + (endX - startX) * progress;
        const dx = prevX - newX;
        convoyGroup.position.x = newX;

        if (isPlaying && Math.abs(dx) < 1.5) {
            truckWheels.forEach((w) => { w.rotation.z += dx / 0.52; });
            drumGroup.rotation.z += dt * 15.0;
            beltTex.offset.y -= dt * 1.8;
            beltChunks.forEach((c) => {
                c.u = (c.u + dt * 0.45) % 1;
                c.mesh.position.x = -0.35 - c.u * 6.0;
            });
        }

        // Ocultar baches ya fresados y crecer franja de subbase escarificada
        const drumWorldX = newX + 3.85;
        potholes.forEach((p) => {
            if (Math.abs(p.z - Z_LANE) < 1.45 && p.x >= drumWorldX && p.x <= cutStartX) {
                p.group.visible = false;
            }
        });

        const cutLen = Math.max(0.1, cutStartX - drumWorldX);
        milledGroup.visible = cutLen > 0.15;
        if (milledGroup.visible) {
            milledGroup.scale.x = cutLen;
            milledGroup.position.x = drumWorldX + cutLen / 2;
            milledTex.repeat.set(Math.max(1, cutLen * 0.6), 2);
        }

        moundGroup.scale.set(1, 0.42 + 0.58 * progress, 1);

        // Chorro parabólico
        const sArr = streamGeo.attributes.position.array;
        const tMax = 0.72;
        for (let i = 0; i < streamCount; i++) {
            if (isPlaying) streamPhases[i] = (streamPhases[i] + dt / tMax) % 1;
            const t = streamPhases[i] * tMax;
            sArr[i * 3] = streamTipLocal.x + (-3.6) * t + (Math.sin(i * 12.7) * 0.16) * (0.3 + t);
            sArr[i * 3 + 1] = streamTipLocal.y + 1.15 * t - 4.8 * t * t;
            sArr[i * 3 + 2] = streamTipLocal.z + (Math.cos(i * 7.3) * 0.24) * (0.2 + t);
        }
        streamGeo.attributes.position.needsUpdate = true;

        // Aspersión de agua o Polvo
        const pGeo = sprayOn ? waterGeo : dustGeo;
        const pArr = pGeo.attributes.position.array;
        const pCnt = pArr.length / 3;
        for (let i = 0; i < pCnt; i++) {
            if (sprayOn) {
                pArr[i * 3 + 1] -= dt * 1.1;
                const minY = i > 130 ? 2.4 : 0.06;
                const maxY = i > 130 ? streamTipLocal.y : 0.62;
                if (pArr[i * 3 + 1] < minY) pArr[i * 3 + 1] = maxY;
            } else {
                pArr[i * 3 + 1] += dt * 0.85;
                if (pArr[i * 3 + 1] > (i > 125 ? 4.8 : 2.5)) pArr[i * 3 + 1] = (i > 125 ? 3.1 : 0.3);
            }
        }
        pGeo.attributes.position.needsUpdate = true;

        // Escape diésel (fresadora + volquete)
        [exhaustMillerGeo, exhaustTruckGeo].forEach((eg, idx) => {
            const arr = eg.attributes.position.array;
            const base = idx === 0 ? 2.88 : 3.45;
            for (let i = 0; i < arr.length / 3; i++) {
                arr[i * 3 + 1] += dt * (fuelFilterOk ? 1.0 : 1.5);
                if (arr[i * 3 + 1] > base + 2.1) arr[i * 3 + 1] = base;
            }
            eg.attributes.position.needsUpdate = true;
        });

        if (mechArm) mechArm.rotation.x = Math.sin(clock.elapsedTime * 2.8) * 0.22;
        if (davisAnem) davisAnem.rotation.y += dt * 5.2;

        if (window.onMod02Progress) window.onMod02Progress(progress, cutLen);
    }

    function togglePlay() { isPlaying = !isPlaying; return isPlaying; }
    function reset() {
        progress = 0.0; isPlaying = true;
        potholes.forEach((p) => { p.group.visible = true; });
        updateSimulation(0.01);
        return true;
    }
    function toggleSpray() {
        sprayOn = !sprayOn;
        waterGroup.visible = sprayOn;
        dustGroup.visible = !sprayOn;
        return sprayOn;
    }
    function toggleFuelFilter() {
        fuelFilterOk = !fuelFilterOk;
        const col = fuelFilterOk ? 0xd1d5db : 0x1c1e22;
        const op = fuelFilterOk ? 0.12 : 0.72;
        const sz = fuelFilterOk ? 0.42 : 0.76;
        [exhaustMillerMat, exhaustTruckMat].forEach((m) => { m.color.setHex(col); m.opacity = op; m.size = sz; });
        return fuelFilterOk;
    }
    function toggleTarp() {
        tarpOn = !tarpOn;
        tarpMesh.visible = tarpOn;
        return tarpOn;
    }

    function setCamera(mode) {
        const cx = convoyGroup ? convoyGroup.position.x : startX;
        if (mode === 'tambor') {
            camera.position.set(cx + 6.4, 1.55, 2.95);
            controls.target.set(cx + 3.4, 0.58, Z_LANE);
        } else if (mode === 'filtros') {
            camera.position.set(-14.6, 2.35, -0.85);
            controls.target.set(-14.6, 1.05, 2.55);
        } else if (mode === 'tolva') {
            camera.position.set(cx - 5.2, 4.1, 4.8);
            controls.target.set(cx - 5.6, 2.55, Z_LANE);
        } else if (mode === 'pq200') {
            camera.position.set(4.2, 2.15, -2.5);
            controls.target.set(4.0, 1.45, -6.85);
        } else {
            camera.position.set(cx - 4.0, 7.2, 13.8);
            controls.target.set(cx - 2.5, 1.2, -0.8);
        }
        controls.update();
    }

    function resize() {
        if (!canvasEl || !renderer) return;
        const parent = canvasEl.parentElement;
        const w = parent.clientWidth || 800;
        const h = parent.clientHeight || 550;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
    }

    function animate() {
        requestAnimationFrame(animate);
        const dt = Math.min(clock.getDelta(), 0.05);
        updateSimulation(dt);
        controls.update();
        renderer.render(scene, camera);
    }

    return { init, togglePlay, reset, toggleSpray, toggleFuelFilter, toggleTarp, setCamera, resize };
})();
