import * as THREE from 'three';

const MAT_CACHE = new Map();

function stdMat(
  color,
  roughness = 0.72,
  metalness = 0.12,
  emissive = 0x000000,
  emissiveIntensity = 0
) {
  const key = `${color}_${roughness}_${metalness}_${emissive}_${emissiveIntensity}`;
  if (!MAT_CACHE.has(key)) {
    MAT_CACHE.set(
      key,
      new THREE.MeshStandardMaterial({
        color,
        roughness,
        metalness,
        emissive,
        emissiveIntensity
      })
    );
  }
  return MAT_CACHE.get(key);
}

function addShadow(mesh, cast = true, receive = true) {
  mesh.castShadow = cast;
  mesh.receiveShadow = receive;
  return mesh;
}

export function lerpAngle(current, target, t) {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * Math.min(1, t);
}

// ============================================================================
// 1. HÉROE 3D ARTICULADO (fallback procedural compacto y morrudo)
// ============================================================================
export function createHeroRig3D() {
  const root = new THREE.Group();
  const body = new THREE.Group();
  // Silueta petiza y morruda coherente con HERO_BODY_PROPORTIONS
  body.scale.set(1.14, 0.9, 1.12);
  root.add(body);

  const skinMat = stdMat(0xf0c298, 0.78, 0.02);
  const darkMat = stdMat(0x2a1e16, 0.85, 0.05);
  const leatherMat = stdMat(0x5c391e, 0.82, 0.08);
  const tunicMat = new THREE.MeshStandardMaterial({ color: 0x2c5d78, roughness: 0.72, metalness: 0.08 });
  const armorMat = new THREE.MeshStandardMaterial({ color: 0xb58242, roughness: 0.34, metalness: 0.7 });
  const cloakMat = new THREE.MeshStandardMaterial({
    color: 0x8f2d24,
    roughness: 0.75,
    metalness: 0.05,
    side: THREE.DoubleSide
  });
  const plumeMat = new THREE.MeshStandardMaterial({ color: 0xcc2929, roughness: 0.65, metalness: 0.05 });
  const bladeMat = new THREE.MeshStandardMaterial({ color: 0xc99342, roughness: 0.24, metalness: 0.85 });

  const makeLeg = (xOff) => {
    const pivot = new THREE.Group();
    pivot.position.set(xOff, 14, 0);
    const thigh = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.0, 9, 8), skinMat));
    thigh.position.y = -4;
    const greave = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.1, 8, 8), armorMat));
    greave.position.y = -10.5;
    const boot = addShadow(new THREE.Mesh(new THREE.BoxGeometry(5.8, 3.2, 7.8), darkMat));
    boot.position.set(0, -13, 1.2);
    pivot.add(thigh, greave, boot);
    return pivot;
  };
  const legL = makeLeg(-4.8);
  const legR = makeLeg(4.8);
  body.add(legL, legR);

  const upper = new THREE.Group();
  upper.position.y = 14;
  body.add(upper);

  const skirt = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(8.8, 10.6, 7.5, 10), leatherMat));
  skirt.position.y = 3;
  upper.add(skirt);

  const torso = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(10.0, 8.6, 15.5, 10), tunicMat));
  torso.position.y = 13;
  const cuirass = addShadow(new THREE.Mesh(new THREE.BoxGeometry(18.2, 14.5, 12.2), armorMat));
  cuirass.position.set(0, 14, 0.6);
  const belt = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(9.5, 9.5, 3.4, 10), darkMat));
  belt.position.y = 6.5;
  upper.add(torso, cuirass, belt);

  const pauldronGeo = new THREE.SphereGeometry(5.6, 10, 8);
  const pauldronL = addShadow(new THREE.Mesh(pauldronGeo, armorMat));
  pauldronL.position.set(-11.4, 19, 0);
  const pauldronR = addShadow(new THREE.Mesh(pauldronGeo, armorMat));
  pauldronR.position.set(11.4, 19, 0);
  upper.add(pauldronL, pauldronR);

  const capePivot = new THREE.Group();
  capePivot.position.set(0, 21, -5.8);
  const capeMesh = addShadow(new THREE.Mesh(new THREE.PlaneGeometry(18, 25, 2, 3), cloakMat));
  capeMesh.position.set(0, -11.5, -1.5);
  capeMesh.rotation.x = 0.24;
  capePivot.add(capeMesh);
  upper.add(capePivot);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 26.2, 0);
  const face = addShadow(new THREE.Mesh(new THREE.SphereGeometry(6.8, 12, 10), skinMat));
  const helmDome = addShadow(
    new THREE.Mesh(new THREE.SphereGeometry(7.7, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.66), armorMat)
  );
  helmDome.position.y = 1.2;
  const cheekL = addShadow(new THREE.Mesh(new THREE.BoxGeometry(2.6, 5.5, 6), armorMat));
  cheekL.position.set(-5.8, -1.2, 2.2);
  const cheekR = addShadow(new THREE.Mesh(new THREE.BoxGeometry(2.6, 5.5, 6), armorMat));
  cheekR.position.set(5.8, -1.2, 2.2);

  const plumePivot = new THREE.Group();
  plumePivot.position.set(0, 8.8, 0);
  const plumeMain = addShadow(new THREE.Mesh(new THREE.BoxGeometry(2.8, 7.2, 15.5), plumeMat));
  plumeMain.position.set(0, 2.1, -2.5);
  const plumeTail = addShadow(new THREE.Mesh(new THREE.BoxGeometry(2.4, 8.5, 4.4), plumeMat));
  plumeTail.position.set(0, -2.4, -9.2);
  plumeTail.rotation.x = 0.35;
  plumePivot.add(plumeMain, plumeTail);
  headGroup.add(face, helmDome, cheekL, cheekR, plumePivot);
  upper.add(headGroup);

  const armL = new THREE.Group();
  armL.position.set(-12.4, 18, 1);
  const shieldRim = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(10.5, 10.5, 2.4, 6), armorMat));
  shieldRim.rotation.z = Math.PI / 2;
  shieldRim.position.set(-2.2, -5, 4);
  const shieldBoss = addShadow(new THREE.Mesh(new THREE.SphereGeometry(3.2, 10, 8), stdMat(0xe5b84b, 0.25, 0.85)));
  shieldBoss.position.set(-3.7, -5, 4);
  armL.add(shieldRim, shieldBoss);
  upper.add(armL);

  const armR = new THREE.Group();
  armR.position.set(12.4, 18, 1);
  const forearm = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(2.8, 2.4, 10, 8), skinMat));
  forearm.position.set(0, -4.5, 2);
  forearm.rotation.x = 0.45;

  // Maza de respaldo en mano derecha
  const weaponGroup = new THREE.Group();
  weaponGroup.position.set(0, -8, 6.5);
  weaponGroup.rotation.x = 0.72;
  const hilt = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.4, 17, 6), darkMat));
  hilt.position.y = 4.5;
  const maceHead = addShadow(new THREE.Mesh(new THREE.DodecahedronGeometry(4.6, 0), bladeMat));
  maceHead.position.y = 14.5;
  weaponGroup.add(hilt, maceHead);
  armR.add(forearm, weaponGroup);
  upper.add(armR);

  const auraMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  const auraRing = new THREE.Mesh(new THREE.RingGeometry(15, 21, 24), auraMat);
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 1.2;
  root.add(auraRing);

  let rotY = 0;

  return {
    isGLB: false,
    root,
    parts: { body, upper, legL, legR, armL, armR, capePivot, plumePivot, weaponGroup, auraRing, auraMat },
    updateStyle(stats) {
      const armor = stats.armor || {};
      const weapon = stats.weapon || {};
      const tier = armor.tier || 1;
      tunicMat.color.set(armor.tunicColor || '#2c5d78');
      cloakMat.color.set(armor.cloakColor || '#8f2d24');
      armorMat.color.set(tier >= 4 ? '#38bdf8' : tier >= 3 ? '#e5be75' : '#b58242');
      plumeMat.color.set(tier >= 4 ? '#facc15' : '#cc2929');
      bladeMat.color.set(weapon.bladeColor || '#b98345');
      bladeMat.emissive.set(weapon.tier >= 4 ? '#38bdf8' : '#000000');
      bladeMat.emissiveIntensity = weapon.tier >= 4 ? 0.55 : 0;
      const showAura = tier >= 4 || (weapon.tier || 1) >= 4;
      auraMat.opacity = showAura ? 0.42 : 0;
    },
    animate(p, timeSec, dt) {
      const targetRot = Math.PI / 2 - (p.angle ?? Math.PI / 2);
      rotY = lerpAngle(rotY, targetRot, dt * 14);
      root.position.set(p.x, 0, p.y);
      root.rotation.y = rotY;

      const hurt = p.hitFlash > 0;
      armorMat.emissive.setHex(hurt ? 0xff4433 : 0x000000);
      armorMat.emissiveIntensity = hurt ? 0.85 : 0;

      const stride = p.moving ? Math.sin(p.walkCycle * 11) : 0;
      const bob = p.moving ? Math.abs(stride) * 2.6 : 0;
      body.position.y = bob;
      legL.rotation.x = stride * 0.65;
      legR.rotation.x = -stride * 0.65;
      capePivot.rotation.x = p.moving
        ? 0.45 + Math.sin(timeSec * 5 + p.walkCycle * 6) * 0.14
        : 0.12;
      plumePivot.rotation.x = p.moving
        ? Math.sin(timeSec * 4.5 + p.walkCycle * 5) * 0.08
        : 0;

      if (p.swingTimer > 0) {
        if (p.swingType === 'whirlwind') {
          upper.rotation.y = timeSec * 22;
          armR.rotation.x = -1.2;
          armR.rotation.z = -0.8;
        } else {
          const prog = 1 - Math.min(1, p.swingTimer / (p.swingDuration || 0.64));
          const slash = Math.sin(prog * Math.PI);
          upper.rotation.y = -0.55 + prog * 1.1;
          armR.rotation.x = -1.6 + prog * 2.6;
          armR.rotation.z = -0.3;
          body.position.z = slash * 6.5;
        }
      } else {
        upper.rotation.y = 0;
        body.position.z = 0;
        armR.rotation.x = -stride * 0.32;
        armR.rotation.z = 0;
        armL.rotation.x = stride * 0.24;
      }

      if (auraMat.opacity > 0.01) {
        auraRing.rotation.z = timeSec * 1.4;
      }
    }
  };
}

// ============================================================================
// 2. ENEMIGOS 3D ARTICULADOS + FALLBACKS PROPIOS DE MONSTRUOS FINALES
// ============================================================================
function buildEnemyWeaponMesh(weaponSpec, def) {
  const g = new THREE.Group();
  const kind = weaponSpec?.kind || 'spear';
  const metalColor = weaponSpec?.color || 0xb88635;
  const metalMat = stdMat(metalColor, 0.34, 0.72);
  const woodMat = stdMat(0x5c3419, 0.86, 0.05);

  if (kind === 'bow') {
    const arc = addShadow(
      new THREE.Mesh(
        new THREE.TorusGeometry(11, 1.15, 6, 14, Math.PI * 1.1),
        stdMat(metalColor, 0.78, 0.08)
      )
    );
    arc.rotation.z = -Math.PI * 0.55;
    arc.rotation.y = Math.PI / 2;
    arc.position.set(0, 2, 7);
    const str = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 21, 4), stdMat(0xe5dec9, 0.9, 0));
    str.position.set(0, 2, 4.5);
    g.add(arc, str);
  } else if (kind === 'staff') {
    const shaft = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.3, 42, 6), woodMat));
    shaft.position.set(0, 4, 5);
    shaft.rotation.x = 0.28;
    const orbColor = def?.projectileColor || '#f97316';
    const orbMat = new THREE.MeshStandardMaterial({
      color: orbColor,
      emissive: orbColor,
      emissiveIntensity: 1.5,
      roughness: 0.2
    });
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(3.6, 0), orbMat);
    orb.position.set(0, 24, 10.5);
    const crown = new THREE.Mesh(new THREE.TorusGeometry(3.8, 0.65, 6, 10), stdMat(0xc99342, 0.35, 0.72));
    crown.position.copy(orb.position);
    g.add(shaft, orb, crown);
  } else if (kind === 'mace') {
    const haft = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.3, 25, 6), woodMat));
    haft.position.set(0, 4, 6);
    haft.rotation.x = 0.72;
    const head = addShadow(new THREE.Mesh(new THREE.DodecahedronGeometry(4.5, 0), metalMat));
    head.position.set(0, 12.5, 14);
    g.add(haft, head);
  } else if (kind === 'sword') {
    const hilt = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.1, 8, 6), woodMat));
    hilt.rotation.x = 0.75;
    hilt.position.set(0, 0, 5);
    const guard = addShadow(new THREE.Mesh(new THREE.BoxGeometry(7.5, 1.8, 2.2), stdMat(0xc49245, 0.35, 0.7)));
    guard.position.set(0, 3, 7.5);
    const blade = addShadow(new THREE.Mesh(new THREE.BoxGeometry(1.4, 21, 3.2), metalMat));
    blade.rotation.x = 0.75;
    blade.position.set(0, 10, 14.5);
    g.add(hilt, guard, blade);
  } else {
    const shaft = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.15, 44, 6), woodMat));
    shaft.rotation.x = 0.65;
    shaft.position.set(0, 4, 8);
    const tip = addShadow(new THREE.Mesh(new THREE.ConeGeometry(2.2, 8.5, 4), metalMat));
    tip.rotation.x = 0.65;
    tip.position.set(0, 21, 22);
    g.add(shaft, tip);
  }
  return g;
}

