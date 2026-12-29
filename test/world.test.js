import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld} from '../src/world.js';
import {height, jumpCost, launchCost, obstacles, rings} from '../src/layout.js';

// Drive the real simulation with the same inputs as the thumbstick and buttons.
// Snapshot event values because actors are live objects that change each tick.
function demo(hz = 60) {
  const events = [];
  const {state, advance, reset} = createWorld((name, actor) => {
    events.push({name, id: actor?.i ?? actor?.id, points: state.points, time: state.time});
  });
  const step = (input = {}) => advance(1 / hz, {x: 0, z: 0, fire: false, jump: false, super: false, ...input});
  function until(condition, seconds, input = () => ({})) {
    for (let i = 0; i < seconds * hz && !condition() && !state.done; i++) step(input());
    assert.ok(condition(), `Stopped at t=${state.time.toFixed(2)}, rings=${state.points}, hoops=${state.passed}, HP=${state.player.hp}, result=${state.done}`);
  }
  function steer(target, fire = true) {
    const x = target.x - state.player.x, z = target.z - state.player.z;
    const length = Math.max(.001, Math.hypot(x, z));
    return {x: x / length, z: z / length, fire};
  }
  function moveTo(x, z, radius = .4) {
    until(() => Math.hypot(x - state.player.x, z - state.player.z) <= radius,
      8, () => steer({x, z}));
  }
  function collect(count, fire = false) {
    until(() => state.points === count, 45, () => {
      if (state.player.jetpack) return steer(state.gates[state.passed] ?? state.pickups.at(-1), fire);
      if (state.points === 19) return steer(state.jetpack, fire);
      return steer(state.pickups.find(p => !p.taken), fire);
    });
  }
  function launch(fire = true) {
    assert.equal(state.jetpack.active, true);
    assert.equal(state.player.jetpack, false);
    assert.equal(state.level, 1);
    until(() => state.player.jetpack, 6, () => steer(state.jetpack, fire));
    assert.equal(state.jetpack.active, false);
    assert.equal(state.level, 2);
  }
  function checkFrozen() {
    const frozen = structuredClone(state);
    const length = events.length;
    for (let i = 0; i < hz; i++) step({x: 1, z: -1, jump: true, fire: true});
    assert.deepEqual(state, frozen);
    assert.equal(events.length, length);
  }
  return {state, step, reset, until, collect, launch, moveTo, steer, checkFrozen, events,
    log: name => events.filter(e => e.name === name)};
}

test('the starting area is safe until the first action', () => {
  const {state,step}=demo();
  for(let i=0;i<60*60;i++)step();
  assert.equal(state.time,0);
  assert.equal(state.player.hp,5);
  assert.equal(state.shots.length,0);
  step({jump:true});
  assert.ok(state.time>0);
});

test('the first ring equips the jetpack and the fourth unlocks a higher jump that lands safely', () => {
  const {state, step, until, collect, log, reset} = demo();
  const p = state.player;
  const fresh = structuredClone(state);
  assert.equal(p.equipped, false);
  collect(1, true);
  assert.equal(p.equipped, true);
  assert.equal(p.jetpack, false);
  assert.deepEqual(log('equip').map(e => e.points), [1]);
  function jumpHeight() {
    step({jump: true});
    assert.ok(p.air && p.vy > 0);
    until(() => p.vy <= 0, 2);
    const peak = p.h;
    until(() => !p.air, 2);
    assert.equal(p.h, 0);
    assert.equal(p.y, height(p.x, p.z));
    assert.equal(p.jetpack, false);
    assert.equal(p.jetJump, false);
    assert.equal(p.thrust, 0);
    return peak;
  }
  assert.equal(jumpCost, 4);
  collect(jumpCost - 1, true);
  const normal = jumpHeight();
  assert.equal(log('jetjump').length, 0);
  collect(jumpCost, true);
  assert.deepEqual(log('jumpready').map(e => e.points), [jumpCost]);
  const assisted = jumpHeight();
  assert.ok(assisted > normal, 'jet assistance raises the apex');
  assert.deepEqual(log('jetjump').map(e => e.points), [jumpCost]);
  assert.equal(log('land').length, 2);
  assert.equal(state.level, 1);
  assert.equal(state.jetpack.active, false);
  reset();
  assert.deepEqual(state, fresh);
});

