import * as THREE from 'three';
import { CONFIG } from '../config/constants.js';
import { GameData, state, getPlayerStats, getIslandConstructions } from '../core/state.js';
import { combat } from '../systems/combat.js';
import { building } from '../systems/building.js';
import { refuge } from '../systems/refuge.js';
import { worldLoot } from '../systems/loot.js';
import { bakeIslandTerrain } from './textures.js';
import { modelLoader, HERO_ANIM_CONFIG, syncHeroVisualEquipment } from './modelLoader.js';
import {
  createHeroRig3D,
  createEnemyRig3D,
  createNpcMesh3D,
  createTownBuildingMesh3D,
  createConstructionMesh3D,
  createRuinMesh3D,
  createNodeMesh3D,
  createFarmPlotMesh3D,
  createHeldItemMesh3D,
  createProceduralArmorPiece3D,
  createLootMesh3D,
  lerpAngle
} from './meshes3d.js';

export class GameRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.w = window.innerWidth;
    this.h = window.innerHeight;
    this.camera = { x: 0, y: 0, shake: 0 };
    this.minimapTop = 148;
    this.lastTime = 0;

    // 1. WebGLRenderer optimizado para GPU móvil con exposición luminosa
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance'
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.setSize(this.w, this.h, false);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.38;

    // 2. Escena + Cámara Isométrica ARPG (alejada 2x)
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0b3b5b);
    this.scene.fog = new THREE.Fog(0x0b3b5b, 1600, 3800);

    this.cam3d = new THREE.PerspectiveCamera(42, this.w / this.h, 60, 4600);
    this.camTarget = new THREE.Vector3(800, 0, 600);

    // Raycaster para screenToWorld exacto sobre el plano del suelo (y = 0)
    this.raycaster = new THREE.Raycaster();
    this.ndc = new THREE.Vector2();
    this.groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this.rayHit = new THREE.Vector3();
    this.projVec = new THREE.Vector3();

    // 3. Iluminación Mediterránea Día/Noche brillante + Antorchas con decay=0
    this.ambientLight = new THREE.AmbientLight(0xfff4e0, 0.55);
    this.scene.add(this.ambientLight);

    this.hemiLight = new THREE.HemisphereLight(0xfff8e6, 0x627358, 1.35);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff3d6, 2.2);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 80;
    this.sunLight.shadow.camera.far = 2400;
    const d = 840;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0006;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Antorcha del héroe (decay=0 para iluminación clara en Three.js r170)
    this.heroTorch = new THREE.PointLight(0xffc26b, 0, 380, 0);
    this.scene.add(this.heroTorch);

    // Pool de 4 antorchas de ciudad/edificios para atardecer y noche
    this.townLights = [];
    for (let i = 0; i < 4; i++) {
      const pl = new THREE.PointLight(0xffa94d, 0, 340, 0);
      this.scene.add(pl);
      this.townLights.push(pl);
    }

    // 4. Grupos de escena
    this.islandGroup = new THREE.Group();
    this.dynamicGroup = new THREE.Group();
    this.fxGroup = new THREE.Group();
    this.scene.add(this.islandGroup, this.dynamicGroup, this.fxGroup);

    // Océano amplio bajo la isla (sin bordes visibles al alejar 2x)
    this.oceanMat = new THREE.MeshStandardMaterial({
      color: 0x0c5b82,
      roughness: 0.28,
      metalness: 0.3
    });
    this.oceanMesh = new THREE.Mesh(new THREE.PlaneGeometry(9500, 9500), this.oceanMat);
    this.oceanMesh.rotation.x = -Math.PI / 2;
    this.oceanMesh.position.y = -3.5;
    this.oceanMesh.receiveShadow = true;
    this.scene.add(this.oceanMesh);

    // 5. Rig del Héroe + Mapas de instancias activas
    this.terrainTexCache = new Map();
    this.heroRig = createHeroRig3D();
    this.dynamicGroup.add(this.heroRig.root);
    this.enemyRigs = new Map();
    this.lootMeshes = new Map();
    this.lootLabelBoxes = [];
    this.nodeMeshes = new Map();
    this.constructionMeshes = new Map();
    this.farmMeshes = new Map();
    this.fishingRipples = [];

    this.setupGroundIndicators();

    // 6. Capa 2D Overlay para HP bars, textos flotantes, partículas y minimapa
    this.overlayCanvas = document.createElement('canvas');
    this.overlayCanvas.id = 'hudOverlayCanvas';
    this.overlayCanvas.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:5;';
    document.body.insertBefore(this.overlayCanvas, this.canvas.nextSibling);
    this.octx = this.overlayCanvas.getContext('2d');

    modelLoader.onModelReady((key) => this.onMeshyModelReady(key));
    modelLoader.preloadEnabled();

    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  setupGroundIndicators() {
    this.targetRingMat = new THREE.MeshBasicMaterial({
      color: 0xf5c85b,
      transparent: true,
      opacity: 0.86,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    this.targetRing = new THREE.Mesh(new THREE.RingGeometry(22, 28, 28), this.targetRingMat);
    this.targetRing.rotation.x = -Math.PI / 2;
    this.targetRing.position.y = 1.8;
    this.targetRing.visible = false;
    this.fxGroup.add(this.targetRing);

    this.moveRippleMat = new THREE.MeshBasicMaterial({
      color: 0xf5c85b,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    this.moveRipple = new THREE.Mesh(new THREE.RingGeometry(11, 16, 24), this.moveRippleMat);
    this.moveRipple.rotation.x = -Math.PI / 2;
    this.moveRipple.position.y = 1.5;
    this.moveRipple.visible = false;
    this.fxGroup.add(this.moveRipple);

    this.buildGhostMat = new THREE.MeshBasicMaterial({
      color: 0x56c286,
      transparent: true,
      opacity: 0.45,
      depthWrite: false
    });
    this.buildGhostBox = new THREE.Mesh(new THREE.BoxGeometry(1, 34, 1), this.buildGhostMat);
    this.buildGhostBox.position.y = 17;
    this.buildGhostBox.visible = false;
    this.fxGroup.add(this.buildGhostBox);

    this.telegraphPool = [];
    this.slashPool = [];
    this.projPool = [];
    this.arcGeo = new THREE.RingGeometry(0.58, 1.0, 18, 1, -Math.PI * 0.45, Math.PI * 0.9);
    this.ringGeo = new THREE.RingGeometry(0.62, 1.0, 28);
  }

  onMeshyModelReady(key) {
    if (key === 'hero') {
      const glbInst = modelLoader.createInstance('hero');
      if (glbInst) {
        this.dynamicGroup.remove(this.heroRig.root);
        this.heroRig = glbInst;
        this.dynamicGroup.add(this.heroRig.root);
      }
    } else {
      for (const [uid, rig] of this.enemyRigs.entries()) {
        if (rig.enemyType === key && !rig.isGLB) {
          this.dynamicGroup.remove(rig.root);
          this.enemyRigs.delete(uid);
        }
      }
      for (const [uid, mesh] of this.constructionMeshes.entries()) {
        if (mesh.userData?.constructionType === key && !mesh.userData?.isGLB) {
          this.islandGroup.remove(mesh);
          this.constructionMeshes.delete(uid);
        }
      }
    }
  }

  resize() {
    this.w = window.innerWidth;
    this.h = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);

    this.cam3d.aspect = this.w / Math.max(1, this.h);
    this.cam3d.updateProjectionMatrix();
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(this.w, this.h, false);

    this.overlayCanvas.width = Math.floor(this.w * dpr);
    this.overlayCanvas.height = Math.floor(this.h * dpr);
    this.octx.setTransform(dpr, 0, 0, dpr, 0, 0);

    this.updateMinimapAnchor();
  }

  updateMinimapAnchor() {
    const ticker = document.getElementById('hud-ticker') || document.querySelector('.economy-ticker');
    if (ticker) {
      const rect = ticker.getBoundingClientRect();
      if (rect.bottom > 40) {
        this.minimapTop = Math.round(rect.bottom + 10);
        return;
      }
    }
    this.minimapTop = this.w < 780 ? 150 : 104;
  }

  disposeGroupGeometries(group) {
    group.traverse((child) => {
      if (child.isMesh && child.geometry) {
        child.geometry.dispose();
      }
    });
  }

  prepareIsland(island) {
    this.disposeGroupGeometries(this.islandGroup);
    this.islandGroup.clear();
    for (const rig of this.enemyRigs.values()) this.dynamicGroup.remove(rig.root);
    this.enemyRigs.clear();
    for (const lm of this.lootMeshes.values()) this.dynamicGroup.remove(lm);
    this.lootMeshes.clear();
    this.lootLabelBoxes = [];
    this.nodeMeshes.clear();
    this.constructionMeshes.clear();
    this.farmMeshes.clear();
    this.fishingRipples = [];

    let tex = this.terrainTexCache.get(island.id);
    if (!tex) {
      const bakedCanvas = bakeIslandTerrain(island);
      tex = new THREE.CanvasTexture(bakedCanvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      this.terrainTexCache.set(island.id, tex);
    }

    const groundGeo = new THREE.PlaneGeometry(island.size.w, island.size.h);
    const groundMat = new THREE.MeshStandardMaterial({
      map: tex,
      transparent: true,
      roughness: 0.9,
      metalness: 0.03
    });
    const groundMesh = new THREE.Mesh(groundGeo, groundMat);
    groundMesh.rotation.x = -Math.PI / 2;
    groundMesh.position.set(island.size.w / 2, 0, island.size.h / 2);
    groundMesh.receiveShadow = true;
    this.islandGroup.add(groundMesh);

    const deepColor = new THREE.Color(island.palette.waterDeep || '#0b3b5b');
    this.oceanMat.color.copy(deepColor);
    this.scene.background = deepColor.clone();
    this.scene.fog.color.copy(deepColor);

    for (const b of island.buildings || []) {
      this.islandGroup.add(createTownBuildingMesh3D(b));
    }

    for (const r of island.ruins || []) {
      this.islandGroup.add(createRuinMesh3D(r));
    }

    for (const npc of island.npcs || []) {
      this.islandGroup.add(createNpcMesh3D(npc));
    }

    const fishMat = new THREE.MeshBasicMaterial({
      color: 0xbaf0ff,
      transparent: true,
      opacity: 0.58,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    for (const spot of island.resources?.fish || []) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(12, 16, 22), fishMat.clone());
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(spot.x, 1.2, spot.y);
      this.islandGroup.add(ring);
      this.fishingRipples.push({ mesh: ring, phase: spot.x * 0.05 });
    }

    // Ubicar antorchas fijas en los edificios principales de la isla
    const litBuildings = (island.buildings || []).filter((b) => b.type !== 'dock');
    for (let i = 0; i < this.townLights.length; i++) {
      const b = litBuildings[i];
      if (b) {
        this.townLights[i].position.set(b.x + b.w / 2, 65, b.y + b.h + 18);
        this.townLights[i].userData.active = true;
      } else {
        this.townLights[i].intensity = 0;
        this.townLights[i].userData.active = false;
      }
    }

    this.updateMinimapAnchor();
  }

  snapCameraTo(wx, wy) {
    this.camTarget.set(wx, 0, wy);
    this.camera.x = wx - this.w / 2;
    this.camera.y = wy - this.h / 2;
    this.applyCameraTransform(0, 0);
  }

  applyCameraTransform(shakeX, shakeZ) {
    // Cámara alejada 2x para visión amplia ARPG/MMO
    const zoomScale = this.w < 720 ? 1.12 : 1.0;
    const height = 870 * zoomScale;
    const distZ = 690 * zoomScale;
    this.cam3d.position.set(
      this.camTarget.x + shakeX,
      height,
      this.camTarget.z + distZ + shakeZ
    );
    this.cam3d.lookAt(this.camTarget.x + shakeX * 0.4, 10, this.camTarget.z + shakeZ * 0.4);
  }

  screenToWorld(sx, sy) {
    this.ndc.x = (sx / Math.max(1, this.w)) * 2 - 1;
    this.ndc.y = -(sy / Math.max(1, this.h)) * 2 + 1;
    this.raycaster.setFromCamera(this.ndc, this.cam3d);
    const hit = this.raycaster.ray.intersectPlane(this.groundPlane, this.rayHit);
    if (hit) {
      return { x: hit.x, y: hit.z };
    }
    return { x: this.camTarget.x, y: this.camTarget.z };
  }

  projectToScreen(wx, wy, wz) {
    this.projVec.set(wx, wy, wz).project(this.cam3d);
    if (this.projVec.z > 1) return null;
    return {
      x: (this.projVec.x * 0.5 + 0.5) * this.w,
      y: (-this.projVec.y * 0.5 + 0.5) * this.h
    };
  }

  triggerShake(amount = 5) {
    this.camera.shake = Math.max(this.camera.shake, amount);
  }

  getNightStrength() {
    const tod = state.timeOfDay;
    if (tod >= 0.72 && tod <= 0.85) return (tod - 0.72) / 0.13;
    if (tod > 0.85 || tod < 0.14) return 1.0;
    if (tod >= 0.14 && tod < 0.24) return 1 - (tod - 0.14) / 0.1;
    return 0;
  }

  syncWorldEntities(world, timeSec, dt) {
    const isl = world.island;
    const now = Date.now();

    for (let i = 0; i < world.nodes.length; i++) {
      const n = world.nodes[i];
      let entry = this.nodeMeshes.get(n);
      if (!entry) {
        entry = createNodeMesh3D(n);
        this.islandGroup.add(entry.group);
        this.nodeMeshes.set(n, entry);
      }
      entry.update(n, timeSec);
    }

    const farmState = state.farms[isl.id] || {};
    const activeFarmKeys = new Set();
    for (const plot of world.getAllFarmPlots()) {
      activeFarmKeys.add(plot.key);
      let entry = this.farmMeshes.get(plot.key);
      if (!entry) {
        entry = createFarmPlotMesh3D(plot);
        this.islandGroup.add(entry.group);
        this.farmMeshes.set(plot.key, entry);
      }
      entry.update(farmState[plot.key], now, timeSec);
    }
    for (const [key, entry] of this.farmMeshes.entries()) {
      if (!activeFarmKeys.has(key)) {
        this.islandGroup.remove(entry.group);
        this.farmMeshes.delete(key);
      }
    }

    const constructions = getIslandConstructions(isl.id);
    const activeUids = new Set();
    for (const c of constructions) {
      const def = GameData.buildingMap[c.type];
      if (!def || def.isFarmPlot) continue;
      activeUids.add(c.uid);
      let mesh = this.constructionMeshes.get(c.uid);
      const curLv = c.level || 1;
      if (mesh && !mesh.userData.isGLB && mesh.userData.builtLevel !== curLv) {
        this.islandGroup.remove(mesh);
        this.constructionMeshes.delete(c.uid);
        mesh = null;
      }
      if (!mesh) {
        if (modelLoader.hasReadyModel(c.type)) {
          const glbInst = modelLoader.createInstance(c.type);
          mesh = glbInst.root;
          mesh.position.set(c.x, 0, c.y);
          mesh.userData.isGLB = true;
          mesh.userData.builtLevel = curLv;
          mesh.userData.labelY = (def.h || 52) + 10;
        } else {
          mesh = createConstructionMesh3D(c, def);
        }
        mesh.userData.constructionType = c.type;
        this.islandGroup.add(mesh);
        this.constructionMeshes.set(c.uid, mesh);
      }
      if (mesh.userData.spinTarget) {
        const baseY = mesh.userData.spinBaseY ?? 34;
        mesh.userData.spinTarget.rotation.y = timeSec * 1.4;
        mesh.userData.spinTarget.position.y = baseY + Math.sin(timeSec * 3) * 3;
      }
      if (mesh.userData.flameTarget) {
        if (mesh.userData.isFurnace) {
          const lit = refuge.isFurnaceLit(c.uid);
          mesh.userData.flameTarget.visible = lit;
          if (lit) {
            const flk = 0.85 + Math.sin(timeSec * 14 + c.x) * 0.22;
            mesh.userData.flameTarget.scale.set(0.95 + Math.cos(timeSec * 10) * 0.1, flk, 0.95 + Math.sin(timeSec * 10) * 0.1);
          }
        } else {
          const flk = 0.88 + Math.sin(timeSec * 11 + c.x) * 0.16;
          mesh.userData.flameTarget.scale.set(0.92 + Math.cos(timeSec * 9) * 0.08, flk, 0.92 + Math.sin(timeSec * 9) * 0.08);
        }
      }
    }
    for (const [uid, mesh] of this.constructionMeshes.entries()) {
      if (!activeUids.has(uid)) {
        this.islandGroup.remove(mesh);
        this.constructionMeshes.delete(uid);
      }
    }

    const stats = getPlayerStats();
    if (this.heroRig.isGLB) {
      const p = world.player;
      const targetRot = Math.PI / 2 - (p.angle ?? Math.PI / 2);
      const turnRate = p.locoMode === 'run' ? 9.5 : 11.5;
      this.heroRig.root.position.set(p.x, 0, p.y);
      this.heroRig.root.rotation.y = lerpAngle(this.heroRig.root.rotation.y, targetRot, dt * turnRate);

      // Animación analógica progresiva: Idle_9 <-> Walking (timeScale 0.45..1.0) <-> Running (0.86..1.02) y Right_Hand_Sword_Slash
      if (p.swingTimer > 0) {
        const isNewSwing = p.swingSeq !== this.heroRig._lastSwingSeq;
        this.heroRig._lastSwingSeq = p.swingSeq;
        this.heroRig.setAnimation('attack', isNewSwing, {
          timeScale: HERO_ANIM_CONFIG.ATTACK_TIMESCALE,
          fadeDuration: 0.08
        });
      } else {
        const mag = p.moveMagnitude || 0;
        if (mag < HERO_ANIM_CONFIG.IDLE_DEADZONE) {
          p.locoMode = 'idle';
          this.heroRig.setAnimation('idle', false, { timeScale: 1.0, fadeDuration: 0.22 });
        } else {
          // Histéresis entre caminar (0.08..0.60) y correr (>0.60..1.0)
          if (p.locoMode === 'run') {
            if (mag < HERO_ANIM_CONFIG.RUN_TO_WALK) p.locoMode = 'walk';
          } else {
            p.locoMode = mag > HERO_ANIM_CONFIG.WALK_TO_RUN ? 'run' : 'walk';
          }

          if (p.locoMode === 'run') {
            const runT = Math.max(0, Math.min(1, (mag - HERO_ANIM_CONFIG.RUN_TO_WALK) / (1.0 - HERO_ANIM_CONFIG.RUN_TO_WALK)));
            const runScale =
              HERO_ANIM_CONFIG.RUN_TIMESCALE_MIN +
              runT * (HERO_ANIM_CONFIG.RUN_TIMESCALE_MAX - HERO_ANIM_CONFIG.RUN_TIMESCALE_MIN);
            this.heroRig.setAnimation('run', false, { timeScale: runScale, fadeDuration: 0.22 });
          } else {
            const walkT = Math.max(
              0,
              Math.min(1, (mag - HERO_ANIM_CONFIG.IDLE_DEADZONE) / (HERO_ANIM_CONFIG.WALK_TO_RUN - HERO_ANIM_CONFIG.IDLE_DEADZONE))
            );
            const walkScale =
              HERO_ANIM_CONFIG.WALK_TIMESCALE_MIN +
              walkT * (HERO_ANIM_CONFIG.WALK_TIMESCALE_MAX - HERO_ANIM_CONFIG.WALK_TIMESCALE_MIN);
            this.heroRig.setAnimation('walk', false, { timeScale: walkScale, fadeDuration: 0.18 });
          }
        }
      }

      // Equipamiento 3D unificado con el visor del inventario (GLB + Procedural WYSIWYG)
      syncHeroVisualEquipment(
        this.heroRig,
        state,
        stats,
        createHeldItemMesh3D,
        building.isBuildMode(),
        createProceduralArmorPiece3D
      );

      if (p.hitFlash > 0) {
        this.heroRig.setTint(0xff4433, 0.8);
      } else {
        this.heroRig.setTint(0x000000, 0);
        const isMythic = (stats.weapon?.tier || 1) >= 4 || (stats.weaponUpgradeLv || 1) >= 6 || (stats.armorUpgradeLv || 1) >= 6;
        this.heroRig.setRefineGlow(isMythic ? 9 : (stats.weaponUpgradeLv || 1) >= 4 ? 7 : 0, timeSec);
      }
      this.heroRig.update(dt);
    } else {
      this.heroRig.updateStyle(stats);
      this.heroRig.animate(world.player, timeSec, dt);
    }

    for (let i = 0; i < combat.enemies.length; i++) {
      const en = combat.enemies[i];
      let rig = this.enemyRigs.get(en.uid);
      if (!rig) {
        const def = GameData.enemies[en.type];
        if (!def) continue;
        rig = modelLoader.hasReadyModel(en.type)
          ? modelLoader.createInstance(en.type)
          : createEnemyRig3D(en.type, def, en);
        rig.enemyType = en.type;
        this.dynamicGroup.add(rig.root);
        this.enemyRigs.set(en.uid, rig);
      }

      if (rig.isGLB) {
        const visible = !en.dead || en.deathAnim > 0;
        rig.root.visible = visible;
        if (visible) {
          const targetRot = Math.PI / 2 - (en.angle ?? Math.PI / 2);
          rig.root.position.set(en.x, en.dead ? (en.deathZ || 0) : 0, en.y);
          rig.root.rotation.y = lerpAngle(rig.root.rotation.y, targetRot, dt * 10);
          rig.setAnimation(en.dead ? 'death' : en.attackAnimTimer > 0 ? 'attack' : 'walk');
          rig.setTint(en.hitFlash > 0 ? 0xffffff : 0x000000, en.hitFlash > 0 ? 0.75 : 0);
          rig.update(dt);
        }
      } else {
        rig.animate(en, timeSec, dt);
      }
    }

    // Sincronizar botín físico en el suelo (worldLoot)
    const activeLootUids = new Set();
    for (let i = 0; i < worldLoot.items.length; i++) {
      const it = worldLoot.items[i];
      activeLootUids.add(it.uid);
      let mesh = this.lootMeshes.get(it.uid);
      if (!mesh) {
        mesh = createLootMesh3D(it);
        this.dynamicGroup.add(mesh);
        this.lootMeshes.set(it.uid, mesh);
      }
      mesh.position.set(it.x, it.z, it.y);
      mesh.rotation.y = it.rotY;
      if (mesh.userData.shimmer) {
        mesh.userData.shimmer.rotation.z = timeSec * 1.6;
        mesh.userData.shimmer.scale.setScalar(0.95 + Math.sin(timeSec * 4 + i) * 0.08);
      }
    }
    for (const [uid, mesh] of this.lootMeshes.entries()) {
      if (!activeLootUids.has(uid)) {
        this.dynamicGroup.remove(mesh);
        this.lootMeshes.delete(uid);
      }
    }

    for (let i = 0; i < this.fishingRipples.length; i++) {
      const fr = this.fishingRipples[i];
      const sc = 0.7 + ((timeSec * 0.9 + fr.phase) % 1) * 1.1;
      fr.mesh.scale.setScalar(sc);
      fr.mesh.material.opacity = Math.max(0, 0.7 - (sc - 0.7) * 0.6);
    }
  }

  updateFX3D(world, timeSec) {
    if (world.nearestTarget && !building.isBuildMode()) {
      const t = world.nearestTarget;
      const isEnemy = t.kind === 'enemy';
      this.targetRing.visible = true;
      this.targetRing.position.set(t.x, 1.8, t.y);
      const pulse = 1 + Math.sin(timeSec * 6.5) * 0.08;
      this.targetRing.scale.setScalar(pulse);
      this.targetRingMat.color.setHex(isEnemy ? 0xef5347 : 0xf5c85b);
    } else {
      this.targetRing.visible = false;
    }

    if (world.moveTarget && world.moveTarget.ripple > 0) {
      const p = 1 - world.moveTarget.ripple;
      this.moveRipple.visible = true;
      this.moveRipple.position.set(world.moveTarget.x, 1.5, world.moveTarget.y);
      this.moveRipple.scale.setScalar(0.6 + p * 1.8);
      this.moveRippleMat.opacity = world.moveTarget.ripple * 0.82;
    } else {
      this.moveRipple.visible = false;
    }

    if (building.isBuildMode() && building.activeType) {
      const def = GameData.buildingMap[building.activeType];
      if (def) {
        this.buildGhostBox.visible = true;
        this.buildGhostBox.scale.set(def.w || 54, 1, def.h || 54);
        this.buildGhostBox.position.set(building.ghost.x, 17, building.ghost.y);
        this.buildGhostMat.color.setHex(building.ghost.valid ? 0x56c286 : 0xef5347);
      }
    } else {
      this.buildGhostBox.visible = false;
    }

    let tIdx = 0;
    for (let i = 0; i < combat.enemies.length; i++) {
      const en = combat.enemies[i];
      if (en.dead || en.windupTimer <= 0 || en.windupDuration <= 0) continue;
      let pair = this.telegraphPool[tIdx++];
      if (!pair) {
        const outerMat = new THREE.MeshBasicMaterial({ color: 0xf87171, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false });
        const innerMat = new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.48, side: THREE.DoubleSide, depthWrite: false });
        const outer = new THREE.Mesh(new THREE.CircleGeometry(1, 28), outerMat);
        outer.rotation.x = -Math.PI / 2;
        outer.position.y = 1.4;
        const inner = new THREE.Mesh(new THREE.CircleGeometry(1, 28), innerMat);
        inner.rotation.x = -Math.PI / 2;
        inner.position.y = 1.7;
        this.fxGroup.add(outer, inner);
        pair = { outer, inner, outerMat, innerMat };
        this.telegraphPool.push(pair);
      }
      const prog = Math.max(0.05, Math.min(1, 1 - en.windupTimer / en.windupDuration));
      const r = en.telegraphRadius || 32;
      pair.outer.visible = true;
      pair.inner.visible = true;
      pair.outer.position.set(en.telegraphX, 1.4, en.telegraphY);
      pair.outer.scale.setScalar(r);
      pair.inner.position.set(en.telegraphX, 1.7, en.telegraphY);
      pair.inner.scale.setScalar(r * prog);
      pair.innerMat.color.setHex(en.telegraphKind === 'slam' ? 0xf97316 : 0xef4444);
    }
    for (let i = tIdx; i < this.telegraphPool.length; i++) {
      this.telegraphPool[i].outer.visible = false;
      this.telegraphPool[i].inner.visible = false;
    }

    let sIdx = 0;
    for (let i = 0; i < world.slashEffects.length; i++) {
      const fx = world.slashEffects[i];
      const alpha = Math.max(0, Math.min(1, fx.life));
      if (alpha <= 0.01) continue;
      let mesh = this.slashPool[sIdx++];
      if (!mesh) {
        const mat = new THREE.MeshBasicMaterial({
          color: 0xf5c85b,
          transparent: true,
          opacity: 0.85,
          side: THREE.DoubleSide,
          depthWrite: false
        });
        mesh = new THREE.Mesh(this.ringGeo, mat);
        mesh.rotation.x = -Math.PI / 2;
        this.fxGroup.add(mesh);
        this.slashPool.push(mesh);
      }
      const isArc = fx.kind === 'arc';
      const targetGeo = isArc ? this.arcGeo : this.ringGeo;
      if (mesh.geometry !== targetGeo) mesh.geometry = targetGeo;
      mesh.visible = true;
      mesh.material.color.set(fx.color || '#f5c85b');
      mesh.material.opacity = alpha * 0.88;
      const expand = fx.kind === 'shockwave' ? 0.35 + (1 - alpha) * 0.85 : 0.85 + (1 - alpha) * 0.25;
      mesh.position.set(fx.x, fx.kind === 'shockwave' ? 2 : 18, fx.y);
      mesh.rotation.z = isArc ? -(fx.angle || 0) : timeSec * 6;
      mesh.scale.setScalar((fx.radius || 46) * expand);
    }
    for (let i = sIdx; i < this.slashPool.length; i++) {
      this.slashPool[i].visible = false;
    }

    let pIdx = 0;
    for (let i = 0; i < combat.projectiles.length; i++) {
      const pr = combat.projectiles[i];
      let mesh = this.projPool[pIdx++];
      if (!mesh) {
        mesh = new THREE.Mesh(
          new THREE.ConeGeometry(2.8, 18, 6),
          new THREE.MeshBasicMaterial({ color: 0xfef08a })
        );
        mesh.rotation.x = Math.PI / 2;
        this.fxGroup.add(mesh);
        this.projPool.push(mesh);
      }
      mesh.visible = true;
      mesh.material.color.set(pr.color || '#fef08a');
      if (pr.kind === 'bolt') {
        mesh.scale.set(1.7, 0.55, 1.7);
      } else {
        mesh.scale.set(1, 1, 1);
      }
      mesh.position.set(pr.x, 24, pr.y);
      mesh.rotation.z = -pr.angle + Math.PI / 2;
    }
    for (let i = pIdx; i < this.projPool.length; i++) {
      this.projPool[i].visible = false;
    }
  }

  hitTestLootLabel(sx, sy) {
    const pad = 8;
    for (let i = this.lootLabelBoxes.length - 1; i >= 0; i--) {
      const box = this.lootLabelBoxes[i];
      if (sx >= box.x - pad && sx <= box.x + box.w + pad && sy >= box.y - pad && sy <= box.y + box.h + pad) {
        return box.loot;
      }
    }
    return null;
  }

  updateLighting(world, nightStrength, timeSec) {
    const p = world.player;
    const tod = state.timeOfDay;
    const isDusk = tod > 0.56 && tod <= 0.78;
    const flicker = 0.94 + Math.sin(timeSec * 8.5) * 0.06;

    // El sol y su sombra siguen al jugador cubriendo toda la cámara alejada
    this.sunLight.position.set(p.x - 360, 680, p.y + 300);
    this.sunLight.target.position.set(p.x, 0, p.y);
    this.heroTorch.position.set(p.x, 62, p.y);

    if (nightStrength > 0.05) {
      // Noche de luna clara + antorchas cálidas (siempre 100% legible)
      this.sunLight.color.setHex(0x9ec5ff);
      this.sunLight.intensity = 2.1 - nightStrength * 0.75; // mínimo 1.35
      this.hemiLight.color.setHex(0x8bb6f2);
      this.hemiLight.groundColor.setHex(0x3f4959);
      this.hemiLight.intensity = 1.3 - nightStrength * 0.35; // mínimo 0.95
      this.ambientLight.color.setHex(0x98b9eb);
      this.ambientLight.intensity = 0.58 + nightStrength * 0.08;
      this.heroTorch.intensity = nightStrength * 2.4 * flicker;
    } else if (isDusk) {
      // Atardecer dorado cálido
      this.sunLight.color.setHex(0xffc37d);
      this.sunLight.intensity = 1.95;
      this.hemiLight.color.setHex(0xffe0b5);
      this.hemiLight.groundColor.setHex(0x5f5547);
      this.hemiLight.intensity = 1.22;
      this.ambientLight.color.setHex(0xffe4c4);
      this.ambientLight.intensity = 0.55;
      this.heroTorch.intensity = 0.9 * flicker;
    } else {
      // Día mediterráneo luminoso
      this.sunLight.color.setHex(0xfff4d9);
      this.sunLight.intensity = 2.25;
      this.hemiLight.color.setHex(0xfff9ea);
      this.hemiLight.groundColor.setHex(0x6c7d61);
      this.hemiLight.intensity = 1.38;
      this.ambientLight.color.setHex(0xfff5e4);
      this.ambientLight.intensity = 0.58;
      this.heroTorch.intensity = 0;
    }

    const townTorchPower = nightStrength > 0.05 ? nightStrength * 2.1 * flicker : isDusk ? 0.85 * flicker : 0;
    for (let i = 0; i < this.townLights.length; i++) {
      const tl = this.townLights[i];
      if (tl.userData.active) {
        tl.intensity = townTorchPower;
      }
    }
  }

  renderOverlay2D(world) {
    const ctx = this.octx;
    ctx.clearRect(0, 0, this.w, this.h);
    this.lootLabelBoxes = [];
    const isl = world.island;
    if (!isl) return;

    const drawPlaque = (sx, sy, label, borderColor = 'rgba(215, 168, 92, 0.55)', textColor = '#f7efe0') => {
      const tw = ctx.measureText(label).width + 14;
      ctx.fillStyle = 'rgba(14, 11, 8, 0.82)';
      ctx.beginPath();
      ctx.roundRect(sx - tw / 2, sy - 11, tw, 17, 5);
      ctx.fill();
      ctx.strokeStyle = borderColor;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = textColor;
      ctx.fillText(label, sx, sy + 1);
    };

    ctx.textAlign = 'center';

    const px = world.player.x;
    const py = world.player.y;

    // 0. Placas de edificios de la ciudad (solo al estar cerca)
    ctx.font = '700 10.5px Inter, system-ui, sans-serif';
    for (const b of isl.buildings || []) {
      const title = b.label || b.name;
      if (!title) continue;
      const bx = b.x + b.w / 2;
      const by = b.y + b.h / 2;
      if (Math.hypot(bx - px, by - py) > 175) continue;
      const yH = b.type === 'dock' ? 24 : 84;
      const pos = this.projectToScreen(bx, yH, by);
      if (!pos || pos.x < -80 || pos.x > this.w + 80 || pos.y < -30 || pos.y > this.h + 30) continue;
      drawPlaque(pos.x, pos.y, title, 'rgba(245, 200, 91, 0.65)', '#f6dfa4');
    }

    // 0.5. Placas de construcciones del jugador (solo al estar cerca)
    ctx.font = '600 10px Inter, system-ui, sans-serif';
    for (const c of getIslandConstructions(isl.id)) {
      const def = GameData.buildingMap[c.type];
      if (!def || def.isFarmPlot) continue;
      if (Math.hypot(c.x - px, c.y - py) > 165) continue;
      const mesh = this.constructionMeshes.get(c.uid);
      const labelY = mesh?.userData?.labelY || 58;
      const pos = this.projectToScreen(c.x, labelY, c.y);
      if (!pos || pos.x < -80 || pos.x > this.w + 80 || pos.y < -30 || pos.y > this.h + 30) continue;
      const lv = c.level || 1;
      const stars = '★'.repeat(lv);
      const displayName = def.levelNames?.[lv - 1] || def.name;
      drawPlaque(pos.x, pos.y, `${displayName} ${stars}`, 'rgba(86, 194, 134, 0.68)', '#e2f8ec');

      if (c.type === 'furnace') {
        const outQty = refuge.getFurnaceOutputTotal(c.uid);
        const lit = refuge.isFurnaceLit(c.uid);
        if (outQty > 0) {
          drawPlaque(pos.x, pos.y - 19, `+${outQty} lingotes`, 'rgba(245, 200, 91, 0.9)', '#fde68a');
        } else if (lit) {
          drawPlaque(pos.x, pos.y - 19, 'Fundiendo...', 'rgba(249, 115, 22, 0.9)', '#fed7aa');
        }
      } else if (c.storedLoot) {
        const totalLoot = Object.values(c.storedLoot).reduce((s, v) => s + v, 0);
        if (totalLoot > 0) {
          drawPlaque(pos.x, pos.y - 19, `+${totalLoot} botín`, 'rgba(245, 200, 91, 0.85)', '#fde68a');
        }
      }
    }

    // 0.8. Etiqueta del fantasma en Modo Construcción
    if (building.isBuildMode() && building.activeType) {
      const def = GameData.buildingMap[building.activeType];
      if (def) {
        const pos = this.projectToScreen(building.ghost.x, 42, building.ghost.y);
        if (pos) {
          ctx.font = '700 11px Inter, system-ui, sans-serif';
          const ok = building.ghost.valid;
          const msg = ok ? `✓ ${def.name}` : `✕ ${building.ghost.reason || 'Bloqueado'}`;
          drawPlaque(
            pos.x,
            pos.y,
            msg,
            ok ? 'rgba(86, 194, 134, 0.9)' : 'rgba(239, 83, 71, 0.9)',
            ok ? '#a7f3d0' : '#fecaca'
          );
        }
      }
    }

    // 1. Etiquetas de NPCs (solo cuando el jugador está en rango de cercanía)
    ctx.font = '600 10.5px Inter, system-ui, sans-serif';
    for (const npc of isl.npcs || []) {
      if (Math.hypot(npc.x - px, npc.y - py) > 145) continue;
      const pos = this.projectToScreen(npc.x, 48, npc.y);
      if (!pos || pos.x < -60 || pos.x > this.w + 60 || pos.y < -40 || pos.y > this.h + 40) continue;
      drawPlaque(pos.x, pos.y, npc.name);
    }

    // 1.5. Barras de vida de árboles y vetas al recolectar
    for (let i = 0; i < world.nodes.length; i++) {
      const n = world.nodes[i];
      if (n.depleted || n.hp >= n.maxHp) continue;
      const pos = this.projectToScreen(n.x, n.kind === 'tree' ? 66 : 36, n.y);
      if (!pos) continue;
      const bw = 40;
      const bh = 5;
      const ratio = Math.max(0, Math.min(1, n.hp / Math.max(1, n.maxHp)));
      ctx.fillStyle = 'rgba(12, 10, 8, 0.88)';
      ctx.fillRect(pos.x - bw / 2 - 1, pos.y - 1, bw + 2, bh + 2);
      ctx.fillStyle = n.kind === 'tree' ? '#56c286' : '#e5b853';
      ctx.fillRect(pos.x - bw / 2, pos.y, bw * ratio, bh);
      ctx.strokeStyle = 'rgba(210, 168, 96, 0.55)';
      ctx.lineWidth = 0.8;
      ctx.strokeRect(pos.x - bw / 2 - 1, pos.y - 1, bw + 2, bh + 2);
    }

    // 2. Barras de vida de Enemigos + Estrella Dorada en Héroes/Élites/Jefes
    for (let i = 0; i < combat.enemies.length; i++) {
      const en = combat.enemies[i];
      if (en.dead) continue;
      const isSpecial = Boolean(en.isHeroElite || en.isBoss);
      if (en.hp >= en.maxHp && !isSpecial) continue;

      const yOff = en.isBoss ? 86 : en.isHeroElite ? 70 : 54;
      const pos = this.projectToScreen(en.x, yOff, en.y);
      if (!pos) continue;

      if (isSpecial) {
        ctx.font = '700 10px Inter, system-ui, sans-serif';
        const tag = `★ ${en.name}`;
        const tw = ctx.measureText(tag).width + 12;
        ctx.fillStyle = 'rgba(10, 9, 8, 0.86)';
        ctx.fillRect(pos.x - tw / 2, pos.y - 17, tw, 14);
        ctx.strokeStyle = en.isBoss ? '#f97316' : '#d4a64a';
        ctx.lineWidth = 0.9;
        ctx.strokeRect(pos.x - tw / 2, pos.y - 17, tw, 14);
        ctx.fillStyle = '#f5d27a';
        ctx.fillText(tag, pos.x, pos.y - 7);
      }

      if (en.hp < en.maxHp || isSpecial) {
        const bw = en.isBoss ? 58 : en.isHeroElite ? 48 : 36;
        const bh = isSpecial ? 5 : 4;
        const ratio = Math.max(0, Math.min(1, en.hp / en.maxHp));
        ctx.fillStyle = 'rgba(10, 8, 7, 0.9)';
        ctx.fillRect(pos.x - bw / 2 - 1, pos.y - 1, bw + 2, bh + 2);
        ctx.fillStyle = en.isBoss ? '#ea580c' : '#c82828';
        ctx.fillRect(pos.x - bw / 2, pos.y, bw * ratio, bh);
        ctx.strokeStyle = isSpecial ? '#d4a64a' : 'rgba(180, 148, 92, 0.5)';
        ctx.lineWidth = 0.8;
        ctx.strokeRect(pos.x - bw / 2 - 1, pos.y - 1, bw + 2, bh + 2);
      }
    }

    // 2.5. Etiquetas de Suelo (Titan Quest Loot Labels) con anti-solapamiento
    if (worldLoot.items.length > 0) {
      ctx.font = '700 10.5px Inter, system-ui, sans-serif';
      const labelEntries = [];
      for (let i = 0; i < worldLoot.items.length; i++) {
        const it = worldLoot.items[i];
        const pos = this.projectToScreen(it.x, (it.z || 0) + 16, it.y);
        if (!pos || pos.x < -90 || pos.x > this.w + 90 || pos.y < 16 || pos.y > this.h - 16) continue;
        const text = it.name;
        const tw = Math.ceil(ctx.measureText(text).width) + 12;
        const th = 16;
        labelEntries.push({
          loot: it,
          text,
          color: it.rarityInfo?.color || '#f0ede6',
          border: it.rarityInfo?.border || '#8c7246',
          w: tw,
          h: th,
          x: Math.round(pos.x - tw / 2),
          y: Math.round(pos.y - th - 4)
        });
      }

      // Resolución iterativa anti-solapamiento (nunca se pisan entre sí)
      labelEntries.sort((a, b) => b.y - a.y);
      const pad = 2;
      for (let pass = 0; pass < 5; pass++) {
        let moved = false;
        for (let i = 0; i < labelEntries.length; i++) {
          for (let j = i + 1; j < labelEntries.length; j++) {
            const a = labelEntries[i];
            const b = labelEntries[j];
            const overlapX = a.x < b.x + b.w + pad && a.x + a.w + pad > b.x;
            const overlapY = a.y < b.y + b.h + pad && a.y + a.h + pad > b.y;
            if (overlapX && overlapY) {
              b.y = a.y - b.h - pad - 1;
              moved = true;
            }
          }
        }
        if (!moved) break;
      }

      ctx.textAlign = 'center';
      for (let i = 0; i < labelEntries.length; i++) {
        const lb = labelEntries[i];
        ctx.fillStyle = 'rgba(8, 7, 6, 0.88)';
        ctx.fillRect(lb.x, lb.y, lb.w, lb.h);
        ctx.strokeStyle = lb.border;
        ctx.lineWidth = 1;
        ctx.strokeRect(lb.x + 0.5, lb.y + 0.5, lb.w - 1, lb.h - 1);
        ctx.fillStyle = lb.color;
        ctx.fillText(lb.text, lb.x + lb.w / 2, lb.y + 11.5);
        this.lootLabelBoxes.push({ x: lb.x, y: lb.y, w: lb.w, h: lb.h, loot: lb.loot });
      }
    }

    // 3. Partículas proyectadas
    for (let i = 0; i < world.particles.length; i++) {
      const pt = world.particles[i];
      const pos = this.projectToScreen(pt.x, 16, pt.y);
      if (!pos) continue;
      ctx.globalAlpha = Math.max(0, Math.min(1, pt.life));
      if (pt.shape === 'shard') {
        const s = pt.size * 0.9;
        ctx.fillStyle = pt.color;
        ctx.fillRect(pos.x - s * 0.5, pos.y - s * 0.5, s, s * 0.78);
      } else {
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, pt.size * 0.55, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;

    // 4. Números de daño y botín flotantes
    ctx.textAlign = 'center';
    for (let i = 0; i < world.floatingTexts.length; i++) {
      const ft = world.floatingTexts[i];
      const pos = this.projectToScreen(ft.x, 44, ft.y);
      if (!pos) continue;
      const life = Math.max(0, Math.min(1, ft.life));
      const isHit = typeof ft.text === 'string' && ft.text.startsWith('-');
      const pop = life > 0.82 ? 1 + (life - 0.82) * 1.5 : 1;
      const size = Math.round((isHit ? 13 : 12) * pop);

      ctx.globalAlpha = life;
      ctx.font = `800 ${size}px Inter, system-ui, sans-serif`;
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(10, 8, 6, 0.92)';
      ctx.strokeText(ft.text, pos.x, pos.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, pos.x, pos.y);
    }
    ctx.globalAlpha = 1;
  }

  drawMinimap(ctx, world) {
    const isNarrow = this.w < 780;
    const mw = isNarrow ? 90 : 124;
    const mh = isNarrow ? 66 : 90;
    const mx = this.w - mw - 14;
    const my = this.minimapTop;
    const isl = world.island;

    ctx.save();
    ctx.fillStyle = 'rgba(15, 12, 9, 0.84)';
    ctx.beginPath();
    ctx.roundRect(mx, my, mw, mh, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(205, 158, 86, 0.72)';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.fillStyle = isl.palette.grass;
    ctx.beginPath();
    ctx.roundRect(mx + 10, my + 8, mw - 20, mh - 16, 12);
    ctx.fill();

    const mapX = (wx) => mx + (wx / isl.size.w) * mw;
    const mapY = (wy) => my + (wy / isl.size.h) * mh;

    ctx.fillStyle = '#f5c85b';
    for (const b of isl.buildings) {
      ctx.fillRect(mapX(b.x + b.w / 2) - 2.5, mapY(b.y + b.h / 2) - 2.5, 5, 5);
    }

    ctx.fillStyle = '#56c286';
    for (const c of getIslandConstructions(isl.id)) {
      ctx.fillRect(mapX(c.x) - 2, mapY(c.y) - 2, 4, 4);
    }

    ctx.fillStyle = '#ef5347';
    for (const en of combat.enemies) {
      if (en.dead) continue;
      ctx.beginPath();
      ctx.arc(mapX(en.x), mapY(en.y), 2.3, 0, Math.PI * 2);
      ctx.fill();
    }

    const px = mapX(world.player.x);
    const py = mapY(world.player.y);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(px, py, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f5c85b';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.restore();
  }

  render(world, timeSec) {
    const isl = world.island;
    if (!isl) return;

    const dt = this.lastTime > 0 ? Math.min(0.05, Math.max(0.001, timeSec - this.lastTime)) : 0.016;
    this.lastTime = timeSec;

    this.camTarget.x += (world.player.x - this.camTarget.x) * CONFIG.CAMERA.LERP;
    this.camTarget.z += (world.player.y - this.camTarget.z) * CONFIG.CAMERA.LERP;
    this.camera.x = this.camTarget.x - this.w / 2;
    this.camera.y = this.camTarget.z - this.h / 2;

    let sx = 0;
    let sz = 0;
    if (this.camera.shake > 0.2) {
      sx = (Math.random() - 0.5) * this.camera.shake * 2.4;
      sz = (Math.random() - 0.5) * this.camera.shake * 2.4;
      this.camera.shake *= CONFIG.CAMERA.SHAKE_DECAY;
    }
    this.applyCameraTransform(sx, sz);

    this.syncWorldEntities(world, timeSec, dt);
    this.updateFX3D(world, timeSec);
    this.updateLighting(world, this.getNightStrength(), timeSec);

    this.renderer.render(this.scene, this.cam3d);
    this.renderOverlay2D(world);
  }
}
