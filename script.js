/* ============================================================
   script.js — Furkan Karaaslan
   Zigzag Z-Tunnel · Auto Tour · Grid Stack · Swipe · Particles
============================================================ */
(function(){
"use strict";

/* ── DOM ── */
const lockScreen  = document.getElementById("lock-screen");
const lockCardEl  = document.getElementById("lock-card");
const lockGlow    = lockCardEl.querySelector(".card-glow");
const introCont   = document.getElementById("intro-container");
const introVid    = document.getElementById("intro-video");
const mainContent = document.getElementById("main-content");
const bgVid       = document.getElementById("bg-video");
const camera      = document.getElementById("camera");
const dotsWrap    = document.getElementById("nav-dots");
const dots        = Array.from(dotsWrap.querySelectorAll(".dot"));
const ambCvs      = document.getElementById("particle-canvas");
const burstCvs    = document.getElementById("burst-canvas");
const actx        = ambCvs.getContext("2d");
const bctx        = burstCvs.getContext("2d");
const cards       = Array.from(document.querySelectorAll(".holo-card"));

/* ── Config ── */
const N = cards.length;
const GAP_Z = 700;

const visCvs      = document.getElementById("audio-visualizer");
const vctx        = visCvs ? visCvs.getContext("2d") : null;
const visCvsB     = document.getElementById("audio-visualizer-bottom");
const vctxB       = visCvsB ? visCvsB.getContext("2d") : null;

/* Wide zigzag: center → far right → far left → far right → far left */
const OFFX = [0, 220, -220, 220, -220];
const OFFY = [0,  20,  -15,  20,  -15];

let cur = 0;
let busy = false;
let mainReady = false;
let lockHidden = false;
let touring = false;

/* ════════════════════════════════════
   CANVAS
════════════════════════════════════ */
function resize(){
    ambCvs.width  = burstCvs.width  = window.innerWidth;
    ambCvs.height = burstCvs.height = window.innerHeight;
    if(visCvs) {
        visCvs.width = window.innerWidth;
        visCvs.height = 200;
    }
    if(visCvsB) {
        visCvsB.width = window.innerWidth;
        visCvsB.height = 200;
    }
}
window.addEventListener("resize", resize);
resize();

/* ════════════════════════════════════
   POSITION CARDS — zigzag tunnel
════════════════════════════════════ */
function getCardPos(i){
    return `translateX(${OFFX[i]}px) translateY(${OFFY[i]}px) translateZ(${-i*GAP_Z}px)`;
}

function positionCards(){
    cards.forEach((c,i)=>{
        const pos = getCardPos(i);
        c.style.setProperty("--pos", pos);
        c.style.transform = pos;
    });
}

/* ════════════════════════════════════
   CAMERA — fly to card[cur], centering it
════════════════════════════════════ */
function moveCamera(instant, speed){
    const z =  cur * GAP_Z;
    const x = -OFFX[cur];
    const y = -OFFY[cur];
    const dur = speed || .85;
    camera.style.transition = instant
        ? "none"
        : `transform ${dur}s cubic-bezier(.65,0,.35,1)`;
    camera.style.transform =
        `translate(-50%,-50%) translateX(${x}px) translateY(${y}px) translateZ(${z}px)`;
}

/* ════════════════════════════════════
   UPDATE STATES
════════════════════════════════════ */
function updateStates(){
    cards.forEach((c,i)=>{
        c.classList.remove("is-active","is-near","is-far");
        c.style.transition = "opacity .5s, filter .5s";
        c.style.zIndex = "";
        const pos = getCardPos(i);
        c.style.setProperty("--pos", pos);
        c.style.transform = pos;
        const d = Math.abs(i - cur);
        if(d === 0)      c.classList.add("is-active");
        else if(d === 1) c.classList.add("is-near");
        else             c.classList.add("is-far");
    });
    dots.forEach((d,i)=> d.classList.toggle("active", i===cur));
}

/* ════════════════════════════════════
   NAVIGATE
════════════════════════════════════ */
function goTo(idx){
    if(!mainReady || busy || touring) return;
    if(idx < 0 || idx >= N) return;

    busy = true;
    cur = idx;
    moveCamera(false);
    updateStates();
    setTimeout(()=>{ busy = false; }, 900);
}

/* ── Dots ── */
dots.forEach(d=> d.addEventListener("click", ()=>{
    if(!mainReady || touring) return;
    goTo(+d.dataset.i);
}));

/* ── Keyboard ── */
document.addEventListener("keydown", e=>{
    if(!mainReady || touring) return;
    if(e.key==="ArrowDown"||e.key==="ArrowRight") goTo(cur+1);
    if(e.key==="ArrowUp"  ||e.key==="ArrowLeft")  { stackMode ? exitStack(cur) : goTo(cur-1); }
});

/* ── Wheel ── */
let wLock = false;
window.addEventListener("wheel", e=>{
    if(!mainReady || wLock || touring) return;
    wLock = true;
    if(e.deltaY > 0) goTo(cur+1);
    else goTo(cur-1);
    setTimeout(()=>{ wLock = false; }, 1000);
}, {passive:true});

/* ── Touch swipe ── */
let tx0=0, ty0=0;
window.addEventListener("touchstart", e=>{
    tx0 = e.touches[0].clientX;
    ty0 = e.touches[0].clientY;
}, {passive:true});
window.addEventListener("touchend", e=>{
    if(!mainReady || busy || touring) return;
    const dx = e.changedTouches[0].clientX - tx0;
    const dy = e.changedTouches[0].clientY - ty0;
    const vert = Math.abs(dy) >= Math.abs(dx);
    const fwd  = vert ? dy < -40 : dx < -40;
    const back = vert ? dy > 40  : dx > 40;
    if(fwd)       goTo(cur+1);
    else if(back) goTo(cur-1);
}, {passive:true});

/* ════════════════════════════════════
   AUTO TOUR — sweep forward then back
════════════════════════════════════ */
function autoTour(){
    touring = true;
    const tourSpeed = .65; // seconds per card
    const pause = tourSpeed * 1000 + 200;
    let step = 0;

    // Forward: 0 → 1 → 2 → 3 → 4
    function flyForward(){
        if(step >= N) { step = N - 1; flyBackward(); return; }
        cur = step;
        moveCamera(false, tourSpeed);
        updateStates();
        step++;
        setTimeout(flyForward, pause);
    }

    // Backward: 4 → 3 → 2 → 1 → 0
    function flyBackward(){
        if(step < 0){
            touring = false;
            cur = 0;
            moveCamera(false, tourSpeed);
            updateStates();
            return;
        }
        cur = step;
        moveCamera(false, tourSpeed);
        updateStates();
        step--;
        setTimeout(flyBackward, pause);
    }

    flyForward();
}

/* ════════════════════════════════════
   PARTICLES (STARFIELD WARP)
════════════════════════════════════ */
const CLR = ["255,255,255","180,100,255","80,180,255","255,80,160","80,255,200"];
const amb = Array.from({length:200}, ()=>({
    x: (Math.random() - 0.5) * window.innerWidth * 2.5,
    y: (Math.random() - 0.5) * window.innerHeight * 2.5,
    z: Math.random() * 1000,
    prevZ: Math.random() * 1000,
    c: CLR[Math.floor(Math.random()*CLR.length)]
}));

function drawP(){
    actx.clearRect(0,0,ambCvs.width,ambCvs.height);
    const cx = ambCvs.width / 2;
    const cy = ambCvs.height / 2;
    
    // Draw intense neon warp lines
    amb.forEach(p=>{
        p.prevZ = p.z;
        p.z -= 5; // speed of light streaks
        if(p.z <= 1) {
            p.z = 1000;
            p.prevZ = 1000;
            p.x = (Math.random() - 0.5) * ambCvs.width * 2.5;
            p.y = (Math.random() - 0.5) * ambCvs.height * 2.5;
        }
        
        const perspective = 400 / p.z;
        const px = cx + p.x * perspective;
        const py = cy + p.y * perspective;
        
        const prevPerspective = 400 / p.prevZ;
        const prevPx = cx + p.x * prevPerspective;
        const prevPy = cy + p.y * prevPerspective;
        
        // Don't draw if outside screen bounds
        if(px < 0 || px > ambCvs.width || py < 0 || py > ambCvs.height) return;
        
        actx.beginPath(); 
        actx.moveTo(prevPx, prevPy);
        actx.lineTo(px, py);
        
        actx.lineWidth = Math.max(1, 4 * perspective);
        actx.lineCap = "round";
        const alpha = Math.min(1, Math.max(0, 1 - (p.z / 1000)));
        
        // Heavy Neon Glow
        actx.shadowBlur = 15;
        actx.shadowColor = `rgba(${p.c}, 1)`;
        actx.strokeStyle = `rgba(${p.c}, ${alpha.toFixed(2)})`; 
        
        actx.stroke();
    });
    
    requestAnimationFrame(drawP);
}
drawP();

/* ════════════════════════════════════
   BURST
════════════════════════════════════ */
let bp=[],bon=false;
function triggerBurst(cx,cy){
    bon=true;
    for(let i=0;i<100;i++){
        const a=Math.random()*Math.PI*2, s=2+Math.random()*9;
        bp.push({x:cx,y:cy,vx:Math.cos(a)*s,vy:Math.sin(a)*s-.6,
            r:1+Math.random()*3,a:1,g:.06+Math.random()*.14,
            c:CLR[Math.floor(Math.random()*CLR.length)]});
    }
}
function drawB(){
    bctx.clearRect(0,0,burstCvs.width,burstCvs.height);
    let alive=0;
    bp.forEach(p=>{
        p.x+=p.vx; p.y+=p.vy; p.vy+=p.g;
        p.a-=.02; p.r*=.97;
        if(p.a<=0) return; alive++;
        bctx.beginPath(); bctx.arc(p.x,p.y,p.r,0,Math.PI*2);
        bctx.fillStyle=`rgba(${p.c},${p.a.toFixed(2)})`; bctx.fill();
    });
    if(alive===0&&bon){ bon=false; bp=[]; }
    requestAnimationFrame(drawB);
}
drawB();

/* ════════════════════════════════════
   LOCK TILT
════════════════════════════════════ */
document.addEventListener("mousemove", e=>{
    if(lockHidden) return;
    const r = lockCardEl.getBoundingClientRect();
    if(r.width === 0) return;
    const dx = (e.clientX-(r.left+r.width/2)) / (r.width/2);
    const dy = (e.clientY-(r.top +r.height/2)) / (r.height/2);
    lockCardEl.style.transform = `rotateX(${-dy*20}deg) rotateY(${dx*20}deg)`;
    if(lockGlow)
        lockGlow.style.transform = `translate(calc(-50% + ${dx*40}px),calc(-50% + ${dy*40}px))`;
});

/* ════════════════════════════════════
   ENTER
════════════════════════════════════ */
function handleEnter(e){
    if(lockHidden) return;
    lockHidden = true;
    
    let ex = window.innerWidth / 2;
    let ey = window.innerHeight / 2;
    if(e) {
        if(e.clientX !== undefined) {
            ex = e.clientX;
            ey = e.clientY;
        } else if(e.changedTouches && e.changedTouches.length > 0) {
            ex = e.changedTouches[0].clientX;
            ey = e.changedTouches[0].clientY;
        }
    }
    
    triggerBurst(ex,ey);
    lockScreen.classList.add("fade-out");
    
    // IMPORTANT: Make visible BEFORE calling play() to prevent Safari from blocking
    introCont.style.display = "flex";
    mainContent.classList.remove("hidden");
    
    introVid.muted = false;
    bgVid.muted = false;
    
    // AUDIO VISUALIZER (Simulated to prevent CORS muting on local files)
    if(!window.visualizerStarted) {
        window.visualizerStarted = true;
        
        function drawVisualizer() {
            if(!vctx) return;
            vctx.clearRect(0, 0, visCvs.width, visCvs.height);
            if(vctxB) vctxB.clearRect(0, 0, visCvsB.width, visCvsB.height);
            
            const time = Date.now() / 1000; 
            const h = visCvs.height;
            const w = visCvs.width;
            
            // Simulated audio energy for EQ reaction
            let rhythm = Math.pow(Math.sin(time * 4 * Math.PI), 4); // Steady pulse
            let drum = (Math.random() > 0.95) ? Math.random() : 0;  // Random sharp beat
            let audioEnergy = (rhythm * 0.3) + (drum * 0.7);
            
            // Northern Lights (Aurora) colors - Much more faded/faint
            const colors = [
                `hsla(150, 100%, 55%, 0.25)`, // Emerald Green
                `hsla(190, 100%, 55%, 0.25)`, // Cyan Blue
                `hsla(280, 100%, 65%, 0.25)`  // Purple/Magenta
            ];
            
            for(let i = 0; i < 3; i++) {
                vctx.beginPath();
                vctx.moveTo(0, 0);
                if(vctxB) {
                    vctxB.beginPath();
                    vctxB.moveTo(0, h);
                }
                
                let baseH = h * 0.15; // Base aurora thickness
                let waveFreq = 0.003 + (i * 0.001);
                let speed = 2 + i;
                
                let maxW = Math.ceil(w / 20) * 20;
                
                for(let x = 0; x <= maxW; x += 20) {
                    // Smooth flowing horizontal wave
                    let wave1 = Math.sin(x * waveFreq - time * speed);
                    let wave2 = Math.sin(x * 0.01 + time * (speed * 1.5));
                    
                    let rawY = baseH + (wave1 * baseH * 0.6) + (wave2 * baseH * 0.4);
                    
                    // EQ Reaction: Multiply Y based on audio energy (heavy spikes towards center)
                    let centerDist = Math.abs(x - w/2) / (w/2);
                    let localBass = 1 - (centerDist * 0.3); // Slightly stronger in center
                    let reaction = 1 + (audioEnergy * localBass * 3.5); 
                    
                    let finalY = rawY * reaction;
                    vctx.lineTo(x, finalY);
                    if(vctxB) vctxB.lineTo(x, h - finalY);
                }
                
                vctx.lineTo(maxW, 0);
                vctx.lineTo(0, 0);
                vctx.closePath();
                
                if(vctxB) {
                    vctxB.lineTo(maxW, h);
                    vctxB.lineTo(0, h);
                    vctxB.closePath();
                }
                
                // Aurora Gradient (Dense color on top, fades to transparent on bottom)
                let grad = vctx.createLinearGradient(0, 0, 0, h);
                grad.addColorStop(0, colors[i]);
                grad.addColorStop(1, 'transparent');
                
                vctx.fillStyle = grad;
                
                // Soft neon glow
                vctx.shadowBlur = 40;
                vctx.shadowColor = colors[i];
                
                vctx.fill();
                
                if(vctxB) {
                    let gradB = vctxB.createLinearGradient(0, h, 0, 0);
                    gradB.addColorStop(0, colors[i]);
                    gradB.addColorStop(1, 'transparent');
                    vctxB.fillStyle = gradB;
                    vctxB.shadowBlur = 40;
                    vctxB.shadowColor = colors[i];
                    vctxB.fill();
                }
            }
            
            requestAnimationFrame(drawVisualizer);
        }
        drawVisualizer();
    }
    
    let playFailed = false;

    let introPromise = introVid.play();
    if(introPromise !== undefined) {
        introPromise.catch(e => {
            console.warn("Intro Play Error:", e);
        });
    }

    let bgPromise = bgVid.play();
    if(bgPromise !== undefined) {
        bgPromise.catch(e => {
            console.warn("BG Play Error in handleEnter:", e);
        });
    }

    setTimeout(()=>{
        lockScreen.style.display = "none";
        if(playFailed){
            introCont.style.display = "none";
        }
    }, 800);
}
lockCardEl.addEventListener("click",      handleEnter);
lockCardEl.addEventListener("touchend",   handleEnter, {passive:true});

introVid.addEventListener("ended", ()=>{
    introCont.style.opacity = "0";
    setTimeout(()=>{ introCont.style.display="none"; showMain(); }, 1000);
});

/* ════════════════════════════════════
   SHOW MAIN
════════════════════════════════════ */
function showMain(){
    mainContent.classList.remove("hidden");
    void mainContent.offsetWidth;
    mainContent.classList.add("visible");
    
    let bgP = bgVid.play();
    if(bgP !== undefined){
        bgP.catch((e)=>{
            console.warn("BG Play Error in showMain:", e);
        });
    }

    positionCards();
    cur = 0;
    moveCamera(true);
    updateStates();
    dotsWrap.classList.add("show");
    initCardTilt();
    mainReady = true;

    /* Start auto-tour after a brief pause */
    setTimeout(()=>{
        autoTour();
    }, 600);
}

/* ════════════════════════════════════
   CARD TILT + FOIL
════════════════════════════════════ */
function initCardTilt(){
    cards.forEach((card, idx)=>{
        const foil = card.querySelector(".holo-foil");

        card.addEventListener("mousemove", e=>{
            if(!card.classList.contains("is-active")) return;
            const r  = card.getBoundingClientRect();
            if(r.width === 0) return;
            const dx = (e.clientX-(r.left+r.width/2)) / (r.width/2);
            const dy = (e.clientY-(r.top +r.height/2)) / (r.height/2);

            const z = -idx * GAP_Z;
            card.style.transform =
                `translateX(${OFFX[idx]}px) translateY(${OFFY[idx]}px) translateZ(${z}px)
                 rotateX(${-dy*14}deg) rotateY(${dx*14}deg) scale(1.04)`;

            if(foil){
                const ang = Math.atan2(dy,dx)*(180/Math.PI)+135;
                foil.style.backgroundImage = `linear-gradient(${ang}deg,
                    rgba(255,0,128,.14) 0%,rgba(255,150,0,.1) 18%,
                    rgba(255,255,0,.08) 33%,rgba(0,255,128,.1) 50%,
                    rgba(0,128,255,.1) 66%,rgba(128,0,255,.14) 83%,
                    rgba(255,0,128,.14) 100%)`;
            }
        });

        card.addEventListener("mouseleave", ()=>{
            const z = -idx * GAP_Z;
            card.style.transform =
                `translateX(${OFFX[idx]}px) translateY(${OFFY[idx]}px) translateZ(${z}px)`;
            if(foil) foil.style.backgroundImage = "";
        });
    });
}

})();