function buildEnemyShieldMesh(shieldSpec) {
  const g = new THREE.Group();
  const isWood = shieldSpec?.kind === 'wood';
  const mainMat = stdMat(shieldSpec?.color || 0xb88337, isWood ? 0.78 : 0.36, isWood ? 0.14 : 0.68);
  const rimMat = stdMat(isWood ? 0x64748b : 0xd9b36c, 0.32, 0.76);
  const disc = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(9.4, 9.4, 2.1, 14), mainMat));
  disc.rotation.z = Math.PI / 2;
  const boss = addShadow(new THREE.Mesh(new THREE.SphereGeometry(2.8, 8, 8), rimMat));
  boss.position.x = -1.3;
  g.add(disc, boss);
  return g;
}

export function createEnemyRig3D(type, def, en = null) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const realType = en?.type || type;
  const scaleFactor = en?.scale || def?.scale || 1.0;
  body.scale.setScalar(scaleFactor);

  const flashMats = [];
  const makeMat = (color, roughness = 0.72, metalness = 0.15, emissive = 0x000000, emInt = 0) => {
    const m = new THREE.MeshStandardMaterial({
      color,
      roughness,
      metalness,
      emissive,
      emissiveIntensity: emInt
    });
    flashMats.push({ mat: m, baseEmissive: emissive, baseInt: emInt });
    return m;
  };

  let limbL = null;
  let limbR = null;
  let armL = null;
  let armR = null;
  let coreMat = null;
  const loadout = en?.loadout || null;
  const isDualSlam =
    realType === 'obsidian_golem' ||
    realType === 'boss_obsidian_titan' ||
    realType === 'boss_cyclops';

  if (realType === 'boss_minotaur') {
    // JEFE 1: Minotauro de la Llanura (fallback procedural hasta subir boss_minotaur.glb)
    const hideMat = makeMat(def.colors?.body || 0x6e3a26, 0.82, 0.05);
    const furMat = makeMat(def.colors?.fur || 0x2d160e, 0.92, 0.02);
    const armorMat = makeMat(def.colors?.armor || 0xc28b3e, 0.34, 0.74);
    const hornMat = stdMat(0xf0e4cc, 0.45, 0.08);
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xef4444,
      emissiveIntensity: 1.6
    });
    coreMat = eyeMat;

    const makeHoofLeg = (xOff) => {
      const grp = new THREE.Group();
      grp.position.set(xOff, 17, 0);
      const upper = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(4.8, 3.6, 12, 8), furMat));
      upper.position.y = -6;
      const hoof = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(3.4, 4.2, 6, 8), stdMat(0x1f1410, 0.85, 0.1)));
      hoof.position.y = -14;
      grp.add(upper, hoof);
      return grp;
    };
    limbL = makeHoofLeg(-6.2);
    limbR = makeHoofLeg(6.2);

    const torso = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(12.5, 9.2, 22, 10), hideMat));
    torso.position.y = 27;
    const chestPlate = addShadow(new THREE.Mesh(new THREE.BoxGeometry(20, 14, 13.5), armorMat));
    chestPlate.position.set(0, 29, 1);
    const belt = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(10.5, 10.5, 4, 10), armorMat));
    belt.position.y = 18;

    // Cabeza bovina + hocico + cuernos curvos masivos
    const head = addShadow(new THREE.Mesh(new THREE.BoxGeometry(11.5, 10.5, 12.5), hideMat));
    head.position.set(0, 42, 3.5);
    const snout = addShadow(new THREE.Mesh(new THREE.BoxGeometry(8.2, 6.2, 7.5), furMat));
    snout.position.set(0, 39.5, 10.5);
    const noseRing = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.55, 6, 12), stdMat(0xf5c85b, 0.28, 0.86));
    noseRing.position.set(0, 37.5, 14.2);
    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.4, 1.2), eyeMat);
    eyeL.position.set(-3.4, 43.2, 9.6);
    const eyeR = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.4, 1.2), eyeMat);
    eyeR.position.set(3.4, 43.2, 9.6);

    const hornL = addShadow(new THREE.Mesh(new THREE.TorusGeometry(8.2, 2.2, 7, 12, Math.PI * 1.15), hornMat));
    hornL.position.set(-9.5, 46, 2);
    hornL.rotation.set(0.2, 0.3, 0.55);
    const hornR = addShadow(new THREE.Mesh(new THREE.TorusGeometry(8.2, 2.2, 7, 12, Math.PI * 1.15), hornMat));
    hornR.position.set(9.5, 46, 2);
    hornR.rotation.set(0.2, Math.PI - 0.3, 0.55);

    armL = new THREE.Group();
    armL.position.set(-15, 34, 1);
    const pauldronL = addShadow(new THREE.Mesh(new THREE.SphereGeometry(6.8, 9, 8), armorMat));
    const leftArm = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(3.8, 3.2, 17, 8), hideMat));
    leftArm.position.y = -10;
    armL.add(pauldronL, leftArm);

    armR = new THREE.Group();
    armR.position.set(15, 34, 1);
    const pauldronR = addShadow(new THREE.Mesh(new THREE.SphereGeometry(6.8, 9, 8), armorMat));
    const rightArm = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(3.8, 3.2, 17, 8), hideMat));
    rightArm.position.y = -10;
    const bossMace = buildEnemyWeaponMesh({ kind: 'mace', color: 0xc99342 }, def);
    bossMace.position.set(0, -14, 2);
    bossMace.scale.setScalar(1.32);
    armR.add(pauldronR, rightArm, bossMace);

    body.add(
      limbL,
      limbR,
      torso,
      chestPlate,
      belt,
      head,
      snout,
      noseRing,
      eyeL,
      eyeR,
      hornL,
      hornR,
      armL,
      armR
    );
  } else if (realType === 'boss_cyclops') {
    // JEFE 2: Cíclope de la Forja (fallback procedural hasta subir boss_cyclops.glb)
    const skinMat = makeMat(0xa88b6c, 0.8, 0.06);
    const ironMat = makeMat(0x475569, 0.38, 0.78);
    const trimMat = stdMat(0xd97706, 0.34, 0.72);
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xf97316,
      emissiveIntensity: 1.85,
      roughness: 0.2
    });
    coreMat = eyeMat;

    const makePillarLeg = (xOff) => {
      const grp = new THREE.Group();
      grp.position.set(xOff, 18, 0);
      const leg = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(5.6, 4.8, 18, 8), skinMat));
      leg.position.y = -9;
      const greave = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(5.8, 5.2, 9, 8), ironMat));
      greave.position.y = -13;
      grp.add(leg, greave);
      return grp;
    };
    limbL = makePillarLeg(-7.2);
    limbR = makePillarLeg(7.2);

    const torso = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(14, 11.2, 24, 10), skinMat));
    torso.position.y = 30;
    const apron = addShadow(new THREE.Mesh(new THREE.BoxGeometry(20, 20, 14), ironMat));
    apron.position.set(0, 27, 2);
    const forgeStrap = addShadow(new THREE.Mesh(new THREE.BoxGeometry(22, 4.2, 15), trimMat));
    forgeStrap.position.set(0, 35, 1.5);
    forgeStrap.rotation.z = 0.28;

    const head = addShadow(new THREE.Mesh(new THREE.SphereGeometry(8.5, 10, 10), skinMat));
    head.position.set(0, 48, 1.5);
    const brow = addShadow(new THREE.Mesh(new THREE.BoxGeometry(11, 3.2, 6), ironMat));
    brow.position.set(0, 52.5, 4.5);
    // Único ojo central ardiente
    const eyeSocket = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.85, 6, 12), trimMat);
    eyeSocket.position.set(0, 48.5, 9.2);
    const singleEye = new THREE.Mesh(new THREE.SphereGeometry(3.0, 10, 10), eyeMat);
    singleEye.position.set(0, 48.5, 8.8);

    armL = new THREE.Group();
    armL.position.set(-18, 38, 0);
    const shL = addShadow(new THREE.Mesh(new THREE.DodecahedronGeometry(7.2, 0), ironMat));
    const faL = addShadow(new THREE.Mesh(new THREE.BoxGeometry(7.6, 20, 8), skinMat));
    faL.position.y = -12;
    armL.add(shL, faL);

    armR = new THREE.Group();
    armR.position.set(18, 38, 0);
    const shR = addShadow(new THREE.Mesh(new THREE.DodecahedronGeometry(7.2, 0), ironMat));
    const faR = addShadow(new THREE.Mesh(new THREE.BoxGeometry(7.6, 20, 8), skinMat));
    faR.position.y = -12;
    // Martillo de fragua colosal
    const handle = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.8, 32, 7), stdMat(0x523117, 0.86, 0.05)));
    handle.position.set(0, -18, 10);
    handle.rotation.x = 0.85;
    const headH = addShadow(new THREE.Mesh(new THREE.BoxGeometry(11, 10, 17), ironMat));
    headH.position.set(0, -12, 22);
    const glowBand = new THREE.Mesh(new THREE.BoxGeometry(11.6, 10.6, 4), eyeMat);
    glowBand.position.set(0, -12, 22);
    armR.add(shR, faR, handle, headH, glowBand);

    body.add(limbL, limbR, torso, apron, forgeStrap, head, brow, eyeSocket, singleEye, armL, armR);
  } else if (realType === 'obsidian_golem' || realType === 'boss_obsidian_titan') {
    const isTitan = realType === 'boss_obsidian_titan';
    const rockMat = makeMat(def.colors?.rock || 0x242029, 0.84, 0.28);
    const hiMat = makeMat(def.colors?.highlight || 0x4d4559, 0.68, 0.4);
    const lavaColor = isTitan ? 0xff5500 : 0xf97316;
    const lavaMat = new THREE.MeshStandardMaterial({
      color: lavaColor,
      emissive: lavaColor,
      emissiveIntensity: isTitan ? 1.9 : 1.5,
      roughness: 0.25
    });
    coreMat = lavaMat;

    limbL = new THREE.Group();
    limbL.position.set(-11, 18, 0);
    const lMesh = addShadow(new THREE.Mesh(new THREE.BoxGeometry(10, 18, 11), rockMat));
    lMesh.position.y = -9;
    limbL.add(lMesh);

    limbR = new THREE.Group();
    limbR.position.set(11, 18, 0);
    const rMesh = addShadow(new THREE.Mesh(new THREE.BoxGeometry(10, 18, 11), rockMat));
    rMesh.position.y = -9;
    limbR.add(rMesh);

    const torso = addShadow(new THREE.Mesh(new THREE.DodecahedronGeometry(19, 0), rockMat));
    torso.scale.set(1.15, 1.25, 0.88);
    torso.position.y = 36;
    const chestPlate = addShadow(new THREE.Mesh(new THREE.BoxGeometry(22, 16, 16), hiMat));
    chestPlate.position.set(0, 41, 2);
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(isTitan ? 8.6 : 7.2, 0), lavaMat);
    core.position.set(0, 36, 12.5);

    const head = addShadow(new THREE.Mesh(new THREE.BoxGeometry(14, 11, 12), rockMat));
    head.position.set(0, 56, 2);
    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.2, 1.5), lavaMat);
    eyeL.position.set(-3.4, 56.5, 8);
    const eyeR = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.2, 1.5), lavaMat);
    eyeR.position.set(3.4, 56.5, 8);

    const hornGeo = new THREE.ConeGeometry(isTitan ? 3.2 : 2.6, isTitan ? 14 : 10, 5);
    const hornL = addShadow(new THREE.Mesh(hornGeo, hiMat));
    hornL.position.set(-7.5, 62, 1);
    hornL.rotation.z = 0.45;
    const hornR = addShadow(new THREE.Mesh(hornGeo, hiMat));
    hornR.position.set(7.5, 62, 1);
    hornR.rotation.z = -0.45;

    if (isTitan) {
      const crownSpike = addShadow(new THREE.Mesh(new THREE.ConeGeometry(3.0, 14, 5), lavaMat));
      crownSpike.position.set(0, 67, 1);
      body.add(crownSpike);
    }

    const makeArm = (xOff) => {
      const a = new THREE.Group();
      a.position.set(xOff, 46, 0);
      const shoulder = addShadow(new THREE.Mesh(new THREE.DodecahedronGeometry(8.5, 0), hiMat));
      const forearm = addShadow(new THREE.Mesh(new THREE.BoxGeometry(10.5, 22, 11), rockMat));
      forearm.position.y = -15;
      const fistGlow = new THREE.Mesh(new THREE.BoxGeometry(9.2, 4.8, 9.5), lavaMat);
      fistGlow.position.y = -24;
      a.add(shoulder, forearm, fistGlow);
      return a;
    };
    armL = makeArm(-24);
    armR = makeArm(24);
    body.add(limbL, limbR, torso, chestPlate, core, head, eyeL, eyeR, hornL, hornR, armL, armR);
  } else if (type.startsWith('skeleton')) {
    const boneMat = makeMat(def.colors?.bone || 0xeae2ce, 0.68, 0.05);
    const armorColor = loadout?.armor?.color || def.colors?.shield || 0xb88337;
    const armorMat = makeMat(
      armorColor,
      loadout?.armor?.kind === 'leather' ? 0.78 : 0.36,
      loadout?.armor?.kind === 'leather' ? 0.14 : 0.68
    );
    const soulColor = def.colors?.soul || '#38bdf8';
    const soulMat = new THREE.MeshStandardMaterial({
      color: soulColor,
      emissive: soulColor,
      emissiveIntensity: 1.6
    });
    coreMat = soulMat;

    limbL = new THREE.Group();
    limbL.position.set(-4.2, 13, 0);
    const lBone = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.5, 13, 6), boneMat));
    lBone.position.y = -6.5;
    limbL.add(lBone);

    limbR = new THREE.Group();
    limbR.position.set(4.2, 13, 0);
    const rBone = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.5, 13, 6), boneMat));
    rBone.position.y = -6.5;
    limbR.add(rBone);

    const ribs = addShadow(
      new THREE.Mesh(new THREE.CylinderGeometry(7.2, 5.5, 15, 8), makeMat(0x2d2620, 0.85, 0.1))
    );
    ribs.position.y = 22;
    const chestArmor = addShadow(new THREE.Mesh(new THREE.BoxGeometry(13.5, 11.5, 8.8), armorMat));
    chestArmor.position.set(0, 23, 0.6);
    const soul = new THREE.Mesh(new THREE.SphereGeometry(3.4, 8, 8), soulMat);
    soul.position.set(0, 23, 4.8);

    const skull = addShadow(new THREE.Mesh(new THREE.SphereGeometry(6.4, 10, 10), boneMat));
    skull.position.y = 35;
    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.6, 1.2), soulMat);
    eyeL.position.set(-2.2, 35, 6);
    const eyeR = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.6, 1.2), soulMat);
    eyeR.position.set(2.2, 35, 6);

    if (type === 'skeleton_necromancer') {
      const hood = addShadow(new THREE.Mesh(new THREE.ConeGeometry(8.6, 13, 8), armorMat));
      hood.position.set(0, 41, -0.5);
      const cloak = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(7.5, 11, 24, 9), armorMat));
      cloak.position.set(0, 16, -1.5);
      body.add(hood, cloak);
    } else {
      const helm = addShadow(
        new THREE.Mesh(
          new THREE.SphereGeometry(7.1, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62),
          armorMat
        )
      );
      helm.position.y = 36;
      const crest = addShadow(
        new THREE.Mesh(
          new THREE.BoxGeometry(2.4, 6.5, 12),
          makeMat(en?.isHeroElite ? 0xf5c85b : (def.colors?.crest || 0xa8221e))
        )
      );
      crest.position.set(0, 44, -1.5);
      body.add(helm, crest);
    }

    armL = new THREE.Group();
    armL.position.set(-10, 25, 2);
    if (loadout?.shield) {
      armL.add(buildEnemyShieldMesh(loadout.shield));
    } else {
      const lArmBone = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.2, 11, 6), boneMat));
      lArmBone.position.y = -4;
      armL.add(lArmBone);
    }

    armR = new THREE.Group();
    armR.position.set(10, 25, 2);
    armR.add(buildEnemyWeaponMesh(loadout?.weapon || { kind: 'spear', color: 0x94a3b8 }, def));

    body.add(limbL, limbR, ribs, chestArmor, soul, skull, eyeL, eyeR, armL, armR);
  } else if (type.startsWith('satyr')) {
    const skinMat = makeMat(def.colors?.body || 0x8a543b, 0.76, 0.05);
    const furMat = makeMat(def.colors?.fur || 0x46281a, 0.9, 0.02);
    const hornMat = stdMat(0xdfd2ba, 0.65, 0.08);
    const armorColor = loadout?.armor?.color || def.colors?.armor || 0xc28b3e;
    const isMetalArmor = loadout?.armor?.kind === 'bronze' || loadout?.armor?.kind === 'iron';
    const armorMat = makeMat(
      armorColor,
      isMetalArmor ? 0.38 : 0.78,
      isMetalArmor ? 0.65 : 0.14
    );

    limbL = new THREE.Group();
    limbL.position.set(-4.6, 14, 0);
    const fl = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(3.2, 2.2, 14, 7), furMat));
    fl.position.y = -7;
    limbL.add(fl);

    limbR = new THREE.Group();
    limbR.position.set(4.6, 14, 0);
    const fr = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(3.2, 2.2, 14, 7), furMat));
    fr.position.y = -7;
    limbR.add(fr);

    const torso = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(8.5, 6.8, 16, 9), skinMat));
    torso.position.y = 22;
    const vest = addShadow(new THREE.Mesh(new THREE.BoxGeometry(14.5, 11, 9.6), armorMat));
    vest.position.set(0, 23, 0.4);
    const pauldron = addShadow(new THREE.Mesh(new THREE.SphereGeometry(5, 8, 8), armorMat));
    pauldron.position.set(-9.5, 27, 0);

    const head = addShadow(new THREE.Mesh(new THREE.SphereGeometry(6.8, 10, 10), skinMat));
    head.position.y = 35;

    if (en?.isHeroElite) {
      const pauldronR = addShadow(
        new THREE.Mesh(new THREE.SphereGeometry(5.2, 8, 8), stdMat(0xd4a246, 0.32, 0.78))
      );
      pauldronR.position.set(9.5, 27, 0);
      body.add(pauldronR);
    }

    const hornL = addShadow(
      new THREE.Mesh(new THREE.TorusGeometry(4.4, 1.5, 6, 10, Math.PI * 1.2), hornMat)
    );
    hornL.position.set(-6.5, 40, 0);
    hornL.rotation.z = 0.5;
    const hornR = addShadow(
      new THREE.Mesh(new THREE.TorusGeometry(4.4, 1.5, 6, 10, Math.PI * 1.2), hornMat)
    );
    hornR.position.set(6.5, 40, 0);
    hornR.rotation.y = Math.PI;
    hornR.rotation.z = 0.5;

    armL = new THREE.Group();
    armL.position.set(-10, 25, 2);
    if (loadout?.shield) {
      armL.add(buildEnemyShieldMesh(loadout.shield));
    }

    armR = new THREE.Group();
    armR.position.set(10, 25, 2);
    armR.add(buildEnemyWeaponMesh(loadout?.weapon || { kind: 'spear', color: 0xb88635 }, def));

    body.add(limbL, limbR, torso, vest, pauldron, head, hornL, hornR, armL, armR);
  } else {
    const bodyMat = makeMat(def.colors?.body || 0x63422e, 0.86, 0.04);
    const maneMat = makeMat(def.colors?.mane || 0x2b1a12, 0.92, 0.02);
    const tuskMat = stdMat(0xf7eedb, 0.45, 0.05);

    const hull = addShadow(new THREE.Mesh(new THREE.SphereGeometry(12, 12, 10), bodyMat));
    hull.scale.set(0.95, 0.85, 1.42);
    hull.position.y = 13;
    const mane = addShadow(new THREE.Mesh(new THREE.BoxGeometry(5, 6, 20), maneMat));
    mane.position.set(0, 21.5, -1);
    const snout = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(4.5, 5.5, 7, 8), bodyMat));
    snout.rotation.x = Math.PI / 2;
    snout.position.set(0, 11.5, 17.5);

    const tuskGeo = new THREE.ConeGeometry(1.4, 7.5, 6);
    const tuskL = addShadow(new THREE.Mesh(tuskGeo, tuskMat));
    tuskL.position.set(-4.5, 12.5, 19.5);
    tuskL.rotation.set(0.45, 0, 0.45);
    const tuskR = addShadow(new THREE.Mesh(tuskGeo, tuskMat));
    tuskR.position.set(4.5, 12.5, 19.5);
    tuskR.rotation.set(0.45, 0, -0.45);

    limbL = new THREE.Group();
    limbR = new THREE.Group();
    for (const [lx, lz, grp] of [
      [-6, 9, limbL],
      [6, -9, limbL],
      [6, 9, limbR],
      [-6, -9, limbR]
    ]) {
      const leg = addShadow(new THREE.Mesh(new THREE.BoxGeometry(3.8, 9, 4.2), maneMat));
      leg.position.set(lx, 4.5, lz);
      grp.add(leg);
    }

    body.add(hull, mane, snout, tuskL, tuskR, limbL, limbR);
  }

  let rotY = 0;

  return {
    isGLB: false,
    root,
    animate(enInst, timeSec, dt) {
      if (enInst.dead && enInst.deathAnim <= 0) {
        root.visible = false;
        return;
      }
      root.visible = true;

      const targetRot = Math.PI / 2 - (enInst.angle ?? Math.PI / 2);
      if (!enInst.dead) {
        rotY = lerpAngle(rotY, targetRot, dt * 10);
      }
      root.position.set(enInst.x, enInst.dead ? (enInst.deathZ || 0) : 0, enInst.y);
      root.rotation.y = rotY;

      const flash = enInst.hitFlash > 0;
      for (let i = 0; i < flashMats.length; i++) {
        const fm = flashMats[i];
        fm.mat.emissive.setHex(flash ? 0xffffff : fm.baseEmissive);
        fm.mat.emissiveIntensity = flash ? 0.78 : fm.baseInt;
      }

      if (enInst.dead && enInst.deathAnim > 0) {
        const maxD = enInst.deathMaxAnim || 0.95;
        const lifeRatio = Math.max(0, enInst.deathAnim / maxD);
        body.rotation.x = -(enInst.deathPitch || 0);
        const fadeScale = lifeRatio < 0.25 ? Math.max(0.15, lifeRatio / 0.25) : 1.0;
        body.scale.setScalar(scaleFactor * fadeScale);
        return;
      }

      body.rotation.x = 0;
      body.scale.setScalar(scaleFactor);

      if (enInst.windupTimer > 0 && enInst.windupDuration > 0) {
        const charge = 1 - enInst.windupTimer / enInst.windupDuration;
        body.scale.set(
          scaleFactor * (1 - charge * 0.08),
          scaleFactor * (1 + charge * 0.14),
          scaleFactor * (1 - charge * 0.08)
        );
        body.position.x = Math.sin(timeSec * 52) * (1.2 + charge * 2.2);
        if (armR) armR.rotation.x = -1.45 * charge;
        if (armL && isDualSlam) armL.rotation.x = -1.45 * charge;
        return;
      }

      body.position.x = 0;

      if (enInst.attackAnimTimer > 0) {
        const thrust = Math.sin((enInst.attackAnimTimer / (enInst.isBoss ? 0.3 : 0.24)) * Math.PI);
        body.position.z = thrust * 10;
        if (armR) armR.rotation.x = thrust * 1.25;
        if (armL && isDualSlam) armL.rotation.x = thrust * 1.25;
      } else {
        body.position.z = 0;
        const stride = Math.sin(enInst.walkCycle * 8.5);
        body.position.y = Math.abs(stride) * 2.2;
        if (limbL) limbL.rotation.x = stride * 0.5;
        if (limbR) limbR.rotation.x = -stride * 0.5;
        if (armR) armR.rotation.x = -stride * 0.35;
        if (armL) armL.rotation.x = stride * 0.25;
      }

      if (coreMat) {
        coreMat.emissiveIntensity = 1.3 + Math.sin(timeSec * 5.2 + enInst.x) * 0.45;
      }
    }
  };
}

