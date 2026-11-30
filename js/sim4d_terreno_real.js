/**
 * sim4d_terreno_real.js
 * Motor 3D interactivo sobre el Terreno Satelital HD Real de Calle Mayor Novoa (Tumbes).
 * Soporta las 6 fases constructivas + mitigación ambiental ON/OFF en tiempo real.
 */

window.Sim4DTerrenoReal = (function () {
    'use strict';

    let scene, camera, renderer, controls, canvasEl;
    let clock = new THREE.Clock();
    let currentPhase = 1; // Inicia en Fresado (o configurable)
    let isPlaying = true;
    let mitigationOn = true;
    let progress = 0.35;
    let elapsed = 0;

    // Grupos de fases y elementos dinámicos
    let phaseGroups = [];
    let roadMat, roadStrip;
    let millingGroup, fresadoraDrum, millStreamGeo, millStreamPhases;
    let earthWorkGroup, tankerSprayGeo, tankerSprayPhases, rollerDrum;
    let primerGroup, primerSprayGeo, primerSprayPhases;
    let pavingGroup, paverSteamGeo, paverSteamMat, paverSteamPhases;
    let monitorGroup, davisAnemometer, impingerBubbles = [];
    let dustGeo, dustMat, exhaustGeo, exhaustMat;

    const PHASES_META = [
        { week: 'SEMANA 1', title: 'Cerco Perimétrico y Desvíos', desc: 'Instalación de cerco con malla raschel (TR-03), cartel de obra (TR-73) y vigías (TR-82) sobre la Calle Mayor Novoa.', tag: 'PROTEGEMOS LA ZONA', progs: ['sen', 'sst'] },
        { week: 'SEMANA 2 – 4', title: 'Fresado de Asfalto + Volquete', desc: 'Fresadora Wirtgen W 210 Fi remueve la pista deteriorada exponiendo la subrasante marrón y carga al volquete.', tag: 'POLVO BAJO CONTROL (TR-01)', progs: ['prev', 'res', 'sst'] },
        { week: 'SEMANA 5 – 8', title: 'Subrasante, Subbase y Base', desc: 'Motoniveladora CAT, Cisterna de riego y Rodillo SINOMACH conforman las capas hasta aprobar Cono de Arena.', tag: 'SUELO COMPACTADO', progs: ['prev', 'sst'] },
        { week: 'SEMANA 9 – 10', title: 'Imprimación MC-30 y Curado', desc: 'Camión Imprimador EHR-600 aplica emulsión bituminosa y se cierra el tramo 24–48 h para curado.', tag: 'CURADO CONTROLADO', progs: ['prev', 'con'] },
        { week: 'SEMANA 11 – 14', title: 'Pavimentación en Caliente', desc: 'Volquete alimentador, Pavimentadora CAT AP355F, Rodillo Liso y Rodillo Neumático tienden y sellan el asfalto.', tag: 'LA VÍA RENACE', progs: ['prev', 'sst', 'con'] },
        { week: 'SEMANA 15 – 16', title: 'Monitoreo Ambiental y Cierre', desc: 'Vía señalizada y limpia. Estación PQ200 + Tren 100D7G + Davis Pro2 verifican ECA Aire y Zona Segura.', tag: 'ENTREGA LIMPIA (FA 30 DÍAS)', progs: ['mon', 'cie', 'sen'] }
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
        scene.background = new THREE.Color(0xcce0f0);
        scene.fog = new THREE.FogExp2(0xcce0f0, 0.008);

        camera = new THREE.PerspectiveCamera(44, 16 / 9, 0.1, 200);
        controls = new THREE.OrbitControls(camera, renderer.domElement);
        controls.enableDamping = true;
        controls.dampingFactor = 0.07;
        controls.maxPolarAngle = Math.PI / 2 - 0.03;
        controls.minDistance = 4;
        controls.maxDistance = 52;

        // Luces
        scene.add(new THREE.HemisphereLight(0xf5faff, 0x6b6358, 0.92));
        const sun = new THREE.DirectionalLight(0xfff6e6, 1.38);
        sun.position.set(16, 28, 18);
        sun.castShadow = true;
        sun.shadow.mapSize.set(2048, 2048);
        const d = 26;
        sun.shadow.camera.left = -d; sun.shadow.camera.right = d;
        sun.shadow.camera.top = d; sun.shadow.camera.bottom = -d;
        sun.shadow.bias = -0.0005;
        scene.add(sun);

        buildRealTerrainAndContext();
        buildDynamicRoadStrip();
        buildPhase0_Cerco();
        buildPhase1_Fresado();
        buildPhase2_Capas();
        buildPhase3_Imprimacion();
        buildPhase4_Asfaltado();
        buildPhase5_Monitoreo();
        buildGlobalPollutionPlumes();

        setPhase(0);
        setCamera('aerea');
        resize();
        window.addEventListener('resize', resize);
        animate();
    }

    function buildRealTerrainAndContext() {
        // Plano de Terreno Real Satelital HD (64m x 36m)
        const tex = new THREE.TextureLoader().load(window.TERRENO_SATELITAL_DATA_URI);
        tex.encoding = THREE.sRGBEncoding;
        tex.anisotropy = 8;

        const ground = new THREE.Mesh(
            new THREE.PlaneGeometry(64, 36),
            new THREE.MeshStandardMaterial({ map: tex, roughness: 0.92, metalness: 0.02 })
        );
        ground.rotation.x = -Math.PI / 2;
        ground.position.y = 0.0;
        ground.receiveShadow = true;
        scene.add(ground);

        // Volúmenes urbanos sutiles en las manzanas laterales (z < -6.2 y z > +6.2) para dar profundidad 3D
        const bMat = new THREE.MeshStandardMaterial({
            color: 0xe6e2d8, roughness: 0.85, transparent: true, opacity: 0.45
        });
        const blocks = [
            [-20, -10.5, 9, 4.2, 6], [-8, -10.5, 11, 5.0, 6], [6, -10.5, 10, 3.8, 6], [19, -10.5, 9, 4.5, 6],
            [-18, 10.5, 10, 4.0, 6], [-4, 10.5, 9, 4.6, 6], [9, 10.5, 11, 3.8, 6], [21, 10.5, 8, 4.2, 6]
        ];
        blocks.forEach(([x, z, w, h, d]) => {
            const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bMat);
            m.position.set(x, h / 2, z);
            m.castShadow = true;
            m.receiveShadow = true;
            scene.add(m);
        });
    }

    function buildDynamicRoadStrip() {
        roadMat = new THREE.MeshStandardMaterial({ color: 0x4b4e54, roughness: 0.9, transparent: true, opacity: 0.88 });
        roadStrip = new THREE.Mesh(new THREE.BoxGeometry(46, 0.03, 4.4), roadMat);
        roadStrip.position.set(0, 0.015, 0);
        roadStrip.receiveShadow = true;
        scene.add(roadStrip);
    }

    // ---- FASE 0: CERCO PERIMÉTRICO ----
    function buildPhase0_Cerco() {
        const g = new THREE.Group();
        const postMat = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.85 });
        const meshMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.75, transparent: true, opacity: 0.82, side: THREE.DoubleSide });
        const tapeMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.5 });

        [-2.75, 2.75].forEach(z => {
            const fence = new THREE.Mesh(new THREE.PlaneGeometry(42, 1.35), meshMat);
            fence.position.set(0, 0.72, z);
            g.add(fence);
            const tape = new THREE.Mesh(new THREE.BoxGeometry(42, 0.08, 0.03), tapeMat);
            tape.position.set(0, 1.05, z);
            g.add(tape);
            for (let x = -20; x <= 20; x += 2.5) {
                const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.55, 8), postMat);
                post.position.set(x, 0.775, z);
                post.castShadow = true;
                g.add(post);
            }
        });

        // Cartel de obra
        const sign = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.6, 0.12), new THREE.MeshStandardMaterial({ color: 0x1e3a8a }));
        sign.position.set(-14, 1.8, -3.2);
        sign.castShadow = true;
        g.add(sign);

        scene.add(g);
        phaseGroups[0] = g;
    }

    // ---- FASE 1: FRESADORA WIRTGEN + VOLQUETE ----
    function buildPhase1_Fresado() {
        const g = new THREE.Group();
        millingGroup = new THREE.Group();

        const matWhite = new THREE.MeshStandardMaterial({ color: 0xecedf0, roughness: 0.35 });
        const matCharcoal = new THREE.MeshStandardMaterial({ color: 0x2c3138, roughness: 0.55 });
        const matOrange = new THREE.MeshStandardMaterial({ color: 0xd94b1e, roughness: 0.4 });
        const matGray = new THREE.MeshStandardMaterial({ color: 0x9fa5ad, roughness: 0.45 });
        const matTire = new THREE.MeshStandardMaterial({ color: 0x16171a, roughness: 0.88 });

        // Fresadora (x = +3.5)
        const fBase = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.9, 1.9), matWhite);
        fBase.position.set(3.5, 1.15, 0);
        fBase.castShadow = true;
        millingGroup.add(fBase);

        const fCanopy = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.1, 2.0), matCharcoal);
        fCanopy.position.set(3.5, 2.95, 0);
        millingGroup.add(fCanopy);

        fresadoraDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 1.95, 16).rotateX(Math.PI / 2), matOrange);
        fresadoraDrum.position.set(3.5, 0.36, 0);
        millingGroup.add(fresadoraDrum);

        // Orugas
        [[1.9, 0.85], [1.9, -0.85], [5.1, 0.85], [5.1, -0.85]].forEach(([tx, tz]) => {
            const tr = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.44, 0.34), matCharcoal);
            tr.position.set(tx, 0.22, tz);
            millingGroup.add(tr);
        });

        // Faja inclinada
        const conv = new THREE.Mesh(new THREE.BoxGeometry(6.0, 0.28, 0.8), matCharcoal);
        conv.position.set(-1.3, 2.25, 0);
        conv.rotation.z = -0.42;
        conv.castShadow = true;
        millingGroup.add(conv);

        // Chorro parabólico
        const sCount = 90;
        millStreamGeo = new THREE.BufferGeometry();
        millStreamGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(sCount * 3), 3));
        millStreamPhases = Array.from({ length: sCount }, () => Math.random());
        millingGroup.add(new THREE.Points(millStreamGeo, new THREE.PointsMaterial({ color: 0x16171a, size: 0.22 })));

        // Volquete adelante (x = -6.5)
        const bed = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.35, 2.3), matGray);
        bed.position.set(-6.5, 1.78, 0);
        bed.castShadow = true;
        millingGroup.add(bed);
        const cab = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.75, 2.2), matWhite);
        cab.position.set(-10.2, 1.88, 0);
        cab.castShadow = true;
        millingGroup.add(cab);
        [-9.8, -7.8, -5.2].forEach(wx => {
            [-1.0, 1.0].forEach(wz => {
                const w = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.34, 16).rotateX(Math.PI / 2), matTire);
                w.position.set(wx, 0.48, wz);
                millingGroup.add(w);
            });
        });

        g.add(millingGroup);
        scene.add(g);
        phaseGroups[1] = g;
    }

    // ---- FASE 2: MOTONIVELADORA + CISTERNA + RODILLO + CONO DE ARENA ----
    function buildPhase2_Capas() {
        const g = new THREE.Group();
        earthWorkGroup = new THREE.Group();

        const matYellow = new THREE.MeshStandardMaterial({ color: 0xe6a817, roughness: 0.38 });
        const matGreen = new THREE.MeshStandardMaterial({ color: 0x1b5e38, roughness: 0.42 });
        const matSteel = new THREE.MeshStandardMaterial({ color: 0xb0b7bf, roughness: 0.25, metalness: 0.8 });
        const matTire = new THREE.MeshStandardMaterial({ color: 0x17181b, roughness: 0.88 });

        // Motoniveladora (-10.0)
        const gHood = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.15, 1.3), matYellow);
        gHood.position.set(-8.6, 1.55, 0); gHood.castShadow = true; earthWorkGroup.add(gHood);
        const gNeck = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.35, 0.45), matYellow);
        gNeck.position.set(-11.2, 1.55, 0); earthWorkGroup.add(gNeck);
        const gBlade = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.52, 3.1), matYellow);
        gBlade.position.set(-11.0, 0.3, 0); gBlade.rotation.y = 0.4; earthWorkGroup.add(gBlade);
        [-12.5, -9.2, -8.0].forEach(wx => [-0.9, 0.9].forEach(wz => {
            const w = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.54, 0.36, 16).rotateX(Math.PI / 2), matTire);
            w.position.set(wx, 0.54, wz); earthWorkGroup.add(w);
        }));

        // Cisterna (0.0)
        const tTank = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 4.2, 22).rotateZ(Math.PI / 2), matSteel);
        tTank.position.set(0.6, 1.9, 0); tTank.castShadow = true; earthWorkGroup.add(tTank);
        const tCab = new THREE.Mesh(new THREE.BoxGeometry(1.85, 1.75, 2.2), matGreen);
        tCab.position.set(-2.4, 1.8, 0); tCab.castShadow = true; earthWorkGroup.add(tCab);
        const spCount = 120;
        tankerSprayGeo = new THREE.BufferGeometry();
        tankerSprayGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(spCount * 3), 3));
        tankerSprayPhases = Array.from({ length: spCount }, () => Math.random());
        earthWorkGroup.add(new THREE.Points(tankerSprayGeo, new THREE.PointsMaterial({ color: 0xb8e6ff, size: 0.14, transparent: true, opacity: 0.7 })));

        // Rodillo SINOMACH (+10.5)
        rollerDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 2.1, 24).rotateX(Math.PI / 2), matSteel);
        rollerDrum.position.set(8.8, 0.7, 0); rollerDrum.castShadow = true; earthWorkGroup.add(rollerDrum);
        const rYoke = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.65, 2.4), matYellow);
        rYoke.position.set(8.8, 0.75, 0); earthWorkGroup.add(rYoke);
        const rBody = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.1, 1.4), matYellow);
        rBody.position.set(11.2, 1.3, 0); rBody.castShadow = true; earthWorkGroup.add(rBody);

        g.add(earthWorkGroup);

        // Cono de Arena (x = +17)
        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.35, 16), matSteel);
        cone.position.set(17.0, 0.18, 0);
        g.add(cone);

        g.visible = false;
        scene.add(g);
        phaseGroups[2] = g;
    }

    // ---- FASE 3: IMPRIMACIÓN MC-30 ----
    function buildPhase3_Imprimacion() {
        const g = new THREE.Group();
        primerGroup = new THREE.Group();

        const matNavy = new THREE.MeshStandardMaterial({ color: 0x133a5c, roughness: 0.38 });
        const matWhite = new THREE.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.35 });
        const matYellow = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.4 });

        const tank = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 4.1, 22).rotateZ(Math.PI / 2), matWhite);
        tank.position.set(0.6, 1.9, 0); tank.castShadow = true; primerGroup.add(tank);
        const cab = new THREE.Mesh(new THREE.BoxGeometry(1.85, 1.75, 2.2), matNavy);
        cab.position.set(-2.3, 1.8, 0); cab.castShadow = true; primerGroup.add(cab);
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 3.5), matYellow);
        bar.position.set(3.2, 0.42, 0); primerGroup.add(bar);

        const pCount = 120;
        primerSprayGeo = new THREE.BufferGeometry();
        primerSprayGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pCount * 3), 3));
        primerSprayPhases = Array.from({ length: pCount }, () => Math.random());
        primerGroup.add(new THREE.Points(primerSprayGeo, new THREE.PointsMaterial({ color: 0x1a1410, size: 0.12, transparent: true, opacity: 0.78 })));

        g.add(primerGroup);
        g.visible = false;
        scene.add(g);
        phaseGroups[3] = g;
    }

    // ---- FASE 4: PAVIMENTADORA + VOLQUETE + RODILLOS ----
    function buildPhase4_Asfaltado() {
        const g = new THREE.Group();
        pavingGroup = new THREE.Group();

        const matYellow = new THREE.MeshStandardMaterial({ color: 0xe6a817, roughness: 0.36 });
        const matBlack = new THREE.MeshStandardMaterial({ color: 0x181a1d, roughness: 0.65 });
        const matGray = new THREE.MeshStandardMaterial({ color: 0xb0b6be, roughness: 0.42 });

        // Volquete alimentador con tolva levantada (-11.5)
        const bed = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.2, 2.2), matGray);
        bed.position.set(-10.5, 2.15, 0); bed.rotation.z = -0.38; bed.castShadow = true; pavingGroup.add(bed);
        const fCab = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.75, 2.2), matGray);
        fCab.position.set(-13.2, 1.8, 0); pavingGroup.add(fCab);

        // Pavimentadora CAT AP355F (-6.2)
        const pBody = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.25, 2.1), matYellow);
        pBody.position.set(-6.2, 1.15, 0); pBody.castShadow = true; pavingGroup.add(pBody);
        const pRoof = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.1, 2.1), matYellow);
        pRoof.position.set(-5.6, 2.95, 0); pavingGroup.add(pRoof);
        const screed = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.42, 4.0), matBlack);
        screed.position.set(-4.0, 0.28, 0); pavingGroup.add(screed);

        // Vapor mezcla caliente
        const stCount = 70;
        paverSteamGeo = new THREE.BufferGeometry();
        paverSteamGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(stCount * 3), 3));
        paverSteamPhases = Array.from({ length: stCount }, () => Math.random());
        paverSteamMat = new THREE.PointsMaterial({ color: 0xf8fafc, size: 0.36, transparent: true, opacity: 0.26, depthWrite: false });
        pavingGroup.add(new THREE.Points(paverSteamGeo, paverSteamMat));

        // Rodillo Liso (+2.5) y Rodillo Neumático (+10.5)
        const smDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 2.1, 20).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xb0b7bf, metalness: 0.8 }));
        smDrum.position.set(1.2, 0.74, 0); pavingGroup.add(smDrum);
        const smBody = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.1, 1.4), matYellow);
        smBody.position.set(3.2, 1.32, 0); pavingGroup.add(smBody);

        const pnBody = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.85, 1.85), matYellow);
        pnBody.position.set(10.5, 1.32, 0); pnBody.castShadow = true; pavingGroup.add(pnBody);
        [-0.66, -0.22, 0.22, 0.66].forEach(wz => {
            const wf = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.36, 16).rotateX(Math.PI / 2), matBlack);
            wf.position.set(9.2, 0.56, wz); pavingGroup.add(wf);
            const wr = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.36, 16).rotateX(Math.PI / 2), matBlack);
            wr.position.set(11.8, 0.56, wz); pavingGroup.add(wr);
        });

        g.add(pavingGroup);
        g.visible = false;
        scene.add(g);
        phaseGroups[4] = g;
    }

    // ---- FASE 5: MONITOREO AMBIENTAL + VÍA TERMINADA ----
    function buildPhase5_Monitoreo() {
        const g = new THREE.Group();

        // Líneas blancas viales sobre pista terminada
        const dashMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc });
        for (let x = -20; x <= 20; x += 3.5) {
            const dash = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.015, 0.14), dashMat);
            dash.position.set(x, 0.036, 0);
            g.add(dash);
        }

        monitorGroup = new THREE.Group();
        monitorGroup.position.set(0, 0, 3.2); // Sobre la vereda real

        // PQ200 (-2.5)
        const pqBox = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.38, 0.3), new THREE.MeshStandardMaterial({ color: 0xf1f3f5 }));
        pqBox.position.set(-2.5, 1.25, 0); pqBox.castShadow = true; monitorGroup.add(pqBox);
        const pqMast = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.95, 12), new THREE.MeshStandardMaterial({ color: 0xcbd2d9, metalness: 0.7 }));
        pqMast.position.set(-2.4, 1.85, 0); monitorGroup.add(pqMast);
        const pqHead = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.08, 0.14, 16), new THREE.MeshStandardMaterial({ color: 0x525860 }));
        pqHead.position.set(-2.4, 2.35, 0); monitorGroup.add(pqHead);

        // Tren 100D7G (0.0)
        const gasBox = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.56, 0.24), new THREE.MeshStandardMaterial({ color: 0xe12d1c }));
        gasBox.position.set(0, 1.32, 0); gasBox.castShadow = true; monitorGroup.add(gasBox);

        // Davis Vantage Pro2 (+2.5)
        const dMast = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.35, 12), new THREE.MeshStandardMaterial({ color: 0xa6aeb8, metalness: 0.8 }));
        dMast.position.set(2.5, 1.18, 0); monitorGroup.add(dMast);
        davisAnemometer = new THREE.Group();
        davisAnemometer.position.set(2.2, 2.42, 0);
        for (let c = 0; c < 3; c++) {
            const a = (c / 3) * Math.PI * 2;
            const cup = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), new THREE.MeshStandardMaterial({ color: 0x16181c }));
            cup.position.set(Math.cos(a) * 0.12, 0, Math.sin(a) * 0.12);
            davisAnemometer.add(cup);
        }
        monitorGroup.add(davisAnemometer);

        g.add(monitorGroup);
        g.visible = false;
        scene.add(g);
        phaseGroups[5] = g;
    }

    function buildGlobalPollutionPlumes() {
        const dCount = 120;
        dustGeo = new THREE.BufferGeometry();
        dustGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(dCount * 3), 3));
        dustMat = new THREE.PointsMaterial({ color: 0x9c876c, size: 0.65, transparent: true, opacity: 0.0, depthWrite: false });
        scene.add(new THREE.Points(dustGeo, dustMat));

        const eCount = 50;
        exhaustGeo = new THREE.BufferGeometry();
        exhaustGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(eCount * 3), 3));
        exhaustMat = new THREE.PointsMaterial({ color: 0x26292e, size: 0.45, transparent: true, opacity: 0.0, depthWrite: false });
        scene.add(new THREE.Points(exhaustGeo, exhaustMat));
    }

    // ==========================================
    // CONTROL DE FASES, CÁMARA Y MITIGACIÓN
    // ==========================================
    function setPhase(idx) {
        currentPhase = Math.max(0, Math.min(5, idx));
        progress = 0.3;
        phaseGroups.forEach((g, i) => { if (g) g.visible = (i === currentPhase); });

        // Color de la calzada real según la fase
        if (currentPhase === 0) { roadMat.color.setHex(0x4b4e54); roadMat.opacity = 0.35; } // Pista vieja
        else if (currentPhase === 1) { roadMat.color.setHex(0x6d5137); roadMat.opacity = 0.88; } // Tierra marrón fresada
        else if (currentPhase === 2) { roadMat.color.setHex(0x8c8478); roadMat.opacity = 0.90; } // Subbase/Base granular
        else if (currentPhase === 3) { roadMat.color.setHex(0x201a16); roadMat.opacity = 0.92; } // Imprimación MC-30
        else { roadMat.color.setHex(0x181a1d); roadMat.opacity = 0.95; } // Asfalto nuevo

        updateMitigationVisuals();
        return PHASES_META[currentPhase];
    }

    function togglePlay() {
        isPlaying = !isPlaying;
        return isPlaying;
    }

    function toggleMitigation() {
        mitigationOn = !mitigationOn;
        updateMitigationVisuals();
        return mitigationOn;
    }

    function updateMitigationVisuals() {
        const hasHeavyMachines = (currentPhase >= 1 && currentPhase <= 4);
        if (!hasHeavyMachines) {
            dustMat.opacity = 0;
            exhaustMat.opacity = 0;
            return;
        }
        dustMat.opacity = mitigationOn ? 0.08 : 0.56;
        exhaustMat.opacity = mitigationOn ? 0.10 : 0.62;
        if (paverSteamMat) {
            paverSteamMat.color.setHex(mitigationOn ? 0xf8fafc : 0x3b3830);
            paverSteamMat.opacity = mitigationOn ? 0.24 : 0.62;
        }
    }

    function setCamera(mode) {
        if (mode === 'calle') {
            camera.position.set(-14, 5.2, 13.5);
            controls.target.set(0, 1.0, 0);
        } else if (mode === 'detalle') {
            camera.position.set(3.5, 3.2, 8.2);
            controls.target.set(0, 1.2, 0);
        } else {
            // Aérea inclinada mostrando el terreno satelital HD completo
            camera.position.set(0, 14.5, 22.0);
            controls.target.set(0, 0.5, 0);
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
        elapsed += dt;

        if (isPlaying) {
            progress += dt * 0.03;
            if (progress > 1) progress = 0.05;
        }

        const shiftX = 6.0 - 12.0 * progress;

        if (currentPhase === 1 && millingGroup) {
            millingGroup.position.x = shiftX;
            fresadoraDrum.rotation.z += dt * 12;
            const arr = millStreamGeo.attributes.position.array;
            for (let i = 0; i < millStreamPhases.length; i++) {
                millStreamPhases[i] = (millStreamPhases[i] + dt * 1.4) % 1;
                const t = millStreamPhases[i] * 0.68;
                arr[i * 3] = -4.0 - 3.2 * t;
                arr[i * 3 + 1] = 3.45 + 1.1 * t - 4.8 * t * t;
                arr[i * 3 + 2] = Math.sin(i * 5) * 0.22;
            }
            millStreamGeo.attributes.position.needsUpdate = true;
        }

        if (currentPhase === 2 && earthWorkGroup) {
            earthWorkGroup.position.x = shiftX;
            const arr = tankerSprayGeo.attributes.position.array;
            for (let i = 0; i < tankerSprayPhases.length; i++) {
                tankerSprayPhases[i] = (tankerSprayPhases[i] + dt * 2.0) % 1;
                const u = tankerSprayPhases[i];
                arr[i * 3] = 2.8 + u * 0.6;
                arr[i * 3 + 1] = 0.5 * (1 - u) + 0.02;
                arr[i * 3 + 2] = ((i % 15) / 14 - 0.5) * 3.1;
            }
            tankerSprayGeo.attributes.position.needsUpdate = true;
        }

        if (currentPhase === 3 && primerGroup) {
            primerGroup.position.x = shiftX;
            const arr = primerSprayGeo.attributes.position.array;
            for (let i = 0; i < primerSprayPhases.length; i++) {
                primerSprayPhases[i] = (primerSprayPhases[i] + dt * 2.2) % 1;
                const u = primerSprayPhases[i];
                arr[i * 3] = 3.2 + u * 0.4;
                arr[i * 3 + 1] = 0.42 * (1 - u) + 0.01;
                arr[i * 3 + 2] = ((i % 15) / 14 - 0.5) * 3.2;
            }
            primerSprayGeo.attributes.position.needsUpdate = true;
        }

        if (currentPhase === 4 && pavingGroup) {
            pavingGroup.position.x = shiftX;
            const arr = paverSteamGeo.attributes.position.array;
            for (let i = 0; i < paverSteamPhases.length; i++) {
                paverSteamPhases[i] = (paverSteamPhases[i] + dt * 0.65) % 1;
                const u = paverSteamPhases[i];
                arr[i * 3] = -4.2 + Math.sin(i * 3) * 0.8;
                arr[i * 3 + 1] = 0.5 + u * 1.6;
                arr[i * 3 + 2] = Math.cos(i * 4) * 1.4;
            }
            paverSteamGeo.attributes.position.needsUpdate = true;
        }

        if (currentPhase === 5 && davisAnemometer) {
            davisAnemometer.rotation.y += dt * 5.0;
        }

        // Animar polvo y humo diésel global en fases de maquinaria
        if (currentPhase >= 1 && currentPhase <= 4) {
            const dArr = dustGeo.attributes.position.array;
            for (let i = 0; i < dArr.length / 3; i++) {
                dArr[i * 3] = shiftX + ((i % 3) - 1) * 5.5 + Math.sin(i * 3.7) * 1.8;
                dArr[i * 3 + 1] = ((elapsed * 0.7 + i * 0.13) % 2.1) + 0.15;
                dArr[i * 3 + 2] = Math.cos(i * 2.9) * 1.6;
            }
            dustGeo.attributes.position.needsUpdate = true;

            const eArr = exhaustGeo.attributes.position.array;
            for (let i = 0; i < eArr.length / 3; i++) {
                eArr[i * 3] = shiftX + (i % 2 === 0 ? 3.5 : -6.2) + Math.sin(i) * 0.3;
                eArr[i * 3 + 1] = ((elapsed * 1.1 + i * 0.19) % 1.8) + 2.4;
                eArr[i * 3 + 2] = Math.cos(i) * 0.25;
            }
            exhaustGeo.attributes.position.needsUpdate = true;
        }

        controls.update();
        renderer.render(scene, camera);
    }

    return { init, setPhase, togglePlay, toggleMitigation, setCamera, resize, PHASES_META };
})();
