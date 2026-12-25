// A few words about the controls, each given once, when they are first some use.
import breath from '../giant/herBreath.js';

export function createFirstHints({ game, night, hud, bed }) {
  let saidSail = false;
  /** Time for the first words about pedalling to be read before any about the sail. */
  let sailWaits = 0;

  return function giveHints() {
    const { told } = night;
    if (game.mode === 'foot' && !told.mount && night.seconds > 0.5) {
      told.mount = true;
      hud.hint('move');
    }
    if (game.mode === 'bed') {
      if (!told.pedal) {
        told.pedal = true;
        sailWaits = night.seconds + 5;
        hud.hint('pedal');
      } else if (!told.sail) {
        // Said while her breath really is behind you, unsaid when it turns, until the sheet has gone up once.
        const tail = Math.sin(bed.heading) * (bed.x + 474) + Math.cos(bed.heading) * bed.z;
        const fair = night.seconds > sailWaits && breath.flow * tail > 0 && Math.abs(breath.flow) > 0.4;
        if (fair && bed.sail > 0.6) told.sail = true;
        if (fair !== saidSail && (saidSail || Math.abs(bed.speed) > 7)) {
          saidSail = fair;
          hud.hint(fair ? 'sail' : null);
        }
      } else if (!told.routes && night.metres > 260) {
        told.routes = true;
        hud.hint('routes');
      }
    }
  };
}
