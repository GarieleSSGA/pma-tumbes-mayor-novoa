/**
 * mod01_cerco_real.js
 * Módulo 01 3D: Fase Preliminar — Cerco Perimétrico sobre VEREDAS (y = 0.18),
 * Zona Inicial de Casetas/Baños sin reconstrucción (x = -28 a -18 m),
 * y Tramo Destruido con Baches de 46 m (x = -18 a +28 m) en Calle Mayor Novoa (Tumbes).
 */

window.Mod01CercoReal = (function () {
    'use strict';

    let scene, camera, renderer, controls, canvasEl;
    let clock = new THREE.Clock();
    let currentStep = 4;
    let isPlaying = false;
    let stepTimer = 0;

    let stepGroups = [[], [], [], [], []]; // 0: Trazado/Dados, 1: Postes/Largueros, 2: Malla/Portón, 3: Casetas/Baños/Vigía, 4: Residuos Pelig./No Pelig. + Señalización
    let gateLeft, gateRight, vigiaArm;

    const Y_SW = 0.18; // Cota exacta de vereda

    const STEPS_META = [
        {
            week: 'PASO 01 · TRAZADO',
            title: 'Dados en Vereda y Collarines',
            desc: 'Trazado con cal, dados de concreto (0.32×0.22×0.32 m) y collarines galvanizados instalados ENCIMA de ambas veredas (y = 0.18 m), dejando libre toda la pista.',
            tag: 'TR-03 · CERCO SOBRE VEREDA',
            progs: ['sen', 'sst']
        },
        {
            week: 'PASO 02 · ESTRUCTURA',
            title: 'Postes, Largueros y Arriostres 45°',
            desc: '21 postes por frente con sombrerete metálico, 3 largueros con platinas en L, puntales a 45° apoyados en vereda y zócalo guarda-polvo.',
            tag: 'TR-03 · ESTRUCTURA FIRME',
            progs: ['sen', 'sst']
        },
        {
            week: 'PASO 03 · CERRAMIENTO',
            title: 'Malla Raschel, Cinta y Portón Doble',
            desc: 'Cerramiento continuo de 56 m en malla Raschel verde con listones clavadizos, cinta de peligro y portón doble hoja de ingreso.',
            tag: 'BARRERA CONTRA POLVO (TR-03)',
            progs: ['prev', 'sen']
        },
        {
            week: 'PASO 04 · ZONA INICIAL',
            title: 'Casetas, Baños, Cartel y Vigía',
            desc: 'Zona inicial intacta (-28 a -18 m) con Caseta (TR-29), 2 Baños Químicos (TR-20), Cartel GORE (TR-73) y Vigía (TR-82).',
            tag: 'OBRAS PROVISIONALES Y SST',
            progs: ['sst', 'sen', 'prev']
        },
        {
            week: 'PASO 05 · RESIDUOS Y SEÑALES',
            title: 'Residuos Peligrosos y No Peligrosos',
            desc: 'Punto Ecológico NTP 900.058 (4 tachos rotulados) + Almacén de Residuos Peligrosos D.L. 1278 (bandeja estanca, rombo NFPA, cilindros rojos, Kit Antiderrame) y Señales.',
            tag: 'RESIDUOS SÓLIDOS + SEÑALIZACIÓN',
            progs: ['res', 'sen', 'con']
        }
    ];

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

        window.EntornoUrbanoTumbes.buildCalleMayorNovoa(scene);
        buildCercoSobreVereda();
        buildZonaInicialYVigia();
        window.ObraProvisionalPMA.buildWasteAndSignage(scene, stepGroups[4]);

        setStep(4);
        setCamera('general');
        resize();
        window.addEventListener('resize', resize);
        animate();
    }

    function buildCercoSobreVereda() {
        const T = window.PBRTextures;
        const concreteTex = T.createConcreteFootingTextures();
        const matFooting = new THREE.MeshStandardMaterial({
            map: concreteTex.map, bumpMap: concreteTex.bumpMap, bumpScale: 0.03, roughness: 0.9
        });
        const woodTex = T.createWoodTextures(1, 2);
        const matWood = new THREE.MeshStandardMaterial({
            map: woodTex.map, bumpMap: woodTex.bumpMap, bumpScale: 0.02, roughness: 0.8
        });
        const woodRailTex = T.createWoodTextures(3, 1);
        const matWoodRail = new THREE.MeshStandardMaterial({
            map: woodRailTex.map, bumpMap: woodRailTex.bumpMap, bumpScale: 0.02, roughness: 0.8
        });
        const steelMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.78, roughness: 0.32 });
        const boltMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.85, roughness: 0.25 });

        const raschelTex = T.createRaschelMeshTextures(5, 3);
        const matRaschel = new THREE.MeshStandardMaterial({
            map: raschelTex.map, alphaMap: raschelTex.alphaMap, bumpMap: raschelTex.bumpMap,
            bumpScale: 0.015, transparent: true, alphaTest: 0.14, side: THREE.DoubleSide, roughness: 0.68
        });
        const tapeTex = T.createDangerTapeTexture(8);
        const matTape = new THREE.MeshStandardMaterial({ map: tapeTex, side: THREE.DoubleSide, roughness: 0.42 });

        // Cerco longitudinal de 56 m (x = -28.0 a +28.0) ENCIMA de las veredas (z = ±5.55, yBase = 0.18)
        const xStart = -28.0, xEnd = 28.0, stepX = 2.80;
        const zLines = [-5.55, 5.55];

        const chalkMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
        zLines.forEach((z) => {
            const chalk = new THREE.Mesh(new THREE.BoxGeometry(56.4, 0.012, 0.06), chalkMat);
            chalk.position.set(0, Y_SW + 0.006, z);
            scene.add(chalk);
            stepGroups[0].push(chalk);
        });

        zLines.forEach((z) => {
            const outDir = z > 0 ? 1 : -1; // Hacia las fachadas (peatones)
            const inDir = -outDir;         // Hacia el bordillo y la pista

            for (let x = xStart; x <= xEnd + 0.01; x += stepX) {
                // PASO 0: Dado de concreto sentado sobre la vereda (y = 0.18..0.40) + Collarín + Pernos
                const dado = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.32), matFooting);
                dado.position.set(x, Y_SW + 0.11, z);
                dado.castShadow = true;
                dado.receiveShadow = true;
                scene.add(dado);
                stepGroups[0].push(dado);

                const collar = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.08, 0.13), steelMat);
                collar.position.set(x, Y_SW + 0.26, z);
                collar.castShadow = true;
                scene.add(collar);
                stepGroups[0].push(collar);

                [[-0.04, 0.068], [0.04, 0.068], [-0.04, -0.068], [0.04, -0.068]].forEach(([bx, bz]) => {
                    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.018, 6), boltMat);
                    bolt.rotation.x = Math.PI / 2;
                    bolt.position.set(x + bx, Y_SW + 0.26, z + bz);
                    scene.add(bolt);
                    stepGroups[0].push(bolt);
                });

                // PASO 1: Poste cuadrado estructural (y = 0.22..2.47) + Sombrerete metálico
                const post = new THREE.Mesh(new THREE.BoxGeometry(0.10, 2.25, 0.10), matWood);
                post.position.set(x, Y_SW + 1.165, z);
                post.castShadow = true;
                post.receiveShadow = true;
                scene.add(post);
                stepGroups[1].push(post);

                const cap = new THREE.Mesh(new THREE.ConeGeometry(0.082, 0.048, 4), steelMat);
                cap.rotation.y = Math.PI / 4;
                cap.position.set(x, Y_SW + 2.314, z);
                scene.add(cap);
                stepGroups[1].push(cap);

                // Arriostre diagonal a 45° apoyado en la misma vereda (z = ±4.92, y = 0.18) detrás del sardinel
                const idx = Math.round((x - xStart) / stepX);
                if (idx % 2 === 1) {
                    const zHeel = z + inDir * 0.63; // ±4.92 (sobre vereda, detrás del sardinel ±4.72)
                    const heel = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.24), matFooting);
                    heel.position.set(x, Y_SW + 0.06, zHeel);
                    heel.castShadow = true;
                    heel.receiveShadow = true;
                    scene.add(heel);
                    stepGroups[1].push(heel);

                    const pTop = new THREE.Vector3(x, Y_SW + 1.18, z + inDir * 0.05);
                    const pBot = new THREE.Vector3(x, Y_SW + 0.12, zHeel);
                    const dir = new THREE.Vector3().subVectors(pTop, pBot);
                    const brace = new THREE.Mesh(new THREE.BoxGeometry(0.068, dir.length(), 0.068), matWood);
                    brace.position.copy(pBot).addScaledVector(dir, 0.5);
                    brace.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
                    brace.castShadow = true;
                    scene.add(brace);
                    stepGroups[1].push(brace);

                    const topPlate = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.11, 0.09), steelMat);
                    topPlate.position.copy(pTop);
                    const botPlate = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.035, 0.10), steelMat);
                    botPlate.position.set(x, Y_SW + 0.135, zHeel);
                    scene.add(topPlate, botPlate);
                    stepGroups[1].push(topPlate, botPlate);
                }

                // Tramos entre postes
                if (x < xEnd - 0.1) {
                    const midX = x + stepX / 2;

                    [0.36, 1.20, 2.08].forEach((ry) => {
                        const rail = new THREE.Mesh(new THREE.BoxGeometry(stepX, 0.08, 0.045), matWoodRail);
                        rail.position.set(midX, Y_SW + ry, z + inDir * 0.068);
                        rail.castShadow = true;
                        scene.add(rail);
                        stepGroups[1].push(rail);

                        const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.10, 0.014), steelMat);
                        bracket.position.set(x, Y_SW + ry, z + inDir * 0.095);
                        scene.add(bracket);
                        stepGroups[1].push(bracket);
                    });

                    // Zócalo guarda-polvo al ras de la vereda (y = 0.18..0.46)
                    const kickboard = new THREE.Mesh(new THREE.BoxGeometry(stepX, 0.28, 0.028), matWoodRail);
                    kickboard.position.set(midX, Y_SW + 0.14, z + outDir * 0.062);
                    kickboard.castShadow = true;
                    kickboard.receiveShadow = true;
                    scene.add(kickboard);
                    stepGroups[1].push(kickboard);

                    // PASO 2: Malla Raschel Verde + Cinta de Peligro
                    const meshPanel = new THREE.Mesh(new THREE.PlaneGeometry(stepX - 0.04, 1.88), matRaschel);
                    meshPanel.position.set(midX, Y_SW + 1.22, z + outDir * 0.055);
                    meshPanel.castShadow = true;
                    scene.add(meshPanel);
                    stepGroups[2].push(meshPanel);

                    const tape = new THREE.Mesh(new THREE.BoxGeometry(stepX - 0.02, 0.075, 0.008), matTape);
                    tape.position.set(midX, Y_SW + 1.38, z + outDir * 0.082);
                    scene.add(tape);
                    stepGroups[2].push(tape);
                }

                const batten = new THREE.Mesh(new THREE.BoxGeometry(0.055, 1.90, 0.022), matWood);
                batten.position.set(x, Y_SW + 1.22, z + outDir * 0.068);
                batten.castShadow = true;
                scene.add(batten);
                stepGroups[2].push(batten);
            }
        });

        // Cierre transversal Este (x = +28.0, sobre veredas y calzada)
        const eastRail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.09, 11.1), matWoodRail);
        eastRail.position.set(28.0, 2.26, 0);
        const eastMesh = new THREE.Mesh(new THREE.PlaneGeometry(11.1, 2.08), matRaschel);
        eastMesh.rotation.y = Math.PI / 2;
        eastMesh.position.set(28.04, 1.24, 0);
        scene.add(eastRail, eastMesh);
        stepGroups[1].push(eastRail);
        stepGroups[2].push(eastMesh);

        // Alas laterales en vereda Oeste (x = -28.0, z = ±4.72 a ±5.55) conectando al portón
        [-1, 1].forEach((side) => {
            const wing = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 1.92), matRaschel);
            wing.rotation.y = Math.PI / 2;
            wing.position.set(-28.0, Y_SW + 1.14, side * 5.14);
            scene.add(wing);
            stepGroups[2].push(wing);
        });

        // Portón doble hoja articulado en el ingreso Oeste (x = -28.0, z = -4.60 a +4.60)
        function createGateLeaf(hingeZ, dirZ) {
            const pivot = new THREE.Group();
            pivot.position.set(-28.0, 0.04, hingeZ);
            const w = 4.50, h = 2.15;

            const v1 = new THREE.Mesh(new THREE.BoxGeometry(0.07, h, 0.08), matWood);
            v1.position.set(0, h / 2, dirZ * 0.04);
            const v2 = new THREE.Mesh(new THREE.BoxGeometry(0.07, h, 0.08), matWood);
            v2.position.set(0, h / 2, dirZ * (w - 0.04));
            const hTop = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.08, w), matWood);
            hTop.position.set(0, h - 0.04, dirZ * (w / 2));
            const hMid = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.08, w), matWood);
            hMid.position.set(0, h / 2, dirZ * (w / 2));
            const hBot = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.08, w), matWood);
            hBot.position.set(0, 0.04, dirZ * (w / 2));
            [v1, v2, hTop, hMid, hBot].forEach((m) => { m.castShadow = true; pivot.add(m); });

            const infill = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.10, h - 0.10), matRaschel);
            infill.rotation.y = Math.PI / 2;
            infill.position.set(-0.04, h / 2, dirZ * (w / 2));
            pivot.add(infill);

            [0.45, 1.72].forEach((hy) => {
                const strap = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.07, 0.36), steelMat);
                strap.position.set(-0.045, hy, dirZ * 0.16);
                pivot.add(strap);
            });

            scene.add(pivot);
            stepGroups[2].push(pivot);
            return pivot;
        }
        gateLeft = createGateLeaf(-4.60, 1);
        gateRight = createGateLeaf(4.60, -1);
        gateLeft.rotation.y = 0.56;
        gateRight.rotation.y = -0.56;
    }

    function buildZonaInicialYVigia() {
        const T = window.PBRTextures;

        // Losa limpia de zona inicial (x = -28.0 a -18.0) NO sujeta a reconstrucción + línea divisoria amarilla
        const padMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.85 });
        const stagingPad = new THREE.Mesh(new THREE.BoxGeometry(9.8, 0.015, 9.0), padMat);
        stagingPad.position.set(-23.0, 0.008, 0);
        stagingPad.receiveShadow = true;
        scene.add(stagingPad);
        stepGroups[3].push(stagingPad);

        const divLine = new THREE.Mesh(
            new THREE.BoxGeometry(0.22, 0.02, 9.0),
            new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.5 })
        );
        divLine.position.set(-18.0, 0.012, 0);
        scene.add(divLine);
        stepGroups[3].push(divLine);

        // 1. Caseta Prefabricada (Almacén / Guardianía TR-29) al INICIO (x = -24.2, z = -2.35)
        const caseta = new THREE.Group();
        caseta.position.set(-24.2, 0.01, -2.35);
        const matWall = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.55 });
        const matRoof = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.42, metalness: 0.25 });
        const matDoor = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5 });

        const body = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.35, 1.65), matWall);
        body.position.y = 1.175; body.castShadow = true; body.receiveShadow = true;
        const roof = new THREE.Mesh(new THREE.BoxGeometry(3.70, 0.14, 1.90), matRoof);
        roof.position.y = 2.42; roof.castShadow = true;
        const door = new THREE.Mesh(new THREE.BoxGeometry(0.86, 1.85, 0.06), matDoor);
        door.position.set(-0.80, 0.925, 0.83);
        const win = new THREE.Mesh(
            new THREE.BoxGeometry(1.20, 0.85, 0.06),
            new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.15, metalness: 0.35 })
        );
        win.position.set(0.80, 1.45, 0.83);
        caseta.add(body, roof, door, win);
        scene.add(caseta);
        stepGroups[3].push(caseta);

        // 2. Baños Químicos Portátiles (TR-20) al INICIO (x = -20.5 y -19.1, z = -2.65)
        [-20.5, -19.1].forEach((bx) => {
            const bano = new THREE.Group();
            bano.position.set(bx, 0.01, -2.65);
            const bBody = new THREE.Mesh(
                new THREE.BoxGeometry(1.02, 2.15, 1.02),
                new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.42 })
            );
            bBody.position.y = 1.075; bBody.castShadow = true;
            const bRoof = new THREE.Mesh(
                new THREE.BoxGeometry(1.10, 0.16, 1.10),
                new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 })
            );
            bRoof.position.y = 2.22;
            const vent = new THREE.Mesh(
                new THREE.CylinderGeometry(0.04, 0.04, 0.42, 8),
                new THREE.MeshStandardMaterial({ color: 0x334155 })
            );
            vent.position.set(0.32, 2.45, -0.32);
            const bDoor = new THREE.Mesh(
                new THREE.BoxGeometry(0.72, 1.85, 0.05),
                new THREE.MeshStandardMaterial({ color: 0x0369a1 })
            );
            bDoor.position.set(0, 0.95, 0.52);
            bano.add(bBody, bRoof, vent, bDoor);
            scene.add(bano);
            stepGroups[3].push(bano);
        });

        // 3. Cartel Oficial GORE Tumbes (TR-73) sobre vereda Norte al inicio (x = -27.2, z = -6.55, y = 0.18)
        const cartelGroup = new THREE.Group();
        cartelGroup.position.set(-27.2, Y_SW, -6.55);
        const matPost = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.65, roughness: 0.35 });
        [-1.05, 1.05].forEach((px) => {
            const p = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.9, 10), matPost);
            p.position.set(px, 1.45, 0); p.castShadow = true;
            cartelGroup.add(p);
        });
        const signTex = T.createSignTexture(
            'RECONSTRUCCIÓN MAYOR NOVOA',
            'GOBIERNO REGIONAL TUMBES · PMA TR-73',
            '#0f2442', '#ffffff', '#f59e0b'
        );
        const board = new THREE.Mesh(
            new THREE.BoxGeometry(2.7, 1.45, 0.08),
            new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.35 })
        );
        board.position.set(0, 2.25, 0); board.castShadow = true;
        cartelGroup.add(board);
        scene.add(cartelGroup);
        stepGroups[3].push(cartelGroup);

        // Cartel "PROHIBIDO EL INGRESO" fijado al cerco de vereda Sur
        const stopTex = T.createSignTexture(
            'PROHIBIDO EL INGRESO',
            'SOLO PERSONAL AUTORIZADO • USO EPP',
            '#ffffff', '#b91c1c', '#dc2626'
        );
        const stopSign = new THREE.Mesh(
            new THREE.BoxGeometry(1.55, 0.76, 0.04),
            new THREE.MeshStandardMaterial({ map: stopTex, roughness: 0.35 })
        );
        stopSign.position.set(-23.8, Y_SW + 1.45, 5.65);
        stopSign.castShadow = true;
        scene.add(stopSign);
        stepGroups[3].push(stopSign);

        // 5. Vigía Señalero (TR-82) + Conos de Desvío fuera del portón Oeste (x = -30.4)
        const vigia = new THREE.Group();
        vigia.position.set(-30.4, 0, 0.0);
        const pants = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.80, 0.22), new THREE.MeshStandardMaterial({ color: 0x1e3a5f }));
        pants.position.y = 0.40; pants.castShadow = true; vigia.add(pants);
        const vest = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.56, 0.24), new THREE.MeshStandardMaterial({ color: 0xf97316 }));
        vest.position.y = 1.08; vest.castShadow = true; vigia.add(vest);
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 12), new THREE.MeshStandardMaterial({ color: 0xd9a787 }));
        head.position.y = 1.48; vigia.add(head);
        const helmet = new THREE.Mesh(
            new THREE.SphereGeometry(0.135, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2),
            new THREE.MeshStandardMaterial({ color: 0xfacc15 })
        );
        helmet.position.y = 1.52; vigia.add(helmet);

        vigiaArm = new THREE.Group();
        vigiaArm.position.set(0, 1.25, 0.18);
        const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.55, 8), new THREE.MeshStandardMaterial({ color: 0x334155 }));
        stick.position.y = 0.25; vigiaArm.add(stick);
        const paddle = new THREE.Mesh(
            new THREE.CylinderGeometry(0.18, 0.18, 0.03, 8).rotateZ(Math.PI / 2),
            new THREE.MeshStandardMaterial({ color: 0xdc2626 })
        );
        paddle.position.y = 0.55; vigiaArm.add(paddle);
        vigia.add(vigiaArm);

        scene.add(vigia);
        stepGroups[3].push(vigia);

        const coneMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.45 });
        const coneStripe = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });
        const coneBaseMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 });
        [[-31.2, -2.0], [-31.2, 2.0], [-29.4, -2.8], [-29.4, 2.8], [-18.0, -3.5], [-18.0, 3.5]].forEach(([cx, cz]) => {
            const cg = new THREE.Group();
            cg.position.set(cx, 0, cz);
            const base = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.04, 0.36), coneBaseMat);
            base.position.y = 0.02;
            const body = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.54, 14), coneMat);
            body.position.y = 0.30; body.castShadow = true;
            const band = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.095, 0.11, 14), coneStripe);
            band.position.y = 0.35;
            cg.add(base, body, band);
            scene.add(cg);
            stepGroups[3].push(cg);
        });
    }

    function setStep(idx) {
        currentStep = Math.max(0, Math.min(4, idx));
        for (let s = 0; s < 5; s++) {
            const vis = (s <= currentStep);
            stepGroups[s].forEach((obj) => { obj.visible = vis; });
        }
        return STEPS_META[currentStep];
    }

    function togglePlay() {
        isPlaying = !isPlaying;
        if (isPlaying && currentStep === 4) {
            setStep(0);
        }
        return isPlaying;
    }

    function reset() {
        isPlaying = true;
        stepTimer = 0;
        return setStep(0);
    }

    function setCamera(mode) {
        if (mode === 'union_base') {
            camera.position.set(-10.5, 2.35, 9.8);
            controls.target.set(-12.6, 0.95, 5.15);
        } else if (mode === 'baches') {
            camera.position.set(-15.5, 4.2, 2.8);
            controls.target.set(2.0, 0.0, -0.4);
        } else if (mode === 'campamento') {
            camera.position.set(-22.5, 6.2, 11.8);
            controls.target.set(-22.8, 1.2, -0.8);
        } else if (mode === 'residuos') {
            camera.position.set(-22.5, 3.05, -2.35);
            controls.target.set(-22.5, 1.05, 2.85);
        } else if (mode === 'vigia') {
            camera.position.set(-35.2, 3.4, 7.6);
            controls.target.set(-28.0, 1.3, -0.5);
        } else {
            camera.position.set(-32.5, 12.2, 14.8);
            controls.target.set(-2.5, 0.7, -1.0);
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

        if (isPlaying) {
            stepTimer += dt;
            if (stepTimer > 2.2) {
                stepTimer = 0;
                if (currentStep < 4) {
                    setStep(currentStep + 1);
                    if (window.onMod01StepChange) window.onMod01StepChange(currentStep);
                } else {
                    isPlaying = false;
                    if (window.onMod01PlayEnd) window.onMod01PlayEnd();
                }
            }
        }

        if (vigiaArm && vigiaArm.visible) {
            vigiaArm.rotation.x = Math.sin(clock.elapsedTime * 2.5) * 0.25;
        }

        controls.update();
        renderer.render(scene, camera);
    }

    return { init, setStep, togglePlay, reset, setCamera, resize, STEPS_META };
})();
