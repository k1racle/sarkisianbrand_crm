import * as THREE from 'three';
export const JAR_DURATION = 9800;
export const JAR_MAX_LID_ANGLE = (105 * Math.PI) / 180;
/** The storefront jar model and its assembly sequence. Time and pointer offsets are supplied by the viewer. */
export function createDesktopJarScene(canvas) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
  });
  renderer.setClearColor(0x000000, 0);
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  let scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(24, 1, 1, 60);
  let camState = { d: 14, y: 2.2, el: 27, az: 0 };
  let studioMap;
  let disposed = false;
  function placeCamera(dragAz, dragEl) {
    let el = ((camState.el + dragEl) * Math.PI) / 180,
      az = camState.az + dragAz,
      center = Math.cos(el);
    camera.position.set(
      camState.d * center * Math.sin(az),
      camState.y + camState.d * Math.sin(el),
      camState.d * center * Math.cos(az),
    );
    camera.lookAt(0, camState.y, 0);
  }
  /* студийное окружение: мягкие боксы, чтобы чёрный пластик получил честные блики */
  (function () {
    let es = new THREE.Scene();
    es.add(
      new THREE.Mesh(
        new THREE.BoxGeometry(30, 30, 30),
        new THREE.MeshBasicMaterial({ color: 0x101014, side: THREE.BackSide }),
      ),
    );
    function box(w, h, x, y, z, k) {
      let m = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(k, k, k * 1.02),
          side: THREE.DoubleSide,
        }),
      );
      m.position.set(x, y, z);
      m.lookAt(0, 0, 0);
      es.add(m);
    }
    box(2.2, 15, -11, 6, 6, 16);
    box(16, 2.4, 1, 13, -3, 12);
    box(2, 14, 12, 5, 3, 9);
    box(9, 1.6, 0, -1, 11, 3);
    box(10, 3, 0, 9, 10, 10);
    let p = new THREE.PMREMGenerator(renderer);
    studioMap = p.fromScene(es, 0.03);
    scene.environment = studioMap.texture;
    p.dispose();
    es.traverse(({ geometry, material }) => {
      geometry?.dispose();
      material?.dispose();
    });
  })();
  let key = new THREE.DirectionalLight(0xffffff, 1.7);
  key.position.set(-3, 10, 5);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  let sc = key.shadow.camera;
  sc.left = -5;
  sc.right = 5;
  sc.top = 7;
  sc.bottom = -5;
  sc.near = 1;
  sc.far = 30;
  key.shadow.bias = -0.0004;
  key.shadow.radius = 5;
  scene.add(key);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x101012, 0.08));
  let gp = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 16),
    new THREE.ShadowMaterial({ opacity: 0.4 }),
  );
  gp.rotation.x = -Math.PI / 2;
  gp.receiveShadow = true;
  scene.add(gp);
  (function () {
    let center = document.createElement('canvas');
    center.width = center.height = 128;
    let graphics = center.getContext('2d'),
      gr = graphics.createRadialGradient(64, 64, 10, 64, 64, 64);
    gr.addColorStop(0, 'rgba(0,0,0,.8)');
    gr.addColorStop(0.55, 'rgba(0,0,0,.35)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    graphics.fillStyle = gr;
    graphics.fillRect(0, 0, 128, 128);
    let m = new THREE.Mesh(
      new THREE.PlaneGeometry(3.7, 3.7),
      new THREE.MeshBasicMaterial({
        map: new THREE.CanvasTexture(center),
        transparent: true,
        depthWrite: false,
      }),
    );
    m.rotation.x = -Math.PI / 2;
    m.position.y = 0.002;
    scene.add(m);
  })();
  /* ---------- графика этикеток ---------- */
  let FF = 'Montserrat,"Helvetica Neue",Arial,sans-serif';
  let lidLabel = new THREE.CanvasTexture(document.createElement('canvas')),
    wallLabel = new THREE.CanvasTexture(document.createElement('canvas'));
  [lidLabel, wallLabel].forEach(function (t) {
    t.encoding = THREE.sRGBEncoding;
    t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  });
  function spaced(graphics, s, cx, y, W) {
    let ws = [],
      sum = 0,
      i;
    for (i = 0; i < s.length; i++) {
      let w = graphics.measureText(s[i]).width;
      ws.push(w);
      sum += w;
    }
    let gap = s.length > 1 ? (W - sum) / (s.length - 1) : 0,
      x = cx - W / 2;
    graphics.textAlign = 'left';
    for (i = 0; i < s.length; i++) {
      graphics.fillText(s[i], x, y);
      x += ws[i] + gap;
    }
  }
  function logo(graphics, cx, cb, W, col) {
    let k = W / 1.507;
    graphics.fillStyle = col;
    graphics.textBaseline = 'alphabetic';
    graphics.font = '500 ' + (0.143 * k) / 0.7 + 'px ' + FF;
    spaced(graphics, 'SARKISIAN', cx, cb, W);
    graphics.font = '500 ' + 0.098 * k + 'px ' + FF;
    spaced(graphics, 'от Мастера мастерам', cx, cb + 0.096 * k + 0.02 * k, W);
  }
  function drawTop() {
    let S = 2048,
      center = S / 2,
      e = lidLabel.image,
      graphics = e.getContext('2d');
    e.width = e.height = S;
    graphics.clearRect(0, 0, S, S);
    graphics.fillStyle = '#0a0a0b';
    graphics.beginPath();
    graphics.arc(center, center, center - 1, 0, 7);
    graphics.fill();
    graphics.fillStyle = '#6c6c70';
    graphics.beginPath();
    graphics.arc(center, center, center * 0.985, 0, 7);
    graphics.fill();
    let gr = graphics.createLinearGradient(
      0,
      center - center * 0.93,
      0,
      center + center * 0.93,
    );
    gr.addColorStop(0, '#3d3d40');
    gr.addColorStop(1, '#515154');
    graphics.fillStyle = gr;
    graphics.beginPath();
    graphics.arc(center, center, center * 0.93, 0, 7);
    graphics.fill();
    graphics.save();
    graphics.beginPath();
    graphics.arc(center, center, center * 0.93, 0, 7);
    graphics.clip();
    logo(
      graphics,
      center - 0.004 * center,
      center - 0.089 * center,
      1.507 * center,
      '#f4f4f5',
    );
    graphics.fillStyle = '#b4b4b8';
    graphics.font = '500 ' + 0.127 * center + 'px ' + FF;
    spaced(
      graphics,
      'СКОРОСТНОЙ ГЕЛЬ',
      center - 0.009 * center,
      center + 0.357 * center,
      1.054 * center,
    );
    let px = center - 0.78 * center,
      py = center + 0.464 * center,
      pw = 1.037 * center,
      ph = 0.172 * center,
      r = ph / 2;
    graphics.fillStyle = '#f4a0ad';
    graphics.beginPath();
    graphics.moveTo(px + r, py);
    graphics.arcTo(px + pw, py, px + pw, py + ph, r);
    graphics.arcTo(px + pw, py + ph, px, py + ph, r);
    graphics.arcTo(px, py + ph, px, py, r);
    graphics.arcTo(px, py, px + pw, py, r);
    graphics.closePath();
    graphics.fill();
    graphics.fillStyle = '#202022';
    graphics.font = '500 ' + 0.092 * center + 'px ' + FF;
    spaced(
      graphics,
      '004',
      center - 0.289 * center,
      center + 0.585 * center,
      0.15 * center,
    );
    graphics.fillStyle = '#c4c4c8';
    graphics.font = '500 ' + 0.05 * center + 'px ' + FF;
    spaced(
      graphics,
      'КАМУФЛЯЖ',
      center - 0.02 * center,
      center + 0.752 * center,
      0.36 * center,
    );
    graphics.restore();
    lidLabel.needsUpdate = true;
  }
  function drawWall() {
    let W = 2560,
      H = 1217,
      e = wallLabel.image,
      graphics = e.getContext('2d');
    e.width = W;
    e.height = H;
    graphics.clearRect(0, 0, W, H);
    logo(graphics, W / 2, H * (170 / 249), W * (100 / 176), '#f2f2f3');
    wallLabel.needsUpdate = true;
  }
  drawTop();
  drawWall();
  if (document.fonts && document.fonts.load) {
    document.fonts
      .load(
        '500 100px Montserrat',
        'SARKISIAN от Мастера СКОРОСТНОЙ ГЕЛЬ 004 мастерам КАМУФЛЯЖ',
      )
      .then(function () {
        if (!disposed) {
          drawTop();
          drawWall();
        }
      })
      .catch(function () {});
  }
  /* ---------- материалы ---------- */
  let matt = new THREE.MeshStandardMaterial({
    color: 0x0b0b0c,
    roughness: 0.55,
    metalness: 0,
    envMapIntensity: 0.5,
    side: THREE.DoubleSide,
  });
  let gloss = new THREE.MeshPhysicalMaterial({
    color: 0x050506,
    roughness: 0.12,
    clearcoat: 1,
    clearcoatRoughness: 0.06,
    envMapIntensity: 0.9,
    side: THREE.DoubleSide,
  });
  let foamM = new THREE.MeshStandardMaterial({
    color: 0xf3f3f1,
    roughness: 0.92,
    metalness: 0,
    emissive: 0x2a2a2a,
    envMapIntensity: 0.5,
    side: THREE.DoubleSide,
  });
  function labelMaterial(t, e) {
    return new THREE.MeshStandardMaterial({
      toneMapped: false,
      map: t,
      color: 0x2e2e2e,
      emissive: 0xffffff,
      emissiveMap: t,
      emissiveIntensity: e || 0.85,
      roughness: 0.45,
      metalness: 0,
      envMapIntensity: 0.25,
    });
  }
  function profilePoint(r, y) {
    return new THREE.Vector2(r, y);
  }
  function lathe(p, m, seg) {
    let graphics = new THREE.Mesh(new THREE.LatheGeometry(p, seg || 128), m);
    graphics.castShadow = graphics.receiveShadow = true;
    return graphics;
  }
  /* ---------- размеры ---------- */
  let bodyHeight = 0.95,
    neckHeight = 0.255,
    collarHeight = 0.3,
    lidHeight = 0.27,
    filmThickness = 0.022,
    openingRadius = 0.47;
  let gelHeight = bodyHeight + 0.175; /* низ плёнки = уровень геля */
  let jar = new THREE.Group();
  scene.add(jar);
  /* основа: стенка, плечо, горловина с резьбой */
  let base = lathe(
    [
      profilePoint(0, 0),
      profilePoint(0.945, 0),
      profilePoint(0.99, 0.02),
      profilePoint(1, 0.06),
      profilePoint(1, bodyHeight - 0.03),
      profilePoint(0.99, bodyHeight),
      profilePoint(0.92, bodyHeight),
      profilePoint(0.92, bodyHeight + neckHeight),
      profilePoint(0.87, bodyHeight + neckHeight),
      profilePoint(0.87, bodyHeight + 0.02),
      profilePoint(0, bodyHeight + 0.02),
    ],
    matt,
  );
  jar.add(base);
  (function () {
    wallLabel.repeat.set(1, 159 / 249);
    let m = new THREE.Mesh(
      new THREE.CylinderGeometry(
        1.002,
        1.002,
        bodyHeight,
        128,
        1,
        true,
        (-88 * Math.PI) / 180,
        (176 * Math.PI) / 180,
      ),
      new THREE.MeshBasicMaterial({
        map: wallLabel,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    m.position.y = bodyHeight / 2;
    m.renderOrder = 2;
    jar.add(m);
  })();
  (function () {
    let pts = [];
    for (let i = 0; i <= 240; i++) {
      let a = (i / 240) * Math.PI * 2 * 2.1,
        yy = 0.05 + (i / 240) * (neckHeight - 0.11);
      pts.push(
        new THREE.Vector3(
          0.925 * Math.sin(a),
          bodyHeight + yy,
          0.925 * Math.cos(a),
        ),
      );
    }
    let th = new THREE.Mesh(
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(pts),
        420,
        0.026,
        8,
        false,
      ),
      matt,
    );
    th.castShadow = th.receiveShadow = true;
    jar.add(th);
  })();
  /* гель: один цвет, глянцевый, с лёгкими сухоцветами */
  let flakeTex = (function () {
    let center = document.createElement('canvas');
    center.width = center.height = 1024;
    let graphics = center.getContext('2d');
    graphics.fillStyle = '#fff';
    graphics.fillRect(0, 0, 1024, 1024);
    let seed = 7;
    function rnd() {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    }
    for (let i = 0; i < 60; i++) {
      let x = rnd() * 1024,
        y = rnd() * 1024,
        a = rnd() * 6.28,
        l = 14 + rnd() * 40;
      graphics.strokeStyle = 'rgba(140,92,70,' + (0.35 + rnd() * 0.35) + ')';
      graphics.lineWidth = 1.5 + rnd() * 2;
      graphics.beginPath();
      graphics.moveTo(x, y);
      graphics.quadraticCurveTo(
        x + Math.cos(a) * l * 0.5 + rnd() * 6,
        y + Math.sin(a) * l * 0.5 + rnd() * 6,
        x + Math.cos(a) * l,
        y + Math.sin(a) * l,
      );
      graphics.stroke();
    }
    for (let i = 0; i < 110; i++) {
      graphics.fillStyle = 'rgba(255,255,255,' + (0.6 + rnd() * 0.4) + ')';
      graphics.beginPath();
      graphics.arc(rnd() * 1024, rnd() * 1024, 1 + rnd() * 2.2, 0, 7);
      graphics.fill();
    }
    let t = new THREE.CanvasTexture(center);
    t.encoding = THREE.sRGBEncoding;
    t.anisotropy = 8;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  })();
  let gel = (function () {
    let RN = 60,
      SG = 160,
      R0 = 0.866,
      pos = [],
      uv = [],
      idx = [];
    for (let i = 0; i <= RN; i++)
      for (let j = 0; j <= SG; j++) {
        let r = (R0 * i) / RN,
          t = (j / SG) * Math.PI * 2,
          n = r / R0;
        let dome = 0.036 * Math.exp(-Math.pow(n / 0.34, 2)),
          w =
            0.006 * Math.sin(2 * t - 8 * n) * Math.min(1, n * 3) +
            0.004 * Math.sin(3 * t + 6 * n) * Math.min(1, n * 2),
          men = 0.02 * Math.pow(Math.max(0, (n - 0.85) / 0.15), 2);
        let x = r * Math.sin(t),
          z = r * Math.cos(t);
        pos.push(x, dome + w + men, z);
        uv.push((x / (2 * R0)) * 1.5 + 0.5, (z / (2 * R0)) * 1.5 + 0.5);
      }
    for (let i = 0; i < RN; i++)
      for (let j = 0; j < SG; j++) {
        let a = i * (SG + 1) + j,
          b = a + SG + 1;
        idx.push(a, a + 1, b, a + 1, b + 1, b);
      }
    let graphics = new THREE.BufferGeometry();
    graphics.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    graphics.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    graphics.setIndex(idx);
    graphics.computeVertexNormals();
    let m = new THREE.Mesh(
      graphics,
      new THREE.MeshPhysicalMaterial({
        map: flakeTex,
        color: new THREE.Color(0xff8a9c).convertSRGBToLinear(),
        emissive: new THREE.Color(0xff5a78).convertSRGBToLinear(),
        emissiveIntensity: 0.18,
        roughness: 0.12,
        metalness: 0,
        clearcoat: 1,
        clearcoatRoughness: 0.05,
        envMapIntensity: 0.8,
        side: THREE.DoubleSide,
      }),
    );
    m.position.y = gelHeight;
    m.receiveShadow = true;
    m.castShadow = false;
    return m;
  })();
  jar.add(gel);
  /* плёнка с отверстием */
  let film = lathe(
    [
      profilePoint(openingRadius, 0),
      profilePoint(0.865, 0),
      profilePoint(0.865, filmThickness),
      profilePoint(openingRadius, filmThickness),
      profilePoint(openingRadius, 0),
    ],
    foamM,
    128,
  );
  let filmGroup = new THREE.Group();
  filmGroup.add(film);
  jar.add(filmGroup);
  /* сплошная плёнка: центральный круг (его снимают) + чёрное кольцо и полумесяц-метка */
  let R = openingRadius - 0.004,
    TA = Math.PI * 0.28,
    TLEN = 0.4;
  let peelGroup = new THREE.Group();
  peelGroup.position.set(0, filmThickness, 0);
  peelGroup.rotation.y = -TA;
  filmGroup.add(peelGroup);
  let peelM = foamM.clone();
  peelM.transparent = true;
  peelM.side = THREE.DoubleSide;
  function gridDisc() {
    let graphics = new THREE.PlaneGeometry(2 * R, 2 * R, 48, 48);
    graphics.rotateX(-Math.PI / 2);
    let p = graphics.attributes.position;
    for (let i = 0; i < p.count; i++) {
      let u = p.getX(i) / R,
        v = p.getZ(i) / R;
      p.setX(i, R * u * Math.sqrt(1 - (v * v) / 2));
      p.setZ(i, R * v * Math.sqrt(1 - (u * u) / 2));
    }
    graphics.computeVertexNormals();
    return graphics;
  }
  let peelGeo = gridDisc(),
    peel = new THREE.Mesh(peelGeo, peelM);
  peel.receiveShadow = true;
  peelGroup.add(peel);
  /* чёрное кольцо печатью на плёнке вокруг круга */
  (function () {
    let N = 1024,
      center = document.createElement('canvas');
    center.width = center.height = N;
    let graphics = center.getContext('2d'),
      S = N / (2 * 0.865);
    graphics.strokeStyle = '#fff';
    graphics.lineWidth = 0.125 * S;
    graphics.beginPath();
    graphics.arc(N / 2, N / 2, (openingRadius + 0.0625 + 0.002) * S, 0, 7);
    graphics.stroke();
    let t = new THREE.CanvasTexture(center);
    t.anisotropy = 8;
    let m = new THREE.Mesh(
      new THREE.PlaneGeometry(1.73, 1.73),
      new THREE.MeshStandardMaterial({
        color: 0x0b0b0c,
        roughness: 0.3,
        metalness: 0,
        map: t,
        alphaMap: t,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
    );
    m.rotation.x = -Math.PI / 2;
    m.position.y = filmThickness + 0.001;
    filmGroup.add(m);
  })();
  /* язычок: чёрный полумесяц у края, за него отклеивают круг */
  let TR = 0.085,
    TX = 0.77;
  let tongueM = new THREE.MeshStandardMaterial({
    color: 0x0b0b0c,
    roughness: 0.3,
    transparent: true,
    side: THREE.DoubleSide,
  });
  let tongueGeo = new THREE.PlaneGeometry(1, 2, 16, 16);
  tongueGeo.rotateX(-Math.PI / 2);
  (function () {
    let p = tongueGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      let u = p.getX(i) + 0.5,
        v = p.getZ(i) / 1;
      p.setX(i, TX + TR * u);
      p.setZ(i, TR * v * Math.sqrt(Math.max(0, 1 - u * u)));
      p.setY(i, 0.002);
    }
  })();
  tongueGeo.computeVertexNormals();
  let tongue = new THREE.Mesh(tongueGeo, tongueM);
  peelGroup.add(tongue);
  let peelBase = peelGeo.attributes.position.array.slice(),
    tongueBase = tongueGeo.attributes.position.array.slice();
  function bendGeo(geo, base, f, thm, Rc) {
    let p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      let x = base[i * 3],
        d = x - f,
        nx = x,
        ny = 0;
      if (d > 0) {
        let th = Math.min(d / Rc, thm);
        nx = f + Rc * Math.sin(th);
        ny = Rc * (1 - Math.cos(th));
        if (d > Rc * thm) {
          let s = d - Rc * thm;
          nx += s * Math.cos(thm);
          ny += s * Math.sin(thm);
        }
      }
      p.setX(i, nx);
      p.setY(i, ny + base[i * 3 + 1]);
      p.setZ(i, base[i * 3 + 2]);
    }
    p.needsUpdate = true;
    geo.computeVertexNormals();
  }
  /* крышка: кольцо + откидная крышечка на петле */
  let cap = new THREE.Group();
  jar.add(cap);
  cap.visible = false;
  let collar = lathe(
    [
      profilePoint(0.955, 0),
      profilePoint(1, 0),
      profilePoint(1, collarHeight),
      profilePoint(0.88, collarHeight),
      profilePoint(0.88, collarHeight - 0.04),
      profilePoint(0.955, collarHeight - 0.04),
      profilePoint(0.955, 0),
    ],
    matt,
  );
  cap.add(collar);
  function groove(y) {
    let t = new THREE.Mesh(
      new THREE.TorusGeometry(1.0, 0.007, 8, 128),
      new THREE.MeshBasicMaterial({ color: 0x000000 }),
    );
    t.rotation.x = Math.PI / 2;
    t.position.y = y;
    return t;
  }
  cap.add(groove(0.004));
  cap.add(groove(collarHeight));
  /* язычок-фиксатор спереди */
  (function () {
    let w = 0.36,
      h = 0.15,
      r = 0.045,
      s = new THREE.Shape();
    s.moveTo(-w / 2 + r, -h / 2);
    s.lineTo(w / 2 - r, -h / 2);
    s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
    s.lineTo(w / 2, h / 2 - r);
    s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
    s.lineTo(-w / 2 + r, h / 2);
    s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
    s.lineTo(-w / 2, -h / 2 + r);
    s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
    let m = new THREE.Mesh(
      new THREE.ExtrudeGeometry(s, {
        depth: 0.02,
        bevelEnabled: true,
        bevelSize: 0.006,
        bevelThickness: 0.006,
        bevelSegments: 2,
      }),
      gloss,
    );
    let a = 0.3;
    m.position.set(
      Math.sin(a) * 0.995,
      collarHeight - 0.075,
      Math.cos(a) * 0.995,
    );
    m.rotation.y = a;
  })();
  /* петля */
  let PZ = -0.985;
  [-0.27, 0.27].forEach(function (x) {
    let b = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.13, 0.11), matt);
    b.position.set(x, collarHeight - 0.02, PZ - 0.01);
    b.castShadow = true;
    cap.add(b);
  });
  let lidPivot = new THREE.Group();
  lidPivot.position.set(0, collarHeight, PZ);
  cap.add(lidPivot);
  let lid = new THREE.Group();
  lid.position.z = -PZ;
  lidPivot.add(lid);
  lid.add(
    lathe(
      [
        profilePoint(1, 0),
        profilePoint(1, lidHeight - 0.03),
        profilePoint(0.99, lidHeight - 0.008),
        profilePoint(0.96, lidHeight),
        profilePoint(0, lidHeight),
        profilePoint(0, 0.045),
        profilePoint(0.88, 0.045),
        profilePoint(0.88, 0),
        profilePoint(1, 0),
      ],
      matt,
    ),
  );
  let topd = new THREE.Mesh(
    new THREE.CircleGeometry(0.985, 128),
    labelMaterial(lidLabel, 0.85),
  );
  topd.rotation.x = -Math.PI / 2;
  topd.position.y = lidHeight + 0.0015;
  topd.receiveShadow = true;
  lid.add(topd);
  (function () {
    let plug = new THREE.Mesh(
      new THREE.CylinderGeometry(0.83, 0.83, 0.065, 96),
      gloss,
    );
    plug.position.y = 0.045 - 0.0325 + 0.0;
    plug.castShadow = true;
    lid.add(plug);
    let ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.855, 0.02, 10, 128),
      matt,
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.03;
    lid.add(ring);
  })();
  let barrel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.05, 0.34, 24),
    matt,
  );
  barrel.rotation.z = Math.PI / 2;
  barrel.position.set(0, 0.02, 0.0);
  lidPivot.add(barrel);
  let armL = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.05, 0.14), matt);
  armL.position.set(0, 0.035, 0.07);
  lidPivot.add(armL);
  /* ---------- таймлайн ---------- */
  let T_FILM = [700, 1700],
    T_DROP = [2500, 3500],
    T_SCREW = [3800, 5900],
    T_LID = [6500, 7800],
    T_PEEL = [8100, 9500];
  function clampUnit(k) {
    return k < 0 ? 0 : k > 1 ? 1 : k;
  }
  function easeInOut(k) {
    return k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
  }
  function easeBackOut(k) {
    let c1 = 1.35,
      c3 = c1 + 1;
    return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2);
  }
  let CAMK = [
    [0, 14, 2.2, 27],
    [2500, 13, 2.1, 28],
    [3800, 12.2, 2.0, 29],
    [6000, 12, 1.95, 29],
    [8000, 10.4, 1.6, 37],
    [9800, 10.2, 1.6, 40],
  ];
  function smoothstep(k) {
    return k * k * (3 - 2 * k);
  }
  function updateCamera(t) {
    let i = 0;
    while (i < CAMK.length - 2 && t > CAMK[i + 1][0]) i++;
    let a = CAMK[i],
      b = CAMK[i + 1],
      k = smoothstep(clampUnit((t - a[0]) / (b[0] - a[0])));
    camState.d = a[1] + (b[1] - a[1]) * k;
    camState.y = a[2] + (b[2] - a[2]) * k;
    camState.el = a[3] + (b[3] - a[3]) * k;
  }
  function pose(t, lidOverride) {
    /* плёнка */
    let kf = easeInOut(clampUnit((t - T_FILM[0]) / (T_FILM[1] - T_FILM[0])));
    let by =
      t > T_FILM[1] && t < T_FILM[1] + 260
        ? Math.sin(((t - T_FILM[1]) / 260) * Math.PI) * 0.03
        : 0;
    filmGroup.position.set(0, gelHeight + 0.045 + (1 - kf) * 3.0 + by, 0);
    filmGroup.rotation.set(
      0.5 * (1 - kf) * (1 - kf),
      0.9 * (1 - kf),
      -0.35 * (1 - kf) * (1 - kf),
    );
    /* снятие круга */
    let kp = clampUnit((t - T_PEEL[0]) / (T_PEEL[1] - T_PEEL[0]));
    peelGroup.visible = kp < 1;
    if (kp < 1) {
      let ks2 = easeInOut(clampUnit(kp / 0.7)),
        f = (R + TLEN) * (1 - ks2) + -R * ks2,
        thm = 0.25 + 2.3 * clampUnit(ks2 * 1.4),
        k2 = easeInOut(clampUnit((kp - 0.6) / 0.4));
      bendGeo(peelGeo, peelBase, f, thm, 0.3);
      bendGeo(tongueGeo, tongueBase, f, thm, 0.3);
      peelGroup.position.set(
        0.5 * k2 * Math.cos(TA),
        filmThickness + 2.4 * k2,
        0.5 * k2 * Math.sin(TA),
      );
      peelM.opacity = tongueM.opacity = 1 - clampUnit((kp - 0.7) / 0.3);
    } else {
      peelM.opacity = tongueM.opacity = 1;
      peelGroup.position.set(0, filmThickness, 0);
    }
    /* крышка */
    if (t < T_DROP[0]) {
      cap.visible = false;
    } else {
      cap.visible = true;
      let y,
        rx = 0,
        rz = 0,
        ry = 0;
      if (t < T_DROP[1]) {
        let e = easeInOut(clampUnit((t - T_DROP[0]) / (T_DROP[1] - T_DROP[0])));
        y = 0.17 + (1 - e) * 5.0;
        rx = 0.4 * (1 - e * e);
        rz = -0.3 * (1 - e * e);
        ry = 4 * Math.PI;
      } else if (t < T_SCREW[0]) {
        y =
          0.17 +
          Math.sin(
            clampUnit((t - T_DROP[1]) / (T_SCREW[0] - T_DROP[1])) * Math.PI,
          ) *
            0.05;
        ry = 4 * Math.PI;
      } else if (t < T_SCREW[1]) {
        let e2 = easeInOut(
          clampUnit((t - T_SCREW[0]) / (T_SCREW[1] - T_SCREW[0])),
        );
        y = 0.17 * (1 - e2);
        ry = 4 * Math.PI * (1 - e2);
      } else {
        y = -0.006 * Math.sin(clampUnit((t - T_SCREW[1]) / 260) * Math.PI);
      }
      cap.position.set(0, bodyHeight + y, 0);
      cap.rotation.set(rx, ry, rz);
    }
    /* откидная крышечка */
    let la =
      lidOverride !== undefined
        ? lidOverride
        : JAR_MAX_LID_ANGLE *
          easeBackOut(clampUnit((t - T_LID[0]) / (T_LID[1] - T_LID[0]))) *
          (t >= T_LID[0] ? 1 : 0);
    lidPivot.rotation.x = -la;
  }
  function size() {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.fov = camera.aspect < 0.8 ? 34 : 24;
    camera.updateProjectionMatrix();
  }
  function render(progress, azimuth = 0, elevation = 0, lidAngle = undefined) {
    updateCamera(progress);
    pose(progress, lidAngle);
    placeCamera(azimuth, elevation);
    renderer.render(scene, camera);
  }
  function dispose() {
    disposed = true;
    const materials = new Set();
    const textures = new Set();
    scene.traverse((object) => {
      object.geometry?.dispose();
      if (object.material) materials.add(object.material);
    });
    for (const material of materials) {
      for (const value of Object.values(material)) {
        if (value?.isTexture) textures.add(value);
      }
      material.dispose();
    }
    for (const texture of textures) texture.dispose();
    key.shadow.map?.dispose();
    studioMap?.dispose();
    renderer.dispose();
  }
  return { size, render, dispose };
}
