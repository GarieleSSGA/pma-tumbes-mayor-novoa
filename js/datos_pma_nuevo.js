/**
 * datos_pma_nuevo.js
 * Datos reales verificados del PMA (Cercado de Tumbes - Mayor Novoa)
 * + Los 9 Programas confirmados del sistema actual con sus códigos y montos.
 */

window.PMA_NUEVO_DATA = {
    gis: {
        tramoMayorNovoa: [
            [-3.565535, -80.456744],
            [-3.565806, -80.456313],
            [-3.566141, -80.455844],
            [-3.566306, -80.455598],
            [-3.566492, -80.455313]
        ],
        aidMayorNovoa: [
            [-3.565572, -80.456767],
            [-3.565842, -80.456338],
            [-3.566177, -80.455869],
            [-3.566343, -80.455622],
            [-3.566529, -80.455337],
            [-3.566455, -80.455289],
            [-3.566269, -80.455574],
            [-3.566105, -80.455819],
            [-3.565770, -80.456288],
            [-3.565498, -80.456721]
        ],
        aiiPoligono: [
            [-3.56465, -80.45670],
            [-3.56565, -80.45445],
            [-3.56655, -80.45435],
            [-3.56745, -80.45535],
            [-3.56645, -80.45745],
            [-3.56545, -80.45765]
        ],
        rutaDME: [
            [-3.565535, -80.456744], [-3.566492, -80.455313], [-3.567548, -80.455767],
            [-3.569114, -80.456533], [-3.570020, -80.456672], [-3.571338, -80.456455],
            [-3.573751, -80.454394], [-3.576106, -80.452715], [-3.578545, -80.450813],
            [-3.580966, -80.450460], [-3.583838, -80.445225], [-3.587122, -80.440863],
            [-3.589814, -80.438313], [-3.592649, -80.435341], [-3.594855, -80.426126]
        ],
        colegios: [
            { num: 1, nombre: "I.E. 013 Leonardo Rodríguez Arellano", alumnos: "1,420 alumnos", coords: [-3.56395, -80.45675], norma: "ECA Ruido ≤ 50 dB · Control fuera de horario escolar" },
            { num: 2, nombre: "I.E. 003 San José", alumnos: "257 alumnos (C. Mayor Novoa 401)", coords: [-3.56412, -80.45848], norma: "ECA Ruido ≤ 50 dB · Riego y desvío seguro" },
            { num: 3, nombre: "I.E. 220 Ángel de la Guarda", alumnos: "Nivel Inicial", coords: [-3.56235, -80.45615], norma: "Prohibido bocinas (TR-11) · Velocidad ≤ 20 km/h" },
            { num: 4, nombre: "I.E. 015 Corazón de María", alumnos: "Nivel Inicial (Jr. F. Navarrete)", coords: [-3.56615, -80.45495], norma: "Vigías señaleros (TR-82) en cruce Mayor Novoa" }
        ]
    },
    programs: [
        { id: "prev", name: "Prevención y/o Mitigación", detail: "TR-01 Polvos, Ruidos, Suelo y DME · S/ 7,709.80", color: "#00C379", textOn: "#06281C" },
        { id: "sst", name: "Seguridad y Salud (G.050)", detail: "EPP (TR-10), Baños (TR-20) e Ing. SST en obra", color: "#FF4A3D", textOn: "#FFFFFF" },
        { id: "sen", name: "Señalización Ambiental", detail: "15 señales, cartel (TR-73) y vigías · S/ 1,193.15", color: "#FFA500", textOn: "#252114" },
        { id: "res", name: "Manejo de Residuos Sólidos", detail: "15 tachos NTP 900.058 + EO-RS · S/ 5,400.00", color: "#08AFF0", textOn: "#06283A" },
        { id: "con", name: "Plan de Contingencias", detail: "Derrames, Incendio Mes 2 y Sismo Mes 4 · S/ 3,000.00", color: "#7C5CFF", textOn: "#FFFFFF" },
        { id: "cie", name: "Cierre y Abandono", detail: "Limpieza final, cierre DME y FA · S/ 4,000.00", color: "#0E9F8A", textOn: "#FFFFFF" },
        { id: "cap", name: "Capacitación Ambiental", detail: "Charlas e inducción ambiental al personal", color: "#FF7A1A", textOn: "#2B1100" },
        { id: "mon", name: "Monitoreo Ambiental", detail: "Aire (PQ200/100D7G/Davis) y Ruido · S/ 3,000.00", color: "#245BFF", textOn: "#FFFFFF" },
        { id: "inv", name: "Inversiones del PMA", detail: "Costo Directo Total S/ 24,302.95 (sin IGV)", color: "#12261E", textOn: "#D8F8E9" }
    ],
    ganttRows: [
        { activity: "Cerco perimétrico, cartel y desvíos", program: "sen", start: 0, span: 0.65 },
        { activity: "Fresado de asfalto y acarreo DME", program: "prev", start: 0.25, span: 0.95 },
        { activity: "Subrasante, Subbase y Base + Proctor", program: "prev", start: 1.05, span: 1.15 },
        { activity: "Imprimación, Curado y Asfaltado", program: "prev", start: 2.15, span: 1.25 },
        { activity: "Señalización vial y cierre de obra", program: "cie", start: 3.3, span: 0.7 },
        { activity: "Riego control de polvo (2 veces/día)", program: "prev", start: 0, span: 4, continuous: true },
        { activity: "Residuos sólidos (15 tachos NTP)", program: "res", start: 0, span: 4, continuous: true },
        { activity: "Seguridad SST, EPP y baños (G.050)", program: "sst", start: 0, span: 4, continuous: true },
        { activity: "Capacitación ambiental mensual", program: "cap", points: [0.3, 1.3, 2.3, 3.3] },
        { activity: "Simulacros (Incendio M2 · Sismo M4)", program: "con", points: [1.5, 3.5] },
        { activity: "Lecturas PQ200 (PM10/2.5 · Línea Base, Fresado, Cierre)", program: "mon", points: [0.15, 1.4, 3.65] },
        { activity: "Lecturas 100D7G (Gases · Base, Asfaltado, Cierre)", program: "mon", points: [0.15, 2.8, 3.65] },
        { activity: "Estación Davis Pro2 (Viento/T° · Todas las campañas)", program: "mon", points: [0.15, 1.4, 2.8, 3.65] }
    ],
    controlMatrix: [
        { actividad: "Cerco y Desvíos", program: "sen", medida: "Cerco malla raschel (TR-03), cartel (TR-73) y vigías señaleros (TR-82)." },
        { actividad: "Fresado y Acarreo DME", program: "prev", medida: "Riego cisterna (TR-01: 3,200 m²/m³) + toldo húmedo en volquetes (TR-04)." },
        { actividad: "Subrasante / Subbase / Base", program: "sst", medida: "Maquinaria ≤ 4 años (TR-02), apagado en espera y EPP respiratorio/auditivo (TR-10)." },
        { actividad: "Trabajo junto a Colegios", program: "prev", medida: "Horario diurno fuera de clases (TR-15) y prohibición de bocinas (TR-11)." },
        { actividad: "Imprimación y Asfaltado", program: "con", medida: "Control térmico ≤ 155 °C, bandejas antiderrame y extintor PQS 12 kg." },
        { actividad: "Gestión de Residuos", program: "res", medida: "15 tachos NTP 900.058-2019 + cilindros rojos herméticos para peligrosos." },
        { actividad: "Lecturas PQ200 / 100D7G / Davis", program: "mon", medida: "Línea Base (M1), Fresado (M2: PQ200), Asfaltado (M3: 100D7G) y Cierre (M4: ambos + Davis)." },
        { actividad: "Cierre y Legal (Ley 30556)", program: "cie", medida: "Limpieza final, cierre DME y Formato de Acciones (FA) dentro de 30 días." }
    ]
};
