// 2D Canvas renderer for the Veil Reach: starfield, Solenne, 7 distinct planets, sites, Wayfarer ship, FX, and minimap.

import { FLARE_TIMING, SOLENNE_RADIUS, SYSTEM_RADIUS } from './config.js';
import { findBody } from './physics.js';

/** Draw the parallax starfield and subtle Veil Reach nebulae. */
function drawBackdrop(ctx, world, width, height) {
  const bg = ctx.createRadialGradient(width * 0.5, height * 0.5, 40, width * 0.5, height * 0.5, width * 0.8);
  bg.addColorStop(0, '#0c1634');
  bg.addColorStop(1, '#040712');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  const camX = world.camera.x;
  const camY = world.camera.y;

  // Nebulae with soft parallax
  for (const neb of world.nebulae) {
    const sx = width / 2 + (neb.x - camX * 0.45);
    const sy = height / 2 + (neb.y - camY * 0.45);
    if (sx < -neb.radius || sx > width + neb.radius || sy < -neb.radius || sy > height + neb.radius) continue;
    const grad = ctx.createRadialGradient(sx, sy, 0, sx, sy, neb.radius);
    grad.addColorStop(0, neb.color);
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(sx, sy, neb.radius, 0, Math.PI * 2);
    ctx.fill();
  }

  // Parallax stars
  for (const star of world.stars) {
    const sx = ((star.x - camX * star.depth) % (width + 240) + (width + 240)) % (width + 240) - 120;
    const sy = ((star.y - camY * star.depth) % (height + 240) + (height + 240)) % (height + 240) - 120;
    const twinkle = 0.72 + 0.28 * Math.sin(world.time * 2.2 + star.twinklePhase);
    ctx.globalAlpha = star.alpha * twinkle;
    ctx.fillStyle = star.tint;
    ctx.beginPath();
    ctx.arc(sx, sy, star.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** Draw orbital paths centered on Solenne. */
function drawOrbits(ctx, world) {
  ctx.save();
  for (const body of world.bodies) {
    ctx.beginPath();
    ctx.arc(0, 0, body.orbitRadius, 0, Math.PI * 2);
    if (body.boosted) {
      ctx.strokeStyle = 'rgba(255, 207, 92, 0.26)';
      ctx.setLineDash([7, 7]);
    } else if (body.charted && body.isPlanet) {
      ctx.strokeStyle = 'rgba(77, 230, 168, 0.16)';
      ctx.setLineDash([]);
    } else {
      ctx.strokeStyle = 'rgba(120, 166, 255, 0.11)';
      ctx.setLineDash([4, 10]);
    }
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.restore();
}

/** Draw central star Solenne and any solar flare warning/wave. */
function drawSolenne(ctx, world) {
  const pulse = 1 + Math.sin(world.time * 3.2) * 0.04;
  const outer = ctx.createRadialGradient(0, 0, SOLENNE_RADIUS * 0.5, 0, 0, SOLENNE_RADIUS * 3.1 * pulse);
  outer.addColorStop(0, 'rgba(255, 240, 185, 0.95)');
  outer.addColorStop(0.28, 'rgba(255, 168, 56, 0.58)');
  outer.addColorStop(0.6, 'rgba(255, 92, 32, 0.18)');
  outer.addColorStop(1, 'rgba(255, 80, 20, 0)');
  ctx.fillStyle = outer;
  ctx.beginPath();
  ctx.arc(0, 0, SOLENNE_RADIUS * 3.1 * pulse, 0, Math.PI * 2);
  ctx.fill();

  const core = ctx.createRadialGradient(-24, -24, 10, 0, 0, SOLENNE_RADIUS);
  core.addColorStop(0, '#fffce3');
  core.addColorStop(0.55, '#ffc44d');
  core.addColorStop(1, '#e85d1a');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(0, 0, SOLENNE_RADIUS, 0, Math.PI * 2);
  ctx.fill();

  // Flare warning or expanding coronal wave
  if (world.flare.state === 'warning') {
    const warnAlpha = 0.25 + 0.25 * Math.sin(world.time * 12);
    ctx.strokeStyle = `rgba(255, 130, 50, ${warnAlpha})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, SOLENNE_RADIUS + 26 + Math.sin(world.time * 8) * 6, 0, Math.PI * 2);
    ctx.stroke();
  } else if (world.flare.state === 'active') {
    const waveGrad = ctx.createRadialGradient(
      0,
      0,
      Math.max(1, world.flare.waveRadius - 42),
      0,
      0,
      world.flare.waveRadius + 18,
    );
    waveGrad.addColorStop(0, 'rgba(255, 110, 40, 0)');
    waveGrad.addColorStop(0.65, 'rgba(255, 142, 60, 0.42)');
    waveGrad.addColorStop(1, 'rgba(255, 220, 140, 0)');
    ctx.fillStyle = waveGrad;
    ctx.beginPath();
    ctx.arc(0, 0, world.flare.waveRadius + 18, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = 'rgba(255, 232, 184, 0.85)';
  ctx.font = '700 12px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SOLENNE', 0, SOLENNE_RADIUS + 20);
}

/** Draw tilted planetary ring band behind or in front of Nimbus. */
function drawNimbusRings(ctx, body, frontHalf) {
  ctx.save();
  ctx.translate(body.x, body.y);
  ctx.rotate(-0.34);
  ctx.beginPath();
  const start = frontHalf ? 0 : Math.PI;
  const end = frontHalf ? Math.PI : Math.PI * 2;
  ctx.ellipse(0, 0, body.radius * 2.1, body.radius * 0.62, 0, start, end);
  ctx.strokeStyle = 'rgba(255, 224, 168, 0.56)';
  ctx.lineWidth = 10;
  ctx.stroke();

  ctx.beginPath();
  ctx.ellipse(0, 0, body.radius * 1.72, body.radius * 0.5, 0, start, end);
  ctx.strokeStyle = 'rgba(155, 150, 232, 0.45)';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.restore();
}

/** Draw distinct surface signatures inside a clipped planet disc. */
function drawPlanetDetails(ctx, body, time) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(body.x, body.y, body.radius, 0, Math.PI * 2);
  ctx.clip();

  if (body.id === 'aurelia') {
    ctx.strokeStyle = 'rgba(110, 48, 12, 0.45)';
    ctx.lineWidth = 3;
    for (let i = -2; i <= 2; i += 1) {
      ctx.beginPath();
      ctx.moveTo(body.x - body.radius, body.y + i * 11);
      ctx.quadraticCurveTo(body.x, body.y + i * 11 - 6, body.x + body.radius, body.y + i * 11 + 4);
      ctx.stroke();
    }
  } else if (body.id === 'cinder') {
    ctx.strokeStyle = 'rgba(255, 148, 52, 0.82)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(body.x - 18, body.y - 12);
    ctx.lineTo(body.x - 2, body.y + 2);
    ctx.lineTo(body.x + 17, body.y - 6);
    ctx.moveTo(body.x - 10, body.y + 16);
    ctx.lineTo(body.x + 6, body.y + 4);
    ctx.lineTo(body.x + 19, body.y + 18);
    ctx.stroke();
  } else if (body.id === 'brine') {
    ctx.strokeStyle = 'rgba(220, 250, 255, 0.42)';
    ctx.lineWidth = 4;
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath();
      ctx.arc(body.x + i * 10, body.y + i * 6, 18, 0.2, 2.5);
      ctx.stroke();
    }
  } else if (body.id === 'verdant') {
    ctx.fillStyle = 'rgba(34, 198, 114, 0.55)';
    ctx.beginPath();
    ctx.arc(body.x - 12, body.y - 8, 15, 0, Math.PI * 2);
    ctx.arc(body.x + 14, body.y + 10, 17, 0, Math.PI * 2);
    ctx.fill();
  } else if (body.id === 'hollow') {
    ctx.strokeStyle = 'rgba(110, 232, 255, 0.72)';
    ctx.lineWidth = 2;
    ctx.strokeRect(body.x - 13, body.y - 13, 26, 26);
    ctx.beginPath();
    ctx.arc(body.x, body.y, 7, 0, Math.PI * 2);
    ctx.stroke();
  } else if (body.id === 'glace') {
    ctx.strokeStyle = 'rgba(42, 118, 175, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(body.x - 22, body.y + 8);
    ctx.lineTo(body.x + 4, body.y - 14);
    ctx.lineTo(body.x + 24, body.y + 6);
    ctx.stroke();
  } else if (body.id === 'nimbus') {
    for (let i = -3; i <= 3; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 234, 184, 0.22)' : 'rgba(65, 58, 130, 0.35)';
      ctx.fillRect(body.x - body.radius, body.y + i * 13 - 4, body.radius * 2, 7);
    }
    ctx.fillStyle = 'rgba(255, 178, 92, 0.55)';
    ctx.beginPath();
    ctx.ellipse(body.x + 14, body.y + 12, 12, 7, -0.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Night-side terminator shadow oriented away from Solenne
  const angleToStar = Math.atan2(-body.y, -body.x);
  const lx = body.x + Math.cos(angleToStar) * body.radius * 0.45;
  const ly = body.y + Math.sin(angleToStar) * body.radius * 0.45;
  const shadow = ctx.createRadialGradient(lx, ly, body.radius * 0.25, body.x, body.y, body.radius * 1.15);
  shadow.addColorStop(0, 'rgba(0, 0, 0, 0)');
  shadow.addColorStop(0.7, 'rgba(4, 8, 20, 0.35)');
  shadow.addColorStop(1, 'rgba(3, 6, 16, 0.78)');
  ctx.fillStyle = shadow;
  ctx.fillRect(body.x - body.radius - 2, body.y - body.radius - 2, body.radius * 2 + 4, body.radius * 2 + 4);

  if (body.boosted) {
    ctx.strokeStyle = `rgba(255, 207, 92, ${0.4 + 0.25 * Math.sin(time * 4)})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(body.x, body.y, body.radius - 2, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

/** Draw a planet or special site with labels and charting indicators. */
function drawBody(ctx, world, body) {
  const isSelected = world.ship.selectedId === body.id;

  if (body.isPlanet) {
    if (body.hasRings) drawNimbusRings(ctx, body, false);

    // Atmosphere halo
    const atmo = ctx.createRadialGradient(body.x, body.y, body.radius * 0.8, body.x, body.y, body.radius * 1.38);
    atmo.addColorStop(0, body.atmosphere);
    atmo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = atmo;
    ctx.beginPath();
    ctx.arc(body.x, body.y, body.radius * 1.38, 0, Math.PI * 2);
    ctx.fill();

    // Base sphere gradient
    const angleToStar = Math.atan2(-body.y, -body.x);
    const gx = body.x + Math.cos(angleToStar) * body.radius * 0.4;
    const gy = body.y + Math.sin(angleToStar) * body.radius * 0.4;
    const grad = ctx.createRadialGradient(gx, gy, body.radius * 0.15, body.x, body.y, body.radius);
    grad.addColorStop(0, body.palette[0]);
    grad.addColorStop(0.55, body.palette[1]);
    grad.addColorStop(1, body.palette[2]);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(body.x, body.y, body.radius, 0, Math.PI * 2);
    ctx.fill();

    drawPlanetDetails(ctx, body, world.time);
    if (body.hasRings) drawNimbusRings(ctx, body, true);
  } else if (body.siteType === 'depot') {
    ctx.save();
    ctx.translate(body.x, body.y);
    ctx.rotate(world.time * 0.22);
    ctx.strokeStyle = '#ffbe55';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      const px = Math.cos(a) * body.radius;
      const py = Math.sin(a) * body.radius;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = 'rgba(34, 24, 14, 0.85)';
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ff9c40';
    for (let i = 0; i < 3; i += 1) {
      const a = (i / 3) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 12, Math.sin(a) * 12, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  } else if (body.siteType === 'derelict') {
    ctx.save();
    ctx.translate(body.x, body.y);
    ctx.rotate(world.time * 0.35);
    ctx.strokeStyle = '#a8c2e8';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, body.radius - 4, 0.3, 4.9);
    ctx.stroke();
    ctx.fillStyle = '#334666';
    ctx.fillRect(-10, -5, 20, 10);
    ctx.fillStyle = Math.sin(world.time * 6) > 0 ? '#ff6b7c' : '#6b2230';
    ctx.beginPath();
    ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (body.siteType === 'anomaly') {
    ctx.save();
    ctx.translate(body.x, body.y);
    const aura = ctx.createRadialGradient(0, 0, 4, 0, 0, body.radius * 1.9);
    aura.addColorStop(0, 'rgba(185, 139, 255, 0.85)');
    aura.addColorStop(0.5, 'rgba(92, 225, 255, 0.35)');
    aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, body.radius * 1.9, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(world.time * 0.9);
    ctx.strokeStyle = '#d3b2ff';
    ctx.lineWidth = 2;
    ctx.strokeRect(-14, -14, 28, 28);
    ctx.rotate(Math.PI / 4);
    ctx.strokeStyle = '#5ce1ff';
    ctx.strokeRect(-11, -11, 22, 22);
    ctx.restore();
  }

  // Selection / status brackets
  if (isSelected || body.boosted) {
    const r = body.radius + 11;
    ctx.strokeStyle = body.boosted ? '#ffcf5c' : '#5ce1ff';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(body.x, body.y, r, -0.35, 0.35);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(body.x, body.y, r, Math.PI - 0.35, Math.PI + 0.35);
    ctx.stroke();
  }

  // Name & charted badge
  ctx.textAlign = 'center';
  ctx.font = '700 12px "Inter", sans-serif';
  ctx.fillStyle = body.charted ? '#8df5c8' : '#e6f0ff';
  const labelY = body.y + body.radius + 23;
  ctx.fillText(body.name.toUpperCase(), body.x, labelY);

  ctx.font = '600 10px "Inter", sans-serif';
  if (body.isPlanet) {
    const status = body.harvested ? 'HARVESTED' : body.charted ? 'CHARTED' : body.biome.toUpperCase();
    ctx.fillStyle = body.harvested ? '#4de6a8' : body.charted ? '#5ce1ff' : '#93accf';
    ctx.fillText(status, body.x, labelY + 13);
  } else {
    ctx.fillStyle = body.siteType === 'depot' ? '#ffbe55' : '#c584ff';
    ctx.fillText(body.kind.toUpperCase(), body.x, labelY + 13);
  }
}

/** Draw drifting polygonal asteroids with craters. */
function drawAsteroids(ctx, world) {
  for (const rock of world.asteroids) {
    ctx.save();
    ctx.translate(rock.x, rock.y);
    ctx.rotate(rock.rot);
    ctx.beginPath();
    rock.verts.forEach((v, idx) => {
      if (idx === 0) ctx.moveTo(v.x, v.y);
      else ctx.lineTo(v.x, v.y);
    });
    ctx.closePath();
    ctx.fillStyle = '#5e6478';
    ctx.strokeStyle = '#9aa5bf';
    ctx.lineWidth = 1.3;
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = 'rgba(22, 26, 38, 0.55)';
    ctx.beginPath();
    ctx.arc(rock.radius * 0.25, -rock.radius * 0.15, rock.radius * 0.24, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

/** Draw thruster particles, scan rings, and active scan/harvest tether beam. */
function drawEffects(ctx, world) {
  for (const p of world.particles) {
    const alpha = Math.max(0, p.life / p.maxLife);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * alpha + 0.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  for (const ring of world.scanRings) {
    ctx.strokeStyle = ring.color;
    ctx.globalAlpha = ring.alpha * 0.85;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(ring.x, ring.y, ring.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(ring.x, ring.y, ring.radius * 0.72, 0, Math.PI * 2);
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  const { ship } = world;
  if (ship.activeAction) {
    const body = findBody(world, ship.activeAction.bodyId);
    if (body) {
      const frac = Math.min(1, ship.activeAction.progress / ship.activeAction.duration);
      const isScan = ship.activeAction.type === 'scan';
      const beamColor = isScan ? '#5ce1ff' : '#4de6a8';

      ctx.save();
      ctx.strokeStyle = beamColor;
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.moveTo(ship.x, ship.y);
      ctx.lineTo(body.x, body.y);
      ctx.stroke();
      ctx.setLineDash([]);

      // Progress ring around target body
      ctx.strokeStyle = beamColor;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(body.x, body.y, body.radius + 14, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
      ctx.stroke();

      // Label above ship
      ctx.fillStyle = beamColor;
      ctx.font = '700 11px "Inter", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        `${isScan ? 'SCANNING' : 'HARVESTING'} ${Math.round(frac * 100)}%`,
        ship.x,
        ship.y - 28,
      );
      ctx.restore();
    }
  }
}

/** Draw the Wayfarer survey ship silhouette, thruster plume, and waypoint vector. */
function drawShip(ctx, world) {
  const { ship } = world;

  if (ship.waypoint) {
    ctx.save();
    ctx.strokeStyle = 'rgba(92, 225, 255, 0.45)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(ship.x, ship.y);
    ctx.lineTo(ship.waypoint.x, ship.waypoint.y);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.strokeStyle = '#5ce1ff';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(ship.waypoint.x, ship.waypoint.y, 9 + Math.sin(world.time * 6) * 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);

  // Main thruster flame when thrusting
  if (ship.thrusting) {
    const flicker = 16 + Math.sin(world.time * 54) * 5;
    const flame = ctx.createLinearGradient(-13, 0, -13 - flicker, 0);
    flame.addColorStop(0, '#ffffff');
    flame.addColorStop(0.35, '#5ce1ff');
    flame.addColorStop(1, 'rgba(56, 130, 255, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-12, -5.5);
    ctx.lineTo(-14 - flicker, 0);
    ctx.lineTo(-12, 5.5);
    ctx.closePath();
    ctx.fill();
  }

  // Swept survey hull silhouette
  ctx.fillStyle = '#dce8ff';
  ctx.strokeStyle = '#62a9ff';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(6, -6);
  ctx.lineTo(-6, -15);
  ctx.lineTo(-13, -12);
  ctx.lineTo(-9, -4);
  ctx.lineTo(-14, -4);
  ctx.lineTo(-14, 4);
  ctx.lineTo(-9, 4);
  ctx.lineTo(-13, 12);
  ctx.lineTo(-6, 15);
  ctx.lineTo(6, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Forward sensor dish & glowing canopy
  ctx.fillStyle = '#5ce1ff';
  ctx.beginPath();
  ctx.ellipse(5, 0, 5.5, 2.8, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#ffbe55';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(15, -3);
  ctx.lineTo(22, 0);
  ctx.lineTo(15, 3);
  ctx.stroke();

  ctx.restore();
}

/** Draw the complete star system onto the main canvas. */
export function renderSpace(canvas, world) {
  const ctx = canvas.getContext('2d');
  const { width, height } = canvas;

  drawBackdrop(ctx, world, width, height);

  const shakeX = world.camera.shake > 0 ? Math.sin(world.time * 65) * world.camera.shake : 0;
  const shakeY = world.camera.shake > 0 ? Math.cos(world.time * 73) * world.camera.shake : 0;

  ctx.save();
  ctx.translate(width / 2 - world.camera.x + shakeX, height / 2 - world.camera.y + shakeY);

  drawOrbits(ctx, world);
  drawSolenne(ctx, world);
  drawAsteroids(ctx, world);
  for (const body of world.bodies) {
    drawBody(ctx, world, body);
  }
  drawEffects(ctx, world);
  drawShip(ctx, world);

  ctx.restore();
}

/** Draw the Veil Reach star chart minimap into the HUD canvas. */
export function renderMinimap(miniCanvas, world) {
  const ctx = miniCanvas.getContext('2d');
  const w = miniCanvas.width;
  const h = miniCanvas.height;
  const cx = w / 2;
  const cy = h / 2;
  const scale = (w * 0.44) / SYSTEM_RADIUS;

  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#050b1c';
  ctx.fillRect(0, 0, w, h);

  // Safe outer flare line
  ctx.strokeStyle = 'rgba(255, 130, 60, 0.16)';
  ctx.lineWidth = 1;
  ctx.setLineDash([3, 3]);
  ctx.beginPath();
  ctx.arc(cx, cy, FLARE_TIMING.safeOuterRadius * scale, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Orbits
  for (const body of world.bodies) {
    ctx.strokeStyle = body.isPlanet ? 'rgba(110, 165, 255, 0.16)' : 'rgba(180, 140, 255, 0.12)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, body.orbitRadius * scale, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Solenne star
  ctx.fillStyle = '#ffbe55';
  ctx.beginPath();
  ctx.arc(cx, cy, 5.5, 0, Math.PI * 2);
  ctx.fill();

  // Flare wave indicator
  if (world.flare.state === 'active') {
    ctx.strokeStyle = 'rgba(255, 118, 56, 0.65)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(cx, cy, world.flare.waveRadius * scale, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Planets & sites
  for (const body of world.bodies) {
    const px = cx + body.x * scale;
    const py = cy + body.y * scale;
    if (body.siteType === 'depot') {
      ctx.fillStyle = '#ff9c40';
      ctx.fillRect(px - 3, py - 3, 6, 6);
    } else if (!body.isPlanet) {
      ctx.fillStyle = body.scanned ? '#a87eff' : '#c584ff';
      ctx.beginPath();
      ctx.moveTo(px, py - 4);
      ctx.lineTo(px + 4, py);
      ctx.lineTo(px, py + 4);
      ctx.lineTo(px - 4, py);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillStyle = body.boosted ? '#ffcf5c' : body.charted ? '#4de6a8' : '#7f95b8';
      ctx.beginPath();
      ctx.arc(px, py, body.radius * scale + 2.4, 0, Math.PI * 2);
      ctx.fill();
      if (body.boosted) {
        ctx.strokeStyle = '#ffcf5c';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(px, py, body.radius * scale + 5, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  // Waypoint line
  const { ship } = world;
  const sx = cx + ship.x * scale;
  const sy = cy + ship.y * scale;
  if (ship.waypoint) {
    ctx.strokeStyle = 'rgba(92, 225, 255, 0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(cx + ship.waypoint.x * scale, cy + ship.waypoint.y * scale);
    ctx.stroke();
  }

  // Wayfarer marker
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(ship.angle);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(5.5, 0);
  ctx.lineTo(-4, -3.5);
  ctx.lineTo(-4, 3.5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