test('launch after eight rings relocates leftover gold and following the hoops collects sky bonuses', () => {
  const {state, collect, launch, until, steer, log, checkFrozen} = demo();
  assert.equal(launchCost, 8);
  collect(launchCost - 1, true);
  assert.equal(state.jetpack.active, false);
  assert.equal(log('ready').length, 0);
  collect(launchCost, true);
  assert.deepEqual(log('ready').map(e => e.points), [launchCost]);
  assert.equal(state.points, launchCost);
  const unclaimed = state.pickups.filter(r => !r.taken && !r.aerial).map(r => r.i);
  assert.equal(unclaimed.length, 11);
  assert.ok(state.pickups.every(r => !r.inSky));
  launch();
  assert.deepEqual(log('jetpack').map(e => e.points), [launchCost]);
  const bonus = state.pickups.filter(r => r.inSky);
  assert.deepEqual(bonus.map(r => r.i), unclaimed);
  assert.ok(bonus.every(r => !r.taken && r.y > height(r.x, r.z) + 3));
  const final = state.pickups.at(-1);
  const lastStride = state.player.stride, footfalls = log('step').length;
  until(() => state.passed === 6, 30, () => steer(state.gates[state.passed], false));
  assert.equal(state.player.stride, lastStride);
  assert.equal(log('step').length, footfalls, 'jetpack flight must not play footsteps');
  assert.ok(state.points > launchCost, 'some sky gold can be obtained by following the route');
  assert.equal(final.taken, false);
  assert.equal(state.done, '');
  until(() => state.done === 'won', 8, () => steer(final, false));
  assert.equal(state.points, launchCost + bonus.filter(r => r.taken).length + 1);
  assert.equal(state.points, 20, 'the clean flight route can recover all eleven bonus rings');
  assert.equal(final.taken, true);
  assert.equal(new Set(log('pickup').map(e => e.id)).size, state.points);
  assert.deepEqual(log('gate').map(e => e.id), [0, 1, 2, 3, 4, 5]);
  checkFrozen();
});

test('banking around optional gold still allows a win after all six hoops and the finish', () => {
  const {state, collect, launch, until, steer, log} = demo();
  collect(launchCost, true);
  launch();
  const p = state.player;
  until(() => state.passed === 1, 6, () => steer(state.gates[0], false));
  // Take a wide detour on the right before aiming at the second hoop.
  until(() => p.x > 9, 4, () => ({x: 1}));
  assert.ok(Math.abs(p.bank) > 0);
  until(() => p.z < state.gates[1].z + 4, 4, () => ({z: -1}));
  assert.equal(state.passed, 1);
  const final = state.pickups.at(-1);
  until(() => state.done === 'won', 30, () => steer(state.gates[state.passed] ?? final, false));
  assert.equal(state.passed, 6);
  assert.equal(final.taken, true);
  assert.ok(state.pickups.some(r => r.inSky && !r.taken));
  assert.ok(state.points < 20);
  assert.equal(state.points, state.pickups.filter(r => r.taken).length);
  assert.deepEqual(log('won').map(e => e.points), [state.points]);
});

