/**
 * game.js - Recicla Sesi: Missao Escola
 * Three.js r128 | Global Script | PointerLock FPS
 */

// B. REFERENCIAS DOM - capturadas uma vez e reutilizadas
const domEl = {
  screenLoading:        document.getElementById('screen-loading'),
  progressBarFill:      document.getElementById('progress-bar-fill'),
  progressBarCont:      document.getElementById('progress-bar-container'),
  loadingPercentage:    document.getElementById('loading-percentage'),
  screenInicio:         document.getElementById('screen-inicio'),
  screenVitoria:        document.getElementById('screen-vitoria'),
  screenCutscene:       document.getElementById('screen-cutscene'),
  screenPause:          document.getElementById('screen-pause'),
  btnStartPC:           document.getElementById('btn-start-pc'),
  btnStartMobile:       document.getElementById('btn-start-mobile'),
  btnRestartGame:       document.getElementById('btn-restart-game'),
  btnStartMission:      document.getElementById('btn-start-mission'),
  btnResumeGame:        document.getElementById('btn-resume-game'),
  btnMenuGame:          document.getElementById('btn-menu-game'),
  btnPauseMobile:       document.getElementById('btn-pause-mobile'),
  joystickSettings:     document.getElementById('joystick-settings'),
  joySideSelect:        document.getElementById('setting-joy-side'),
  joySizeSelect:        document.getElementById('setting-joy-size'),
  joystickZone:         document.getElementById('joystick-zone'),
  crosshair:            document.getElementById('crosshair'),
  actionPrompt:         document.getElementById('action-prompt'),
  feedbackFlash:        document.getElementById('feedback-flash'),
  scoreValue:           document.getElementById('score-value'),
  itemsCount:           document.getElementById('items-count'),
  heldItemName:         document.getElementById('held-item-name'),
  finalScoreValue:      document.getElementById('final-score-value'),
  hudProgressBar:       document.getElementById('hud-progress-bar'),
  hudProgressValue:     document.getElementById('hud-progress-value'),
  cleaningProgressPill: document.getElementById('cleaning-progress-pill'),
  timerHud:             document.getElementById('timer-hud'),
  timerValue:           document.getElementById('timer-value'),
  timerBar:             document.getElementById('timer-bar'),
  timerTruck:           document.getElementById('timer-truck'),
  warningOverlay:       document.getElementById('warning-overlay'),
  screenGameover:       document.getElementById('screen-gameover'),
  gameoverScoreValue:   document.getElementById('gameover-score-value'),
  btnRetryGame:         document.getElementById('btn-retry-game'),
  btnFullscreen:        document.getElementById('btn-fullscreen'),
  sensitivitySlider:    document.getElementById('setting-sensitivity'),
  sensitivityDisplay:   document.getElementById('sensitivity-value'),
};

let isMobileMode = false;
// Sensibilidade do toque (1 = lenta, 10 = rapida). Valor padrao: 5.
let mobileSensitivity = 5;


// C. ESTADO GLOBAL DO JOGO
let scene, camera, renderer, controls;
let prevTime = performance.now();
let gameClock = 0;
const playerVelocity  = new THREE.Vector3();
const playerDirection = new THREE.Vector3();
const keys = { forward: false, backward: false, left: false, right: false };
const raycaster     = new THREE.Raycaster();
const CENTER_SCREEN = new THREE.Vector2(0, 0);
const trashItems = [];
const binMeshes  = [];
let score           = 0;
let totalTrash      = 0;
let currentHeldItem = null;

let plasticTexture = null;
let brickTexture = null;
let glassTexture = null;
let metalTexture = null;
let grassTexture = null;

// Materiais globais para receberem texturas assim que carregadas
let buildingMat = null;
let windowMat = null;
let wallMat = null;

// Referencias de animacao do Professor e Caminhao
let professorMesh = null;
let professorBaseY = 0;
let professorBaseScale = 3.5;
let professorMixer = null;

let garbageTruck = null;
let truckWheels = [];
let truckSirenLight = null;
let isVictorySequence = false;
let victoryTimer = 0;
let truckArrivalNotified = false;

// === TIMER ===
const GAME_DURATION      = 180; // 3 minutos em segundos
let timeRemaining        = GAME_DURATION;
let timerActive          = false;  // so começa apos a cutscene terminar
let warningShown         = false;  // aviso de 1 minuto ja foi mostrado?
let xrayActive           = false;  // efeito raio-x nos lixos ativo?
let isGameOver           = false;

// Limites do patio (colisao de borda) e configuracoes do jogador
const BOUNDS = { minX: -22, maxX: 22, minZ: -18, maxZ: 20 };
const PLAYER_HEIGHT = 1.7;
const MOVE_SPEED    = 52.0; // Velocidade de corrida

// Estado da Cutscene Inicial
let isCutscene = false;
let cutscenePhase = 'IDLE'; // 'IDLE' | 'PANNING_IN' | 'DIALOGUE' | 'PANNING_OUT'
let cutsceneProgress = 0;
const cutsceneStartPos = new THREE.Vector3(0, PLAYER_HEIGHT, 15);
const cutsceneTargetPos = new THREE.Vector3(0, 2.0, -5.6);
const cutsceneProfLookAt = new THREE.Vector3(0, 2.0, -9.0);

// D. INICIALIZACAO PRINCIPAL
function init() {
  // D1. Cena
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x87ceeb);
  scene.fog = new THREE.FogExp2(0x87ceeb, 0.012);

  // D2. Camera em primeira pessoa
  camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
  camera.position.set(0, PLAYER_HEIGHT, 15);

  // D3. Renderizador WebGL com antialiasing e sombras
  // Detectar se e mobile para ajustar qualidade
  const isMobileDevice = /Android|iPhone|iPad|iPod|Opera Mini|IEMobile|WPDesktop/i.test(navigator.userAgent);
  // Antialias sempre ativo para evitar serrilhado; no mobile limitamos o pixelRatio para compensar
  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  // Mobile: pixelRatio max 1 (suave, sem travar). PC: max 1.5 (qualidade extra sem custo alto)
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobileDevice ? 1 : 1.5));
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.shadowMap.enabled = !isMobileDevice; // Sombras so no PC para melhor FPS no celular
  renderer.shadowMap.type    = THREE.PCFSoftShadowMap;
  document.body.insertBefore(renderer.domElement, document.body.firstChild);

  // D4. Ajuste dinamico ao redimensionar a janela
  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  // D5. PointerLockControls - captura o cursor ao travar
  controls = new THREE.PointerLockControls(camera, document.body);
  controls.addEventListener('lock', () => {
    domEl.screenInicio.style.display = 'none';
    if (domEl.screenPause) domEl.screenPause.classList.add('screen-overlay--hidden');
  });
  controls.addEventListener('unlock', () => {
    if (totalTrash > 0 && trashItems.length > 0 && !isCutscene && !isVictorySequence && !isGameOver) {
      timerActive = false; // pausa o timer enquanto menu de pausa aberto
      if (domEl.screenPause) domEl.screenPause.classList.remove('screen-overlay--hidden');
      if (isMobileMode && domEl.btnPauseMobile) domEl.btnPauseMobile.classList.add('btn-pause-mobile--hidden');
    }
  });
  scene.add(controls.getObject());

  // D6. Botoes da interface
  if (domEl.btnStartPC) {
    domEl.btnStartPC.addEventListener('click', () => {
      isMobileMode = false;
      if (domEl.joystickSettings) domEl.joystickSettings.style.display = 'none';
      startCutscene();
    });
  }
  if (domEl.btnStartMobile) {
    domEl.btnStartMobile.addEventListener('click', () => {
      isMobileMode = true;
      if (domEl.joystickSettings) domEl.joystickSettings.style.display = 'block';
      startCutscene();
    });
  }
  if (domEl.btnStartMission) domEl.btnStartMission.addEventListener('click', endCutscene);
  if (domEl.btnRestartGame) domEl.btnRestartGame.addEventListener('click', () => { window.location.reload(); });
  if (domEl.btnRetryGame)   domEl.btnRetryGame.addEventListener('click',   () => { window.location.reload(); });
  
  // Botao de Retornar ao Menu Inicial
  if (domEl.btnMenuGame) {
    domEl.btnMenuGame.addEventListener('click', () => {
      window.location.reload();
    });
  }

  if (domEl.btnResumeGame) {
    domEl.btnResumeGame.addEventListener('click', () => {
      if (domEl.screenPause) domEl.screenPause.classList.add('screen-overlay--hidden');
      if (isMobileMode) {
        if (domEl.btnPauseMobile) domEl.btnPauseMobile.classList.remove('btn-pause-mobile--hidden');
        controls.isLocked = true;
        timerActive = true; // retoma o timer no mobile
      } else {
        controls.lock(); // lock dispara o timer via evento de pausa
        timerActive = true;
      }
    });
  }
  
  // Pause Mobile com click e touchstart para resposta imediata
  const handleMobilePause = (e) => {
    e.preventDefault();
    e.stopPropagation();
    timerActive = false; // pausa o timer
    if (domEl.screenPause) {
      if (domEl.joystickSettings) {
        domEl.joystickSettings.style.display = isMobileMode ? 'block' : 'none';
      }
      domEl.screenPause.classList.remove('screen-overlay--hidden');
    }
    if (domEl.btnPauseMobile) domEl.btnPauseMobile.classList.add('btn-pause-mobile--hidden');
    controls.isLocked = false;
  };

  if (domEl.btnPauseMobile) {
    domEl.btnPauseMobile.addEventListener('touchstart', handleMobilePause, { passive: false });
    domEl.btnPauseMobile.addEventListener('click', handleMobilePause);
  }

  // Configurações do Joystick
  if (domEl.joySideSelect) {
    domEl.joySideSelect.addEventListener('change', (e) => {
      if (domEl.joystickZone) {
        domEl.joystickZone.classList.remove('joystick-left', 'joystick-right');
        domEl.joystickZone.classList.add('joystick-' + e.target.value);
      }
    });
  }
  
  if (domEl.joySizeSelect) {
    domEl.joySizeSelect.addEventListener('change', (e) => {
      if (domEl.joystickZone) {
        domEl.joystickZone.classList.remove('joystick-sm', 'joystick-md', 'joystick-lg');
        domEl.joystickZone.classList.add('joystick-' + e.target.value);
      }
    });
  }

  // Botao de Tela Cheia
  if (domEl.btnFullscreen) {
    domEl.btnFullscreen.addEventListener('click', () => {
      const el = document.documentElement;
      const isFullscreen = document.fullscreenElement
        || document.webkitFullscreenElement
        || document.mozFullScreenElement;
      if (!isFullscreen) {
        const req = el.requestFullscreen
          || el.webkitRequestFullscreen
          || el.mozRequestFullScreen
          || el.msRequestFullscreen;
        if (req) req.call(el);
        domEl.btnFullscreen.textContent = 'SAIR DA TELA CHEIA ❌';
      } else {
        const ex = document.exitFullscreen
          || document.webkitExitFullscreen
          || document.mozCancelFullScreen
          || document.msExitFullscreen;
        if (ex) ex.call(document);
        domEl.btnFullscreen.textContent = 'TELA CHEIA 📺';
      }
    });
    // Atualiza o texto do botao quando o usuario sai da tela cheia pelo Esc
    document.addEventListener('fullscreenchange', () => {
      if (!document.fullscreenElement) {
        domEl.btnFullscreen.textContent = 'TELA CHEIA 📺';
      }
    });
  }

  // Slider de sensibilidade do toque
  if (domEl.sensitivitySlider) {
    domEl.sensitivitySlider.addEventListener('input', (e) => {
      mobileSensitivity = parseInt(e.target.value, 10);
      if (domEl.sensitivityDisplay) domEl.sensitivityDisplay.textContent = mobileSensitivity;
    });
  }


  // D7 ao D11: sub-sistemas
  setupLighting();
  buildSchoolEnvironment();
  createBins();
  loadAssets();
  setupInputListeners();

  // D12. Iniciar loop de renderizacao
  requestAnimationFrame(gameLoop);
}

