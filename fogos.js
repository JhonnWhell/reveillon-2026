/**
 * fogos.js - Cena de fogos de artifício ultra-rica com Three.js (r170+)
 * Réveillon 2026/2027 da Família
 */

import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';

(function () {
    // 1. Verificações de acessibilidade, suporte e elementos
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;

    const canvas = document.getElementById('fogos');
    if (!canvas) return;
    const hero = canvas.closest('.hero');
    if (!hero) return;

    let gl;
    try {
        gl = canvas.getContext('webgl2') || canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
    } catch (e) {
        return;
    }
    if (!gl) return;

    // 2. Estado e Persistência
    const STORAGE_KEY = 'reveillon_fogos';
    let isPaused = localStorage.getItem(STORAGE_KEY) === 'pausado';

    let btnPausar = document.querySelector('.btn-pausar-fogos');
    if (btnPausar) btnPausar.classList.remove('hidden');
    if (!btnPausar) {
        btnPausar = document.createElement('button');
        btnPausar.className = 'btn-pausar-fogos';
        btnPausar.type = 'button';
        btnPausar.style.position = 'absolute';
        btnPausar.style.bottom = '1rem';
        btnPausar.style.right = '1rem';
        btnPausar.style.zIndex = '10';
        btnPausar.style.background = 'rgba(15, 31, 61, 0.7)';
        btnPausar.style.color = '#fff4d6';
        btnPausar.style.border = '1px solid #e5b842';
        btnPausar.style.padding = '0.5rem 1rem';
        btnPausar.style.borderRadius = '8px';
        btnPausar.style.cursor = 'pointer';
        btnPausar.style.fontFamily = 'inherit';
        btnPausar.style.fontSize = '0.875rem';
        hero.style.position = 'relative';
        hero.appendChild(btnPausar);
    }

    function atualizarBotao() {
        if (isPaused) {
            btnPausar.textContent = 'Mostrar fogos';
            btnPausar.setAttribute('aria-pressed', 'true');
        } else {
            btnPausar.textContent = 'Pausar fogos';
            btnPausar.setAttribute('aria-pressed', 'false');
        }
    }
    atualizarBotao();

    btnPausar.addEventListener('click', () => {
        isPaused = !isPaused;
        localStorage.setItem(STORAGE_KEY, isPaused ? 'pausado' : 'ativo');
        atualizarBotao();
        if (!isPaused) {
            lastTime = performance.now();
            tempoInicioCarregamento = lastTime;
            if (animId) cancelAnimationFrame(animId);
            animar(lastTime);
        }
    });

    // 3. Configuração de Cena e Câmera Ortográfica (para cálculos exatos de pixels em tela)
    const scene = new THREE.Scene();
    const aspect = hero.clientWidth / hero.clientHeight;
    const viewHeight = 20; 
    const viewWidth = viewHeight * aspect;
    const camera = new THREE.OrthographicCamera(
        -viewWidth / 2, viewWidth / 2,
        viewHeight / 2, -viewHeight / 2,
        0.1, 100
    );
    camera.position.z = 10;

    const renderer = new THREE.WebGLRenderer({
        canvas: canvas,
        alpha: true,
        antialias: false,
        powerPreference: 'high-performance'
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2.0));
    renderer.setSize(hero.clientWidth, hero.clientHeight);

    // 4. Paleta de Cores e Textura Radial Brilhante
    const coresHex = [0xe5b842, 0xf3d27a, 0xfff4d6, 0xf2b8a0];
    const coresThree = coresHex.map(hex => new THREE.Color(hex));

    function criarTexturaRadial() {
        const c = document.createElement('canvas');
        c.width = 64;
        c.height = 64;
        const ctx = c.getContext('2d');
        const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
        grad.addColorStop(0, 'rgba(255,255,255,1)');
        grad.addColorStop(0.2, 'rgba(255,245,214,0.9)');
        grad.addColorStop(0.5, 'rgba(229,184,66,0.4)');
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 64, 64);
        return new THREE.CanvasTexture(c);
    }
    const particleTexture = criarTexturaRadial();

    // 5. Pool de Partículas Global (Evita Garbage Collection e criação/destruição de buffers)
    const MAX_PARTICULAS = 2500;
    const geoPrincipal = new THREE.BufferGeometry();
    const posPrincipal = new Float32Array(MAX_PARTICULAS * 3);
    const colPrincipal = new Float32Array(MAX_PARTICULAS * 3);
    const tamPrincipal = new Float32Array(MAX_PARTICULAS);
    
    geoPrincipal.setAttribute('position', new THREE.BufferAttribute(posPrincipal, 3));
    geoPrincipal.setAttribute('color', new THREE.BufferAttribute(colPrincipal, 3));
    geoPrincipal.setAttribute('size', new THREE.BufferAttribute(tamPrincipal, 1));

    // Shader personalizado para controle rigoroso do tamanho em pixels e fade por idade
    const matPrincipal = new THREE.ShaderMaterial({
        uniforms: {
            uTexture: { value: particleTexture }
        },
        vertexShader: `
            attribute float size;
            varying vec3 vColor;
            void main() {
                vColor = color;
                vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
                gl_Position = projectionMatrix * mvPosition;
                // Garante tamanho consistente em pixels físicos de tela (2.5 a 5 px * DPR)
                gl_PointSize = size * ${Math.min(window.devicePixelRatio || 1, 2).toFixed(2)};  // câmera ortográfica: tamanho direto em px de tela
            }
        `,
        fragmentShader: `
            uniform sampler2D uTexture;
            varying vec3 vColor;
            void main() {
                vec4 tex = texture2D(uTexture, gl_PointCoord);
                gl_FragColor = vec4(vColor, 1.0) * tex;
                if (gl_FragColor.a < 0.05) discard;
            }
        `,
        transparent: true,
        vertexColors: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });

    const sistemaParticulas = new THREE.Points(geoPrincipal, matPrincipal);
    scene.add(sistemaParticulas);

    // Buffer de rastro (motion trail)
    const geoRastro = new THREE.BufferGeometry();
    const posRastro = new Float32Array(MAX_PARTICULAS * 3);
    const colRastro = new Float32Array(MAX_PARTICULAS * 3);
    geoRastro.setAttribute('position', new THREE.BufferAttribute(posRastro, 3));
    geoRastro.setAttribute('color', new THREE.BufferAttribute(colRastro, 3));

    const matRastro = new THREE.PointsMaterial({
        size: 2.0,
        vertexColors: true,
        map: particleTexture,
        transparent: true,
        opacity: 0.35,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });
    const sistemaRastro = new THREE.Points(geoRastro, matRastro);
    scene.add(sistemaRastro);

    // Estrutura de dados das partículas ativas
    const particulas = [];

    // Clarão (Flash) curto no estouro
    const geoFlash = new THREE.BufferGeometry();
    const posFlash = new Float32Array([0, 0, 0]);
    geoFlash.setAttribute('position', new THREE.BufferAttribute(posFlash, 3));
    const matFlash = new THREE.PointsMaterial({
        color: 0xffffff,
        size: 15,
        map: particleTexture,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });
    const meshFlash = new THREE.Points(geoFlash, matFlash);
    scene.add(meshFlash);
    let flashTimer = 0;
    let flashPos = new THREE.Vector3();

    // 6. Gerenciamento de Foguetes e Tipos de Estouro
    class Foguete {
        constructor() {
            this.resetar();
        }

        resetar() {
            this.fase = 'subida'; // 'subida' ou 'explosao'
            
            // X proporcional à largura visível da câmera, Y na base
            const larguraVisivel = viewWidth * 0.8;
            this.x = (Math.random() - 0.5) * larguraVisivel;
            this.y = -viewHeight / 2 - 1;
            
            // Altura de estouro entre 35% e 85% da área visível do hero
            const yMin = -viewHeight / 2 + viewHeight * 0.35;
            const yMax = -viewHeight / 2 + viewHeight * 0.85;
            this.destinoY = yMin + Math.random() * (yMax - yMin);

            this.velX = (Math.random() - 0.5) * 0.04;
            this.velY = (this.destinoY - this.y) / 35;
            this.idade = 0;
            this.vidaMax = 35;
        }

        atualizar() {
            if (this.fase === 'subida') {
                this.x += this.velX;
                this.y += this.velY;
                this.idade++;

                // Desenha rastro curto de subida no pool principal
                adicionarParticulaPool(this.x, this.y, 0, 0, 0, 0, 0xfff4d6, 3.0, 15, 0.8);

                if (this.idade >= this.vidaMax || this.y >= this.destinoY) {
                    this.explodir();
                }
            }
        }

        explodir() {
            this.fase = 'explosao';
            
            // Aciona o clarão
            flashPos.set(this.x, this.y, 0);
            meshFlash.geometry.attributes.position.array[0] = this.x;
            meshFlash.geometry.attributes.position.array[1] = this.y;
            meshFlash.geometry.attributes.position.needsUpdate = true;
            matFlash.opacity = 1.0;
            flashTimer = 0.15; // 150 ms

            // Sorteia tipo de estouro
            const tipos = ['peonia', 'anel', 'salgueiro', 'crepitante', 'palmeira'];
            const tipo = tipos[Math.floor(Math.random() * tipos.length)];
            const corBase = coresThree[Math.floor(Math.random() * coresThree.length)];
            
            const qtd = tipo === 'salgueiro' ? 120 : (tipo === 'palmeira' ? 70 : 150);

            for (let i = 0; i < qtd; i++) {
                let vx, vy, vz;
                const velocidadeMag = (tipo === 'salgueiro') ? (0.03 + Math.random() * 0.05) : (0.06 + Math.random() * 0.12);

                if (tipo === 'anel') {
                    const ang = (i / qtd) * Math.PI * 2;
                    vx = Math.cos(ang) * velocidadeMag * 1.2;
                    vy = Math.sin(ang) * velocidadeMag * 1.2;
                    vz = (Math.random() - 0.5) * 0.02;
                } else if (tipo === 'palmeira') {
                    const ang = (i / qtd) * Math.PI * 2;
                    vx = Math.cos(ang) * velocidadeMag * 0.8;
                    vy = Math.abs(Math.sin(ang)) * velocidadeMag * 1.5 + 0.04;
                    vz = (Math.random() - 0.5) * 0.05;
                } else {
                    const u = Math.random();
                    const v = Math.random();
                    const theta = u * 2.0 * Math.PI;
                    const phi = Math.acos(2.0 * v - 1.0);
                    vx = Math.sin(phi) * Math.cos(theta) * velocidadeMag;
                    vy = Math.sin(phi) * Math.sin(theta) * velocidadeMag;
                    vz = Math.cos(phi) * velocidadeMag;
                }

                // Variação sutil de cor
                const corParticula = corBase.clone().lerp(new THREE.Color(0xffffff), Math.random() * 0.3);
                if (Math.random() < 0.15) corParticula.setHex(0xf2b8a0); // Rosa-dourado ocasional

                const vidaParticula = (tipo === 'salgueiro') ? 120 + Math.random() * 40 : 60 + Math.random() * 30;
                const tamanhoPx = 2.5 + Math.random() * 2.5; // 2.5 a 5 px

                adicionarParticulaPool(
                    this.x, this.y, 0,
                    vx, vy, vz,
                    corParticula.getHex(),
                    tamanhoPx,
                    vidaParticula,
                    1.0,
                    tipo === 'crepitante',
                    tipo === 'salgueiro'
                );
            }
        }
    }

    function adicionarParticulaPool(x, y, z, vx, vy, vz, corHex, tamanho, vidaMax, alphaInicial, ehCrepitante = false, ehSalgueiro = false) {
        if (particulas.length >= MAX_PARTICULAS) {
            particulas.shift(); // Remove a mais antiga se estourar o teto
        }

        const cor = new THREE.Color(corHex);
        const historicoPos = [];
        for (let i = 0; i < 5; i++) {
            historicoPos.push(new THREE.Vector3(x, y, z));
        }

        particulas.push({
            x, y, z,
            vx, vy, vz,
            r: cor.r, g: cor.g, b: cor.b,
            tamanho,
            idade: 0,
            vidaMax,
            alpha: alphaInicial,
            ehCrepitante,
            ehSalgueiro,
            historicoPos
        });
    }

    const foguetesAtivos = [];
    let ultimoDisparo = 0;
    const intervaloDisparo = 1000; // 0.6s a 1.4s

    function lancarFogos(tempoAtual) {
        if (isPaused) return;

        if (tempoAtual - ultimoDisparo > (600 + Math.random() * 800)) {
            foguetesAtivos.push(new Foguete());
            // Às vezes dispara um par
            if (Math.random() < 0.35) {
                foguetesAtivos.push(new Foguete());
            }
            ultimoDisparo = tempoAtual;
        }
    }

    // 7. Loop de Animação Principal
    let animId = null;
    let lastTime = performance.now();
    let tempoInicioCarregamento = performance.now();
    const LIMITE_TEMPO_BATERIA = 40000; // 40 segundos

    let isVisible = true;
    let heroHiddenByForm = false;

    const observerHero = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            isVisible = entry.isIntersecting;
        });
    }, { threshold: 0.1 });
    observerHero.observe(hero);

    document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
            isVisible = false;
        } else {
            isVisible = true;
            lastTime = performance.now();
        }
    });

    const intervalHeroCheck = setInterval(() => {
        if (hero.offsetParent === null) {
            heroHiddenByForm = true;
        } else {
            heroHiddenByForm = false;
        }
    }, 1000);

    function animar(tempoAtual) {
        const delta = (tempoAtual - lastTime) / 1000;
        lastTime = tempoAtual;

        // Parada automática em 40s SEM gravar no localStorage
        if (tempoAtual - tempoInicioCarregamento > LIMITE_TEMPO_BATERIA) {
            isPaused = true;
            atualizarBotao();
            limparTudo();
            return;
        }

        if (!isPaused && isVisible && !heroHiddenByForm) {
            lancarFogos(tempoAtual);

            // Atualiza clarão
            if (flashTimer > 0) {
                flashTimer -= delta;
                matFlash.opacity = Math.max(0, flashTimer / 0.15);
            }

            // Atualiza foguetes
            for (let i = foguetesAtivos.length - 1; i >= 0; i--) {
                foguetesAtivos[i].atualizar();
                if (foguetesAtivos[i].fase === 'explosao') {
                    foguetesAtivos.splice(i, 1);
                }
            }

            // Atualiza partículas do pool
            const posArr = geoPrincipal.attributes.position.array;
            const colArr = geoPrincipal.attributes.color.array;
            const tamArr = geoPrincipal.attributes.size.array;

            const posRastroArr = geoRastro.attributes.position.array;
            const colRastroArr = geoRastro.attributes.color.array;

            let countRastro = 0;

            for (let i = particulas.length - 1; i >= 0; i--) {
                const p = particulas[i];
                p.idade++;

                // Atualiza histórico de posições para o rastro
                if (p.idade % 3 === 0) {
                    p.historicoPos.pop();
                    p.historicoPos.unshift(new THREE.Vector3(p.x, p.y, p.z));
                }

                // Física
                p.x += p.vx;
                p.y += p.vy;
                p.z += p.vz;

                if (p.ehSalgueiro) {
                    p.vy -= 0.0015; // Cai mais devagar
                    p.vx *= 0.97;
                    p.vy *= 0.97;
                } else {
                    p.vy -= 0.0035; // Gravidade
                    p.vx *= 0.96;
                    p.vy *= 0.96;
                    p.vz *= 0.96;
                }

                // Crepitação (Crackle): pisca branco no fim
                let corR = p.r;
                let corG = p.g;
                let corB = p.b;
                if (p.ehCrepitante && p.idade > p.vidaMax * 0.75 && Math.random() < 0.4) {
                    corR = 1.0; corG = 1.0; corB = 1.0;
                }

                const progresso = p.idade / p.vidaMax;
                const alphaAtual = Math.max(0, 1.0 - progresso);

                // Preenche buffers principais
                const idx3 = i * 3;
                posArr[idx3] = p.x;
                posArr[idx3 + 1] = p.y;
                posArr[idx3 + 2] = p.z;

                colArr[idx3] = corR * alphaAtual;
                colArr[idx3 + 1] = corG * alphaAtual;
                colArr[idx3 + 2] = corB * alphaAtual;

                tamArr[i] = p.tamanho;

                // Preenche buffers de rastro
                for (let h = 0; h < p.historicoPos.length; h++) {
                    if (countRastro < MAX_PARTICULAS) {
                        const rIdx = countRastro * 3;
                        posRastroArr[rIdx] = p.historicoPos[h].x;
                        posRastroArr[rIdx + 1] = p.historicoPos[h].y;
                        posRastroArr[rIdx + 2] = p.historicoPos[h].z;

                        const alphaRastro = alphaAtual * (1.0 - (h / p.historicoPos.length)) * 0.4;
                        colRastroArr[rIdx] = corR * alphaRastro;
                        colRastroArr[rIdx + 1] = corG * alphaRastro;
                        colRastroArr[rIdx + 2] = corB * alphaRastro;
                        countRastro++;
                    }
                }

                if (p.idade >= p.vidaMax) {
                    particulas.splice(i, 1);
                }
            }

            // Limpa o restante dos buffers não utilizados
            for (let i = particulas.length; i < MAX_PARTICULAS; i++) {
                tamArr[i] = 0;
            }

            geoPrincipal.attributes.position.needsUpdate = true;
            geoPrincipal.attributes.color.needsUpdate = true;
            geoPrincipal.attributes.size.needsUpdate = true;

            geoRastro.attributes.position.needsUpdate = true;
            geoRastro.attributes.color.needsUpdate = true;

            renderer.render(scene, camera);
        }

        animId = requestAnimationFrame(animar);
    }

    function limparTudo() {
        particulas.length = 0;
        foguetesAtivos.length = 0;
        renderer.clear();
    }

    // 8. ResizeObserver Dinâmico mantendo proporção e calculando fov/aspect correto
    const resizeObserver = new ResizeObserver(entries => {
        for (let entry of entries) {
            const width = entry.contentRect.width;
            const height = entry.contentRect.height;
            if (width > 0 && height > 0) {
                const novoAspect = width / height;
                const novoViewWidth = viewHeight * novoAspect;
                camera.left = -novoViewWidth / 2;
                camera.right = novoViewWidth / 2;
                camera.top = viewHeight / 2;
                camera.bottom = -viewHeight / 2;
                camera.updateProjectionMatrix();
                renderer.setSize(width, height);
            }
        }
    });
    resizeObserver.observe(hero);

    if (!isPaused) {
        animId = requestAnimationFrame(animar);
    }

    window.addEventListener('beforeunload', () => {
        cancelAnimationFrame(animId);
        observerHero.disconnect();
        resizeObserver.disconnect();
        clearInterval(intervalHeroCheck);
        limparTudo();
        renderer.dispose();
    });

    // 9. Exportação da função global window.reveillonCelebrar()
    window.reveillonCelebrar = function() {
        // Cria canvas fixo em tela cheia (z-index 9000, pointer-events none)
        const canvasCelebracao = document.createElement('canvas');
        canvasCelebracao.style.position = 'fixed';
        canvasCelebracao.style.top = '0';
        canvasCelebracao.style.left = '0';
        canvasCelebracao.style.width = '100vw';
        canvasCelebracao.style.height = '100vh';
        canvasCelebracao.style.pointerEvents = 'none';
        canvasCelebracao.style.zIndex = '9000';
        document.body.appendChild(canvasCelebracao);

        const celScene = new THREE.Scene();
        const celAspect = window.innerWidth / window.innerHeight;
        const celViewHeight = 20;
        const celViewWidth = celViewHeight * celAspect;
        const celCamera = new THREE.OrthographicCamera(
            -celViewWidth / 2, celViewWidth / 2,
            celViewHeight / 2, -celViewHeight / 2,
            0.1, 100
        );
        celCamera.position.z = 10;

        const celRenderer = new THREE.WebGLRenderer({
            canvas: canvasCelebracao,
            alpha: true,
            antialias: false
        });
        celRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 2.0));
        celRenderer.setSize(window.innerWidth, window.innerHeight);

        // Geometria rápida para a celebração de 3 segundos (3-4 estouros)
        const celParticulas = [];
        const celGeo = new THREE.BufferGeometry();
        const celPos = new Float32Array(1000 * 3);
        const celCol = new Float32Array(1000 * 3);
        const celTam = new Float32Array(1000);
        celGeo.setAttribute('position', new THREE.BufferAttribute(celPos, 3));
        celGeo.setAttribute('color', new THREE.BufferAttribute(celCol, 3));
        celGeo.setAttribute('size', new THREE.BufferAttribute(celTam, 1));

        const celMat = new THREE.ShaderMaterial({
            uniforms: { uTexture: { value: particleTexture } },
            vertexShader: `
                attribute float size;
                varying vec3 vColor;
                void main() {
                    vColor = color;
                    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
                    gl_Position = projectionMatrix * mvPosition;
                    gl_PointSize = size * ${Math.min(window.devicePixelRatio || 1, 2).toFixed(2)};  // câmera ortográfica: tamanho direto em px de tela
                }
            `,
            fragmentShader: `
                uniform sampler2D uTexture;
                varying vec3 vColor;
                void main() {
                    gl_FragColor = vec4(vColor, 1.0) * texture2D(uTexture, gl_PointCoord);
                    if (gl_FragColor.a < 0.05) discard;
                }
            `,
            transparent: true,
            vertexColors: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });

        const celMesh = new THREE.Points(celGeo, celMat);
        celScene.add(celMesh);

        // Dispara 4 estouros imediatos espalhados
        function dispararEstouroCelebracao() {
            const px = (Math.random() - 0.5) * (celViewWidth * 0.7);
            const py = (Math.random() - 0.3) * (celViewHeight * 0.4);
            const corBase = coresThree[Math.floor(Math.random() * coresThree.length)];

            for (let i = 0; i < 150; i++) {
                if (celParticulas.length >= 1000) celParticulas.shift();
                const ang1 = Math.random() * Math.PI * 2;
                const ang2 = Math.acos((Math.random() * 2) - 1);
                const mag = 0.08 + Math.random() * 0.15;

                celParticulas.push({
                    x: px, y: py, z: 0,
                    vx: Math.sin(ang2) * Math.cos(ang1) * mag,
                    vy: Math.sin(ang2) * Math.sin(ang1) * mag,
                    vz: Math.cos(ang2) * mag,
                    r: corBase.r, g: corBase.g, b: corBase.b,
                    tamanho: 3.5 + Math.random() * 2.5,
                    idade: 0,
                    vidaMax: 90
                });
            }
        }

        for (let i = 0; i < 4; i++) {
            setTimeout(() => dispararEstouroCelebracao(), i * 400);
        }

        let celTempoInicio = performance.now();
        let celAnimId = null;

        function animarCelebracao(agora) {
            const decorrido = agora - celTempoInicio;

            const pArr = celGeo.attributes.position.array;
            const cArr = celGeo.attributes.color.array;
            const tArr = celGeo.attributes.size.array;

            for (let i = celParticulas.length - 1; i >= 0; i--) {
                const p = celParticulas[i];
                p.idade++;
                p.x += p.vx;
                p.y += p.vy;
                p.z += p.vz;
                p.vy -= 0.003;
                p.vx *= 0.96;
                p.vy *= 0.96;

                const alpha = Math.max(0, 1.0 - (p.idade / p.vidaMax));
                const idx3 = i * 3;
                pArr[idx3] = p.x; pArr[idx3 + 1] = p.y; pArr[idx3 + 2] = p.z;
                cArr[idx3] = p.r * alpha; cArr[idx3 + 1] = p.g * alpha; cArr[idx3 + 2] = p.b * alpha;
                tArr[i] = p.tamanho;

                if (p.idade >= p.vidaMax) celParticulas.splice(i, 1);
            }

            for (let i = celParticulas.length; i < 1000; i++) {
                tArr[i] = 0;
            }

            celGeo.attributes.position.needsUpdate = true;
            celGeo.attributes.color.needsUpdate = true;
            celGeo.attributes.size.needsUpdate = true;

            celRenderer.render(celScene, celCamera);

            if (decorrido < 3500) {
                celAnimId = requestAnimationFrame(animarCelebracao);
            } else {
                cancelAnimationFrame(celAnimId);
                celRenderer.dispose();
                canvasCelebracao.remove();
            }
        }

        celAnimId = requestAnimationFrame(animarCelebracao);
    };

})();