for (const hz of [30, 60, 120]) {
  test(`collect 19 rings, clear six flight hoops and claim the gold finish at ${hz} Hz`, () => {
    const {state, collect, launch, until, steer, events, log, checkFrozen} = demo(hz);
    assert.equal(state.pickups.length, 20);
    assert.equal(new Set(rings.map(([x,z]) => x + ',' + z)).size, 20);
    const final = state.pickups.at(-1);
    assert.equal(final.aerial, true);
    assert.deepEqual([final.x, final.z], [0, -102]);
    assert.ok(final.y > height(final.x, final.z) + 3);
    assert.ok(state.pickups.slice(0, 19).every(r => !r.aerial));
    assert.equal(state.gates.length, 6);
    assert.equal(state.passed, 0);
    assert.ok(state.gates.every(g => !g.taken));
    collect(19, true);
    assert.equal(state.done, '');
    assert.deepEqual(log('ready').map(e => e.points), [launchCost]);
    launch();
    assert.ok(state.pickups.every(r => !r.inSky));
    assert.equal(state.points, 19);
    assert.deepEqual(log('jetpack').map(e => e.points), [19]);
    until(() => state.player.y > height(state.player.x, state.player.z) + 2, 3, () => steer(state.gates[0]));
    assert.equal(state.points, 19, 'taking off alone must not end the level');
    for (const [i, gate] of state.gates.entries()) {
      assert.equal(state.passed, i);
      assert.equal(gate.taken, false);
      until(() => gate.taken, 6, () => steer(gate, false));
      assert.equal(state.passed, i + 1);
      assert.equal(log('gate').length, i + 1);
      assert.ok(Math.hypot(state.player.x - gate.x, state.player.z - gate.z) < 3);
      assert.ok(Math.abs(state.player.y + 1.19 - gate.y) < 3);
      assert.ok(state.player.boost > 0, 'clearing a hoop grants a speed boost');
      assert.equal(state.points, 19, 'cyan hoops do not count as gold rings');
      assert.equal(final.taken, false);
      assert.equal(state.done, '');
    }
    assert.ok(state.player.z < -26);
    assert.deepEqual(log('gate').map(e => e.id), [0, 1, 2, 3, 4, 5]);
    collect(20, true);
    assert.equal(state.done, 'won');
    assert.ok(state.player.air && state.player.jetpack);
    assert.ok(Math.abs(state.player.y + 1.19 - final.y) <= 1.3);
    assert.ok(state.player.hp > 0);
    assert.ok(state.pickups.every(r => r.taken));
    assert.equal(log('jump').length, 0);
    assert.deepEqual(events.filter(e => ['jetpack','gate','pickup','won'].includes(e.name))
      .slice(-10).map(e => e.name), ['pickup','jetpack', ...Array(6).fill('gate'),'pickup','won']);
    assert.deepEqual(log('pickup').map(e => e.id), Array.from({length:20}, (_,i) => i));
    assert.deepEqual(log('power').map(e => e.points), [5, 10, 15]);
    assert.deepEqual(log('won').map(e => e.points), [20]);
    assert.ok(state.kills > 0);
    assert.equal(state.kills, state.aliens.filter(e => e.hp <= 0).length);
    assert.equal(state.kills, new Set(log('destroy').map(e => e.id)).size);
    checkFrozen();
  });
}

test('crossing the launch pad early has no effect, and ground rings can be collected out of order', () => {
  const {state, moveTo, log} = demo();
  assert.deepEqual([state.jetpack.x, state.jetpack.z], [3, -5]);
  moveTo(3, 9);
  moveTo(3, -5);
  const before = state.points;
  assert.ok(before < launchCost);
  assert.equal(state.jetpack.active, false);
  assert.equal(state.player.jetpack, false);
  assert.equal(log('jetpack').length, 0);
  assert.equal(log('ready').length, 0);
  for (let i = 18; i >= 0; i--) {
    const ring = state.pickups[i];
    if (!ring.taken) moveTo(ring.x, ring.z, 1.4);
  }
  assert.equal(log('pickup')[before].id, 18);
  assert.equal(state.points, 19);
  assert.equal(state.jetpack.active, true);
  assert.equal(state.player.jetpack, false);
  assert.deepEqual(log('ready').map(e => e.points), [launchCost]);
});