// E. LOADING MANAGER + GLTF LOADER
function loadAssets() {
  const loadingManager = new THREE.LoadingManager();

  // Atualizar barra de progresso a cada asset carregado
  loadingManager.onProgress = (url, itemsLoaded, itemsTotal) => {
    const pct = Math.round((itemsLoaded / itemsTotal) * 100);
    domEl.progressBarFill.style.width = pct + '%';
    domEl.progressBarCont.setAttribute('aria-valuenow', pct);
    domEl.loadingPercentage.textContent = 'Carregando... ' + pct + '%';
  };

  let isLoaded = false;
  const finishLoading = () => {
    if (isLoaded) return;
    isLoaded = true;
    domEl.loadingPercentage.textContent = 'Pronto!';
    setTimeout(() => {
      domEl.screenLoading.classList.add('loading--hidden');
      setTimeout(() => {
        domEl.screenLoading.style.display = 'none';
        // Spawn de lixo liberado aqui (apos cenario construido)
        spawnTrashItems();
        updateItemsCountHUD();
        updateCleaningProgressHUD();
      }, 500);
    }, 400);
  };

  setTimeout(() => {
    if (!isLoaded) {
      console.warn('[LoadingManager] Timeout atingido. Forçando inicio do jogo.');
      finishLoading();
    }
  }, 6000);

  // Todos os assets carregados: ocultar tela de loading
  loadingManager.onLoad = finishLoading;

  loadingManager.onError = (url) => {
    console.warn('[LoadingManager] Falha ao carregar: ' + url);
  };

  // Carregar Textura de Plastico
  const textureLoader = new THREE.TextureLoader(loadingManager);
  textureLoader.load(
    'assets/plastico.jpg',
    (tex) => {
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.encoding = THREE.sRGBEncoding;
      tex.repeat.set(3, 3);
      plasticTexture = tex;
      console.log('Textura de plastico carregada com sucesso!');
    },
    undefined,
    () => {
      // Tentar carregar da raiz caso nao esteja em assets
      textureLoader.load('plastico.jpg', (tex) => {
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.encoding = THREE.sRGBEncoding;
        tex.repeat.set(3, 3);
        plasticTexture = tex;
      });
    }
  );

  // Carregar Textura de Tijolo
  textureLoader.load(
    'assets/tijolo.jpg',
    (tex) => {
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.encoding = THREE.sRGBEncoding;
      tex.repeat.set(4, 2);
      brickTexture = tex;
      if (buildingMat) { buildingMat.map = tex; buildingMat.color.setHex(0xffffff); buildingMat.needsUpdate = true; }
      if (wallMat) { wallMat.map = tex; wallMat.color.setHex(0xffffff); wallMat.needsUpdate = true; }
    },
    undefined,
    () => {
      textureLoader.load('tijolo.jpg', (tex) => {
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.encoding = THREE.sRGBEncoding;
        tex.repeat.set(4, 2);
        brickTexture = tex;
        if (buildingMat) { buildingMat.map = tex; buildingMat.color.setHex(0xffffff); buildingMat.needsUpdate = true; }
        if (wallMat) { wallMat.map = tex; wallMat.color.setHex(0xffffff); wallMat.needsUpdate = true; }
      });
    }
  );

  // Carregar Textura de Vidro
  textureLoader.load(
    'assets/vidro.jpg',
    (tex) => {
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.encoding = THREE.sRGBEncoding;
      tex.repeat.set(1, 1);
      glassTexture = tex;
      if (windowMat) { windowMat.map = tex; windowMat.color.setHex(0xffffff); windowMat.needsUpdate = true; }
    },
    undefined,
    () => {
      textureLoader.load('vidro.jpg', (tex) => {
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.encoding = THREE.sRGBEncoding;
        tex.repeat.set(1, 1);
        glassTexture = tex;
        if (windowMat) { windowMat.map = tex; windowMat.color.setHex(0xffffff); windowMat.needsUpdate = true; }
      });
    }
  );

  // Carregar Textura de Metal
  textureLoader.load(
    'assets/metal.jpg',
    (tex) => {
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.encoding = THREE.sRGBEncoding;
      metalTexture = tex;
    },
    undefined,
    () => {
      textureLoader.load('metal.jpg', (tex) => {
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.encoding = THREE.sRGBEncoding;
        metalTexture = tex;
      });
    }
  );

  // Carregar Textura de Grama
  textureLoader.load(
    'assets/grama.jpeg',
    (tex) => {
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.encoding = THREE.sRGBEncoding;
      tex.repeat.set(10, 10);
      grassTexture = tex;
    },
    undefined,
    () => {
      textureLoader.load('grama.jpeg', (tex) => {
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.encoding = THREE.sRGBEncoding;
        tex.repeat.set(10, 10);
        grassTexture = tex;
      });
    }
  );

  // Tentar carregar modelo GLTF do professor
  const gltfLoader = new THREE.GLTFLoader(loadingManager);
  gltfLoader.load(
    'assets/professor.glb',
    (gltf) => {
      const model = gltf.scene;
      model.position.set(0, 0, -9);
      model.scale.set(3.5, 3.5, 3.5); // Escala aumentada para ficar da altura das lixeiras antigas
      professorBaseScale = 3.5;
      professorBaseY = 0;
      model.traverse((child) => {
        if (child.isMesh) {
          child.castShadow    = true;
          child.receiveShadow = true;
          if (child.material) {
            child.material.metalness = 0;
            child.material.roughness = 1;
            // Se as cores do material de vertex estiverem ativas e bugadas, podemos forcar:
            // child.material.vertexColors = false; 
          }
        }
      });
      
      // Capturar retrato para o dialogo
      try {
        const rt = new THREE.WebGLRenderTarget(256, 256);
        const cam = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
        const box = new THREE.Box3().setFromObject(model);
        const center = box.getCenter(new THREE.Vector3());
        cam.position.set(center.x, center.y + 1, center.z + 5);
        cam.lookAt(center.x, center.y + 1, center.z);
        const tempScene = new THREE.Scene();
        tempScene.background = new THREE.Color(0x87ceeb);
        const light = new THREE.DirectionalLight(0xffffff, 1.5);
        light.position.set(0, 5, 5);
        tempScene.add(light);
        tempScene.add(new THREE.AmbientLight(0xffffff, 1));
        const clone = model.clone();
        tempScene.add(clone);
        renderer.setRenderTarget(rt);
        renderer.render(tempScene, cam);
        renderer.setRenderTarget(null);
        
        const buffer = new Uint8Array(256 * 256 * 4);
        renderer.readRenderTargetPixels(rt, 0, 0, 256, 256, buffer);
        const canvas = document.createElement('canvas');
        canvas.width = 256; canvas.height = 256;
        const ctx = canvas.getContext('2d');
        const imgData = ctx.createImageData(256, 256);
        for(let y=0; y<256; y++) {
          for(let x=0; x<256; x++) {
            const i = (y * 256 + x) * 4;
            const iInv = ((255 - y) * 256 + x) * 4;
            imgData.data[iInv] = buffer[i];
            imgData.data[iInv+1] = buffer[i+1];
            imgData.data[iInv+2] = buffer[i+2];
            imgData.data[iInv+3] = buffer[i+3];
          }
        }
        ctx.putImageData(imgData, 0, 0);
        const dataUrl = canvas.toDataURL();
        const iconDiv = document.querySelector('.cutscene-avatar__icon');
        if (iconDiv) {
          iconDiv.innerHTML = `<img src="${dataUrl}" style="width:100%; height:100%; object-fit:cover; border-radius:50%;" />`;
        }
      } catch (e) { console.warn('Erro ao gerar retrato:', e); }

      scene.add(model);
      
      // Se houver animacoes embutidas no GLTF
      if (gltf.animations && gltf.animations.length > 0) {
        professorMixer = new THREE.AnimationMixer(model);
        const action = professorMixer.clipAction(gltf.animations[0]);
        action.play();
      }

      professorMesh = model;
      scene.add(model);
    },
    undefined,
    () => {
      console.info('[Professor] GLB nao encontrado - usando placeholder 3D.');
      createPlaceholderProfessor();
    }
  );

  // Tentar carregar modelo GLTF da Escola do usuário
  gltfLoader.load(
    'assets/escola.glb',
    (gltf) => {
      const escolaModel = gltf.scene;
      // Ajuste a posição inicial se necessário dependendo do ponto de origem (pivot) no Blender
      escolaModel.position.set(0, 0, -25);
      escolaModel.scale.set(1, 1, 1);
      escolaModel.traverse((child) => {
        if (child.isMesh) {
          child.castShadow = true;
          child.receiveShadow = true;
        }
      });
      scene.add(escolaModel);
      console.log('Escola customizada (escola.glb) carregada com sucesso!');
    },
    undefined,
    () => {
      console.info('[Escola] escola.glb nao encontrada. O cenario procedural padrao sera mantido.');
    }
  );
}

