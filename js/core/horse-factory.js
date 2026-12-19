(function (global) {
  'use strict';

  function clamp(v, mn, mx) {
    return v < mn ? mn : (v > mx ? mx : v);
  }
  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  // UV座標付き楕円ロフトジオメトリ生成（12種プロシージャル柄に完全対応）
  function createEllipticalLoft(sections, radialSegs, axis) {
    var THREE = global.THREE;
    var positions = [];
    var uvs = [];
    var indices = [];
    var secCount = sections.length;

    for (var i = 0; i < secCount; i++) {
      var sec = sections[i];
      var v = secCount > 1 ? (i / (secCount - 1)) : 0;
      for (var j = 0; j <= radialSegs; j++) {
        var u = j / radialSegs;
        var ang = u * Math.PI * 2;
        var ca = Math.cos(ang), sa = Math.sin(ang);
        if (axis === 'Z') {
          positions.push((sec.cx || 0) + ca * sec.rx, (sec.cy || 0) + sa * sec.ry, sec.z);
        } else {
          positions.push((sec.cx || 0) + ca * sec.rx, sec.y, (sec.cz || 0) + sa * sec.rz);
        }
        uvs.push(u, v);
      }
    }

    var ring = radialSegs + 1;
    for (var i2 = 0; i2 < secCount - 1; i2++) {
      for (var j2 = 0; j2 < radialSegs; j2++) {
        var a = i2 * ring + j2;
        var b = (i2 + 1) * ring + j2;
        indices.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }

    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  var _shared = null;
  function getSharedGeos() {
    if (_shared) return _shared;
    var THREE = global.THREE;

    var tailUpper = new THREE.CylinderGeometry(0.032, 0.062, 0.42, 8);
    tailUpper.translate(0, -0.21, 0);
    var tailLower = new THREE.ConeGeometry(0.072, 0.52, 8);
    tailLower.translate(0, -0.26, 0);
    var shadowGeo = new THREE.CircleGeometry(0.86, 24);
    shadowGeo.rotateX(-Math.PI / 2);

    _shared = {
      torso: createEllipticalLoft([
        { z:  0.94, cy: 1.25, rx: 0.08, ry: 0.10 },
        { z:  0.80, cy: 1.28, rx: 0.25, ry: 0.30 },
        { z:  0.58, cy: 1.33, rx: 0.32, ry: 0.37 },
        { z:  0.34, cy: 1.37, rx: 0.31, ry: 0.38 },
        { z:  0.00, cy: 1.30, rx: 0.30, ry: 0.34 },
        { z: -0.36, cy: 1.33, rx: 0.30, ry: 0.34 },
        { z: -0.70, cy: 1.36, rx: 0.33, ry: 0.37 },
        { z: -0.94, cy: 1.29, rx: 0.21, ry: 0.26 },
        { z: -1.04, cy: 1.25, rx: 0.05, ry: 0.06 }
      ], 16, 'Z'),

      lowerNeck: createEllipticalLoft([
        { y: -0.04, rx: 0.16, rz: 0.25, cz: 0.00 },
        { y:  0.14, rx: 0.14, rz: 0.22, cz: 0.01 },
        { y:  0.32, rx: 0.12, rz: 0.19, cz: 0.01 },
        { y:  0.48, rx: 0.105, rz: 0.16, cz: 0.00 }
      ], 12, 'Y'),

      upperNeck: createEllipticalLoft([
        { y: -0.02, rx: 0.105, rz: 0.16, cz: 0.00 },
        { y:  0.14, rx: 0.095, rz: 0.145, cz: 0.00 },
        { y:  0.30, rx: 0.082, rz: 0.125, cz: 0.00 },
        { y:  0.40, rx: 0.075, rz: 0.110, cz: 0.00 }
      ], 12, 'Y'),

      head: createEllipticalLoft([
        { z: -0.08, cy:  0.02, rx: 0.08,  ry: 0.10 },
        { z:  0.02, cy:  0.01, rx: 0.125, ry: 0.145 },
        { z:  0.16, cy: -0.01, rx: 0.095, ry: 0.110 },
        { z:  0.32, cy: -0.03, rx: 0.068, ry: 0.078 },
        { z:  0.44, cy: -0.04, rx: 0.058, ry: 0.062 },
        { z:  0.48, cy: -0.045, rx: 0.032, ry: 0.036 }
      ], 12, 'Z'),

      hood: createEllipticalLoft([
        { z: -0.09, cy:  0.02, rx: 0.092, ry: 0.112 },
        { z:  0.02, cy:  0.01, rx: 0.138, ry: 0.158 },
        { z:  0.17, cy: -0.01, rx: 0.106, ry: 0.120 },
        { z:  0.26, cy: -0.02, rx: 0.086, ry: 0.098 }
      ], 14, 'Z'),

      shoulder: createEllipticalLoft([
        { y:  0.06, rx: 0.10,  rz: 0.16,  cz: 0.02 },
        { y: -0.08, rx: 0.125, rz: 0.17,  cz: 0.01 },
        { y: -0.24, rx: 0.105, rz: 0.135, cz: 0.00 },
        { y: -0.40, rx: 0.072, rz: 0.090, cz: 0.00 }
      ], 10, 'Y'),

      forearm: createEllipticalLoft([
        { y:  0.02, rx: 0.074, rz: 0.094, cz: 0.00 },
        { y: -0.10, rx: 0.076, rz: 0.092, cz: 0.00 },
        { y: -0.26, rx: 0.052, rz: 0.064, cz: 0.00 },
        { y: -0.40, rx: 0.042, rz: 0.048, cz: 0.00 }
      ], 10, 'Y'),

      thigh: createEllipticalLoft([
        { y:  0.08, rx: 0.13,  rz: 0.21,  cz: -0.02 },
        { y: -0.10, rx: 0.145, rz: 0.20,  cz: -0.01 },
        { y: -0.28, rx: 0.115, rz: 0.15,  cz:  0.00 },
        { y: -0.42, rx: 0.082, rz: 0.105, cz:  0.00 }
      ], 10, 'Y'),

      gaskin: createEllipticalLoft([
        { y:  0.02, rx: 0.084, rz: 0.108, cz:  0.00 },
        { y: -0.12, rx: 0.078, rz: 0.096, cz: -0.01 },
        { y: -0.28, rx: 0.052, rz: 0.066, cz: -0.01 },
        { y: -0.40, rx: 0.044, rz: 0.054, cz:  0.00 }
      ], 10, 'Y'),

      cannon: createEllipticalLoft([
        { y:  0.01, rx: 0.040, rz: 0.046, cz: 0.00 },
        { y: -0.16, rx: 0.031, rz: 0.036, cz: 0.00 },
        { y: -0.31, rx: 0.036, rz: 0.042, cz: 0.00 }
      ], 8, 'Y'),

      pasternHoof: createEllipticalLoft([
        { y:  0.00, rx: 0.034, rz: 0.038, cz: 0.000 },
        { y: -0.07, rx: 0.032, rz: 0.038, cz: 0.025 },
        { y: -0.13, rx: 0.044, rz: 0.052, cz: 0.035 },
        { y: -0.19, rx: 0.054, rz: 0.064, cz: 0.042 }
      ], 8, 'Y'),

      sock: new THREE.CylinderGeometry(0.039, 0.041, 0.26, 8),
      bandage: new THREE.CylinderGeometry(0.046, 0.044, 0.21, 8),
      ear: new THREE.ConeGeometry(0.030, 0.13, 6),
      eye: new THREE.SphereGeometry(0.022, 8, 8),
      star: new THREE.SphereGeometry(0.026, 8, 8),
      blaze: new THREE.BoxGeometry(0.032, 0.016, 0.30),
      maneStrip: new THREE.BoxGeometry(0.042, 0.42, 0.12),
      blinkerCup: new THREE.SphereGeometry(0.044, 10, 8, 0, Math.PI),
      blinkerStrap: new THREE.BoxGeometry(0.010, 0.014, 0.18),
      shadowRoll: new THREE.CylinderGeometry(0.042, 0.042, 0.165, 12),
      noseBand: new THREE.TorusGeometry(0.084, 0.008, 6, 18),
      tailUpper: tailUpper,
      tailLower: tailLower,
      saddle: new THREE.BoxGeometry(0.42, 0.11, 0.54),
      saddleCloth: new THREE.BoxGeometry(0.546, 0.32, 0.54),
      shadow: shadowGeo
    };

    return _shared;
  }

  function markShared(mesh, castShadow, pickData) {
    mesh.userData.sharedGeo = true;
    if (castShadow) mesh.castShadow = true;
    if (pickData) {
      var ks = Object.keys(pickData);
      for (var i = 0; i < ks.length; i++) mesh.userData[ks[i]] = pickData[ks[i]];
    }
    return mesh;
  }

  function buildHorse(options) {
    var opts = options || {};
    var THREE = global.THREE;
    var geos = getSharedGeos();
    var useStandard = (opts.materialType !== 'lambert');
    var castShadow = !!opts.castShadow;
    var pickData = opts.pickData || null;
    var pickTargets = [];

    var root = new THREE.Group();
    var scaleGroup = new THREE.Group();
    root.add(scaleGroup);
    var bodyGroup = new THREE.Group();
    scaleGroup.add(bodyGroup);

    // 接地ドロップシャドウ（シャドウマップ無効シーン用）
    var dropShadow = markShared(new THREE.Mesh(
      geos.shadow,
      new THREE.MeshBasicMaterial({
        color: 0x050810, transparent: true, opacity: opts.dropShadowOpacity !== undefined ? opts.dropShadowOpacity : 0.34,
        depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1
      })
    ), false, null);
    dropShadow.scale.set(0.68, 1, 1.32);
    dropShadow.position.y = 0.012;
    dropShadow.visible = opts.dropShadow !== false;
    root.add(dropShadow);

    function makeMat(cfg) {
      if (useStandard) return new THREE.MeshStandardMaterial(cfg);
      return new THREE.MeshLambertMaterial({ color: cfg.color, map: cfg.map || null });
    }

    var coatMat = makeMat({ color: 0xffffff, roughness: 0.64, metalness: 0.03 });
    var maneMat = makeMat({ color: 0x1a130e, roughness: 0.84, metalness: 0.02 });
    var hoofMat = makeMat({ color: 0x1e1b18, roughness: 0.55, metalness: 0.08 });
    var whiteMat = makeMat({ color: 0xf4f6f8, roughness: 0.72, metalness: 0.02 });
    var eyeMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
    var leatherMat = makeMat({ color: 0x221712, roughness: 0.58, metalness: 0.05 });
    var bandageMat = makeMat({ color: 0xe2e8f0, roughness: 0.78, metalness: 0.02 });
    var hoodMat = makeMat({ color: 0xffffff, roughness: 0.74, metalness: 0.02 });
    var clothMat = makeMat({ color: 0xffffff, roughness: 0.78, metalness: 0.02 });

    // 1. 胴体
    var torsoMesh = markShared(new THREE.Mesh(geos.torso, coatMat), castShadow, pickData);
    bodyGroup.add(torsoMesh);
    if (pickData) pickTargets.push(torsoMesh);

    // 2. 2段首（+Y基準）＆頭部（+Z基準）
    var lowerNeck = new THREE.Group();
    lowerNeck.position.set(0, 1.39, 0.72);
    bodyGroup.add(lowerNeck);
    var lowerNeckMesh = markShared(new THREE.Mesh(geos.lowerNeck, coatMat), castShadow, pickData);
    lowerNeck.add(lowerNeckMesh);
    if (pickData) pickTargets.push(lowerNeckMesh);

    var maneGroup = new THREE.Group();
    var maneLower = markShared(new THREE.Mesh(geos.maneStrip, maneMat), false, null);
    maneLower.position.set(0, 0.24, -0.17);
    maneGroup.add(maneLower);
    lowerNeck.add(maneGroup);

    var upperNeck = new THREE.Group();
    upperNeck.position.set(0, 0.45, 0);
    lowerNeck.add(upperNeck);
    var upperNeckMesh = markShared(new THREE.Mesh(geos.upperNeck, coatMat), castShadow, null);
    upperNeck.add(upperNeckMesh);

    var maneUpper = markShared(new THREE.Mesh(geos.maneStrip, maneMat), false, null);
    maneUpper.position.set(0, 0.20, -0.13);
    upperNeck.add(maneUpper);

    var head = new THREE.Group();
    head.position.set(0, 0.37, 0);
    upperNeck.add(head);
    var headMesh = markShared(new THREE.Mesh(geos.head, coatMat), castShadow, pickData);
    head.add(headMesh);
    if (pickData) pickTargets.push(headMesh);

    var earL = markShared(new THREE.Mesh(geos.ear, coatMat), false, null);
    earL.position.set(0.072, 0.14, -0.02);
    head.add(earL);
    var earR = markShared(new THREE.Mesh(geos.ear, coatMat), false, null);
    earR.position.set(-0.072, 0.14, -0.02);
    head.add(earR);

    var eyeL = markShared(new THREE.Mesh(geos.eye, eyeMat), false, null);
    eyeL.position.set(0.105, 0.04, 0.07);
    head.add(eyeL);
    var eyeR = markShared(new THREE.Mesh(geos.eye, eyeMat), false, null);
    eyeR.position.set(-0.105, 0.04, 0.07);
    head.add(eyeR);

    // 顔白斑（星 / 流星 / 大流星）
    var starMesh = markShared(new THREE.Mesh(geos.star, whiteMat), false, null);
    starMesh.scale.set(0.9, 0.6, 1.0);
    starMesh.position.set(0, 0.122, 0.08);
    starMesh.visible = false;
    head.add(starMesh);

    var blazeMesh = markShared(new THREE.Mesh(geos.blaze, whiteMat), false, null);
    blazeMesh.position.set(0, 0.075, 0.22);
    blazeMesh.rotation.x = 0.22;
    blazeMesh.visible = false;
    head.add(blazeMesh);

    // 動的手綱アンカー（ハミ環）
    var bitAnchorL = new THREE.Object3D();
    bitAnchorL.position.set(0.082, -0.035, 0.36);
    head.add(bitAnchorL);
    var bitAnchorR = new THREE.Object3D();
    bitAnchorR.position.set(-0.082, -0.035, 0.36);
    head.add(bitAnchorR);

    // 馬具：メンコ（耳カバー＋精密フィット頭巾）
    var menkoGroup = new THREE.Group();
    var hoodMesh = markShared(new THREE.Mesh(geos.hood, hoodMat), false, null);
    menkoGroup.add(hoodMesh);
    var mEarL = markShared(new THREE.Mesh(geos.ear, hoodMat), false, null);
    mEarL.position.set(0.072, 0.144, -0.02);
    mEarL.scale.set(1.12, 1.04, 1.12);
    menkoGroup.add(mEarL);
    var mEarR = markShared(new THREE.Mesh(geos.ear, hoodMat), false, null);
    mEarR.position.set(-0.072, 0.144, -0.02);
    mEarR.scale.set(1.12, 1.04, 1.12);
    menkoGroup.add(mEarR);
    menkoGroup.visible = false;
    head.add(menkoGroup);

    // 馬具：ブリンカー
    var blinkerGroup = new THREE.Group();
    var sides = [1, -1];
    for (var bs = 0; bs < 2; bs++) {
      var sd = sides[bs];
      var cup = markShared(new THREE.Mesh(geos.blinkerCup, leatherMat), false, null);
      cup.position.set(sd * 0.112, 0.04, 0.06);
      cup.rotation.y = sd > 0 ? Math.PI * 0.62 : -Math.PI * 0.62;
      blinkerGroup.add(cup);
      var strap = markShared(new THREE.Mesh(geos.blinkerStrap, leatherMat), false, null);
      strap.position.set(sd * 0.095, 0.00, 0.18);
      blinkerGroup.add(strap);
    }
    blinkerGroup.visible = false;
    head.add(blinkerGroup);

    // 馬具：シャドーロール
    var shadowRollGroup = new THREE.Group();
    var sRoll = markShared(new THREE.Mesh(geos.shadowRoll, whiteMat), false, null);
    sRoll.rotation.z = Math.PI / 2;
    sRoll.position.set(0, 0.068, 0.25);
    shadowRollGroup.add(sRoll);
    var nBand = markShared(new THREE.Mesh(geos.noseBand, leatherMat), false, null);
    nBand.position.set(0, -0.01, 0.24);
    shadowRollGroup.add(nBand);
    shadowRollGroup.visible = false;
    head.add(shadowRollGroup);

    // 3. 2段尻尾
    var tail1 = new THREE.Group();
    tail1.position.set(0, 1.33, -0.96);
    bodyGroup.add(tail1);
    tail1.add(markShared(new THREE.Mesh(geos.tailUpper, maneMat), castShadow, null));
    var tail2 = new THREE.Group();
    tail2.position.set(0, -0.40, 0);
    tail1.add(tail2);
    tail2.add(markShared(new THREE.Mesh(geos.tailLower, maneMat), castShadow, null));

    // 4. 4本脚（接地検算済み：前脚 1.25 - 0.38 - 0.38 - 0.30 - 0.19 = 0.00 / 後脚 1.27 - 0.40 - 0.38 - 0.30 - 0.19 = 0.00）
    var sockMeshes = [];
    var bandageMeshes = [];

    function makeLeg(x, y, z, isHind) {
      var hip = new THREE.Group();
      hip.position.set(x, y, z);
      bodyGroup.add(hip);
      var upper = markShared(new THREE.Mesh(isHind ? geos.thigh : geos.shoulder, coatMat), castShadow, null);
      hip.add(upper);

      var knee = new THREE.Group();
      knee.position.set(0, isHind ? -0.40 : -0.38, 0);
      hip.add(knee);
      var lower = markShared(new THREE.Mesh(isHind ? geos.gaskin : geos.forearm, coatMat), castShadow, null);
      knee.add(lower);

      var fetlock = new THREE.Group();
      fetlock.position.set(0, -0.38, 0);
      knee.add(fetlock);
      var cannon = markShared(new THREE.Mesh(geos.cannon, coatMat), castShadow, null);
      fetlock.add(cannon);

      var sock = markShared(new THREE.Mesh(geos.sock, whiteMat), false, null);
      sock.position.y = -0.17;
      sock.visible = false;
      fetlock.add(sock);
      sockMeshes.push(sock);

      var bandage = markShared(new THREE.Mesh(geos.bandage, bandageMat), false, null);
      bandage.position.y = -0.14;
      bandage.visible = false;
      fetlock.add(bandage);
      bandageMeshes.push(bandage);

      var hoof = markShared(new THREE.Mesh(geos.pasternHoof, hoofMat), castShadow, null);
      hoof.position.y = -0.30;
      fetlock.add(hoof);

      return { hip: hip, knee: knee, fetlock: fetlock, upper: upper, lower: lower };
    }

    var legs = {
      FL: makeLeg( 0.21, 1.25,  0.60, false),
      FR: makeLeg(-0.21, 1.25,  0.60, false),
      HL: makeLeg( 0.22, 1.27, -0.68, true),
      HR: makeLeg(-0.22, 1.27, -0.68, true)
    };

    // 5. レーシング鞍・ゼッケン・動的手綱（厩舎調教／競馬場モードで表示）
    var raceTackGroup = new THREE.Group();
    var clothMesh = markShared(new THREE.Mesh(geos.saddleCloth, clothMat), false, null);
    clothMesh.position.set(0, 1.43, -0.08);
    raceTackGroup.add(clothMesh);

    var saddleMesh = markShared(new THREE.Mesh(geos.saddle, leatherMat), false, null);
    saddleMesh.position.set(0, 1.63, 0.04);
    raceTackGroup.add(saddleMesh);
    raceTackGroup.visible = !!opts.showRaceTack;
    bodyGroup.add(raceTackGroup);

    var reinPtsL = new Float32Array(9);
    var reinPtsR = new Float32Array(9);
    var reinGeoL = new THREE.BufferGeometry();
    reinGeoL.setAttribute('position', new THREE.BufferAttribute(reinPtsL, 3));
    var reinGeoR = new THREE.BufferGeometry();
    reinGeoR.setAttribute('position', new THREE.BufferAttribute(reinPtsR, 3));
    var reinMat = new THREE.LineBasicMaterial({ color: 0x1e1b18 });
    var reinLineL = new THREE.Line(reinGeoL, reinMat);
    var reinLineR = new THREE.Line(reinGeoR, reinMat);
    reinLineL.visible = !!opts.showRaceTack;
    reinLineR.visible = !!opts.showRaceTack;
    bodyGroup.add(reinLineL);
    bodyGroup.add(reinLineR);

    // 初期の自然な立ち姿勢（首が程よく起きている状態）
    lowerNeck.rotation.x = 0.44;
    upperNeck.rotation.x = 0.08;
    head.rotation.x = 0.24;

    return {
      root: root,
      scaleGroup: scaleGroup,
      body: bodyGroup,
      torso: torsoMesh,
      dropShadow: dropShadow,
      coatMat: coatMat,
      maneMat: maneMat,
      hoodMat: hoodMat,
      clothMat: clothMat,
      lowerNeck: lowerNeck,
      upperNeck: upperNeck,
      maneGroup: maneGroup,
      maneUpper: maneUpper,
      head: head,
      ears: [earL, earR],
      starMesh: starMesh,
      blazeMesh: blazeMesh,
      bitAnchorL: bitAnchorL,
      bitAnchorR: bitAnchorR,
      menkoGroup: menkoGroup,
      blinkerGroup: blinkerGroup,
      shadowRollGroup: shadowRollGroup,
      tail1: tail1,
      tail2: tail2,
      legs: legs,
      sockMeshes: sockMeshes,
      bandageMeshes: bandageMeshes,
      raceTackGroup: raceTackGroup,
      reins: {
        lineL: reinLineL,
        lineR: reinLineR,
        geoL: reinGeoL,
        geoR: reinGeoR,
        ptsL: reinPtsL,
        ptsR: reinPtsR
      },
      pickTargets: pickTargets,
      horseData: null
    };
  }

  // 馬データ（毛色・12柄・白斑・ソックス・前後筋肉・馬具・子馬）を3Dリグへ一括適用
  function applyHorseData(rig, h, opts) {
    if (!rig || !h) return;
    var o = opts || {};
    var Coats = global.EquineCoats;
    rig.horseData = h;

    // 1. 毛色＆12プロシージャル柄
    var cid = Coats.resolveCoatId(h.coat);
    var pid = h.pattern || 'solid';
    var cDef = Coats.COATS[cid];
    rig.coatMat.map = Coats.getCoatTexture(cid, pid);
    rig.coatMat.color.setHex(0xffffff);
    if (rig.coatMat.roughness !== undefined) {
      var gloss = clamp(h.gloss !== undefined ? h.gloss : 0.45, 0, 1);
      rig.coatMat.roughness = lerp(0.72, 0.46, gloss);
    }
    rig.coatMat.needsUpdate = true;
    rig.maneMat.color.setHex(cDef.mane);

    // 2. 顔白斑
    var blaze = typeof h.blaze === 'number' ? h.blaze : (h.blaze ? 2 : 0);
    rig.starMesh.visible = (blaze === 1);
    rig.blazeMesh.visible = (blaze >= 2);
    rig.blazeMesh.scale.x = (blaze === 3) ? 1.85 : 1.0;

    // 3. 4脚ソックス
    var socks = Array.isArray(h.socks) ? h.socks : (h.socks ? [1, 1, 1, 1] : [0, 0, 0, 0]);
    for (var i = 0; i < 4; i++) {
      var lvl = socks[i] || 0;
      var sm = rig.sockMeshes[i];
      sm.visible = (lvl > 0);
      sm.scale.y = (lvl === 1) ? 0.56 : 1.0;
      sm.position.y = (lvl === 1) ? -0.22 : -0.17;
    }

    // 4. 馬具（メンコ・ブリンカー・シャドーロール・バンテージ）
    var tack = h.tack || {};
    var showTack = (o.allowTack !== false);
    var menkoTex = showTack ? Coats.getMenkoTexture(tack.menko) : null;
    if (menkoTex) {
      rig.menkoGroup.visible = true;
      rig.hoodMat.map = menkoTex;
      rig.hoodMat.needsUpdate = true;
    } else {
      rig.menkoGroup.visible = false;
    }
    rig.blinkerGroup.visible = showTack && !!tack.blinker;
    rig.shadowRollGroup.visible = showTack && !!tack.shadowRoll;
    for (var b = 0; b < 4; b++) {
      rig.bandageMeshes[b].visible = showTack && !!tack.bandages;
    }

    // ゼッケン設定（レース時）
    if (o.saddleNum !== undefined) {
      rig.clothMat.map = Coats.getSaddleClothTexture(o.saddleNum, o.numBg, o.numFg);
      rig.clothMat.needsUpdate = true;
    }
    if (o.showRaceTack !== undefined) {
      rig.raceTackGroup.visible = !!o.showRaceTack;
      rig.reins.lineL.visible = !!o.showRaceTack;
      rig.reins.lineR.visible = !!o.showRaceTack;
    }

    // 5. 前後脚別の筋肉モーフ＋全体 muscleLevel
    var baseM = lerp(0.90, 1.12, clamp(h.muscleLevel !== undefined ? h.muscleLevel : 0.5, 0, 1));
    var fM = clamp(h.foreMuscle || 1.0, 0.75, 1.45) * baseM;
    var hM = clamp(h.hindMuscle || 1.0, 0.75, 1.45) * baseM;

    rig.legs.FL.upper.scale.set(fM, 1.0, fM);
    rig.legs.FR.upper.scale.set(fM, 1.0, fM);
    rig.legs.FL.lower.scale.set(fM, 1.0, fM);
    rig.legs.FR.lower.scale.set(fM, 1.0, fM);

    rig.legs.HL.upper.scale.set(hM, 1.0, hM);
    rig.legs.HR.upper.scale.set(hM, 1.0, hM);
    rig.legs.HL.lower.scale.set(hM, 1.0, hM);
    rig.legs.HR.lower.scale.set(hM, 1.0, hM);

    var torsoW = 1.0 + ((fM + hM) * 0.5 - 1.0) * 0.28;
    rig.torso.scale.set(torsoW, 1.0, 1.0);

    // 6. 子馬 / スケール切替
    if (o.isFoal) {
      rig.scaleGroup.scale.set(0.60, 0.64, 0.58);
      rig.head.scale.set(1.16, 1.16, 1.14);
      rig.maneGroup.scale.set(0.75, 0.65, 0.75);
      rig.maneUpper.scale.set(0.75, 0.65, 0.75);
      rig.tail1.scale.set(0.76, 0.62, 0.76);
      rig.dropShadow.scale.set(0.45, 1, 0.85);
    } else {
      var sc = o.scale || 1.0;
      rig.scaleGroup.scale.set(sc, sc, sc);
      rig.head.scale.set(1, 1, 1);
      rig.maneGroup.scale.set(1, 1, 1);
      rig.maneUpper.scale.set(1, 1, 1);
      rig.tail1.scale.set(1, 1, 1);
      rig.dropShadow.scale.set(0.68 * sc, 1, 1.32 * sc);
    }
  }

  global.EquineHorseFactory = {
    createEllipticalLoft: createEllipticalLoft,
    buildHorse: buildHorse,
    applyHorseData: applyHorseData
  };
})(window);