test('running and jumping north with 19 rings cannot leave the island without a jetpack', () => {
  const {state, collect, moveTo, step, log, until} = demo();
  collect(19, true);
  // Approach from the east so EVO misses the active launch pad and the forest.
  moveTo(8, -22);
  step({z: -1, jump: true});
  until(() => !state.player.air, 2, () => ({z: -1}));
  for (let i = 0; i < 120; i++) {
    step({z: -1});
    assert.ok(Math.hypot(state.player.x, state.player.z) < 26);
  }
  assert.ok(state.player.z < -24);
  assert.equal(log('jump').length, 1);
  assert.equal(log('jetpack').length, 0);
  assert.equal(log('gate').length, 0);
  assert.equal(state.passed, 0);
  assert.equal(state.player.jetpack, false);
  assert.equal(state.jetpack.active, true);
  assert.equal(state.pickups.at(-1).taken, false);
  assert.equal(state.points, 19);
  assert.equal(state.done, '');
  assert.equal(log('won').length, 0);
});

for (const boost of [false, true]) {
  test(`straight flight ${boost ? 'with repeated boosts' : 'without boosts'} stops at a missed hoop and can recover`, () => {
    const {state, collect, launch, step, log} = demo();
    collect(19, true);
    launch();
    // Keep pressing north long enough to fly well beyond the finish if not stopped.
    for (let i = 0; i < 60 * 20; i++) {
      step({z: -1, jump: boost && i % 48 === 0});
    }
    if (boost) assert.ok(log('boost').length > 1);
    assert.equal(state.passed, 1, 'only the first hoop is in line with takeoff');
    assert.equal(log('gate').length, state.passed);
    assert.ok(state.player.z < state.gates[0].z);
    for (let i = 0; i < 60; i++) {
      step({z: -1, jump: boost && i === 0});
      assert.ok(state.player.z >= state.gates[1].z);
      assert.equal(state.passed, 1);
    }
    assert.equal(state.points, 19);
    assert.equal(state.done, '');
    assert.equal(log('won').length, 0);
    collect(20);
    assert.equal(state.done, 'won');
    assert.deepEqual(log('gate').map(e => e.id), [0, 1, 2, 3, 4, 5]);
  });
}

test('flight coasts, responds to boost and resets midcourse with all gold back on the island', () => {
  const {state, collect, launch, step, steer, until, log, reset} = demo();
  const fresh = structuredClone(state);
  collect(launchCost, true);
  const p = state.player;
  launch();
  assert.ok(state.pickups.some(r => r.inSky));
  until(() => p.flight > 1.3, 2, () => ({z: -1}));
  const z = p.z;
  assert.ok(p.vz < 0);
  for (let i = 0; i < 6; i++) step();
  assert.ok(p.z < z, 'momentum continues after the stick is released');
  const coast = -p.vz;
  step({z: -1, jump: true});
  step({z: -1, jump: true});
  assert.ok(p.boost > 0);
  assert.equal(log('boost').length, 1);
  assert.equal(log('jump').length, 0);
  until(() => -p.vz > coast, 1, () => ({z: -1}));
  until(() => p.boost === 0, 2);
  assert.ok(p.air && p.jetpack);
  until(() => state.passed === 3, 15, () => steer(state.gates[state.passed], false));
  assert.equal(state.gates.filter(g => g.taken).length, 3);
  assert.ok(p.boost > 0);
  assert.equal(state.done, '');
  reset();
  assert.deepEqual(state, fresh);
});