// ============================================================================
// 3. NPCs, EDIFICIOS, CONSTRUCCIONES, RUINAS, ÁRBOLES, VETAS Y GRANJA 3D
// ============================================================================
export function createNpcMesh3D(npc) {
  const g = new THREE.Group();
  g.position.set(npc.x, 0, npc.y);

  const tunicColor =
    npc.role === 'craft'
      ? 0x4a3d36
      : npc.role === 'alchemy'
        ? 0x1e4d3f
        : npc.role === 'map'
          ? 0x253852
          : npc.role === 'refuge' || npc.role === 'safety'
            ? 0x264b5e
            : 0xebe3d3;

  const tunic = addShadow(
    new THREE.Mesh(new THREE.CylinderGeometry(6.5, 8.4, 26, 10), stdMat(tunicColor, 0.82, 0.04))
  );
  tunic.position.y = 13;
  const cloak = addShadow(
    new THREE.Mesh(
      new THREE.CylinderGeometry(7.4, 9.2, 18, 10, 1, false, 0, Math.PI * 1.45),
      stdMat(npc.cloak || '#b86c28', 0.76, 0.06)
    )
  );
  cloak.position.y = 16;
  const head = addShadow(new THREE.Mesh(new THREE.SphereGeometry(6.2, 10, 10), stdMat(0xf0c59b, 0.78, 0.02)));
  head.position.y = 31;

  g.add(tunic, cloak, head);

  if (npc.role === 'alchemy') {
    const hat = addShadow(new THREE.Mesh(new THREE.ConeGeometry(8.5, 13, 9), stdMat(0x1f7a58, 0.75, 0.08)));
    hat.position.y = 40;
    const flask = new THREE.Mesh(
      new THREE.SphereGeometry(3.2, 8, 8),
      stdMat(0x56c286, 0.25, 0.1, 0x38a169, 0.9)
    );
    flask.position.set(8.5, 20, 4);
    g.add(hat, flask);
  } else if (npc.role === 'craft') {
    const apron = addShadow(new THREE.Mesh(new THREE.BoxGeometry(10, 16, 3), stdMat(0x6e3d1d, 0.88, 0.05)));
    apron.position.set(0, 13, 7);
    const handle = addShadow(
      new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 16, 6), stdMat(0x5c3416, 0.86, 0.04))
    );
    handle.position.set(9.5, 20, 4);
    handle.rotation.z = -0.35;
    const headM = addShadow(new THREE.Mesh(new THREE.BoxGeometry(6.5, 4, 4), stdMat(0x64748b, 0.4, 0.78)));
    headM.position.set(12, 27, 4);
    const hair = addShadow(
      new THREE.Mesh(
        new THREE.SphereGeometry(6.6, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.52),
        stdMat(0x3a2a1d, 0.85, 0.02)
      )
    );
    hair.position.y = 32;
    g.add(apron, handle, headM, hair);
  } else if (npc.role === 'map') {
    const brim = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(10.5, 10.5, 2, 10), stdMat(0x1e293b, 0.7, 0.12)));
    brim.position.y = 36;
    const crown = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(6.2, 7.2, 6, 10), stdMat(0x8b2f3c, 0.72, 0.1)));
    crown.position.y = 39.5;
    g.add(brim, crown);
  } else if (npc.role === 'refuge' || npc.role === 'safety') {
    const hood = addShadow(
      new THREE.Mesh(
        new THREE.SphereGeometry(7.4, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.65),
        stdMat(0x1d6f8a, 0.8, 0.05)
      )
    );
    hood.position.y = 32.5;
    const oar = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 34, 6), stdMat(0x7c4a21, 0.86, 0.04)));
    oar.position.set(10, 18, 2);
    oar.rotation.z = -0.18;
    const blade = addShadow(new THREE.Mesh(new THREE.BoxGeometry(4.5, 10, 1.2), stdMat(0x9a6434, 0.85, 0.04)));
    blade.position.set(12.5, 33, 2);
    g.add(hood, oar, blade);
  } else if (npc.role === 'quests') {
    const laurel = new THREE.Mesh(new THREE.TorusGeometry(6.4, 1.1, 6, 14), stdMat(0xf5c85b, 0.35, 0.72));
    laurel.rotation.x = Math.PI / 2;
    laurel.position.y = 35.5;
    const scroll = addShadow(
      new THREE.Mesh(new THREE.CylinderGeometry(1.8, 1.8, 11, 8), stdMat(0xf5ead2, 0.78, 0.04))
    );
    scroll.position.set(8.5, 20, 4);
    scroll.rotation.z = 0.4;
    g.add(laurel, scroll);
  } else {
    const turban = addShadow(new THREE.Mesh(new THREE.TorusGeometry(6.2, 2.4, 8, 12), stdMat(0xd49a2a, 0.55, 0.42)));
    turban.rotation.x = Math.PI / 2;
    turban.position.y = 35.5;
    const gem = new THREE.Mesh(
      new THREE.OctahedronGeometry(2, 0),
      stdMat(0xef4444, 0.2, 0.3, 0xdc2626, 0.7)
    );
    gem.position.set(0, 36.2, 7.6);
    g.add(turban, gem);
  }

  return g;
}

