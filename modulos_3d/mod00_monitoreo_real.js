/**
 * mod00_monitoreo_real.js
 * Módulo 00 3D: Instalación Inicial de Equipos de Monitoreo de Calidad Ambiental
 * sobre la reconstrucción 3D de la Calle Mayor Novoa (Cercado de Tumbes):
 *  1. Muestreador de Partículas Low-Vol BGI by MesaLabs PQ200 (modelo 100% completo)
 *  2. Tren de Muestreo de Gases TM-100D7G (5 impingers + rotámetro + LCD + teclado + mangueras)
 *  3. Estación Meteorológica Portátil Davis Vantage Pro2 (brazo curvo, anemómetro, veleta, 10 púas y panel solar)
 */

window.Mod00MonitoreoReal = (function () {
    'use strict';

    let scene, camera, renderer, controls, canvasEl;
    let clock = new THREE.Clock();
    let windGust = false;
    let elapsed = 0;

    let pqPoints, pqGeo, pqPhases = [], pqCount = 55;
    let bubbles = [];
    let davisAnemometer, davisVane;

    const Y_SIDEWALK = 0.18;
    const Z_INST = -6.35;

    function createExactTripod(hubY, spreadRadius, legRadius, matLeg, matFoot) {
        const tripod = new THREE.Group();
        const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.06, 16), matLeg);
        hub.position.set(0, hubY, 0);
        hub.castShadow = true;
        tripod.add(hub);

        const up = new THREE.Vector3(0, 1, 0);
        for (let i = 0; i < 3; i++) {
            const ang = (i / 3) * Math.PI * 2 + Math.PI / 6;
            const footPos = new THREE.Vector3(Math.cos(ang) * spreadRadius, 0.015, Math.sin(ang) * spreadRadius);
            const hubAttach = new THREE.Vector3(Math.cos(ang) * 0.045, hubY - 0.01, Math.sin(ang) * 0.045);

            const diff = new THREE.Vector3().subVectors(hubAttach, footPos);
            const len = diff.length();
            const mid = new THREE.Vector3().addVectors(footPos, hubAttach).multiplyScalar(0.5);

            const leg = new THREE.Mesh(new THREE.CylinderGeometry(legRadius, legRadius * 0.85, len, 12), matLeg);
            leg.position.copy(mid);
            leg.quaternion.setFromUnitVectors(up, diff.clone().normalize());
            leg.castShadow = true;
            tripod.add(leg);

            const foot = new THREE.Mesh(new THREE.CylinderGeometry(legRadius * 1.4, legRadius * 1.8, 0.03, 12), matFoot);
            foot.position.set(footPos.x, 0.015, footPos.z);
            foot.castShadow = true;
            tripod.add(foot);
        }
        return tripod;
    }

    function createPQ200FrontTexture() {
        const c = document.createElement('canvas');
        c.width = 512; c.height = 420;
        const ctx = c.getContext('2d');

        ctx.fillStyle = '#f2f4f7';
        ctx.fillRect(0, 0, 512, 420);

        ctx.strokeStyle = '#d1d5db';
        ctx.lineWidth = 4;
        ctx.strokeRect(10, 10, 492, 400);

        ctx.fillStyle = '#4b5563';
        ctx.font = 'bold 16px "Segoe UI", Arial, sans-serif';
        ctx.fillText('BGI by Mesa Labs', 42, 68);
        ctx.fillStyle = '#1f2937';
        ctx.font = 'bold 34px "Segoe UI", Arial, sans-serif';
        ctx.fillText('PQ200', 42, 104);

        ctx.fillStyle = '#111827';
        ctx.fillRect(306, 338, 22, 22);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 14px Arial';
        ctx.fillText('M', 311, 354);
        ctx.fillStyle = '#1f2937';
        ctx.font = 'bold 24px "Segoe UI", Arial, sans-serif';
        ctx.fillText('MesaLabs', 336, 357);

        ctx.fillStyle = '#9ca3af';
        [[38, 220], [38, 250], [474, 220], [474, 250]].forEach(([bx, by]) => {
            ctx.beginPath(); ctx.arc(bx, by, 4, 0, Math.PI * 2); ctx.fill();
        });

        const tex = new THREE.CanvasTexture(c);
        tex.encoding = THREE.sRGBEncoding;
        return tex;
    }

    function createDavisLabelTexture() {
        const c = document.createElement('canvas');
        c.width = 256; c.height = 96;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#16181c';
        ctx.fillRect(0, 0, 256, 96);
        ctx.fillStyle = '#f3f4f6';
        ctx.font = 'italic bold 40px "Segoe UI", Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('Davis', 128, 48);
        const tex = new THREE.CanvasTexture(c);
        tex.encoding = THREE.sRGBEncoding;
        return tex;
    }

    function createSolarPanelTexture() {
        const c = document.createElement('canvas');
        c.width = 256; c.height = 256;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#101d33';
        ctx.fillRect(0, 0, 256, 256);
        ctx.strokeStyle = '#3b5998';
        ctx.lineWidth = 2;
        for (let i = 0; i <= 256; i += 32) {
            ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 256); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(256, i); ctx.stroke();
        }
        const tex = new THREE.CanvasTexture(c);
        tex.encoding = THREE.sRGBEncoding;
        return tex;
    }

    function createLCDTexture() {
        const c = document.createElement('canvas');
        c.width = 256; c.height = 128;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#4f6d5a';
        ctx.fillRect(0, 0, 256, 128);
        ctx.fillStyle = '#0f2419';
        ctx.font = 'bold 24px monospace';
        ctx.fillText('100D7G GAS', 16, 42);
        ctx.font = '20px monospace';
        ctx.fillText('FLOW: 0.50 L/m', 16, 80);
        ctx.fillText('T:24.6C  OK', 16, 110);
        const tex = new THREE.CanvasTexture(c);
        tex.encoding = THREE.sRGBEncoding;
        return tex;
    }

    function buildSafetyCones() {
        const coneMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.45 });
        const coneStripe = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });
        const coneBaseMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 });

        [[-4.1, -5.25], [4.1, -5.25], [-4.1, -7.35], [4.1, -7.35]].forEach(([cx, cz]) => {
            const cg = new THREE.Group();
            cg.position.set(cx, Y_SIDEWALK, cz);
            const base = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.04, 0.36), coneBaseMat);
            base.position.y = 0.02;
            base.castShadow = true;
            cg.add(base);
            const body = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.54, 16), coneMat);
            body.position.y = 0.30;
            body.castShadow = true;
            cg.add(body);
            const band = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.092, 0.11, 16), coneStripe);
            band.position.y = 0.35;
            cg.add(band);
            scene.add(cg);
        });
    }

    function buildPQ200(xPos, yPos, zPos) {
        const group = new THREE.Group();
        group.position.set(xPos, yPos, zPos);

        const matBlackTripod = new THREE.MeshStandardMaterial({ color: 0x17191c, roughness: 0.55, metalness: 0.45 });
        const matRubber = new THREE.MeshStandardMaterial({ color: 0x111214, roughness: 0.9 });
        const matWhiteBox = new THREE.MeshStandardMaterial({ color: 0xf1f3f5, roughness: 0.38, metalness: 0.15 });
        const matAluminum = new THREE.MeshStandardMaterial({ color: 0xcbd2d9, roughness: 0.28, metalness: 0.78 });
        const matDarkGray = new THREE.MeshStandardMaterial({ color: 0x525860, roughness: 0.42, metalness: 0.5 });
        const matGlass = new THREE.MeshPhysicalMaterial({
            color: 0xdbeafe, transparent: true, opacity: 0.38, roughness: 0.08, metalness: 0.1
        });
        const matRedCore = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.4 });

        group.add(createExactTripod(1.04, 0.56, 0.022, matBlackTripod, matRubber));

        const pqFrontMat = new THREE.MeshStandardMaterial({ map: createPQ200FrontTexture(), roughness: 0.38 });
        const housing = new THREE.Mesh(
            new THREE.BoxGeometry(0.48, 0.39, 0.30),
            [matWhiteBox, matWhiteBox, matWhiteBox, matWhiteBox, pqFrontMat, matWhiteBox]
        );
        housing.position.set(0, 1.255, 0);
        housing.castShadow = true;
        housing.receiveShadow = true;
        group.add(housing);

        const latch = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.12, 0.06), matAluminum);
        latch.position.set(-0.25, 1.26, 0);
        group.add(latch);

        const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.92, 18), matAluminum);
        mast.position.set(0.11, 1.90, 0);
        mast.castShadow = true;
        group.add(mast);

        for (let i = 0; i < 4; i++) {
            const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.062, 0.016, 16), matWhiteBox);
            disc.position.set(0.11, 1.48 + i * 0.024, 0);
            group.add(disc);
        }

        const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.16, 18), matAluminum);
        collar.position.set(0.11, 1.98, 0);
        group.add(collar);

        // Frasco ciclón VSCC con brazo conector al mástil
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.022, 0.022), matAluminum);
        arm.position.set(0.04, 2.02, 0);
        group.add(arm);

        const jarCap = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.03, 16), matWhiteBox);
        jarCap.position.set(-0.01, 1.98, 0);
        group.add(jarCap);

        const jarGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.12, 16), matGlass);
        jarGlass.position.set(-0.01, 1.905, 0);
        group.add(jarGlass);

        const jarCore = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.09, 12), matRedCore);
        jarCore.position.set(-0.01, 1.905, 0);
        group.add(jarCore);

        // Cabezal tipo hongo PM10/PM2.5 completo
        const coneBase = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.034, 0.13, 20), matAluminum);
        coneBase.position.set(0.11, 2.26, 0);
        coneBase.castShadow = true;
        group.add(coneBase);

        const lowerRing = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.08, 0.05, 24), matAluminum);
        lowerRing.position.set(0.11, 2.34, 0);
        group.add(lowerRing);

        const upperCap = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.135, 0.065, 24), matDarkGray);
        upperCap.position.set(0.11, 2.40, 0);
        upperCap.castShadow = true;
        group.add(upperCap);

        const topDome = new THREE.Mesh(new THREE.SphereGeometry(0.095, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), matDarkGray);
        topDome.scale.set(1, 0.45, 1);
        topDome.position.set(0.11, 2.43, 0);
        group.add(topDome);

        pqGeo = new THREE.BufferGeometry();
        pqGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pqCount * 3), 3));
        pqPhases = Array.from({ length: pqCount }, () => Math.random());
        pqPoints = new THREE.Points(
            pqGeo,
            new THREE.PointsMaterial({ color: 0xf59e0b, size: 0.038, transparent: true, opacity: 0.78 })
        );
        group.add(pqPoints);

        scene.add(group);
    }

    function buildGasTrain(xPos, yPos, zPos) {
        const group = new THREE.Group();
        group.position.set(xPos, yPos, zPos);

        const matBlackTripod = new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.5, metalness: 0.45 });
        const matRubber = new THREE.MeshStandardMaterial({ color: 0x101113, roughness: 0.9 });
        const matRedCase = new THREE.MeshStandardMaterial({ color: 0xe12d1c, roughness: 0.38, metalness: 0.12 });
        const matDarkPanel = new THREE.MeshStandardMaterial({ color: 0x1e2126, roughness: 0.6, metalness: 0.3 });
        const matBlueTop = new THREE.MeshStandardMaterial({ color: 0x4b77a8, roughness: 0.4, metalness: 0.35 });
        const matGlass = new THREE.MeshPhysicalMaterial({
            color: 0xe0f2fe, transparent: true, opacity: 0.42, roughness: 0.08, metalness: 0.05
        });
        const matReagent = new THREE.MeshStandardMaterial({
            color: 0xbae6fd, transparent: true, opacity: 0.55, roughness: 0.15
        });
        const matBottleWhite = new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.5 });
        const matTube = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, transparent: true, opacity: 0.65, roughness: 0.25 });

        group.add(createExactTripod(0.92, 0.54, 0.025, matBlackTripod, matRubber));
        const ballHead = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.11, 16), matBlackTripod);
        ballHead.position.set(0, 0.99, 0);
        group.add(ballHead);

        const caseBack = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.56, 0.18), matRedCase);
        caseBack.position.set(0, 1.33, -0.04);
        caseBack.castShadow = true;
        caseBack.receiveShadow = true;
        group.add(caseBack);

        const frameTop = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.045, 0.08), matRedCase);
        frameTop.position.set(0, 1.59, 0.05);
        const frameBot = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.045, 0.08), matRedCase);
        frameBot.position.set(0, 1.07, 0.05);
        const frameL = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.52, 0.08), matRedCase);
        frameL.position.set(-0.20, 1.33, 0.05);
        const frameR = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.52, 0.08), matRedCase);
        frameR.position.set(0.20, 1.33, 0.05);
        group.add(frameTop, frameBot, frameL, frameR);

        const sideHandle = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.14, 0.04), matBlackTripod);
        sideHandle.position.set(-0.245, 1.28, 0.01);
        group.add(sideHandle);

        const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.035, 0.14), matBlueTop);
        topBar.position.set(0, 1.63, -0.02);
        group.add(topBar);

        const openDoor = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.54, 0.24), matBlackTripod);
        openDoor.position.set(0.24, 1.33, 0.16);
        openDoor.rotation.y = 0.08;
        openDoor.castShadow = true;
        group.add(openDoor);

        // Panel superior oscuro: LCD, teclado 4x4, 6 perillas y rotámetro
        const ctrlPanel = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.19, 0.04), matDarkPanel);
        ctrlPanel.position.set(0, 1.46, 0.04);
        group.add(ctrlPanel);

        const lcd = new THREE.Mesh(
            new THREE.PlaneGeometry(0.08, 0.04),
            new THREE.MeshStandardMaterial({ map: createLCDTexture(), roughness: 0.25 })
        );
        lcd.position.set(-0.11, 1.515, 0.062);
        group.add(lcd);

        const keypad = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.085, 0.01), matRedCase);
        keypad.position.set(-0.11, 1.435, 0.06);
        group.add(keypad);

        for (let row = 0; row < 2; row++) {
            for (let col = 0; col < 3; col++) {
                const knob = new THREE.Mesh(
                    new THREE.CylinderGeometry(0.011, 0.011, 0.018, 12).rotateX(Math.PI / 2),
                    matRedCase
                );
                knob.position.set(-0.02 + col * 0.045, 1.50 - row * 0.055, 0.065);
                group.add(knob);
            }
        }

        const rotameter = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.12, 12), matGlass);
        rotameter.position.set(0.13, 1.46, 0.065);
        group.add(rotameter);
        const floatBall = new THREE.Mesh(new THREE.SphereGeometry(0.007, 10, 10), matRedCase);
        floatBall.position.set(0.13, 1.47, 0.065);
        group.add(floatBall);

        // Cámara inferior: 5 impingers + botellas traseras + mangueras + burbujas
        const chamberBack = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.26, 0.02), matDarkPanel);
        chamberBack.position.set(0, 1.22, -0.02);
        group.add(chamberBack);

        const bubbleMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xe0f2fe, emissiveIntensity: 0.4 });
        const bubbleGeo = new THREE.SphereGeometry(0.006, 8, 8);

        for (let i = 0; i < 5; i++) {
            const ix = -0.13 + i * 0.065;

            const backBottle = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.12, 12), matBottleWhite);
            backBottle.position.set(ix, 1.28, 0.01);
            group.add(backBottle);

            if (i < 4) {
                const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.17, 14), matGlass);
                tube.position.set(ix, 1.19, 0.055);
                group.add(tube);

                const liq = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.09, 12), matReagent);
                liq.position.set(ix, 1.15, 0.055);
                group.add(liq);
            } else {
                const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.028, 16, 14), matGlass);
                bulb.position.set(ix, 1.18, 0.055);
                group.add(bulb);

                const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.08, 12), matGlass);
                neck.position.set(ix, 1.24, 0.055);
                group.add(neck);
            }

            const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.02, 12), matRedCase);
            cap.position.set(ix, 1.285, 0.055);
            group.add(cap);

            // Manguera de silicona conectando el impinger hacia la botella colectora trasera
            const hoseCurve = new THREE.CatmullRomCurve3([
                new THREE.Vector3(ix, 1.295, 0.055),
                new THREE.Vector3(ix, 1.355, 0.035),
                new THREE.Vector3(ix, 1.34, 0.01)
            ]);
            const hose = new THREE.Mesh(new THREE.TubeGeometry(hoseCurve, 10, 0.0038, 8, false), matTube);
            group.add(hose);

            for (let b = 0; b < 4; b++) {
                const bub = new THREE.Mesh(bubbleGeo, bubbleMat);
                bub.position.set(ix + (Math.random() - 0.5) * 0.012, 1.11 + b * 0.02, 0.055);
                group.add(bub);
                bubbles.push({ mesh: bub, baseY: 1.11, topY: 1.21, phase: Math.random() });
            }
        }

        scene.add(group);
    }

    function buildDavis(xPos, yPos, zPos) {
        const group = new THREE.Group();
        group.position.set(xPos, yPos, zPos);

        const matSteel = new THREE.MeshStandardMaterial({ color: 0xa6aeb8, roughness: 0.32, metalness: 0.82 });
        const matBlackPlastic = new THREE.MeshStandardMaterial({ color: 0x16181c, roughness: 0.45, metalness: 0.15 });
        const matWhitePlastic = new THREE.MeshStandardMaterial({ color: 0xf4f5f7, roughness: 0.35, metalness: 0.05 });
        const matBrass = new THREE.MeshStandardMaterial({ color: 0xd4a024, roughness: 0.3, metalness: 0.75 });

        // 1. Trípode + mástil vertical galvanizado
        group.add(createExactTripod(0.65, 0.48, 0.020, matBlackPlastic, matBlackPlastic));
        const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.026, 2.38, 18), matSteel);
        mast.position.set(0, 1.19, 0);
        mast.castShadow = true;
        group.add(mast);

        // 2. Suite de Sensores Integrada (ISS)
        const issGroup = new THREE.Group();
        issGroup.position.set(0.14, 1.32, 0);

        const clamp = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.09, 0.08), matBlackPlastic);
        clamp.position.set(-0.08, -0.04, 0);
        issGroup.add(clamp);

        for (let i = 0; i < 5; i++) {
            const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.135, 0.02, 22), matWhitePlastic);
            plate.position.set(0, -0.26 + i * 0.032, 0);
            plate.castShadow = true;
            issGroup.add(plate);
        }

        const issBody = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.14, 22), matBlackPlastic);
        issBody.position.set(0, -0.05, 0);
        issBody.castShadow = true;
        issGroup.add(issBody);

        const labelPlane = new THREE.Mesh(
            new THREE.PlaneGeometry(0.11, 0.042),
            new THREE.MeshStandardMaterial({ map: createDavisLabelTexture(), roughness: 0.45 })
        );
        labelPlane.position.set(0, -0.05, 0.112);
        issGroup.add(labelPlane);

        const rainCone = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.095, 0.19, 24), matBlackPlastic);
        rainCone.position.set(0, 0.13, 0);
        rainCone.castShadow = true;
        issGroup.add(rainCone);

        // 10 Púas anti-aves blancas alrededor del pluviómetro
        for (let s = 0; s < 10; s++) {
            const ang = (s / 10) * Math.PI * 2;
            const spike = new THREE.Mesh(new THREE.CylinderGeometry(0.0025, 0.0025, 0.12, 6), matWhitePlastic);
            spike.position.set(Math.cos(ang) * 0.13, 0.28, Math.sin(ang) * 0.13);
            issGroup.add(spike);
        }

        // Caja blanca transmisora con Panel Solar
        const solarBox = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.20, 0.09), matWhitePlastic);
        solarBox.position.set(0.15, -0.02, 0.04);
        solarBox.rotation.x = -0.18;
        solarBox.castShadow = true;
        issGroup.add(solarBox);

        const solarPanel = new THREE.Mesh(
            new THREE.PlaneGeometry(0.085, 0.095),
            new THREE.MeshStandardMaterial({ map: createSolarPanelTexture(), roughness: 0.2, metalness: 0.3 })
        );
        solarPanel.position.set(0.15, 0.015, 0.087);
        solarPanel.rotation.x = -0.18;
        issGroup.add(solarPanel);

        group.add(issGroup);

        // 3. Brazo curvo del Anemómetro y Veleta en la cima del mástil
        const armCurve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(0, 2.22, 0),
            new THREE.Vector3(-0.14, 2.40, 0),
            new THREE.Vector3(-0.34, 2.52, 0)
        ]);
        const armMesh = new THREE.Mesh(new THREE.TubeGeometry(armCurve, 16, 0.012, 10, false), matBlackPlastic);
        armMesh.castShadow = true;
        group.add(armMesh);

        // Eje vertical del cabezal de viento
        const windShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.24, 12), matBlackPlastic);
        windShaft.position.set(-0.34, 2.52, 0);
        group.add(windShaft);

        // Anemómetro giratorio de 3 cazoletas con brazos conectados
        davisAnemometer = new THREE.Group();
        davisAnemometer.position.set(-0.34, 2.41, 0);
        const cupGeo = new THREE.SphereGeometry(0.028, 12, 10, 0, Math.PI);
        for (let c = 0; c < 3; c++) {
            const ang = (c / 3) * Math.PI * 2;
            const cupArm = new THREE.Mesh(
                new THREE.CylinderGeometry(0.004, 0.004, 0.11, 8).rotateZ(Math.PI / 2),
                matBlackPlastic
            );
            cupArm.position.set(Math.cos(ang) * 0.055, 0, Math.sin(ang) * 0.055);
            cupArm.rotation.y = -ang;
            davisAnemometer.add(cupArm);

            const cup = new THREE.Mesh(cupGeo, matBlackPlastic);
            cup.position.set(Math.cos(ang) * 0.11, 0, Math.sin(ang) * 0.11);
            cup.rotation.y = -ang + Math.PI / 2;
            davisAnemometer.add(cup);
        }
        group.add(davisAnemometer);

        // Veleta de dirección del viento con punta de bronce y aleta trasera
        davisVane = new THREE.Group();
        davisVane.position.set(-0.34, 2.64, 0);
        const vaneBar = new THREE.Mesh(
            new THREE.CylinderGeometry(0.005, 0.005, 0.28, 8).rotateZ(Math.PI / 2),
            matBlackPlastic
        );
        davisVane.add(vaneBar);

        const vaneTip = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.04, 10).rotateZ(Math.PI / 2), matBrass);
        vaneTip.position.set(-0.15, 0, 0);
        davisVane.add(vaneTip);

        const finShape = new THREE.Shape();
        finShape.moveTo(0, 0);
        finShape.lineTo(0.14, 0.06);
        finShape.lineTo(0.12, 0.0);
        finShape.closePath();
        const fin = new THREE.Mesh(
            new THREE.ExtrudeGeometry(finShape, { depth: 0.006, bevelEnabled: false }),
            matBlackPlastic
        );
        fin.position.set(0.01, 0, -0.003);
        davisVane.add(fin);

        group.add(davisVane);

        scene.add(group);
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
        scene.background = new THREE.Color(0xcce0f0);
        scene.fog = new THREE.FogExp2(0xcce0f0, 0.009);

        camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.1, 180);
        controls = new THREE.OrbitControls(camera, renderer.domElement);
        controls.enableDamping = true;
        controls.dampingFactor = 0.07;
        controls.maxPolarAngle = Math.PI / 2 - 0.03;
        controls.minDistance = 1.2;
        controls.maxDistance = 32;

        scene.add(new THREE.HemisphereLight(0xf6fbff, 0x6b6358, 0.94));
        const sun = new THREE.DirectionalLight(0xfff6e6, 1.38);
        sun.position.set(14, 22, 16);
        sun.castShadow = true;
        sun.shadow.mapSize.set(2048, 2048);
        const d = 16;
        sun.shadow.camera.left = -d; sun.shadow.camera.right = d;
        sun.shadow.camera.top = d; sun.shadow.camera.bottom = -d;
        sun.shadow.bias = -0.0005;
        scene.add(sun);

        // Entorno urbano reconstruido de Calle Mayor Novoa
        window.EntornoUrbanoTumbes.buildCalleMayorNovoa(scene);
        buildSafetyCones();

        // 3 instrumentos completos sobre la vereda Norte (y = 0.18, z = -4.85)
        buildPQ200(-2.6, Y_SIDEWALK, Z_INST);
        buildGasTrain(0.0, Y_SIDEWALK, Z_INST);
        buildDavis(2.6, Y_SIDEWALK, Z_INST);

        focusInstrument('all');
        resize();
        window.addEventListener('resize', resize);
        animate();
    }

    function focusInstrument(mode) {
        if (mode === 'pq200') {
            camera.position.set(-2.32, 1.55, -2.15);
            controls.target.set(-2.55, 1.42, Z_INST);
        } else if (mode === 'gases') {
            camera.position.set(0.20, 1.38, -3.15);
            controls.target.set(0.02, 1.22, Z_INST);
        } else if (mode === 'davis') {
            camera.position.set(2.78, 1.62, -2.00);
            controls.target.set(2.52, 1.50, Z_INST);
        } else {
            camera.position.set(0.0, 2.55, 1.55);
            controls.target.set(0.0, 1.40, Z_INST);
        }
        controls.update();
    }

    function toggleWind() {
        windGust = !windGust;
        return windGust;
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
        elapsed += dt;

        if (davisAnemometer) davisAnemometer.rotation.y += dt * (windGust ? 14.0 : 5.2);
        if (davisVane) davisVane.rotation.y = Math.sin(elapsed * 0.9) * (windGust ? 0.45 : 0.18);

        bubbles.forEach((b) => {
            b.phase = (b.phase + dt * 0.95) % 1;
            b.mesh.position.y = b.baseY + (b.topY - b.baseY) * b.phase;
        });

        if (pqGeo) {
            const arr = pqGeo.attributes.position.array;
            for (let i = 0; i < pqCount; i++) {
                pqPhases[i] = (pqPhases[i] + dt * 0.65) % 1;
                const u = pqPhases[i];
                const ang = (i / pqCount) * Math.PI * 2 + elapsed * 0.4;
                const r = 0.65 * (1 - u) + 0.08;
                arr[i * 3] = 0.11 + Math.cos(ang) * r;
                arr[i * 3 + 1] = 2.38 + Math.sin(i * 3.1) * 0.2 * (1 - u);
                arr[i * 3 + 2] = Math.sin(ang) * r;
            }
            pqGeo.attributes.position.needsUpdate = true;
        }

        controls.update();
        renderer.render(scene, camera);
    }

    return { init, focusInstrument, toggleWind, resize };
})();
