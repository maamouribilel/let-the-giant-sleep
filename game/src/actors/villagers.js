// The small folk who are still up. Each is a wooden clothes-peg in a nightcap, stands somewhere worth
// finding, and has a thing or two to tell the night warden.
import * as THREE from 'three';
import { cloth, shadowCloth } from '../render/dress.js';
import { ball, bend, box, cone, lathe, piece, stitch, tube } from '../render/shapes.js';
import { angleDelta, damp, dampAngle } from '../util/math.js';
import { heightAt } from '../world/land.js';

/** What they say depends on how the night is going: the first line whose `when` holds is used, then the ones after. */
export const VILLAGERS = [
  {
    id: 'nan', name: 'Nan Bobbin', x: 24.8, z: 407.4, coat: '#7d5a9c', cap: '#e3a93c', turn: 0.6,
    lines: [
      { when: (night) => night.settled.size === 0, say: ['She will not settle, warden. If she wakes she will sit up, and then where will the village be?', 'Five things are troubling her. Your map has them all. See to them in any order you like.', 'Sail with her breath, and do not go racing over bare skin: she feels it.'] },
      { when: (night) => night.settled.size === 5, say: ['Listen to that. She is nearly off.', 'Take the bed up to Lip Landing, dear. There is a long sigh coming.'] },
      { when: () => true, say: ['That is better already. Look how dark it is getting.', 'Whistle with Q if you lose your bed. It always comes back.'] },
    ],
  },
  {
    id: 'curd', name: 'Curd the Dairyman', x: -251, z: 397.5, coat: '#e9eef2', cap: '#3f74ad', turn: 2.6,
    lines: [
      { when: (night) => night.settled.has('milk'), say: ['Every drop? You drove that like a cradle.', 'Come back when you like. The milk is always warm in the crook of an elbow.'] },
      { when: () => true, say: ['A cup of warm milk before bed, that is all she wants.', 'Back your bed up and I will load the churn. Then drive gently: corners spill it, and bumps spill it worse.'] },
    ],
  },
  {
    id: 'fir', name: 'Fir of Lashwood', x: -538, z: 52, coat: '#3f5a3a', cap: '#b8443a', turn: 0.8,
    lines: [
      { when: (night) => night.settled.has('tickle'), say: ['I heard the sneeze. I expect they heard it at the feet.', 'Tiptoe under the lashes if you must. One heavy foot here and her eye twitches.'] },
      { when: () => true, say: ['There is a dandelion gone to seed, right under her nose. No wonder.', 'Shake it while she breathes out. Only while she breathes OUT.'] },
    ],
  },
  {
    id: 'tuppence', name: 'Old Tuppence', x: -590, z: -222, coat: '#c98a4b', cap: '#efe6d6', turn: 1.2,
    lines: [
      { when: (night) => night.settled.has('sheep'), say: ['...forty-one, forty-two... oh, hello. All present.', 'She has not got past a hundred in years.'] },
      { when: () => true, say: ['I count them over the fence for her. Tonight I am five short.', 'They will not come to a shout. Hum her lullaby. Hold F and stand near.'] },
    ],
  },
  {
    id: 'spy', name: 'Captain Patella', x: 281, z: -92, coat: '#b8443a', cap: '#3b69a8', turn: 1.6,
    lines: [
      { when: (night) => Object.values(night.lamps).every(Boolean), say: ['All four lamps lit! I can see every button she ever lost.'] },
      { when: () => true, say: ['Best view on her, this knee. Light the lamps on the four bedposts and you will see her lost buttons too.', 'Whole counties of quilt down there. And one sheep, looking sorry for itself on the north slope.'] },
    ],
  },
  {
    id: 'mitt', name: 'Mitten', x: 527, z: 150, coat: '#5b8fb0', cap: '#d4504a', turn: 2.2,
    lines: [
      { when: (night) => night.settled.has('foot'), say: ['Warm. It has not been warm down here since the quilt slipped.', 'The toes have stopped curling. That is a good sign in a foot.'] },
      { when: () => true, say: ['It is the draught. The corner of the quilt has slipped and we cannot shift it.', 'Hook it to your bed, wait for her to breathe out, and sail for the end of the world.'] },
    ],
  },
  {
    id: 'pip', name: 'Pip, up past bedtime', x: 90, z: 424, coat: '#5f9150', cap: '#e08a9b', turn: -2, small: true,
    lines: [
      { when: (night) => night.buttons.size >= 60, say: ['ALL of them? All sixty? You can have my cap. The clock has got the other one.'] },
      { when: () => true, say: ['I come up on her finger to see her face. Everybody else is asleep, nearly.', 'She loses buttons all over. I sew them onto your bed when you find some, and it gets better!', 'Four makes a bigger sail. Nine makes the wheels hush. Fifteen makes it jump!'] },
    ],
  },
];