export function createTownBuildingMesh3D(b) {
  const g = new THREE.Group();
  const cx = b.x + b.w / 2;
  const cz = b.y + b.h / 2;
  g.position.set(cx, 0, cz);

  if (b.type === 'dock') {
    const deck = addShadow(
      new THREE.Mesh(new THREE.BoxGeometry(b.w * 0.72, 6, b.h + 62), stdMat(0x7c4a21, 0.86, 0.05))
    );
    deck.position.set(0, 3, 28);
    g.add(deck);
    for (const px of [-b.w * 0.32, b.w * 0.32]) {
      for (const pz of [-22, 20, 62]) {
        const post = addShadow(
          new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.6, 18, 8), stdMat(0x4a2a10, 0.9, 0.04))
        );
        post.position.set(px, 9, pz);
        g.add(post);
      }
    }
    return g;
  }

  const base = addShadow(
    new THREE.Mesh(new THREE.BoxGeometry(b.w + 14, 8, b.h + 14), stdMat(0xc7bdab, 0.84, 0.06))
  );
  base.position.y = 4;
  const wallH = 44;
  const walls = addShadow(
    new THREE.Mesh(new THREE.BoxGeometry(b.w - 8, wallH, b.h - 10), stdMat(0xe7dfd0, 0.8, 0.05))
  );
  walls.position.y = 8 + wallH / 2;

  const door = new THREE.Mesh(new THREE.BoxGeometry(20, 26, 4), stdMat(0x451a03, 0.85, 0.08));
  door.position.set(0, 21, (b.h - 10) / 2 + 1);

  const colMat = stdMat(0xf0e9da, 0.75, 0.06);
  const colGeo = new THREE.CylinderGeometry(4, 4.5, wallH, 10);
  const cols = Math.max(2, Math.floor(b.w / 46));
  for (let i = 0; i < cols; i++) {
    const t = cols === 1 ? 0 : i / (cols - 1) - 0.5;
    const col = addShadow(new THREE.Mesh(colGeo, colMat));
    col.position.set(t * (b.w - 16), 8 + wallH / 2, b.h / 2 + 2);
    g.add(col);
  }

  const roofColor = b.roofColor || b.color || '#b84a2a';
  const roof = addShadow(
    new THREE.Mesh(
      new THREE.ConeGeometry(Math.max(b.w, b.h) * 0.74, 28, 4),
      stdMat(roofColor, 0.72, 0.1)
    )
  );
  roof.rotation.y = Math.PI / 4;
  roof.scale.set(b.w / Math.max(b.w, b.h), 1, b.h / Math.max(b.w, b.h));
  roof.position.y = 8 + wallH + 14;

  g.add(base, walls, door, roof);
  return g;
}