test('aliens wind up, fire, hit repeatedly and defeat a stationary player', () => {
  const {state, collect, log, until, checkFrozen} = demo();
  const health = state.player.hp;
  collect(2);
  until(() => state.aliens.some(e => e.wind > 0), 3);
  until(() => state.shots.some(s => !s.friend), 2);
  assert.equal(state.player.hp, health);
  until(() => state.player.hp < health, 3);
  assert.equal(state.player.hp, health - 1);
  assert.ok(state.player.immune > 0);
  assert.ok(log('pew')[0].time < log('hurt')[0].time);
  until(() => state.done === 'lost', 30);
  assert.equal(state.player.hp, 0);
  assert.equal(state.points, 2, 'remaining by the same ring must not grant another pickup');
  assert.equal(log('hurt').length, health);
  assert.equal(log('lost').length, 1);
  assert.equal(log('won').length, 0);
  checkFrozen();
});

test('normal blasts lock onto a nearby alien and need two hits to destroy it', () => {
  const {state, step, log, until} = demo();
  step({fire: true});
  const shot = state.shots.find(s => s.friend);
  assert.ok(shot.target);
  assert.equal(shot.strong, false);
  step({fire: true});
  assert.equal(log('blast').length, 1, 'rapid taps respect cooldown');
  until(() => log('hit').length === 1, 1);
  assert.equal(shot.target.hp, 1);
  assert.equal(state.kills, 0);
  until(() => state.player.cool === 0, 1);
  step({fire: true});
  until(() => state.kills === 1, 1);
  assert.equal(shot.target.hp, 0);
  assert.deepEqual(log('destroy').map(e => e.id), [shot.target.id]);
});

test('five real kills charge one armor burst and the expanding wave recharges it on each kill', () => {
  const {state, collect, until, steer, step, log} = demo();
  const p = state.player;
  assert.equal(p.armor, 0);
  assert.equal(p.surge, 0);
  step({super: true});
  assert.equal(log('super').length, 0);
  for (let n = 1; n <= 5; n++) {
    until(() => state.kills === n, 10, () => steer(state.pickups.find(r => !r.taken)));
    assert.equal(p.armor, n);
    assert.equal(log('destroy').length, n);
    if (n === 4) {
      // The ring shield is active, but the armor still needs another kill.
      assert.ok(p.power > 0);
      step({super: true});
      assert.equal(p.armor, 4);
      assert.equal(log('super').length, 0);
      assert.ok(!state.shock);
    }
  }
  assert.equal(log('charged').length, 1);
  // Stop shooting and coast to a stop between the two remaining targets.
  collect(15);
  for (let i = 0; i < 30; i++) step();
  assert.equal(state.kills, 5);
  assert.equal(state.shots.filter(s => s.friend).length, 0);
  const remaining = state.aliens.filter(e => e.hp > 0);
  assert.equal(remaining.length, 2);
  assert.ok(remaining.every(e => Math.hypot(e.x - p.x, e.z - p.z) < 24));
  step({super: true});
  assert.equal(log('super').length, 1);
  assert.equal(p.armor, 0);
  assert.ok(p.power > 0 && p.surge > 0);
  assert.ok(state.shock && state.shock.radius < 2);
  const {x, y, z} = state.shock;
  assert.ok([x, y, z].every(Number.isFinite));
  assert.ok(Math.hypot(x - p.x, z - p.z) < .1);
  step({super: true});
  assert.equal(log('super').length, 1);
  until(() => state.kills === 6, .75);
  assert.equal(p.armor, 1);
  const firstRadius = state.shock.radius;
  assert.ok(firstRadius > 0 && firstRadius < 24);
  until(() => state.kills === 7, .75);
  assert.equal(p.armor, 2);
  assert.ok(state.shock.radius > firstRadius);
  assert.ok(remaining.every(e => e.hp <= 0));
  assert.equal(new Set(log('destroy').map(e => e.id)).size, 7);
  until(() => state.shock.age >= .75, 1);
  assert.ok(Math.abs(state.shock.radius - 24) < .1);
  until(() => !state.shock && p.surge === 0, .3);
  assert.ok(Math.abs(state.time - log('super')[0].time - .95) <= 1/60 + 1e-8);
  step({super: true});
  assert.equal(log('super').length, 1);
  assert.equal(p.armor, 2);
  assert.ok(!state.shock);
});

