// CornerHouse3D.js
// Modelo 3D modular en Three.js de la casa en esquina con vereda, tapial, garage y rejas.
// Retorna un THREE.Group listo para integrar en escenas VJ / WebGL.

import * as THREE from 'three';

/**
 * Genera texturas procedurales en Canvas para evitar dependencias externas.
 */
function createProceduralTextures() {
  // 1. Textura de ladrillo visto
  const brickCanvas = document.createElement('canvas');
  brickCanvas.width = 512;
  brickCanvas.height = 512;
  const bCtx = brickCanvas.getContext('2d');

  bCtx.fillStyle = '#8e8882'; // Junta de cemento
  bCtx.fillRect(0, 0, 512, 512);

  const rows = 16;
  const cols = 8;
  const rowH = 512 / rows;
  const colW = 512 / cols;
  const mortar = 4;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (colW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const shade = 140 + Math.floor(Math.random() * 45);
      const green = 62 + Math.floor(Math.random() * 25);
      const blue = 44 + Math.floor(Math.random() * 20);
      bCtx.fillStyle = `rgb(${shade}, ${green}, ${blue})`;
      bCtx.fillRect(
        c * colW + offset + mortar / 2,
        r * rowH + mortar / 2,
        colW - mortar,
        rowH - mortar
      );
    }
  }
  const brickTex = new THREE.CanvasTexture(brickCanvas);
  brickTex.wrapS = THREE.RepeatWrapping;
  brickTex.wrapT = THREE.RepeatWrapping;
  brickTex.colorSpace = THREE.SRGBColorSpace;

  // 2. Textura de baldosas de vereda
  const tileCanvas = document.createElement('canvas');
  tileCanvas.width = 256;
  tileCanvas.height = 256;
  const tCtx = tileCanvas.getContext('2d');

  tCtx.fillStyle = '#6f7275';
  tCtx.fillRect(0, 0, 256, 256);

  const grid = 4;
  const step = 256 / grid;
  for (let y = 0; y < grid; y++) {
    for (let x = 0; x < grid; x++) {
      const v = 178 + Math.floor(Math.random() * 14);
      tCtx.fillStyle = `rgb(${v}, ${v - 2}, ${v - 6})`;
      tCtx.fillRect(x * step + 2, y * step + 2, step - 4, step - 4);
    }
  }
  const sidewalkTex = new THREE.CanvasTexture(tileCanvas);
  sidewalkTex.wrapS = THREE.RepeatWrapping;
  sidewalkTex.wrapT = THREE.RepeatWrapping;
  sidewalkTex.colorSpace = THREE.SRGBColorSpace;

  // 3. Textura de techo de tejas coloniales/francesas
  const roofCanvas = document.createElement('canvas');
  roofCanvas.width = 256;
  roofCanvas.height = 256;
  const rCtx = roofCanvas.getContext('2d');

  rCtx.fillStyle = '#9c4327';
  rCtx.fillRect(0, 0, 256, 256);
  const colsRoof = 8;
  const rowsRoof = 10;
  for (let y = 0; y < rowsRoof; y++) {
    for (let x = 0; x < colsRoof; x++) {
      const tone = 170 + Math.floor(Math.random() * 35);
      rCtx.fillStyle = `rgb(${tone}, ${Math.floor(tone * 0.44)}, ${Math.floor(tone * 0.25)})`;
      rCtx.fillRect(
        x * (256 / colsRoof) + 2,
        y * (256 / rowsRoof) + 2,
        256 / colsRoof - 4,
        256 / rowsRoof - 3
      );
    }
  }
  const roofTex = new THREE.CanvasTexture(roofCanvas);
  roofTex.wrapS = THREE.RepeatWrapping;
  roofTex.wrapT = THREE.RepeatWrapping;
  roofTex.colorSpace = THREE.SRGBColorSpace;

  return { brickTex, sidewalkTex, roofTex };
}

/**
 * Helper para crear cajas posicionadas por su esquina mínima o centro con repetición UV proporcional.
 */