export function createConstructionMesh3D(c, def) {
  const g = new THREE.Group();
  g.position.set(c.x, 0, c.y);
  const w = def.w || 58;
  const h = def.h || 52;
  const lv = c.level || 1;
  g.userData.builtLevel = lv;

  if (c.type === 'workbench') {
    const woodMat = stdMat(lv >= 2 ? 0x5c3c22 : 0x8c5a2b, 0.85, 0.06);
    const topMat = stdMat(
      lv >= 3 ? 0xb87833 : lv === 2 ? 0x64748b : 0xa67442,
      lv >= 2 ? 0.45 : 0.82,
      lv >= 2 ? 0.65 : 0.08
    );
    const deck = addShadow(new THREE.Mesh(new THREE.BoxGeometry(w, 4, h), stdMat(0x7c5330, 0.88, 0.04)));
    deck.position.y = 2;
    const tableTop = addShadow(new THREE.Mesh(new THREE.BoxGeometry(w - 10, 6, h - 14), topMat));
    tableTop.position.y = 22;
    for (const [lx, lz] of [
      [-w * 0.36, -h * 0.3],
      [w * 0.36, -h * 0.3],
      [-w * 0.36, h * 0.3],
      [w * 0.36, h * 0.3]
    ]) {
      const leg = addShadow(new THREE.Mesh(new THREE.BoxGeometry(5.5, 18, 5.5), woodMat));
      leg.position.set(lx, 11, lz);
      g.add(leg);
    }
    const anvil = addShadow(new THREE.Mesh(new THREE.BoxGeometry(16, 7, 10), stdMat(0x475569, 0.38, 0.8)));
    anvil.position.set(-10, 28, 0);
    g.add(deck, tableTop, anvil);
    if (lv >= 3) {
      const core = new THREE.Mesh(
        new THREE.OctahedronGeometry(7, 0),
        stdMat(0xffa726, 0.3, 0.2, 0xff5722, 1.25)
      );
      core.position.set(14, 32, 0);
      g.add(core);
      g.userData.spinTarget = core;
    }
    g.userData.labelY = 46;
  } else if (c.type === 'build_table') {
    const deck = addShadow(new THREE.Mesh(new THREE.BoxGeometry(w, 4, h), stdMat(0x7c5330, 0.88, 0.04)));
    deck.position.y = 2;
    const tableTop = addShadow(new THREE.Mesh(new THREE.BoxGeometry(w - 10, 5, h - 12), stdMat(0x9a6b3e, 0.82, 0.06)));
    tableTop.position.y = 23;
    const legMat = stdMat(0x5c3c22, 0.88, 0.04);
    for (const [lx, lz] of [
      [-w * 0.38, -h * 0.32],
      [w * 0.38, -h * 0.32],
      [-w * 0.38, h * 0.32],
      [w * 0.38, h * 0.32]
    ]) {
      const leg = addShadow(new THREE.Mesh(new THREE.BoxGeometry(5, 19, 5), legMat));
      leg.position.set(lx, 11.5, lz);
      g.add(leg);
    }
    const blueprint = new THREE.Mesh(
      new THREE.BoxGeometry(30, 1.2, 22),
      stdMat(0x38bdf8, 0.45, 0.1, 0x0284c7, 0.35)
    );
    blueprint.position.set(-4, 26.2, 0);
    const ruler = new THREE.Mesh(new THREE.BoxGeometry(16, 1.5, 3), stdMat(0xf5c85b, 0.35, 0.72));
    ruler.position.set(14, 26.4, 4);
    g.add(deck, tableTop, blueprint, ruler);
    g.userData.labelY = 46;
  } else if (c.type === 'furnace') {
    const stoneColor = lv >= 2 ? 0x3b3532 : 0x7a7066;
    const base = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(24, 28, 12, 10), stdMat(stoneColor, 0.9, 0.06)));
    base.position.y = 6;
    const body = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(16, 23, 28, 10), stdMat(stoneColor, 0.88, 0.08)));
    body.position.y = 26;
    const chimney = addShadow(
      new THREE.Mesh(new THREE.CylinderGeometry(9, 13, lv >= 2 ? 24 : 14, 8), stdMat(0x4a423d, 0.9, 0.06))
    );
    chimney.position.y = lv >= 2 ? 50 : 45;
    const firebox = new THREE.Mesh(new THREE.BoxGeometry(16, 13, 10), stdMat(0x1c120c, 0.95, 0.02));
    firebox.position.set(0, 14, 17);
    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(7.2, 14, 7),
      stdMat(0xffb732, 0.25, 0.05, 0xff5500, 1.6)
    );
    flame.position.set(0, 15, 20);
    flame.visible = false;
    g.add(base, body, chimney, firebox, flame);
    g.userData.flameTarget = flame;
    g.userData.isFurnace = true;
    g.userData.labelY = lv >= 2 ? 68 : 60;
  } else if (c.type === 'campfire') {
    const stoneMat = stdMat(0x7c7368, 0.9, 0.05);
    const logMat = stdMat(0x4a2c16, 0.92, 0.03);
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const st = addShadow(new THREE.Mesh(new THREE.DodecahedronGeometry(4.2, 0), stoneMat));
      st.scale.set(1.15, 0.72, 1.0);
      st.position.set(Math.cos(ang) * 14, 2.6, Math.sin(ang) * 14);
      g.add(st);
    }
    const log1 = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.5, 22, 7), logMat));
    log1.rotation.z = Math.PI / 2;
    log1.rotation.y = 0.55;
    log1.position.y = 3.2;
    const log2 = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.5, 22, 7), logMat));
    log2.rotation.z = Math.PI / 2;
    log2.rotation.y = -0.65;
    log2.position.y = 4.4;
    const embers = new THREE.Mesh(
      new THREE.CylinderGeometry(9, 10, 1.5, 10),
      stdMat(0xd97706, 0.5, 0.05, 0xf97316, 1.0)
    );
    embers.position.y = 1.1;
    const flameOuter = new THREE.Mesh(
      new THREE.ConeGeometry(6.8, 16, 7),
      stdMat(0xff9a2e, 0.25, 0.02, 0xff5500, 1.65)
    );
    flameOuter.position.y = 11;
    const flameCore = new THREE.Mesh(
      new THREE.ConeGeometry(3.6, 10, 6),
      stdMat(0xfef08a, 0.2, 0.0, 0xfacc15, 1.8)
    );
    flameCore.position.y = 9.5;
    g.add(log1, log2, embers, flameOuter, flameCore);
    g.userData.flameTarget = flameOuter;
    g.userData.labelY = 36;
  } else if (c.type === 'storage_chest') {
    const woodMat =
      lv >= 3
        ? stdMat(0x3f2d21, 0.42, 0.45)
        : lv === 2
          ? stdMat(0x475569, 0.44, 0.68)
          : stdMat(0x8a562a, 0.84, 0.06);
    const lidMat =
      lv >= 3
        ? stdMat(0x2f2118, 0.38, 0.5)
        : lv === 2
          ? stdMat(0x3b4757, 0.42, 0.72)
          : stdMat(0x74441e, 0.82, 0.06);
    const seamMat = stdMat(0x21150c, 0.95, 0.05);
    const ironMat =
      lv >= 3
        ? stdMat(0xfacc15, 0.26, 0.9, 0x92400e, 0.22)
        : lv === 2
          ? stdMat(0xe5b84b, 0.32, 0.85)
          : stdMat(0x525b66, 0.42, 0.78);
    const latchMat = stdMat(0xe5b84b, 0.3, 0.86);

    const body = addShadow(new THREE.Mesh(new THREE.BoxGeometry(34, 18, 30), woodMat));
    body.position.y = 9;
    const seam = new THREE.Mesh(new THREE.BoxGeometry(34.6, 1.4, 30.6), seamMat);
    seam.position.y = 18.4;
    const lid = addShadow(new THREE.Mesh(new THREE.BoxGeometry(36, 9, 32), lidMat));
    lid.position.y = 23.4;
    const lidTopTrim = addShadow(new THREE.Mesh(new THREE.BoxGeometry(31, 1.4, 27), woodMat));
    lidTopTrim.position.y = 28.4;

    for (const sx of [-16.6, 16.6]) {
      for (const sz of [-14.6, 14.6]) {
        const corner = addShadow(new THREE.Mesh(new THREE.BoxGeometry(2.6, 27.6, 2.6), ironMat));
        corner.position.set(sx, 14, sz);
        g.add(corner);
      }
    }
    const strapL = new THREE.Mesh(new THREE.BoxGeometry(3.2, 28.2, 32.8), ironMat);
    strapL.position.set(-10.5, 14.2, 0);
    const strapR = new THREE.Mesh(new THREE.BoxGeometry(3.2, 28.2, 32.8), ironMat);
    strapR.position.set(10.5, 14.2, 0);
    const rimFront = new THREE.Mesh(new THREE.BoxGeometry(36.4, 2.2, 1.2), ironMat);
    rimFront.position.set(0, 18.8, 15.8);
    const rimBack = new THREE.Mesh(new THREE.BoxGeometry(36.4, 2.2, 1.2), ironMat);
    rimBack.position.set(0, 18.8, -15.8);

    const claspPlate = addShadow(new THREE.Mesh(new THREE.BoxGeometry(6.4, 8.2, 2.4), latchMat));
    claspPlate.position.set(0, 18.6, 16.2);
    const keyhole = new THREE.Mesh(new THREE.BoxGeometry(1.6, 3.0, 0.8), seamMat);
    keyhole.position.set(0, 18.0, 17.3);

    g.add(body, seam, lid, lidTopTrim, strapL, strapR, rimFront, rimBack, claspPlate, keyhole);
    g.userData.labelY = 40;
  } else if (c.type === 'refuge_house' || c.type === 'stone_cottage') {
    const isStone = c.type === 'stone_cottage';
    const wallMat = isStone
      ? stdMat(0x9e978b, 0.88, 0.06)
      : lv === 1
        ? stdMat(0x8c5a2b, 0.88, 0.04)
        : lv === 2
          ? stdMat(0xb8aea0, 0.84, 0.06)
          : stdMat(0xf0e9da, 0.74, 0.06);
    const roofMat = isStone
      ? stdMat(0x8f4329, 0.8, 0.08)
      : lv === 1
        ? stdMat(0x7c4a21, 0.88, 0.04)
        : lv === 2
          ? stdMat(0x9e4228, 0.76, 0.1)
          : stdMat(0xb84b2c, 0.7, 0.14);
    const base = addShadow(new THREE.Mesh(new THREE.BoxGeometry(w, 8, h), stdMat(0xbdb29c, 0.84, 0.05)));
    base.position.y = 4;
    const wallH = lv === 1 ? 30 : lv === 2 ? 38 : 44;
    const walls = addShadow(new THREE.Mesh(new THREE.BoxGeometry(w - 14, wallH, h - 14), wallMat));
    walls.position.y = 8 + wallH / 2;
    const door = new THREE.Mesh(new THREE.BoxGeometry(16, 22, 4), stdMat(0x451a03, 0.85, 0.06));
    door.position.set(0, 19, (h - 14) / 2 + 1);
    const roof = addShadow(
      new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, h) * 0.72, 24 + lv * 3, 4), roofMat)
    );
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(w / Math.max(w, h), 1, h / Math.max(w, h));
    roof.position.y = 8 + wallH + 12 + lv * 1.5;
    g.add(base, walls, door, roof);
    if (lv >= 3) {
      const colMat = stdMat(0xf6f0e4, 0.72, 0.06);
      for (const cx of [-w * 0.38, -w * 0.14, w * 0.14, w * 0.38]) {
        const col = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.6, wallH, 8), colMat));
        col.position.set(cx, 8 + wallH / 2, h / 2 - 2);
        g.add(col);
      }
    }
    g.userData.labelY = 8 + wallH + 34;
  } else if (c.type === 'alchemy_tower') {
    const base = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(24, 28, 10, 10), stdMat(0xbdb29c, 0.82, 0.06)));
    base.position.y = 5;
    const tower = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(16, 21, 52, 10), stdMat(0xdcd3c2, 0.8, 0.06)));
    tower.position.y = 36;
    const spire = addShadow(new THREE.Mesh(new THREE.ConeGeometry(21, 24, 10), stdMat(0x257a5c, 0.65, 0.16)));
    spire.position.y = 74;
    const orb = new THREE.Mesh(
      new THREE.OctahedronGeometry(8.5, 0),
      stdMat(0x7ee2aa, 0.2, 0.15, 0x22c55e, 1.1)
    );
    orb.position.y = 92;
    g.add(base, tower, spire, orb);
    g.userData.spinTarget = orb;
    g.userData.spinBaseY = 92;
    g.userData.labelY = 104;
  } else if (c.type === 'private_shipyard') {
    const deck = addShadow(new THREE.Mesh(new THREE.BoxGeometry(w, 6, h), stdMat(0x7c4a21, 0.86, 0.05)));
    deck.position.y = 3;
    const hull = addShadow(new THREE.Mesh(new THREE.BoxGeometry(w * 0.68, 16, 26), stdMat(0x9a5c2a, 0.82, 0.06)));
    hull.position.set(0, 14, 0);
    const mast = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(2.4, 3, 46, 8), stdMat(0x5c3416, 0.88, 0.04)));
    mast.position.set(0, 36, 0);
    const sail = addShadow(new THREE.Mesh(new THREE.BoxGeometry(34, 24, 2.5), stdMat(0xf5efe0, 0.78, 0.04)));
    sail.position.set(0, 42, 4);
    g.add(deck, hull, mast, sail);
    g.userData.labelY = 68;
  } else if (c.type === 'treasure_vault') {
    const base = addShadow(new THREE.Mesh(new THREE.BoxGeometry(w, 8, h), stdMat(0xc7bdab, 0.82, 0.06)));
    base.position.y = 4;
    const walls = addShadow(new THREE.Mesh(new THREE.BoxGeometry(w - 14, 34, h - 14), stdMat(0xede5d5, 0.76, 0.08)));
    walls.position.y = 25;
    const dome = addShadow(
      new THREE.Mesh(
        new THREE.SphereGeometry(28, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2),
        stdMat(0xd49a2a, 0.34, 0.82)
      )
    );
    dome.position.y = 42;
    const vaultDoor = new THREE.Mesh(new THREE.CylinderGeometry(11, 11, 4, 12), stdMat(0xb67b36, 0.35, 0.85));
    vaultDoor.rotation.x = Math.PI / 2;
    vaultDoor.position.set(0, 22, (h - 14) / 2 + 1.5);
    g.add(base, walls, dome, vaultDoor);
    g.userData.labelY = 76;
  } else if (c.type === 'hephaestus_anvil') {
    const ped = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(26, 32, 12, 8), stdMat(0x4a423d, 0.9, 0.08)));
    ped.position.y = 6;
    const anvilBase = addShadow(new THREE.Mesh(new THREE.BoxGeometry(20, 14, 16), stdMat(0x334155, 0.45, 0.75)));
    anvilBase.position.y = 19;
    const anvilTop = addShadow(new THREE.Mesh(new THREE.BoxGeometry(36, 10, 18), stdMat(0x64748b, 0.36, 0.85)));
    anvilTop.position.y = 30;
    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(8, 16, 7),
      stdMat(0xff9f1c, 0.25, 0.05, 0xff4500, 1.45)
    );
    flame.position.y = 42;
    g.add(ped, anvilBase, anvilTop, flame);
    g.userData.flameTarget = flame;
    g.userData.labelY = 58;
  } else if (c.type === 'bronze_brazier') {
    const plinth = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(11, 14, 7, 8), stdMat(0xc7bdab, 0.84, 0.06)));
    plinth.position.y = 3.5;
    const stem = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(3.8, 5.2, 18, 8), stdMat(0xb67b36, 0.42, 0.72)));
    stem.position.y = 16;
    const bowl = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(11.5, 6.2, 7.5, 10), stdMat(0x9a6427, 0.38, 0.78)));
    bowl.position.y = 27;
    const ember = new THREE.Mesh(
      new THREE.SphereGeometry(7.2, 8, 6),
      stdMat(0xff6b1a, 0.4, 0.1, 0xff4500, 1.2)
    );
    ember.scale.set(1, 0.45, 1);
    ember.position.y = 30.5;
    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(6.4, 15, 7),
      stdMat(0xffc947, 0.3, 0.05, 0xff8c00, 1.4)
    );
    flame.position.y = 38;
    g.add(plinth, stem, bowl, ember, flame);
    g.userData.flameTarget = flame;
    g.userData.labelY = 52;
  } else if (c.type === 'watchtower') {
    const base = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(21, 24, 8, 8), stdMat(0xbab09c, 0.86, 0.05)));
    base.position.y = 4;
    const tower = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(15, 19, 58, 8), stdMat(0xd6ccb8, 0.82, 0.06)));
    tower.position.y = 35;
    const deck = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(20, 18, 6, 8), stdMat(0x7c4a21, 0.86, 0.06)));
    deck.position.y = 66;
    const roof = addShadow(new THREE.Mesh(new THREE.ConeGeometry(23, 20, 8), stdMat(0x8f4226, 0.74, 0.12)));
    roof.position.y = 79;
    g.add(base, tower, deck, roof);
    g.userData.labelY = 92;
  } else if (c.type === 'healing_shrine') {
    const base = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(28, 32, 8, 12), stdMat(0xe5dccb, 0.75, 0.08)));
    base.position.y = 4;
    const colMat = stdMat(0xf0e9da, 0.75, 0.06);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const col = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.6, 26, 8), colMat));
      col.position.set(Math.cos(a) * 20, 21, Math.sin(a) * 20);
      g.add(col);
    }
    const crystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(11, 0),
      stdMat(0x56c286, 0.25, 0.2, 0x38a169, 0.95)
    );
    crystal.position.y = 34;
    g.add(base, crystal);
    g.userData.spinTarget = crystal;
    g.userData.labelY = 56;
  } else if (c.type === 'artisan_forge') {
    const base = addShadow(new THREE.Mesh(new THREE.BoxGeometry(w, 6, h), stdMat(0x8c8275, 0.88, 0.06)));
    base.position.y = 3;
    const hearth = addShadow(new THREE.Mesh(new THREE.BoxGeometry(w * 0.54, 24, h * 0.56), stdMat(0x5c4b42, 0.86, 0.08)));
    hearth.position.set(-w * 0.14, 18, -h * 0.08);
    const chimney = addShadow(new THREE.Mesh(new THREE.BoxGeometry(18, 28, 18), stdMat(0x4b3f38, 0.9, 0.06)));
    chimney.position.set(-w * 0.18, 42, -h * 0.12);
    const fire = new THREE.Mesh(
      new THREE.BoxGeometry(16, 10, 12),
      stdMat(0xffa726, 0.35, 0.1, 0xff5722, 1.35)
    );
    fire.position.set(-w * 0.14, 14, h * 0.2);
    const anvilBase = addShadow(new THREE.Mesh(new THREE.BoxGeometry(10, 10, 10), stdMat(0x6b401d, 0.88, 0.04)));
    anvilBase.position.set(w * 0.24, 11, h * 0.08);
    const anvil = addShadow(new THREE.Mesh(new THREE.BoxGeometry(18, 7, 10), stdMat(0x475569, 0.42, 0.78)));
    anvil.position.set(w * 0.24, 19.5, h * 0.08);
    g.add(base, hearth, chimney, fire, anvilBase, anvil);
    g.userData.flameTarget = fire;
    g.userData.labelY = 62;
  } else if (c.type === 'market_stall') {
    const deck = addShadow(new THREE.Mesh(new THREE.BoxGeometry(w, 5, h), stdMat(0x8c6239, 0.88, 0.04)));
    deck.position.y = 2.5;
    const counter = addShadow(new THREE.Mesh(new THREE.BoxGeometry(w - 14, 15, 14), stdMat(0x6d4522, 0.85, 0.05)));
    counter.position.set(0, 12.5, h * 0.24);
    const postMat = stdMat(0x523117, 0.9, 0.04);
    for (const [px, pz, ph] of [
      [-w * 0.42, -h * 0.38, 36],
      [w * 0.42, -h * 0.38, 36],
      [-w * 0.42, h * 0.36, 30],
      [w * 0.42, h * 0.36, 30]
    ]) {
      const post = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.8, ph, 7), postMat));
      post.position.set(px, 5 + ph / 2, pz);
      g.add(post);
    }
    const awning = addShadow(new THREE.Mesh(new THREE.BoxGeometry(w + 6, 4.5, h + 6), stdMat(0xb84c2b, 0.74, 0.08)));
    awning.position.set(0, 39, 0);
    awning.rotation.x = 0.12;
    const stripe = addShadow(new THREE.Mesh(new THREE.BoxGeometry(w * 0.36, 4.8, h + 7), stdMat(0xf5e6c8, 0.76, 0.05)));
    stripe.position.set(0, 39.2, 0);
    stripe.rotation.x = 0.12;
    const crate = addShadow(new THREE.Mesh(new THREE.BoxGeometry(14, 12, 14), stdMat(0xa67442, 0.84, 0.05)));
    crate.position.set(-w * 0.24, 11, -h * 0.1);
    const amphora = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(4.5, 6, 14, 8), stdMat(0xc46d3b, 0.72, 0.08)));
    amphora.position.set(w * 0.24, 12, -h * 0.12);
    g.add(deck, counter, awning, stripe, crate, amphora);
    g.userData.labelY = 52;
  } else if (c.type === 'lumber_camp') {
    const deck = addShadow(new THREE.Mesh(new THREE.BoxGeometry(w, 5, h), stdMat(0x7c5330, 0.88, 0.04)));
    deck.position.y = 2.5;
    const shed = addShadow(new THREE.Mesh(new THREE.BoxGeometry(w * 0.56, 26, h * 0.76), stdMat(0x9a6b3e, 0.84, 0.05)));
    shed.position.set(-w * 0.16, 18, 0);
    const roof = addShadow(new THREE.Mesh(new THREE.BoxGeometry(w * 0.64, 5, h * 0.86), stdMat(0x5c3c22, 0.84, 0.06)));
    roof.position.set(-w * 0.16, 33, 0);
    roof.rotation.z = -0.14;
    const logMat = stdMat(0x6b401d, 0.9, 0.04);
    for (let i = 0; i < 3; i++) {
      const log = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, 28, 7), logMat));
      log.rotation.x = Math.PI / 2;
      log.position.set(w * 0.24 + (i - 1) * 7.5, 9, 4);
      g.add(log);
    }
    g.add(deck, shed, roof);
    g.userData.labelY = 48;
  } else {
    const base = addShadow(new THREE.Mesh(new THREE.BoxGeometry(w, 7, h), stdMat(0xbdb29c, 0.84, 0.05)));
    base.position.y = 3.5;
    const body = addShadow(new THREE.Mesh(new THREE.BoxGeometry(w - 10, 32, h - 10), stdMat(0xe5dccb, 0.8, 0.06)));
    body.position.y = 23;
    const roof = addShadow(
      new THREE.Mesh(
        new THREE.ConeGeometry(Math.max(w, h) * 0.7, 22, 4),
        stdMat(def.roofColor || 0x9c6e44, 0.68, 0.14)
      )
    );
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(w / Math.max(w, h), 1, h / Math.max(w, h));
    roof.position.y = 50;
    g.add(base, body, roof);
    g.userData.labelY = 66;
  }
  return g;
}

