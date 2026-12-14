/**
 * fogos.js - Cena leve de fogos de artifício com Three.js (r170+)
 * Réveillon 2026/2027 da Família
 */

import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';

(function () {
    // Verifica preferência de movimento reduzido
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;

    // Seleciona o canvas e o container .hero
    const canvas = document.getElementById('fogos');
    if (!canvas) return;
    const hero = canvas.closest('.hero');
    if (!hero) return;

    // Verifica suporte a WebGL
    let gl;
    try {
        gl = canvas.getContext('webgl2') || canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
    } catch (e) {
        return;
    }
    if (!gl) return;

    // Estado inicial e persistência
    const STORAGE_KEY = 'reveillon_fogos';
    let isPaused = localStorage.getItem(STORAGE_KEY) === 'pausado';

    // Cria ou obtém o botão de pausar/mostrar fogos
    let btnPausar = document.querySelector('.btn-pausar-fogos');
    if (btnPausar) btnPausar.classList.remove('hidden');  // só aparece quando os fogos podem rodar
    if (!btnPausar) {
        btnPausar = document.createElement('button');
        btnPausar.className = 'btn-pausar-fogos';
        btnPausar.type = 'button';
        // Estilização leve para integrá-lo ao design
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
            tempoInicioCarregamento = lastTime;  // mais 40 s a partir do clique
            if (animId) cancelAnimationFrame(animId);
            animar(lastTime);
        }
    });

    // Configuração da Cena, Câmera e Renderizador
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(60, hero.clientWidth / hero.clientHeight, 0.1, 100);
    camera.position.z = 15;

    const renderer = new THREE.WebGLRenderer({
        canvas: canvas,
        alpha: true,
        antialias: false,
        powerPreference: 'low-power'
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.setSize(hero.clientWidth, hero.clientHeight);

    // Paleta de cores solicitada
    const coresHex = [0xe5b842, 0xfff4d6, 0xf3d27a];
    const coresThree = coresHex.map(hex => new THREE.Color(hex));

    // Gerenciamento de estouros (partículas e foguetes subindo)
    let estouros = [];
    const maxParticulasTotal = 1500;

    // Textura circular simples para as partículas brilharem melhor
    function criarTexturaParticula() {
        const c = document.createElement('canvas');
        c.width = 32;
        c.height = 32;
        const ctx = c.getContext('2d');
        const grad = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
        grad.addColorStop(0, 'rgba(255,255,255,1)');
        grad.addColorStop(0.3, 'rgba(255,245,214,0.8)');
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 32, 32);
        return new THREE.CanvasTexture(c);
    }
    const particleTexture = criarTexturaParticula();

    // Classe para gerenciar um fogo de artifício (subida + explosão)
    class FogoDeArtificio {
        constructor() {
            this.fase = 'subida'; // 'subida' ou 'explosao'
            
            // Posição de lançamento na base
            const x = (Math.random() - 0.5) * 16;
            const y = -8;
            this.posicaoAtual = new THREE.Vector3(x, y, 0);

            // Destino da subida
            const destinoY = 2 + Math.random() * 5;
            this.velocidadeSubida = new THREE.Vector3(
                (Math.random() - 0.5) * 2,
                (destinoY - y) / 45,
                0
            );
            this.tempoSubidaMax = 45;
            this.tempoSubidaAtual = 0;

            // Geometria da partícula única para o lançamento
            this.geoSubida = new THREE.BufferGeometry();
            this.geoSubida.setAttribute('position', new THREE.Float32BufferAttribute([x, y, 0], 3));
            
            const matSubida = new THREE.PointsMaterial({
                color: 0xfff4d6,
                size: 0.7,
                map: particleTexture,
                transparent: true,
                blending: THREE.AdditiveBlending,
                depthWrite: false
            });
            this.meshSubida = new THREE.Points(this.geoSubida, matSubida);
            scene.add(this.meshSubida);

            this.particlesMesh = null;
            this.geoExplosao = null;
            this.matExplosao = null;
        }

        atualizar() {
            if (this.fase === 'subida') {
                this.tempoSubidaAtual++;
                this.posicaoAtual.add(this.velocidadeSubida);
                
                const posArr = this.geoSubida.attributes.position.array;
                posArr[0] = this.posicaoAtual.x;
                posArr[1] = this.posicaoAtual.y;
                this.geoSubida.attributes.position.needsUpdate = true;

                if (this.tempoSubidaAtual >= this.tempoSubidaMax) {
                    // Remove o rastro de subida
                    scene.remove(this.meshSubida);
                    this.geoSubida.dispose();
                    this.meshSubida.material.dispose();
                    
                    // Inicia a explosão
                    this.explodir();
                }
            } else if (this.fase === 'explosao') {
                const pos = this.geoExplosao.attributes.position.array;
                const count = pos.length / 3;

                for (let i = 0; i < count; i++) {
                    const idx = i * 3;
                    pos[idx] += this.velocidades[idx];
                    pos[idx + 1] += this.velocidades[idx + 1];
                    pos[idx + 2] += this.velocidades[idx + 2];

                    // Gravidade e atrito
                    this.velocidades[idx + 1] -= 0.007;
                    this.velocidades[idx] *= 0.98;
                    this.velocidades[idx + 1] *= 0.98;
                    this.velocidades[idx + 2] *= 0.98;
                }
                this.geoExplosao.attributes.position.needsUpdate = true;

                // Fade out
                this.vida -= 0.015;
                this.matExplosao.opacity = Math.max(0, this.vida);

                if (this.vida <= 0) {
                    this.destruir();
                    return false;
                }
            }
            return true;
        }

        explodir() {
            this.fase = 'explosao';
            this.vida = 1.0;

            // Quantidade de partículas por estouro (controlada para caber no limite)
            const qtd = 150 + Math.floor(Math.random() * 100);
            const posicoes = [];
            this.velocidades = [];
            const cores = [];

            const corBase = coresThree[Math.floor(Math.random() * coresThree.length)];

            for (let i = 0; i < qtd; i++) {
                posicoes.push(this.posicaoAtual.x, this.posicaoAtual.y, this.posicaoAtual.z);

                const angulo1 = Math.random() * Math.PI * 2;
                const angulo2 = Math.acos((Math.random() * 2) - 1);
                const velocidadeMag = 0.05 + Math.random() * 0.18;

                this.velocidades.push(
                    Math.sin(angulo2) * Math.cos(angulo1) * velocidadeMag,
                    Math.sin(angulo2) * Math.sin(angulo1) * velocidadeMag,
                    Math.cos(angulo2) * velocidadeMag
                );

                // Variação sutil de cor nas partículas do mesmo estouro
                const corParticula = corBase.clone().lerp(new THREE.Color(0xffffff), Math.random() * 0.4);
                cores.push(corParticula.r, corParticula.g, corParticula.b);
            }

            this.geoExplosao = new THREE.BufferGeometry();
            this.geoExplosao.setAttribute('position', new THREE.Float32BufferAttribute(posicoes, 3));
            this.geoExplosao.setAttribute('color', new THREE.Float32BufferAttribute(cores, 3));

            this.matExplosao = new THREE.PointsMaterial({
                size: 1.1,
                vertexColors: true,
                map: particleTexture,
                transparent: true,
                blending: THREE.AdditiveBlending,
                depthWrite: false
            });

            this.particlesMesh = new THREE.Points(this.geoExplosao, this.matExplosao);
            scene.add(this.particlesMesh);
        }

        destruir() {
            if (this.particlesMesh) {
                scene.remove(this.particlesMesh);
                this.particlesMesh = null;
            }
            if (this.geoExplosao) {
                this.geoExplosao.dispose();
                this.geoExplosao = null;
            }
            if (this.matExplosao) {
                this.matExplosao.dispose();
                this.matExplosao = null;
            }
        }
    }

    // Controle de criação periódica de fogos
    let ultimoDisparo = 0;
    const intervaloDisparo = 800; // ms

    function lancarFogos(tempoAtual) {
        if (isPaused) return;
        
        // Conta total de partículas ativas para respeitar o teto de ~1500
        let totalParticulasAtivas = 0;
        estouros.forEach(e => {
            if (e.fase === 'explosao' && e.geoExplosao) {
                totalParticulasAtivas += e.geoExplosao.attributes.position.count;
            }
        });

        if (totalParticulasAtivas < maxParticulasTotal && estouros.length < 5) {
            if (tempoAtual - ultimoDisparo > intervaloDisparo + Math.random() * 400) {
                // Dispara de 1 a 2 fogos simultâneos às vezes
                const qtdLotes = 1 + Math.floor(Math.random() * 2);
                for (let i = 0; i < qtdLotes; i++) {
                    estouros.push(new FogoDeArtificio());
                }
                ultimoDisparo = tempoAtual;
            }
        }
    }

    // Loop de Animação Principal
    let animId = null;
    let lastTime = performance.now();
    let tempoInicioCarregamento = performance.now();
    const LIMITE_TEMPO_BATERIA = 40000; // 40 segundos

    // Visibilidade e visibilidade do hero
    let isVisible = true;
    let heroHiddenByForm = false;

    // IntersectionObserver para o .hero
    const observerHero = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            isVisible = entry.isIntersecting;
        });
    }, { threshold: 0.1 });
    observerHero.observe(hero);

    // visibilitychange da aba
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
            isVisible = false;
        } else {
            isVisible = true;
            lastTime = performance.now();
        }
    });

    // Verificação periódica do offsetParent (caso formulário/modal cubra o hero)
    const intervalHeroCheck = setInterval(() => {
        if (hero.offsetParent === null) {
            heroHiddenByForm = true;
        } else {
            heroHiddenByForm = false;
        }
    }, 1000);

    function animar(tempoAtual) {
        // Economia de bateria: para 40s após carregar
        if (tempoAtual - tempoInicioCarregamento > LIMITE_TEMPO_BATERIA) {
            isPaused = true;  // parada automática: não grava, na próxima visita os fogos voltam
            atualizarBotao();
            limparTudo();
            return;
        }

        if (!isPaused && isVisible && !heroHiddenByForm) {
            lancarFogos(tempoAtual);

            // Atualiza cada estouro
            for (let i = estouros.length - 1; i >= 0; i--) {
                const ativo = estouros[i].atualizar();
                if (!ativo) {
                    estouros.splice(i, 1);
                }
            }

            renderer.render(scene, camera);
        }

        animId = requestAnimationFrame(animar);
    }

    function limparTudo() {
        estouros.forEach(e => e.destruir());
        estouros = [];
        renderer.clear();
    }

    // ResizeObserver para redimensionar o canvas com precisão
    const resizeObserver = new ResizeObserver(entries => {
        for (let entry of entries) {
            const width = entry.contentRect.width;
            const height = entry.contentRect.height;
            if (width > 0 && height > 0) {
                camera.aspect = width / height;
                camera.updateProjectionMatrix();
                renderer.setSize(width, height);
            }
        }
    });
    resizeObserver.observe(hero);

    // Inicia animação se não estiver pausado
    if (!isPaused) {
        animId = requestAnimationFrame(animar);
    }

    // Limpeza ao descarregar a página
    window.addEventListener('beforeunload', () => {
        cancelAnimationFrame(animId);
        observerHero.disconnect();
        resizeObserver.disconnect();
        clearInterval(intervalHeroCheck);
        limparTudo();
        renderer.dispose();
    });

})();