// Fallback: professor em primitivas Three.js
function createPlaceholderProfessor() {
  const group = new THREE.Group();

  const bodyGeo = new THREE.CylinderGeometry(0.55, 0.55, 2.2, 16);
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x1E40AF, roughness: 0.5 });
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  body.position.y = 1.1;
  body.castShadow = true;
  group.add(body);

  const headGeo = new THREE.SphereGeometry(0.42, 20, 20);
  const headMat = new THREE.MeshStandardMaterial({ color: 0xFDE68A, roughness: 0.6 });
  const head = new THREE.Mesh(headGeo, headMat);
  head.position.y = 2.62;
  head.castShadow = true;
  group.add(head);

  const glassGeo = new THREE.BoxGeometry(0.65, 0.14, 0.18);
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0F172A });
  const glasses  = new THREE.Mesh(glassGeo, glassMat);
  glasses.position.set(0, 2.68, 0.37);
  group.add(glasses);

  const hairGeo = new THREE.SphereGeometry(0.44, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2);
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x1C1008 });
  const hair    = new THREE.Mesh(hairGeo, hairMat);
  hair.position.y = 2.85;
  group.add(hair);

  group.position.set(0, 0, -9);
  professorMesh = group;
  professorBaseY = 0;
  professorBaseScale = 1.0;
  scene.add(group);
}

// F. ILUMINACAO DO AMBIENTE ESCOLAR
function setupLighting() {
  // Luz ambiente: tom azulado (ceu aberto)
  const ambientLight = new THREE.AmbientLight(0xd6eaf8, 0.75);
  scene.add(ambientLight);

  // Luz direcional: simula sol com sombras projetadas
  const sunLight = new THREE.DirectionalLight(0xfff8e7, 1.3);
  sunLight.position.set(25, 50, 20);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.width  = 2048;
  sunLight.shadow.mapSize.height = 2048;
  const sc = 35;
  sunLight.shadow.camera.left   = -sc;
  sunLight.shadow.camera.right  =  sc;
  sunLight.shadow.camera.top    =  sc;
  sunLight.shadow.camera.bottom = -sc;
  sunLight.shadow.camera.near   =  0.5;
  sunLight.shadow.camera.far    =  120;
  sunLight.shadow.bias = -0.001;
  scene.add(sunLight);

  // Luz de preenchimento: elimina sombras muito duras
  const fillLight = new THREE.DirectionalLight(0xe8f4fd, 0.3);
  fillLight.position.set(-15, 20, -10);
  scene.add(fillLight);
}

// =========================================================
// MODELO 3D DO CAMINHAO DE RECICLAGEM / LIXO
// =========================================================
function createGarbageTruck() {
  const truckGroup = new THREE.Group();
  truckWheels = [];

  // Material do chassi
  const chassisMat = new THREE.MeshStandardMaterial({ color: 0x263238, roughness: 0.7, metalness: 0.3 });
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.4, 7.2), chassisMat);
  chassis.position.y = 0.7;
  chassis.castShadow = chassis.receiveShadow = true;
  truckGroup.add(chassis);

  // 1. CABINE DO CAMINHAO (Frente)
  const cabMat = new THREE.MeshStandardMaterial({ color: 0x4CAF50, roughness: 0.4, metalness: 0.1 });
  const cab = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.1, 2.2), cabMat);
  cab.position.set(0, 1.85, 2.4);
  cab.castShadow = cab.receiveShadow = true;
  truckGroup.add(cab);

  // Teto da cabine (Sticker UI styling)
  const roofGeo = new THREE.BoxGeometry(2.44, 0.15, 2.24);
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x2E7D32, roughness: 0.3 });
  const cabRoof = new THREE.Mesh(roofGeo, roofMat);
  cabRoof.position.set(0, 2.95, 2.4);
  truckGroup.add(cabRoof);

  // Para-brisa (vidro estilizado brilhante)
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x81D4FA,
    roughness: 0.1,
    metalness: 0.6,
    emissive: 0x0288D1,
    emissiveIntensity: 0.25
  });
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.95, 0.1), glassMat);
  windshield.position.set(0, 2.15, 3.51);
  truckGroup.add(windshield);

  // Vidros laterais
  const sideGlassL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.75, 1.2), glassMat);
  sideGlassL.position.set(-1.21, 2.15, 2.4);
  truckGroup.add(sideGlassL);
  const sideGlassR = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.75, 1.2), glassMat);
  sideGlassR.position.set(1.21, 2.15, 2.4);
  truckGroup.add(sideGlassR);

  // Grade e Para-choque dianteiro
  const bumperMat = new THREE.MeshStandardMaterial({ color: 0x37474F, roughness: 0.8 });
  const bumper = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.5, 0.5), bumperMat);
  bumper.position.set(0, 0.75, 3.65);
  bumper.castShadow = true;
  truckGroup.add(bumper);

  // Farois dianteiros
  const lightMat = new THREE.MeshStandardMaterial({ color: 0xFFEB3B, emissive: 0xFFEB3B, emissiveIntensity: 0.9 });
  const lightL = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.1, 16), lightMat);
  lightL.rotation.x = Math.PI / 2;
  lightL.position.set(-0.85, 1.15, 3.55);
  truckGroup.add(lightL);
  const lightR = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.1, 16), lightMat);
  lightR.rotation.x = Math.PI / 2;
  lightR.position.set(0.85, 1.15, 3.55);
  truckGroup.add(lightR);

  // Sirene / Giroflex no teto (Piscante)
  const sirenMat = new THREE.MeshStandardMaterial({ color: 0xFF9800, emissive: 0xFF9800, emissiveIntensity: 1.2 });
  const siren = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.3, 16), sirenMat);
  siren.position.set(0, 3.15, 2.4);
  truckGroup.add(siren);
  truckSirenLight = siren;

  // 2. CACAMBA DE RECICLAGEM (Traseira)
  const boxMat = new THREE.MeshStandardMaterial({ color: 0x1B5E20, roughness: 0.5, metalness: 0.15 });
  const recycleBox = new THREE.Mesh(new THREE.BoxGeometry(2.55, 2.7, 4.8), boxMat);
  recycleBox.position.set(0, 2.15, -1.2);
  recycleBox.castShadow = recycleBox.receiveShadow = true;
  truckGroup.add(recycleBox);

  // Faixa de sinalizacao branca/amarela nas laterais
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xFFD600, roughness: 0.4 });
  const stripeL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.35, 4.7), stripeMat);
  stripeL.position.set(-1.3, 2.15, -1.2);
  truckGroup.add(stripeL);
  const stripeR = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.35, 4.7), stripeMat);
  stripeR.position.set(1.3, 2.15, -1.2);
  truckGroup.add(stripeR);

  // Simbolo de Reciclagem decorativo 3D na lateral
  const iconMat = new THREE.MeshStandardMaterial({ color: 0xFFFFFF });
  [-1.31, 1.31].forEach((xSide) => {
    const iconDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.05, 18), iconMat);
    iconDisc.rotation.z = Math.PI / 2;
    iconDisc.position.set(xSide, 2.2, -1.2);
    truckGroup.add(iconDisc);
  });

  // Abertura / Compartimento traseiro de coleta
  const compMat = new THREE.MeshStandardMaterial({ color: 0x263238, roughness: 0.8 });
  const compBack = new THREE.Mesh(new THREE.BoxGeometry(2.35, 1.8, 0.6), compMat);
  compBack.position.set(0, 1.7, -3.8);
  truckGroup.add(compBack);

  // 3. RODAS (6 Rodas com calotas)
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.9 });
  const hubMat  = new THREE.MeshStandardMaterial({ color: 0xCFD8DC, metalness: 0.8, roughness: 0.2 });

  function addWheel(wx, wy, wz) {
    const wheelGroup = new THREE.Group();
    wheelGroup.position.set(wx, wy, wz);

    const tireGeo = new THREE.CylinderGeometry(0.55, 0.55, 0.38, 18);
    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.rotation.z = Math.PI / 2;
    tire.castShadow = true;
    wheelGroup.add(tire);

    const hubGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.4, 12);
    const hub = new THREE.Mesh(hubGeo, hubMat);
    hub.rotation.z = Math.PI / 2;
    wheelGroup.add(hub);

    truckGroup.add(wheelGroup);
    truckWheels.push(wheelGroup);
  }

  // Rodas dianteiras
  addWheel(-1.3, 0.55,  2.4);
  addWheel( 1.3, 0.55,  2.4);

  // Rodas traseiras duplas
  addWheel(-1.3, 0.55, -1.5);
  addWheel( 1.3, 0.55, -1.5);
  addWheel(-1.3, 0.55, -2.8);
  addWheel( 1.3, 0.55, -2.8);

  return truckGroup;
}

