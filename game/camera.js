// Camera direction and harbour hero composition; all objects remain world geometry.
import { Renderer } from './render.js';

export class HarbourView extends Renderer {
  cameraFor(state) {
    const camera = super.cameraFor(state);
    const player = state.player;
    const p = state.track.at(player.distance, player.lane);
    camera.horizon = 360;

    if (state.countdown > 0) {
      // The high start camera sees every slot instead of the back of one helmet.
      camera.x = p.x - camera.tx * 52;
      camera.z = p.z - camera.tz * 52;
      camera.y = p.y + 65;
      camera.pitch = .48;
      camera.focal = 660;
      camera.horizon = 330;
    }

    if (state.finished) {
      // Offset the lens, leaving a clear strip of track beside the landing report.
      const rightX = camera.tz;
      const rightZ = -camera.tx;
      camera.x = p.x - camera.tx * 30 - rightX * 14;
      camera.z = p.z - camera.tz * 30 - rightZ * 14;
      camera.y = p.y + 14;
      camera.pitch = .13;
      camera.horizon = 350;
      camera.focal = 625;
    }
    return camera;
  }

  warehouse(p, angle, index) {
    // Every warehouse sits on its own masonry landing, with timber piles below.
    this.box({ ...p, y: p.y - 2 }, 29, 2, 26, '#b3a57e', angle);
    for (const side of [-1, 1]) {
      this.box({ x: p.x + side * 10, y: -5, z: p.z }, 1.5, 5, 1.5, '#5b6f64');
    }
    super.warehouse(p, angle, index);
  }

  crane(p, angle) {
    this.box({ ...p, y: p.y - 2 }, 14, 2, 15, '#a9a17e', angle);
    super.crane(p, angle);
  }

  kart(state, kart) {
    super.kart(state, kart);
    if (kart.speed < 2) return;
    const p = state.track.at(kart.distance - 3.2, kart.lane + 1.3);
    for (let i = 0; i < 3; i++) {
      const age = (this.clock * 2.5 + i * .33 + kart.id * .1) % 1;
      this.billboardParticle({
        x: p.x - p.tx * age * 3,
        y: p.y + 1 + age * .8,
        z: p.z - p.tz * age * 3
      }, .12 + age * .22, '#bac6b1');
    }
  }

  scenery(state) {
    super.scenery(state);
    if (state.countdown > 0 || state.finished) return;
    // A beacon on the inside of Gullwing remains readable below the top HUD.
    // Its position is circuit-relative, so it can be driven past and revisited.
    const track = state.track;
    const distance = track.length * .38 + 175;
    const p = track.at(distance, -26);
    const relative = ((distance - state.player.distance) % track.length + track.length) % track.length;
    if (relative > 360) return;
    this.lighthouse(p, .6);
    const sign = track.at(distance - 18, -24);
    this.label({ ...sign, y: sign.y + 4 }, 'GULLWING / KEEP THE WEIGHT', {
      size: 16,
      color: '#f5e7bc',
      bg: '#173b49'
    });
  }

  draw(state, clock) {
    super.draw(state, clock);
    const visibility = state.weather.visibility;
    if (visibility >= 1) return;
    // Mist is a depth-inspired veil, thick at the horizon and clear at the kart.
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.canvas.width / 1280, this.canvas.height / 800);
    const fog = ctx.createLinearGradient(0, 150, 0, 640);
    fog.addColorStop(0, `rgba(205,222,209,${(1 - visibility) * .8})`);
    fog.addColorStop(.35, `rgba(205,222,209,${(1 - visibility) * .65})`);
    fog.addColorStop(1, 'rgba(205,222,209,0)');
    ctx.fillStyle = fog;
    ctx.fillRect(0, 120, 1280, 530);
    ctx.restore();
  }
}

// Projection-handedness check shared with the browser verification script.
export function screenRightOf(tangent, delta) {
  return delta.x * tangent.tz - delta.z * tangent.tx;
}
