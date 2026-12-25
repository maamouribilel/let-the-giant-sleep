// The little map, stretched in an embroidery hoop: the whole giant, both ways across her, and you.
import { drawArrow, drawHand, drawLetter, drawMarker, drawRoutes, HERSELF, PORTRAIT, toMap } from './paperMap.js';

const WIDE = 640;
const TALL = 406;
const scale = WIDE / PORTRAIT.width;

export function createHoopMap(portrait) {
  const pen = document.getElementById('hoop-map').getContext('2d');
  const small = document.createElement('canvas');
  small.width = WIDE;
  small.height = TALL;
  const shrink = () => small.getContext('2d').drawImage(portrait, 0, HERSELF.top, PORTRAIT.width, HERSELF.height, 0, 0, WIDE, TALL);
  shrink();

  return {
    /** She has moved, and the portrait has been painted again. */
    redraw: shrink,
    step(game, time) {
      const { night, troubles, nav } = game;
      pen.setTransform(1, 0, 0, 1, 0, 0);
      pen.drawImage(small, 0, 0);
      pen.translate(0, -HERSELF.top * scale);
      drawRoutes(pen, nav, scale, 11);
      if (game.hand.itch.shown > 0.2) drawHand(pen, game.hand.itch.rest, scale, 5, '#fff6dd', 'rgba(214, 16, 34, 0.85)');
      for (const post of game.posts.posts) if (night.lamps[post.id]) drawMarker(pen, post.x, post.z, scale, 7, '#ffd27a');
      for (const t of troubles.five) if (!night.settled.has(t.id)) drawMarker(pen, t.home.x, t.home.z, scale, t === game.tracked() ? 13 : 9, t === game.tracked() ? '#c23a3a' : '#8d5560');
      for (const item of game.buttons.items) if (game.buttons.known(item)) drawMarker(pen, item.x, item.z, scale, 5, '#f2c14e');
      for (const s of troubles.byId.sheep.flock) if (troubles.byId.sheep.known(s)) drawMarker(pen, s.x, s.z, scale, 7, '#fffaf0');
      for (const letter of game.post.carried()) drawLetter(pen, letter.reader.x, letter.reader.z, scale, 10, '#c23a3a');
      if (game.mode === 'foot') drawMarker(pen, game.bed.x, game.bed.z, scale, 8, '#1f8f84');
      if (nav.goal) {
        const [u, v] = toMap(nav.goal.x, nav.goal.z);
        pen.beginPath();
        pen.arc(u * scale, v * scale, 17 + Math.sin(time * 4) * 3, 0, Math.PI * 2);
        pen.strokeStyle = '#fff8e6';
        pen.lineWidth = 5;
        pen.stroke();
      }
      drawArrow(pen, game.at.x, game.at.z, game.at.heading, scale, 26);
    },
  };
}
