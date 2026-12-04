// Procedural star system state for the Veil Reach: Solenne, 7 planets, 3 sites, asteroid belts, flares, and ship.

import {
  FLARE_TIMING,
  MISSION,
  PLANET_DEFS,
  RESOURCE_VALUES,
  SHIP_TUNING,
  SITE_DEFS,
  SYSTEM_RADIUS,
} from './config.js';
import { createRng, randRange } from './random.js';

/** Compute total credit payout for a body's resource yields plus base survey bounty. */
export function computeHarvestPayout(body) {
  let resourceCredits = 0;
  let resourceData = 0;
  for (const [key, amount] of Object.entries(body.yields)) {
    const spec = RESOURCE_VALUES[key];
    if (!spec) continue;
    resourceCredits += spec.credits * amount;
    resourceData += spec.dataBonus * Math.ceil(amount / 2);
  }
  const mult = body.boosted ? 1.6 : 1;
  return {
    credits: Math.round((body.baseCredits + resourceCredits) * mult),
    data: body.harvestData + resourceData + (body.boosted ? 6 : 0),
  };
}

/** Create a fresh deterministic Veil Reach star system from `seed`. */
export function createWorld(seed = 7) {
  const rng = createRng(seed);

  const bodies = [];
  const baseAngles = [0.42, 1.35, 2.28, 3.35, 4.3, 5.2, 0.92];
  PLANET_DEFS.forEach((def, idx) => {
    const angle = (baseAngles[idx] + randRange(rng, -0.22, 0.22)) % (Math.PI * 2);
    bodies.push({
      ...def,
      isPlanet: true,
      angle,
      x: Math.cos(angle) * def.orbitRadius,
      y: Math.sin(angle) * def.orbitRadius,
      charted: false,
      scanned: false,
      harvested: false,
      boosted: false,
      boostSource: null,
      seedOffset: rng() * 100,
    });
  });

  const siteAngles = [0.18, 3.85, 1.65];
  SITE_DEFS.forEach((def, idx) => {
    const angle = (siteAngles[idx] + randRange(rng, -0.15, 0.15)) % (Math.PI * 2);
    bodies.push({
      ...def,
      isPlanet: false,
      angle,
      x: Math.cos(angle) * def.orbitRadius,
      y: Math.sin(angle) * def.orbitRadius,
      charted: def.siteType === 'depot',
      scanned: def.siteType === 'depot',
      harvested: false,
      boosted: false,
      boostSource: null,
      seedOffset: rng() * 100,
    });
  });

  // Two drifting asteroid belts between inner/mid and mid/outer worlds.
  const asteroids = [];
  const belts = [
    { minR: 805, maxR: 865, count: 22 },
    { minR: 1565, maxR: 1645, count: 26 },
  ];
  for (const belt of belts) {
    for (let i = 0; i < belt.count; i += 1) {
      const orbitRadius = randRange(rng, belt.minR, belt.maxR);
      const angle = (i / belt.count) * Math.PI * 2 + randRange(rng, -0.08, 0.08);
      const radius = randRange(rng, 10, 21);
      const verts = [];
      const sides = 7 + Math.floor(rng() * 4);
      for (let v = 0; v < sides; v += 1) {
        const a = (v / sides) * Math.PI * 2;
        const r = radius * randRange(rng, 0.72, 1.12);
        verts.push({ x: Math.cos(a) * r, y: Math.sin(a) * r });
      }
      asteroids.push({
        orbitRadius,
        angle,
        orbitSpeed: randRange(rng, 0.008, 0.016),
        x: Math.cos(angle) * orbitRadius,
        y: Math.sin(angle) * orbitRadius,
        radius,
        rot: randRange(rng, 0, Math.PI * 2),
        rotSpeed: randRange(rng, -0.9, 0.9),
        verts,
        hitCooldown: 0,
      });
    }
  }

  // Deep parallax starfield and subtle Veil Reach nebula pockets.
  const stars = [];
  for (let i = 0; i < 360; i += 1) {
    stars.push({
      x: randRange(rng, -SYSTEM_RADIUS * 1.4, SYSTEM_RADIUS * 1.4),
      y: randRange(rng, -SYSTEM_RADIUS * 1.4, SYSTEM_RADIUS * 1.4),
      depth: randRange(rng, 0.18, 0.85),
      size: randRange(rng, 0.8, 2.3),
      alpha: randRange(rng, 0.35, 0.95),
      tint: rng() < 0.2 ? '#a6d8ff' : rng() < 0.14 ? '#ffd7a8' : '#f2f6ff',
      twinklePhase: randRange(rng, 0, Math.PI * 2),
    });
  }

  const nebulae = [];
  const nebulaColors = [
    'rgba(58, 128, 255, 0.09)',
    'rgba(155, 88, 255, 0.08)',
    'rgba(48, 212, 188, 0.07)',
    'rgba(255, 146, 82, 0.07)',
  ];
  for (let i = 0; i < 14; i += 1) {
    nebulae.push({
      x: randRange(rng, -SYSTEM_RADIUS * 0.95, SYSTEM_RADIUS * 0.95),
      y: randRange(rng, -SYSTEM_RADIUS * 0.95, SYSTEM_RADIUS * 0.95),
      radius: randRange(rng, 260, 560),
      color: nebulaColors[i % nebulaColors.length],
    });
  }

  const depot = bodies.find((b) => b.id === 'depot');
  const startAngle = depot ? depot.angle + 0.14 : 0.32;
  const startDist = depot ? depot.orbitRadius + 55 : 435;

  const ship = {
    x: Math.cos(startAngle) * startDist,
    y: Math.sin(startAngle) * startDist,
    vx: 0,
    vy: 0,
    angle: startAngle + Math.PI * 0.45,
    radius: SHIP_TUNING.radius,
    fuel: MISSION.startingFuel,
    maxFuel: MISSION.maxFuel,
    credits: MISSION.startingCredits,
    surveyData: 0,
    planetsCharted: 0,
    thrusting: false,
    waypoint: null,
    selectedId: null,
    activeAction: null,
    strandedTimer: 0,
    cargo: {
      helium3: 0,
      titanium: 0,
      xenocrystal: 0,
      waterIce: 0,
      relics: 0,
    },
  };

  const flare = {
    timer: FLARE_TIMING.intervalSec * 0.72,
    state: 'calm',
    progress: 0,
    waveRadius: 0,
    hitThisWave: false,
  };

  return {
    seed,
    time: 0,
    solsRemaining: MISSION.totalSols,
    bodies,
    asteroids,
    stars,
    nebulae,
    ship,
    flare,
    particles: [],
    scanRings: [],
    logs: [
      {
        sol: MISSION.totalSols.toFixed(1),
        kind: 'info',
        title: 'EXPEDITION LAUNCHED',
        text: 'Wayfarer undocked in the Veil Reach. Chart all 7 worlds and gather 100 survey data.',
      },
    ],
    toast: null,
    camera: {
      x: ship.x,
      y: ship.y,
      shake: 0,
    },
    outcome: null,
  };
}

/** Add a structured entry to the mission discovery log (newest first). */
export function pushLog(world, kind, title, text) {
  world.logs.unshift({
    sol: Math.max(0, world.solsRemaining).toFixed(1),
    kind,
    title,
    text,
  });
  if (world.logs.length > 24) world.logs.length = 24;
}

/** Show a temporary discovery toast banner over the viewport. */
export function showToast(world, kicker, title, body, duration = 4.5) {
  world.toast = {
    kicker,
    title,
    body,
    ttl: duration,
    maxTtl: duration,
  };
}