test('armor caps at five, survives regular fire and launch, and resets during a burst', () => {
  const {state, collect, launch, step, until, log, reset} = demo();
  const fresh = structuredClone(state);
  const p = state.player;
  collect(19, true);
  assert.equal(state.kills, 7);
  assert.equal(p.armor, 5);
  assert.equal(log('charged').length, 1, 'extra kills at the cap do not retrigger the charge cue');
  until(() => p.cool === 0, 1);
  const shots = log('blast').length;
  step({fire: true});
  assert.equal(log('blast').length, shots + 1);
  assert.equal(p.armor, 5);
  assert.equal(log('super').length, 0);
  launch(false);
  assert.equal(p.armor, 5);
  step({super: true});
  assert.equal(log('super').length, 1);
  assert.equal(p.armor, 0);
  assert.ok(state.shock && p.surge > 0);
  reset();
  assert.deepEqual(state, fresh);
});

test('an early launch preserves full armor and a sky burst reaches only nearby survivors', () => {
  const {state, collect, launch, step, until, steer, log} = demo();
  collect(launchCost, true);
  launch();
  const p = state.player;
  assert.equal(state.kills, 5);
  assert.equal(p.armor, 5);
  const guards = state.aliens.filter(e => e.hp > 0);
  assert.equal(guards.length, 2);
  assert.ok(guards.every(e => e.flying));
  until(() => state.passed === 1, 6, () => steer(state.gates[0], false));
  const distance = e => Math.hypot(e.x - p.x, e.z - p.z, e.y - p.y);
  const close = guards.find(e => distance(e) < 24);
  const far = guards.find(e => distance(e) > 46);
  assert.ok(close && far);
  step({super: true});
  assert.equal(p.armor, 0);
  assert.equal(log('super').length, 1);
  until(() => !state.shock, 2);
  assert.equal(close.hp, 0);
  assert.ok(far.hp > 0);
  assert.equal(state.kills, 6);
  assert.equal(p.armor, 1);
  assert.equal(log('destroy').at(-1).id, close.id);
});

test('sky guards slow the player briefly without costing hearts and can be defeated with regular fire', () => {
  function reachFirstHoop() {
    const run = demo();
    run.collect(launchCost);
    run.launch(false);
    run.until(() => run.state.passed === 1, 6, () => run.steer(run.state.gates[0], false));
    run.until(() => !run.state.player.boost, 2);
    return run;
  }
  // Compare identical stick input over the same number of frames so that
  // normal acceleration alone cannot make a hit look like a speed penalty.
  const healthy = reachFirstHoop();
  for (let i = 0; i < 18; i++) healthy.step({x: -1});
  assert.equal(healthy.state.player.hurt, 0);
  const {state, step, until, log} = reachFirstHoop();
  const p = state.player;
  const hp = p.hp;
  assert.equal(state.kills, 0);
  assert.equal(state.aliens.length, 7);
  assert.ok(state.aliens.every(e => e.flying));
  const hits = log('hurt').length;
  until(() => log('hurt').length > hits, 15);
  assert.equal(p.hp, hp);
  assert.ok(p.hurt > 0);
  for (let i = 0; i < 18; i++) step({x: -1});
  const slowed = Math.abs(p.vx);
  assert.ok(p.hurt > 0 && slowed > 0);
  assert.ok(slowed < Math.abs(healthy.state.player.vx));
  for (let i = 0; i < 36; i++) step({x: -1});
  assert.equal(p.hurt, 0);
  assert.ok(Math.abs(p.vx) > slowed);
  until(() => state.kills === 1, 4, () => ({fire: true}));
  assert.equal(p.hp, hp);
  assert.equal(p.armor, 1);
  assert.equal(log('destroy').length, 1);
});