function makeBox(w, h, d, material, uvScale = null) {
  const geo = new THREE.BoxGeometry(w, h, d);
  if (uvScale && material.map) {
    const tex = material.map.clone();
    tex.needsUpdate = true;
    tex.repeat.set(Math.max(1, w * uvScale), Math.max(1, h * uvScale));
    material = material.clone();
    material.map = tex;
  }
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Construye un tramo de reja metálica negra con remate superior curvo (arco).
 */
function createArchedFenceSection(width, height, barCount, ironMat) {
  const section = new THREE.Group();

  // Travesaño inferior recto
  const bottomRail = new THREE.Mesh(
    new THREE.BoxGeometry(width, 0.04, 0.04),
    ironMat
  );
  bottomRail.position.y = 0.08;
  section.add(bottomRail);

  // Curva superior arqueada (cóncava en el centro, alta en los extremos)
  const curve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(-width / 2, height, 0),
    new THREE.Vector3(0, height - 0.24, 0),
    new THREE.Vector3(width / 2, height, 0)
  );
  const topRailGeo = new THREE.TubeGeometry(curve, 24, 0.022, 8, false);
  const topRail = new THREE.Mesh(topRailGeo, ironMat);
  section.add(topRail);

  // Segundo travesaño superior paralelo
  const midCurve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(-width / 2, height - 0.14, 0),
    new THREE.Vector3(0, height - 0.38, 0),
    new THREE.Vector3(width / 2, height - 0.14, 0)
  );
  const midRailGeo = new THREE.TubeGeometry(midCurve, 24, 0.016, 8, false);
  section.add(new THREE.Mesh(midRailGeo, ironMat));

  // Barrotes verticales adaptados a la altura de la curva
  for (let i = 0; i <= barCount; i++) {
    const t = i / barCount;
    const x = -width / 2 + t * width;
    const topY = curve.getPoint(t).y + 0.04;
    const bar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.011, 0.011, topY, 6),
      ironMat
    );
    bar.position.set(x, topY / 2, 0);
    bar.castShadow = true;
    section.add(bar);
  }

  return section;
}

/**
 * Construye una ventana con marco blanco, persiana enrollable y vidrio reactivo (emissive).
 */
function createShutteredWindow(w, h, frameMat, glassMat, shutterRatio = 0.45) {
  const winGroup = new THREE.Group();

  // Marco exterior blanco
  const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.12, h + 0.12, 0.14), frameMat);
  winGroup.add(frame);

  // Vidrio (orientado hacia +Z local, listo para reaccionar a música vía emissive)
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glassMat);
  glass.position.z = 0.075;
  glass.name = 'vidrio_reactivo';
  winGroup.add(glass);

  // Persiana PVC blanca parcialmente baja
  if (shutterRatio > 0) {
    const shH = h * shutterRatio;
    const shutter = new THREE.Mesh(
      new THREE.BoxGeometry(w - 0.02, shH, 0.04),
      frameMat
    );
    shutter.position.set(0, h / 2 - shH / 2, 0.085);
    winGroup.add(shutter);
  }

  return winGroup;
}

/**
 * Crea el modelo 3D completo de la casa en esquina con su vereda y entorno inmediato.
 * @returns {THREE.Group} Grupo raíz con sub-grupos nombrados para animación/VJ.
 */