export function createRuinMesh3D(ruin) {
  const g = new THREE.Group();
  g.position.set(ruin.x, 0, ruin.y);
  const marble = stdMat(0xe5dccb, 0.78, 0.05);
  const baseMat = stdMat(0xb8ad97, 0.85, 0.05);

  const makeCol = (x, h) => {
    const col = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(5, 5.8, h, 10), marble));
    col.position.set(x, h / 2, 0);
    const cap = addShadow(new THREE.Mesh(new THREE.BoxGeometry(14, 4.5, 14), baseMat));
    cap.position.set(x, h + 2, 0);
    g.add(col, cap);
  };

  if (ruin.kind === 'colonnade') {
    makeCol(-34, 48);
    makeCol(0, 48);
    makeCol(34, 28);
    const beam = addShadow(new THREE.Mesh(new THREE.BoxGeometry(52, 8, 14), marble));
    beam.position.set(-17, 54, 0);
    g.add(beam);
  } else if (ruin.kind === 'arch') {
    makeCol(-24, 44);
    makeCol(24, 44);
    const arch = addShadow(new THREE.Mesh(new THREE.TorusGeometry(24, 5.5, 8, 16, Math.PI), marble));
    arch.position.set(0, 44, 0);
    g.add(arch);
  } else if (ruin.kind === 'statue') {
    const ped = addShadow(new THREE.Mesh(new THREE.BoxGeometry(26, 16, 26), baseMat));
    ped.position.y = 8;
    const fig = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(6, 8, 28, 10), marble));
    fig.position.y = 30;
    const head = addShadow(new THREE.Mesh(new THREE.SphereGeometry(6, 10, 10), marble));
    head.position.y = 49;
    g.add(ped, fig, head);
  } else {
    makeCol(-18, 24);
    const fallen = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(5.5, 5.5, 30, 10), marble));
    fallen.rotation.z = Math.PI / 2;
    fallen.position.set(12, 5.5, 4);
    g.add(fallen);
  }

  return g;
}

export function createNodeMesh3D(n) {
  const group = new THREE.Group();
  group.position.set(n.x, 0, n.y);

  const intact = new THREE.Group();
  const depleted = new THREE.Group();
  group.add(intact, depleted);

  const baseScale = Number(n.visualScale) || (n.tier >= 4 ? 1.42 : n.tier === 3 ? 1.29 : n.tier === 2 ? 1.15 : 1.0);
  const fragments = [];

  if (n.kind === 'tree') {
    const isEbony = n.item === 'ebano';
    const barkMat = stdMat(isEbony ? 0x2b1e36 : 0x6b401d, 0.9, 0.04);

    const stump = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(6.5, 9, 9, 8), barkMat));
    stump.position.y = 4.5;
    depleted.add(stump);

    if (n.item === 'pino') {
      const trunk = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(3.2, 5.5, 22, 8), barkMat));
      trunk.position.y = 11;
      intact.add(trunk);
      const leafMat = stdMat(0x2d613a, 0.84, 0.04);
      const tiers = [
        [24, 15, 20],
        [38, 12.5, 20],
        [52, 9.5, 18],
        [64, 6, 14]
      ];
      tiers.forEach(([py, r, h], idx) => {
        const cone = addShadow(new THREE.Mesh(new THREE.ConeGeometry(r, h, 9), leafMat));
        cone.position.y = py;
        intact.add(cone);
        if (idx >= 1) fragments.push(cone);
      });
    } else {
      const trunk = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(4.5, 8.5, 26, 8), barkMat));
      trunk.position.y = 13;
      intact.add(trunk);
      const leafColor = n.item === 'caoba' ? 0x2b7040 : isEbony ? 0x4b2a66 : 0x4e7033;
      const leafMat = stdMat(leafColor, 0.85, 0.04);
      const puffs = [
        [0, 34, 0, 15],
        [-11, 31, 4, 11],
        [11, 30, -3, 11],
        [0, 42, -2, 11.5]
      ];
      if (n.tier >= 3) puffs.push([-6, 39, -8, 9.5], [7, 38, 7, 9.5]);
      puffs.forEach(([ox, oy, oz, r], idx) => {
        const crown = addShadow(new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), leafMat));
        crown.position.set(ox, oy, oz);
        intact.add(crown);
        if (idx >= 1) fragments.push(crown);
      });
    }
  } else {
    const rockColors = {
      piedra: 0x948b7c,
      carbon: 0x2a2930,
      cobre: 0x595149,
      hierro: 0x484f5c,
      plata: 0x5d6573,
      oro_mineral: 0x4a453e,
      rubi: 0x3b313b,
      mitril: 0x2c3c4f
    };
    const rockMat = stdMat(rockColors[n.item] || 0x6b6459, 0.84, 0.16);

    const rubble = addShadow(new THREE.Mesh(new THREE.DodecahedronGeometry(9, 0), rockMat));
    rubble.scale.set(1.4, 0.45, 1.2);
    rubble.position.y = 3;
    depleted.add(rubble);

    const boulder = addShadow(new THREE.Mesh(new THREE.DodecahedronGeometry(19, 0), rockMat));
    boulder.scale.set(1.15, 0.85, 1.0);
    boulder.position.y = 13;
    intact.add(boulder);

    // Fragmentos secundarios de roca que se desprenden conforme baja la veta
    const rockChips = [
      [-14, 7, 8, 7.2],
      [13, 6.5, -7, 6.8],
      [8, 8, 11, 6.2]
    ];
    for (const [cx, cy, cz, cr] of rockChips) {
      const chip = addShadow(new THREE.Mesh(new THREE.DodecahedronGeometry(cr, 0), rockMat));
      chip.position.set(cx, cy, cz);
      intact.add(chip);
      fragments.push(chip);
    }

    const veinMeta = {
      oro_mineral: { color: 0xfacc15, em: 0xd97706, emI: 0.48, crystal: false },
      mitril: { color: 0x38bdf8, em: 0x0284c7, emI: 0.95, crystal: true },
      rubi: { color: 0xe11d48, em: 0xbe123c, emI: 0.9, crystal: true },
      cobre: { color: 0xd96b27, em: 0x7c2d12, emI: 0.12, crystal: false },
      hierro: { color: 0x94a3b8, em: 0x334155, emI: 0.1, crystal: false },
      plata: { color: 0xe2e8f0, em: 0x64748b, emI: 0.35, crystal: false },
      carbon: { color: 0x1e2028, em: 0x0f172a, emI: 0.08, crystal: false }
    }[n.item];

    if (veinMeta) {
      const vMat = stdMat(veinMeta.color, 0.24, 0.82, veinMeta.em, veinMeta.emI);
      const offsets = [
        [-9, 20, 6, -0.3],
        [7, 23, -4, 0.25],
        [1, 25, 4, 0.05]
      ];
      if (n.tier >= 3 || n.isRichVein) {
        offsets.push([-11, 16, -7, -0.45], [11, 17, 7, 0.38]);
      }
      for (const [ox, oy, oz, tilt] of offsets) {
        const geo = veinMeta.crystal
          ? new THREE.ConeGeometry(4.2, 18, 5)
          : new THREE.OctahedronGeometry(5.5, 0);
        const m = addShadow(new THREE.Mesh(geo, vMat));
        m.position.set(ox, oy, oz);
        m.rotation.z = tilt;
        intact.add(m);
        fragments.push(m);
      }
    }
  }

  intact.scale.setScalar(baseScale);
  depleted.scale.setScalar(Math.min(1.25, baseScale * 0.92));
  depleted.visible = false;

  return {
    group,
    intact,
    depleted,
    update(node, timeSec) {
      intact.visible = !node.depleted;
      depleted.visible = node.depleted;
      if (!node.depleted) {
        const maxC = Math.max(1, node.maxCharges || node.maxHp || 10);
        const curC = Math.max(0, node.charges ?? node.hp ?? maxC);
        const ratio = Math.max(0, Math.min(1, curC / maxC));
        const liveScale = baseScale * (0.68 + 0.32 * ratio);
        intact.scale.setScalar(liveScale);

        if (fragments.length > 0) {
          const keepCount = Math.ceil(ratio * fragments.length);
          for (let fi = 0; fi < fragments.length; fi++) {
            fragments[fi].visible = fi < keepCount;
          }
        }

        if (node.hitFlash > 0) {
          const amp = Math.min(1, node.hitFlash / 0.22);
          intact.position.x = Math.sin(timeSec * 72) * 3.8 * amp;
          intact.position.z = Math.cos(timeSec * 58) * 1.8 * amp;
          if (node.kind === 'tree') {
            intact.rotation.z = Math.sin(timeSec * 65) * 0.08 * amp;
          }
        } else {
          intact.position.x = 0;
          intact.position.z = 0;
          if (node.kind === 'tree') {
            intact.rotation.z = Math.sin(timeSec * 1.8 + node.x * 0.04) * 0.035;
          }
        }
      }
    }
  };
}