/** Others who are up on business of their own: round and round the village, `r` metres about a spot, at `pace` metres a second. */
const STROLLERS = [
  { x: 20, z: 404, r: 7.5, pace: 1.5, coat: '#d08a3c', cap: '#5f9150' }, { x: 34, z: 421, r: 5.4, pace: -1.2, coat: '#4f7fae', cap: '#efe6d6' },
  { x: 11, z: 419, r: 6, pace: 1.1, coat: '#a5484f', cap: '#2f8f95' }, { x: 41, z: 398, r: 5, pace: -1.6, coat: '#6f9a5a', cap: '#e08a9b', small: true },
  { x: 40.5, z: 397, r: 4, pace: -1.6, coat: '#e3a93c', cap: '#7d5a9c', small: true }, { x: 19, z: 393, r: 6.4, pace: 1.3, coat: '#efe6d6', cap: '#d4504a' },
];

function peg({ coat, cap, small }) {
  const s = small ? 0.68 : 1;
  return stitch([
    piece(lathe([[0.36, 0], [0.4, 0.1], [0.33, 0.7], [0.23, 1.02], [0, 1.06]], 12), coat, { shade: 0.3, size: s }),
    piece(ball(0.27, 2), '#e4b98f', { at: [0, 1.22 * s, 0], size: s }),
    piece(ball(0.034, 1), '#1c1512', { at: [-0.09 * s, 1.25 * s, 0.25 * s] }), piece(ball(0.034, 1), '#1c1512', { at: [0.09 * s, 1.25 * s, 0.25 * s] }),
    piece(ball(0.055, 1), '#d99070', { at: [0, 1.17 * s, 0.27 * s], size: s }),
    piece(tube(0.29, 0.3, 0.1, 12), '#fbf3e4', { at: [0, 1.38 * s, 0], size: s }),
    piece(bend(cone(0.28, 0.78, 12), (v) => { const up = v.y + 0.39; v.x += up * up * 0.7; v.y -= up * up * 0.35; }), cap, { at: [0, 1.76 * s, 0], size: s }),
    piece(ball(0.09, 1), '#fbf3e4', { at: [0.43 * s, 1.93 * s, 0], size: s }),
    piece(box(0.12, 0.42, 0.12), coat, { at: [-0.33 * s, 0.68 * s, 0.06], turn: [0, 0, -0.35], size: s }), piece(box(0.12, 0.42, 0.12), coat, { at: [0.33 * s, 0.68 * s, 0.06], turn: [0, 0, 0.35], size: s }),
  ]);
}

export function createVillagers(scene) {
  const material = cloth({ vertexColors: true }, { still: true, backlit: 0.15 });
  const shadow = shadowCloth({ still: true });
  const people = VILLAGERS.map((who) => {
    const mesh = new THREE.Mesh(peg(who), material);
    mesh.castShadow = true;
    mesh.customDepthMaterial = shadow;
    scene.add(mesh);
    return { ...who, mesh, facing: who.turn, talk: 0, told: 0 };
  });
  const strollers = STROLLERS.map((who, i) => {
    const mesh = new THREE.Mesh(peg(who), material);
    mesh.castShadow = true;
    mesh.customDepthMaterial = shadow;
    scene.add(mesh);
    return { ...who, mesh, along: i * 1.9 };
  });

  /** Pegs have no legs to speak of: they get about in small hops, and stop to look at the night warden. */
  function stroll(dt, time, x, z) {
    for (const who of strollers) {
      who.mesh.visible = Math.hypot(who.x - x, who.z - z) < 260;
      if (!who.mesh.visible) continue;
      const { position } = who.mesh;
      const watching = Math.hypot(position.x - x, position.z - z) < 3.4;
      if (!watching) who.along += (who.pace / who.r) * dt;
      const px = who.x + Math.cos(who.along) * who.r;
      const pz = who.z + Math.sin(who.along) * who.r;
      const heading = watching ? Math.atan2(x - px, z - pz) : Math.atan2(-Math.sin(who.along) * who.pace, Math.cos(who.along) * who.pace);
      position.set(px, heightAt(px, pz) - 0.04 + (watching ? 0 : Math.abs(Math.sin(time * 5.2 + who.r)) * 0.2), pz);
      who.mesh.rotation.set(0, dampAngle(who.mesh.rotation.y, heading, 7, dt), watching ? 0 : Math.sin(time * 5.2 + who.r) * 0.09);
    }
  }

  return {
    people,
    /** The next thing this one has to say tonight. */
    nextLine(who, night) {
      const { say } = who.lines.find((l) => l.when(night));
      const line = say[who.told % say.length];
      who.told += 1;
      who.talk = 1;
      return line;
    },
    step(dt, time, x, z) {
      stroll(dt, time, x, z);
      for (const who of people) {
        const near = Math.hypot(who.x - x, who.z - z);
        if (near > 220) {
          who.mesh.visible = false;
          continue;
        }
        who.mesh.visible = true;
        const toward = near < 14 ? Math.atan2(x - who.x, z - who.z) : who.turn;
        who.facing = dampAngle(who.facing, toward, 5, dt);
        who.talk = damp(who.talk, 0, 0.7, dt);
        const bob = Math.abs(Math.sin(time * 9)) * 0.14 * who.talk + Math.sin(time * 1.4 + who.x) * 0.012;
        who.mesh.position.set(who.x, heightAt(who.x, who.z) - 0.04 + bob, who.z);
        who.mesh.rotation.set(0, who.facing, Math.sin(time * 1.1 + who.z) * 0.04 + angleDelta(who.facing, toward) * 0.1);
      }
    },
  };
}