test('regular blasts reach and defeat a flying guard by the fifth hoop beyond the island', () => {
  const {state, collect, launch, step, until, steer, log} = demo();
  collect(launchCost);
  launch(false);
  until(() => state.passed === 5, 25, () => steer(state.gates[state.passed], false));
  assert.ok(state.player.z < -40);
  assert.equal(state.kills, 0);
  step({fire: true});
  const shot = state.shots.find(s => s.friend);
  assert.ok(shot, 'the island boundary must not discard a projectile in the sky course');
  assert.equal(shot.strong, false);
  const guard = shot.target;
  assert.ok(guard?.flying && guard.z < -40);
  until(() => guard.hp === 1, 1);
  until(() => guard.hp === 0, 2, () => ({fire: true}));
  assert.deepEqual(log('destroy').map(e => e.id), [guard.id]);
  assert.equal(log('super').length, 0);
  assert.equal(state.player.armor, 1);
});

test('the fifth ring heals, empowers the next blast and provides temporary protection', () => {
  const {state, collect, step, log, until} = demo();
  const p = state.player;
  collect(2);
  until(() => log('hurt').length === 1, 5);
  const hurtHealth = p.hp;
  collect(5);
  assert.equal(p.hp, hurtHealth + 1);
  assert.ok(p.power > 0);
  step({fire: true});
  assert.ok(state.shots.some(s => s.friend && s.strong));
  until(() => state.kills > 0, 2);
  assert.equal(log('blast').length, 1);
  assert.equal(log('destroy').length, 1);
  until(() => p.power === 0, 10);
  assert.equal(log('hurt').length, 1);
  until(() => log('hurt').length > 1, 10);
  assert.equal(p.hp, hurtHealth);
});

test('jump clears the ground, rejects a second jump in the air and lands on the current terrain', () => {
  const {state, log, step, until} = demo();
  const p = state.player;
  step({jump:true, z:-1});
  assert.ok(p.air && p.vy > 0);
  until(() => p.vy < 0, 1, () => ({z:-1}));
  assert.ok(p.h > 1.5);
  step({jump:true, z:-1});
  assert.ok(p.vy < 0);
  until(() => !p.air, 1, () => ({z:-1}));
  assert.equal(p.h, 0);
  assert.equal(p.y, height(p.x,p.z));
  assert.equal(log('jump').length, 1);
  assert.equal(log('land').length, 1);
});

test('a jump tapped just before landing fires once on the next grounded tick, while an earlier tap expires', () => {
  for (const hz of [30, 60, 120]) {
    // Measure touchdown with the same time step instead of assuming a fixed airtime.
    const baseline = demo(hz);
    baseline.step({jump: true});
    baseline.until(() => !baseline.state.player.air, 2);
    const landingFrame = Math.round(baseline.state.time * hz);
    for (const lead of [.10, .15]) {
      const {state, step, log, until} = demo(hz);
      const p = state.player;
      const pressFrame = landingFrame - Math.round(lead * hz);
      for (let frame = 0; frame < landingFrame; frame++) {
        if (frame === pressFrame) assert.ok(p.air && p.vy < 0);
        step({jump: frame === 0 || frame === pressFrame});
      }
      assert.ok(!p.air && p.land > 0);
      assert.equal(log('jump').length, 1, 'the buffered tap must not cause a double jump');
      assert.equal(log('land').length, 1);
      step();
      assert.equal(p.jumpBuffer, 0);
      if (lead < .115) {
        assert.ok(p.air && p.vy > 0, 'late tap should relaunch at ' + hz + ' Hz');
        assert.ok(log('jump')[1].time > log('land')[0].time);
        until(() => !p.air, 2);
        assert.equal(log('land').length, 2);
      }
      for (let i = 0; i < hz; i++) step();
      assert.equal(log('jump').length, lead < .115 ? 2 : 1);
      assert.equal(p.air, false);
    }
  }
});

