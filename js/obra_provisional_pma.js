/**
 * obra_provisional_pma.js
 * Módulo compartido de Obras Provisionales, Señalización Ambiental y Gestión Integral de Residuos:
 *  1. Punto Ecológico — Residuos NO PELIGROSOS (NTP 900.058-2019: Verde, Marrón, Amarillo, Negro con etiquetas)
 *  2. Almacén Temporal — Residuos PELIGROSOS (D.L. 1278 / EO-RS: sardinel antiderrame, jaula malla,
 *     rombo NFPA 704, 2 cilindros rojos herméticos, Kit Antiderrame y Extintor PQS 12 kg)
 *  3. Señalización Ambiental (TR-11 Prohibido Bocina <=50 dB, Vel. Máx 20 km/h, EPP TR-10, GORE TR-73)
 *  4. buildCompletedPrelimSite(scene): arma todo el cerco en veredas y zona inicial para Módulo 02+
 */

window.ObraProvisionalPMA = (function () {
    'use strict';

    const Y_SW = 0.18;

    function createDrumLabelTexture(title, sub, bgHex, fgHex) {
        const c = document.createElement('canvas');
        c.width = 256; c.height = 128;
        const ctx = c.getContext('2d');
        ctx.fillStyle = bgHex;
        ctx.fillRect(0, 0, 256, 128);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 5;
        ctx.strokeRect(6, 6, 244, 116);
        ctx.fillStyle = fgHex;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = 'bold 26px "Segoe UI", Arial, sans-serif';
        ctx.fillText(title, 128, 48);
        ctx.font = 'bold 17px "Segoe UI", Arial, sans-serif';
        ctx.fillText(sub, 128, 86);
        const t = new THREE.CanvasTexture(c);
        t.encoding = THREE.sRGBEncoding;
        return t;
    }

    function createNFPASignTexture() {
        const c = document.createElement('canvas');
        c.width = 512; c.height = 220;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#991b1b';
        ctx.fillRect(0, 0, 512, 220);
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 10;
        ctx.strokeRect(6, 6, 500, 208);

        ctx.fillStyle = '#ffffff';
        ctx.font = '900 28px "Segoe UI", Arial, sans-serif';
        ctx.fillText('RESIDUOS PELIGROSOS', 24, 58);
        ctx.fillStyle = '#fef08a';
        ctx.font = 'bold 18px "Segoe UI", Arial, sans-serif';
        ctx.fillText('D.L. 1278 · DISPOSICIÓN CON EO-RS', 24, 96);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 16px "Segoe UI", Arial, sans-serif';
        ctx.fillText('ACEITES · FILTROS · TRAPOS HIDROCARBUROS', 24, 134);
        ctx.fillText('BANDEJA ESTANCA + KIT ANTIDERRAME', 24, 166);

        // Rombo NFPA 704 a la derecha
        const cx = 432, cy = 110, s = 34;
        const quads = [
            { dx: 0, dy: -s, col: '#dc2626', txt: '2' },
            { dx: -s, dy: 0, col: '#2563eb', txt: '2' },
            { dx: s, dy: 0, col: '#facc15', txt: '0' },
            { dx: 0, dy: s, col: '#ffffff', txt: 'W' }
        ];
        quads.forEach((q) => {
            ctx.save();
            ctx.translate(cx + q.dx, cy + q.dy);
            ctx.rotate(Math.PI / 4);
            ctx.fillStyle = q.col;
            ctx.fillRect(-22, -22, 44, 44);
            ctx.strokeStyle = '#111827';
            ctx.lineWidth = 3;
            ctx.strokeRect(-22, -22, 44, 44);
            ctx.restore();
            ctx.fillStyle = q.col === '#ffffff' || q.col === '#facc15' ? '#111827' : '#ffffff';
            ctx.font = '900 20px Arial';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(q.txt, cx + q.dx, cy + q.dy);
        });

        const t = new THREE.CanvasTexture(c);
        t.encoding = THREE.sRGBEncoding;
        return t;
    }

    function addObj(scene, arr, obj) {
        scene.add(obj);
        if (arr) arr.push(obj);
    }

    function buildWasteAndSignage(scene, targetArr) {
        const T = window.PBRTextures;
        const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.65, roughness: 0.35 });
        const concMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.88 });
        const wireMat = new THREE.MeshStandardMaterial({ color: 0x64748b, wireframe: true });

        // ====================================================================
        // 1. PUNTO ECOLÓGICO — RESIDUOS NO PELIGROSOS (NTP 900.058-2019)
        // Ubicado al inicio lado Sur: x = -24.4, z = +2.85
        // ====================================================================
        const eco = new THREE.Group();
        eco.position.set(-24.4, 0.01, 2.85);

        const ecoSlab = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.08, 1.35), concMat);
        ecoSlab.position.y = 0.04;
        ecoSlab.receiveShadow = true;
        eco.add(ecoSlab);

        // Estructura metálica y techo inclinado verde
        [-1.50, 1.50].forEach((px) => {
            [-0.52, 0.52].forEach((pz) => {
                const p = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 2.05, 8), steelMat);
                p.position.set(px, 1.06, pz);
                p.castShadow = true;
                eco.add(p);
            });
        });

        const ecoRoof = new THREE.Mesh(
            new THREE.BoxGeometry(3.45, 0.09, 1.55),
            new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.48 })
        );
        ecoRoof.position.set(0, 2.12, 0);
        ecoRoof.rotation.x = -0.10;
        ecoRoof.castShadow = true;
        eco.add(ecoRoof);

        // Cartel superior "RESIDUOS NO PELIGROSOS · NTP 900.058"
        const noPelTex = T.createSignTexture(
            'RESIDUOS NO PELIGROSOS · NTP 900.058',
            'APROVECHABLES | ORGÁNICOS | METALES | NO APROVECH.',
            '#064e3b', '#ffffff', '#10b981'
        );
        const noPelBoard = new THREE.Mesh(
            new THREE.BoxGeometry(3.10, 0.56, 0.05),
            new THREE.MeshStandardMaterial({ map: noPelTex, roughness: 0.35 })
        );
        noPelBoard.position.set(0, 1.82, -0.50);
        eco.add(noPelBoard);

        // 4 Tachos rotulados con tapa y asas
        const bins = [
            { x: -1.08, col: 0x16a34a, hex: '#16a34a', fg: '#ffffff', title: 'VERDE', sub: 'APROVECH.' },
            { x: -0.36, col: 0x78350f, hex: '#78350f', fg: '#ffffff', title: 'MARRÓN', sub: 'ORGÁNICOS' },
            { x: 0.36, col: 0xeab308, hex: '#eab308', fg: '#111827', title: 'AMARILLO', sub: 'METALES' },
            { x: 1.08, col: 0x1f2937, hex: '#1f2937', fg: '#ffffff', title: 'NEGRO', sub: 'NO APROV.' }
        ];
        bins.forEach((b) => {
            const body = new THREE.Mesh(
                new THREE.CylinderGeometry(0.24, 0.21, 0.88, 16),
                new THREE.MeshStandardMaterial({ color: b.col, roughness: 0.42 })
            );
            body.position.set(b.x, 0.52, 0);
            body.castShadow = true;
            eco.add(body);

            const lid = new THREE.Mesh(
                new THREE.CylinderGeometry(0.255, 0.255, 0.08, 16),
                new THREE.MeshStandardMaterial({ color: b.col, roughness: 0.35 })
            );
            lid.position.set(b.x, 0.98, 0);
            eco.add(lid);

            const lbl = new THREE.Mesh(
                new THREE.PlaneGeometry(0.36, 0.22),
                new THREE.MeshStandardMaterial({ map: createDrumLabelTexture(b.title, b.sub, b.hex, b.fg) })
            );
            lbl.position.set(b.x, 0.60, -0.235);
            lbl.rotation.y = Math.PI;
            eco.add(lbl);
            const lblF = lbl.clone();
            lblF.position.set(b.x, 0.60, 0.235);
            lblF.rotation.y = 0;
            eco.add(lblF);
        });
        addObj(scene, targetArr, eco);

        // ====================================================================
        // 2. ALMACÉN TEMPORAL — RESIDUOS PELIGROSOS (D.L. 1278 / EO-RS)
        // Ubicado junto al anterior: x = -20.6, z = +2.85
        // ====================================================================
        const haz = new THREE.Group();
        haz.position.set(-20.6, 0.01, 2.85);

        // Losa + Sardinel antiderrame amarillo/negro (contención secundaria 110%)
        const hazSlab = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.08, 1.45), concMat);
        hazSlab.position.y = 0.04;
        hazSlab.receiveShadow = true;
        haz.add(hazSlab);

        const bermMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.55 });
        [[0, -0.68, 2.8, 0.10], [0, 0.68, 2.8, 0.10], [-1.35, 0, 0.10, 1.45], [1.35, 0, 0.10, 1.45]].forEach(([bx, bz, bw, bd]) => {
            const berm = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.16, bd), bermMat);
            berm.position.set(bx, 0.12, bz);
            berm.castShadow = true;
            haz.add(berm);
        });

        // Jaula metálica + techo rojo
        [-1.30, 1.30].forEach((px) => {
            [-0.64, 0.64].forEach((pz) => {
                const p = new THREE.Mesh(new THREE.BoxGeometry(0.07, 2.10, 0.07), steelMat);
                p.position.set(px, 1.12, pz);
                p.castShadow = true;
                haz.add(p);
            });
        });
        const hazCage = new THREE.Mesh(new THREE.BoxGeometry(2.58, 1.55, 1.24), wireMat);
        hazCage.position.set(0, 1.02, 0);
        haz.add(hazCage);

        const hazRoof = new THREE.Mesh(
            new THREE.BoxGeometry(2.98, 0.09, 1.65),
            new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.45 })
        );
        hazRoof.position.set(0, 2.22, 0);
        hazRoof.rotation.x = -0.10;
        hazRoof.castShadow = true;
        haz.add(hazRoof);

        // Cartel NFPA 704 Peligrosos
        const nfpaBoard = new THREE.Mesh(
            new THREE.BoxGeometry(2.55, 0.84, 0.05),
            new THREE.MeshStandardMaterial({ map: createNFPASignTexture(), roughness: 0.35 })
        );
        nfpaBoard.position.set(0, 1.85, -0.64);
        haz.add(nfpaBoard);
        const nfpaBoardF = nfpaBoard.clone();
        nfpaBoardF.position.set(0, 1.85, 0.64);
        haz.add(nfpaBoardF);

        // 2 Cilindros metálicos ROJOS herméticos de 200 L
        const drumRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.38, metalness: 0.35 });
        const drumRingMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.5 });
        [
            { x: -0.78, t: 'TRAPOS', s: 'HIDROCARB.' },
            { x: -0.05, t: 'FILTROS', s: 'ACEITE USADO' }
        ].forEach((d) => {
            const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.29, 0.94, 18), drumRedMat);
            cyl.position.set(d.x, 0.55, 0);
            cyl.castShadow = true;
            haz.add(cyl);

            [0.32, 0.78].forEach((ry) => {
                const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.305, 0.305, 0.035, 18), drumRingMat);
                ring.position.set(d.x, ry, 0);
                haz.add(ring);
            });

            const lbl = new THREE.Mesh(
                new THREE.PlaneGeometry(0.38, 0.22),
                new THREE.MeshStandardMaterial({ map: createDrumLabelTexture(d.t, d.s, '#fef08a', '#991b1b') })
            );
            lbl.position.set(d.x, 0.55, -0.305);
            lbl.rotation.y = Math.PI;
            haz.add(lbl);
        });

        // Kit Antiderrame (cofre amarillo + balde arena) y Extintor PQS 12 kg
        const kitBox = new THREE.Mesh(
            new THREE.BoxGeometry(0.56, 0.44, 0.42),
            new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 })
        );
        kitBox.position.set(0.68, 0.30, 0.12);
        kitBox.castShadow = true;
        haz.add(kitBox);
        const kitLbl = new THREE.Mesh(
            new THREE.PlaneGeometry(0.46, 0.22),
            new THREE.MeshStandardMaterial({ map: createDrumLabelTexture('KIT', 'ANTIDERRAME', '#111827', '#facc15') })
        );
        kitLbl.position.set(0.68, 0.30, -0.10);
        kitLbl.rotation.y = Math.PI;
        haz.add(kitLbl);

        const extBody = new THREE.Mesh(
            new THREE.CylinderGeometry(0.10, 0.10, 0.58, 14),
            new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.3 })
        );
        extBody.position.set(1.12, 0.37, -0.25);
        extBody.castShadow = true;
        haz.add(extBody);

        addObj(scene, targetArr, haz);

        // ====================================================================
        // 3. SEÑALIZACIÓN AMBIENTAL ADICIONAL (TR-11, VELOCIDAD, EPP)
        // ====================================================================
        const signs = [
            {
                x: -16.2, z: -5.42, y: Y_SW, ry: 0,
                l1: 'PROHIBIDO BOCINA · ≤ 50 dB', l2: 'ZONA ESCOLAR · PMA TR-11',
                bg: '#ffffff', fg: '#b91c1c', bd: '#dc2626'
            },
            {
                x: -19.2, z: 5.42, y: Y_SW, ry: Math.PI,
                l1: 'VELOCIDAD MÁXIMA 20 km/h', l2: 'TRÁNSITO DE OBRA · C. MAYOR NOVOA',
                bg: '#fef08a', fg: '#111827', bd: '#d97706'
            },
            {
                x: -26.5, z: -3.25, y: 0, ry: Math.PI / 2,
                l1: 'USO OBLIGATORIO DE EPP', l2: 'CASCO · MASCARILLA · OREJERAS (TR-10)',
                bg: '#1d4ed8', fg: '#ffffff', bd: '#93c5fd'
            }
        ];
        signs.forEach((s) => {
            const sg = new THREE.Group();
            sg.position.set(s.x, s.y, s.z);
            sg.rotation.y = s.ry;
            const post = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.25, 10), steelMat);
            post.position.y = 1.125;
            post.castShadow = true;
            const board = new THREE.Mesh(
                new THREE.BoxGeometry(1.55, 0.72, 0.04),
                new THREE.MeshStandardMaterial({ map: T.createSignTexture(s.l1, s.l2, s.bg, s.fg, s.bd), roughness: 0.35 })
            );
            board.position.set(0, 1.92, 0);
            board.castShadow = true;
            sg.add(post, board);
            addObj(scene, targetArr, sg);
        });
    }

    function buildCompletedPrelimSite(scene) {
        const T = window.PBRTextures;
        const concreteTex = T.createConcreteFootingTextures();
        const matFooting = new THREE.MeshStandardMaterial({ map: concreteTex.map, bumpMap: concreteTex.bumpMap, bumpScale: 0.03, roughness: 0.9 });
        const woodTex = T.createWoodTextures(1, 2);
        const matWood = new THREE.MeshStandardMaterial({ map: woodTex.map, bumpMap: woodTex.bumpMap, bumpScale: 0.02, roughness: 0.8 });
        const woodRailTex = T.createWoodTextures(3, 1);
        const matWoodRail = new THREE.MeshStandardMaterial({ map: woodRailTex.map, bumpMap: woodRailTex.bumpMap, bumpScale: 0.02, roughness: 0.8 });
        const steelMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.78, roughness: 0.32 });
        const raschelTex = T.createRaschelMeshTextures(5, 3);
        const matRaschel = new THREE.MeshStandardMaterial({
            map: raschelTex.map, alphaMap: raschelTex.alphaMap, bumpMap: raschelTex.bumpMap,
            bumpScale: 0.015, transparent: true, alphaTest: 0.14, side: THREE.DoubleSide, roughness: 0.68
        });
        const matTape = new THREE.MeshStandardMaterial({ map: T.createDangerTapeTexture(8), side: THREE.DoubleSide, roughness: 0.42 });

        const xStart = -28.0, xEnd = 28.0, stepX = 2.80;
        [-5.55, 5.55].forEach((z) => {
            const outDir = z > 0 ? 1 : -1;
            const inDir = -outDir;
            for (let x = xStart; x <= xEnd + 0.01; x += stepX) {
                const dado = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.32), matFooting);
                dado.position.set(x, Y_SW + 0.11, z); dado.castShadow = true;
                const post = new THREE.Mesh(new THREE.BoxGeometry(0.10, 2.25, 0.10), matWood);
                post.position.set(x, Y_SW + 1.165, z); post.castShadow = true;
                scene.add(dado, post);

                if (x < xEnd - 0.1) {
                    const midX = x + stepX / 2;
                    [0.36, 1.20, 2.08].forEach((ry) => {
                        const rail = new THREE.Mesh(new THREE.BoxGeometry(stepX, 0.08, 0.045), matWoodRail);
                        rail.position.set(midX, Y_SW + ry, z + inDir * 0.068);
                        scene.add(rail);
                    });
                    const kick = new THREE.Mesh(new THREE.BoxGeometry(stepX, 0.28, 0.028), matWoodRail);
                    kick.position.set(midX, Y_SW + 0.14, z + outDir * 0.062);
                    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(stepX - 0.04, 1.88), matRaschel);
                    mesh.position.set(midX, Y_SW + 1.22, z + outDir * 0.055);
                    const tape = new THREE.Mesh(new THREE.BoxGeometry(stepX - 0.02, 0.075, 0.008), matTape);
                    tape.position.set(midX, Y_SW + 1.38, z + outDir * 0.082);
                    scene.add(kick, mesh, tape);
                }
            }
        });

        // Cierre Este + Losa inicial intacta + Caseta + 2 Baños + Cartel + Residuos y Señales
        const eastMesh = new THREE.Mesh(new THREE.PlaneGeometry(11.1, 2.08), matRaschel);
        eastMesh.rotation.y = Math.PI / 2;
        eastMesh.position.set(28.04, 1.24, 0);
        scene.add(eastMesh);

        const pad = new THREE.Mesh(
            new THREE.BoxGeometry(9.8, 0.015, 9.0),
            new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.85 })
        );
        pad.position.set(-23.0, 0.008, 0); pad.receiveShadow = true;
        const div = new THREE.Mesh(
            new THREE.BoxGeometry(0.22, 0.02, 9.0),
            new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.5 })
        );
        div.position.set(-18.0, 0.012, 0);
        scene.add(pad, div);

        // Caseta TR-29
        const caseta = new THREE.Group();
        caseta.position.set(-24.2, 0.01, -2.55);
        const body = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.35, 1.65), new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.55 }));
        body.position.y = 1.175; body.castShadow = true;
        const roof = new THREE.Mesh(new THREE.BoxGeometry(3.70, 0.14, 1.90), new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.42 }));
        roof.position.y = 2.42; roof.castShadow = true;
        caseta.add(body, roof);
        scene.add(caseta);

        // 2 Baños TR-20
        [-20.5, -19.1].forEach((bx) => {
            const b = new THREE.Mesh(new THREE.BoxGeometry(1.02, 2.15, 1.02), new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.42 }));
            b.position.set(bx, 1.085, -2.85); b.castShadow = true;
            const r = new THREE.Mesh(new THREE.BoxGeometry(1.10, 0.16, 1.10), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 }));
            r.position.set(bx, 2.23, -2.85);
            scene.add(b, r);
        });

        // Cartel GORE Tumbes TR-73
        const cartel = new THREE.Group();
        cartel.position.set(-27.2, Y_SW, -6.55);
        [-1.05, 1.05].forEach((px) => {
            const p = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.9, 10), steelMat);
            p.position.set(px, 1.45, 0); cartel.add(p);
        });
        const board = new THREE.Mesh(
            new THREE.BoxGeometry(2.7, 1.45, 0.08),
            new THREE.MeshStandardMaterial({ map: T.createSignTexture('RECONSTRUCCIÓN MAYOR NOVOA', 'GOBIERNO REGIONAL TUMBES · PMA TR-73', '#0f2442', '#ffffff', '#f59e0b') })
        );
        board.position.set(0, 2.25, 0); cartel.add(board);
        scene.add(cartel);

        buildWasteAndSignage(scene, null);
    }

    return { buildWasteAndSignage, buildCompletedPrelimSite };
})();
