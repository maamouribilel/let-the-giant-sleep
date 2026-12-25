// Sixty buttons she has lost over the years, all over herself. Pip sews them on, and every few of them buy
// something that changes which way is worth taking: more sail, less noise, a jump, a longer glide.

export const BUTTONS = [
  [64, 372], [178, 394], [66, 327], [-150, 352], [-226, 336], [-316, 150], [-300, 60], [-404, 26], [-438, -4], [-520, 0], [-603, 44], [-556, -136],
  [-704, 94], [-690, -226], [-420, 300], [-86, -98], [-206, -300], [138, -418], [205, -424], [246, 96], [420, 8], [352, 262], [600, 66], [690, -40],
  [490, -430], [460, 400], [-90, -400], [-660, -360], [690, 90], [-730, 340], [-150, 140], [370, -340], [670, 200], [210, -290], [-610, 450], [-700, -100],
  [-260, -170], [160, -160], [390, -160], [-320, 283], [-370, -200], [610, -410], [230, 290], [-470, -430], [560, 310], [60, -300], [350, 160], [-730, 0],
  [-230, 230], [-60, 290], [500, -310], [-510, 400], [750, 290], [-390, -100], [590, -250], [30, 140], [280, 0], [-160, -140], [460, 260], [-540, -330],
];

/** What they buy, and at how many buttons. */
export const GEAR = [
  { at: 4, id: 'sheet', name: 'A bigger sheet', line: 'More sail, more speed.' },
  { at: 10, id: 'springs', name: 'Mattress springs', line: 'Press Shift on the bed to jump.' },
  { at: 17, id: 'socks', name: 'Bed socks', line: 'Your own steps make half the noise, even at a run.' },
  { at: 25, id: 'tyres', name: 'Felt tyres', line: 'The wheels make half the noise on her skin.' },
  { at: 33, id: 'down', name: 'Goose-down', line: 'Keep the sheet up in the air and the bed glides.' },
  { at: 42, id: 'butter', name: 'Buttered wheels', line: 'The bed pedals half as fast again.' },
  { at: 51, id: 'seed', name: 'A bigger seed', line: 'You drift down half as fast, and get twice as far.' },
  { at: 60, id: 'nightcap', name: 'A nightcap for the clock', line: 'It still strikes, but she never hears it.' },
];

export function createLostButtons(game) {
  const items = BUTTONS.map(([x, z], i) => ({ id: i, x, z, mesh: game.props.button(i), gone: 0 }));

  const fitGear = () => {
    const n = game.night.buttons.size;
    const { gear } = game.bed;
    for (const g of GEAR) gear[g.id] = n >= g.at;
    game.stir.hush = gear.tyres ? 0.55 : 1;
    game.stir.tread = gear.socks ? 0.5 : 1;
    game.pim.seedLift = gear.seed ? 0.5 : 1;
    game.night.capped = gear.nightcap;
    game.bed.trim();
  };

  return {
    items,
    /** Shown on the map once the lamp over that quarter is lit, someone has told you of it, or you have noticed it yourself. */
    known(item) {
      const lamp = `${item.z > 0 ? 'south' : 'north'}${item.x > 0 ? 'East' : 'West'}`;
      return !game.night.buttons.has(item.id) && (Boolean(game.night.lamps[lamp]) || game.night.tips.has(item.id));
    },
    step(dt, time) {
      const { at, night } = game;
      for (const item of items) {
        if (night.buttons.has(item.id) && item.gone === 0) {
          item.mesh.visible = false;
          continue;
        }
        const y = game.world.heightAt(item.x, item.z) + 1.7 + Math.sin(time * 1.7 + item.id) * 0.16;
        if (item.gone > 0) {
          item.gone += dt;
          item.mesh.position.set(at.x, at.y + 2.6 + item.gone * 1.6, at.z);
          item.mesh.rotation.y += dt * 14;
          item.mesh.scale.setScalar(Math.max(0.01, 1.05 * (1 - item.gone * 1.1)));
          if (item.gone > 0.85) {
            item.gone = 0;
            item.mesh.visible = false;
          }
          continue;
        }
        const away = Math.hypot(item.x - at.x, item.z - at.z);
        item.mesh.visible = away < 420;
        item.mesh.castShadow = away < 130;
        item.mesh.position.set(item.x, y, item.z);
        item.mesh.rotation.y = time * 1.5 + item.id;
        const reach = game.mode === 'foot' ? 2.4 : 3.8;
        if (away < reach && Math.abs(at.y + 1 - y) < 5) {
          night.buttons.add(item.id);
          item.gone = 0.001;
          game.sound.play('button', { step: night.buttons.size });
          game.motes.burst(item.x, y, item.z, '#ffe9a8', 18, 4);
          const before = { ...game.bed.gear };
          fitGear();
          const won = GEAR.find((g) => game.bed.gear[g.id] && !before[g.id]);
          if (won) game.hud.banner(won.name, won.line, 'gear');
          else game.hud.toast(`Lost button ${night.buttons.size} of ${items.length}`, 'button');
          game.autosave();
        }
      }
    },
    load: fitGear,
  };
}
