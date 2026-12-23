/*
  Glass developer-docs overview: a design study.

  "Orbit" is a fictional AI cloud. Every product name, model, URL and code
  sample on this page is made up for the demo.

  Highlights: liquid-glass cards with a pointer-tracked specular, conic edge
  light, 3D "jelly" icons (2D transforms only), a rack that glows, sweeps and
  hums on hover (Web Audio, no audio file), and a replayed code run.
  Everything respects prefers-reduced-motion.
*/
import { useState, useEffect } from "react";

export function DevOverview() {
  const [lang, setLang] = useState("py");
  const [sdk, setSdk] = useState("openai");
  const [copied, setCopied] = useState(false);
  const [urlCopied, setUrlCopied] = useState(false);
  // Rack sound. Synthesized with Web Audio, no audio file: a warm low drone, a soft fan,
  // and gentle pentatonic pings through an echo. It starts when the pointer enters the rack
  // and fades out when it leaves. Browsers allow audio only after the reader has clicked,
  // tapped or pressed a key on the page, so a hover before that stays silent; the first such
  // gesture unlocks it, and starts it at once if the pointer is already on the rack.
  const [aud] = useState(() => ({ ctx: null, master: null, echo: null, timer: 0, susp: 0, hover: false, check: 0 }));
  // True only after a hover found the browser refusing audio; shows the "Click to hear" hint.
  const [blocked, setBlocked] = useState(false);
  const ensureAudio = () => {
    if (aud.ctx || typeof window === "undefined") return;
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const ctx = new AC();
    const tone = ctx.createBiquadFilter(); tone.type = "lowpass"; tone.frequency.value = 3800; tone.connect(ctx.destination);
    const master = ctx.createGain(); master.gain.value = 0; master.connect(tone);
    // drone: A1, E2, A2, each a slightly detuned pair for a slow chorus
    const drone = ctx.createGain(); drone.gain.value = 0.32; drone.connect(master);
    [[55, 0.5], [82.41, 0.22], [110, 0.18]].forEach(([f, g]) => {
      [0, 0.35].forEach((dt) => {
        const o = ctx.createOscillator(); o.type = "sine"; o.frequency.value = f + dt;
        const gg = ctx.createGain(); gg.gain.value = g / 2; o.connect(gg); gg.connect(drone); o.start();
      });
    });
    // fan: brown noise, low-passed, slowly breathing
    const len = ctx.sampleRate * 2; const buf = ctx.createBuffer(1, len, ctx.sampleRate); const d = buf.getChannelData(0); let last = 0;
    for (let i = 0; i < len; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.5; }
    const noise = ctx.createBufferSource(); noise.buffer = buf; noise.loop = true;
    const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 480; lp.Q.value = 0.5;
    const fan = ctx.createGain(); fan.gain.value = 0.5;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.12; const lfoG = ctx.createGain(); lfoG.gain.value = 120; lfo.connect(lfoG); lfoG.connect(lp.frequency); lfo.start();
    noise.connect(lp); lp.connect(fan); fan.connect(master); noise.start();
    // echo for the pings
    const echo = ctx.createDelay(1); echo.delayTime.value = 0.32; const fb = ctx.createGain(); fb.gain.value = 0.38;
    const wet = ctx.createGain(); wet.gain.value = 0.5; echo.connect(fb); fb.connect(echo); echo.connect(wet); wet.connect(master);
    aud.ctx = ctx; aud.master = master; aud.echo = echo;
  };
  const ping = () => {
    if (!aud.hover || !aud.ctx || aud.ctx.state !== "running") return;
    const ctx = aud.ctx; const t = ctx.currentTime;
    const notes = [440, 523.25, 587.33, 659.25, 783.99, 880];
    const o = ctx.createOscillator(); o.type = "sine"; o.frequency.value = notes[Math.floor(Math.random() * notes.length)];
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.16, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
    o.connect(g); g.connect(aud.master); g.connect(aud.echo); o.start(t); o.stop(t + 1);
    aud.timer = setTimeout(ping, 450 + Math.random() * 700);
  };
  const startSound = () => {
    if (!aud.ctx || !aud.hover) return;
    clearTimeout(aud.susp);
    aud.ctx.resume().then(() => {
      setBlocked(false);
      if (!aud.hover) return;
      const t = aud.ctx.currentTime; aud.master.gain.cancelScheduledValues(t); aud.master.gain.setTargetAtTime(0.11, t, 0.25);
      clearTimeout(aud.timer); aud.timer = setTimeout(ping, 300);
    }).catch(() => {});
    // Browsers that refuse audio leave the context suspended instead of failing loudly.
    clearTimeout(aud.check);
    aud.check = setTimeout(() => { if (aud.hover && aud.ctx && aud.ctx.state !== "running") setBlocked(true); }, 250);
  };
  const stopSound = () => {
    clearTimeout(aud.timer); if (!aud.ctx) return;
    const t = aud.ctx.currentTime; aud.master.gain.cancelScheduledValues(t); aud.master.gain.setTargetAtTime(0, t, 0.15);
    clearTimeout(aud.susp); aud.susp = setTimeout(() => { if (aud.ctx && !aud.hover) aud.ctx.suspend(); }, 900);
  };
  const onRackEnter = () => {
    if (window.matchMedia && !window.matchMedia("(hover: hover)").matches) return;
    aud.hover = true; ensureAudio(); startSound();
  };
  const onRackLeave = () => { aud.hover = false; stopSound(); };
  useEffect(() => {
    const unlock = () => { ensureAudio(); if (aud.hover) startSound(); else if (aud.ctx) aud.ctx.suspend(); };
    const hide = () => { if (document.hidden) { aud.hover = false; stopSound(); } };
    document.addEventListener("pointerdown", unlock, { once: true });
    document.addEventListener("keydown", unlock, { once: true });
    document.addEventListener("visibilitychange", hide);
    return () => {
      document.removeEventListener("pointerdown", unlock); document.removeEventListener("keydown", unlock);
      document.removeEventListener("visibilitychange", hide);
      clearTimeout(aud.timer); clearTimeout(aud.susp); clearTimeout(aud.check); if (aud.ctx) aud.ctx.close();
    };
  }, []);
  // Run replays a canned sample output, word by word. It is a replay,
  // not a live call, so it shows a word count and no speed figure.
  const sample = "A lighthouse keeper wired a tiny solar lamp for the gull that nested on her railing every spring. Each night after that, the lamp blinked hello from the gull\u2019s nest, and the whole harbor started calling it the second lighthouse.";
  const words = sample.match(/\s*\S+/g);
  const [shown, setShown] = useState(0);
  const [running, setRunning] = useState(false);
  const [ran, setRan] = useState(false);
  useEffect(() => { setRunning(false); setShown(0); setRan(false); }, [lang, sdk]);
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setShown((n) => Math.min(n + 1, words.length)), 34);
    return () => clearInterval(id);
  }, [running]);
  useEffect(() => { if (running && shown >= words.length) setRunning(false); }, [shown, running]);
  const onRun = () => {
    const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setRan(true);
    if (reduce) { setShown(words.length); return; }
    setShown(0); setRunning(true);
  };

  useEffect(() => {
    if (typeof window === "undefined") return;
    const host = document.querySelector(".dvo");
    if (!host) return;
    const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const els = host.querySelectorAll(".dvo-reveal");
    let io = null;
    const codecard = host.querySelector(".dvo-codecard");
    let flashT = 0;
    const flash = () => {
      if (!codecard || reduce) return;
      codecard.classList.remove("dvo-flash"); void codecard.offsetWidth; codecard.classList.add("dvo-flash");
      clearTimeout(flashT); flashT = setTimeout(() => codecard.classList.remove("dvo-flash"), 1400);
    };
    const stat2 = host.querySelector("#dvo-2v");
    if (stat2) stat2.addEventListener("pointerenter", flash);
    if (!reduce && "IntersectionObserver" in window) {
      io = new IntersectionObserver((entries) => {
        entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); if (en.target === codecard) setTimeout(flash, 600); } });
      }, { threshold: 0.12, rootMargin: "0px 0px -8% 0px" });
      els.forEach((el) => io.observe(el));
    } else {
      els.forEach((el) => el.classList.add("in"));
    }
    // Hovering the rack makes it glow and runs one light sweep across it. The sweep is masked to the
    // rack image itself, read from the img at runtime so the URL already carries the /docs base path
    // (a CSS url() would not).
    const rimg = host.querySelector(".dvo-rack-img"); const sweep = host.querySelector(".dvo-rack-sweep");
    const setMask = () => { const u = rimg.currentSrc || rimg.src; if (!u || !sweep) return; sweep.style.setProperty("--rm", "url(\"" + u + "\")"); };
    if (!reduce && rimg && sweep) { if (rimg.complete && rimg.naturalWidth) setMask(); else rimg.addEventListener("load", setMask, { once: true }); }
    if (reduce) return () => { if (io) io.disconnect(); if (stat2) stat2.removeEventListener("pointerenter", flash); };
    // Pointer tilt for the rack and the slab stack. The frame loop only runs
    // while the eased values are still catching up, then stops.
    const t = { mx: 0, my: 0 }; const c = { mx: 0, my: 0 };
    let raf = 0;
    const tick = () => {
      c.mx += (t.mx - c.mx) * 0.08; c.my += (t.my - c.my) * 0.08;
      host.style.setProperty("--mx", c.mx.toFixed(3)); host.style.setProperty("--my", c.my.toFixed(3));
      if (Math.abs(t.mx - c.mx) > 0.002 || Math.abs(t.my - c.my) > 0.002) raf = requestAnimationFrame(tick); else raf = 0;
    };
    const onMove = (e) => {
      t.mx = (e.clientX / window.innerWidth) * 2 - 1;
      t.my = (e.clientY / window.innerHeight) * 2 - 1;
      if (!raf) raf = requestAnimationFrame(tick);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    const cards = Array.from(host.querySelectorAll(".dvo-lg"));
    const onCard = (e) => {
      const el = e.currentTarget; const r = el.getBoundingClientRect();
      el.style.setProperty("--px", ((e.clientX - r.left) / r.width * 100).toFixed(1) + "%");
      el.style.setProperty("--py", ((e.clientY - r.top) / r.height * 100).toFixed(1) + "%");
    };
    cards.forEach((el) => el.addEventListener("pointermove", onCard, { passive: true }));
    return () => {
      window.removeEventListener("pointermove", onMove);
      cards.forEach((el) => el.removeEventListener("pointermove", onCard));
      if (raf) cancelAnimationFrame(raf);
      if (io) io.disconnect();
      if (stat2) stat2.removeEventListener("pointerenter", flash);
      clearTimeout(flashT);
    };
  }, []);

  const CSS = `
  .dvo{--ease:cubic-bezier(.32,.72,0,1);--acc:#0EA58F;--acc2:#0B6B5E;--glow:rgba(14,165,143,.45);
    --ink:#141418;--mut:#5b5f6b;--ink2:#3c3f4a;--glass:rgba(255,255,255,.62);--bd:rgba(14,165,143,.22);
    --hl:rgba(255,255,255,.9);--ghost:rgba(255,255,255,.6);--ghost-bd:rgba(20,20,24,.12);--code:#1f7a5c;--kw:#C2552A;
    --slab:rgba(255,255,255,.92);--slab-t:#0B6B5E;--pill-bg:rgba(14,165,143,.10);--pill-t:#0B6B5E;--pill-bd:rgba(14,165,143,.22);
    --ico-bg:rgba(14,165,143,.14);--ico-t:#0B6B5E;--grid:rgba(14,165,143,.14);
    position:relative;overflow:hidden;border-radius:18px;margin:0 0 8px;color:var(--ink);
    background:radial-gradient(900px 560px at 85% -10%,rgba(14,165,143,.20),transparent 60%),radial-gradient(700px 480px at -10% 35%,rgba(255,138,91,.12),transparent 60%),linear-gradient(180deg,#f5fbfa 0%,#f9fafb 50%,#edf6f4 100%)}
  .dark .dvo{--acc2:#4FD1BD;--glow:rgba(14,165,143,.55);--ink:#F2F2EF;--mut:#B3B3AE;--ink2:#C9CBD1;--glass:rgba(255,255,255,.06);--bd:rgba(79,209,189,.22);
    --hl:rgba(255,255,255,.09);--ghost:rgba(255,255,255,.06);--ghost-bd:rgba(255,255,255,.16);--code:#7FD4B0;--kw:#FFB38A;
    --slab:rgba(26,44,42,.96);--slab-t:#B8F2E6;--pill-bg:rgba(14,165,143,.22);--pill-t:#B8F2E6;--pill-bd:rgba(79,209,189,.35);
    --ico-bg:rgba(14,165,143,.28);--ico-t:#B8F2E6;--grid:rgba(79,209,189,.16);
    background:radial-gradient(900px 560px at 85% -10%,rgba(14,165,143,.42),transparent 60%),radial-gradient(700px 480px at -10% 35%,rgba(255,138,91,.22),transparent 60%),linear-gradient(180deg,#132120 0%,#111716 50%,#0d1211 100%)}
  .dvo *{box-sizing:border-box}
  .dvo a{text-decoration:none;color:var(--acc2);transition:color .35s var(--ease)}
  .dvo a,.dvo .prose a,.prose .dvo a{text-decoration:none !important;border-bottom:0 !important;font-weight:inherit}
  .dvo a.dvo-title{font-weight:700}.dvo a.dvo-title:hover{color:var(--acc2)}
  .dvo a:hover{color:var(--acc)}
  .dvo h1,.dvo h2{margin:0;color:var(--ink);letter-spacing:-.025em;line-height:1.08;text-wrap:balance}
  .dvo h2{font-size:clamp(24px,3vw,32px);font-weight:800}
  .dvo h2.dvo-h1{font-size:clamp(34px,5vw,54px);font-weight:800}
  .dvo p{margin:0}
  .dvo-wrap{position:relative;z-index:1;padding:40px 28px 44px;display:flex;flex-direction:column;gap:52px}
  .dvo-layer{position:absolute;pointer-events:none;will-change:transform}
  .dvo-orb{position:absolute;border-radius:50%;filter:blur(60px);pointer-events:none}
  .dvo-grid{position:absolute;inset:0;opacity:.28}
  .dvo-glass{position:relative;background:var(--glass);backdrop-filter:blur(22px) saturate(150%);-webkit-backdrop-filter:blur(22px) saturate(150%);
    border:1px solid var(--bd);border-radius:18px;overflow:hidden;color:inherit;
    box-shadow:0 1px 0 var(--hl) inset,0 0 0 0 var(--glow),0 18px 44px -20px rgba(11,107,94,.28);
    transition:transform .6s var(--ease),border-color .6s var(--ease),box-shadow .6s var(--ease)}
  .dvo-glass:hover{transform:translateY(-3px);border-color:rgba(14,165,143,.6);box-shadow:0 1px 0 var(--hl) inset,0 0 40px -8px var(--glow),0 26px 60px -22px rgba(11,107,94,.4)}
  .dvo-glass::before{content:"";position:absolute;inset:-1px;border-radius:inherit;padding:1px;
    background:linear-gradient(135deg,rgba(79,209,189,.55),transparent 40%,transparent 60%,rgba(255,140,100,.35));
    -webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude;pointer-events:none;opacity:.7}
  .dvo-glass::after{content:"";position:absolute;inset:0;background:linear-gradient(115deg,transparent 30%,rgba(255,255,255,.5) 45%,transparent 60%);
    transform:translateX(-120%);transition:transform 1.1s var(--ease);pointer-events:none}
  .dark .dvo-glass::after{background:linear-gradient(115deg,transparent 30%,rgba(255,255,255,.12) 45%,transparent 60%)}
  .dvo-glass:hover::after{transform:translateX(120%)}
  .dvo-eyebrow{font-size:11px;letter-spacing:.14em;text-transform:uppercase;font-weight:700;color:var(--acc)}
  .dvo-pill{display:inline-flex;align-items:center;gap:6px;padding:5px 11px;border-radius:999px;font-size:12px;font-weight:600;background:var(--pill-bg);color:var(--pill-t);border:1px solid var(--pill-bd);width:max-content}
  .dvo-dot{width:7px;height:7px;border-radius:50%;background:#4FD1BD;box-shadow:0 0 10px #4FD1BD}
  .dvo-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:46px;padding:0 20px;border-radius:14px;font-size:14px;font-weight:700;border:1px solid transparent;
    transition:transform .45s var(--ease),filter .45s var(--ease),border-color .45s var(--ease),box-shadow .45s var(--ease)}
  .dvo-btn:active{transform:scale(.97)}
  .dvo-btn-primary{background:linear-gradient(135deg,#4FD1BD,#0EA58F 60%,#087A6B);color:#fff !important;box-shadow:0 14px 34px -10px rgba(14,165,143,.8)}
  .dvo-btn-primary:hover{filter:brightness(1.1);transform:translateY(-1px);box-shadow:0 0 36px -4px var(--glow),0 16px 36px -10px rgba(14,165,143,.8)}
  .dvo-btn-ghost{background:linear-gradient(180deg,rgba(255,255,255,.98),rgba(232,248,244,.92));color:var(--ink) !important;border-color:rgba(14,165,143,.38);
    box-shadow:inset 0 1px 0 #fff,inset 0 -2px 0 rgba(14,165,143,.16),0 8px 18px -10px rgba(11,107,94,.5),0 1px 2px rgba(0,0,0,.08)}
  .dvo-btn-ghost:hover{transform:translateY(-1px);border-color:rgba(14,165,143,.7);color:var(--acc2) !important;box-shadow:inset 0 1px 0 #fff,inset 0 -2px 0 rgba(14,165,143,.2),0 0 28px -6px var(--glow),0 12px 24px -10px rgba(11,107,94,.55)}
  .dvo-btn-ghost:active{transform:translateY(1px);box-shadow:inset 0 2px 4px rgba(11,107,94,.25),0 2px 6px -4px rgba(0,0,0,.2)}
  .dark .dvo-btn-ghost{background:linear-gradient(180deg,rgba(255,255,255,.14),rgba(255,255,255,.05));border-color:rgba(79,209,189,.35);
    box-shadow:inset 0 1px 0 rgba(255,255,255,.28),inset 0 -2px 0 rgba(0,0,0,.35),0 10px 22px -12px rgba(0,0,0,.8)}
  .dark .dvo-btn-ghost:hover{border-color:rgba(79,209,189,.8);color:#fff !important;box-shadow:inset 0 1px 0 rgba(255,255,255,.35),inset 0 -2px 0 rgba(0,0,0,.35),0 0 32px -6px var(--glow),0 14px 28px -12px rgba(0,0,0,.8)}
  .dark .dvo-btn-ghost:active{box-shadow:inset 0 2px 6px rgba(0,0,0,.5)}
  .dvo-hero{display:grid;grid-template-columns:minmax(0,1.05fr) minmax(0,.95fr);gap:28px;align-items:center;perspective:1200px}
  .dvo-hero-l{display:flex;flex-direction:column;gap:20px;position:relative;z-index:3}
  .dvo-hero-l > *{animation:dvo-in .7s var(--ease) both}
  .dvo-hero-l > :nth-child(2){animation-delay:.06s}.dvo-hero-l > :nth-child(3){animation-delay:.12s}.dvo-hero-l > :nth-child(4){animation-delay:.18s}.dvo-hero-l > :nth-child(5){animation-delay:.24s}
  .dvo-rackwrap{animation:dvo-in .9s var(--ease) .2s both}
  @keyframes dvo-in{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
  .dvo-lead{font-size:17px;line-height:1.6;color:var(--ink2);max-width:50ch}
  .dvo-grad{background:linear-gradient(90deg,#0EA58F,#0B6B5E 50%,#F06A3A);-webkit-background-clip:text;background-clip:text;color:transparent}
  .dark .dvo-grad{background:linear-gradient(90deg,#B8F2E6,#4FD1BD 50%,#FFB38A);-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 0 18px rgba(79,209,189,.45))}
  .dvo-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin-top:6px}
  .dvo-stats > div{padding-top:12px;border-top:2px solid var(--pill-bd);min-width:0}
  .dvo-stat{font-size:24px;font-weight:800;letter-spacing:-.02em;color:var(--ink);line-height:1}
  .dvo-stat-l{font-size:12px;color:var(--mut);margin-top:5px;line-height:1.35;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;letter-spacing:-.01em}
  .dvo-rackwrap{position:relative;min-height:480px;max-height:520px;overflow:visible;transform-style:flat;isolation:isolate}
  .dvo-rack-img{display:block;width:100%;height:auto}
  .dvo-rack-sweep{position:absolute;inset:0;pointer-events:none;opacity:0;mix-blend-mode:screen;
    -webkit-mask-image:var(--rm);mask-image:var(--rm);-webkit-mask-size:100% 100%;mask-size:100% 100%;-webkit-mask-repeat:no-repeat;mask-repeat:no-repeat;
    background:linear-gradient(100deg,transparent 0 38%,rgba(184,242,230,.35) 44%,rgba(255,255,255,.9) 50%,rgba(150,230,215,.5) 56%,transparent 62% 100%);background-size:280% 100%;background-position:100% 0}
  .dvo-rackwrap:hover .dvo-rack-sweep{animation:dvo-sweep 1.4s cubic-bezier(.45,.05,.25,1) 1 both}
  .dvo-rack{transition:filter .7s var(--ease)}
  .dvo-rack-img{transition:filter .7s var(--ease)}
  .dvo-rackglow{transition:opacity .7s var(--ease),transform .7s var(--ease)}
  .dvo-rackwrap:hover .dvo-rack{filter:drop-shadow(0 50px 70px rgba(0,0,0,.45)) drop-shadow(0 0 44px rgba(14,165,143,.6)) drop-shadow(0 0 14px rgba(184,242,230,.5))}
  .dvo-rackwrap:hover .dvo-rack-img{filter:brightness(1.08) saturate(1.1)}
  /* flowing light around the rack, only while hovered */
  .dvo-rackaura{position:absolute;inset:4% 0 12% 6%;border-radius:50%;filter:blur(46px);opacity:0;pointer-events:none;
    background:conic-gradient(from var(--dvo-ang),rgba(14,165,143,0),rgba(14,165,143,.55),rgba(184,242,230,.45),rgba(11,107,94,.5),rgba(14,165,143,0));transition:opacity .7s var(--ease)}
  .dvo-rackwrap:hover .dvo-rackaura{opacity:.9;animation:dvo-spin 7s linear infinite}
  .dvo-flow{position:absolute;left:-12%;right:-12%;top:-3%;bottom:-3%;width:124%;height:106%;pointer-events:none;opacity:0;transition:opacity .6s var(--ease);overflow:visible}
  .dvo-flow-back{z-index:1}.dvo-flow-front{z-index:3}
  .dvo-flow path{fill:none;stroke:#0B6B5E;stroke-opacity:.95;stroke-width:2.8;stroke-linecap:round;stroke-dasharray:38 112;stroke-dashoffset:150;filter:drop-shadow(0 0 4px rgba(14,165,143,.8))}
  .dvo-flow-back path{stroke-opacity:.6}
  .dark .dvo-flow path{stroke-width:2.2;stroke-opacity:.9}.dark .dvo-flow-back path{stroke-opacity:.45}
  .dark .dvo-flow path{stroke:#B8F2E6;filter:drop-shadow(0 0 5px rgba(184,242,230,.9))}
  .dvo-rackwrap:hover .dvo-flow{opacity:1}
  .dvo-rackwrap:hover .dvo-flow path{animation:dvo-flow var(--d,3s) linear infinite}
  @keyframes dvo-flow{to{stroke-dashoffset:0}}
  .dvo-locked{cursor:pointer}
  .dvo-hint{position:absolute;z-index:5;top:5%;left:50%;display:inline-flex;align-items:center;gap:7px;padding:7px 13px;border-radius:999px;white-space:nowrap;pointer-events:none;
    font-size:12px;font-weight:700;color:var(--ink);background:var(--lg-tint);border:1px solid var(--lg-rim);
    backdrop-filter:blur(12px) saturate(160%);-webkit-backdrop-filter:blur(12px) saturate(160%);
    box-shadow:inset 0 1px 0 var(--lg-hl),0 10px 24px -12px rgba(11,107,94,.6),0 0 22px -8px var(--glow);
    opacity:0;transform:translate(-50%,6px);transition:opacity .35s var(--ease),transform .35s var(--ease)}
  .dvo-hint svg{color:var(--acc2)}
  .dvo-rackwrap:hover .dvo-hint{opacity:1;transform:translate(-50%,0)}
  @media (hover:none){.dvo-hint{display:none}}
  .dvo-rackwrap:hover .dvo-rackglow{opacity:1;transform:scale(1.18)}
  @keyframes dvo-sweep{0%{background-position:100% 0;opacity:0}12%{opacity:1}85%{opacity:1}100%{background-position:0% 0;opacity:0}}
  .dvo-rackglow{position:absolute;width:460px;height:460px;left:50%;top:50%;margin:-230px 0 0 -200px;border-radius:50%;filter:blur(70px);opacity:.75;
    background:radial-gradient(circle,rgba(14,165,143,.55),rgba(255,138,91,.22) 55%,transparent 70%);pointer-events:none}
  .dvo-rack{position:absolute;z-index:2;right:0;top:50%;width:100%;max-width:600px;margin-top:-290px;pointer-events:none;will-change:transform;transform-origin:50% 60%;
    filter:drop-shadow(0 50px 70px rgba(0,0,0,.45)) drop-shadow(0 0 40px rgba(14,165,143,.3));
    transform:translate3d(calc(var(--mx,0) * 14px),calc(var(--my,0) * 10px),0) rotateY(calc(var(--mx,0) * -6deg)) rotateX(calc(var(--my,0) * 4deg))}
  .dvo-caption{position:absolute;z-index:4;left:-4px;bottom:0;width:300px;padding:14px 16px;display:flex;flex-direction:column;gap:5px;border-radius:16px}
  .dvo-ct{font-size:15px;font-weight:700;color:var(--ink)}
  .dvo-cx{font-size:12.5px;line-height:1.5;color:var(--mut)}
  .dvo-two{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.1fr);gap:32px;align-items:center}
  .dvo-col{display:flex;flex-direction:column;gap:14px}
  .dvo-steps{position:relative;display:flex;flex-direction:column;gap:18px;margin-top:4px}
  .dvo-steps::before{content:"";position:absolute;left:15px;top:30px;bottom:30px;width:2px;border-radius:2px;background:linear-gradient(180deg,var(--acc),var(--pill-bd))}
  .dvo-step{position:relative;display:grid;grid-template-columns:32px minmax(0,1fr);gap:14px;align-items:start}
  .dvo-step-n{width:32px;height:32px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:14px;font-weight:800;color:#fff;
    background:linear-gradient(135deg,#4FD1BD,#0EA58F 60%,#087A6B);box-shadow:0 0 0 4px var(--pill-bg),0 0 18px -4px var(--glow);position:relative;z-index:1;margin-top:2px}
  .dvo-step-b{display:flex;flex-direction:column;gap:8px;min-width:0}
  .dvo-step-l{font-size:13px;font-weight:700;color:var(--ink2);line-height:1.4}
  .dvo-step-c{width:min(100%,340px);min-height:46px}
  .dvo-url-b{display:inline-flex;align-items:center;justify-content:space-between;gap:12px;max-width:100%;padding:10px 14px;border-radius:12px;border:1px solid var(--pill-bd);background:var(--pill-bg);color:var(--ink);font-size:14px;cursor:pointer;font-family:inherit;transition:border-color .3s var(--ease),box-shadow .3s var(--ease)}
  .dvo-url-b svg{color:var(--acc2);flex-shrink:0}
  .dvo-url-b:hover{border-color:var(--acc);box-shadow:0 0 24px -8px var(--glow)}
  .dvo-url-b.ok{border-color:var(--code)}.dvo-url-b.ok svg{color:var(--code)}
  .dvo-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
  .dvo-actions{display:flex;gap:12px;flex-wrap:wrap;align-items:center}
  .dvo-actions .dvo-btn{min-width:236px}
  .dvo-codehead{display:flex;align-items:center;gap:8px;padding:12px 16px;border-bottom:1px solid var(--bd);background:rgba(255,255,255,.35)}
  .dark .dvo-codehead{background:rgba(255,255,255,.04);border-bottom-color:rgba(255,255,255,.1)}
  .dvo-tl{width:10px;height:10px;border-radius:50%}
  .dvo-fn{margin-left:8px;font-size:12px;color:var(--mut);font-family:ui-monospace,SFMono-Regular,Menlo,monospace}
  .dvo pre.dvo-code{margin:0;padding:20px 22px;font-size:13px;line-height:1.7;color:var(--ink);background:transparent;border:0;overflow-x:auto;font-family:ui-monospace,SFMono-Regular,Menlo,monospace}
  .dvo-kw{color:var(--kw)} .dvo-str{color:var(--code)}
  .dvo-sec{display:flex;flex-direction:column;gap:16px}
  .dvo-sech{display:flex;align-items:baseline;justify-content:space-between;gap:16px;flex-wrap:wrap}
  .dvo-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:14px}
  .dvo-card{padding:22px 20px 20px;display:flex;flex-direction:column;gap:10px;isolation:isolate}
  .dvo-lg > .dvo-ico{position:relative;z-index:2}
  .dvo-card .dvo-lg-blob{width:78%;left:-26%;top:-42%;opacity:.5}
  .dvo-card .dvo-lg-blob.b2{width:66%;left:auto;right:-28%;top:auto;bottom:-44%;opacity:.36}
  .dvo-cards > .dvo-card:nth-child(4n+2) .dvo-lg-blob,.dvo-cards > .dvo-card:nth-child(4n+4) .dvo-lg-blob{left:auto;right:-26%}
  .dvo-cards > .dvo-card:nth-child(4n+2) .dvo-lg-blob.b2,.dvo-cards > .dvo-card:nth-child(4n+4) .dvo-lg-blob.b2{right:auto;left:-28%}
  .dark .dvo-card .dvo-lg-blob{opacity:.4}.dark .dvo-card .dvo-lg-blob.b2{opacity:.28}
  /* 3D liquid icon: lit from the top-left, shaded underneath, floor shadow below. 2D transforms only. */
  .dvo-card .dvo-ico{--j1:#7FE0CF;--j2:#0EA58F;--j3:#064E45;width:46px;height:46px;border-radius:15px;color:#fff;overflow:visible;
    background:radial-gradient(120% 90% at 28% 18%,rgba(255,255,255,.85),rgba(255,255,255,0) 42%),linear-gradient(150deg,var(--j1),var(--j2) 55%,var(--j3));
    box-shadow:inset 0 -7px 12px rgba(4,40,36,.45),inset 0 3px 5px rgba(255,255,255,.6),inset 0 0 0 1px rgba(255,255,255,.25),0 12px 22px -10px rgba(11,107,94,.75);
    transition:transform .55s cubic-bezier(.34,1.56,.64,1),box-shadow .55s var(--ease)}
  .dvo-card .dvo-ico svg{width:21px;height:21px;filter:drop-shadow(0 1px 1px rgba(4,40,36,.45))}
  .dvo-card .dvo-ico::after{content:"";position:absolute;left:12%;right:12%;bottom:-9px;height:7px;border-radius:50%;background:radial-gradient(closest-side,rgba(11,107,94,.45),transparent);transition:transform .55s var(--ease),opacity .55s var(--ease)}
  .dvo-card:hover .dvo-ico,.dvo-card:focus-visible .dvo-ico{transform:translateY(-4px) scale(1.07) rotate(-5deg);box-shadow:inset 0 -7px 12px rgba(4,40,36,.45),inset 0 3px 5px rgba(255,255,255,.65),inset 0 0 0 1px rgba(255,255,255,.3),0 18px 30px -10px rgba(11,107,94,.85),0 0 26px -6px var(--glow)}
  .dvo-card:hover .dvo-ico::after,.dvo-card:focus-visible .dvo-ico::after{transform:translateY(4px) scaleX(.75);opacity:.6}
  .dvo-cards > .dvo-card:nth-child(4n+2) .dvo-ico{--j1:#FFC2A0;--j2:#F0773F;--j3:#8A3412}
  .dvo-cards > .dvo-card:nth-child(4n+3) .dvo-ico{--j1:#A6CCF7;--j2:#3F86DB;--j3:#1C4A8A}
  .dvo-cards > .dvo-card:nth-child(4n+4) .dvo-ico{--j1:#FFD98A;--j2:#E0A020;--j3:#7A5410}
  /* header links: small glass pill */
  .dvo-sech a.dvo-more{display:inline-flex;align-items:center;gap:6px;padding:8px 14px;border-radius:999px;background:var(--lg-tint);border:1px solid var(--lg-rim);
    backdrop-filter:blur(10px) saturate(160%);-webkit-backdrop-filter:blur(10px) saturate(160%);box-shadow:inset 0 1px 0 var(--lg-hl),0 8px 20px -12px rgba(11,107,94,.5);
    transition:border-color .4s var(--ease),box-shadow .4s var(--ease),transform .4s var(--ease)}
  .dvo-sech a.dvo-more:hover{transform:translateY(-1px);border-color:rgba(14,165,143,.6);box-shadow:inset 0 1px 0 var(--lg-hl),0 0 24px -8px var(--glow),0 10px 22px -12px rgba(11,107,94,.6)}
  .dvo-ico{width:40px;height:40px;border-radius:12px;display:flex;align-items:center;justify-content:center;background:var(--ico-bg);color:var(--ico-t);flex-shrink:0;box-shadow:0 0 22px -6px var(--glow)}
  .dvo-ico svg{width:20px;height:20px}
  .dvo-title{font-size:16px;font-weight:700;color:var(--ink)}
  .dvo-text{font-size:13.5px;line-height:1.55;color:var(--mut)}
  .dvo-stack-card{padding:0;display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,.9fr);min-height:250px}
  .dvo-stack-l{padding:30px 32px;display:flex;flex-direction:column;gap:12px;justify-content:center;position:relative;z-index:1}
  .dvo-stackwrap{position:relative;min-height:300px;padding:24px 28px 24px 0;display:flex;align-items:center;justify-content:center;perspective:900px;cursor:default}
  .dvo-stackglow{position:absolute;width:320px;height:320px;left:50%;top:50%;margin:-160px 0 0 -160px;border-radius:50%;filter:blur(60px);background:radial-gradient(circle,rgba(14,165,143,.55),transparent 65%);pointer-events:none}
  .dvo-stack{position:relative;width:min(340px,100%);height:236px;transform-style:preserve-3d;
    transform:translate3d(calc(var(--mx,0) * 12px),calc(var(--my,0) * 8px),0) rotateY(calc(var(--mx,0) * -6deg)) rotateX(calc(var(--my,0) * 4deg))}
  .dvo-slab{position:absolute;left:0;right:0;height:68px;border-radius:14px;background:var(--slab);border:1px solid var(--pill-bd);color:inherit !important;
    display:flex;align-items:center;gap:12px;padding:0 16px;backface-visibility:hidden;will-change:transform;
    box-shadow:0 1px 0 var(--hl) inset,0 20px 40px -20px rgba(0,0,0,.5);transform:rotateX(28deg) rotateZ(-6deg);
    transition:border-color .5s var(--ease),box-shadow .5s var(--ease),transform .5s var(--ease)}
  .dvo-slab:hover,.dvo-slab:focus-visible{z-index:2;transform:rotateX(0deg) rotateZ(0deg) translateY(-6px);border-color:rgba(255,160,110,.8);box-shadow:0 0 40px -4px var(--glow),0 1px 0 var(--hl) inset}
  .dvo-slab .dvo-ico{width:34px;height:34px;border-radius:10px;flex-shrink:0}.dvo-slab .dvo-ico svg{width:17px;height:17px}
  .dvo-slab i{font-style:normal;display:flex;flex-direction:column;gap:2px;min-width:0}
  .dvo-slab i b{font-size:13.5px;font-weight:700;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .dvo-slab i span{font-size:11.5px;color:var(--mut);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .dvo-slab span{font-size:12px;font-weight:600;color:var(--slab-t);white-space:nowrap}
  .dvo-slab b{color:var(--ink);font-weight:700}
  .dvo-s1{top:150px}.dvo-s2{top:80px}.dvo-s3{top:10px}
  .dvo-reveal .dvo-slab{opacity:0;transform:rotateX(28deg) rotateZ(-6deg) translateX(48px);transition:opacity .7s var(--ease),transform .7s var(--ease),border-color .5s var(--ease),box-shadow .5s var(--ease)}
  .dvo-reveal.in .dvo-slab{opacity:1;transform:rotateX(28deg) rotateZ(-6deg)}
  .dvo-reveal.in .dvo-slab:hover,.dvo-reveal.in .dvo-slab:focus-visible{transform:rotateX(0deg) rotateZ(0deg) translateY(-6px)}
  .dvo-reveal.in .dvo-s2{transition-delay:.1s}.dvo-reveal.in .dvo-s1{transition-delay:.2s}.dvo-reveal.in .dvo-slab:hover{transition-delay:0s}
  .dvo-active{border-color:rgba(255,160,110,.8);box-shadow:0 0 40px -4px var(--glow),0 1px 0 var(--hl) inset}
  
  .dvo-reveal{opacity:0;transform:translateY(24px) scale(.985);transition:opacity .9s var(--ease),transform .9s var(--ease)}
  .dvo-reveal.in{opacity:1;transform:none}
  .dvo-d1{transition-delay:.08s}.dvo-d2{transition-delay:.16s}.dvo-d3{transition-delay:.24s}.dvo-d4{transition-delay:.32s}
  /* Build / Features / Operate: conic edge-light on hover, chips pop on reveal and wave on hover */
  @property --dvo-ang{syntax:"<angle>";inherits:false;initial-value:0deg}
  .dvo-bfo{display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:14px}
  .dvo-bfo-card{padding:22px;display:flex;flex-direction:column;gap:10px;isolation:isolate}
  .dvo-bfo-card.dvo-glass::before{background:conic-gradient(from var(--dvo-ang),rgba(14,165,143,0) 0%,rgba(14,165,143,.9) 12%,rgba(255,160,110,.9) 20%,rgba(14,165,143,0) 32%);opacity:0;transition:opacity .6s var(--ease)}
  .dark .dvo-bfo-card::before{background:conic-gradient(from var(--dvo-ang),rgba(79,209,189,0) 0%,rgba(79,209,189,.9) 12%,rgba(255,160,110,.9) 20%,rgba(79,209,189,0) 32%)}
  .dvo-bfo-card.dvo-glass:hover::before{opacity:1;animation:dvo-spin 2.8s linear infinite}
  @keyframes dvo-spin{to{--dvo-ang:360deg}}
  .dvo-bfo-num{font-size:40px;font-weight:800;letter-spacing:-.03em;line-height:1;color:var(--acc2);opacity:.9}
  .dvo-bfo-pills{display:flex;gap:8px;flex-wrap:wrap;margin-top:4px}
  .dvo-bfo-pill{opacity:0}
  .dvo-reveal.in .dvo-bfo-pill{opacity:1;animation:dvo-pop .7s var(--ease) both}
  .dvo-reveal.in .dvo-bfo-pill:nth-child(2){animation-delay:.08s}.dvo-reveal.in .dvo-bfo-pill:nth-child(3){animation-delay:.16s}.dvo-reveal.in .dvo-bfo-pill:nth-child(4){animation-delay:.24s}.dvo-reveal.in .dvo-bfo-pill:nth-child(5){animation-delay:.32s}.dvo-reveal.in .dvo-bfo-pill:nth-child(6){animation-delay:.4s}
  
  
  @keyframes dvo-pop{from{opacity:0;transform:scale(.6) translateY(8px)}to{opacity:1;transform:none}}
  .dvo-bfo-line{height:2px;border-radius:2px;background:linear-gradient(90deg,var(--acc),transparent);width:0;transition:width 1.1s var(--ease)}
  .dvo-reveal.in .dvo-bfo-line{width:100%}
  /* Liquid glass for the three path cards. Refraction is an SVG displacement
     map applied through backdrop-filter: url(); the plain blur is declared
     first so Safari and Firefox, which ignore url() there, still get glass. */
  .dvo-lg{position:relative;overflow:hidden;background:var(--lg-tint);border:1px solid var(--lg-rim);border-radius:24px;
    backdrop-filter:blur(10px) saturate(170%);-webkit-backdrop-filter:blur(10px) saturate(170%);
    box-shadow:inset 0 1px 0 var(--lg-hl),inset 0 -1px 0 rgba(255,255,255,.08),inset 1px 0 0 rgba(255,255,255,.25),0 30px 60px -28px rgba(11,107,94,.55),-1px 0 0 rgba(120,220,255,.35),1px 0 0 rgba(255,140,100,.35),inset 0 -14px 24px -18px rgba(0,0,0,.35),inset 0 14px 24px -18px rgba(255,255,255,.55);
    transition:transform .5s var(--ease),box-shadow .6s var(--ease),border-color .6s var(--ease)}
  .dvo{--lg-tint:rgba(255,255,255,.42);--lg-rim:rgba(255,255,255,.75);--lg-hl:rgba(255,255,255,.95)}
  .dark .dvo{--lg-tint:rgba(255,255,255,.05);--lg-rim:rgba(255,255,255,.28);--lg-hl:rgba(255,255,255,.35)}
  .dvo-lg:hover{transform:translateY(-4px);border-color:rgba(255,255,255,.9);box-shadow:inset 0 1px 0 var(--lg-hl),inset 0 -1px 0 rgba(255,255,255,.1),0 40px 80px -30px rgba(11,107,94,.6),0 0 60px -10px var(--glow)}
  .dvo-lg::before{content:"";position:absolute;inset:-1px;border-radius:inherit;padding:1px;pointer-events:none;opacity:0;
    background:conic-gradient(from var(--dvo-ang),rgba(120,220,255,0) 0%,rgba(120,220,255,.85) 10%,rgba(79,209,189,.95) 22%,rgba(255,140,100,.95) 34%,rgba(255,200,120,.7) 44%,rgba(120,220,255,0) 56%);
    -webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude;
    transition:opacity .6s var(--ease)}
  .dvo-lg:hover::before{opacity:1;animation:dvo-spin 2.2s linear infinite}
  .dvo-lg::after{content:"";position:absolute;inset:0;pointer-events:none;background:linear-gradient(115deg,transparent 35%,rgba(255,255,255,.45) 48%,transparent 60%);transform:translateX(-120%);transition:transform 1.1s var(--ease)}
  .dvo-lg:hover::after{transform:translateX(120%)}
  .dvo-lg-blob{position:absolute;width:62%;aspect-ratio:1;left:-10%;top:-18%;border-radius:60% 40% 55% 45%/50% 60% 40% 50%;filter:blur(28px);opacity:.75;pointer-events:none;mix-blend-mode:screen;
    background:radial-gradient(circle at 35% 35%,rgba(255,160,110,.85),rgba(14,165,143,.55) 45%,transparent 70%)}
  .dvo-lg-blob.b2{left:auto;right:-14%;top:auto;bottom:-22%;width:54%;opacity:.55;background:radial-gradient(circle at 60% 60%,rgba(120,220,255,.75),rgba(79,209,189,.5) 45%,transparent 70%)}
  .dvo-lg-hi{position:absolute;inset:0;border-radius:inherit;pointer-events:none;mix-blend-mode:screen;opacity:.9;
    background:radial-gradient(120% 70% at 18% 0%,rgba(255,255,255,.55),transparent 55%),radial-gradient(60% 40% at 90% 100%,rgba(255,160,110,.22),transparent 60%)}
  .dark .dvo-lg-hi{background:radial-gradient(120% 70% at 18% 0%,rgba(255,255,255,.22),transparent 55%),radial-gradient(60% 40% at 90% 100%,rgba(255,160,110,.18),transparent 60%)}
  .dvo-lg-spec{position:absolute;inset:0;border-radius:inherit;pointer-events:none;opacity:0;transition:opacity .5s var(--ease);mix-blend-mode:screen;
    background:radial-gradient(260px 200px at var(--px,50%) var(--py,0%),rgba(255,255,255,.55),rgba(255,255,255,.12) 35%,transparent 70%)}
  .dvo-lg:hover .dvo-lg-spec{opacity:1}
  .dvo-lg > .dvo-eyebrow,.dvo-lg > .dvo-bfo-num,.dvo-lg > .dvo-title,.dvo-lg > .dvo-text,.dvo-lg > .dvo-bfo-pills,.dvo-lg > .dvo-bfo-line{position:relative;z-index:2}
  .dvo-lg .dvo-title,.dvo-lg .dvo-bfo-num{text-shadow:0 0 18px rgba(79,209,189,.35)}
  .dark .dvo-lg .dvo-eyebrow{color:#B8F2E6;text-shadow:0 0 10px rgba(0,0,0,.6)}
  .dark .dvo-lg-spec{background:radial-gradient(260px 200px at var(--px,50%) var(--py,0%),rgba(255,255,255,.26),rgba(255,255,255,.06) 35%,transparent 70%)}
  .dark .dvo-lg-blob{opacity:.5}.dark .dvo-lg-blob.b2{opacity:.38}
  @media (prefers-reduced-motion:reduce){.dvo-rack,.dvo-caption,.dvo-stack,.dvo-grid{transform:none !important}.dvo-hero-l > *,.dvo-rackwrap,.dvo-key,pre.dvo-code{animation:none !important}.dvo-reveal .dvo-slab{opacity:1;transform:rotateX(28deg) rotateZ(-6deg);transition:none}.dvo-reveal{opacity:1;transform:none;transition:none}.dvo-orb{animation:none}.dvo-slab:hover{transform:rotateX(28deg) rotateZ(-6deg)}.dvo-bfo-card::before,.dvo-lg::before,.dvo-lg-blob,.dvo-bfo-pill{animation:none !important}.dvo-lg,.dvo-lg::after,.dvo-card .dvo-ico,.dvo-card .dvo-ico::after,.dvo-mark{transition:none}.dvo-rack-sweep,.dvo-flow,.dvo-rackaura{display:none}.dvo-caret,.dvo-out{animation:none}.dvo-model:hover .dvo-mark{transform:none}.dvo-card:hover .dvo-ico{transform:none}.dvo-lg:hover{transform:none}.dvo-bfo-pill{opacity:1}.dvo-bfo-line{width:100%}.dvo-glass,.dvo-glass::after,.dvo-btn{transition:none}}
  
  /* resets so host prose styles do not leak in */
  .dvo h1,.dvo h2,.dvo h3{margin:0 !important}
  .dvo p{margin:0 !important}
  .dvo code{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:.92em;background:var(--pill-bg);padding:1px 6px;border-radius:6px;border:0;color:var(--ink)}
  .dvo .mono{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
  .dvo pre.dvo-code{display:block !important;white-space:pre !important;min-height:330px;font-size:12px;padding:18px 18px !important;border-radius:0 !important;background:transparent !important}
  .dvo pre.dvo-code span{display:inline !important;background:none !important;padding:0 !important;margin:0 !important}
  .dvo-key{border-radius:4px}
  .dvo-codecard.dvo-flash .dvo-key{animation:dvo-flashkey 1.2s var(--ease) 1}
  @keyframes dvo-flashkey{0%{box-shadow:none}25%{box-shadow:0 0 0 3px rgba(14,165,143,.35),inset 0 0 0 100px rgba(14,165,143,.22)}100%{box-shadow:none}}
  .dvo pre.dvo-code{animation:dvo-fade .18s var(--ease) 1}
  @keyframes dvo-fade{from{opacity:0}to{opacity:1}}
  .dvo-cm{color:var(--mut);font-style:italic}
  .dvo-tag{display:inline-flex;align-items:center;padding:2px 7px;border-radius:6px;font-size:10.5px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;background:var(--pill-bg);color:var(--pill-t);line-height:1.3;white-space:nowrap}
  .dvo-tabs{display:flex;gap:4px;margin-left:auto}
  .dvo-tab{font-family:inherit;font-size:12px;font-weight:700;padding:5px 11px;border-radius:999px;border:1px solid transparent;background:transparent;color:var(--mut);cursor:pointer;transition:all .3s var(--ease)}
  .dvo-tab:hover{color:var(--ink)}
  .dvo-tab.on{background:var(--pill-bg);color:var(--pill-t);border-color:var(--pill-bd)}
  .dvo-codebar{display:flex;align-items:center;gap:10px;padding:8px 16px;border-bottom:1px solid var(--bd);font-size:12px;color:var(--mut)}
  .dvo-sw{display:inline-flex;border:1px solid var(--bd);border-radius:8px;overflow:hidden}
  .dvo-sw button{font-family:inherit;font-size:11.5px;font-weight:700;padding:4px 10px;border:0;background:transparent;color:var(--mut);cursor:pointer}
  .dvo-sw button.on{background:var(--pill-bg);color:var(--pill-t)}
  .dvo-run{margin-left:auto;display:inline-flex;align-items:center;gap:6px;font-family:inherit;font-size:11.5px;font-weight:700;padding:4px 11px;border-radius:8px;border:1px solid transparent;cursor:pointer;color:#fff;
    background:linear-gradient(135deg,#4FD1BD,#0EA58F 60%,#087A6B);box-shadow:0 6px 14px -8px rgba(14,165,143,.9);transition:filter .3s var(--ease),transform .3s var(--ease)}
  .dvo-run:hover{filter:brightness(1.1)}.dvo-run:active{transform:scale(.96)}.dvo-run:disabled{opacity:.75;cursor:default}
  .dvo-run + .dvo-copy{margin-left:0}
  .dvo-codebar > .mono{flex:1 1 auto;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .dvo-codebar > .dvo-sw,.dvo-codebar > .dvo-tag,.dvo-run,.dvo-copy{flex-shrink:0}
  .dvo-out{border-top:1px solid var(--bd);background:rgba(20,20,24,.03);animation:dvo-in .45s var(--ease) both}
  .dark .dvo-out{background:rgba(0,0,0,.2)}
  .dvo-out-h{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:10px 18px 0;font-size:11.5px;color:var(--mut)}
  .dvo-out-k{font-weight:700;color:var(--ink2);text-transform:uppercase;letter-spacing:.1em;font-size:10.5px}
  .dvo-out-n{margin-left:auto;font-size:11px}
  .dvo-out-dot{width:7px;height:7px;border-radius:50%;background:var(--code)}
  .dvo-out-dot.on{background:var(--acc);box-shadow:0 0 10px var(--acc)}
  .dvo-out-t{padding:8px 18px 16px;font-size:12.5px;line-height:1.7;color:var(--ink);white-space:pre-wrap;min-height:72px}
  .dvo-caret{display:inline-block;width:7px;height:14px;margin-left:2px;vertical-align:-2px;background:var(--acc);animation:dvo-blink .8s steps(1) infinite}
  @keyframes dvo-blink{50%{opacity:0}}
  .dvo-copy{margin-left:auto;font-family:inherit;font-size:11.5px;font-weight:700;padding:4px 10px;border-radius:8px;border:1px solid var(--bd);background:transparent;color:var(--mut);cursor:pointer;transition:all .3s var(--ease)}
  .dvo-copy:hover{color:var(--ink);border-color:var(--acc)}
  .dvo-copy.ok{color:var(--code);border-color:var(--code)}
  .dvo-two .dvo-actions .dvo-btn{min-width:0;flex:1 1 0;padding:0 12px;white-space:nowrap}
  .dvo-models{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px}
  .dvo-model{padding:20px;display:flex;flex-direction:column;gap:9px;color:inherit !important;isolation:isolate}
  .dvo-lg > .dvo-dev,.dvo-lg > .dvo-id,.dvo-lg > .dvo-spec,.dvo-lg > .dvo-model-go{position:relative;z-index:2}
  .dvo-model .dvo-lg-blob{width:80%;left:-24%;top:-40%;opacity:.55}
  .dvo-model .dvo-lg-blob.b2{width:70%;left:auto;right:-26%;top:auto;bottom:-46%;opacity:.4}
  .dvo-models > .dvo-model:nth-child(2) .dvo-lg-blob{left:auto;right:-24%}.dvo-models > .dvo-model:nth-child(2) .dvo-lg-blob.b2{right:auto;left:-26%}
  .dvo-models > .dvo-model:nth-child(4) .dvo-lg-blob{left:auto;right:-24%}.dvo-models > .dvo-model:nth-child(4) .dvo-lg-blob.b2{right:auto;left:-26%}
  .dark .dvo-model .dvo-lg-blob{opacity:.42}.dark .dvo-model .dvo-lg-blob.b2{opacity:.3}
  .dvo-model .dvo-id{text-shadow:0 0 18px rgba(79,209,189,.3)}
  .dvo-model-go{position:absolute !important;top:16px;right:16px;width:28px;height:28px;border-radius:50%;display:flex;align-items:center;justify-content:center;
    color:var(--acc2);background:var(--lg-tint);border:1px solid var(--lg-rim);opacity:0;transform:translate(-4px,4px);transition:opacity .4s var(--ease),transform .4s var(--ease)}
  .dvo-model:hover .dvo-model-go,.dvo-model:focus-visible .dvo-model-go{opacity:1;transform:none}
  .dvo-model .dvo-dev{display:flex;align-items:center;gap:10px;font-size:12.5px;color:var(--ink2);font-weight:700}
  .dvo-mark{width:36px;height:36px;border-radius:11px;display:flex;align-items:center;justify-content:center;flex-shrink:0;color:var(--mk);position:relative;
    background:radial-gradient(120% 90% at 28% 15%,rgba(255,255,255,.95),rgba(255,255,255,.55) 45%,rgba(255,255,255,.35));
    border:1px solid rgba(255,255,255,.85);
    box-shadow:inset 0 -4px 8px color-mix(in srgb,var(--mk) 14%,transparent),inset 0 2px 3px rgba(255,255,255,.9),0 8px 18px -10px color-mix(in srgb,var(--mk) 70%,transparent),0 1px 2px rgba(20,20,24,.08);
    transition:transform .55s cubic-bezier(.34,1.56,.64,1),box-shadow .55s var(--ease)}
  .dark .dvo-mark{color:var(--mkd);border-color:rgba(255,255,255,.22);
    background:radial-gradient(120% 90% at 28% 15%,rgba(255,255,255,.22),rgba(255,255,255,.07) 50%,rgba(255,255,255,.04));
    box-shadow:inset 0 -4px 8px rgba(0,0,0,.35),inset 0 1px 2px rgba(255,255,255,.3),0 8px 18px -10px color-mix(in srgb,var(--mkd) 60%,transparent)}
  .dvo-model:hover .dvo-mark,.dvo-model:focus-visible .dvo-mark{transform:translateY(-2px) scale(1.06) rotate(-4deg)}
  .dvo-model .dvo-id{font-size:14px;font-weight:700;color:var(--ink);word-break:normal;overflow-wrap:anywhere}
  .dvo-model .dvo-spec{display:flex;gap:6px;flex-wrap:wrap;margin-top:2px}
  .dvo-model .dvo-spec .dvo-tag{text-transform:none;letter-spacing:0;font-size:11px;background:rgba(255,255,255,.55);color:var(--ink2);box-shadow:inset 0 1px 0 rgba(255,255,255,.8),0 1px 2px rgba(20,20,24,.06)}
  .dark .dvo-model .dvo-spec .dvo-tag{background:rgba(255,255,255,.08);box-shadow:inset 0 1px 0 rgba(255,255,255,.12)}
  .dvo-model .dvo-spec .dvo-tag b{font-weight:700;color:var(--ink)}
  .dvo-model .dvo-spec .dvo-tag.dvo-cap{background:transparent;box-shadow:none;border:1px solid var(--bd);color:var(--mut)}
  .dvo-note{font-size:12.5px;color:var(--mut);display:flex;gap:8px;align-items:flex-start;line-height:1.5}
  .dvo-note span{display:inline}.dvo-note svg{flex-shrink:0;margin-top:2px;color:var(--acc)}
  .dvo-sech > div{display:flex;flex-direction:column;gap:8px}
  .dvo-sech a.dvo-more{font-size:13.5px;font-weight:700;white-space:nowrap}
  .dvo-stack-links{display:flex;gap:8px;flex-wrap:wrap;margin-top:2px}
  
  @media (max-width:860px){.dvo-hero,.dvo-two,.dvo-stack-card{grid-template-columns:1fr}.dvo-wrap{padding:28px 18px 36px;gap:40px}
    .dvo-stats{grid-template-columns:1fr 1fr;gap:12px}.dvo-stat{font-size:20px}
    .dvo-rackwrap{min-height:0;max-height:none;height:auto;padding-bottom:84px;animation-delay:.1s}.dvo-rack{position:relative;top:auto;margin:0;width:100%;max-width:420px;display:block;margin-inline:auto;transform:none !important}.dvo-rackglow,.dvo-rackaura,.dvo-flow{display:none}.dvo-caption{left:0;right:0;width:auto;bottom:0}
    .dvo-models{grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
    .dvo-cards{grid-template-columns:1fr 1fr;gap:10px}.dvo-card{padding:16px;gap:8px}.dvo-card .dvo-text{display:none}.dvo-title{font-size:14.5px}
    .dvo-bfo{grid-template-columns:1fr}
    .dvo-stackwrap{padding:0 20px 24px;min-height:0;perspective:none}.dvo-stack{height:auto;transform:none !important;display:flex;flex-direction:column;gap:10px}.dvo-slab{position:static;transform:none !important;opacity:1 !important}.dvo-reveal .dvo-slab{transform:none !important}
    .dvo-codehead{flex-wrap:wrap}.dvo-tabs{margin-left:0;width:100%}
    .dvo-codebar{flex-wrap:wrap}
  }
  @media (max-width:520px){.dvo-models{grid-template-columns:1fr}}
  `;

  const Icon = ({ d, size }) => (
    <svg viewBox="0 0 24 24" width={size || 16} height={size || 16} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {d.map((x, i) => <path key={i} d={x} />)}
    </svg>
  );

  const cards = [
    { h: "Quickstart", t: "Key, model, first request. Python, JavaScript or curl.", href: "#quickstart", d: ["M13 2 3 14h8l-1 8 10-12h-8z"] },
    { h: "Model catalog", t: "Every model served today with context length, modalities and rate limits.", href: "#models", d: ["m12 2 10 5-10 5L2 7z", "m2 12 10 5 10-5", "m2 17 10 5 10-5"] },
    { h: "OpenAI compatibility", t: "Point the client library you already use at a new base URL.", href: "#quickstart", d: ["M4 7h13", "m14 4 3 3-3 3", "M20 17H7", "m10 14-3 3 3 3"] },
    { h: "Function calling and JSON mode", t: "Tools and structured output for agentic work.", href: "#paths", d: ["m8 6-6 6 6 6", "m16 6 6 6-6 6", "m14 4-4 16"] },
    { h: "Starter kits", t: "Example applications for agents, RAG and reasoning, ready to fork.", href: "#paths", d: ["M21 16V8l-9-5-9 5v8l9 5z", "M3.3 7.5 12 12l8.7-4.5M12 22V12"] },
    { h: "Integrations", t: "Coding assistants, frameworks, agent builders and data tools.", href: "#paths", d: ["M3 6a3 3 0 1 0 6 0 3 3 0 1 0-6 0", "M15 18a3 3 0 1 0 6 0 3 3 0 1 0-6 0", "M6 9v3a3 3 0 0 0 3 3h6"] },
    { h: "Prompt caching", t: "Repeated prefixes are served from cache, with nothing to change in the request.", href: "#paths", d: ["M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z", "M12 7v5l3 2"] },
    { h: "API reference", t: "Every endpoint, parameter and error code.", href: "#guides", d: ["M4 4h12a3 3 0 0 1 3 3v13H7a3 3 0 0 0-3 3z", "M4 4v16a3 3 0 0 1 3-3h12"] },
  ];

  const BASE = "https://api.example.com/v1";
  const MODEL = "lumen-3-flash";
  const kw = (s) => <span className="dvo-kw">{s}</span>;
  const st = (s) => <span className="dvo-str">{s}</span>;
  const pyCall = (lib, cls) => (<>{kw("from")} {lib} {kw("import")} {cls}{"\n\n"}client = {cls}({"\n"}    <span className="dvo-key">base_url={st('"' + BASE + '"')},</span>{"\n"}    <span className="dvo-key">api_key={st('"your-orbit-api-key"')},</span>{"\n"}){"\n\n"}completion = client.chat.completions.create({"\n"}    model={st('"' + MODEL + '"')},{"\n"}    messages=[{"\n"}        {"{"}{st('"role"')}: {st('"system"')}, {st('"content"')}: {st('"Answer in two sentences."')}{"}"},{"\n"}        {"{"}{st('"role"')}: {st('"user"')}, {st('"content"')}: {st('"Tell me a happy story."')}{"}"},{"\n"}    ],{"\n"}){"\n\n"}{kw("print")}(completion.choices[0].message.content)</>);
  const jsCall = (lib, cls) => (<>{kw("import")} {cls} {kw("from")} {st('"' + lib + '"')};{"\n\n"}{kw("const")} client = {kw("new")} {cls}({"{"}{"\n"}  <span className="dvo-key">baseURL: {st('"' + BASE + '"')},</span>{"\n"}  <span className="dvo-key">apiKey: {st('"your-orbit-api-key"')},</span>{"\n"}{"}"});{"\n\n"}{kw("const")} chatCompletion = {kw("await")} client.chat.completions.create({"{"}{"\n"}  messages: [{"\n"}    {"{"} role: {st('"system"')}, content: {st('"Answer in two sentences."')} {"}"},{"\n"}    {"{"} role: {st('"user"')}, content: {st('"Tell me a happy story."')} {"}"},{"\n"}  ],{"\n"}  model: {st('"' + MODEL + '"')},{"\n"}{"}"});{"\n\n"}console.log(chatCompletion.choices[0].message.content);</>);
  const code = {
    py: { openai: pyCall("openai", "OpenAI"), orbit: pyCall("orbit", "Orbit") },
    js: { openai: jsCall("openai", "OpenAI"), orbit: jsCall("orbit-sdk", "Orbit") },
    sh: {
      openai: (<>{kw("export")} API_KEY={st('"your-orbit-api-key"')}{"\n\n"}<span className="dvo-key">curl {BASE}/chat/completions \</span>{"\n"}  <span className="dvo-key">-H {st('"Authorization: Bearer $API_KEY"')} \</span>{"\n"}  -H {st('"Content-Type: application/json"')} \{"\n"}  -d {st("'{")}{"\n"}{st('    "model": "' + MODEL + '",')}{"\n"}{st('    "messages": [')}{"\n"}{st('      {"role": "system", "content": "Answer in two sentences."},')}{"\n"}{st('      {"role": "user", "content": "Tell me a happy story."}')}{"\n"}{st("    ],")}{"\n"}{st('    "stream": true')}{"\n"}{st("  }'")}</>),
    },
  };
  const pyPlain = (lib, cls) => "from " + lib + " import " + cls + "\n\nclient = " + cls + "(\n    base_url=\"" + BASE + "\",\n    api_key=\"your-orbit-api-key\",\n)\n\ncompletion = client.chat.completions.create(\n    model=\"" + MODEL + "\",\n    messages=[\n        {\"role\": \"system\", \"content\": \"Answer in two sentences.\"},\n        {\"role\": \"user\", \"content\": \"Tell me a happy story.\"},\n    ],\n)\n\nprint(completion.choices[0].message.content)";
  const jsPlain = (lib, cls) => "import " + cls + " from \"" + lib + "\";\n\nconst client = new " + cls + "({\n  baseURL: \"" + BASE + "\",\n  apiKey: \"your-orbit-api-key\",\n});\n\nconst chatCompletion = await client.chat.completions.create({\n  messages: [\n    { role: \"system\", content: \"Answer in two sentences.\" },\n    { role: \"user\", content: \"Tell me a happy story.\" },\n  ],\n  model: \"" + MODEL + "\",\n});\n\nconsole.log(chatCompletion.choices[0].message.content);";
  const plain = {
    py: { openai: pyPlain("openai", "OpenAI"), orbit: pyPlain("orbit", "Orbit") },
    js: { openai: jsPlain("openai", "OpenAI"), orbit: jsPlain("orbit-sdk", "Orbit") },
    sh: { openai: "export API_KEY=\"your-orbit-api-key\"\n\ncurl " + BASE + "/chat/completions \\\n  -H \"Authorization: Bearer $API_KEY\" \\\n  -H \"Content-Type: application/json\" \\\n  -d '{\n    \"model\": \"" + MODEL + "\",\n    \"messages\": [\n      {\"role\": \"system\", \"content\": \"Answer in two sentences.\"},\n      {\"role\": \"user\", \"content\": \"Tell me a happy story.\"}\n    ],\n    \"stream\": true\n  }'" },
  };
  const install = { py: { openai: "pip install openai", orbit: "pip install orbit" }, js: { openai: "npm install openai", orbit: "npm install orbit-sdk" }, sh: { openai: "no install needed" } };
  const fname = { py: "hello_world.py", js: "hello-world.js", sh: "terminal" };
  const sdkKey = lang === "sh" ? "openai" : sdk;
  const onCopy = () => {
    const txt = plain[lang][sdkKey];
    if (navigator.clipboard) navigator.clipboard.writeText(txt).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1600); });
  };
  const onCopyUrl = () => {
    if (navigator.clipboard) navigator.clipboard.writeText(BASE).then(() => { setUrlCopied(true); setTimeout(() => setUrlCopied(false), 1600); });
  };

  // Fictional labs with simple geometric marks.
  const marks = {
    ring: { d: "M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20Zm0 4.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11Z", ev: true },
    tri: { d: "M12 2.5 22 20H2L12 2.5Zm0 6L7.2 17h9.6L12 8.5Z", ev: true },
    quad: { d: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z", ev: false },
    hex: { d: "M12 1.5 21.5 7v10L12 22.5 2.5 17V7L12 1.5Zm0 2.31L4.5 8.16v7.68L12 20.19l7.5-4.35V8.16L12 3.81Z", ev: true },
  };
  const models = [
    { dev: "Aurora Labs", mk: "ring", c: "#7C4DDB", cd: "#B9A0F5", id: "aurora-120b", ctx: "128k", mod: "Text", tags: ["Tool calling"] },
    { dev: "Lumen AI", mk: "tri", c: "#E0662E", cd: "#FFB58A", id: MODEL, ctx: "1M", mod: "Text, image, video", tags: ["Tool calling", "Prompt caching"] },
    { dev: "Quill Research", mk: "quad", c: "#2F6FE0", cd: "#8CB4FF", id: "quill-31b-instruct", ctx: "128k", mod: "Text, image", tags: ["Tool calling"] },
    { dev: "Atlas", mk: "hex", c: "#0EA58F", cd: "#8EE6D6", id: "atlas-5", ctx: "1M", mod: "Text", tags: ["Prompt caching"] },
  ];

  const paths = [
    { k: "Build", n: "01", h: "Agents, RAG and starter kits", t: "Examples you can fork, the native SDK, and patterns for retrieval and reasoning.", href: "#paths",
      chips: ["Starter kits", "Agents", "RAG", "Reasoning", "Orbit SDK", "Integrations"] },
    { k: "Features", n: "02", h: "Beyond chat completions", t: "Tool calling and structured output, images and video in, and cached prefixes.", href: "#paths",
      chips: ["Function calling", "JSON mode", "Vision", "Video", "Prompt caching"] },
    { k: "Operate", n: "03", h: "Keys, limits and lifecycle", t: "Where keys come from, rate limits per tier, how deprecations are announced, and what each error code means.", href: "#paths",
      chips: ["API keys", "Rate limits", "Deprecations", "Error codes", "Release notes"] },
  ];

  return (
    <div className="dvo">
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <svg className="dvo-grid" width="100%" height="100%" preserveAspectRatio="none" aria-hidden="true">
        <defs><pattern id="dvo-g" width="72" height="72" patternUnits="userSpaceOnUse"><path d="M72 0H0V72" fill="none" stroke="var(--grid)" strokeWidth="1" /></pattern></defs>
        <rect width="100%" height="100%" fill="url(#dvo-g)" />
      </svg>
      <div className="dvo-orb" style={{ width: 640, height: 640, left: -240, top: -220, background: "rgba(14,165,143,.42)" }} aria-hidden="true" />
      <div className="dvo-orb" style={{ width: 480, height: 480, right: -160, top: 360, background: "rgba(255,138,91,.26)", animationDelay: "-5s" }} aria-hidden="true" />
      <div className="dvo-orb" style={{ width: 600, height: 600, left: "30%", top: 1100, background: "rgba(60,140,230,.22)", animationDelay: "-9s" }} aria-hidden="true" />

      <div className="dvo-wrap">
        <section className="dvo-hero">
          <div className="dvo-hero-l">
            <span className="dvo-pill"><span className="dvo-dot" aria-hidden="true" />Developer guide</span>
            <h2 className="dvo-h1">Build with<br /><span className="dvo-grad">Orbit.</span></h2>
            <p className="dvo-lead">
              A design study for a developer-docs landing page: liquid glass, a rack that glows and hums when you hover it, and a code card that runs. Orbit is a fictional AI cloud; every name, model and URL on this page is made up.
            </p>
            <div className="dvo-actions">
              <a className="dvo-btn dvo-btn-primary" href="#quickstart" style={{ minWidth: 0 }}>
                Quickstart
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
              </a>
              <a className="dvo-btn dvo-btn-ghost" href="#quickstart" style={{ minWidth: 0 }}>Get an API key</a>
            </div>
            <div className="dvo-stats">
              <div id="dvo-2v" style={{ cursor: "default" }}><div className="dvo-stat">2 values</div><div className="dvo-stat-l">Base URL and API key</div></div>
              <div><div className="dvo-stat">3 APIs</div><div className="dvo-stat-l">Chat, Responses, Messages</div></div>
              <div><div className="dvo-stat">3 ways in</div><div className="dvo-stat-l">Python, JavaScript, curl</div></div>
            </div>
          </div>
          <div className={"dvo-rackwrap" + (blocked ? " dvo-locked" : "")} onPointerEnter={onRackEnter} onPointerLeave={onRackLeave}>
            {blocked && (
              <span className="dvo-hint" aria-hidden="true">
                <Icon d={["M11 5 6 9H2v6h4l5 4z", "M15.5 8.5a5 5 0 0 1 0 7", "M19 5a10 10 0 0 1 0 14"]} size={14} />
                Click to hear the rack
              </span>
            )}
            <div className="dvo-rackglow" aria-hidden="true" />
            <div className="dvo-rackaura" aria-hidden="true" />
            <svg className="dvo-flow dvo-flow-back" viewBox="0 0 720 540" preserveAspectRatio="none" aria-hidden="true">
              <path pathLength="150" style={{ "--d": "3.4s" }} d="M 20 130 A 340 44 0 0 1 700 130" />
              <path pathLength="150" style={{ "--d": "2.8s" }} d="M 20 260 A 340 56 0 0 1 700 260" />
              <path pathLength="150" style={{ "--d": "3.9s" }} d="M 20 390 A 340 48 0 0 1 700 390" />
            </svg>
            <div className="dvo-rack">
              <img className="dvo-rack-img" src="./rack.svg" alt="Illustrated server racks" width="800" height="614" decoding="async" />
              <span className="dvo-rack-sweep" aria-hidden="true" />
            </div>
            <svg className="dvo-flow dvo-flow-front" viewBox="0 0 720 540" preserveAspectRatio="none" aria-hidden="true">
              <path pathLength="150" style={{ "--d": "3.4s" }} d="M 700 130 A 340 44 0 0 1 20 130" />
              <path pathLength="150" style={{ "--d": "2.8s" }} d="M 700 260 A 340 56 0 0 1 20 260" />
              <path pathLength="150" style={{ "--d": "3.9s" }} d="M 700 390 A 340 48 0 0 1 20 390" />
            </svg>
            <div className="dvo-glass dvo-caption">
              <span className="dvo-eyebrow">Orbit Rack</span>
              <span className="dvo-ct">Same models, two ways to run</span>
              <span className="dvo-cx">Orbit Cloud serves them for you. Orbit Stack runs them on racks like these, in your own data center.</span>
            </div>
          </div>
        </section>

        <section className="dvo-two" id="quickstart">
          <div className="dvo-col dvo-reveal">
            <span className="dvo-eyebrow">Quickstart · Orbit Cloud</span>
            <h2>Point your client at Orbit</h2>
            <p className="dvo-text" style={{ fontSize: 15 }}>
              Change <code>base_url</code> and <code>api_key</code>. Streaming, function calling and structured output work the same way. The native Orbit SDK takes the same call.
            </p>
            <div className="dvo-steps">
              <div className="dvo-step">
                <span className="dvo-step-n" aria-hidden="true">1</span>
                <div className="dvo-step-b">
                  <span className="dvo-step-l">Step 1 · Set <code>base_url</code></span>
                  <button type="button" className={"dvo-step-c dvo-url-b" + (urlCopied ? " ok" : "")} onClick={onCopyUrl} aria-label="Copy the Orbit Cloud base URL">
                    <span className="mono">{BASE}</span>
                    <Icon d={urlCopied ? ["M20 6 9 17l-5-5"] : ["M9 9h11v11H9z", "M5 15H4V4h11v1"]} size={15} />
                  </button>
                  <span className="dvo-sr" aria-live="polite">{urlCopied ? "Base URL copied" : ""}</span>
                </div>
              </div>
              <div className="dvo-step">
                <span className="dvo-step-n" aria-hidden="true">2</span>
                <div className="dvo-step-b">
                  <span className="dvo-step-l">Step 2 · Set <code>api_key</code></span>
                  <a className="dvo-step-c dvo-btn dvo-btn-primary" href="#quickstart">
                    Get your Orbit Cloud API key
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
                  </a>
                </div>
              </div>
            </div>
            <p className="dvo-text">Hover the rack on the right for sound, then press Run on the code card.</p>
          </div>
          <div className="dvo-glass dvo-codecard dvo-reveal dvo-d2">
            <div className="dvo-codehead">
              <span className="dvo-tl" style={{ background: "#FF5F57" }} aria-hidden="true" /><span className="dvo-tl" style={{ background: "#FEBC2E" }} aria-hidden="true" /><span className="dvo-tl" style={{ background: "#28C840" }} aria-hidden="true" />
              <span className="dvo-fn">{fname[lang]}</span>
              <div className="dvo-tabs" role="tablist" aria-label="Language">
                {[["py", "Python"], ["js", "JavaScript"], ["sh", "curl"]].map(([k, l]) => (
                  <button key={k} type="button" role="tab" aria-selected={lang === k} className={"dvo-tab" + (lang === k ? " on" : "")} onClick={() => setLang(k)}>{l}</button>
                ))}
              </div>
            </div>
            <div className="dvo-codebar">
              {lang !== "sh" ? (
                <div className="dvo-sw" role="group" aria-label="Client library">
                  <button type="button" className={sdk === "openai" ? "on" : ""} onClick={() => setSdk("openai")}>OpenAI SDK</button>
                  <button type="button" className={sdk === "orbit" ? "on" : ""} onClick={() => setSdk("orbit")}>Orbit SDK</button>
                </div>
              ) : <span className="dvo-tag">Chat Completions</span>}
              <span className="mono">{install[lang][sdkKey]}</span>
              {lang !== "sh" && (
                <button type="button" className="dvo-run" onClick={onRun} disabled={running}>
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l13-7.5z" /></svg>
                  {running ? "Running" : ran ? "Run again" : "Run"}
                </button>
              )}
              <button type="button" className={"dvo-copy" + (copied ? " ok" : "")} onClick={onCopy}>{copied ? "Copied" : "Copy"}</button>
            </div>
            <pre className="dvo-code" key={lang + sdkKey}>{code[lang][sdkKey]}</pre>
            {ran && lang !== "sh" && (
              <div className="dvo-out">
                <div className="dvo-out-h">
                  <span className={"dvo-out-dot" + (running ? " on" : "")} aria-hidden="true" />
                  <span className="dvo-out-k">Output</span>
                  <span className="dvo-out-note">Canned sample, replayed</span>
                  <span className="dvo-out-n mono">{shown} / {words.length} words</span>
                </div>
                <div className="dvo-out-t mono">{words.slice(0, shown).join("")}{running && <span className="dvo-caret" aria-hidden="true" />}</div>
                <span className="dvo-sr" aria-live="polite">{!running && shown === words.length ? "Sample output shown" : ""}</span>
              </div>
            )}
          </div>
        </section>

        <section className="dvo-sec" id="models">
          <div className="dvo-sech dvo-reveal">
            <div>
              <span className="dvo-eyebrow">Models</span>
              <h2>What Orbit Cloud serves today</h2>
            </div>
            <a className="dvo-more" href="#models">Specs and rate limits →</a>
          </div>
          <div className="dvo-models">
            {models.map((m, i) => (
              <a key={m.id} className={"dvo-lg dvo-model dvo-reveal dvo-d" + (i + 1)} href="#models">
                <span className="dvo-lg-blob" aria-hidden="true" />
                <span className="dvo-lg-blob b2" aria-hidden="true" />
                <span className="dvo-lg-hi" aria-hidden="true" />
                <span className="dvo-lg-spec" aria-hidden="true" />
                <span className="dvo-model-go" aria-hidden="true"><Icon d={["M7 17 17 7", "M8 7h9v9"]} size={14} /></span>
                <span className="dvo-dev" style={{ "--mk": m.c, "--mkd": m.cd }}>
                  <span className="dvo-mark" aria-hidden="true">
                    <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d={marks[m.mk].d} fillRule={marks[m.mk].ev ? "evenodd" : undefined} clipRule={marks[m.mk].ev ? "evenodd" : undefined} /></svg>
                  </span>
                  {m.dev}
                </span>
                <span className="dvo-id mono">{m.id}</span>
                <span className="dvo-spec"><span className="dvo-tag"><b>{m.ctx}</b>&nbsp;context</span><span className="dvo-tag">{m.mod}</span></span>
                <span className="dvo-spec">{m.tags.map((t) => <span key={t} className="dvo-tag dvo-cap">{t}</span>)}</span>
              </a>
            ))}
          </div>
          <p className="dvo-note dvo-reveal"><Icon d={["M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z", "M12 16v-4M12 8h.01"]} /><span>All models and labs here are fictional. The cards show how a catalog page can surface context length, modalities and features at a glance.</span></p>
        </section>

        <section className="dvo-sec" id="guides">
          <div className="dvo-sech dvo-reveal">
            <div>
              <span className="dvo-eyebrow">Guide</span>
              <h2>Everything you need to build on Orbit</h2>
            </div>
            <a className="dvo-more" href="#quickstart">Start with the Quickstart →</a>
          </div>
          <div className="dvo-cards">
            {cards.map((c, i) => (
              <a key={c.h} className={"dvo-lg dvo-card dvo-reveal dvo-d" + ((i % 4) + 1)} href={c.href}>
                <span className="dvo-lg-blob" aria-hidden="true" />
                <span className="dvo-lg-blob b2" aria-hidden="true" />
                <span className="dvo-lg-hi" aria-hidden="true" />
                <span className="dvo-lg-spec" aria-hidden="true" />
                <span className="dvo-ico"><Icon d={c.d} /></span>
                <span className="dvo-title">{c.h}</span>
                <span className="dvo-text">{c.t}</span>
              </a>
            ))}
          </div>
        </section>

        <section className="dvo-sec" id="paths">
          <div className="dvo-sech dvo-reveal">
            <div>
              <span className="dvo-eyebrow">Three paths</span>
              <h2>Build · Features · Operate</h2>
            </div>
          </div>
          <div className="dvo-bfo">
            {paths.map((p, i) => (
              <div key={p.k} className={"dvo-lg dvo-bfo-card dvo-reveal dvo-d" + (i + 1)}>
                <div className="dvo-lg-blob" aria-hidden="true" />
                <div className="dvo-lg-blob b2" aria-hidden="true" />
                <div className="dvo-lg-hi" aria-hidden="true" />
                <div className="dvo-lg-spec" aria-hidden="true" />
                <span className="dvo-eyebrow">{p.k}</span>
                <span className="dvo-bfo-num" aria-hidden="true">{p.n}</span>
                <a className="dvo-title" href={p.href} style={{ color: "var(--ink)" }}>{p.h}</a>
                <span className="dvo-text">{p.t}</span>
                <div className="dvo-bfo-pills">
                  {p.chips.map((label) => <a key={label} className="dvo-pill dvo-bfo-pill" href="#paths">{label}</a>)}
                </div>
                <div className="dvo-bfo-line" aria-hidden="true" />
              </div>
            ))}
          </div>
        </section>

        <section id="stack">
          <div className="dvo-glass dvo-stack-card dvo-reveal">
            <div className="dvo-stack-l">
              <span className="dvo-eyebrow">Also in these docs</span>
              <h2 style={{ fontSize: 26 }}>Running Orbit on your own hardware?</h2>
              <p className="dvo-text" style={{ fontSize: 14.5, maxWidth: "48ch" }}>Orbit Stack brings the same models and APIs to your data center. Deployment, bundles and administration would live in their own tab.</p>
              <div className="dvo-actions"><a className="dvo-btn dvo-btn-ghost" href="#stack" style={{ minWidth: 0 }}>Go to Orbit Stack</a></div>
            </div>
            <div className="dvo-stackwrap">
              <div className="dvo-stackglow" aria-hidden="true" />
              <div className="dvo-stack">
                <a className="dvo-slab dvo-s3" href="#models">
                  <span className="dvo-ico"><Icon d={["M21 16V8l-9-5-9 5v8l9 5z", "M3.3 7.5 12 12l8.7-4.5M12 22V12"]} /></span>
                  <i><b>Supported models and bundles</b><span>What a cluster can serve</span></i>
                </a>
                <a className="dvo-slab dvo-s2" href="#stack">
                  <span className="dvo-ico"><Icon d={["M17.5 19a4.5 4.5 0 0 0 .5-8.97A6 6 0 0 0 6.3 8.5 4 4 0 0 0 6 16.5h11.5z"]} /></span>
                  <i><b>Orbit Stack hosted</b><span>We run the hardware for you</span></i>
                </a>
                <a className="dvo-slab dvo-s1 dvo-active" href="#stack">
                  <span className="dvo-ico"><Icon d={["M4 5h16v6H4zM4 13h16v6H4z", "M8 8h.01M8 16h.01"]} /></span>
                  <i><b>Orbit Stack on-prem</b><span>Your data center, end-to-end control</span></i>
                </a>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
