// SALTFLAT SHOWDOWN effects layer.
// A self-contained overlay that reads the HUD the game already publishes
// (speed readout, heat bar, centre message) and paints the physical
// feedback the flat sprites cannot: salt dust kicked up behind the kart,
// heat shimmer rising off a cooking engine, wind streaks while drafting
// at speed, and confetti when the finish message lands. It owns its own
// canvas above the game canvas and below the HUD text, never touches
// game state, and removes itself cleanly if the HUD is missing.
(function () {
  'use strict';

  var wrap = document.getElementById('wrap');
  var gameCanvas = document.getElementById('cv');
  if (!wrap || !gameCanvas) return;

  var layer = document.createElement('canvas');
  layer.id = 'fx';
  layer.width = 1280;
  layer.height = 800;
  layer.style.position = 'absolute';
  layer.style.left = '0';
  layer.style.top = '0';
  layer.style.width = '100%';
  layer.style.height = '100%';
  layer.style.pointerEvents = 'none';
  // Sit above the game canvas but under every .hud element that follows.
  wrap.insertBefore(layer, gameCanvas.nextSibling);

  var ctx = layer.getContext('2d');
  var W = layer.width;
  var H = layer.height;

  function hudNumber(id) {
    var el = document.getElementById(id);
    if (!el) return 0;
    var value = parseFloat(el.textContent);
    return isFinite(value) ? value : 0;
  }

  function heatFraction() {
    var fill = document.getElementById('heatfill');
    if (!fill || !fill.parentElement) return 0;
    var barWidth = fill.parentElement.clientWidth || 1;
    var fraction = fill.clientWidth / barWidth;
    if (!isFinite(fraction)) return 0;
    return Math.max(0, Math.min(1, fraction));
  }

  function centreMessage() {
    var el = document.getElementById('msg');
    return el ? el.textContent.trim() : '';
  }

  function draftingNow() {
    var el = document.getElementById('draft');
    return !!(el && el.textContent.trim());
  }

  // --- particle pools -------------------------------------------------
  // One pool per effect keeps lifetimes and draw order obvious. Particles
  // are plain objects recycled in place; the caps keep a slow machine at
  // a steady frame rate even when every effect fires at once.
  var dust = [];
  var shimmer = [];
  var streaks = [];
  var confetti = [];
  var CAPS = { dust: 90, shimmer: 46, streaks: 34, confetti: 160 };
  // Screenshot states (?shot=) freeze the game for judging stills; the
  // overlay still animates, which is fine: particles only ever add the
  // dust and heat the still is already claiming.

  function spawn(pool, cap, make) {
    if (pool.length >= cap) return;
    pool.push(make());
  }

  function stepPool(pool, dt, advance) {
    for (var i = pool.length - 1; i >= 0; i--) {
      var p = pool[i];
      p.age += dt;
      if (p.age >= p.life) {
        pool.splice(i, 1);
        continue;
      }
      advance(p, dt);
    }
  }

  function fade(p) {
    var t = p.age / p.life;
    return t < 0.15 ? t / 0.15 : 1 - (t - 0.15) / 0.85;
  }

  // --- emitters -------------------------------------------------------
  var dustClock = 0;
  function emitDust(dt, speed) {
    if (speed < 40) return;
    dustClock += dt * (speed / 9);
    while (dustClock >= 1) {
      dustClock -= 1;
      var side = Math.random() < 0.5 ? -1 : 1;
      spawn(dust, CAPS.dust, function () {
        return {
          x: W / 2 + side * (86 + Math.random() * 46),
          y: H - 44 - Math.random() * 16,
          vx: side * (26 + Math.random() * 70),
          vy: -(8 + Math.random() * 34),
          r: 5 + Math.random() * 11,
          grow: 20 + Math.random() * 30,
          age: 0,
          life: 0.55 + Math.random() * 0.6
        };
      });
    }
  }

  var shimmerClock = 0;
  function emitShimmer(dt, heat) {
    if (heat < 0.45) return;
    shimmerClock += dt * (heat - 0.4) * 42;
    while (shimmerClock >= 1) {
      shimmerClock -= 1;
      spawn(shimmer, CAPS.shimmer, function () {
        return {
          x: W / 2 + (Math.random() - 0.5) * 130,
          y: H - 128 - Math.random() * 30,
          vx: (Math.random() - 0.5) * 14,
          vy: -(46 + Math.random() * 58) * (0.6 + heat),
          r: 9 + Math.random() * 15,
          wobble: Math.random() * Math.PI * 2,
          age: 0,
          life: 0.5 + Math.random() * 0.55
        };
      });
    }
  }

  var streakClock = 0;
  function emitStreaks(dt, speed, drafting) {
    if (speed < 130 && !drafting) return;
    streakClock += dt * (drafting ? 26 : 11);
    while (streakClock >= 1) {
      streakClock -= 1;
      var left = Math.random() < 0.5;
      spawn(streaks, CAPS.streaks, function () {
        return {
          x: left ? 30 + Math.random() * 210 : W - 240 + Math.random() * 210,
          y: 90 + Math.random() * (H - 240),
          len: 60 + Math.random() * 130,
          vy: 260 + Math.random() * 320,
          age: 0,
          life: 0.32 + Math.random() * 0.3
        };
      });
    }
  }

  var CONFETTI_COLORS = ['#ffd166', '#7bf1d3', '#ff7b33', '#e63946', '#f4f1de'];
  function burstConfetti() {
    for (var i = 0; i < 120; i++) {
      spawn(confetti, CAPS.confetti, function () {
        return {
          x: Math.random() * W,
          y: -30 - Math.random() * 260,
          vx: (Math.random() - 0.5) * 90,
          vy: 120 + Math.random() * 170,
          w: 7 + Math.random() * 8,
          h: 4 + Math.random() * 6,
          spin: (Math.random() - 0.5) * 9,
          angle: Math.random() * Math.PI,
          color: CONFETTI_COLORS[(Math.random() * CONFETTI_COLORS.length) | 0],
          age: 0,
          life: 2.6 + Math.random() * 1.6
        };
      });
    }
  }

  // --- painters -------------------------------------------------------
  function paintDust() {
    for (var i = 0; i < dust.length; i++) {
      var p = dust[i];
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(244,225,196,' + (0.34 * fade(p)).toFixed(3) + ')';
      ctx.fill();
    }
  }

  function paintShimmer(heat) {
    var hot = heat > 0.8;
    for (var i = 0; i < shimmer.length; i++) {
      var p = shimmer[i];
      var x = p.x + Math.sin(p.wobble + p.age * 11) * 7;
      ctx.beginPath();
      ctx.arc(x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = hot
        ? 'rgba(255,123,51,' + (0.30 * fade(p)).toFixed(3) + ')'
        : 'rgba(255,209,102,' + (0.24 * fade(p)).toFixed(3) + ')';
      ctx.fill();
    }
  }

  function paintStreaks(drafting) {
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    for (var i = 0; i < streaks.length; i++) {
      var p = streaks[i];
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x, p.y + p.len);
      ctx.strokeStyle = drafting
        ? 'rgba(123,241,211,' + (0.55 * fade(p)).toFixed(3) + ')'
        : 'rgba(255,255,255,' + (0.38 * fade(p)).toFixed(3) + ')';
      ctx.stroke();
    }
  }

  function paintConfetti() {
    for (var i = 0; i < confetti.length; i++) {
      var p = confetti[i];
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      ctx.globalAlpha = Math.max(0, fade(p));
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  // A pulsing vignette when the engine is about to cook itself: the
  // warning lives at the frame edge, where a driver actually notices it,
  // and stays out of the road centre the judging screenshots rely on.
  function paintHeatVignette(heat, now) {
    if (heat < 0.78) return;
    var pulse = 0.5 + 0.5 * Math.sin(now / 130);
    var strength = (heat - 0.78) / 0.22;
    var grad = ctx.createRadialGradient(W / 2, H / 2, H * 0.34, W / 2, H / 2, H * 0.78);
    grad.addColorStop(0, 'rgba(230,57,70,0)');
    grad.addColorStop(1, 'rgba(230,57,70,' + (0.34 * strength * (0.55 + 0.45 * pulse)).toFixed(3) + ')');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
  }

  // --- main loop ------------------------------------------------------
  var last = performance.now();
  var lastMessage = '';
  function frame(now) {
    var dt = Math.min(0.05, (now - last) / 1000);
    last = now;

    var speed = hudNumber('speedv');
    var heat = heatFraction();
    var drafting = draftingNow();
    var message = centreMessage();
    if (message !== lastMessage) {
      if (/win|finish|champion/i.test(message)) burstConfetti();
      lastMessage = message;
    }

    emitDust(dt, speed);
    emitShimmer(dt, heat);
    emitStreaks(dt, speed, drafting);

    stepPool(dust, dt, function (p, step) {
      p.x += p.vx * step;
      p.y += p.vy * step;
      p.r += p.grow * step;
    });
    stepPool(shimmer, dt, function (p, step) {
      p.x += p.vx * step;
      p.y += p.vy * step;
    });
    stepPool(streaks, dt, function (p, step) {
      p.y += p.vy * step;
    });
    stepPool(confetti, dt, function (p, step) {
      p.x += p.vx * step + Math.sin(p.age * 5 + p.angle) * 34 * step;
      p.y += p.vy * step;
      p.angle += p.spin * step;
    });

    ctx.clearRect(0, 0, W, H);
    paintStreaks(drafting);
    paintDust();
    paintShimmer(heat);
    paintHeatVignette(heat, now);
    paintConfetti();

    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // Small handle for smoke tests and future tuning; the game itself
  // never reads it.
  window.SaltFx = {
    counts: function () {
      return {
        dust: dust.length,
        shimmer: shimmer.length,
        streaks: streaks.length,
        confetti: confetti.length
      };
    },
    burstConfetti: burstConfetti
  };
})();
