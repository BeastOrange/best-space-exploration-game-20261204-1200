// Physics, autopilot navigation, orbital motion, scanning, harvesting, hazards, and win/loss evaluation.

import {
  FLARE_TIMING,
  MISSION,
  RESOURCE_VALUES,
  SHIP_TUNING,
  SOLENNE_RADIUS,
  SYSTEM_RADIUS,
} from './config.js';
import { computeHarvestPayout, pushLog, showToast } from './world.js';

/** Shortest signed angle difference from `a` to `b` in [-PI, PI]. */
function angleDiff(a, b) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/** Find the body with `id` in `world.bodies`. */
export function findBody(world, id) {
  return world.bodies.find((b) => b.id === id) || null;
}

/** Find the nearest planet or site to the ship within optional `maxDist`. */
export function findNearestBody(world, maxDist = Infinity) {
  const { ship } = world;
  let best = null;
  let bestDist = maxDist;
  for (const body of world.bodies) {
    const d = Math.hypot(body.x - ship.x, body.y - ship.y);
    if (d < bestDist) {
      bestDist = d;
      best = body;
    }
  }
  return best ? { body: best, distance: bestDist } : null;
}

/** Return true if the ship stands inside any planet's solar shadow cone relative to Solenne. */
export function isShipShadowed(world) {
  const { ship } = world;
  const shipDist = Math.hypot(ship.x, ship.y);
  if (shipDist >= FLARE_TIMING.safeOuterRadius) return true;
  if (shipDist < 1) return false;
  const sx = ship.x / shipDist;
  const sy = ship.y / shipDist;
  for (const body of world.bodies) {
    if (!body.isPlanet) continue;
    const bDist = Math.hypot(body.x, body.y);
    if (bDist >= shipDist) continue;
    const bx = body.x / bDist;
    const by = body.y / bDist;
    const cosAngle = sx * bx + sy * by;
    if (cosAngle <= 0.7) continue;
    const perpDist = Math.abs(ship.x * -by + ship.y * bx);
    if (perpDist < body.radius * 1.15) return true;
  }
  return false;
}

/** Select a body or open-space waypoint from a screen click. */
export function handleWorldClick(world, screenX, screenY, viewW, viewH) {
  const wx = world.camera.x + (screenX - viewW / 2);
  const wy = world.camera.y + (screenY - viewH / 2);

  let clickedBody = null;
  for (const body of world.bodies) {
    if (Math.hypot(wx - body.x, wy - body.y) <= body.radius + 38) {
      clickedBody = body;
      break;
    }
  }

  if (clickedBody) {
    world.ship.selectedId = clickedBody.id;
    const dx = world.ship.x - clickedBody.x;
    const dy = world.ship.y - clickedBody.y;
    const dist = Math.hypot(dx, dy) || 1;
    const standOff = clickedBody.radius + 54;
    world.ship.waypoint = {
      x: clickedBody.x + (dx / dist) * standOff,
      y: clickedBody.y + (dy / dist) * standOff,
      bodyId: clickedBody.id,
    };
  } else {
    world.ship.waypoint = { x: wx, y: wy, bodyId: null };
  }
}

/** Begin an orbital scan (`E`) on the selected or nearest nearby body. */
export function triggerScan(world, audio) {
  const { ship } = world;
  if (ship.activeAction || world.outcome) return false;
  const target = ship.selectedId ? findBody(world, ship.selectedId) : null;
  const nearest = findNearestBody(world);
  const body =
    target && Math.hypot(target.x - ship.x, target.y - ship.y) <= target.radius + SHIP_TUNING.scanRangeBonus
      ? target
      : nearest && nearest.distance <= nearest.body.radius + SHIP_TUNING.scanRangeBonus
        ? nearest.body
        : null;

  if (!body || body.scanned) return false;
  ship.selectedId = body.id;
  ship.activeAction = {
    type: 'scan',
    bodyId: body.id,
    progress: 0,
    duration: SHIP_TUNING.scanDuration,
  };
  world.scanRings.push({
    x: ship.x,
    y: ship.y,
    targetX: body.x,
    targetY: body.y,
    radius: 18,
    maxRadius: Math.max(120, Math.hypot(body.x - ship.x, body.y - ship.y) + body.radius + 20),
    alpha: 1,
    color: '#5ce1ff',
  });
  audio?.playScanPing();
  return true;
}