// Ativa a sequencia cinematica com o caminhao
function triggerVictorySequence() {
  if (isVictorySequence) return;
  isVictorySequence = true;
  victoryTimer = 0;
  truckArrivalNotified = false;

  // Criar e posicionar o caminhao vindo pela lateral direita do patio
  garbageTruck = createGarbageTruck();
  garbageTruck.position.set(38, 0, -4);
  garbageTruck.rotation.y = -Math.PI / 2; // Virado apontando para as lixeiras (esquerda)
  scene.add(garbageTruck);

  // Mensagem no HUD
  showActionPrompt('🚛 <strong>Caminhão de Reciclagem chegando</strong> para recolher o lixo!');
  triggerFeedbackFlash('success');
}
function createAsphaltTexture() {
  const SIZE = 512;
  const canvas = document.createElement('canvas');
  canvas.width  = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext('2d');

  // Cor base do asfalto - cinza escuro levemente mais claro que o padrao
  ctx.fillStyle = '#6a6a6a';
  ctx.fillRect(0, 0, SIZE, SIZE);

  // Camada de micro-grãos (pontos aleatórios)
  for (let i = 0; i < 18000; i++) {
    const x = Math.random() * SIZE;
    const y = Math.random() * SIZE;
    const r = Math.random() * 1.5 + 0.3;
    const brightness = Math.floor(Math.random() * 40 + 70); // 70-110
    ctx.fillStyle = `rgb(${brightness},${brightness},${brightness})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Pedregulhos maiores, esparsos
  for (let i = 0; i < 400; i++) {
    const x = Math.random() * SIZE;
    const y = Math.random() * SIZE;
    const rx = Math.random() * 4 + 1;
    const ry = Math.random() * 3 + 1;
    const angle = Math.random() * Math.PI;
    const v = Math.floor(Math.random() * 30 + 55);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Rachaduras finas
  ctx.strokeStyle = 'rgba(40,40,40,0.35)';
  ctx.lineWidth = 0.5;
  for (let i = 0; i < 12; i++) {
    ctx.beginPath();
    ctx.moveTo(Math.random() * SIZE, Math.random() * SIZE);
    for (let j = 0; j < 5; j++) {
      ctx.lineTo(Math.random() * SIZE, Math.random() * SIZE);
    }
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 14); // tile na geometria do chao
  return tex;
}

// G. CONSTRUCAO DO CENARIO ESCOLAR
function buildSchoolEnvironment() {
  // G1. Chao do patio (textura de asfalto - levemente claro)
  const asphaltTex = createAsphaltTexture();
  const floorGeo = new THREE.PlaneGeometry(80, 80);
  const floorMat = new THREE.MeshStandardMaterial({
    map:       asphaltTex,
    roughness: 0.92,
    metalness: 0.02,
    // Leve boost de claridade para nao ficar muito escuro no cenario
    color:     new THREE.Color(1.18, 1.18, 1.18),
  });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.rotation.x  = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  // Faixas decorativas no chao
  const lineGeo = new THREE.PlaneGeometry(0.3, 40);
  const lineMat = new THREE.MeshStandardMaterial({ color: 0xFFD93D, roughness: 0.7 });
  for (let i = -2; i <= 2; i += 2) {
    const line = new THREE.Mesh(lineGeo, lineMat);
    line.rotation.x = -Math.PI / 2;
    line.position.set(i * 4, 0.005, 5);
    scene.add(line);
  }

  // G2. Gramados
  const grassMat = new THREE.MeshStandardMaterial({ color: 0x4CAF50, roughness: 0.95 });
  const grassBackGeo = new THREE.PlaneGeometry(80, 20);
  const grassBack = new THREE.Mesh(grassBackGeo, grassMat);
  grassBack.rotation.x = -Math.PI / 2;
  grassBack.position.set(0, 0.005, -30);
  grassBack.receiveShadow = true;
  scene.add(grassBack);

  const grassSideGeo = new THREE.PlaneGeometry(20, 60);
  const grassLeft = new THREE.Mesh(grassSideGeo, grassMat);
  grassLeft.rotation.x = -Math.PI / 2;
  grassLeft.position.set(-30, 0.005, 0);
  scene.add(grassLeft);

  const grassRight = new THREE.Mesh(grassSideGeo, grassMat);
  grassRight.rotation.x = -Math.PI / 2;
  grassRight.position.set(30, 0.005, 0);
  scene.add(grassRight);

  // G3. Predio principal (Escola)
  const buildingGeo = new THREE.BoxGeometry(44, 11, 10);
  buildingMat = new THREE.MeshStandardMaterial({ color: 0xEF9A9A, roughness: 0.55 });
  const building = new THREE.Mesh(buildingGeo, buildingMat);
  building.position.set(0, 5.5, -22);
  building.castShadow = building.receiveShadow = true;
  scene.add(building);

  const roofGeo = new THREE.BoxGeometry(46, 1.5, 12);
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x1A3C28, roughness: 0.35 });
  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.position.set(0, 11.75, -22);
  roof.castShadow = true;
  scene.add(roof);

  // Letreiro amarelo "SALA DE AULA / ESCOLA"
  const signGeo = new THREE.BoxGeometry(18, 2.5, 0.4);
  const signMat = new THREE.MeshStandardMaterial({ color: 0xFFD93D });
  const sign    = new THREE.Mesh(signGeo, signMat);
  sign.position.set(0, 9.6, -17.1);
  sign.castShadow = true;
  scene.add(sign);

  // Janelas decorativas iluminadas (Indicando aula acontecendo)
  windowMat = new THREE.MeshStandardMaterial({ 
    color: 0xE3F2FD, // Azul claro simulando vidro
    roughness: 0.1, 
    metalness: 0.5,
    emissive: 0x42A5F5, // Leve brilho
    emissiveIntensity: 0.2 
  });
  
  for (let wx = -16; wx <= 16; wx += 8) {
    if (wx === 0) continue; // Pula o espaço da porta no centro
    
    // Moldura da janela
    const frameGeo = new THREE.BoxGeometry(3.2, 3.2, 0.2);
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x455A64 });
    const frame = new THREE.Mesh(frameGeo, frameMat);
    frame.position.set(wx, 5.5, -17.05);
    scene.add(frame);

    // Vidro da janela
    const winGeo = new THREE.BoxGeometry(3, 3, 0.3);
    const win    = new THREE.Mesh(winGeo, windowMat);
    win.position.set(wx, 5.5, -17.15);
    scene.add(win);
  }

  // G4. Paredes laterais (limitam o espaco de jogo)
  wallMat = new THREE.MeshStandardMaterial({ color: 0xCFD8DC, roughness: 0.7 });
  const wallGeo = new THREE.BoxGeometry(1, 8, 45); // Aumentado a altura para 8
  const leftWall  = new THREE.Mesh(wallGeo, wallMat);
  leftWall.position.set(-23, 2, 0);
  leftWall.castShadow = leftWall.receiveShadow = true;
  scene.add(leftWall);

  const rightWall = new THREE.Mesh(wallGeo, wallMat);
  rightWall.position.set(23, 2, 0);
  rightWall.castShadow = rightWall.receiveShadow = true;
  scene.add(rightWall);

  // G6. Arvores decorativas (movidas para a grama lateral e fundo)
  [[-25, 0, -5], [25, 0, -5], [-26, 0, 12], [26, 0, 12], [-15, 0, -26], [15, 0, -26]].forEach(
    ([tx, ty, tz]) => createTree(tx, ty, tz)
  );

  // G7. Bancos do patio
  createBench(-8, 0, 12,  0);
  createBench( 8, 0, 12,  0);
  createBench( 0, 0, 18,  Math.PI / 2);
}

// Arvore decorativa com tronco + folhagem Dodecaedro
function createTree(x, y, z) {
  const trunkGeo = new THREE.CylinderGeometry(0.45, 0.6, 4, 10);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6D4C41, roughness: 0.9 });
  const trunk = new THREE.Mesh(trunkGeo, trunkMat);
  trunk.position.set(x, y + 2, z);
  trunk.castShadow = trunk.receiveShadow = true;
  scene.add(trunk);

  const foliageGeo = new THREE.DodecahedronGeometry(2.3, 0);
  const foliageMat = new THREE.MeshStandardMaterial({ color: 0x2E7D32, roughness: 0.8 });
  const foliage = new THREE.Mesh(foliageGeo, foliageMat);
  foliage.position.set(x, y + 5.8, z);
  foliage.castShadow = true;
  scene.add(foliage);
}

// Banco do patio (decor, sem colisao)
function createBench(x, y, z, rotY) {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.rotation.y = rotY;
  const mat = new THREE.MeshStandardMaterial({ color: 0x8D6E63, roughness: 0.8 });
  const seatGeo = new THREE.BoxGeometry(2.5, 0.15, 0.7);
  const seat    = new THREE.Mesh(seatGeo, mat);
  seat.position.y = 0.5;
  seat.castShadow = true;
  group.add(seat);
  const legGeo = new THREE.BoxGeometry(0.12, 0.5, 0.12);
  [[-1.1, 0.25, -0.25], [1.1, 0.25, -0.25], [-1.1, 0.25, 0.25], [1.1, 0.25, 0.25]].forEach(
    ([lx, ly, lz]) => {
      const leg = new THREE.Mesh(legGeo, mat);
      leg.position.set(lx, ly, lz);
      group.add(leg);
    }
  );
  scene.add(group);
}

// Cria uma textura de canvas com emoji
function createEmojiTexture(emoji) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);
  ctx.font = '80px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(emoji, 64, 70);
  const tex = new THREE.CanvasTexture(canvas);
  return tex;
}

// H. CRIACAO DAS LIXEIRAS
function createBins() {
  // Lixeira Biodegradavel (marrom escuro)
  const binOrg = buildBinGroup(0x5D4037, 0x3E2723, 'biodegradavel', 'Lixeira Biodegradavel');
  binOrg.position.set(-6, 0, -4);
  scene.add(binOrg);
  binMeshes.push(binOrg);

  // Lixeira Reciclavel (VERDE - Cor oficial da reciclagem)
  const binRec = buildBinGroup(0x2E7D32, 0x1B5E20, 'reciclavel', 'Lixeira Reciclavel');
  binRec.position.set(6, 0, -4);
  scene.add(binRec);
  binMeshes.push(binRec);
}

/**
 * Constroi um grupo 3D de lixeira com textura de plastico tonalizada.
 * userData do grupo e dos filhos: { isBin, type, label }
 */
function buildBinGroup(colorMain, colorDark, type, label) {
  const group = new THREE.Group();
  group.userData = { isBin: true, type, label };

  // Corpo cilindrico principal com textura de plastico tonalizada
  const bodyGeo = new THREE.CylinderGeometry(0.85, 0.65, 2.2, 18);
  const bodyMat = new THREE.MeshStandardMaterial({
    color: colorMain,
    map: plasticTexture || null,
    roughness: 0.35,
    metalness: 0.08
  });
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  body.position.y = 1.1;
  body.castShadow = body.receiveShadow = true;
  body.userData = { isBin: true, type, label };
  group.add(body);

  // Borda superior (aro de abertura)
  const rimGeo = new THREE.TorusGeometry(0.86, 0.06, 8, 24);
  const rimMat = new THREE.MeshStandardMaterial({ color: colorDark, map: plasticTexture || null, roughness: 0.3 });
  const rim    = new THREE.Mesh(rimGeo, rimMat);
  rim.position.y = 2.2;
  rim.rotation.x = Math.PI / 2;
  rim.castShadow = true;
  rim.userData = { isBin: true, type, label };
  group.add(rim);

  // Disco identificador na frente
  const emoji = type === 'biodegradavel' ? '🍃' : '♻️';
  const symbolGeo = new THREE.CircleGeometry(0.38, 16);
  const symbolMat = new THREE.MeshStandardMaterial({ 
    color: colorDark,
    map: createEmojiTexture(emoji),
    transparent: true,
    roughness: 0.4 
  });
  const symbol = new THREE.Mesh(symbolGeo, symbolMat);
  symbol.position.set(0, 1.1, 0.86);
  symbol.userData = { isBin: true, type, label };
  group.add(symbol);

  // Anel decorativo no chao
  const ringGeo = new THREE.RingGeometry(0.95, 1.15, 24);
  const ringMat = new THREE.MeshBasicMaterial({ color: colorMain, side: THREE.DoubleSide });
  const ring    = new THREE.Mesh(ringGeo, ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.005;
  group.add(ring);

  // Reduzido em 2x (metade do tamanho original)
  group.scale.set(0.5, 0.5, 0.5);

  return group;
}

// I. SISTEMA DE SPAWN DE LIXO
function spawnTrashItems() {
  const catalog = [
    { id: 'apple',  name: 'Maca Comida',         type: 'biodegradavel' },
    { id: 'banana', name: 'Casca de Banana',     type: 'biodegradavel' },
    { id: 'orange', name: 'Casca de Laranja',    type: 'biodegradavel' },
    { id: 'bottle', name: 'Garrafa PET',         type: 'reciclavel' },
    { id: 'can',    name: 'Lata de Refrigerante',type: 'reciclavel' },
    { id: 'box',    name: 'Caixa de Papelao',    type: 'reciclavel' },
    { id: 'paper',  name: 'Jornal Velho',        type: 'reciclavel' },
    { id: 'cup',    name: 'Copo Plastico',       type: 'reciclavel' },
  ];

  const positions = [
    { x: -9, z: 2 },  { x: -4, z: 8 },  { x: 3, z: 5 },   { x: 8, z: 3 },
    { x:-10, z:-1 },  { x: 10, z: 7 },  { x:-2, z:13 },   { x: 5, z:16 },
    { x:-14, z:10 },  { x: 14, z:12 },  { x: 0, z:10 },   { x:-7, z:16 },
    { x: 12, z:-1 },  { x:-12, z: 6 },  { x: 2, z: -2 },
  ];

  const count = 12 + Math.floor(Math.random() * 4); // entre 12 e 15

  for (let i = 0; i < count; i++) {
    const itemData = catalog[i % catalog.length];
    const pos = positions[i % positions.length];
    const ox = (Math.random() - 0.5) * 2.5;
    const oz = (Math.random() - 0.5) * 2.5;

    // Criar o modelo complexo do lixo
    const trashGroup = createTrashModel(itemData.id);

    // Posicionar
    trashGroup.position.set(pos.x + ox, 0, pos.z + oz);
    trashGroup.rotation.y = Math.random() * Math.PI * 2;
    
    // Altura calculada empiricamente para o grupo ficar no chao (a origem do grupo e na base)
    const groundY = 0.05; 
    trashGroup.position.y = groundY;

    // Metadados obrigatorios
    trashGroup.userData = {
      isTrash:  true,
      name:     itemData.name,
      type:     itemData.type,
      isPicked: false,
      groundY:  groundY,
    };

    scene.add(trashGroup);
    trashItems.push(trashGroup);
  }

  totalTrash = trashItems.length;
}

// Funcao auxiliar para criar modelos complexos de lixo
function createTrashModel(id) {
  const group = new THREE.Group();
  
  if (id === 'apple') {
    // Maçã (Esfera vermelha achatada + cabinho marrom)
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xE53935, roughness: 0.6 });
    const bodyGeo = new THREE.SphereGeometry(0.25, 12, 12);
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.scale.set(1, 0.85, 1);
    body.position.y = 0.21;
    body.castShadow = true;
    group.add(body);
    
    const stemMat = new THREE.MeshStandardMaterial({ color: 0x5D4037 });
    const stemGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.15);
    const stem = new THREE.Mesh(stemGeo, stemMat);
    stem.position.set(0, 0.45, 0);
    stem.castShadow = true;
    group.add(stem);
  }
  else if (id === 'banana') {
    // Casca de Banana (3 "folhas" amarelas dobradas)
    const peelMat = new THREE.MeshStandardMaterial({ color: 0xFBC02D, roughness: 0.8 });
    for (let i = 0; i < 3; i++) {
      const peelGeo = new THREE.BoxGeometry(0.08, 0.4, 0.02);
      const peel = new THREE.Mesh(peelGeo, peelMat);
      peel.position.y = 0.1;
      peel.rotation.x = Math.PI / 3;
      peel.rotation.y = (i * Math.PI * 2) / 3;
      peel.position.x = Math.sin(peel.rotation.y) * 0.15;
      peel.position.z = Math.cos(peel.rotation.y) * 0.15;
      peel.castShadow = true;
      group.add(peel);
    }
  }
  else if (id === 'orange') {
    // Casca de Laranja (esfera laranja com pedaços faltando / achatada)
    const peelMat = new THREE.MeshStandardMaterial({ color: 0xFF9800, roughness: 0.9 });
    const peelGeo = new THREE.SphereGeometry(0.2, 12, 8, 0, Math.PI * 1.5, 0, Math.PI);
    const peel = new THREE.Mesh(peelGeo, peelMat);
    peel.position.y = 0.15;
    peel.rotation.x = -Math.PI / 2;
    peel.castShadow = true;
    group.add(peel);
  }
  else if (id === 'bottle') {
    // Garrafa PET (com textura de plastico tonalizada em azul claro translúcido)
    const plasticMat = new THREE.MeshStandardMaterial({ 
      color: 0x81D4FA,
      map: plasticTexture || null,
      roughness: 0.2,
      metalness: 0.1,
      transparent: true,
      opacity: 0.75 
    });
    const bodyGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.5, 12);
    const body = new THREE.Mesh(bodyGeo, plasticMat);
    body.position.y = 0.25;
    body.castShadow = true;
    group.add(body);
    
    const neckGeo = new THREE.CylinderGeometry(0.04, 0.12, 0.15, 12);
    const neck = new THREE.Mesh(neckGeo, plasticMat);
    neck.position.y = 0.575;
    group.add(neck);
    
    const capMat = new THREE.MeshStandardMaterial({ color: 0xE53935, map: plasticTexture || null });
    const capGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.05, 12);
    const cap = new THREE.Mesh(capGeo, capMat);
    cap.position.y = 0.675;
    cap.castShadow = true;
    group.add(cap);
    
    // Rotação para a garrafa ficar "caída"
    group.rotation.z = Math.PI / 2;
    group.position.y = 0.12; 
  }
  else if (id === 'can') {
    // Lata de Refrigerante (Cilindro vermelho + topo metálico)
    const metalMat = new THREE.MeshStandardMaterial({
      map: metalTexture || null,
      color: 0xFF5555, // vermelho brilhante
      metalness: 1.0,
      roughness: 0.2
    });
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0xFF5555,
      metalness: 0.4,
      roughness: 0.5
    });
    
    const bodyGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.4, 16);
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.position.y = 0.2;
    body.castShadow = true;
    group.add(body);
    
    const topGeo = new THREE.CylinderGeometry(0.15, 0.14, 0.05, 16);
    const top = new THREE.Mesh(topGeo, metalMat);
    top.position.y = 0.41;
    group.add(top);
    
    const bottom = new THREE.Mesh(topGeo, metalMat);
    bottom.position.y = -0.01;
    group.add(bottom);
    
    // Lata "caída"
    group.rotation.x = Math.PI / 2;
    group.position.y = 0.14; 
  }
  else if (id === 'box') {
    // Caixa de Papelão (cubo amassado/aberto)
    const cardMat = new THREE.MeshStandardMaterial({ color: 0x8D6E63, roughness: 0.9 });
    const boxGeo = new THREE.BoxGeometry(0.4, 0.3, 0.4);
    const box = new THREE.Mesh(boxGeo, cardMat);
    box.position.y = 0.15;
    box.castShadow = true;
    group.add(box);
    
    // Abas da caixa
    const flapGeo = new THREE.BoxGeometry(0.4, 0.02, 0.2);
    const flap1 = new THREE.Mesh(flapGeo, cardMat);
    flap1.position.set(0, 0.3, 0.2);
    flap1.rotation.x = Math.PI / 4;
    group.add(flap1);
    
    const flap2 = new THREE.Mesh(flapGeo, cardMat);
    flap2.position.set(0, 0.3, -0.2);
    flap2.rotation.x = -Math.PI / 6;
    group.add(flap2);
  }
  else if (id === 'paper') {
    // Jornal Velho (Vários planos empilhados ligeiramente rotacionados)
    const paperMat = new THREE.MeshStandardMaterial({ color: 0xEEEEEE, roughness: 1.0 });
    const textMat = new THREE.MeshStandardMaterial({ color: 0x424242 }); // linhas de texto
    
    for (let i = 0; i < 3; i++) {
      const sheetGeo = new THREE.BoxGeometry(0.4, 0.01, 0.3);
      const sheet = new THREE.Mesh(sheetGeo, paperMat);
      sheet.position.y = i * 0.02;
      sheet.rotation.y = (Math.random() - 0.5) * 0.4;
      sheet.castShadow = true;
      group.add(sheet);
      
      // Simular manchetes
      const textGeo = new THREE.BoxGeometry(0.3, 0.012, 0.05);
      const text = new THREE.Mesh(textGeo, textMat);
      text.position.set(0, i * 0.02, -0.08);
      text.rotation.y = sheet.rotation.y;
      group.add(text);
    }
  }
  else if (id === 'cup') {
    // Copo Plástico Amassado (Cone cortado translúcido com textura de plastico)
    const cupMat = new THREE.MeshStandardMaterial({ 
      color: 0xE0F7FA,
      map: plasticTexture || null,
      roughness: 0.3,
      transparent: true,
      opacity: 0.8 
    });
    const cupGeo = new THREE.CylinderGeometry(0.12, 0.08, 0.25, 12);
    const cup = new THREE.Mesh(cupGeo, cupMat);
    cup.position.y = 0.125;
    cup.rotation.z = Math.PI / 2; // deitado
    cup.rotation.x = Math.PI / 8; // meio amassado
    cup.castShadow = true;
    group.add(cup);
  }

  return group;
}

// J. CONTROLES DE ENTRADA: POINTER LOCK + WASD
function setupInputListeners() {
  document.addEventListener('keydown', (e) => {
    switch (e.code) {
      case 'KeyW': case 'ArrowUp':    keys.forward  = true;  break;
      case 'KeyS': case 'ArrowDown':  keys.backward = true;  break;
      case 'KeyA': case 'ArrowLeft':  keys.left     = true;  break;
      case 'KeyD': case 'ArrowRight': keys.right    = true;  break;
    }
  });

  document.addEventListener('keyup', (e) => {
    switch (e.code) {
      case 'KeyW': case 'ArrowUp':    keys.forward  = false; break;
      case 'KeyS': case 'ArrowDown':  keys.backward = false; break;
      case 'KeyA': case 'ArrowLeft':  keys.left     = false; break;
      case 'KeyD': case 'ArrowRight': keys.right    = false; break;
    }
  });

  // Clique esquerdo: interagir com objetos no mundo
  document.addEventListener('pointerdown', (e) => {
    if (!controls.isLocked) return;
    if (e.pointerType === 'touch') return;
    if (e.button !== 0) return;
    handleInteraction();
  });

  // Override do controls.lock para funcionar no mobile
  const mobileControls = document.getElementById('mobile-controls');
  const originalLock = controls.lock.bind(controls);
  controls.lock = function() {
    controls.isLocked = true;
    domEl.screenInicio.style.display = 'none';
    if (domEl.screenPause) domEl.screenPause.classList.add('screen-overlay--hidden');
    if (isMobileMode && mobileControls) {
      mobileControls.style.display = 'block';
      if (domEl.btnPauseMobile) domEl.btnPauseMobile.classList.remove('btn-pause-mobile--hidden');
    }
    if (!isMobileMode) {
      originalLock();
    }
  };

  // Setup do Joystick e controles touch (sempre registrados, mas so ativam se isMobileMode)
  const joyZone = document.getElementById('joystick-zone');
  const joyKnob = document.getElementById('joystick-knob');

  if (joyZone && joyKnob) {
    let joyActive = false;
    let joyCenter = { x: 0, y: 0 };
    let joyTouchId = null;

    joyZone.addEventListener('touchstart', (e) => {
      if (joyActive) return;
      const touch = e.changedTouches[0];
      joyTouchId = touch.identifier;
      joyActive = true;
      const rect = joyZone.getBoundingClientRect();
      joyCenter.x = rect.left + rect.width / 2;
      joyCenter.y = rect.top + rect.height / 2;
      updateJoystick(touch);
    });

    joyZone.addEventListener('touchmove', (e) => {
      if (!joyActive) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === joyTouchId) {
          updateJoystick(e.changedTouches[i]);
          break;
        }
      }
      e.preventDefault();
    }, { passive: false });

    const endJoystick = (e) => {
      if (!joyActive) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === joyTouchId) {
          joyActive = false;
          joyTouchId = null;
          joyKnob.style.transform = 'translate(0px, 0px)';
          keys.forward = keys.backward = keys.left = keys.right = false;
          break;
        }
      }
    };
    joyZone.addEventListener('touchend', endJoystick);
    joyZone.addEventListener('touchcancel', endJoystick);

    function updateJoystick(touch) {
      const dx = touch.clientX - joyCenter.x;
      const dy = touch.clientY - joyCenter.y;
      // Limite dinamico: metade do raio do zone menos o raio do knob
      const maxDist = (joyZone.offsetWidth / 2) - (joyKnob.offsetWidth / 2);
      const rawDist = Math.sqrt(dx * dx + dy * dy);
      const dist = Math.min(rawDist, maxDist);
      const angle = Math.atan2(dy, dx);
      const px = dist * Math.cos(angle);
      const py = dist * Math.sin(angle);

      joyKnob.style.transform = `translate(${px}px, ${py}px)`;

      // Threshold proporcional ao tamanho do zone
      const threshold = maxDist * 0.25;
      keys.forward  = py < -threshold;
      keys.backward = py > threshold;
      keys.left     = px < -threshold;
      keys.right    = px > threshold;
    }
  }

  // Touch Look (Olhar) e Toque para Pegar/Descartar
  const lookZone = document.getElementById('touch-look-zone');
  if (lookZone) {
    let lastTouch = { x: 0, y: 0 };
    let lookActive = false;
    let lookTouchId = null;
    let touchStartTime = 0;
    let touchMoved = false;

    lookZone.addEventListener('touchstart', (e) => {
      if (lookActive) return;
      const touch = e.changedTouches[0];
      lookTouchId = touch.identifier;
      lookActive = true;
      touchMoved = false;
      touchStartTime = performance.now();
      lastTouch.x = touch.clientX;
      lastTouch.y = touch.clientY;
    });

    lookZone.addEventListener('touchmove', (e) => {
      if (!lookActive || !controls.isLocked) return;
      
      let touch = null;
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === lookTouchId) {
          touch = e.changedTouches[i];
          break;
        }
      }
      if (!touch) return;

      const moveX = touch.clientX - lastTouch.x;
      const moveY = touch.clientY - lastTouch.y;

      if (Math.abs(moveX) > 3 || Math.abs(moveY) > 3) {
        touchMoved = true;
      }

      lastTouch.x = touch.clientX;
      lastTouch.y = touch.clientY;

      // Sensibilidade: escala de 1 a 10 mapeada para 0.002 a 0.012
      const sens = 0.002 + (mobileSensitivity - 1) * (0.01 / 9);
      const euler = new THREE.Euler(0, 0, 0, 'YXZ');
      euler.setFromQuaternion(camera.quaternion);
      euler.y -= moveX * sens;
      euler.x -= moveY * sens;
      euler.x = Math.max(-Math.PI/2, Math.min(Math.PI/2, euler.x));
      camera.quaternion.setFromEuler(euler);
      e.preventDefault();
    }, { passive: false });

    const endLook = (e) => {
      if (!lookActive) return;
      
      let found = false;
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === lookTouchId) {
          found = true;
          break;
        }
      }
      if (!found) return;

      if (controls.isLocked) {
        const touchDuration = performance.now() - touchStartTime;
        // Se for um toque rápido sem arrastar muito, interage (pega/descarta lixo!)
        if (!touchMoved || touchDuration < 250) {
          handleInteraction();
        }
      }
      lookActive = false;
      lookTouchId = null;
    };
    lookZone.addEventListener('touchend', endLook);
    lookZone.addEventListener('touchcancel', endLook);
  }
}


// K. RAYCASTER: HOVER E INTERACAO
// Atualiza crosshair e prompt a cada frame
function updateHoverState() {
  raycaster.setFromCamera(CENTER_SCREEN, camera);

  // Raio para lixos no chao (usando true para chegar nos filhos do Grupo)
  const trashHits = raycaster.intersectObjects(trashItems, true);
  // Raio para filhos das lixeiras
  const allBinChildren = binMeshes.flatMap(g => g.children.filter(c => c.isMesh));
  const binHits = raycaster.intersectObjects(allBinChildren, false);

  let hovered = false;

  if (currentHeldItem && binHits.length > 0 && binHits[0].distance <= 5.5) {
    const bin = getBinGroupFromMesh(binHits[0].object);
    if (bin) {
      hovered = true;
      domEl.crosshair.classList.add('crosshair--active');
      showActionPrompt('Clique para descartar na <strong>' + bin.userData.label + '</strong>');
    }
  } else if (!currentHeldItem && trashHits.length > 0 && trashHits[0].distance <= 4.5) {
    const trash = getTrashGroupFromMesh(trashHits[0].object);
    if (trash && trash.userData.isTrash && !trash.userData.isPicked) {
      hovered = true;
      domEl.crosshair.classList.add('crosshair--active');
      showActionPrompt('Clique para pegar <strong>' + trash.userData.name + '</strong>');
    }
  }

  if (!hovered) {
    domEl.crosshair.classList.remove('crosshair--active');
    hideActionPrompt();
  }
}

// Processa o clique: pegar lixo ou descartar na lixeira
function handleInteraction() {
  raycaster.setFromCamera(CENTER_SCREEN, camera);

  if (currentHeldItem === null) {
    // Tentativa de PEGAR lixo
    const hits = raycaster.intersectObjects(trashItems, true);
    if (hits.length > 0 && hits[0].distance <= 4.5) {
      const t = getTrashGroupFromMesh(hits[0].object);
      if (t && t.userData.isTrash && !t.userData.isPicked) {
        pickUpItem(t);
      }
    }
  } else {
    // Tentativa de DESCARTAR na lixeira
    const allBinChildren = binMeshes.flatMap(g => g.children.filter(c => c.isMesh));
    const hits = raycaster.intersectObjects(allBinChildren, false);
    if (hits.length > 0 && hits[0].distance <= 5.5) {
      const bin = getBinGroupFromMesh(hits[0].object);
      if (bin) {
        discardItem(bin);
        return;
      }
    }
  }
}

// Sobe na hierarquia de um mesh ate encontrar o Group da lixeira
function getBinGroupFromMesh(mesh) {
  let obj = mesh;
  while (obj) {
    if (obj.userData && obj.userData.isBin && obj instanceof THREE.Group) {
      return obj;
    }
    obj = obj.parent;
  }
  if (mesh.userData && mesh.userData.isBin) {
    return mesh.parent || null;
  }
  return null;
}

// Sobe na hierarquia de um mesh ate encontrar o Group do Lixo
function getTrashGroupFromMesh(mesh) {
  let obj = mesh;
  while (obj) {
    if (obj.userData && obj.userData.isTrash) {
      return obj;
    }
    obj = obj.parent;
  }
  return null;
}

// L. LOGICA DE COLETA E DESCARTE

/**
 * Pega um item do chao:
 * 1. Remove da cena global
 * 2. Adiciona como filho da camera
 * 3. Posiciona na "mao" do jogador (em frente e levemente abaixo)
 */
function pickUpItem(item) {
  item.userData.isPicked = true;
  scene.remove(item);
  camera.add(item);
  // Coordenadas locais da camera: ligeiramente a direita, abaixo e a frente
  item.position.set(0.35, -0.30, -0.75);
  item.rotation.set(0, 0, 0);
  item.scale.setScalar(0.85); // levemente menor para nao bloquear a visao
  currentHeldItem = item;
  updateHeldItemHUD(item.userData.name);
}

/**
 * Descarta o item na lixeira:
 * - CORRETO: remove do jogo, +10 pontos, verifica vitoria
 * - INCORRETO: devolve ao chao na frente da lixeira, flash vermelho
 */
function discardItem(bin) {
  const heldType  = currentHeldItem.userData.type;
  const binType   = bin.userData.type;
  const isCorrect = (heldType === binType);

  if (isCorrect) {
    // ACERTO: destruir o item permanentemente
    camera.remove(currentHeldItem);
    
    // Limpar geometrias e materiais do Group para evitar memory leak
    currentHeldItem.traverse((child) => {
      if (child.isMesh) {
        if (child.geometry) child.geometry.dispose();
        if (child.material) {
          if (Array.isArray(child.material)) {
            child.material.forEach(m => m.dispose());
          } else {
            child.material.dispose();
          }
        }
      }
    });

    const idx = trashItems.indexOf(currentHeldItem);
    if (idx !== -1) trashItems.splice(idx, 1);
    currentHeldItem = null;

    // Atualizar pontuacao e contagem
    score += 10;
    updateScoreHUD(score);
    updateItemsCountHUD();
    updateHeldItemHUD('Nenhum');

    // Feedback visual: flash verde
    triggerFeedbackFlash('success');

    // Verificar condicao de vitoria
    if (trashItems.length === 0) {
      triggerVictorySequence();
    }

  } else {
    // ERRO: devolver ao chao na frente da lixeira
    camera.remove(currentHeldItem);
    currentHeldItem.scale.setScalar(1);

    // Posicao de drop: 2u a frente da lixeira na direcao do jogador
    const binWorldPos = new THREE.Vector3();
    bin.getWorldPosition(binWorldPos);

    const dropDir = new THREE.Vector3();
    camera.getWorldDirection(dropDir);
    dropDir.y = 0;
    dropDir.normalize();

    currentHeldItem.position.set(
      binWorldPos.x + dropDir.x * 2.0,
      currentHeldItem.userData.groundY,
      binWorldPos.z + dropDir.z * 2.0
    );
    currentHeldItem.rotation.set(0, Math.random() * Math.PI * 2, 0);
    currentHeldItem.userData.isPicked = false;
    scene.add(currentHeldItem);

    currentHeldItem = null;

    // Feedback visual: flash vermelho
    triggerFeedbackFlash('error');
    updateHeldItemHUD('Nenhum');
  }

  hideActionPrompt();
}

// M. HUD: ATUALIZACAO DE INTERFACE

// Atualiza pontuacao com animacao de bump
function updateScoreHUD(newScore) {
  domEl.scoreValue.textContent = newScore;
  const pill = document.getElementById('score-board');
  pill.classList.remove('hud-pill--bump');
  void pill.offsetWidth; // forca reflow para reiniciar animacao
  pill.classList.add('hud-pill--bump');
}

// Atualiza contador de lixos restantes
function updateItemsCountHUD() {
  domEl.itemsCount.textContent = trashItems.length;
  const pill = document.getElementById('items-left');
  pill.classList.remove('hud-pill--bump');
  void pill.offsetWidth;
  pill.classList.add('hud-pill--bump');
  updateCleaningProgressHUD();
}

// Atualiza barra de progresso de limpeza
function updateCleaningProgressHUD() {
  const collected = Math.max(0, totalTrash - trashItems.length);
  const pct = totalTrash > 0 ? Math.round((collected / totalTrash) * 100) : 0;
  if (domEl.hudProgressBar) {
    domEl.hudProgressBar.style.width = pct + '%';
  }
  if (domEl.hudProgressValue) {
    domEl.hudProgressValue.textContent = pct + '%';
  }
  if (domEl.cleaningProgressPill) {
    domEl.cleaningProgressPill.classList.remove('hud-pill--bump');
    void domEl.cleaningProgressPill.offsetWidth;
    domEl.cleaningProgressPill.classList.add('hud-pill--bump');
  }
}

// Funcoes da Cutscene Inicial
function startCutscene() {
  domEl.screenInicio.style.display = 'none';
  if (domEl.crosshair) domEl.crosshair.style.display = 'none';
  isCutscene = true;
  cutscenePhase = 'PANNING_IN';
  cutsceneProgress = 0;
  camera.position.copy(cutsceneStartPos);
  camera.lookAt(cutsceneProfLookAt);
}

function endCutscene() {
  if (domEl.screenCutscene) {
    domEl.screenCutscene.classList.add('cutscene-overlay--hidden');
  }
  if (domEl.crosshair) domEl.crosshair.style.display = '';
  cutscenePhase = 'PANNING_OUT';
  cutsceneProgress = 0;
  // Timer comeca quando a cutscene termina
  timerActive = true;
}

// Atualiza nome do item segurado no HUD
function updateHeldItemHUD(name) {
  domEl.heldItemName.textContent = name;
}

// Exibe o prompt de acao contextual
function showActionPrompt(html) {
  domEl.actionPrompt.innerHTML = html;
  domEl.actionPrompt.classList.remove('action-prompt--hidden');
}

// Oculta o prompt de acao
function hideActionPrompt() {
  domEl.actionPrompt.classList.add('action-prompt--hidden');
}

/**
 * Dispara o flash de feedback colorido.
 * @param {'success'|'error'} type
 */
function triggerFeedbackFlash(type) {
  const el = domEl.feedbackFlash;
  el.className = '';
  void el.offsetWidth;
  el.classList.add(type === 'success' ? 'flash--success' : 'flash--error');
  setTimeout(() => { el.className = ''; }, 550);
}

// Exibe tela de vitoria com pontuacao final
function showVictoryScreen() {
  timerActive = false;
  xrayActive  = false;
  if (controls.isLocked) controls.unlock();
  domEl.finalScoreValue.textContent = score;
  domEl.screenVitoria.classList.remove('screen-overlay--hidden');
  domEl.screenInicio.style.display = 'none';
}

// Ativa o modo urgente: barra vermelha + raio-x nos lixos + aviso
function activateUrgentMode() {
  xrayActive = true;

  // 1. Mudar visual da pilula de timer para urgente
  if (domEl.timerHud) domEl.timerHud.classList.add('timer--urgent');

  // 2. Mostrar banner de aviso
  if (domEl.warningOverlay) {
    domEl.warningOverlay.classList.remove('warning-overlay--hidden');
    setTimeout(() => {
      if (domEl.warningOverlay) domEl.warningOverlay.classList.add('warning-overlay--hidden');
    }, 5000);
  }

  // 3. Ativar efeito Raio-X nos lixos restantes
  trashItems.forEach((item) => {
    if (item.userData.isPicked) return;
    item.traverse((child) => {
      if (child.isMesh && child.material) {
        child.material = child.material.clone();
        child.material.depthTest  = false;
        child.material.depthWrite = false;
        child.material.emissive = new THREE.Color(0x00ff88);
        child.material.emissiveIntensity = 1.0;
        child.renderOrder = 999;
      }
    });
  });

  // 4. Aviso do Professor
  showActionPrompt('⚠️ <strong>ATENCAO!</strong> Faltam apenas 60 segundos! Os lixos estao brilhando!');
  triggerFeedbackFlash('error');
  setTimeout(() => hideActionPrompt(), 5000);
}

// Quando o tempo esgota: para o jogo e exibe game over
function triggerGameOver() {
  isGameOver = true;
  timerActive = false;
  xrayActive  = false;

  // Desativar raio-x
  trashItems.forEach((item) => {
    item.traverse((child) => {
      if (child.isMesh && child.material) {
        child.material.depthTest  = true;
        child.material.depthWrite = true;
        child.material.emissiveIntensity = 0;
        child.renderOrder = 0;
      }
    });
  });

  // Spawnar caminhao ao game over (se ainda nao existir)
  if (!garbageTruck) {
    garbageTruck = createGarbageTruck();
    garbageTruck.position.set(38, 0, -4);
    garbageTruck.rotation.y = -Math.PI / 2;
    scene.add(garbageTruck);
  }

  showActionPrompt('⌛ <strong>Tempo esgotado!</strong> O caminhao foi embora...');
  triggerFeedbackFlash('error');

  setTimeout(() => {
    showGameOverScreen();
  }, 1500);
}

// Exibe a tela de Game Over
function showGameOverScreen() {
  if (controls.isLocked) controls.unlock();
  if (domEl.gameoverScoreValue) domEl.gameoverScoreValue.textContent = score;
  if (domEl.screenGameover)     domEl.screenGameover.classList.remove('screen-overlay--hidden');
}

// N. LOOP DE ANIMACAO PRINCIPAL
function gameLoop() {
  requestAnimationFrame(gameLoop);

  const now = performance.now();
  const delta = Math.min((now - prevTime) / 1000, 0.1);
  prevTime = now;
  gameClock += delta;

  // === 0. ATUALIZAR TIMER ===
  if (timerActive && !isGameOver && !isVictorySequence) {
    timeRemaining -= delta;

    if (timeRemaining < 0) timeRemaining = 0;

    // Atualizar display de texto (MM:SS)
    const mins = Math.floor(timeRemaining / 60);
    const secs = Math.floor(timeRemaining % 60);
    const timeStr = `${mins}:${secs.toString().padStart(2, '0')}`;
    if (domEl.timerValue) domEl.timerValue.textContent = timeStr;

    // Atualizar barra e posição do caminhão
    const pct = timeRemaining / GAME_DURATION; // 1.0 → 0.0
    if (domEl.timerBar)   domEl.timerBar.style.width = (pct * 100) + '%';
    if (domEl.timerTruck) domEl.timerTruck.style.left = `calc(${pct * 100}% - 20px)`;

    // Aviso de 1 minuto
    if (!warningShown && timeRemaining <= 60) {
      warningShown = true;
      activateUrgentMode();
    }

    // Pulso do efeito Raio-X nos lixos
    if (xrayActive) {
      const pulse = 0.6 + Math.abs(Math.sin(gameClock * 4)) * 1.4; // oscila entre 0.6 e 2.0
      trashItems.forEach((item) => {
        if (item.userData.isPicked) return;
        item.traverse((child) => {
          if (child.isMesh && child.material && child.material.emissive) {
            child.material.emissiveIntensity = pulse;
          }
        });
      });
    }

    // GAME OVER: tempo esgotado
    if (timeRemaining <= 0 && !isGameOver) {
      triggerGameOver();
    }
  }

  // 1. ANIMACAO DO PROFESSOR (Procedural ou via Mixer GLTF)
  if (professorMixer) {
    professorMixer.update(delta);
  }

  if (professorMesh) {
    if (isVictorySequence) {
      // ANIMACAO DE VITORIA DO PROFESSOR: Pulos comemorativos e celebracao
      const jumpProgress = Math.abs(Math.sin(gameClock * 7));
      professorMesh.position.y = professorBaseY + jumpProgress * 0.7;
      
      // Efeito squash and stretch alegre
      const stretch = 1 + (jumpProgress - 0.5) * 0.12;
      professorMesh.scale.y = professorBaseScale * stretch;

      // Balanco / giro alegre
      professorMesh.rotation.y = Math.sin(gameClock * 4.5) * 0.35;
      professorMesh.rotation.z = Math.sin(gameClock * 6) * 0.08;
    } else if (isCutscene && cutscenePhase === 'DIALOGUE') {
      // ANIMACAO DE FALA NA CUTSCENE: Leve gesticulacao e olhar
      professorMesh.position.y = professorBaseY + Math.sin(gameClock * 5) * 0.06;
      professorMesh.rotation.y = Math.sin(gameClock * 3) * 0.12;
      professorMesh.rotation.z = Math.cos(gameClock * 4) * 0.04;
    } else {
      // ANIMACAO IDLE NORMAL DO PROFESSOR: Respiracao suave + olhar sutil
      professorMesh.position.y = professorBaseY + Math.sin(gameClock * 2.5) * 0.04;
      professorMesh.rotation.z = Math.sin(gameClock * 1.5) * 0.025;

      // Se o jogador estiver perto do professor, o professor vira levemente para ele
      const dx = camera.position.x - professorMesh.position.x;
      const dz = camera.position.z - professorMesh.position.z;
      const distToPlayer = Math.sqrt(dx * dx + dz * dz);
      if (distToPlayer < 9 && !isCutscene) {
        const targetAngle = Math.atan2(dx, dz);
        professorMesh.rotation.y = THREE.MathUtils.lerp(professorMesh.rotation.y, targetAngle, 0.04);
      }
    }
  }

  // 1.5. ANIMACAO DA CUTSCENE INICIAL
  if (isCutscene) {
    if (cutscenePhase === 'PANNING_IN') {
      cutsceneProgress += delta * 0.65; // ~1.5 segundos
      const t = Math.min(cutsceneProgress, 1.0);
      const ease = t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t; // easeInOut
      camera.position.lerpVectors(cutsceneStartPos, cutsceneTargetPos, ease);
      camera.lookAt(cutsceneProfLookAt);

      if (t >= 1.0) {
        cutscenePhase = 'DIALOGUE';
        if (domEl.screenCutscene) {
          domEl.screenCutscene.classList.remove('cutscene-overlay--hidden');
        }
      }
    } else if (cutscenePhase === 'DIALOGUE') {
      // Leve flutuacao cinematografica da camera durante a fala
      camera.position.set(
        cutsceneTargetPos.x + Math.sin(gameClock * 1.2) * 0.03,
        cutsceneTargetPos.y + Math.cos(gameClock * 1.6) * 0.02,
        cutsceneTargetPos.z
      );
      camera.lookAt(cutsceneProfLookAt);
    } else if (cutscenePhase === 'PANNING_OUT') {
      cutsceneProgress += delta * 1.0; // ~1.0 segundo
      const t = Math.min(cutsceneProgress, 1.0);
      const ease = t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
      camera.position.lerpVectors(cutsceneTargetPos, cutsceneStartPos, ease);
      const lookFwd = new THREE.Vector3(0, PLAYER_HEIGHT, 0);
      camera.lookAt(lookFwd);

      if (t >= 1.0) {
        isCutscene = false;
        cutscenePhase = 'IDLE';
        controls.lock(); // Inicia o controle do jogador em primeira pessoa!
      }
    }
  }

  // 2. SEQUENCIA CINEMATICA DO CAMINHAO DE LIXO NA VITORIA
  if (isVictorySequence && garbageTruck) {
    victoryTimer += delta;

    // Sirene piscando
    if (truckSirenLight) {
      truckSirenLight.material.emissiveIntensity = (Math.sin(gameClock * 14) > 0) ? 2.0 : 0.3;
    }

    // Movimentacao suave do caminhao da direita (x=38) ate a frente das lixeiras (x=0)
    const targetX = 0;
    const currentX = garbageTruck.position.x;
    const distToTarget = currentX - targetX;

    if (distToTarget > 0.08) {
      // Velocidade do caminhao
      const truckSpeed = Math.max(5.5, distToTarget * 1.4);
      const moveStep = truckSpeed * delta;
      garbageTruck.position.x -= moveStep;

      // Rodas girando em sincronia com o movimento
      truckWheels.forEach((wheel) => {
        wheel.rotation.x -= moveStep * 2.2;
      });

      // Leve balanco de suspensao do caminhao rodando
      garbageTruck.position.y = Math.sin(gameClock * 22) * 0.015;
    } else {
      // Caminhao chegou ao destino!
      garbageTruck.position.x = targetX;
      garbageTruck.position.y = 0;

      if (!truckArrivalNotified) {
        truckArrivalNotified = true;
        showActionPrompt('🚛 <strong>BI-BI!</strong> O Caminhão esvaziou as lixeiras com sucesso!');
        triggerFeedbackFlash('success');

        // Efeito de pulinho / esvaziamento nas lixeiras
        binMeshes.forEach((bin) => {
          bin.position.y = 0.3;
          setTimeout(() => { bin.position.y = 0; }, 300);
        });

        // Apos 3.2s curtindo o caminhao e a festa, abre a tela de vitoria
        setTimeout(() => {
          showVictoryScreen();
        }, 3200);
      }
    }
  }

  // 3. MOVIMENTACAO E FISICA DO JOGADOR
  if (controls.isLocked) {
    // Friccao simulando atrito
    const friction = 10.0;
    playerVelocity.x -= playerVelocity.x * friction * delta;
    playerVelocity.z -= playerVelocity.z * friction * delta;

    // Vetor de direcao
    playerDirection.z = Number(keys.forward) - Number(keys.backward);
    playerDirection.x = Number(keys.right) - Number(keys.left);
    playerDirection.normalize();

    // Aplicar aceleracao
    if (keys.forward || keys.backward) playerVelocity.z -= playerDirection.z * MOVE_SPEED * delta;
    if (keys.left || keys.right)       playerVelocity.x -= playerDirection.x * MOVE_SPEED * delta;

    controls.moveRight(-playerVelocity.x * delta);
    controls.moveForward(-playerVelocity.z * delta);

    // Colisao de borda com as paredes do patio
    const pos = camera.position;
    if (pos.x < BOUNDS.minX) { pos.x = BOUNDS.minX; playerVelocity.x = 0; }
    if (pos.x > BOUNDS.maxX) { pos.x = BOUNDS.maxX; playerVelocity.x = 0; }
    if (pos.z < BOUNDS.minZ) { pos.z = BOUNDS.minZ; playerVelocity.z = 0; }
    if (pos.z > BOUNDS.maxZ) { pos.z = BOUNDS.maxZ; playerVelocity.z = 0; }

    // Colisao cilindrica simples com as lixeiras
    binMeshes.forEach((bin) => {
      const dx = pos.x - bin.position.x;
      const dz = pos.z - bin.position.z;
      const dist = Math.sqrt(dx * dx + dz * dz);
      const minDist = 0.75; // Reduzido acompanhando a reducao visual da lixeira
      if (dist < minDist) {
        const pushX = (dx / dist) * minDist;
        const pushZ = (dz / dist) * minDist;
        pos.x = bin.position.x + pushX;
        pos.z = bin.position.z + pushZ;
        playerVelocity.x = 0;
        playerVelocity.z = 0;
      }
    });

    camera.position.y = PLAYER_HEIGHT;
    updateHoverState();
  }

  renderer.render(scene, camera);
}

// INICIAR O JOGO
init();
