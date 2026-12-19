(function (global) {
  'use strict';

  var _mGeos = null;
  function getMascotGeos() {
    if (_mGeos) return _mGeos;
    var THREE = global.THREE;
    var sh = new THREE.CircleGeometry(1, 20);
    sh.rotateX(-Math.PI / 2);
    _mGeos = {
      sphere: new THREE.SphereGeometry(1, 14, 10),
      cyl: new THREE.CylinderGeometry(1, 1, 1, 12),
      cone: new THREE.ConeGeometry(1, 1, 8),
      box: new THREE.BoxGeometry(1, 1, 1),
      shadow: sh
    };
    return _mGeos;
  }

  function sharedMesh(geo, mat, pickData, pickList) {
    var m = new global.THREE.Mesh(geo, mat);
    m.userData.sharedGeo = true;
    if (pickData) {
      var ks = Object.keys(pickData);
      for (var i = 0; i < ks.length; i++) m.userData[ks[i]] = pickData[ks[i]];
      if (pickList) pickList.push(m);
    }
    return m;
  }

  // ============================================================
  // 牧場犬「コロン」（厩舎の愛らしい造形 × パドックの4脚可動関節）
  // ============================================================
  function buildDog(options) {
    var opts = options || {};
    var THREE = global.THREE;
    var g = getMascotGeos();
    var pickData = opts.pickData || null;
    var pickTargets = [];

    var root = new THREE.Group();
    var body = new THREE.Group();
    root.add(body);

    var sh = sharedMesh(
      g.shadow,
      new THREE.MeshBasicMaterial({ color: 0x050810, transparent: true, opacity: 0.36, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }),
      null, null
    );
    sh.scale.set(0.26, 1, 0.38);
    sh.position.y = 0.01;
    root.add(sh);

    var goldMat = new THREE.MeshStandardMaterial({ color: 0xd69b54, roughness: 0.74, metalness: 0.02 });
    var creamMat = new THREE.MeshStandardMaterial({ color: 0xf4e5cd, roughness: 0.78, metalness: 0.02 });
    var caramelMat = new THREE.MeshStandardMaterial({ color: 0xb87938, roughness: 0.76, metalness: 0.02 });
    var darkMat = new THREE.MeshStandardMaterial({ color: 0x1a1614, roughness: 0.14, metalness: 0.12 });
    var catchMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    var tongueMat = new THREE.MeshStandardMaterial({ color: 0xe5848e, roughness: 0.55 });
    var collarMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45, metalness: 0.15 });
    var tagMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.25, metalness: 0.70 });

    // 胴体（カプセル造形）
    var torso = sharedMesh(g.cyl, goldMat, pickData, pickTargets);
    torso.rotation.x = Math.PI / 2;
    torso.scale.set(0.112, 0.36, 0.118);
    torso.position.set(0, 0.36, 0);
    body.add(torso);

    var chest = sharedMesh(g.sphere, goldMat, pickData, pickTargets);
    chest.scale.set(0.114, 0.116, 0.116);
    chest.position.set(0, 0.36, 0.18);
    body.add(chest);

    var rump = sharedMesh(g.sphere, goldMat, pickData, pickTargets);
    rump.scale.set(0.110, 0.114, 0.116);
    rump.position.set(0, 0.36, -0.18);
    body.add(rump);

    var fluff = sharedMesh(g.sphere, creamMat, null, null);
    fluff.scale.set(0.095, 0.10, 0.092);
    fluff.position.set(0, 0.34, 0.23);
    body.add(fluff);

    // 首・赤い首輪＆金名札
    var neck = sharedMesh(g.cyl, goldMat, null, null);
    neck.scale.set(0.072, 0.17, 0.076);
    neck.position.set(0, 0.46, 0.21);
    neck.rotation.x = 0.50;
    body.add(neck);

    var collar = new THREE.Mesh(new THREE.TorusGeometry(0.084, 0.014, 8, 18), collarMat);
    collar.position.set(0, 0.46, 0.215);
    collar.rotation.x = Math.PI / 2 + 0.50;
    body.add(collar);

    var tag = sharedMesh(g.sphere, tagMat, null, null);
    tag.scale.set(0.018, 0.020, 0.010);
    tag.position.set(0, 0.40, 0.295);
    body.add(tag);

    // 頭部（表情豊かな目・ハイライト・垂れ耳・舌）
    var head = new THREE.Group();
    head.position.set(0, 0.53, 0.26);
    body.add(head);

    var skull = sharedMesh(g.sphere, goldMat, pickData, pickTargets);
    skull.scale.set(0.108, 0.102, 0.112);
    head.add(skull);

    var lr = [1, -1];
    for (var i = 0; i < 2; i++) {
      var s = lr[i];
      var cheek = sharedMesh(g.sphere, creamMat, null, null);
      cheek.scale.set(0.048, 0.042, 0.045);
      cheek.position.set(s * 0.062, -0.024, 0.052);
      head.add(cheek);

      var eye = sharedMesh(g.sphere, darkMat, null, null);
      eye.scale.setScalar(0.017);
      eye.position.set(s * 0.047, 0.022, 0.090);
      head.add(eye);

      var cLight = sharedMesh(g.sphere, catchMat, null, null);
      cLight.scale.setScalar(0.0052);
      cLight.position.set(s * 0.043, 0.028, 0.104);
      head.add(cLight);

      var brow = sharedMesh(g.sphere, creamMat, null, null);
      brow.scale.set(0.014, 0.009, 0.008);
      brow.position.set(s * 0.040, 0.055, 0.086);
      head.add(brow);
    }

    var muzzle = sharedMesh(g.cyl, creamMat, null, null);
    muzzle.rotation.x = Math.PI / 2;
    muzzle.scale.set(0.045, 0.105, 0.042);
    muzzle.position.set(0, -0.024, 0.115);
    head.add(muzzle);

    var muzzleTip = sharedMesh(g.sphere, creamMat, null, null);
    muzzleTip.scale.setScalar(0.042);
    muzzleTip.position.set(0, -0.024, 0.168);
    head.add(muzzleTip);

    var nose = sharedMesh(g.sphere, darkMat, null, null);
    nose.scale.set(0.023, 0.018, 0.019);
    nose.position.set(0, -0.009, 0.178);
    head.add(nose);

    var tongue = sharedMesh(g.sphere, tongueMat, null, null);
    tongue.scale.set(0.014, 0.007, 0.022);
    tongue.position.set(0, -0.052, 0.150);
    tongue.rotation.x = 0.45;
    head.add(tongue);

    function makeEar(side) {
      var ep = new THREE.Group();
      ep.position.set(side * 0.088, 0.048, -0.005);
      ep.rotation.set(0.14, 0, side * 0.28);
      head.add(ep);
      var eM = sharedMesh(g.cyl, caramelMat, null, null);
      eM.scale.set(0.018, 0.095, 0.032);
      eM.position.y = -0.052;
      ep.add(eM);
      var eTip = sharedMesh(g.sphere, caramelMat, null, null);
      eTip.scale.set(0.016, 0.022, 0.028);
      eTip.position.y = -0.098;
      ep.add(eTip);
      return ep;
    }
    var earL = makeEar(1);
    var earR = makeEar(-1);

    // 4本可動脚（hip -> knee -> paw、y=0.00接地：0.32 - 0.15 - 0.15 - 0.02 = 0.00）
    function makeDLeg(lx, lz) {
      var hip = new THREE.Group();
      hip.position.set(lx, 0.32, lz);
      body.add(hip);
      var u = sharedMesh(g.cyl, goldMat, null, null);
      u.scale.set(0.034, 0.16, 0.036);
      u.position.y = -0.08;
      hip.add(u);
      var knee = new THREE.Group();
      knee.position.y = -0.15;
      hip.add(knee);
      var l = sharedMesh(g.cyl, creamMat, null, null);
      l.scale.set(0.027, 0.15, 0.028);
      l.position.y = -0.075;
      knee.add(l);
      var paw = sharedMesh(g.sphere, creamMat, null, null);
      paw.scale.set(0.034, 0.022, 0.042);
      paw.position.set(0, -0.15, 0.012);
      knee.add(paw);
      return { hip: hip, knee: knee };
    }
    var legs = {
      FL: makeDLeg( 0.076,  0.15),
      FR: makeDLeg(-0.076,  0.15),
      HL: makeDLeg( 0.080, -0.15),
      HR: makeDLeg(-0.080, -0.15)
    };

    // ふわふわカールしっぽ
    var tail = new THREE.Group();
    tail.position.set(0, 0.40, -0.26);
    body.add(tail);
    var t1 = sharedMesh(g.cyl, caramelMat, null, null);
    t1.scale.set(0.030, 0.12, 0.030);
    t1.position.set(0, 0.04, -0.045);
    t1.rotation.x = -0.78;
    tail.add(t1);
    var t2 = sharedMesh(g.cyl, goldMat, null, null);
    t2.scale.set(0.032, 0.12, 0.032);
    t2.position.set(0, 0.125, -0.095);
    t2.rotation.x = -0.32;
    tail.add(t2);
    var tTip = sharedMesh(g.sphere, creamMat, null, null);
    tTip.scale.set(0.038, 0.048, 0.038);
    tTip.position.set(0, 0.20, -0.105);
    tail.add(tTip);

    return {
      root: root,
      body: body,
      furMat: goldMat,
      head: head,
      earL: earL,
      earR: earR,
      tongue: tongue,
      tail: tail,
      legs: legs,
      pickTargets: pickTargets
    };
  }

  // ============================================================
  // 黒猫「クロ」（艶黒毛・金色瞳＆縦瞳孔・白ヒゲ・鈴付き赤首輪・3節しっぽ・4脚可動）
  // ============================================================
  function buildCat(options) {
    var opts = options || {};
    var THREE = global.THREE;
    var g = getMascotGeos();
    var pickData = opts.pickData || null;
    var pickTargets = [];

    var root = new THREE.Group();
    var body = new THREE.Group();
    root.add(body);

    var sh = sharedMesh(
      g.shadow,
      new THREE.MeshBasicMaterial({ color: 0x050810, transparent: true, opacity: 0.34, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }),
      null, null
    );
    sh.scale.set(0.22, 1, 0.30);
    sh.position.y = 0.01;
    root.add(sh);

    var furMat = new THREE.MeshStandardMaterial({ color: 0x1a1e28, roughness: 0.54, metalness: 0.06 });
    var innerEarMat = new THREE.MeshStandardMaterial({ color: 0x8f5568, roughness: 0.80 });
    var eyeGoldMat = new THREE.MeshStandardMaterial({ color: 0xf5b727, emissive: 0x3b2400, emissiveIntensity: 0.35, roughness: 0.16 });
    var pupilMat = new THREE.MeshBasicMaterial({ color: 0x050507 });
    var catchMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    var noseMat = new THREE.MeshStandardMaterial({ color: 0x99586a, roughness: 0.65 });
    var whiskerMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
    var collarMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.42 });
    var bellMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.24, metalness: 0.78 });

    // 胴体（細身でしなやか）
    var torso = sharedMesh(g.cyl, furMat, pickData, pickTargets);
    torso.rotation.x = Math.PI / 2;
    torso.scale.set(0.086, 0.34, 0.092);
    torso.position.set(0, 0.28, 0);
    body.add(torso);

    var chest = sharedMesh(g.sphere, furMat, pickData, pickTargets);
    chest.scale.set(0.090, 0.098, 0.104);
    chest.position.set(0, 0.29, 0.17);
    body.add(chest);

    var rump = sharedMesh(g.sphere, furMat, pickData, pickTargets);
    rump.scale.set(0.094, 0.100, 0.108);
    rump.position.set(0, 0.28, -0.17);
    body.add(rump);

    // 赤首輪＆鈴
    var collar = new THREE.Mesh(new THREE.TorusGeometry(0.070, 0.012, 8, 16), collarMat);
    collar.rotation.x = Math.PI * 0.36;
    collar.position.set(0, 0.33, 0.21);
    body.add(collar);

    var bell = sharedMesh(g.sphere, bellMat, null, null);
    bell.scale.setScalar(0.020);
    bell.position.set(0, 0.27, 0.275);
    body.add(bell);

    // 頭部（金色瞳・縦瞳孔・ハイライト・ピンク内耳・白いヒゲ）
    var head = new THREE.Group();
    head.position.set(0, 0.39, 0.24);
    body.add(head);

    var skull = sharedMesh(g.sphere, furMat, pickData, pickTargets);
    skull.scale.set(0.088, 0.078, 0.082);
    head.add(skull);

    var snout = sharedMesh(g.sphere, furMat, null, null);
    snout.scale.set(0.048, 0.034, 0.042);
    snout.position.set(0, -0.020, 0.066);
    head.add(snout);

    var nose = sharedMesh(g.sphere, noseMat, null, null);
    nose.scale.set(0.013, 0.010, 0.010);
    nose.position.set(0, -0.012, 0.102);
    head.add(nose);

    var lr = [1, -1];
    var eyes = [];
    for (var i = 0; i < 2; i++) {
      var s = lr[i];
      var earOut = sharedMesh(g.cone, furMat, null, null);
      earOut.scale.set(0.034, 0.086, 0.030);
      earOut.position.set(s * 0.054, 0.066, 0.004);
      earOut.rotation.z = -s * 0.22;
      head.add(earOut);

      var earIn = sharedMesh(g.cone, innerEarMat, null, null);
      earIn.scale.set(0.018, 0.052, 0.014);
      earIn.position.set(s * 0.054, 0.061, 0.016);
      earIn.rotation.z = -s * 0.22;
      head.add(earIn);

      var eyeGrp = new THREE.Group();
      eyeGrp.position.set(s * 0.036, 0.012, 0.070);
      var eyeMesh = sharedMesh(g.sphere, eyeGoldMat, null, null);
      eyeMesh.scale.set(0.022, 0.020, 0.013);
      eyeGrp.add(eyeMesh);
      var pupil = sharedMesh(g.box, pupilMat, null, null);
      pupil.scale.set(0.006, 0.026, 0.010);
      pupil.position.z = 0.009;
      eyeGrp.add(pupil);
      var cLight = sharedMesh(g.sphere, catchMat, null, null);
      cLight.scale.setScalar(0.0042);
      cLight.position.set(-s * 0.005, 0.006, 0.014);
      eyeGrp.add(cLight);
      head.add(eyeGrp);
      eyes.push(eyeGrp);

      // 白ヒゲ（片側3本）
      for (var wi = -1; wi <= 1; wi++) {
        var wh = sharedMesh(g.box, whiskerMat, null, null);
        wh.scale.set(0.090, 0.003, 0.003);
        wh.position.set(s * 0.066, -0.020 + wi * 0.010, 0.078);
        wh.rotation.z = s * wi * 0.16;
        wh.rotation.y = -s * 0.18;
        head.add(wh);
      }
    }

    // 3節しっぽ（なめらかなS字揺れ対応）
    var tail1 = new THREE.Group();
    tail1.position.set(0, 0.30, -0.25);
    body.add(tail1);
    var ts1 = sharedMesh(g.cyl, furMat, null, null);
    ts1.scale.set(0.018, 0.15, 0.018);
    ts1.position.y = 0.075;
    tail1.add(ts1);

    var tail2 = new THREE.Group();
    tail2.position.y = 0.145;
    tail1.add(tail2);
    var ts2 = sharedMesh(g.cyl, furMat, null, null);
    ts2.scale.set(0.016, 0.14, 0.016);
    ts2.position.y = 0.07;
    tail2.add(ts2);

    var tail3 = new THREE.Group();
    tail3.position.y = 0.135;
    tail2.add(tail3);
    var ts3 = sharedMesh(g.cyl, furMat, null, null);
    ts3.scale.set(0.013, 0.12, 0.013);
    ts3.position.y = 0.06;
    tail3.add(ts3);

    // 4本可動脚（y=0.00接地：0.26 - 0.12 - 0.12 - 0.02 = 0.00）
    function makeCLeg(lx, lz) {
      var hip = new THREE.Group();
      hip.position.set(lx, 0.26, lz);
      body.add(hip);
      var u = sharedMesh(g.cyl, furMat, null, null);
      u.scale.set(0.025, 0.125, 0.026);
      u.position.y = -0.062;
      hip.add(u);
      var knee = new THREE.Group();
      knee.position.y = -0.12;
      hip.add(knee);
      var l = sharedMesh(g.cyl, furMat, null, null);
      l.scale.set(0.019, 0.125, 0.020);
      l.position.y = -0.062;
      knee.add(l);
      var paw = sharedMesh(g.sphere, furMat, null, null);
      paw.scale.set(0.025, 0.018, 0.032);
      paw.position.set(0, -0.122, 0.010);
      knee.add(paw);
      return { hip: hip, knee: knee };
    }
    var legs = {
      FL: makeCLeg( 0.054,  0.14),
      FR: makeCLeg(-0.054,  0.14),
      HL: makeCLeg( 0.056, -0.14),
      HR: makeCLeg(-0.056, -0.14)
    };

    return {
      root: root,
      body: body,
      furMat: furMat,
      eyeGoldMat: eyeGoldMat,
      head: head,
      eyes: eyes,
      tail1: tail1,
      tail2: tail2,
      tail3: tail3,
      legs: legs,
      pickTargets: pickTargets
    };
  }

  // おすわり姿勢ヘルパー（厩舎の帯同マスコット表示用）
  function setCatSittingPose(cat, t) {
    cat.body.position.y = -0.05 + Math.sin(t * 2.0) * 0.003;
    cat.body.rotation.x = -0.44;
    cat.legs.HL.hip.rotation.x = -1.10;
    cat.legs.HL.knee.rotation.x = -1.05;
    cat.legs.HR.hip.rotation.x = -1.10;
    cat.legs.HR.knee.rotation.x = -1.05;
    cat.legs.FL.hip.rotation.x = 0.38;
    cat.legs.FL.knee.rotation.x = 0;
    cat.legs.FR.hip.rotation.x = 0.38;
    cat.legs.FR.knee.rotation.x = 0;
    cat.head.rotation.set(0.42, 0, Math.sin(t * 0.7) * 0.08);
    var sway = Math.sin(t * 1.9);
    cat.tail1.rotation.set(-0.35, 0, sway * 0.18);
    cat.tail2.rotation.set(0.18, 0, sway * 0.24);
    cat.tail3.rotation.set(0.32, 0, sway * 0.28);
  }

  global.EquineMascots = {
    buildDog: buildDog,
    buildCat: buildCat,
    setCatSittingPose: setCatSittingPose
  };
})(window);