/** Begin docking/harvesting or refueling (`F`) at a close planet or site. */
export function triggerDock(world, audio) {
  const { ship } = world;
  if (ship.activeAction || world.outcome) return false;
  const nearest = findNearestBody(world);
  if (!nearest || nearest.distance > nearest.body.radius + SHIP_TUNING.dockRangeBonus) return false;
  const body = nearest.body;
  ship.selectedId = body.id;

  if (body.siteType === 'depot') {
    const missing = ship.maxFuel - ship.fuel;
    if (missing < 0.5) {
      showToast(world, 'REFUEL DEPOT', 'Tanks Already Full', 'Wayfarer fuel reserves are at 100%.', 2.8);
      return true;
    }
    const maxAffordable = ship.credits / MISSION.refuelCostPerUnit;
    const bought = Math.min(missing, maxAffordable);
    if (bought < 0.5) {
      showToast(world, 'REFUEL DEPOT', 'Insufficient Credits', 'Harvest planets or sites to earn refueling credits.', 3.2);
      return false;
    }
    const cost = Math.round(bought * MISSION.refuelCostPerUnit);
    ship.fuel = Math.min(ship.maxFuel, ship.fuel + bought);
    ship.credits = Math.max(0, ship.credits - cost);
    pushLog(world, 'info', 'DEPOT REFUEL', `Refilled +${Math.round(bought)}% fuel for ${cost} CR.`);
    showToast(world, 'SOLENNE FUEL DEPOT', 'Refuel Complete', `+${Math.round(bought)}% fuel transferred (-${cost} CR).`, 3.0);
    audio?.playRefuel();
    return true;
  }

  if (body.harvested) return false;
  ship.activeAction = {
    type: 'harvest',
    bodyId: body.id,
    progress: 0,
    duration: SHIP_TUNING.harvestDuration,
  };
  audio?.playScanPing();
  return true;
}

/** Complete an active scan and apply discoveries or planet charting. */
function completeScan(world, body, audio) {
  body.scanned = true;
  if (body.isPlanet && !body.charted) {
    body.charted = true;
    world.ship.planetsCharted += 1;
  }
  world.ship.surveyData += body.scanData;

  if (body.boostsPlanet) {
    const boosted = findBody(world, body.boostsPlanet);
    if (boosted && !boosted.harvested) {
      boosted.boosted = true;
      boosted.boostSource = body.name;
      pushLog(
        world,
        'discovery',
        `${body.name.toUpperCase()} DECODED`,
        `Revealed +60% resource surge on ${boosted.name} (+${body.scanData} data).`,
      );
      showToast(
        world,
        'DISCOVERY LOGGED',
        `${body.name} Telemetry Decoded`,
        `High-yield vein confirmed on ${boosted.name} (+60% credits & bonus data).`,
        5.0,
      );
      audio?.playDiscoveryChime();
      return;
    }
  }

  const yieldsText = Object.entries(body.yields)
    .map(([k, amt]) => `${RESOURCE_VALUES[k]?.short ?? k} x${amt}`)
    .join(', ');
  pushLog(
    world,
    'discovery',
    `${body.name.toUpperCase()} CHARTED`,
    `${body.biome || body.kind} mapped (+${body.scanData} data). Deposits: ${yieldsText}.`,
  );
  showToast(
    world,
    body.isPlanet ? 'WORLD CHARTED' : 'SITE SCANNED',
    `${body.name} Surveyed (+${body.scanData} Data)`,
    `Detected ${yieldsText}. Dock [F] to harvest.`,
    4.0,
  );
  audio?.playDiscoveryChime();
}

/** Complete harvesting a planet or site, transferring resources, credits, and survey data. */
function completeHarvest(world, body, audio) {
  if (!body.scanned) {
    completeScan(world, body, null);
  }
  body.harvested = true;
  const payout = computeHarvestPayout(body);
  world.ship.credits += payout.credits;
  world.ship.surveyData += payout.data;

  const extracted = [];
  for (const [key, amount] of Object.entries(body.yields)) {
    const qty = body.boosted ? Math.ceil(amount * 1.5) : amount;
    world.ship.cargo[key] = (world.ship.cargo[key] || 0) + qty;
    extracted.push(`${RESOURCE_VALUES[key]?.short ?? key} +${qty}`);
  }

  pushLog(
    world,
    'harvest',
    `${body.name.toUpperCase()} HARVESTED`,
    `+${payout.credits} CR, +${payout.data} data (${extracted.join(', ')}).`,
  );
  showToast(
    world,
    'HARVEST COMPLETE',
    `${body.name} Extraction`,
    `+${payout.credits} CR · +${payout.data} Survey Data (${extracted.join(' · ')})`,
    4.4,
  );
  audio?.playHarvest();
}

