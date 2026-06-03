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
   PARTICLES
════════════════════════════════════ */
const CLR = ["255,255,255","180,100,255","80,180,255","255,80,160","80,255,200"];
const amb = Array.from({length:100}, ()=>({
    x: Math.random()*window.innerWidth,
    y: Math.random()*window.innerHeight,
    r: .5+Math.random()*1.8,
    vx: (Math.random()-.5)*.35, vy: (Math.random()-.5)*.35,
    a: .12+Math.random()*.45, ad: Math.random()>.5 ? 1 : -1,
    c: CLR[Math.floor(Math.random()*CLR.length)]
}));
const trail = [];
window.addEventListener("mousemove", e=>{
    if(Math.random()>.5) return;
    trail.push({
        x:e.clientX, y:e.clientY,
        r:1.2+Math.random()*2, a:.55,
        vx:(Math.random()-.5)*1.5,
        vy:(Math.random()-.5)*1.5-.5,
        c:CLR[Math.floor(Math.random()*CLR.length)]
    });
    if(trail.length>80) trail.shift();
});

function drawP(){
    actx.clearRect(0,0,ambCvs.width,ambCvs.height);
    amb.forEach(p=>{
        p.x+=p.vx; p.y+=p.vy; p.a+=.003*p.ad;
        if(p.a>.65||p.a<.06) p.ad*=-1;
        if(p.x<0) p.x=ambCvs.width;  if(p.x>ambCvs.width)  p.x=0;
        if(p.y<0) p.y=ambCvs.height; if(p.y>ambCvs.height) p.y=0;
        actx.beginPath(); actx.arc(p.x,p.y,p.r,0,Math.PI*2);
        actx.fillStyle=`rgba(${p.c},${p.a.toFixed(2)})`; actx.fill();
    });
    for(let i=trail.length-1;i>=0;i--){
        const p=trail[i];
        p.x+=p.vx; p.y+=p.vy; p.a-=.028; p.r*=.96;
        if(p.a<=0){ trail.splice(i,1); continue; }
        actx.beginPath(); actx.arc(p.x,p.y,p.r,0,Math.PI*2);
        actx.fillStyle=`rgba(${p.c},${p.a.toFixed(2)})`; actx.fill();
    }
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
    const ex = e.clientX||(e.touches&&e.touches[0].clientX)||window.innerWidth/2;
    const ey = e.clientY||(e.touches&&e.touches[0].clientY)||window.innerHeight/2;
    triggerBurst(ex,ey);
    lockScreen.classList.add("fade-out");
    introVid.muted = false;
    bgVid.muted = false;
    setTimeout(()=>{
        lockScreen.style.display = "none";
        introCont.style.display = "flex";
        introVid.play().catch(()=> showMain());
    }, 800);
}
lockCardEl.addEventListener("click",      handleEnter);
lockCardEl.addEventListener("touchstart", handleEnter, {passive:true});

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
    bgVid.play().catch(()=>{});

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