// ============================================================================
// 4. HERRAMIENTAS DEL CINTURÓN (NV.1 -> NV.6) Y ARMAS PROCEDURALES EN MANO
// ============================================================================
const TOOL_ALLOY_COLORS = [
  { color: 0x8b8378, emissive: 0x000000, emI: 0, metalness: 0.2, roughness: 0.78, runeHex: 0 },
  { color: 0x9c9284, emissive: 0x000000, emI: 0, metalness: 0.3, roughness: 0.7, runeHex: 0 },
  { color: 0x94a3b8, emissive: 0x1e293b, emI: 0.08, metalness: 0.76, roughness: 0.34, runeHex: 0 },
  { color: 0xd99038, emissive: 0x92400e, emI: 0.24, metalness: 0.82, roughness: 0.28, runeHex: 0xf59e0b },
  { color: 0xe2e8f0, emissive: 0x60a5fa, emI: 0.36, metalness: 0.9, roughness: 0.2, runeHex: 0x93c5fd },
  { color: 0xfacc15, emissive: 0xd97706, emI: 0.48, metalness: 0.92, roughness: 0.18, runeHex: 0xfde047 },
  { color: 0x38bdf8, emissive: 0x0284c7, emI: 0.75, metalness: 0.95, roughness: 0.14, runeHex: 0x38bdf8 }
];

const REFINE_GLOW_TIERS = [
  null,
  { emissive: 0xd97706, intensity: 0.28, aura: 0 },
  { emissive: 0xf59e0b, intensity: 0.5, aura: 0.2 },
  { emissive: 0xfacc15, intensity: 0.78, aura: 0.34 },
  { emissive: 0x38bdf8, intensity: 1.0, aura: 0.44 },
  { emissive: 0xa855f7, intensity: 1.25, aura: 0.55 }
];

/**
 * Construye las 4 herramientas del cinturón (Hacha, Pico, Pala, Caña) o arma de respaldo
 * para mixamorig:RightHand. Evoluciona visualmente con el nivel mejorado en el Herrero.
 */
export function createHeldItemMesh3D(
  kind,
  tier = 1,
  bladeColorHex = null,
  refinePlus = 0,
  gemColorHex = null
) {
  const g = new THREE.Group();
  const safeTier = Math.max(0, Math.min(6, tier | 0));
  const alloy = TOOL_ALLOY_COLORS[safeTier] || TOOL_ALLOY_COLORS[1];
  const refineCfg = REFINE_GLOW_TIERS[Math.max(0, Math.min(5, refinePlus | 0))] || null;

  const woodMat = stdMat(safeTier >= 5 ? 0x3b2316 : safeTier >= 3 ? 0x5c3416 : 0x734420, 0.82, 0.08);
  const gripMat = stdMat(0x2e190d, 0.88, 0.05);
  const headMat = stdMat(
    bladeColorHex || alloy.color,
    refineCfg ? Math.max(0.14, alloy.roughness - 0.1) : alloy.roughness,
    refineCfg ? Math.min(0.96, alloy.metalness + 0.12) : alloy.metalness,
    refineCfg ? refineCfg.emissive : alloy.emissive,
    refineCfg ? Math.max(alloy.emI, refineCfg.intensity) : alloy.emI
  );
  const accentMat = stdMat(
    safeTier >= 6 ? 0x38bdf8 : safeTier >= 4 ? 0xf5c85b : 0xc49245,
    0.28,
    0.85,
    alloy.runeHex || 0,
    alloy.runeHex ? 0.45 : 0
  );

  const addTierRuneCollar = (yPos) => {
    if (safeTier < 3 || !alloy.runeHex) return;
    const rune = new THREE.Mesh(
      new THREE.TorusGeometry(1.75, 0.34, 6, 12),
      stdMat(alloy.runeHex, 0.18, 0.4, alloy.runeHex, 1.1)
    );
    rune.rotation.x = Math.PI / 2;
    rune.position.y = yPos;
    g.add(rune);
  };

  if (kind === 'axe') {
    const shaft = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.28, 22.5, 8), woodMat));
    shaft.position.y = 8.2;
    const wrap = new THREE.Mesh(new THREE.CylinderGeometry(1.36, 1.36, 6.2, 8), gripMat);
    wrap.position.y = 0.5;
    const pommel = new THREE.Mesh(new THREE.SphereGeometry(1.45, 8, 6), accentMat);
    pommel.position.y = -3.1;
    const collar = new THREE.Mesh(new THREE.BoxGeometry(2.9, 3.6, 3.1), accentMat);
    collar.position.y = 17.2;
    const blade = addShadow(new THREE.Mesh(new THREE.BoxGeometry(1.35, 6.8, 6.8), headMat));
    blade.position.set(0, 17.2, 3.8);
    const edge = addShadow(new THREE.Mesh(new THREE.ConeGeometry(3.9, 2.5, 4), headMat));
    edge.rotation.set(Math.PI / 2, Math.PI / 4, 0);
    edge.scale.set(0.3, 1, 1.25);
    edge.position.set(0, 17.2, 7.6);
    const backSpike = addShadow(new THREE.Mesh(new THREE.ConeGeometry(1.3, 3.4, 4), headMat));
    backSpike.rotation.x = -Math.PI / 2;
    backSpike.position.set(0, 17.2, -2.8);
    g.add(shaft, wrap, pommel, collar, blade, edge, backSpike);
    addTierRuneCollar(14.5);
  } else if (kind === 'pickaxe') {
    const shaft = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.28, 23.5, 8), woodMat));
    shaft.position.y = 8.5;
    const wrap = new THREE.Mesh(new THREE.CylinderGeometry(1.36, 1.36, 6.2, 8), gripMat);
    wrap.position.y = 0.5;
    const pommel = new THREE.Mesh(new THREE.SphereGeometry(1.45, 8, 6), accentMat);
    pommel.position.y = -3.2;
    const hub = addShadow(new THREE.Mesh(new THREE.BoxGeometry(3.2, 3.5, 4.4), accentMat));
    hub.position.y = 19.0;
    const tipFront = addShadow(new THREE.Mesh(new THREE.ConeGeometry(1.75, 9.8, 6), headMat));
    tipFront.rotation.x = Math.PI * 0.56;
    tipFront.position.set(0, 18.2, 5.9);
    const tipBack = addShadow(new THREE.Mesh(new THREE.ConeGeometry(1.55, 8.2, 6), headMat));
    tipBack.rotation.x = -Math.PI * 0.56;
    tipBack.position.set(0, 18.3, -5.1);
    g.add(shaft, wrap, pommel, hub, tipFront, tipBack);
    addTierRuneCollar(15.6);
  } else if (kind === 'hoe') {
    // Pala agrícola reforzada con mango, cuello metálico y hoja puntiaguda
    const shaft = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.22, 21.5, 8), woodMat));
    shaft.position.y = 7.8;
    const wrap = new THREE.Mesh(new THREE.CylinderGeometry(1.32, 1.32, 5.8, 8), gripMat);
    wrap.position.y = 0.5;
    const handleBar = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 5.2, 6), gripMat));
    handleBar.rotation.z = Math.PI / 2;
    handleBar.position.y = -3.2;
    const socket = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.3, 4.2, 8), accentMat));
    socket.position.y = 18.2;
    const spade = addShadow(new THREE.Mesh(new THREE.BoxGeometry(6.4, 7.6, 1.1), headMat));
    spade.position.set(0, 22.8, 0.6);
    spade.rotation.x = 0.14;
    const rib = new THREE.Mesh(new THREE.BoxGeometry(1.3, 6.2, 1.5), accentMat);
    rib.position.set(0, 22.2, 0.8);
    rib.rotation.x = 0.14;
    const tip = addShadow(new THREE.Mesh(new THREE.ConeGeometry(4.4, 4.4, 4), headMat));
    tip.rotation.y = Math.PI / 4;
    tip.scale.set(1.02, 1, 0.25);
    tip.position.set(0, 28.4, 1.2);
    g.add(shaft, wrap, handleBar, socket, spade, rib, tip);
    addTierRuneCollar(16.0);
  } else if (kind === 'hammer') {
    const shaft = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.28, 22, 8), woodMat));
    shaft.position.y = 8;
    const wrap = new THREE.Mesh(new THREE.CylinderGeometry(1.36, 1.36, 6, 8), gripMat);
    wrap.position.y = 0.5;
    const head = addShadow(new THREE.Mesh(new THREE.BoxGeometry(5.0, 5.0, 10.6), headMat));
    head.position.set(0, 18.2, 0);
    const band = new THREE.Mesh(new THREE.BoxGeometry(5.4, 5.4, 2.2), accentMat);
    band.position.set(0, 18.2, 0);
    g.add(shaft, wrap, head, band);
    addTierRuneCollar(14.6);
  } else if (kind === 'rod') {
    const pole = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.42, 1.1, 33, 8), woodMat));
    pole.position.y = 14;
    const wrap = new THREE.Mesh(new THREE.CylinderGeometry(1.26, 1.26, 6.2, 8), gripMat);
    wrap.position.y = 0.5;
    const reel = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.75, 1.4, 10), accentMat);
    reel.rotation.z = Math.PI / 2;
    reel.position.set(0, 4.8, 1.4);
    for (const ry of [12, 20, 28]) {
      const eye = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.14, 5, 8), accentMat);
      eye.position.set(0, ry, 0.9);
      g.add(eye);
    }
    const line = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 13, 4), stdMat(0xe5e7eb, 0.5, 0.1));
    line.position.set(0, 23.8, 1.3);
    const lureColor = safeTier >= 5 ? 0x38bdf8 : safeTier >= 3 ? 0xfacc15 : 0xef4444;
    const bobber = new THREE.Mesh(
      new THREE.SphereGeometry(1.45, 8, 8),
      stdMat(lureColor, 0.25, 0.35, safeTier >= 3 ? lureColor : 0, safeTier >= 3 ? 0.65 : 0)
    );
    bobber.position.set(0, 17.0, 1.3);
    g.add(pole, wrap, reel, line, bobber);
    addTierRuneCollar(6.8);
  } else if (kind === 'spear') {
    const shaft = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.96, 30, 8), woodMat));
    shaft.position.y = 12;
    const wrap = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.12, 6.2, 8), gripMat);
    wrap.position.y = 0.5;
    const lash = new THREE.Mesh(new THREE.CylinderGeometry(1.16, 1.16, 2.2, 8), gripMat);
    lash.position.y = 26.2;
    const tip = addShadow(new THREE.Mesh(new THREE.ConeGeometry(2.35, 8.8, 4), headMat));
    tip.scale.set(0.72, 1, 1.15);
    tip.position.y = 31.4;
    g.add(shaft, wrap, lash, tip);
  } else {
    // Maza / Arma de respaldo con brillo por mejora y engarce de gema
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.15, 7.6, 8), gripMat);
    grip.position.y = 0.5;
    const shaft = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.05, 16, 8), woodMat));
    shaft.position.y = 11;
    const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(1.8, 0), accentMat);
    pommel.position.y = -3.8;
    const head = addShadow(new THREE.Mesh(new THREE.DodecahedronGeometry(4.4, 0), headMat));
    head.position.y = 20.5;
    const flangeRing = new THREE.Mesh(new THREE.TorusGeometry(3.8, 0.75, 6, 8), accentMat);
    flangeRing.rotation.x = Math.PI / 2;
    flangeRing.position.y = 20.5;
    g.add(grip, shaft, pommel, head, flangeRing);

    if (refineCfg && refineCfg.aura > 0) {
      const auraMat = new THREE.MeshBasicMaterial({
        color: refineCfg.emissive,
        transparent: true,
        opacity: refineCfg.aura,
        depthWrite: false
      });
      const auraSphere = new THREE.Mesh(new THREE.SphereGeometry(5.6, 10, 8), auraMat);
      auraSphere.position.y = 20.5;
      g.add(auraSphere);
    }

    if (gemColorHex) {
      const gemMat = stdMat(gemColorHex, 0.12, 0.3, gemColorHex, 1.1);
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(2.1, 0), gemMat);
      gem.position.set(0, 25.6, 0);
      g.add(gem);
    }
  }

  return g;
}