export function createCornerHouse() {
  const root = new THREE.Group();
  root.name = 'escena_casa_esquina';

  const { brickTex, sidewalkTex, roofTex } = createProceduralTextures();

  // Materiales base
  const mats = {
    brick: new THREE.MeshStandardMaterial({
      map: brickTex,
      roughness: 0.85,
      metalness: 0.05,
    }),
    concrete: new THREE.MeshStandardMaterial({
      color: 0xa7acb0,
      roughness: 0.9,
    }),
    whiteStucco: new THREE.MeshStandardMaterial({
      color: 0xe6e4df,
      roughness: 0.82,
    }),
    garageWall: new THREE.MeshStandardMaterial({
      color: 0xb4b9be,
      roughness: 0.85,
    }),
    whiteWood: new THREE.MeshStandardMaterial({
      color: 0xf4f5f7,
      roughness: 0.5,
    }),
    iron: new THREE.MeshStandardMaterial({
      color: 0x181a1d,
      roughness: 0.4,
      metalness: 0.75,
    }),
    roof: new THREE.MeshStandardMaterial({
      map: roofTex,
      roughness: 0.78,
    }),
    sidewalk: new THREE.MeshStandardMaterial({
      map: sidewalkTex,
      roughness: 0.88,
    }),
    grass: new THREE.MeshStandardMaterial({
      color: 0x4b7832,
      roughness: 0.95,
    }),
    asphalt: new THREE.MeshStandardMaterial({
      color: 0x383b40,
      roughness: 0.92,
    }),
    // Material compartido para ventanas (permite animar emissiveIntensity con el audio)
    windowGlass: new THREE.MeshStandardMaterial({
      color: 0x1c2b3a,
      emissive: 0x00d4ff,
      emissiveIntensity: 0.15,
      roughness: 0.15,
      metalness: 0.8,
    }),
    waterTank: new THREE.MeshStandardMaterial({
      color: 0xd9ccb4,
      roughness: 0.65,
    }),
    foliage: new THREE.MeshStandardMaterial({
      color: 0x365e24,
      roughness: 0.85,
    }),
    bark: new THREE.MeshStandardMaterial({
      color: 0x5c4a3c,
      roughness: 0.9,
    }),
  };

  // Exponer referencias rápidas para el motor VJ
  root.userData.materials = mats;

  // =========================================================================
  // 1. VEREDA, CÉSPED, CORDÓN Y CALLE (Cota vereda Y = 0.14, Calle Y = 0.0)
  // =========================================================================
  const sidewalkGroup = new THREE.Group();
  sidewalkGroup.name = 'vereda_y_calle';

  const Y_VEREDA = 0.14;

  // Baldosas de vereda calle lateral (-X, Z de 0 a +1.6)
  const walkSide = makeBox(17.1, Y_VEREDA, 1.6, mats.sidewalk, 1.6);
  walkSide.position.set(-6.95, Y_VEREDA / 2, 0.8);
  walkSide.name = 'vereda_baldosas_lateral';
  sidewalkGroup.add(walkSide);

  // Baldosas de vereda calle frente (+X de 0 a +1.6, Z de -11.5 a 0)
  const walkFront = makeBox(1.6, Y_VEREDA, 11.5, mats.sidewalk, 1.6);
  walkFront.position.set(0.8, Y_VEREDA / 2, -5.75);
  walkFront.name = 'vereda_baldosas_frente';
  sidewalkGroup.add(walkFront);

  // Franja de césped calle lateral (dividida por la entrada vehicular del garage)
  const grassSide1 = makeBox(13.4, Y_VEREDA, 2.2, mats.grass);
  grassSide1.position.set(-3.5, Y_VEREDA / 2, 2.7);
  sidewalkGroup.add(grassSide1);

  // Rampa de hormigón entrada garage (X de -14.0 a -10.2)
  const driveway = makeBox(3.8, Y_VEREDA, 2.2, mats.concrete);
  driveway.position.set(-12.1, Y_VEREDA / 2, 2.7);
  driveway.name = 'entrada_garage';
  sidewalkGroup.add(driveway);

  const grassSide2 = makeBox(1.5, Y_VEREDA, 2.2, mats.grass);
  grassSide2.position.set(-14.75, Y_VEREDA / 2, 2.7);
  sidewalkGroup.add(grassSide2);

  // Franja de césped calle frente (X de +1.6 a +3.2, Z de -11.5 a +1.6)
  const grassFront = makeBox(1.6, Y_VEREDA, 13.1, mats.grass);
  grassFront.position.set(2.4, Y_VEREDA / 2, -4.95);
  sidewalkGroup.add(grassFront);

  // Cordón cuneta de hormigón
  const curbSide = makeBox(18.9, 0.16, 0.18, mats.concrete);
  curbSide.position.set(-6.15, 0.08, 3.89);
  sidewalkGroup.add(curbSide);

  const curbFront = makeBox(0.18, 0.16, 15.48, mats.concrete);
  curbFront.position.set(3.29, 0.08, -3.76);
  sidewalkGroup.add(curbFront);

  // Pavimento asfáltico de la esquina
  const asphalt = new THREE.Mesh(new THREE.PlaneGeometry(25, 22), mats.asphalt);
  asphalt.rotation.x = -Math.PI / 2;
  asphalt.position.set(-3.5, 0, -1.0);
  asphalt.receiveShadow = true;
  asphalt.name = 'asfalto_calle';
  sidewalkGroup.add(asphalt);

  root.add(sidewalkGroup);

  // =========================================================================
  // 2. TAPIAL PERIMETRAL Y GARAGE (Sobre eje -X)
  // =========================================================================
  const wallAndGarage = new THREE.Group();
  wallAndGarage.name = 'tapial_y_garage';

  // Pilar de esquina en ladrillo (0, 0)
  const cornerPier = makeBox(0.55, 2.35, 0.55, mats.brick, 1.2);
  cornerPier.position.set(-0.275, Y_VEREDA + 1.175, -0.275);
  wallAndGarage.add(cornerPier);

  // Zócalo inferior de hormigón del tapial
  const wallPlinth = makeBox(9.2, 0.24, 0.34, mats.concrete);
  wallPlinth.position.set(-5.1, Y_VEREDA + 0.12, -0.17);
  wallAndGarage.add(wallPlinth);

  // Tramo bajo/medio del tapial (X de -0.55 a -6.4)
  const wallSec1 = makeBox(5.85, 2.05, 0.3, mats.brick, 1.1);
  wallSec1.position.set(-3.475, Y_VEREDA + 0.24 + 1.025, -0.17);
  wallAndGarage.add(wallSec1);

  // Tramo ligeramente más alto hacia el garage (X de -6.4 a -9.7)
  const wallSec2 = makeBox(3.3, 2.25, 0.3, mats.brick, 1.1);
  wallSec2.position.set(-8.05, Y_VEREDA + 0.24 + 1.125, -0.17);
  wallAndGarage.add(wallSec2);

  // Pilastras verticales de hormigón en el tapial
  [-3.2, -6.4, -9.6].forEach((px) => {
    const pilaster = makeBox(0.28, 2.35, 0.36, mats.concrete);
    pilaster.position.set(px, Y_VEREDA + 1.175, -0.17);
    wallAndGarage.add(pilaster);
  });

  // Viga/remate superior de hormigón en esquina del tapial
  const wallCoping = makeBox(3.2, 0.28, 0.34, mats.concrete);
  wallCoping.position.set(-1.6, Y_VEREDA + 2.25, -0.17);
  wallAndGarage.add(wallCoping);

  // Cuerpo del Garage (X de -9.7 a -14.7, Z de 0 a -5.5)
  const garageBody = makeBox(5.0, 2.85, 5.5, mats.garageWall);
  garageBody.position.set(-12.2, Y_VEREDA + 1.425, -2.75);
  garageBody.name = 'volumen_garage';
  wallAndGarage.add(garageBody);

  // Portón blanco de 3 hojas con vidrios superiores con cruces
  const doorGroup = new THREE.Group();
  doorGroup.position.set(-12.1, Y_VEREDA + 1.12, 0.02);
  const doorLeafW = 1.12;
  for (let i = -1; i <= 1; i++) {
    const leaf = makeBox(doorLeafW - 0.03, 2.2, 0.08, mats.whiteWood);
    leaf.position.x = i * doorLeafW;
    doorGroup.add(leaf);

    // Ventanuco superior de cada hoja del portón
    const topGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(0.88, 0.34),
      mats.windowGlass
    );
    topGlass.position.set(i * doorLeafW, 0.72, 0.045);
    doorGroup.add(topGlass);
  }
  wallAndGarage.add(doorGroup);

  root.add(wallAndGarage);

  // =========================================================================
  // 3. REJA METÁLICA NEGRA DE FRENTE Y PORTÓN PEATONAL (Sobre eje -Z)
  // =========================================================================
  const fenceGroup = new THREE.Group();
  fenceGroup.name = 'reja_frente';

  // Murete bajo de ladrillo (Z de -0.55 a -5.2)
  const lowWall = makeBox(0.32, 0.52, 4.65, mats.brick, 1.2);
  lowWall.position.set(-0.16, Y_VEREDA + 0.26, -2.875);
  fenceGroup.add(lowWall);

  // Zócalo y pilares de hormigón de la reja
  const lowPlinth = makeBox(0.36, 0.16, 4.65, mats.concrete);
  lowPlinth.position.set(-0.16, Y_VEREDA + 0.08, -2.875);
  fenceGroup.add(lowPlinth);

  [-0.55, -2.1, -3.65, -5.2].forEach((pz) => {
    const post = makeBox(0.38, 0.58, 0.26, mats.concrete);
    post.position.set(-0.16, Y_VEREDA + 0.29, pz);
    fenceGroup.add(post);
  });

  // 3 paños de reja negra arqueada sobre el murete
  [-1.325, -2.875, -4.425].forEach((fz) => {
    const sec = createArchedFenceSection(1.48, 1.42, 11, mats.iron);
    sec.rotation.y = Math.PI / 2;
    sec.position.set(-0.16, Y_VEREDA + 0.52, fz);
    fenceGroup.add(sec);
  });

  // Portón peatonal de reja (Z de -5.2 a -6.3)
  const gate = createArchedFenceSection(1.02, 1.92, 8, mats.iron);
  gate.rotation.y = Math.PI / 2;
  gate.position.set(-0.16, Y_VEREDA + 0.02, -5.75);
  gate.name = 'porton_peatonal';
  fenceGroup.add(gate);

  // Pilar lindero derecho del portón
  const gatePier = makeBox(0.45, 2.05, 0.45, mats.brick, 1.2);
  gatePier.position.set(-0.225, Y_VEREDA + 1.025, -6.45);
  fenceGroup.add(gatePier);

  // Arbustos detrás de la reja frontal
  const shrub = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.75, 1),
    mats.foliage
  );
  shrub.scale.set(1.1, 0.85, 1.8);
  shrub.position.set(-1.3, Y_VEREDA + 0.55, -2.3);
  shrub.castShadow = true;
  fenceGroup.add(shrub);

  root.add(fenceGroup);

  // =========================================================================
  // 4. CASA PRINCIPAL DE DOS PLANTAS (Volumen esquina en ladrillo visto)
  // =========================================================================
  const mainHouse = new THREE.Group();
  mainHouse.name = 'casa_principal';

  // Planta baja cerrada (X de -4.7 a -9.6, Z de -0.8 a -5.6)
  const groundFloor = makeBox(4.9, 2.75, 4.8, mats.brick, 1.0);
  groundFloor.position.set(-7.15, Y_VEREDA + 1.375, -3.2);
  mainHouse.add(groundFloor);

  // Pared trasera del porche de entrada (en X = -4.7)
  const porchBackWall = makeBox(0.25, 2.75, 4.8, mats.whiteStucco);
  porchBackWall.position.set(-4.7, Y_VEREDA + 1.375, -3.2);
  mainHouse.add(porchBackWall);

  // Columna de hormigón de la galería/porche en (-3.55, -0.95)
  const porchCol = makeBox(0.28, 2.75, 0.28, mats.concrete);
  porchCol.position.set(-3.55, Y_VEREDA + 1.375, -0.95);
  mainHouse.add(porchCol);

  // Puerta de entrada blanca y ventana lateral en el porche
  const frontDoor = makeBox(0.1, 2.05, 0.9, mats.whiteWood);
  frontDoor.position.set(-4.56, Y_VEREDA + 1.025, -3.4);
  mainHouse.add(frontDoor);

  const porchWin = createShutteredWindow(0.75, 1.35, mats.whiteWood, mats.windowGlass, 0.6);
  porchWin.rotation.y = Math.PI / 2;
  porchWin.position.set(-4.56, Y_VEREDA + 1.35, -1.9);
  mainHouse.add(porchWin);

  // Viga perimetral de losa entre planta baja y alta
  const slabBeam = makeBox(6.25, 0.32, 4.86, mats.concrete);
  slabBeam.position.set(-6.5, Y_VEREDA + 2.91, -3.2);
  mainHouse.add(slabBeam);

  // Planta alta en ladrillo visto (X de -3.4 a -9.6, Z de -0.8 a -5.6)
  const upperFloor = makeBox(6.2, 2.35, 4.8, mats.brick, 1.0);
  upperFloor.position.set(-6.5, Y_VEREDA + 4.245, -3.2);
  mainHouse.add(upperFloor);

  // Frontón triangular (mojinete) de fachada frontal (+X)
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-2.4, 0);
  gableShape.lineTo(2.4, 0);
  gableShape.lineTo(0, 0.95);
  gableShape.closePath();

  const gableGeo = new THREE.ExtrudeGeometry(gableShape, {
    depth: 0.35,
    bevelEnabled: false,
  });
  const frontGable = new THREE.Mesh(gableGeo, mats.brick);
  frontGable.rotation.y = Math.PI / 2;
  frontGable.position.set(-3.75, Y_VEREDA + 5.42, -3.2);
  frontGable.castShadow = true;
  mainHouse.add(frontGable);

  // Contrafrente / parapeto trasero (-X)
  const backParapet = makeBox(0.3, 0.48, 4.8, mats.brick, 1.0);
  backParapet.position.set(-9.45, Y_VEREDA + 5.66, -3.2);
  mainHouse.add(backParapet);

  // Ventana principal de planta alta con persiana blanca
  const upperWin = createShutteredWindow(1.35, 1.25, mats.whiteWood, mats.windowGlass, 0.48);
  upperWin.rotation.y = Math.PI / 2;
  upperWin.position.set(-3.38, Y_VEREDA + 4.25, -3.2);
  mainHouse.add(upperWin);

  // Techo inclinado de tejas cerámicas
  const pitchedRoof = makeBox(5.75, 0.18, 4.65, mats.roof, 2.0);
  pitchedRoof.position.set(-6.5, Y_VEREDA + 5.52, -3.2);
  pitchedRoof.rotation.z = 0.065; // Caída hacia el contrafrente (-X)
  mainHouse.add(pitchedRoof);

  // Tanque de agua cilíndrico sobre el techo
  const tankBase = makeBox(1.1, 0.35, 1.1, mats.concrete);
  tankBase.position.set(-6.8, Y_VEREDA + 5.72, -3.2);
  mainHouse.add(tankBase);

  const waterTank = new THREE.Mesh(
    new THREE.CylinderGeometry(0.52, 0.54, 1.15, 20),
    mats.waterTank
  );
  waterTank.position.set(-6.8, Y_VEREDA + 6.45, -3.2);
  waterTank.castShadow = true;
  waterTank.name = 'tanque_agua';
  mainHouse.add(waterTank);

  // Caño de bajada pluvial vertical en esquina frontal
  const downspout = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.055, 5.4, 10),
    mats.concrete
  );
  downspout.position.set(-3.55, Y_VEREDA + 2.7, -0.74);
  mainHouse.add(downspout);

  root.add(mainHouse);

  // =========================================================================
  // 5. MÓDULO DÚPLEX LINDERO (Continuidad arquitectónica hacia -Z)
  // =========================================================================
  const duplexNeighbor = new THREE.Group();
  duplexNeighbor.name = 'duplex_lindero';

  // Cuerpo central revocado blanco (Z de -5.6 a -7.5)
  const whiteBay = makeBox(5.8, 5.35, 1.9, mats.whiteStucco);
  whiteBay.position.set(-6.4, Y_VEREDA + 2.675, -6.55);
  duplexNeighbor.add(whiteBay);

  const stairWin = createShutteredWindow(0.55, 1.25, mats.whiteWood, mats.windowGlass, 0.25);
  stairWin.rotation.y = Math.PI / 2;
  stairWin.position.set(-3.48, Y_VEREDA + 4.25, -6.55);
  duplexNeighbor.add(stairWin);

  // Cuerpo espejo en ladrillo visto (Z de -7.5 a -11.3)
  const mirrorBrick = makeBox(6.1, 5.42, 3.8, mats.brick, 1.0);
  mirrorBrick.position.set(-6.45, Y_VEREDA + 2.71, -9.4);
  duplexNeighbor.add(mirrorBrick);

  const mirrorGable = new THREE.Mesh(
    new THREE.ExtrudeGeometry(
      (() => {
        const s = new THREE.Shape();
        s.moveTo(-1.9, 0);
        s.lineTo(1.9, 0);
        s.lineTo(0, 0.85);
        s.closePath();
        return s;
      })(),
      { depth: 0.35, bevelEnabled: false }
    ),
    mats.brick
  );
  mirrorGable.rotation.y = Math.PI / 2;
  mirrorGable.position.set(-3.75, Y_VEREDA + 5.42, -9.4);
  duplexNeighbor.add(mirrorGable);

  const mirrorWin = createShutteredWindow(1.2, 1.2, mats.whiteWood, mats.windowGlass, 0.45);
  mirrorWin.rotation.y = Math.PI / 2;
  mirrorWin.position.set(-3.38, Y_VEREDA + 4.25, -9.4);
  duplexNeighbor.add(mirrorWin);

  root.add(duplexNeighbor);

  // =========================================================================
  // 6. MOBILIARIO URBANO DE VEREDA (Poste de luz, árboles jóvenes, cesto)
  // =========================================================================
  const streetProps = new THREE.Group();
  streetProps.name = 'mobiliario_vereda';

  // Poste de hormigón en esquina frente (+1.35, -1.2)
  const utilityPole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.16, 7.6, 12),
    mats.concrete
  );
  utilityPole.position.set(1.35, Y_VEREDA + 3.8, -1.2);
  utilityPole.castShadow = true;
  utilityPole.name = 'poste_esquina';
  streetProps.add(utilityPole);

  // Dos arbolitos jóvenes sobre la franja de césped lateral
  [-4.4, -9.1].forEach((tx, idx) => {
    const tree = new THREE.Group();
    tree.name = `arbol_vereda_${idx + 1}`;

    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.055, 2.3, 8),
      mats.bark
    );
    trunk.position.y = 1.15;
    trunk.castShadow = true;
    tree.add(trunk);

    const crown = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.75, 1),
      mats.foliage
    );
    crown.scale.set(0.85, 1.35, 0.85);
    crown.position.y = 2.65;
    crown.castShadow = true;
    tree.add(crown);

    tree.position.set(tx, Y_VEREDA, 2.65);
    streetProps.add(tree);
  });

  // Cesto metálico y arbusto en vereda frontal (Z = -9.2)
  const binPost = new THREE.Mesh(
    new THREE.CylinderGeometry(0.025, 0.025, 1.25, 8),
    mats.iron
  );
  binPost.position.set(2.35, Y_VEREDA + 0.625, -8.8);
  streetProps.add(binPost);

  const binBasket = makeBox(0.38, 0.28, 0.28, mats.iron);
  binBasket.position.set(2.35, Y_VEREDA + 1.15, -8.8);
  streetProps.add(binBasket);

  const frontBush = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.65, 1),
    mats.foliage
  );
  frontBush.position.set(2.35, Y_VEREDA + 0.55, -9.7);
  frontBush.castShadow = true;
  streetProps.add(frontBush);

  root.add(streetProps);

  // Centrar ligeramente el lote alrededor del origen para facilitar rotaciones en VJ
  root.position.set(4.5, 0, 3.5);

  return root;
}
