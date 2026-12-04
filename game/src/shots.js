// Deterministic screenshot staging (?shot=title|explore|scan|victory) for Starlight Cartographer.

import { STEP } from './config.js';
import { findBody, stepWorld } from './physics.js';
import { showToast } from './world.js';

/** Position a body along its real orbital circle at `angle`. */
function placeBodyAtAngle(body, angle) {
  body.angle = angle;
  body.x = Math.cos(angle) * body.orbitRadius;
  body.y = Math.sin(angle) * body.orbitRadius;
}

/** Configure a deterministic, fully rendered scene for screenshot capture. */
export function stageShot(shotName, world) {
  if (shotName === 'title') {
    const aurelia = findBody(world, 'aurelia');
    if (aurelia) placeBodyAtAngle(aurelia, 0.35);
    for (let i = 0; i < 45; i += 1) {
      stepWorld(world, STEP, { x: 0.6, y: -0.35 }, null);
    }
    return 'title';
  }

  if (shotName === 'explore') {
    // Stage mid-expedition with Wayfarer between Brine and Verdant, Solenne visible, rich HUD and log.
    const aurelia = findBody(world, 'aurelia');
    const cinder = findBody(world, 'cinder');
    const brine = findBody(world, 'brine');
    const verdant = findBody(world, 'verdant');
    const hollow = findBody(world, 'hollow');
    const derelict = findBody(world, 'derelict');

    if (aurelia) {
      aurelia.scanned = true;
      aurelia.charted = true;
      aurelia.harvested = true;
    }
    if (cinder) {
      cinder.scanned = true;
      cinder.charted = true;
      cinder.harvested = true;
    }
    if (derelict) {
      derelict.scanned = true;
      derelict.harvested = true;
    }
    if (hollow) {
      hollow.boosted = true;
      hollow.boostSource = 'Vespera Relay';
    }
    if (brine) {
      placeBodyAtAngle(brine, 0.28);
      brine.scanned = true;
      brine.charted = true;
    }
    if (verdant) {
      placeBodyAtAngle(verdant, 0.04);
    }

    const { ship } = world;
    ship.planetsCharted = 3;
    ship.surveyData = 54;
    ship.credits = 345;
    ship.fuel = 72;
    world.solsRemaining = 7.4;
    ship.cargo = { helium3: 11, titanium: 15, xenocrystal: 5, waterIce: 8, relics: 4 };

    // Place ship cleanly between Brine (bottom-left of center) and Verdant (upper-right of center),
    // with Cinder/Aurelia angled clear of the left HUD panel.
    if (aurelia) placeBodyAtAngle(aurelia, 1.85);
    if (cinder) placeBodyAtAngle(cinder, 2.25);
    const depot = findBody(world, 'depot');
    if (depot) placeBodyAtAngle(depot, 3.1);

    if (brine && verdant) {
      ship.x = (brine.x + verdant.x) * 0.5 - 24;
      ship.y = (brine.y + verdant.y) * 0.5 + 14;
      ship.selectedId = verdant.id;
      ship.waypoint = { x: verdant.x - 72, y: verdant.y + 42, bodyId: verdant.id };
      ship.vx = 138;
      ship.vy = -88;
      ship.angle = Math.atan2(ship.vy, ship.vx);
    }

    world.logs = [
      { sol: '7.4', kind: 'discovery', title: 'BRINE CHARTED', text: 'Ocean currents mapped (+10 data). Ice x5, Xe x2.' },
      { sol: '8.3', kind: 'discovery', title: 'VESPERA RELAY DECODED', text: 'Revealed +60% Relic surge on Hollow (+8 data).' },
      { sol: '9.6', kind: 'harvest', title: 'CINDER HARVESTED', text: '+140 CR, +9 data (He-3 +3, Ti +3).' },
      { sol: '10.9', kind: 'harvest', title: 'AURELIA HARVESTED', text: '+128 CR, +8 data (Ti +4, Xe +2).' },
      { sol: '12.0', kind: 'info', title: 'EXPEDITION LAUNCHED', text: 'Wayfarer entered the Veil Reach on 12-sol survey.' },
    ];

    world.camera.x = ship.x + 28;
    world.camera.y = ship.y - 12;
    for (let i = 0; i < 18; i += 1) {
      stepWorld(world, STEP, { x: 0, y: 0 }, null);
    }
    return 'playing';
  }

  if (shotName === 'scan') {
    const hollow = findBody(world, 'hollow');
    const glance = findBody(world, 'glace');
    const derelict = findBody(world, 'derelict');
    for (const id of ['aurelia', 'cinder', 'brine', 'verdant']) {
      const p = findBody(world, id);
      if (p) {
        p.scanned = true;
        p.charted = true;
        p.harvested = true;
      }
    }
    if (derelict) {
      derelict.scanned = true;
      derelict.harvested = true;
    }
    if (hollow) {
      placeBodyAtAngle(hollow, 1.05);
      hollow.boosted = true;
      hollow.boostSource = 'Vespera Relay';
    }
    if (glance) {
      placeBodyAtAngle(glance, 0.84);
    }

    const { ship } = world;
    ship.planetsCharted = 4;
    ship.surveyData = 78;
    ship.credits = 490;
    ship.fuel = 61;
    world.solsRemaining = 5.1;
    ship.cargo = { helium3: 14, titanium: 18, xenocrystal: 9, waterIce: 16, relics: 7 };

    if (hollow) {
      ship.x = hollow.x - 108;
      ship.y = hollow.y + 48;
      ship.vx = 18;
      ship.vy = -8;
      ship.angle = Math.atan2(hollow.y - ship.y, hollow.x - ship.x);
      ship.selectedId = hollow.id;
      ship.activeAction = {
        type: 'scan',
        bodyId: hollow.id,
        progress: 0.92,
        duration: 1.35,
      };
      world.scanRings.push(
        {
          x: ship.x,
          y: ship.y,
          targetX: hollow.x,
          targetY: hollow.y,
          radius: 92,
          maxRadius: 210,
          alpha: 0.72,
          color: '#5ce1ff',
        },
        {
          x: ship.x,
          y: ship.y,
          targetX: hollow.x,
          targetY: hollow.y,
          radius: 156,
          maxRadius: 230,
          alpha: 0.48,
          color: '#4de6a8',
        },
      );
    }

    world.logs = [
      { sol: '5.1', kind: 'harvest', title: 'VERDANT HARVESTED', text: '+166 CR, +11 data (Ice +3, Relics +2).' },
      { sol: '6.4', kind: 'discovery', title: 'VESPERA RELAY DECODED', text: 'Relic vault confirmed on Hollow (+60% yield).' },
      { sol: '7.8', kind: 'discovery', title: 'BRINE CHARTED', text: 'Abyssal trenches mapped (+10 data).' },
      { sol: '9.4', kind: 'harvest', title: 'CINDER HARVESTED', text: '+140 CR, +9 data (He-3 +3, Ti +3).' },
    ];

    showToast(
      world,
      'DISCOVERY SIGNAL',
      'Hollow Monolith Resonance Detected',
      'Vespera Relay telemetry matches orbital vault — +60% Relic extraction ready.',
      6.0,
    );
    world.camera.x = ship.x + 48;
    world.camera.y = ship.y - 16;
    return 'playing';
  }

  if (shotName === 'victory') {
    for (const body of world.bodies) {
      if (body.isPlanet || body.siteType !== 'depot') {
        body.scanned = true;
        body.charted = true;
        body.harvested = true;
      }
    }
    const nimbus = findBody(world, 'nimbus');
    if (nimbus) placeBodyAtAngle(nimbus, 0.78);

    const { ship } = world;
    ship.planetsCharted = 7;
    ship.surveyData = 118;
    ship.credits = 740;
    ship.fuel = 48;
    world.solsRemaining = 2.6;
    ship.cargo = { helium3: 24, titanium: 22, xenocrystal: 17, waterIce: 21, relics: 14 };

    if (nimbus) {
      ship.x = nimbus.x - 138;
      ship.y = nimbus.y + 42;
      ship.angle = -0.35;
      ship.selectedId = nimbus.id;
      world.camera.x = nimbus.x - 20;
      world.camera.y = nimbus.y;
    }

    world.logs = [
      { sol: '2.6', kind: 'harvest', title: 'NIMBUS HARVESTED', text: '+248 CR, +16 data (He-3 +6, Xe +5).' },
      { sol: '3.5', kind: 'discovery', title: 'THE VEIL ANOMALY', text: 'Spatial fold amplified Nimbus Xenocrystal yield.' },
      { sol: '4.9', kind: 'harvest', title: 'GLACE HARVESTED', text: '+167 CR, +12 data (Ice +5, He-3 +3).' },
      { sol: '6.2', kind: 'harvest', title: 'HOLLOW HARVESTED', text: '+294 CR, +19 data (Ti +5, Relics +5).' },
      { sol: '7.5', kind: 'harvest', title: 'VERDANT HARVESTED', text: '+166 CR, +11 data (Ice +3, Relics +2).' },
      { sol: '8.8', kind: 'harvest', title: 'BRINE HARVESTED', text: '+154 CR, +11 data (Ice +5, Xe +2).' },
      { sol: '10.1', kind: 'harvest', title: 'CINDER HARVESTED', text: '+140 CR, +9 data (He-3 +3, Ti +3).' },
      { sol: '11.2', kind: 'harvest', title: 'AURELIA HARVESTED', text: '+148 CR, +9 data (Ti +4, Xe +2).' },
    ];

    world.outcome = {
      won: true,
      reason: 'All 7 Veil Reach worlds charted and survey quota exceeded.',
    };
    return 'victory';
  }

  return 'title';
}