// ============================================================================
// 5. PARCELAS DE GRANJA 3D (SOLO ISLA PRIVADA)
// ============================================================================
export function createFarmPlotMesh3D(plot) {
  const g = new THREE.Group();
  g.position.set(plot.x, 0, plot.y);

  const frame = addShadow(
    new THREE.Mesh(new THREE.BoxGeometry(50, 4, 38), stdMat(0x5c4b37, 0.9, 0.02)),
    false,
    true
  );
  frame.position.y = 1.5;
  const soil = addShadow(
    new THREE.Mesh(new THREE.BoxGeometry(44, 4.4, 32), stdMat(0x4e311a, 0.95, 0.01)),
    false,
    true
  );
  soil.position.y = 1.8;

  const sproutGrp = new THREE.Group();
  const midGrp = new THREE.Group();
  const ripeGrp = new THREE.Group();

  const sproutMat = stdMat(0x84cc16, 0.8, 0.02);
  const midMat = stdMat(0x4d9a38, 0.8, 0.02);
  const ripeMat = new THREE.MeshStandardMaterial({
    color: 0xf5c84c,
    roughness: 0.65,
    emissive: 0xb45309,
    emissiveIntensity: 0.25
  });

  for (const ox of [-12, 0, 12]) {
    for (const oz of [-7, 7]) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(2.6, 6, 6), sproutMat);
      s.position.set(ox, 5, oz);
      sproutGrp.add(s);

      const m = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 2.2, 12, 6), midMat);
      m.position.set(ox, 9, oz);
      midGrp.add(m);

      const r = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 1.8, 19, 6), ripeMat);
      r.position.set(ox, 12.5, oz);
      ripeGrp.add(r);
    }
  }

  sproutGrp.visible = false;
  midGrp.visible = false;
  ripeGrp.visible = false;
  g.add(frame, soil, sproutGrp, midGrp, ripeGrp);

  return {
    group: g,
    update(crop, now, timeSec) {
      if (!crop) {
        sproutGrp.visible = false;
        midGrp.visible = false;
        ripeGrp.visible = false;
        return;
      }
      const pct = Math.min(1, ((now - crop.plantedAt) / 1000) / crop.growSeconds);
      sproutGrp.visible = pct < 0.4;
      midGrp.visible = pct >= 0.4 && pct < 1;
      ripeGrp.visible = pct >= 1;
      if (ripeGrp.visible) {
        ripeMat.color.set(
          crop.growsInto === 'cafe'
            ? '#9333ea'
            : crop.growsInto === 'especias'
              ? '#e11d48'
              : crop.growsInto === 'algodon'
                ? '#e2e8f0'
                : '#f5c84c'
        );
        ripeGrp.rotation.z = Math.sin(timeSec * 3 + plot.x) * 0.06;
      }
    }
  };
}

// ============================================================================
// 6. ARMADURAS 3D PROCEDURALES (compatibilidad si una pieza declara visualMat)
// ============================================================================
export function createProceduralArmorPiece3D(slot, pieceDef) {
  if (!pieceDef || pieceDef.id === 'none' || !pieceDef.visualMat) return null;
  const vm = pieceDef.visualMat;
  const mainMat = stdMat(vm.primary ?? 0x8f6336, vm.roughness ?? 0.52, vm.metalness ?? 0.45);
  const trimMat = stdMat(vm.trim ?? 0xc49547, 0.38, 0.68);
  const g = new THREE.Group();

  if (slot === 'helmet') {
    const dome = addShadow(
      new THREE.Mesh(new THREE.SphereGeometry(0.46, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.65), mainMat)
    );
    dome.position.y = 0.08;
    const band = addShadow(new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.045, 6, 16), trimMat));
    band.rotation.x = Math.PI / 2;
    band.position.y = 0.02;
    const cheekL = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.32, 0.34), mainMat));
    cheekL.position.set(-0.37, -0.1, 0.08);
    const cheekR = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.32, 0.34), mainMat));
    cheekR.position.set(0.37, -0.1, 0.08);
    g.add(dome, band, cheekL, cheekR);
    if (vm.crest) {
      const crestMat = stdMat(vm.crest, 0.72, 0.06);
      const crest = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.36, 0.72), crestMat));
      crest.position.set(0, 0.52, -0.08);
      g.add(crest);
    }
  } else if (slot === 'chest') {
    const plate = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.25, 0.62, 10), mainMat));
    plate.scale.set(1.15, 1, 0.76);
    plate.position.y = 0.06;
    const belt = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.11, 10), trimMat));
    belt.scale.set(1.15, 1, 0.78);
    belt.position.y = -0.22;
    const pauldronL = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), trimMat));
    pauldronL.position.set(-0.34, 0.26, 0);
    const pauldronR = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), trimMat));
    pauldronR.position.set(0.34, 0.26, 0);
    g.add(plate, belt, pauldronL, pauldronR);
    if (vm.cloak) {
      const cloakMat = new THREE.MeshStandardMaterial({
        color: vm.cloak,
        roughness: 0.78,
        metalness: 0.05,
        side: THREE.DoubleSide
      });
      const cape = addShadow(new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.78), cloakMat));
      cape.position.set(0, -0.08, -0.25);
      cape.rotation.x = 0.18;
      g.add(cape);
    }
  } else if (slot === 'gauntlets') {
    const cuff = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.14, 0.56, 8), mainMat));
    const rim = addShadow(new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.025, 6, 12), trimMat));
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.24;
    g.add(cuff, rim);
  } else if (slot === 'legs') {
    const thigh = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.18, 0.58, 8), mainMat));
    const knee = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), trimMat));
    knee.position.set(0, -0.26, 0.12);
    g.add(thigh, knee);
  } else if (slot === 'boots') {
    const shin = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.14, 0.52, 8), mainMat));
    const toe = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.34), trimMat));
    toe.position.set(0, -0.26, 0.08);
    g.add(shin, toe);
  } else if (slot === 'shield') {
    const disc = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.08, 16), mainMat));
    disc.rotation.x = Math.PI / 2;
    const rim = addShadow(new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.036, 6, 18), trimMat));
    const boss = addShadow(
      new THREE.Mesh(
        new THREE.SphereGeometry(0.12, 10, 8),
        stdMat(vm.boss ?? vm.trim ?? 0xe2bc6b, 0.28, 0.82)
      )
    );
    boss.position.z = 0.05;
    g.add(disc, rim, boss);
  } else {
    return null;
  }

  return g;
}

// ============================================================================
// 7. BOTÍN FÍSICO EN EL SUELO (ORO, PERGAMINOS DE RECETA, POCIONES, EQUIPO)
// ============================================================================
export function createLootMesh3D(lootEnt) {
  const g = new THREE.Group();
  const rarColorHex =
    parseInt((lootEnt.rarityInfo?.color || '#f0ede6').replace('#', ''), 16) || 0xf0ede6;

  // Pergamino de Receta (Botín de Monstruos Finales)
  if (lootEnt.isRecipeScroll || lootEnt.soundKind === 'scroll') {
    const paperMat = stdMat(0xf5e6c4, 0.62, 0.05, 0xf59e0b, 0.28);
    const goldCapMat = stdMat(0xfacc15, 0.26, 0.88, 0xd97706, 0.35);
    const sealMat = stdMat(0xdc2626, 0.38, 0.15, 0x991b1b, 0.4);

    const roll = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.5, 11.5, 10), paperMat));
    roll.rotation.z = Math.PI / 2;
    roll.position.y = 3.4;

    const capL = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 2.8, 1.3, 10), goldCapMat);
    capL.rotation.z = Math.PI / 2;
    capL.position.set(-5.8, 3.4, 0);

    const capR = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 2.8, 1.3, 10), goldCapMat);
    capR.rotation.z = Math.PI / 2;
    capR.position.set(5.8, 3.4, 0);

    const ribbon = new THREE.Mesh(new THREE.TorusGeometry(2.65, 0.45, 6, 12), sealMat);
    ribbon.rotation.y = Math.PI / 2;
    ribbon.position.set(0, 3.4, 0);

    const waxSeal = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 0.8, 10), sealMat);
    waxSeal.position.set(0, 5.9, 0);

    const shimmer = new THREE.Mesh(
      new THREE.RingGeometry(7.2, 10.6, 20),
      new THREE.MeshBasicMaterial({
        color: 0xfde047,
        transparent: true,
        opacity: 0.62,
        side: THREE.DoubleSide,
        depthWrite: false
      })
    );
    shimmer.rotation.x = -Math.PI / 2;
    shimmer.position.y = 0.6;

    g.add(roll, capL, capR, ribbon, waxSeal, shimmer);
    g.userData.shimmer = shimmer;
    return g;
  }

  if (lootEnt.kind === 'gold') {
    const goldMat = stdMat(0xf5c84c, 0.24, 0.88, 0x996515, 0.25);
    const tier = lootEnt.scaleTier || 1;
    if (tier === 1) {
      const coin = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 1.1, 10), goldMat));
      coin.position.y = 0.8;
      g.add(coin);
    } else if (tier === 2) {
      const offsets = [
        [-2.6, 0.7, -1.5],
        [2.4, 0.7, 1.4],
        [0, 1.6, 0],
        [-1.2, 0.7, 2.6]
      ];
      for (const [ox, oy, oz] of offsets) {
        const c = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(3.0, 3.0, 1.1, 10), goldMat));
        c.position.set(ox, oy, oz);
        g.add(c);
      }
    } else {
      const mound = addShadow(new THREE.Mesh(new THREE.ConeGeometry(7.2, 5.2, 10), goldMat));
      mound.position.y = 2.6;
      g.add(mound);
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        const c = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(2.8, 2.8, 1.2, 8), goldMat));
        c.position.set(Math.cos(a) * 5.2, 0.8 + (k % 2) * 0.9, Math.sin(a) * 5.2);
        g.add(c);
      }
      const shimmer = new THREE.Mesh(
        new THREE.RingGeometry(7.2, 10.2, 18),
        new THREE.MeshBasicMaterial({
          color: 0xfacc15,
          transparent: true,
          opacity: 0.48,
          side: THREE.DoubleSide,
          depthWrite: false
        })
      );
      shimmer.rotation.x = -Math.PI / 2;
      shimmer.position.y = 0.5;
      g.add(shimmer);
      g.userData.shimmer = shimmer;
    }
    return g;
  }

  if (lootEnt.soundKind === 'glass') {
    const liquidMat = stdMat(0xdc382c, 0.2, 0.12, 0x991b1b, 0.55);
    const body = addShadow(new THREE.Mesh(new THREE.SphereGeometry(4.2, 10, 8), liquidMat));
    body.position.y = 4.2;
    const neck = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.8, 3.2, 8), stdMat(0xdbeafe, 0.15, 0.1)));
    neck.position.y = 8.4;
    const cork = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.3, 1.4, 6), stdMat(0x8c5628, 0.85, 0));
    cork.position.y = 10.4;
    g.add(body, neck, cork);
    return g;
  }

  if (lootEnt.kind === 'gear') {
    const metalMat = stdMat(0xb8893c, 0.28, 0.82, rarColorHex, 0.24);
    const base = addShadow(new THREE.Mesh(new THREE.BoxGeometry(10.8, 3.6, 7.8), metalMat));
    base.position.y = 2.0;
    const trim = new THREE.Mesh(new THREE.BoxGeometry(11.4, 1.3, 2.4), stdMat(0x4a3319, 0.65, 0.3));
    trim.position.y = 3.5;
    const glow = new THREE.Mesh(
      new THREE.RingGeometry(7.2, 9.8, 18),
      new THREE.MeshBasicMaterial({
        color: rarColorHex,
        transparent: true,
        opacity: 0.52,
        side: THREE.DoubleSide,
        depthWrite: false
      })
    );
    glow.rotation.x = -Math.PI / 2;
    glow.position.y = 0.5;
    g.add(base, trim, glow);
    g.userData.shimmer = glow;
    return g;
  }

  const parcelMat = stdMat(
    lootEnt.scaleTier >= 2 ? 0xa37c3b : 0x7c5c3e,
    0.58,
    lootEnt.scaleTier >= 2 ? 0.62 : 0.18,
    rarColorHex,
    0.16
  );
  const box = addShadow(new THREE.Mesh(new THREE.OctahedronGeometry(4.6, 0), parcelMat));
  box.scale.set(1.2, 0.65, 0.9);
  box.position.y = 3.0;
  g.add(box);
  return g;
}
