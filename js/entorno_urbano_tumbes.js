/**
 * entorno_urbano_tumbes.js
 * Reconstrucción 3D ampliada de la Calle Mayor Novoa (Cercado de Tumbes):
 *  - Calzada de 9.20 m de ancho (z = -4.60 a +4.60, y = 0.00):
 *      * Zona de acceso / inicio no intervenida (x = -65 a -18.0): asfalto sano
 *      * Tramo a reconstruir (x = -18.0 a +28.0, 46 m): asfalto destruido con grietas piel de cocodrilo,
 *        huellas hundidas, charcos lodosos, escombros y >30 baches 3D profundos
 *  - Veredas amplias de concreto frotachado (z = ±4.84 a ±8.40, y = 0.18) y sardineles (z = ±4.72)
 *  - >38 edificios urbanos 3D de 1, 2 y 3 pisos (frente Norte, segunda fila de fondo, manzanas de esquina y frente Sur)
 */

window.EntornoUrbanoTumbes = (function () {
    'use strict';

    function createDestroyedAsphaltTextures() {
        const c = document.createElement('canvas');
        c.width = 1024; c.height = 512;
        const b = document.createElement('canvas');
        b.width = 1024; b.height = 512;
        const ctx = c.getContext('2d');
        const bctx = b.getContext('2d');

        ctx.fillStyle = '#31363e';
        ctx.fillRect(0, 0, 1024, 512);
        bctx.fillStyle = '#848484';
        bctx.fillRect(0, 0, 1024, 512);

        // Huellas longitudinales desgastadas y polvorientas (rodadura)
        [150, 360].forEach((ry) => {
            const grad = ctx.createLinearGradient(0, ry - 60, 0, ry + 60);
            grad.addColorStop(0, 'rgba(95, 82, 65, 0)');
            grad.addColorStop(0.5, 'rgba(110, 92, 70, 0.38)');
            grad.addColorStop(1, 'rgba(95, 82, 65, 0)');
            ctx.fillStyle = grad;
            ctx.fillRect(0, ry - 60, 1024, 120);
        });

        // Grano mineral grueso
        for (let i = 0; i < 36000; i++) {
            const x = Math.random() * 1024;
            const y = Math.random() * 512;
            const v = 30 + Math.floor(Math.random() * 62);
            ctx.fillStyle = `rgb(${v},${v + 1},${v + 3})`;
            ctx.fillRect(x, y, 1.8, 1.8);
            const bv = 60 + Math.floor(Math.random() * 130);
            bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
            bctx.fillRect(x, y, 1.8, 1.8);
        }

        // Red densa de grietas piel de cocodrilo
        ctx.strokeStyle = 'rgba(12, 14, 18, 0.85)';
        bctx.strokeStyle = 'rgb(12, 12, 12)';
        for (let k = 0; k < 58; k++) {
            let cx = Math.random() * 1024;
            let cy = Math.random() * 512;
            ctx.lineWidth = 1.4 + Math.random() * 1.4;
            bctx.lineWidth = 2.6;
            ctx.beginPath();
            bctx.beginPath();
            ctx.moveTo(cx, cy);
            bctx.moveTo(cx, cy);
            for (let s = 0; s < 12; s++) {
                cx += (Math.random() - 0.5) * 44;
                cy += (Math.random() - 0.5) * 44;
                ctx.lineTo(cx, cy);
                bctx.lineTo(cx, cy);
            }
            ctx.stroke();
            bctx.stroke();
        }

        // Manchas de tierra expuesta y parches viejos rotos
        for (let p = 0; p < 24; p++) {
            const px = Math.random() * 1024;
            const py = Math.random() * 512;
            const rad = 18 + Math.random() * 45;
            const g = ctx.createRadialGradient(px, py, 2, px, py, rad);
            g.addColorStop(0, 'rgba(112, 86, 56, 0.52)');
            g.addColorStop(0.7, 'rgba(65, 58, 50, 0.25)');
            g.addColorStop(1, 'rgba(49, 54, 62, 0)');
            ctx.fillStyle = g;
            ctx.fillRect(px - rad, py - rad, rad * 2, rad * 2);
        }

        const map = new THREE.CanvasTexture(c);
        map.wrapS = THREE.RepeatWrapping;
        map.wrapT = THREE.RepeatWrapping;
        map.repeat.set(8, 2);
        map.encoding = THREE.sRGBEncoding;
        map.anisotropy = 8;

        const bumpMap = new THREE.CanvasTexture(b);
        bumpMap.wrapS = THREE.RepeatWrapping;
        bumpMap.wrapT = THREE.RepeatWrapping;
        bumpMap.repeat.set(8, 2);
        bumpMap.anisotropy = 8;

        return { map, bumpMap };
    }

    function add3DPotholes(env) {
        const matRim = new THREE.MeshStandardMaterial({ color: 0x1a1e24, roughness: 0.96 });
        const matDirt = new THREE.MeshStandardMaterial({ color: 0x7c5c3e, roughness: 0.98 });
        const matGravel = new THREE.MeshStandardMaterial({ color: 0x624a34, roughness: 0.95 });
        const matPuddle = new THREE.MeshStandardMaterial({ color: 0x4b4637, roughness: 0.12, metalness: 0.38 });
        const matChunk = new THREE.MeshStandardMaterial({ color: 0x262b33, roughness: 0.92 });

        // 32 baches distribuidos entre x = -16.8 y +26.8, z = -3.8 a +3.8
        const specs = [
            [-16.2, -1.8, 1.05, 0.72, true], [-14.5, 1.9, 0.85, 0.62, false], [-12.8, -0.4, 1.32, 0.88, true],
            [-11.1, 2.7, 0.72, 0.54, false], [-9.4, -2.5, 1.18, 0.78, true], [-8.0, 0.9, 0.92, 0.68, false],
            [-6.2, -1.3, 1.40, 0.92, true], [-4.8, 2.2, 0.88, 0.60, false], [-3.1, -3.1, 0.75, 0.55, false],
            [-1.7, 0.3, 1.24, 0.84, true], [0.2, -2.1, 1.08, 0.75, false], [1.6, 2.6, 0.95, 0.64, true],
            [3.2, -0.7, 1.35, 0.90, true], [4.9, 1.5, 0.78, 0.52, false], [6.4, -2.9, 1.02, 0.70, false],
            [7.9, 0.4, 1.15, 0.76, true], [9.6, 2.9, 0.84, 0.58, false], [11.0, -1.5, 1.28, 0.86, true],
            [12.7, 1.2, 0.90, 0.65, false], [14.2, -3.2, 0.74, 0.50, false], [15.8, -0.2, 1.36, 0.92, true],
            [17.4, 2.4, 1.02, 0.68, false], [18.9, -2.2, 1.16, 0.78, true], [20.5, 0.8, 0.86, 0.60, false],
            [22.1, -1.1, 1.22, 0.82, true], [23.6, 2.5, 0.80, 0.56, false], [25.0, -2.6, 1.04, 0.72, false],
            [26.4, 0.5, 1.10, 0.74, true], [-13.6, 3.3, 0.65, 0.45, false], [-5.5, -3.4, 0.68, 0.48, false],
            [2.4, 3.4, 0.72, 0.48, false], [19.8, 3.3, 0.66, 0.46, false]
        ];

        const potholes = [];
        specs.forEach(([px, pz, rx, rz, hasPuddle], idx) => {
            const g = new THREE.Group();
            g.position.set(px, 0, pz);
            g.rotation.y = (idx * 0.73) % (Math.PI * 2);

            // Borde irregular levantado de asfalto roto
            const rim = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.12, 0.036, 9), matRim);
            rim.scale.set(rx, 1, rz);
            rim.position.y = 0.008;
            rim.receiveShadow = true;
            g.add(rim);

            // Fondo de tierra/subbase expuesta
            const pit = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.70, 0.032, 9), matDirt);
            pit.scale.set(rx, 1, rz);
            pit.position.y = 0.015;
            pit.receiveShadow = true;
            g.add(pit);

            // Grava suelta interior
            const gravel = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.48, 0.02, 8), matGravel);
            gravel.scale.set(rx, 1, rz);
            gravel.position.set(0.08 * rx, 0.024, -0.05 * rz);
            g.add(gravel);

            if (hasPuddle) {
                const puddle = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.014, 10), matPuddle);
                puddle.scale.set(rx, 1, rz);
                puddle.position.set(-0.04 * rx, 0.027, 0.04 * rz);
                g.add(puddle);
            }

            // Trozos sueltos de asfalto partido alrededor del bache
            for (let c = 0; c < 4; c++) {
                const ang = (c / 4) * Math.PI * 2 + idx * 0.5;
                const chunk = new THREE.Mesh(
                    new THREE.DodecahedronGeometry(0.065 + (c % 2) * 0.035, 0),
                    matChunk
                );
                chunk.scale.set(1.2, 0.55, 1.0);
                chunk.position.set(Math.cos(ang) * rx * 0.92, 0.032, Math.sin(ang) * rz * 0.92);
                chunk.castShadow = true;
                g.add(chunk);
            }

            env.add(g);
            potholes.push({ group: g, x: px, z: pz });
        });

        // Huellas hundidas longitudinales en los carriles destruidos
        const rutMat = new THREE.MeshStandardMaterial({ color: 0x22262d, roughness: 0.95 });
        [-2.2, 2.2].forEach((rz) => {
            const rut = new THREE.Mesh(new THREE.BoxGeometry(44.0, 0.012, 0.75), rutMat);
            rut.position.set(5.0, 0.005, rz);
            rut.receiveShadow = true;
            env.add(rut);
        });
        return potholes;
    }

    function buildUrbanBuilding(env, T, x, zCenter, w, d, stories, facingSign, colorHex, seed) {
        const bh = stories === 3 ? 9.4 : stories === 2 ? 6.6 : 3.9;
        const bTex = T.createPlasterWallTexture(colorHex);
        const bMat = new THREE.MeshStandardMaterial({ map: bTex, roughness: 0.88 });
        const plinthMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.85 });
        const trimMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.72 });
        const winFrameMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.45 });
        const winGlassMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.12, metalness: 0.85 });
        const doorWoodMat = new THREE.MeshStandardMaterial({ color: 0x6b3e26, roughness: 0.75 });
        const shutterMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.45, metalness: 0.55 });
        const railMetalMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.75 });
        const roofMat = new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.62, metalness: 0.25 });
        const tankMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.42 });

        const yBase = 0.18;
        const zFront = zCenter + facingSign * (d / 2);
        const out = facingSign;

        const bldg = new THREE.Mesh(new THREE.BoxGeometry(w - 0.12, bh, d), bMat);
        bldg.position.set(x, yBase + bh / 2, zCenter);
        bldg.castShadow = true;
        bldg.receiveShadow = true;
        env.add(bldg);

        // Zócalo inferior oscuro
        const plinth = new THREE.Mesh(new THREE.BoxGeometry(w - 0.10, 0.54, 0.08), plinthMat);
        plinth.position.set(x, yBase + 0.27, zFront + out * 0.02);
        env.add(plinth);

        // Cornisa o techo inclinado de calamina
        if (stories === 1 && seed % 2 === 0) {
            const eave = new THREE.Mesh(new THREE.BoxGeometry(w + 0.10, 0.12, d + 0.7), roofMat);
            eave.position.set(x, yBase + bh + 0.06, zCenter + out * 0.2);
            eave.rotation.x = out * 0.07;
            eave.castShadow = true;
            env.add(eave);
        } else {
            const cornice = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.24, 0.32), trimMat);
            cornice.position.set(x, yBase + bh - 0.08, zFront + out * 0.12);
            cornice.castShadow = true;
            env.add(cornice);
        }

        // Puerta o portón comercial 1er piso
        if (seed % 2 === 0) {
            const df = new THREE.Mesh(new THREE.BoxGeometry(1.16, 2.24, 0.09), winFrameMat);
            df.position.set(x - w * 0.24, yBase + 1.12, zFront + out * 0.02);
            const dr = new THREE.Mesh(new THREE.BoxGeometry(1.00, 2.14, 0.06), doorWoodMat);
            dr.position.set(x - w * 0.24, yBase + 1.07, zFront + out * 0.05);
            env.add(df, dr);
        } else {
            const sh = new THREE.Mesh(new THREE.BoxGeometry(2.05, 2.35, 0.08), shutterMat);
            sh.position.set(x - w * 0.20, yBase + 1.175, zFront + out * 0.04);
            env.add(sh);
        }

        // Ventana 1er piso
        const wf1 = new THREE.Mesh(new THREE.BoxGeometry(1.70, 1.26, 0.09), winFrameMat);
        wf1.position.set(x + w * 0.22, yBase + 1.92, zFront + out * 0.02);
        const wg1 = new THREE.Mesh(new THREE.BoxGeometry(1.48, 1.05, 0.04), winGlassMat);
        wg1.position.set(x + w * 0.22, yBase + 1.92, zFront + out * 0.06);
        const ws1 = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.08, 0.18), trimMat);
        ws1.position.set(x + w * 0.22, yBase + 1.26, zFront + out * 0.08);
        env.add(wf1, wg1, ws1);

        // Pisos 2 y 3
        for (let fl = 2; fl <= stories; fl++) {
            const yFloor = yBase + (fl - 1) * 3.15;
            if (fl === 2) {
                const slab = new THREE.Mesh(new THREE.BoxGeometry(w * 0.78, 0.14, 0.82), trimMat);
                slab.position.set(x, yFloor + 0.35, zFront + out * 0.40);
                slab.castShadow = true;
                env.add(slab);

                const topRail = new THREE.Mesh(new THREE.BoxGeometry(w * 0.78, 0.05, 0.05), railMetalMat);
                topRail.position.set(x, yFloor + 1.20, zFront + out * 0.78);
                env.add(topRail);
                for (let rx = -w * 0.36; rx <= w * 0.37; rx += 0.55) {
                    const post = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.82, 0.04), railMetalMat);
                    post.position.set(x + rx, yFloor + 0.80, zFront + out * 0.78);
                    env.add(post);
                }
            }

            [-w * 0.22, w * 0.22].forEach((wx) => {
                const wf = new THREE.Mesh(new THREE.BoxGeometry(1.48, 1.28, 0.09), winFrameMat);
                wf.position.set(x + wx, yFloor + 1.55, zFront + out * 0.02);
                const wg = new THREE.Mesh(new THREE.BoxGeometry(1.26, 1.06, 0.04), winGlassMat);
                wg.position.set(x + wx, yFloor + 1.55, zFront + out * 0.06);
                env.add(wf, wg);
            });
        }

        // Tanque elevado negro en azoteas de 2 o 3 pisos
        if (stories >= 2 && seed % 3 === 1) {
            const tankBase = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.45, 1.1), trimMat);
            tankBase.position.set(x + 1.1, yBase + bh + 0.22, zCenter);
            const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.54, 1.15, 14), tankMat);
            tank.position.set(x + 1.1, yBase + bh + 1.02, zCenter);
            tank.castShadow = true;
            env.add(tankBase, tank);
        }
    }

    function buildCalleMayorNovoa(scene, opts) {
        opts = opts || {};
        const T = window.PBRTextures;
        const env = new THREE.Group();

        // 1. Faldón exterior lejano
        const skirtMat = new THREE.MeshStandardMaterial({ color: 0xb7afa0, roughness: 0.96 });
        if (window.TERRENO_SATELITAL_DATA_URI) {
            const satTex = new THREE.TextureLoader().load(window.TERRENO_SATELITAL_DATA_URI);
            satTex.encoding = THREE.sRGBEncoding;
            satTex.anisotropy = 4;
            skirtMat.map = satTex;
            skirtMat.color.setHex(0xffffff);
        }
        const outerSkirt = new THREE.Mesh(new THREE.PlaneGeometry(170, 120), skirtMat);
        outerSkirt.rotation.x = -Math.PI / 2;
        outerSkirt.position.y = -0.09;
        outerSkirt.receiveShadow = true;
        env.add(outerSkirt);

        // 2. Calzada asfáltica (9.20 m de ancho: z = -4.60 a +4.60, tope en y = 0.00)
        const aspTex = T.createAsphaltTextures(18, 3);
        const aspMat = new THREE.MeshStandardMaterial({
            map: aspTex.map, bumpMap: aspTex.bumpMap, bumpScale: 0.04, roughness: 0.88, metalness: 0.05
        });

        // Tramos sanos antes (-65..-18) y después (+28..+65) + calles transversales
        const roadWest = new THREE.Mesh(new THREE.BoxGeometry(47.0, 0.16, 9.20), aspMat);
        roadWest.position.set(-41.5, -0.08, 0);
        roadWest.receiveShadow = true;
        const roadEast = new THREE.Mesh(new THREE.BoxGeometry(37.0, 0.16, 9.20), aspMat);
        roadEast.position.set(46.5, -0.08, 0);
        roadEast.receiveShadow = true;
        env.add(roadWest, roadEast);

        [-39.5, 39.5].forEach((cx) => {
            const crossRoad = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.155, 64), aspMat);
            crossRoad.position.set(cx, -0.078, 0);
            crossRoad.receiveShadow = true;
            env.add(crossRoad);
        });

        // Tramo a reconstruir (x = -18.0 a +28.0, 46 m x 9.20 m)
        let potholes = [];
        if (opts.cleanReconstructionBed) {
            const cleanBed = new THREE.Mesh(
                new THREE.BoxGeometry(46.0, 0.14, 9.20),
                new THREE.MeshStandardMaterial({ color: 0x5c4632, roughness: 0.94 })
            );
            cleanBed.position.set(5.0, -0.14, 0);
            cleanBed.receiveShadow = true;
            env.add(cleanBed);
        } else {
            const destTex = createDestroyedAsphaltTextures();
            const destMat = new THREE.MeshStandardMaterial({
                map: destTex.map, bumpMap: destTex.bumpMap, bumpScale: 0.065, roughness: 0.95, metalness: 0.02
            });
            const destroyedRoad = new THREE.Mesh(new THREE.BoxGeometry(46.0, 0.16, 9.20), destMat);
            destroyedRoad.position.set(5.0, -0.08, 0);
            destroyedRoad.receiveShadow = true;
            env.add(destroyedRoad);

            // Baches 3D físicos, charcos y escombros en el tramo a reconstruir
            potholes = add3DPotholes(env);
        }

        // Línea amarilla sana en tramo inicial (-35..-18.5) y borrada/fragmentada en tramo destruido
        const yellowLineMat = new THREE.MeshStandardMaterial({ color: 0xd9a01b, roughness: 0.72 });
        const fadedYellowMat = new THREE.MeshStandardMaterial({ color: 0x8f742c, roughness: 0.92 });
        for (let lx = -35.0; lx <= -19.0; lx += 3.6) {
            const dash = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.01, 0.14), yellowLineMat);
            dash.position.set(lx, 0.005, 0.0);
            env.add(dash);
        }
        if (!opts.cleanReconstructionBed) {
            for (let lx = -16.0; lx <= 26.0; lx += 5.8) {
                const worn = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.007, 0.11), fadedYellowMat);
                worn.position.set(lx, 0.004, 0.0);
                env.add(worn);
            }
        }

        // 3. Veredas amplias (z = ±4.84 a ±8.40, y = 0.18) y sardineles (z = ±4.72)
        const swTex = T.createConcreteSidewalkTextures(24, 3);
        const swMat = new THREE.MeshStandardMaterial({
            map: swTex.map, bumpMap: swTex.bumpMap, bumpScale: 0.025, roughness: 0.84
        });
        const curbMat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.78 });
        const curbPaintMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.65 });

        // Veredas principales (72 m de longitud: x = -36 a +36) y bloques laterales
        const blockSpans = [
            { cx: 0, len: 71.8 },
            { cx: -51.5, len: 17.0 },
            { cx: 51.5, len: 17.0 }
        ];
        blockSpans.forEach((bs) => {
            [-1, 1].forEach((side) => {
                const sw = new THREE.Mesh(new THREE.BoxGeometry(bs.len, 0.18, 3.56), swMat);
                sw.position.set(bs.cx, 0.09, side * 6.62);
                sw.receiveShadow = true;
                env.add(sw);

                const curb = new THREE.Mesh(new THREE.BoxGeometry(bs.len, 0.19, 0.24), curbMat);
                curb.position.set(bs.cx, 0.095, side * 4.72);
                curb.castShadow = true;
                curb.receiveShadow = true;
                env.add(curb);

                const curbTop = new THREE.Mesh(new THREE.BoxGeometry(bs.len, 0.015, 0.242), curbPaintMat);
                curbTop.position.set(bs.cx, 0.192, side * 4.72);
                env.add(curbTop);
            });
        });

        // Explanada urbana Sur entre vereda (+8.40) y línea de casas Sur (+17.80) para encuadres limpios
        const southPlaza = new THREE.Mesh(new THREE.BoxGeometry(71.8, 0.16, 9.6), swMat);
        southPlaza.position.set(0, 0.08, 13.2);
        southPlaza.receiveShadow = true;
        env.add(southPlaza);

        // 4. Densa reconstrucción de casas urbanas (>38 edificaciones 3D)
        const palette = ['#eadfce', '#dce6ec', '#f2d8b3', '#d7e3d4', '#e6d2c5', '#f3efe6', '#d8cfc4', '#e9decb'];
        const heights = [1, 2, 1, 3, 2, 1, 2, 2, 1, 3, 2, 1];

        // Fila principal Norte: 12 casas (x = -33 a +33, frente en z = -8.40)
        for (let i = 0; i < 12; i++) {
            const x = -33.0 + i * 6.0;
            buildUrbanBuilding(env, T, x, -11.50, 6.0, 6.20, heights[i % heights.length], 1, palette[i % palette.length], i);
        }

        // Segunda fila Norte de fondo (z = -19.0) para densidad urbana sin huecos
        for (let i = 0; i < 9; i++) {
            const x = -28.0 + i * 7.0;
            buildUrbanBuilding(env, T, x, -19.50, 6.8, 6.20, (i % 2 === 0 ? 3 : 2), 1, palette[(i + 3) % palette.length], i + 20);
        }

        // Manzanas de esquina Oeste (-55..-45) y Este (+45..+55) en ambos lados
        [-54.5, -48.5, -45.5, 45.5, 48.5, 54.5].forEach((bx, idx) => {
            buildUrbanBuilding(env, T, bx, -11.50, 5.8, 6.20, (idx % 2 === 0 ? 2 : 1), 1, palette[(idx + 2) % palette.length], idx + 40);
            buildUrbanBuilding(env, T, bx, 11.50, 5.8, 6.20, (idx % 2 === 1 ? 2 : 1), -1, palette[(idx + 5) % palette.length], idx + 50);
        });

        // Fila urbana Sur (z_front = +18.0, dejando z < 17.5 libre para todas las cámaras)
        for (let i = 0; i < 10; i++) {
            const x = -29.0 + i * 6.4;
            buildUrbanBuilding(env, T, x, 21.10, 6.3, 6.20, (i % 3 === 0 ? 2 : 1), -1, palette[(i + 4) % palette.length], i + 70);
        }

        // 5. Postes de alumbrado público en vereda Norte (z = -5.02) y Sur (z = +8.10)
        const poleMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.6, roughness: 0.38 });
        const lampMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xfde68a, emissiveIntensity: 0.25 });
        [-30.0, -18.0, -6.0, 6.0, 18.0, 30.0].forEach((px) => {
            const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, 6.1, 12), poleMat);
            pole.position.set(px, 0.18 + 3.05, -5.02);
            pole.castShadow = true;
            const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 1.45), poleMat);
            arm.position.set(px, 6.22, -4.32);
            const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.38), lampMat);
            lamp.position.set(px, 6.16, -3.70);
            env.add(pole, arm, lamp);
        });

        // 6. Árboles urbanos en vereda Norte (z = -7.65, detrás del cerco sin estorbar equipos)
        const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.9 });
        const leafMat1 = new THREE.MeshStandardMaterial({ color: 0x2f6f3e, roughness: 0.85 });
        const leafMat2 = new THREE.MeshStandardMaterial({ color: 0x3d8b4f, roughness: 0.82 });
        [-22.0, -11.5, 11.5, 22.0].forEach((tx) => {
            const tree = new THREE.Group();
            tree.position.set(tx, 0.18, -7.65);
            const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 2.2, 10), trunkMat);
            trunk.position.y = 1.1; trunk.castShadow = true;
            const c1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95, 1), leafMat1);
            c1.position.set(0, 2.65, 0); c1.castShadow = true;
            const c2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.72, 1), leafMat2);
            c2.position.set(0.45, 2.95, 0.22); c2.castShadow = true;
            tree.add(trunk, c1, c2);
            env.add(tree);
        });

        scene.add(env);
        return { env, potholes };
    }

    return { buildCalleMayorNovoa };
})();
