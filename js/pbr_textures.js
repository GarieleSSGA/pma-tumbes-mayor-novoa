// ============================================================================
// GENERADOR DE TEXTURAS PBR PROCEDURALES (ALTO REALISMO SIN DEPENDENCIAS EXTERNAS)
// Archivo: BIM_3D_Realista/js/pbr_textures.js
// ============================================================================

(function () {
  function makeCanvas(w, h) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c;
  }

  function wrapRepeat(tex, rx, ry, isColor = true) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(rx, ry);
    if (isColor) tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = 8;
    tex.needsUpdate = true;
    return tex;
  }

  // 1. Asfalto envejecido con agregado pétreo, grietas y polvo urbano
  function createAsphaltTextures(rx = 8, ry = 4) {
    const c = makeCanvas(512, 512);
    const b = makeCanvas(512, 512);
    const ctx = c.getContext("2d");
    const bctx = b.getContext("2d");

    ctx.fillStyle = "#2b3038";
    ctx.fillRect(0, 0, 512, 512);
    bctx.fillStyle = "#808080";
    bctx.fillRect(0, 0, 512, 512);

    // Grano mineral (agregado grueso y fino)
    for (let i = 0; i < 24000; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      const r = 0.6 + Math.random() * 1.6;
      const v = 32 + Math.floor(Math.random() * 48);
      ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
      ctx.fillRect(x, y, r, r);

      const bv = 95 + Math.floor(Math.random() * 90);
      bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bctx.fillRect(x, y, r, r);
    }

    // Manchas de desgaste y polvo sutil
    for (let i = 0; i < 18; i++) {
      const gx = Math.random() * 512;
      const gy = Math.random() * 512;
      const rad = 25 + Math.random() * 65;
      const grad = ctx.createRadialGradient(gx, gy, 2, gx, gy, rad);
      grad.addColorStop(0, "rgba(120, 110, 95, 0.14)");
      grad.addColorStop(1, "rgba(120, 110, 95, 0)");
      ctx.fillStyle = grad;
      ctx.fillRect(gx - rad, gy - rad, rad * 2, rad * 2);
    }

    // Grietas finas realistas
    ctx.strokeStyle = "rgba(15, 18, 22, 0.65)";
    bctx.strokeStyle = "rgb(20, 20, 20)";
    for (let k = 0; k < 6; k++) {
      let cx = Math.random() * 512;
      let cy = Math.random() * 512;
      ctx.lineWidth = 1.2;
      bctx.lineWidth = 2;
      ctx.beginPath();
      bctx.beginPath();
      ctx.moveTo(cx, cy);
      bctx.moveTo(cx, cy);
      for (let s = 0; s < 10; s++) {
        cx += (Math.random() - 0.5) * 35;
        cy += (Math.random() - 0.5) * 35;
        ctx.lineTo(cx, cy);
        bctx.lineTo(cx, cy);
      }
      ctx.stroke();
      bctx.stroke();
    }

    return {
      map: wrapRepeat(new THREE.CanvasTexture(c), rx, ry, true),
      bumpMap: wrapRepeat(new THREE.CanvasTexture(b), rx, ry, false)
    };
  }

  // 2. Vereda de concreto frotachado con juntas de dilatación reales
  function createConcreteSidewalkTextures(rx = 10, ry = 2) {
    const c = makeCanvas(512, 512);
    const b = makeCanvas(512, 512);
    const ctx = c.getContext("2d");
    const bctx = b.getContext("2d");

    ctx.fillStyle = "#b8bec6";
    ctx.fillRect(0, 0, 512, 512);
    bctx.fillStyle = "#969696";
    bctx.fillRect(0, 0, 512, 512);

    for (let i = 0; i < 16000; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      const v = 160 + Math.floor(Math.random() * 40);
      ctx.fillStyle = `rgb(${v},${v + 2},${v + 3})`;
      ctx.fillRect(x, y, 1.4, 1.4);

      const bv = 120 + Math.floor(Math.random() * 55);
      bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bctx.fillRect(x, y, 1.4, 1.4);
    }

    // Juntas de bruñado (paños de vereda)
    ctx.strokeStyle = "rgba(65, 72, 82, 0.72)";
    ctx.lineWidth = 4;
    bctx.strokeStyle = "rgb(30, 30, 30)";
    bctx.lineWidth = 5;
    [0, 256].forEach((pos) => {
      ctx.beginPath(); ctx.moveTo(pos, 0); ctx.lineTo(pos, 512); ctx.stroke();
      bctx.beginPath(); bctx.moveTo(pos, 0); bctx.lineTo(pos, 512); bctx.stroke();
    });
    ctx.beginPath(); ctx.moveTo(0, 256); ctx.lineTo(512, 256); ctx.stroke();
    bctx.beginPath(); bctx.moveTo(0, 256); bctx.lineTo(512, 256); bctx.stroke();

    return {
      map: wrapRepeat(new THREE.CanvasTexture(c), rx, ry, true),
      bumpMap: wrapRepeat(new THREE.CanvasTexture(b), rx, ry, false)
    };
  }

  // 3. Madera estructural (Tornillo / Eucalipto) con vetas y nudos
  function createWoodTextures(rx = 1, ry = 2) {
    const c = makeCanvas(256, 512);
    const b = makeCanvas(256, 512);
    const ctx = c.getContext("2d");
    const bctx = b.getContext("2d");

    ctx.fillStyle = "#8d5b34";
    ctx.fillRect(0, 0, 256, 512);
    bctx.fillStyle = "#888888";
    bctx.fillRect(0, 0, 256, 512);

    for (let x = 0; x < 256; x += 2) {
      const tone = Math.sin(x * 0.25) * 14 + (Math.random() - 0.5) * 18;
      const r = Math.min(255, Math.max(0, 140 + tone));
      const g = Math.min(255, Math.max(0, 90 + tone * 0.7));
      const bl = Math.min(255, Math.max(0, 50 + tone * 0.4));
      ctx.fillStyle = `rgb(${r},${g},${bl})`;
      ctx.fillRect(x, 0, 2, 512);

      const bv = Math.min(255, Math.max(0, 128 + tone * 1.6));
      bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bctx.fillRect(x, 0, 2, 512);
    }

    // Líneas de fibra longitudinal
    ctx.strokeStyle = "rgba(62, 34, 14, 0.38)";
    for (let i = 0; i < 45; i++) {
      const fx = Math.random() * 256;
      ctx.lineWidth = 1 + Math.random() * 1.4;
      ctx.beginPath();
      ctx.moveTo(fx, 0);
      ctx.bezierCurveTo(fx + 6, 170, fx - 6, 340, fx + 2, 512);
      ctx.stroke();
    }

    return {
      map: wrapRepeat(new THREE.CanvasTexture(c), rx, ry, true),
      bumpMap: wrapRepeat(new THREE.CanvasTexture(b), rx, ry, false)
    };
  }

  // 4. Concreto vaciado para dados de cimentación
  function createConcreteFootingTextures() {
    const c = makeCanvas(256, 256);
    const b = makeCanvas(256, 256);
    const ctx = c.getContext("2d");
    const bctx = b.getContext("2d");

    ctx.fillStyle = "#959ca3";
    ctx.fillRect(0, 0, 256, 256);
    bctx.fillStyle = "#808080";
    bctx.fillRect(0, 0, 256, 256);

    for (let i = 0; i < 7000; i++) {
      const x = Math.random() * 256;
      const y = Math.random() * 256;
      const v = 110 + Math.floor(Math.random() * 65);
      ctx.fillStyle = `rgb(${v},${v + 1},${v + 2})`;
      ctx.fillRect(x, y, 2, 2);

      const bv = 80 + Math.floor(Math.random() * 110);
      bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bctx.fillRect(x, y, 2, 2);
    }

    return {
      map: wrapRepeat(new THREE.CanvasTexture(c), 1, 1, true),
      bumpMap: wrapRepeat(new THREE.CanvasTexture(b), 1, 1, false)
    };
  }

  // 5. Malla Raschel Verde 80% sombra tejida real (con alphaMap perforado)
  function createRaschelMeshTextures(rx = 6, ry = 4) {
    const c = makeCanvas(256, 256);
    const a = makeCanvas(256, 256);
    const b = makeCanvas(256, 256);
    const ctx = c.getContext("2d");
    const actx = a.getContext("2d");
    const bctx = b.getContext("2d");

    ctx.fillStyle = "#14532d";
    ctx.fillRect(0, 0, 256, 256);
    actx.fillStyle = "#222222"; // ~13% poro abierto
    actx.fillRect(0, 0, 256, 256);
    bctx.fillStyle = "#404040";
    bctx.fillRect(0, 0, 256, 256);

    // Urdimbre vertical (cintas planas de polietileno verde)
    for (let x = 0; x < 256; x += 8) {
      ctx.fillStyle = x % 16 === 0 ? "#166534" : "#15803d";
      ctx.fillRect(x, 0, 5, 256);
      actx.fillStyle = "#f2f2f2";
      actx.fillRect(x, 0, 5, 256);
      bctx.fillStyle = "#c8c8c8";
      bctx.fillRect(x, 0, 5, 256);
    }

    // Trama horizontal entrelazada
    for (let y = 0; y < 256; y += 8) {
      ctx.fillStyle = y % 16 === 0 ? "#15803d" : "#16a34a";
      ctx.fillRect(0, y, 256, 4);
      actx.fillStyle = "#ffffff";
      actx.fillRect(0, y, 256, 4);
      bctx.fillStyle = "#ffffff";
      bctx.fillRect(0, y, 256, 4);
    }

    return {
      map: wrapRepeat(new THREE.CanvasTexture(c), rx, ry, true),
      alphaMap: wrapRepeat(new THREE.CanvasTexture(a), rx, ry, false),
      bumpMap: wrapRepeat(new THREE.CanvasTexture(b), rx, ry, false)
    };
  }

  // 6. Cinta de Seguridad Amarilla/Negra "PELIGRO - OBRAS"
  function createDangerTapeTexture(rx = 10) {
    const c = makeCanvas(512, 64);
    const ctx = c.getContext("2d");

    ctx.fillStyle = "#facc15";
    ctx.fillRect(0, 0, 512, 64);

    ctx.fillStyle = "#111827";
    for (let x = -64; x < 576; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 64);
      ctx.lineTo(x + 22, 64);
      ctx.lineTo(x + 48, 0);
      ctx.lineTo(x + 26, 0);
      ctx.closePath();
      ctx.fill();
    }

    ctx.fillStyle = "#facc15";
    ctx.fillRect(90, 14, 330, 36);
    ctx.fillStyle = "#111827";
    ctx.font = "900 24px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("PELIGRO • OBRAS EN EJECUCIÓN", 256, 33);

    return wrapRepeat(new THREE.CanvasTexture(c), rx, 1, true);
  }

  // 7. Carteles de Obra y Señalización (Alta Resolución)
  function createSignTexture(line1, line2, bg, fg, border) {
    const c = makeCanvas(640, 280);
    const ctx = c.getContext("2d");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 640, 280);
    ctx.strokeStyle = border;
    ctx.lineWidth = 16;
    ctx.strokeRect(10, 10, 620, 260);

    ctx.fillStyle = fg;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "900 36px Segoe UI, sans-serif";
    ctx.fillText(line1, 320, 102);

    ctx.font = "700 24px Segoe UI, sans-serif";
    ctx.fillText(line2, 320, 178);

    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = 8;
    tex.needsUpdate = true;
    return tex;
  }

  // 8. Estuco / Tarrajeo de fachadas urbanas
  function createPlasterWallTexture(baseHex) {
    const c = makeCanvas(256, 256);
    const ctx = c.getContext("2d");
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 3500; i++) {
      ctx.fillStyle = Math.random() > 0.5 ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)";
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
    }
    return wrapRepeat(new THREE.CanvasTexture(c), 2, 2, true);
  }

  window.PBRTextures = {
    createAsphaltTextures,
    createConcreteSidewalkTextures,
    createWoodTextures,
    createConcreteFootingTextures,
    createRaschelMeshTextures,
    createDangerTapeTexture,
    createSignTexture,
    createPlasterWallTexture
  };
})();
