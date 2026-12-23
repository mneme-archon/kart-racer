// Low harbour lenses; the C-key cockpit and chart cameras remain independent.
import { Renderer } from './render.js';

export class HarbourView extends Renderer {
  cameraFor(state) {
    const camera = super.cameraFor(state);
    const p = state.track.at(state.player.distance, state.player.lane);
    if (state.countdown > 0) {
      // Look up the entire two-column grid, keeping the last row above the HUD.
      const tail = Math.min(...state.karts.map(k => k.distance));
      const rear = state.track.at(tail - 20, 0);
      const target = state.track.at(4, 0);
      const length = Math.hypot(target.x - rear.x, target.z - rear.z);
      camera.x = rear.x;
      camera.z = rear.z;
      camera.y = rear.y + 9.4;
      camera.tx = (target.x - rear.x) / length;
      camera.tz = (target.z - rear.z) / length;
      camera.pitch = .09;
      camera.focal = 780;
      camera.horizon = 300;
    }
    if (state.finished) {
      camera.x = p.x - camera.tx * 23 - camera.tz * 10;
      camera.z = p.z - camera.tz * 23 + camera.tx * 10;
      camera.y = p.y + 8;
      camera.pitch = .10;
      camera.horizon = 330;
      camera.focal = 740;
    }
    return camera;
  }

  road(state) {
    this.roadPass = true;
    super.road(state);
    this.roadPass = false;
  }

  polygon(points, fill, stroke, line) {
    const before = this.faces.length;
    super.polygon(points, fill, stroke, line);
    // Near-plane-clipped paving can span the lens. Its average depth must not
    // paint over wheels: sort the flat ground as a separate background layer.
    if (!this.roadPass || this.faces.length === before) return;
    const heights = points.map(p => p.y || 0);
    if (Math.max(...heights) < 1.4 && Math.max(...heights) - Math.min(...heights) < .5) {
      this.faces[this.faces.length - 1].depth += 10000;
    }
  }

  warehouse(p, angle, index) {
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
      }, .06 + age * .10, '#bac6b1');
    }
  }

  scenery(state) {
    super.scenery(state);
    if (state.countdown > 0 || state.finished) return;
    const track = state.track;
    const distance = track.length * .38 + 175;
    const relative = ((distance - state.player.distance) % track.length + track.length) % track.length;
    if (relative > 360) return;
    this.lighthouse(track.at(distance, -39), .65);
    const sign = track.at(distance - 18, -24);
    this.label({ ...sign, y: sign.y + 4 }, 'GULLWING / KEEP THE WEIGHT', {
      size: 16, color: '#f5e7bc', bg: '#173b49'
    });
  }

  draw(state, clock) {
    super.draw(state, clock);
    const visibility = state.weather.visibility;
    if (visibility >= 1) return;
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.canvas.width / 1280, this.canvas.height / 800);
    const fog = ctx.createLinearGradient(0, 150, 0, 640);
    fog.addColorStop(0, `rgba(205,222,209,${(1 - visibility) * .65})`);
    fog.addColorStop(.35, `rgba(205,222,209,${(1 - visibility) * .45})`);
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