test('a running jump holds stride and footfalls until grounded travel resumes', () => {
  const {state, step, until, log} = demo();
  const p = state.player;
  until(() => log('step').length >= 2, 1, () => ({z: -1}));
  const stride = p.stride, z = p.z, sounds = log('step').length;
  assert.ok(stride > 0);
  step({z: -1, jump: true});
  assert.ok(p.air);
  until(() => !p.air, 2, () => ({z: -1}));
  assert.ok(p.z < z - 2, 'EVO travelled through the air');
  assert.equal(p.stride, stride);
  assert.equal(log('step').length, sounds);
  until(() => log('step').length > sounds, 1, () => ({z: -1}));
  assert.ok(p.stride > stride);
  assert.ok(log('step').at(-1).time > log('land')[0].time);
});

test('pushing into the rim stops footsteps and sliding along it resumes them', () => {
  const {state, step, until, log} = demo();
  const p = state.player;
  until(() => p.z > 25 && p.move < .001, 2, () => ({z: 1}));
  const stride = p.stride, sounds = log('step').length;
  assert.ok(sounds > 0);
  for (let i = 0; i < 60; i++) step({z: 1});
  assert.ok(Math.abs(p.stride - stride) < 1e-8);
  assert.equal(log('step').length, sounds);
  until(() => log('step').length > sounds, 1, () => ({x: 1, z: 1}));
  assert.ok(p.x > 0 && p.stride > stride);
  assert.ok(Math.hypot(p.x, p.z) < 26);
});

test('a tracking blast hits while the runner turns smoothly toward movement and aims separately', () => {
  const {state, step, until, log} = demo();
  const p = state.player;
  const initial = p.angle, heading = Math.PI / 2;
  step({x: 1, fire: true});
  const shot = state.shots.find(s => s.friend);
  assert.ok(shot?.target && shot.vx < 0 && p.vx > 0, 'shot tracks the alien opposite the run');
  assert.ok(initial < p.angle && p.angle < heading, 'the first frame turns partway toward travel');
  assert.ok(p.turn > 0);
  for (let i = 0; i < 12; i++) {
    const previous = p.angle;
    step({x: 1});
    assert.ok(previous < p.angle && p.angle <= heading);
  }
  assert.ok(Math.abs(p.angle - heading) < .1);
  const aim = Math.abs(p.aim);
  assert.ok(aim > .1, 'the torso aims away from the direction of travel');
  until(() => log('hit').length === 1, 1, () => ({x: 1}));
  assert.equal(shot.target.hp, 1);
  assert.ok(p.x > 0 && Math.abs(p.angle - heading) < .1);
  until(() => p.cool === 0 && Math.abs(p.aim) < aim * .1, 1, () => ({x: 1}));
  assert.equal(log('blast').length, 1);
});

test('the island rim and landmark colliders constrain movement', () => {
  const {state, step, reset} = demo();
  for (let i=0; i<100; i++) step({z:1});
  assert.ok(state.player.z > 25 && state.player.z < 26);
  reset();
  const o = obstacles[0];
  for (let i=0; i<100; i++) {
    const x=o.x-state.player.x, z=o.z-state.player.z;
    const d=Math.hypot(x,z);
    step({x:x/d, z:z/d});
    assert.ok(Math.hypot(o.x-state.player.x, o.z-state.player.z) >= o.r + .57);
  }
  assert.ok(Math.hypot(o.x-state.player.x, o.z-state.player.z) <= o.r + .59);
});

test('reset restores the whole level after defeat and after victory', () => {
  const {state, collect, until, reset} = demo();
  const fresh = structuredClone(state);
  collect(2);
  until(() => state.done === 'lost', 30);
  reset();
  assert.deepEqual(state, fresh);
  collect(20, true);
  assert.equal(state.done, 'won');
  reset();
  assert.deepEqual(state, fresh);
});
