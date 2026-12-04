// DOM HUD updater: telemetry gauges, target action card, solar flare banner, discovery log, and overlays.

import { MISSION, RESOURCE_VALUES, SHIP_TUNING } from './config.js';
import { findBody, findNearestBody, isShipShadowed } from './physics.js';
import { computeHarvestPayout } from './world.js';

/** Bind DOM element references and button callbacks once at startup. */
export function createHud(callbacks) {
  const els = {
    hud: document.getElementById('hud'),
    btnMute: document.getElementById('btn-mute'),
    fuelValue: document.getElementById('fuel-value'),
    fuelBar: document.getElementById('fuel-bar'),
    dataValue: document.getElementById('data-value'),
    dataBar: document.getElementById('data-bar'),
    creditsValue: document.getElementById('credits-value'),
    planetsValue: document.getElementById('planets-value'),
    clockValue: document.getElementById('clock-value'),
    speedValue: document.getElementById('speed-value'),
    resHe3: document.getElementById('res-he3'),
    resTi: document.getElementById('res-ti'),
    resXe: document.getElementById('res-xe'),
    resH2o: document.getElementById('res-h2o'),
    resRelics: document.getElementById('res-relics'),
    flareBanner: document.getElementById('flare-banner'),
    flareText: document.getElementById('flare-text'),
    targetCard: document.getElementById('target-card'),
    targetName: document.getElementById('target-name'),
    targetKind: document.getElementById('target-kind'),
    targetMeta: document.getElementById('target-meta'),
    targetActions: document.getElementById('target-actions'),
    logCount: document.getElementById('log-count'),
    logList: document.getElementById('log-list'),
    toast: document.getElementById('discovery-toast'),
    toastKicker: document.getElementById('toast-kicker'),
    toastTitle: document.getElementById('toast-title'),
    toastBody: document.getElementById('toast-body'),
    screenTitle: document.getElementById('screen-title'),
    screenPause: document.getElementById('screen-pause'),
    pauseClock: document.getElementById('pause-clock'),
    screenEnd: document.getElementById('screen-end'),
    endEyebrow: document.getElementById('end-eyebrow'),
    endTitle: document.getElementById('end-title'),
    endSubtitle: document.getElementById('end-subtitle'),
    endStats: document.getElementById('end-stats'),
    btnStart: document.getElementById('btn-start'),
    btnResume: document.getElementById('btn-resume'),
    btnRestartPause: document.getElementById('btn-restart-pause'),
    btnRestartEnd: document.getElementById('btn-restart-end'),
  };

  els.btnStart.addEventListener('click', callbacks.onStart);
  els.btnResume.addEventListener('click', callbacks.onResume);
  els.btnRestartPause.addEventListener('click', callbacks.onRestart);
  els.btnRestartEnd.addEventListener('click', callbacks.onRestart);
  els.btnMute.addEventListener('click', callbacks.onMute);

  let lastLogCount = -1;
  let lastLogFirst = '';

  function renderLog(world) {
    const first = world.logs[0] ? `${world.logs[0].title}:${world.logs[0].sol}` : '';
    if (world.logs.length === lastLogCount && first === lastLogFirst) return;
    lastLogCount = world.logs.length;
    lastLogFirst = first;
    els.logCount.textContent = `${world.logs.length} ${world.logs.length === 1 ? 'ENTRY' : 'ENTRIES'}`;
    els.logList.innerHTML = '';
    for (const entry of world.logs) {
      const li = document.createElement('li');
      li.className = `log-item ${entry.kind}`;
      const head = document.createElement('div');
      head.className = 'log-head';
      const titleSpan = document.createElement('span');
      titleSpan.textContent = entry.title;
      const solSpan = document.createElement('span');
      solSpan.className = 'mono';
      solSpan.textContent = `${entry.sol} SOL`;
      head.append(titleSpan, solSpan);

      const msg = document.createElement('div');
      msg.className = 'log-msg';
      msg.textContent = entry.text;
      li.append(head, msg);
      els.logList.appendChild(li);
    }
  }

  function renderTargetCard(world, callbacksObj) {
    const { ship } = world;
    const near = findNearestBody(world, 280);
    const body = (ship.selectedId ? findBody(world, ship.selectedId) : null) || near?.body || null;
    if (!body) {
      els.targetCard.classList.add('hidden');
      return;
    }

    els.targetCard.classList.remove('hidden');
    els.targetName.textContent = body.name.toUpperCase();
    els.targetKind.textContent = (body.biome || body.kind).toUpperCase();

    const dist = Math.round(Math.hypot(body.x - ship.x, body.y - ship.y));
    const inScanRange = dist <= body.radius + SHIP_TUNING.scanRangeBonus;
    const inDockRange = dist <= body.radius + SHIP_TUNING.dockRangeBonus;

    if (body.siteType === 'depot') {
      els.targetMeta.textContent = `Dist ${dist}u · Fuel ${MISSION.refuelCostPerUnit} CR/unit`;
    } else if (!body.scanned) {
      els.targetMeta.textContent = `Dist ${dist}u · Unscanned · ${body.boosted ? 'SURGE DETECTED (+60%)' : 'Scan [E] to reveal deposits'}`;
    } else {
      const payout = computeHarvestPayout(body);
      const resList = Object.entries(body.yields)
        .map(([k, amt]) => `${RESOURCE_VALUES[k]?.short ?? k} x${body.boosted ? Math.ceil(amt * 1.5) : amt}`)
        .join(', ');
      els.targetMeta.textContent = body.harvested
        ? `Charted & Harvested · ${resList}`
        : `${resList} · Est. +${payout.credits} CR, +${payout.data} data`;
    }

    els.targetActions.innerHTML = '';
    if (body.siteType === 'depot' && inDockRange) {
      const btn = document.createElement('button');
      btn.className = 'action-pill refuel';
      btn.textContent = '[F] REFUEL WAYFARER';
      btn.addEventListener('click', callbacksObj.onDock);
      els.targetActions.appendChild(btn);
    } else if (body.siteType !== 'depot') {
      if (!body.scanned && inScanRange) {
        const scanBtn = document.createElement('button');
        scanBtn.className = 'action-pill';
        scanBtn.textContent = `[E] SCAN (+${body.scanData} DATA)`;
        scanBtn.addEventListener('click', callbacksObj.onScan);
        els.targetActions.appendChild(scanBtn);
      }
      if (!body.harvested && inDockRange) {
        const dockBtn = document.createElement('button');
        dockBtn.className = 'action-pill harvest';
        dockBtn.textContent = '[F] LAND / HARVEST';
        dockBtn.addEventListener('click', callbacksObj.onDock);
        els.targetActions.appendChild(dockBtn);
      }
    }
  }

  return {
    update(screenMode, world, isMuted) {
      els.btnMute.textContent = isMuted ? 'SFX: OFF' : 'SFX: ON';
      els.hud.classList.toggle('hidden', screenMode === 'title');
      els.screenTitle.classList.toggle('hidden', screenMode !== 'title');
      els.screenPause.classList.toggle('hidden', screenMode !== 'paused');
      els.screenEnd.classList.toggle('hidden', screenMode !== 'victory' && screenMode !== 'gameover');

      if (screenMode === 'title') return;

      const { ship } = world;
      const fuelPct = Math.round((ship.fuel / ship.maxFuel) * 100);
      els.fuelValue.textContent = `${fuelPct}%`;
      els.fuelBar.style.width = `${fuelPct}%`;
      els.fuelBar.classList.toggle('low', fuelPct <= 25);

      const dataPct = Math.min(100, Math.round((ship.surveyData / MISSION.targetData) * 100));
      els.dataValue.textContent = `${ship.surveyData} / ${MISSION.targetData}`;
      els.dataBar.style.width = `${dataPct}%`;

      els.creditsValue.textContent = `${ship.credits} CR`;
      els.planetsValue.textContent = `${ship.planetsCharted} / ${MISSION.targetPlanets}`;
      els.planetsValue.className = `metric-v mono ${ship.planetsCharted >= MISSION.targetPlanets ? '' : ''}`;

      els.clockValue.textContent = `${world.solsRemaining.toFixed(1)} SOLS`;
      els.clockValue.className = `metric-v mono ${world.solsRemaining <= 2 ? 'crit' : world.solsRemaining <= 4 ? 'warn' : ''}`;

      const speed = Math.round(Math.hypot(ship.vx, ship.vy));
      els.speedValue.textContent = `${speed} u/s`;

      els.resHe3.textContent = String(ship.cargo.helium3);
      els.resTi.textContent = String(ship.cargo.titanium);
      els.resXe.textContent = String(ship.cargo.xenocrystal);
      els.resH2o.textContent = String(ship.cargo.waterIce);
      els.resRelics.textContent = String(ship.cargo.relics);

      // Solar flare alert banner
      if (world.flare.state === 'calm') {
        els.flareBanner.classList.add('hidden');
      } else {
        els.flareBanner.classList.remove('hidden');
        const shadowed = isShipShadowed(world);
        els.flareBanner.classList.toggle('active', world.flare.state === 'active');
        if (world.flare.state === 'warning') {
          els.flareText.textContent = shadowed
            ? `SOLAR FLARE IN ${world.flare.timer.toFixed(1)}s — SHADOWED / SAFE`
            : `SOLAR FLARE IN ${world.flare.timer.toFixed(1)}s — SEEK PLANETARY SHADOW`;
        } else {
          els.flareText.textContent = shadowed
            ? 'CORONAL WAVE PASSING — SHIELDED'
            : 'CORONAL WAVE ACTIVE — EXPOSED TO FLARE';
        }
      }

      renderTargetCard(world, callbacks);
      renderLog(world);

      if (world.toast && screenMode === 'playing') {
        els.toast.classList.remove('hidden');
        els.toastKicker.textContent = world.toast.kicker;
        els.toastTitle.textContent = world.toast.title;
        els.toastBody.textContent = world.toast.body;
      } else {
        els.toast.classList.add('hidden');
      }

      if (screenMode === 'paused') {
        els.pauseClock.textContent = `${world.solsRemaining.toFixed(1)} SOLS`;
      }

      if (screenMode === 'victory' || screenMode === 'gameover') {
        const won = screenMode === 'victory';
        els.endEyebrow.textContent = won ? 'EXPEDITION COMPLETE' : 'EXPEDITION LOST';
        els.endTitle.textContent = won ? 'VEIL REACH CHARTED' : 'WAYFARER LOST IN REACH';
        els.endSubtitle.textContent = world.outcome?.reason ?? '';
        const stats = [
          ['PLANETS CHARTED', `${ship.planetsCharted} / ${MISSION.targetPlanets}`],
          ['SURVEY DATA', `${ship.surveyData} / ${MISSION.targetData}`],
          ['CREDITS EARNED', `${ship.credits} CR`],
          ['SOLS REMAINING', `${world.solsRemaining.toFixed(1)} SOLS`],
          ['FUEL LEFT', `${fuelPct}%`],
          ['RESOURCES LOGGED', `${ship.cargo.helium3 + ship.cargo.titanium + ship.cargo.xenocrystal + ship.cargo.waterIce + ship.cargo.relics} UNITS`],
        ];
        els.endStats.innerHTML = '';
        for (const [k, v] of stats) {
          const box = document.createElement('div');
          box.className = 'end-stat';
          const lbl = document.createElement('span');
          lbl.textContent = k;
          const val = document.createElement('strong');
          val.className = 'mono';
          val.textContent = v;
          box.append(lbl, val);
          els.endStats.appendChild(box);
        }
      }
    },
  };
}
