(function (global) {
  'use strict';

  function clamp(v, mn, mx) {
    return v < mn ? mn : (v > mx ? mx : v);
  }

  var SILKS_PRESETS = [
    { body: 0x10b981, sleeve: 0xfacc15, cap: 0x10b981, label: '緑・黄袖', dot: '#10b981' },
    { body: 0xdc2626, sleeve: 0x1e293b, cap: 0xdc2626, label: '赤・黒袖', dot: '#dc2626' },
    { body: 0x2563eb, sleeve: 0xf8fafc, cap: 0x2563eb, label: '青・白袖', dot: '#2563eb' },
    { body: 0xfacc15, sleeve: 0x1e293b, cap: 0xfacc15, label: '黄・黒袖', dot: '#facc15' },
    { body: 0xec4899, sleeve: 0xf8fafc, cap: 0xec4899, label: '桃・白袖', dot: '#ec4899' },
    { body: 0x1e293b, sleeve: 0xf59e0b, cap: 0x1e293b, label: '黒・金袖', dot: '#1e293b' }
  ];

  // 5タイプの騎手フォーム個性
  var RIDER_STYLES = {
    classic: { leanOff:  0.00, seatOff:  0.00, armAmp: 1.00, bobScale: 0.72, hipPump: 0.05 },
    euro:    { leanOff: -0.06, seatOff: -0.04, armAmp: 0.72, bobScale: 0.38, hipPump: 0.03 },
    jpn:     { leanOff:  0.04, seatOff:  0.01, armAmp: 1.28, bobScale: 0.85, hipPump: 0.07 },
    tempo:   { leanOff: -0.02, seatOff: -0.02, armAmp: 0.92, bobScale: 0.55, hipPump: 0.04 },
    power:   { leanOff:  0.10, seatOff: -0.03, armAmp: 1.15, bobScale: 0.80, hipPump: 0.09 }
  };

  function createSystem(scene, horses, maxJockeys) {
    var THREE = global.THREE;
    var Factory = global.EquineHorseFactory;
    var MAX_J = maxJockeys || 18;
    var MAX_LR = MAX_J * 2;
    var count = horses.length;

    // 騎手パーツジオメトリ
    var torsoGeoJ = Factory.createEllipticalLoft([
      { y: 0.00, rx: 0.125, rz: 0.095 },
      { y: 0.14, rx: 0.142, rz: 0.105 },
      { y: 0.30, rx: 0.178, rz: 0.118 },
      { y: 0.42, rx: 0.165, rz: 0.105 },
      { y: 0.45, rx: 0.090, rz: 0.080 }
    ], 12, 'Y');
    var accentGeoJ = new THREE.BoxGeometry(0.32, 0.075, 0.245);
    var collarGeoJ = new THREE.CylinderGeometry(0.082, 0.092, 0.055, 10);
    var pelvisGeoJ = new THREE.SphereGeometry(0.142, 10, 8);
    pelvisGeoJ.scale(1.12, 0.86, 0.96);

    var neckHeadGeoJ = new THREE.SphereGeometry(0.105, 10, 8);
    neckHeadGeoJ.scale(0.92, 1.08, 1.02);
    var helmetGeoJ = new THREE.SphereGeometry(0.124, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.68);
    var visorGeoJ = new THREE.BoxGeometry(0.16, 0.022, 0.11);
    var gogglesGeoJ = new THREE.BoxGeometry(0.185, 0.056, 0.065);

    var capGeoJ = new THREE.SphereGeometry(0.056, 8, 8);
    var kneeCapGeoJ = new THREE.SphereGeometry(0.052, 8, 8);

    // 単位長（+Y基準）四肢ジオメトリ
    var unitLimbUpperArm = new THREE.CylinderGeometry(0.044, 0.054, 1.0, 8);
    unitLimbUpperArm.translate(0, 0.5, 0);
    var unitLimbForearm = new THREE.CylinderGeometry(0.034, 0.044, 1.0, 8);
    unitLimbForearm.translate(0, 0.5, 0);
    var handGeoJ = new THREE.SphereGeometry(0.044, 8, 8);

    var unitThighGeo = new THREE.CylinderGeometry(0.050, 0.064, 1.0, 10);
    unitThighGeo.translate(0, 0.5, 0);
    var unitShinGeo = new THREE.CylinderGeometry(0.036, 0.048, 1.0, 10);
    unitShinGeo.translate(0, 0.5, 0);
    var bootTopGeoJ = new THREE.CylinderGeometry(0.051, 0.049, 0.060, 10);
    var footGeoJ = new THREE.BoxGeometry(0.085, 0.062, 0.195);
    var stirrupGeoJ = new THREE.TorusGeometry(0.058, 0.011, 6, 12);
    var whipGeoJ = new THREE.CylinderGeometry(0.008, 0.014, 0.62, 6);
    whipGeoJ.translate(0, 0.31, 0);

    // マテリアル（setColorAt対象は color: 0xffffff）
    var matWhiteTint = new THREE.MeshLambertMaterial({ color: 0xffffff });
    var matHelmet = new THREE.MeshPhongMaterial({ color: 0xffffff, shininess: 80, specular: 0x666666 });
    var matBreeches = new THREE.MeshLambertMaterial({ color: 0xf8fafc });
    var matSkin = new THREE.MeshLambertMaterial({ color: 0xf1c29b });
    var matBlackLeather = new THREE.MeshPhongMaterial({ color: 0x18181b, shininess: 90, specular: 0x555555 });
    var matGoggles = new THREE.MeshPhongMaterial({ color: 0x0f172a, shininess: 120, specular: 0x94a3b8 });
    var matBootTop = new THREE.MeshLambertMaterial({ color: 0x92400e });
    var matStirrup = new THREE.MeshPhongMaterial({ color: 0xcbd5e1, shininess: 100 });
    var matWhip = new THREE.MeshLambertMaterial({ color: 0x111827 });

    function makeInst(geo, mat, maxC, activeC) {
      var m = new THREE.InstancedMesh(geo, mat, maxC);
      m.count = activeC;
      m.frustumCulled = false;
      scene.add(m);
      return m;
    }

    var inst = {
      torso: makeInst(torsoGeoJ, matWhiteTint, MAX_J, count),
      accent: makeInst(accentGeoJ, matWhiteTint, MAX_J, count),
      collar: makeInst(collarGeoJ, matBreeches, MAX_J, count),
      pelvis: makeInst(pelvisGeoJ, matBreeches, MAX_J, count),
      neckHead: makeInst(neckHeadGeoJ, matSkin, MAX_J, count),
      helmet: makeInst(helmetGeoJ, matHelmet, MAX_J, count),
      visor: makeInst(visorGeoJ, matBlackLeather, MAX_J, count),
      goggles: makeInst(gogglesGeoJ, matGoggles, MAX_J, count),
      shoulderCap: makeInst(capGeoJ, matWhiteTint, MAX_LR, count * 2),
      elbowCap: makeInst(capGeoJ, matWhiteTint, MAX_LR, count * 2),
      kneeCap: makeInst(kneeCapGeoJ, matBreeches, MAX_LR, count * 2),
      upperArm: makeInst(unitLimbUpperArm, matWhiteTint, MAX_LR, count * 2),
      forearm: makeInst(unitLimbForearm, matWhiteTint, MAX_LR, count * 2),
      hand: makeInst(handGeoJ, matBreeches, MAX_LR, count * 2),
      thigh: makeInst(unitThighGeo, matBreeches, MAX_LR, count * 2),
      shin: makeInst(unitShinGeo, matBlackLeather, MAX_LR, count * 2),
      bootTop: makeInst(bootTopGeoJ, matBootTop, MAX_LR, count * 2),
      foot: makeInst(footGeoJ, matBlackLeather, MAX_LR, count * 2),
      stirrup: makeInst(stirrupGeoJ, matStirrup, MAX_LR, count * 2),
      whip: makeInst(whipGeoJ, matWhip, MAX_J, count)
    };

    var tmpCol = new THREE.Color();
    function setSilksColor(idx, pDef) {
      var p = pDef || SILKS_PRESETS[0];
      tmpCol.setHex(p.body);
      inst.torso.setColorAt(idx, tmpCol);
      tmpCol.setHex(p.sleeve);
      inst.accent.setColorAt(idx, tmpCol);
      inst.shoulderCap.setColorAt(idx * 2, tmpCol);
      inst.shoulderCap.setColorAt(idx * 2 + 1, tmpCol);
      inst.elbowCap.setColorAt(idx * 2, tmpCol);
      inst.elbowCap.setColorAt(idx * 2 + 1, tmpCol);
      inst.upperArm.setColorAt(idx * 2, tmpCol);
      inst.upperArm.setColorAt(idx * 2 + 1, tmpCol);
      inst.forearm.setColorAt(idx * 2, tmpCol);
      inst.forearm.setColorAt(idx * 2 + 1, tmpCol);
      tmpCol.setHex(p.cap);
      inst.helmet.setColorAt(idx, tmpCol);

      inst.torso.instanceColor.needsUpdate = true;
      inst.accent.instanceColor.needsUpdate = true;
      inst.shoulderCap.instanceColor.needsUpdate = true;
      inst.elbowCap.instanceColor.needsUpdate = true;
      inst.upperArm.instanceColor.needsUpdate = true;
      inst.forearm.instanceColor.needsUpdate = true;
      inst.helmet.instanceColor.needsUpdate = true;
    }

    for (var cIdx = 0; cIdx < count; cIdx++) {
      var sIdx = (horses[cIdx].jockey && horses[cIdx].jockey.silksIdx) || 0;
      setSilksColor(cIdx, SILKS_PRESETS[sIdx % SILKS_PRESETS.length]);
    }

    // GCゼロ用ワークプール
    var vUp = new THREE.Vector3(0, 1, 0);
    var vOne = new THREE.Vector3(1, 1, 1);
    var mTmp = new THREE.Matrix4();
    var mBody = new THREE.Matrix4();
    var mPelvis = new THREE.Matrix4();
    var mTorso = new THREE.Matrix4();
    var mHead = new THREE.Matrix4();
    var mSub = new THREE.Matrix4();
    var qTmp = new THREE.Quaternion();
    var eTmp = new THREE.Euler(0, 0, 0, 'YXZ');
    var vScale = new THREE.Vector3();

    var vHip = new THREE.Vector3();
    var vAnkle = new THREE.Vector3();
    var vKnee = new THREE.Vector3();
    var vEnd = new THREE.Vector3();
    var vPole = new THREE.Vector3();
    var vShoulder = new THREE.Vector3();
    var vHand = new THREE.Vector3();
    var vElbow = new THREE.Vector3();
    var vDir = new THREE.Vector3();
    var vPerp = new THREE.Vector3();
    var vMid = new THREE.Vector3();
    var vHandLocalL = new THREE.Vector3();
    var vHandLocalR = new THREE.Vector3();
    var vWhipDir = new THREE.Vector3();

    function solve3D2BoneIK(pRoot, pTarget, L1, L2, poleDir, minRatio, maxRatio, outMid, outEnd) {
      vDir.subVectors(pTarget, pRoot);
      var rawDist = vDir.length();
      var minD = (L1 + L2) * minRatio;
      var maxD = (L1 + L2) * maxRatio;
      var d = clamp(rawDist, minD, maxD);
      if (rawDist < 0.0001) vDir.set(0, -1, 0);
      else vDir.divideScalar(rawDist);
      outEnd.copy(pRoot).addScaledVector(vDir, d);

      var x = (L1 * L1 - L2 * L2 + d * d) / (2 * d);
      var h = Math.sqrt(Math.max(0.0001, L1 * L1 - x * x));

      vPerp.copy(poleDir).addScaledVector(vDir, -poleDir.dot(vDir));
      if (vPerp.lengthSq() < 0.0001) vPerp.set(0, 0, 1);
      else vPerp.normalize();
      outMid.copy(pRoot).addScaledVector(vDir, x).addScaledVector(vPerp, h);
    }

    function setLimbMatrix(instMesh, slot, worldMat, a, b) {
      vDir.subVectors(b, a);
      var len = Math.max(0.01, vDir.length());
      vDir.divideScalar(len);
      qTmp.setFromUnitVectors(vUp, vDir);
      vScale.set(1, len, 1);
      mSub.compose(a, qTmp, vScale);
      mTmp.multiplyMatrices(worldMat, mSub);
      instMesh.setMatrixAt(slot, mTmp);
    }

    function setPointMatrix(instMesh, slot, worldMat, pos, rotEuler, scaleVec) {
      if (rotEuler) qTmp.setFromEuler(rotEuler);
      else qTmp.identity();
      mSub.compose(pos, qTmp, scaleVec || vOne);
      mTmp.multiplyMatrices(worldMat, mSub);
      instMesh.setMatrixAt(slot, mTmp);
    }

    function updateJockey(idx, hr, params) {
      var bodyObj = hr.rig ? hr.rig.body : hr.body;
      var reins = hr.rig ? hr.rig.reins : hr.reins;
      bodyObj.updateMatrixWorld(true);
      mBody.copy(bodyObj.matrixWorld);

      // 骨盤
      eTmp.set(0, 0, params.lateralLean, 'YXZ');
      qTmp.setFromEuler(eTmp);
      vMid.set(params.lateralShiftX, params.seatY, params.seatZ);
      mPelvis.compose(vMid, qTmp, vOne);
      mTmp.multiplyMatrices(mBody, mPelvis);
      inst.pelvis.setMatrixAt(idx, mTmp);

      // 上体
      eTmp.set(params.torsoPitch, params.torsoYaw, 0, 'YXZ');
      qTmp.setFromEuler(eTmp);
      vMid.set(0, 0.05, 0);
      mSub.compose(vMid, qTmp, vOne);
      mTorso.multiplyMatrices(mPelvis, mSub);
      mTmp.multiplyMatrices(mBody, mTorso);
      inst.torso.setMatrixAt(idx, mTmp);

      // 胸帯＆白襟
      vMid.set(0, 0.25, 0.005);
      eTmp.set(0, 0, 0.22, 'YXZ');
      qTmp.setFromEuler(eTmp);
      mSub.compose(vMid, qTmp, vOne);
      mTmp.multiplyMatrices(mBody, mTorso).multiply(mSub);
      inst.accent.setMatrixAt(idx, mTmp);

      vMid.set(0, 0.445, 0.01);
      qTmp.identity();
      mSub.compose(vMid, qTmp, vOne);
      mTmp.multiplyMatrices(mBody, mTorso).multiply(mSub);
      inst.collar.setMatrixAt(idx, mTmp);

      // 頭部・ヘルメット・つば・ゴーグル
      eTmp.set(params.headPitch, params.headYaw, params.headRoll, 'YXZ');
      qTmp.setFromEuler(eTmp);
      vMid.set(0, 0.54, 0.03);
      mSub.compose(vMid, qTmp, vOne);
      mHead.multiplyMatrices(mTorso, mSub);
      mTmp.multiplyMatrices(mBody, mHead);
      inst.neckHead.setMatrixAt(idx, mTmp);

      vMid.set(0, 0.025, -0.005);
      qTmp.identity();
      mSub.compose(vMid, qTmp, vOne);
      mTmp.multiplyMatrices(mBody, mHead).multiply(mSub);
      inst.helmet.setMatrixAt(idx, mTmp);

      vMid.set(0, 0.035, 0.11);
      eTmp.set(0.18, 0, 0, 'YXZ');
      qTmp.setFromEuler(eTmp);
      mSub.compose(vMid, qTmp, vOne);
      mTmp.multiplyMatrices(mBody, mHead).multiply(mSub);
      inst.visor.setMatrixAt(idx, mTmp);

      vMid.set(0, 0.005, 0.095);
      qTmp.identity();
      mSub.compose(vMid, qTmp, vOne);
      mTmp.multiplyMatrices(mBody, mHead).multiply(mSub);
      inst.goggles.setMatrixAt(idx, mTmp);

      // 左右の脚＆腕（3D 2ボーンIK）
      for (var sideIdx = 0; sideIdx < 2; sideIdx++) {
        var sgn = (sideIdx === 0) ? 1 : -1;
        var lrSlot = idx * 2 + sideIdx;

        // 脚IK（ゼッケンとのクリアランス保証）
        vHip.set(sgn * 0.165, -0.02, -0.02).applyMatrix4(mPelvis);
        vAnkle.set(sgn * 0.345, params.stirrupY, params.stirrupZ);
        vPole.set(sgn * 0.42, 0.15, 0.88).normalize();
        solve3D2BoneIK(vHip, vAnkle, 0.40, 0.38, vPole, 0.32, 0.96, vKnee, vEnd);
        if (Math.abs(vKnee.x) < 0.335) vKnee.x = sgn * 0.335;

        setLimbMatrix(inst.thigh, lrSlot, mBody, vHip, vKnee);
        setPointMatrix(inst.kneeCap, lrSlot, mBody, vKnee, null, vOne);
        setLimbMatrix(inst.shin, lrSlot, mBody, vKnee, vEnd);

        vMid.lerpVectors(vKnee, vEnd, 0.14);
        vDir.subVectors(vEnd, vKnee).normalize();
        qTmp.setFromUnitVectors(vUp, vDir);
        mSub.compose(vMid, qTmp, vOne);
        mTmp.multiplyMatrices(mBody, mSub);
        inst.bootTop.setMatrixAt(lrSlot, mTmp);

        vMid.copy(vEnd).add(vDir.set(0, -0.025, 0.055));
        eTmp.set(-0.18, sgn * 0.08, 0, 'YXZ');
        setPointMatrix(inst.foot, lrSlot, mBody, vMid, eTmp, vOne);

        vMid.copy(vEnd).add(vDir.set(0, -0.045, 0.03));
        eTmp.set(0, Math.PI * 0.5, 0, 'YXZ');
        setPointMatrix(inst.stirrup, lrSlot, mBody, vMid, eTmp, vOne);

        // 腕IK（最大伸展 0.90 厳守で自然な肘曲げ）
        vShoulder.set(sgn * 0.175, 0.38, 0.02).applyMatrix4(mTorso);
        vHand.copy(sideIdx === 0 ? params.handL : params.handR);
        vPole.set(sgn * 0.35, -0.68, -0.78).normalize();
        solve3D2BoneIK(vShoulder, vHand, 0.28, 0.26, vPole, 0.26, 0.90, vElbow, vEnd);

        setPointMatrix(inst.shoulderCap, lrSlot, mBody, vShoulder, null, vOne);
        setLimbMatrix(inst.upperArm, lrSlot, mBody, vShoulder, vElbow);
        setPointMatrix(inst.elbowCap, lrSlot, mBody, vElbow, null, vOne);
        setLimbMatrix(inst.forearm, lrSlot, mBody, vElbow, vEnd);
        setPointMatrix(inst.hand, lrSlot, mBody, vEnd, null, vOne);

        if (sideIdx === 0) vHandLocalL.copy(vEnd);
        else vHandLocalR.copy(vEnd);
      }

      // ムチ
      var isRightWhip = (hr.jockey.whipHand === 'R');
      vMid.copy(isRightWhip ? vHandLocalR : vHandLocalL);
      vWhipDir.copy(params.whipDir).normalize();
      qTmp.setFromUnitVectors(vUp, vWhipDir);
      mSub.compose(vMid, qTmp, vOne);
      mTmp.multiplyMatrices(mBody, mSub);
      inst.whip.setMatrixAt(idx, mTmp);

      // 貫通ゼロ2セグメント動的手綱
      if (reins && reins.ptsL && reins.ptsR) {
        var midY = 1.79 - params.lowerPitch * 0.18;
        var midZ = 0.88 + params.lowerPitch * 0.16;
        var bitY = 1.93 - params.lowerPitch * 0.36;
        var bitZ = 1.18 + params.lowerPitch * 0.32;

        var pL = reins.ptsL;
        pL[0] = vHandLocalL.x; pL[1] = vHandLocalL.y; pL[2] = vHandLocalL.z;
        pL[3] = 0.22; pL[4] = midY; pL[5] = midZ;
        pL[6] = 0.09; pL[7] = bitY; pL[8] = bitZ;
        reins.geoL.attributes.position.needsUpdate = true;

        var pR = reins.ptsR;
        pR[0] = vHandLocalR.x; pR[1] = vHandLocalR.y; pR[2] = vHandLocalR.z;
        pR[3] = -0.22; pR[4] = midY; pR[5] = midZ;
        pR[6] = -0.09; pR[7] = bitY; pR[8] = bitZ;
        reins.geoR.attributes.position.needsUpdate = true;
      }
    }

    function commit() {
      var ks = Object.keys(inst);
      for (var i = 0; i < ks.length; i++) {
        inst[ks[i]].instanceMatrix.needsUpdate = true;
      }
    }

    return {
      updateJockey: updateJockey,
      commit: commit,
      setSilksColor: setSilksColor
    };
  }

  global.EquineJockeySystem = {
    SILKS_PRESETS: SILKS_PRESETS,
    RIDER_STYLES: RIDER_STYLES,
    create: createSystem
  };
})(window);