/** Advance world simulation by `dt` seconds. */
export function stepWorld(world, dt, manualThrust, audio) {
  if (world.outcome) return;
  world.time += dt;
  world.solsRemaining = Math.max(0, world.solsRemaining - dt / MISSION.secondsPerSol);

  // Orbit planets and sites around Solenne.
  for (const body of world.bodies) {
    body.angle = (body.angle + body.orbitSpeed * dt) % (Math.PI * 2);
    body.x = Math.cos(body.angle) * body.orbitRadius;
    body.y = Math.sin(body.angle) * body.orbitRadius;
  }

  // Orbit and tumble drifting asteroids.
  for (const rock of world.asteroids) {
    rock.angle = (rock.angle + rock.orbitSpeed * dt) % (Math.PI * 2);
    rock.x = Math.cos(rock.angle) * rock.orbitRadius;
    rock.y = Math.sin(rock.angle) * rock.orbitRadius;
    rock.rot += rock.rotSpeed * dt;
    if (rock.hitCooldown > 0) rock.hitCooldown = Math.max(0, rock.hitCooldown - dt);
  }

  const { ship } = world;
  let thrustVec = { x: manualThrust.x, y: manualThrust.y };

  if (Math.hypot(thrustVec.x, thrustVec.y) > 0.05) {
    ship.waypoint = null;
  } else if (ship.waypoint) {
    if (ship.waypoint.bodyId) {
      const tracked = findBody(world, ship.waypoint.bodyId);
      if (tracked) {
        const dx = ship.x - tracked.x;
        const dy = ship.y - tracked.y;
        const d = Math.hypot(dx, dy) || 1;
        const standOff = tracked.radius + 54;
        ship.waypoint.x = tracked.x + (dx / d) * standOff;
        ship.waypoint.y = tracked.y + (dy / d) * standOff;
      }
    }
    const toX = ship.waypoint.x - ship.x;
    const toY = ship.waypoint.y - ship.y;
    const dist = Math.hypot(toX, toY);
    if (dist < 18) {
      ship.waypoint = null;
    } else {
      // PD steering toward waypoint accounting for current drift velocity.
      const desiredSpeed = Math.min(SHIP_TUNING.maxSpeed * 0.85, dist * 1.45);
      const desVx = (toX / dist) * desiredSpeed;
      const desVy = (toY / dist) * desiredSpeed;
      const corrX = desVx - ship.vx;
      const corrY = desVy - ship.vy;
      const corrLen = Math.hypot(corrX, corrY);
      if (corrLen > 12) {
        thrustVec = { x: corrX / corrLen, y: corrY / corrLen };
      }
    }
  }

  const hasThrustInput = Math.hypot(thrustVec.x, thrustVec.y) > 0.05;
  ship.thrusting = hasThrustInput && ship.fuel > 0;

  if (ship.thrusting) {
    const targetAngle = Math.atan2(thrustVec.y, thrustVec.x);
    const diff = angleDiff(ship.angle, targetAngle);
    ship.angle += Math.sign(diff) * Math.min(Math.abs(diff), SHIP_TUNING.turnSpeed * dt);

    ship.vx += thrustVec.x * SHIP_TUNING.thrustAccel * dt;
    ship.vy += thrustVec.y * SHIP_TUNING.thrustAccel * dt;
    ship.fuel = Math.max(0, ship.fuel - SHIP_TUNING.fuelBurnPerSec * dt);

    // Emit glowing thruster trail particles.
    const backX = ship.x - Math.cos(ship.angle) * 16;
    const backY = ship.y - Math.sin(ship.angle) * 16;
    const jitter = Math.sin(world.time * 47 + ship.x) * 28;
    world.particles.push({
      x: backX,
      y: backY,
      vx: -Math.cos(ship.angle) * 110 + ship.vx * 0.25 + jitter,
      vy: -Math.sin(ship.angle) * 110 + ship.vy * 0.25 - jitter,
      life: 0.42,
      maxLife: 0.42,
      size: 3.4,
      color: '#5ce1ff',
    });
  }

  // Clamp top speed and apply subtle space drift damping.
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP_TUNING.maxSpeed) {
    const scale = SHIP_TUNING.maxSpeed / speed;
    ship.vx *= scale;
    ship.vy *= scale;
  }
  const damp = Math.exp(-SHIP_TUNING.dragPerSec * dt);
  ship.vx *= damp;
  ship.vy *= damp;

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  audio?.updateThrust(ship.thrusting, Math.min(1, speed / SHIP_TUNING.maxSpeed));

  // Keep ship out of Solenne's corona and within system perimeter.
  const distFromStar = Math.hypot(ship.x, ship.y);
  if (distFromStar < SOLENNE_RADIUS + 26 && distFromStar > 0.1) {
    const nx = ship.x / distFromStar;
    const ny = ship.y / distFromStar;
    ship.x = nx * (SOLENNE_RADIUS + 26);
    ship.y = ny * (SOLENNE_RADIUS + 26);
    ship.vx += nx * 160;
    ship.vy += ny * 160;
    world.camera.shake = Math.max(world.camera.shake, 7);
  } else if (distFromStar > SYSTEM_RADIUS + 120) {
    const nx = ship.x / distFromStar;
    const ny = ship.y / distFromStar;
    ship.x = nx * (SYSTEM_RADIUS + 120);
    ship.y = ny * (SYSTEM_RADIUS + 120);
    ship.vx *= -0.45;
    ship.vy *= -0.45;
  }

  // Soft planet/site surface bounce so ship never clips inside bodies.
  for (const body of world.bodies) {
    const dx = ship.x - body.x;
    const dy = ship.y - body.y;
    const d = Math.hypot(dx, dy);
    const minDist = body.radius + ship.radius + 4;
    if (d < minDist && d > 0.01) {
      const nx = dx / d;
      const ny = dy / d;
      ship.x = body.x + nx * minDist;
      ship.y = body.y + ny * minDist;
      const dot = ship.vx * nx + ship.vy * ny;
      if (dot < 0) {
        ship.vx -= 1.4 * dot * nx;
        ship.vy -= 1.4 * dot * ny;
      }
    }
  }

  // Asteroid collisions.
  for (const rock of world.asteroids) {
    const dx = ship.x - rock.x;
    const dy = ship.y - rock.y;
    const d = Math.hypot(dx, dy);
    const minDist = rock.radius + ship.radius;
    if (d < minDist && d > 0.01) {
      const nx = dx / d;
      const ny = dy / d;
      ship.x = rock.x + nx * minDist;
      ship.y = rock.y + ny * minDist;
      ship.vx = nx * 125;
      ship.vy = ny * 125;
      if (rock.hitCooldown <= 0) {
        rock.hitCooldown = 1.1;
        ship.fuel = Math.max(0, ship.fuel - SHIP_TUNING.asteroidFuelLoss);
        world.camera.shake = Math.max(world.camera.shake, 9);
        pushLog(world, 'hazard', 'ASTEROID IMPACT', `Hull grazed drifting rock (-${SHIP_TUNING.asteroidFuelLoss.toFixed(1)}% fuel).`);
        showToast(world, 'HAZARD IMPACT', 'Asteroid Collision', `Emergency RCS stabilization expended ${SHIP_TUNING.asteroidFuelLoss}% fuel.`, 2.8);
        audio?.playImpact();
      }
    }
  }

  // Update active scan / harvest progress.
  if (ship.activeAction) {
    const body = findBody(world, ship.activeAction.bodyId);
    const maxRange =
      ship.activeAction.type === 'scan'
        ? (body?.radius ?? 0) + SHIP_TUNING.scanRangeBonus + 30
        : (body?.radius ?? 0) + SHIP_TUNING.dockRangeBonus + 24;
    if (!body || Math.hypot(body.x - ship.x, body.y - ship.y) > maxRange) {
      ship.activeAction = null;
    } else {
      ship.activeAction.progress += dt;
      if (ship.activeAction.progress >= ship.activeAction.duration) {
        const done = ship.activeAction;
        ship.activeAction = null;
        if (done.type === 'scan') completeScan(world, body, audio);
        else completeHarvest(world, body, audio);
      }
    }
  }

  // Auto-select nearest body within scan range if nothing is selected.
  const near = findNearestBody(world, 250);
  if (near && (!ship.selectedId || near.distance < near.body.radius + 115)) {
    ship.selectedId = near.body.id;
  }

  // Solar flare cycle.
  const flare = world.flare;
  flare.timer -= dt;
  if (flare.state === 'calm' && flare.timer <= 0) {
    flare.state = 'warning';
    flare.timer = FLARE_TIMING.warningSec;
    flare.hitThisWave = false;
    audio?.playAlert();
  } else if (flare.state === 'warning' && flare.timer <= 0) {
    flare.state = 'active';
    flare.timer = FLARE_TIMING.activeSec;
    flare.waveRadius = SOLENNE_RADIUS;
  } else if (flare.state === 'active') {
    const frac = 1 - Math.max(0, flare.timer) / FLARE_TIMING.activeSec;
    flare.waveRadius = SOLENNE_RADIUS + frac * (FLARE_TIMING.safeOuterRadius - SOLENNE_RADIUS + 140);
    if (!flare.hitThisWave && Math.abs(distFromStar - flare.waveRadius) < 42 && !isShipShadowed(world)) {
      flare.hitThisWave = true;
      ship.fuel = Math.max(0, ship.fuel - SHIP_TUNING.flareFuelLoss);
      world.camera.shake = Math.max(world.camera.shake, 11);
      pushLog(world, 'hazard', 'SOLAR FLARE HIT', `Exposed to Solenne coronal wave (-${SHIP_TUNING.flareFuelLoss}% fuel).`);
      showToast(world, 'SOLAR FLARE', 'Coronal Surge Impact', `Shields bled ${SHIP_TUNING.flareFuelLoss}% fuel! Hide behind planets next wave.`, 3.5);
      audio?.playImpact();
    }
    if (flare.timer <= 0) {
      flare.state = 'calm';
      flare.timer = FLARE_TIMING.intervalSec;
    }
  }

  // Update particles, scan rings, toast, and camera smoothing.
  for (let i = world.particles.length - 1; i >= 0; i -= 1) {
    const p = world.particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    if (p.life <= 0) world.particles.splice(i, 1);
  }

  for (let i = world.scanRings.length - 1; i >= 0; i -= 1) {
    const ring = world.scanRings[i];
    ring.radius += (ring.maxRadius - 18) * dt * 1.15;
    ring.alpha = Math.max(0, 1 - ring.radius / ring.maxRadius);
    if (ring.alpha <= 0) world.scanRings.splice(i, 1);
  }

  if (world.toast) {
    world.toast.ttl -= dt;
    if (world.toast.ttl <= 0) world.toast = null;
  }

  world.camera.x += (ship.x - world.camera.x) * Math.min(1, dt * 6.5);
  world.camera.y += (ship.y - world.camera.y) * Math.min(1, dt * 6.5);
  world.camera.shake = Math.max(0, world.camera.shake - dt * 18);

  // Win / Lose checks.
  if (ship.planetsCharted >= MISSION.targetPlanets && ship.surveyData >= MISSION.targetData) {
    world.outcome = {
      won: true,
      reason: 'All 7 Veil Reach worlds charted and survey quota exceeded.',
    };
    audio?.updateThrust(false, 0);
    audio?.playDiscoveryChime();
    return;
  }

  if (world.solsRemaining <= 0) {
    world.outcome = {
      won: false,
      reason: 'The 12-sol survey window closed before the Veil Reach was charted.',
    };
    audio?.updateThrust(false, 0);
    return;
  }

  const depot = findBody(world, 'depot');
  const nearDepot = depot && Math.hypot(depot.x - ship.x, depot.y - ship.y) <= depot.radius + SHIP_TUNING.dockRangeBonus;
  if (ship.fuel <= 0 && !nearDepot) {
    ship.strandedTimer += dt;
    if (Math.hypot(ship.vx, ship.vy) < 12 || ship.strandedTimer > 4.5) {
      world.outcome = {
        won: false,
        reason: 'Wayfarer ran dry of fuel beyond reach of the Solenne Fuel Depot.',
      };
      audio?.updateThrust(false, 0);
    }
  } else {
    ship.strandedTimer = 0;
  }
}
