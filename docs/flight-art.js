(() => {
    const canvas = document.querySelector('[data-flight-canvas]');
    const poster = document.querySelector('[data-flight-fallback]');
    const context = canvas?.getContext('2d', { alpha: true });
    if (!context) return;

    const width = 960;
    const height = 640;
    const period = 19200;
    const posterTime = 1200;
    const turn = 2 * Math.PI;
    const center = [518, 332];
    const glideWind = [-146, 40];
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const model = {
        nose: [297, -153, 28],
        leftWing: [-337, -45, 34],
        spine: [-111, 25, 69],
        heel: [-174, 149, 17],
        notch: [-64, 79, -22],
        rightWing: [138, 92, -78],
    };
    const faces = [
        { corners: ['nose', 'notch', 'rightWing'], fold: 'notch', shade: [133, 155, 151], light: [232, 227, 205], fiber: .53 },
        { corners: ['nose', 'heel', 'notch'], fold: 'heel', shade: [64, 80, 76], light: [164, 153, 126], fiber: .46 },
        { corners: ['nose', 'spine', 'heel'], fold: 'spine', shade: [105, 97, 78], light: [220, 189, 143], fiber: .57 },
        { corners: ['nose', 'leftWing', 'spine'], fold: 'spine', shade: [181, 188, 174], light: [254, 243, 219], fiber: .61 },
    ];

    const clamp = (value, low = 0, high = 1) => Math.min(high, Math.max(low, value));
    const blend = (from, to, amount) => from + (to - from) * amount;
    const cycle = time => ((time % period) + period) % period;
    const ease = value => {
        const bounded = clamp(value);
        return bounded * bounded * (3 - 2 * bounded);
    };
    const rgba = (color, alpha = 1) => 'rgba(' + color.join(',') + ',' + alpha + ')';

    function layer(w, h) {
        const surface = document.createElement('canvas');
        surface.width = w;
        surface.height = h;
        return surface.getContext('2d');
    }

    function path(ctx, points, closed = false) {
        ctx.beginPath();
        ctx.moveTo(points[0][0], points[0][1]);
        for (const [x, y] of points.slice(1)) ctx.lineTo(x, y);
        if (closed) ctx.closePath();
    }

    function stroke(ctx, points, style, weight = 1) {
        path(ctx, points);
        ctx.strokeStyle = style;
        ctx.lineWidth = weight;
        ctx.stroke();
    }

    function wash(ctx, start, end, stops) {
        const gradient = ctx.createLinearGradient(start[0], start[1], end[0], end[1]);
        for (const [position, color] of stops) gradient.addColorStop(position, color);
        return gradient;
    }

    function haze(ctx, x, y, rx, ry, tilt, color, opacity) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(tilt);
        ctx.scale(rx, ry);
        const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
        gradient.addColorStop(0, rgba(color, opacity));
        gradient.addColorStop(.42, rgba(color, opacity * .44));
        gradient.addColorStop(1, rgba(color, 0));
        ctx.fillStyle = gradient;
        ctx.fillRect(-1, -1, 2, 2);
        ctx.restore();
    }

    // A fixed seed makes the matte, paper and reduced-motion frame reproducible.
    function grain(x, y, seed) {
        let value = Math.imul(x + seed, 374761393) ^ Math.imul(y + seed, 668265263);
        value = Math.imul(value ^ (value >>> 13), 1274126177);
        return ((value ^ (value >>> 16)) >>> 0) / 4294967295;
    }

    function noise(x, y, seed) {
        const left = Math.floor(x);
        const top = Math.floor(y);
        const across = ease(x - left);
        const down = ease(y - top);
        return blend(
            blend(grain(left, top, seed), grain(left + 1, top, seed), across),
            blend(grain(left, top + 1, seed), grain(left + 1, top + 1, seed), across),
            down,
        );
    }

    function cloudMatte(seed, near) {
        const ctx = layer(440, 294);
        const { width: w, height: h } = ctx.canvas;
        const shape = new Float32Array(w * h);
        const pixels = ctx.createImageData(w, h);
        for (let y = 0; y < h; y += 1) {
            for (let x = 0; x < w; x += 1) {
                const u = x / w;
                const v = y / h;
                const cloud = .61 * noise(u * 7 + 12, v * 6 + 4, seed)
                    + .25 * noise(u * 17 - 6, v * 15 + 2, seed + 3)
                    + .10 * noise(u * 39, v * 36, seed + 9)
                    + .04 * noise(u * 95, v * 92, seed + 21);
                const horizon = near ? .93 - u * .17 : .72 - u * .14;
                const band = ease(1 - Math.abs(v - horizon) / (near ? .27 : .36));
                const edge = ease(x / (w * .28)) * ease(y / 12) * ease((h - 1 - y) / 13);
                shape[y * w + x] = ease((cloud + band * .26 - (near ? .49 : .42)) / .32) * band * edge;
            }
        }
        for (let y = 1; y < h - 1; y += 1) {
            for (let x = 0; x < w; x += 1) {
                const offset = y * w + x;
                const density = shape[offset];
                const rim = clamp((shape[offset + w] - shape[offset - w]) * 6);
                const amber = ease((x / w - .62) / .35);
                const color = near
                    ? [17 + rim * 18, 46 + rim * 24, 54 + rim * 24]
                    : [49 + amber * 46 + rim * 85, 88 + amber * 6 + rim * 65, 95 - amber * 13 + rim * 57];
                const pixel = offset * 4;
                for (let channel = 0; channel < 3; channel += 1) pixels.data[pixel + channel] = color[channel];
                pixels.data[pixel + 3] = density * (near ? 116 : 128 + rim * 56);
            }
        }
        ctx.putImageData(pixels, 0, 0);
        return ctx.canvas;
    }

    function makeBackdrop() {
        const ctx = layer(width, height);
        haze(ctx, 829, 122, 466, 291, -.38, [199, 162, 109], .32);
        haze(ctx, 632, 275, 554, 226, -.38, [112, 151, 151], .22);
        haze(ctx, 704, 552, 590, 202, -.13, [14, 37, 46], .69);
        for (const [dx, dy, thickness, opacity] of [[-29, 18, 22, .08], [7, 0, 57, .10], [53, -22, 112, .072]]) {
            haze(ctx, 694 + dx, 207 + dy, 493, thickness, -.51, [231, 198, 151], opacity);
        }
        return ctx.canvas;
    }

    function makePlot() {
        const ctx = layer(width, height);
        ctx.save();
        ctx.translate(609, 397);
        ctx.rotate(-.31);
        ctx.scale(1, .62);
        for (const [r, start, end, opacity] of [[328, -.98, 2.74, .27], [316, .25, 2.42, .16], [246, .46, 2.35, .17]]) {
            ctx.beginPath();
            ctx.arc(0, 0, r, start, end);
            ctx.strokeStyle = rgba([181, 209, 198], opacity);
            ctx.lineWidth = 1;
            ctx.stroke();
        }
        for (let i = 0; i <= 32; i += 1) {
            const angle = .21 + i * .073;
            const inner = i % 5 === 0 ? 314 : 322;
            stroke(ctx, [
                [Math.cos(angle) * inner, Math.sin(angle) * inner],
                [Math.cos(angle) * 328, Math.sin(angle) * 328],
            ], rgba([174, 207, 195], i % 5 === 0 ? .40 : .24));
        }
        ctx.restore();

        ctx.setLineDash([3, 8]);
        ctx.beginPath();
        ctx.moveTo(178, 521);
        ctx.bezierCurveTo(389, 576, 688, 470, 854, 236);
        ctx.strokeStyle = 'rgba(239, 198, 128, .30)';
        ctx.lineWidth = 1.25;
        ctx.stroke();
        ctx.setLineDash([]);
        for (const [x, y] of [[197, 373], [326, 536], [810, 346], [866, 213]]) {
            stroke(ctx, [[x - 5, y], [x + 5, y]], 'rgba(182, 213, 202, .29)');
            stroke(ctx, [[x, y - 5], [x, y + 5]], 'rgba(182, 213, 202, .29)');
        }
        ctx.setLineDash([2, 7]);
        stroke(ctx, [[312, 536], [312, 454], [395, 454]], 'rgba(160, 196, 188, .22)');
        stroke(ctx, [[810, 347], [870, 347], [870, 248]], 'rgba(189, 210, 195, .20)');
        ctx.setLineDash([]);
        return ctx.canvas;
    }

    function makeFibers() {
        const ctx = layer(384, 256);
        const { width: w, height: h } = ctx.canvas;
        const pixels = ctx.createImageData(w, h);
        for (let y = 0; y < h; y += 1) {
            for (let x = 0; x < w; x += 1) {
                const value = grain(x, y, 19);
                const offset = (y * w + x) * 4;
                const tint = value < .52 ? 49 : 255;
                pixels.data[offset] = tint;
                pixels.data[offset + 1] = tint;
                pixels.data[offset + 2] = tint;
                pixels.data[offset + 3] = Math.pow(Math.abs(value - .5) * 2, 2) * 49;
            }
        }
        ctx.putImageData(pixels, 0, 0);
        for (let i = 0; i < 900; i += 1) {
            const x = grain(i, 13, 19) * w;
            const y = grain(i, 23, 19) * h;
            const length = 1.2 + grain(i, 33, 19) * 5.5;
            stroke(ctx, [[x, y], [x + length, y + length * (grain(i, 43, 19) - .3)]],
                i % 3 ? 'rgba(90,77,56,.19)' : 'rgba(255,255,245,.30)', .38);
        }
        return ctx.canvas;
    }

    const backdrop = makeBackdrop();
    const distantCloud = cloudMatte(41, false);
    const closerCloud = cloudMatte(92, true);
    const plot = makePlot();
    const fibers = makeFibers();
    const gusts = [
        { time: 2850, width: 2200, lift: 72, push: 44, y: 306, shear: .65 },
        { time: 7560, width: 1550, lift: -46, push: -16, y: 384, shear: -.72 },
        { time: 11570, width: 1820, lift: 62, push: 56, y: 386, shear: -.84 },
        { time: 16580, width: 1250, lift: 29, push: 20, y: 263, shear: .52 },
    ];
    const paperResponse = {
        drift: [3.6, .94],
        lift: [4, .91],
        dolly: [3, 1],
        pitch: [7.5, .78],
        yaw: [5.6, .88],
        bank: [6.7, .77],
        leftWing: [17, .60],
        rightWing: [19, .63],
    };
    const poseStep = 1000 / 120;

    function wind(x, y, time) {
        const phase = cycle(time) / period * turn;
        const eddy = .011 * x + .016 * y + 2 * phase;
        const cross = .019 * x - .010 * y + 3 * phase;
        // The two eddies rotate the flow coherently across the image, including between gusts.
        let vx = glideWind[0] + 13 * Math.cos(eddy) - 4 * Math.cos(cross);
        let vy = glideWind[1] - 9 * Math.cos(eddy) - 8 * Math.cos(cross);
        for (const gust of gusts) {
            const arrival = time - gust.time + (x - center[0]) * 4.6 + (gust.y - y) * 2.9;
            const distance = (cycle(arrival + period / 2) - period / 2) / gust.width;
            const span = (y - gust.y) / 245;
            const envelope = Math.max(0, 1 - distance * distance - span * span) ** 3;
            vx -= gust.push * envelope;
            vy -= gust.lift * envelope * (1 + span * gust.shear);
        }
        return [vx, vy];
    }

    function paperTargets(time, drift, lift) {
        const x = center[0] + drift;
        const y = center[1] + lift;
        const [vx, vy] = wind(x, y, time);
        const [leftX, leftY] = wind(x - 290, y - 43, time);
        const [rightX, rightY] = wind(x + 137, y + 79, time);
        const updraft = glideWind[1] - vy;
        return {
            drift: clamp((vx - glideWind[0]) * .72, -44, 24),
            lift: clamp(-updraft * 1.01, -72, 49),
            dolly: clamp((vx - glideWind[0]) * .54, -25, 20),
            pitch: clamp(-updraft * .0021, -.15, .13),
            yaw: clamp((rightX - leftX) * .0015, -.095, .095),
            bank: clamp((rightY - leftY) * .0030, -.168, .168),
            leftWing: clamp((vy - leftY) * .16 + (glideWind[1] - leftY) * .10, -10, 12),
            rightWing: clamp((vy - rightY) * .16 + (glideWind[1] - rightY) * .11, -12, 14),
        };
    }

    function makeFlightCycle() {
        const keys = Object.keys(paperResponse);
        const value = Object.fromEntries(keys.map(key => [key, 0]));
        const velocity = { ...value };
        const samples = [];
        const steps = Math.round(period / poseStep);
        const dt = poseStep / 1000;
        // Warm up for one complete cycle so the damped response already carries motion at the seam.
        for (let step = -steps; step < steps; step += 1) {
            if (step >= 0) samples.push({ ...value });
            const target = paperTargets(step * poseStep, value.drift, value.lift);
            for (const key of keys) {
                const [speed, damping] = paperResponse[key];
                const acceleration = speed ** 2 * (target[key] - value[key]) - 2 * damping * speed * velocity[key];
                velocity[key] += acceleration * dt;
                value[key] += velocity[key] * dt;
            }
        }
        return samples;
    }

    function advect(x, y, time, seconds, depth = 1) {
        const distance = seconds * depth;
        const [vx, vy] = wind(x, y, time);
        const [mx, my] = wind(x + vx * distance / 2, y + vy * distance / 2, time + seconds * 500);
        return [x + mx * distance, y + my * distance];
    }

    function makeAirTracks() {
        const tracks = Array.from({ length: 62 }, (_, i) => {
            const depth = grain(i, 0, 61);
            const foreground = i % 5 === 2;
            return {
                start: [615 + grain(i, 3, 61) * 430, 32 + grain(i, 4, 61) * 438],
                birth: i / 62 * period + grain(i, 1, 61) * 175,
                life: 3300 + grain(i, 2, 61) * 2300,
                pace: foreground ? 1.16 + depth * .29 : .68 + depth * .28,
                depth, ribbon: i % 4 === 0, foreground, opacity: .53,
            };
        });
        for (const gust of gusts) {
            // Two lit wisps enter on the leading shoulder of each travelling gust.
            tracks.push({
                start: [955, gust.y - 113], birth: gust.time - 2550, life: 3550, pace: 1.04,
                ribbon: true, foreground: false, opacity: .88,
            }, {
                start: [973, gust.y - 60], birth: gust.time - 2100, life: 3000, pace: 1.17,
                ribbon: true, foreground: true, opacity: .72,
            });
        }
        const step = 100;
        return tracks.map(track => {
            const points = [track.start];
            for (let age = 0; age < track.life; age += step) {
                points.push(advect(...points[points.length - 1], track.birth + age, step / 1000, track.pace));
            }
            return { ...track, step, points };
        });
    }

    const flightCycle = makeFlightCycle();
    const airTracks = makeAirTracks();

    function poseAt(time) {
        const sample = cycle(time) / period * flightCycle.length;
        const index = Math.floor(sample);
        const a = flightCycle[index];
        const b = flightCycle[(index + 1) % flightCycle.length];
        const response = key => blend(a[key], b[key], sample - index);
        const yaw = response('yaw');
        const pitch = response('pitch');
        const bank = response('bank');
        return {
            x: center[0] + response('drift'),
            y: center[1] + response('lift'),
            dolly: 1180 + response('dolly'),
            yaw: [Math.cos(yaw), Math.sin(yaw)],
            pitch: [Math.cos(pitch), Math.sin(pitch)],
            bank: [Math.cos(bank), Math.sin(bank)],
            leftWing: response('leftWing'),
            rightWing: response('rightWing'),
        };
    }

    function viewPoint(name, pose) {
        const [x, y, z] = model[name];
        const flex = name === 'leftWing' || name === 'rightWing' ? pose[name] : 0;
        return rotate([x, y - flex * .52, z + flex], pose);
    }

    function rotate([x, y, z], pose) {
        const [cy, sy] = pose.yaw;
        const [cp, sp] = pose.pitch;
        const [cb, sb] = pose.bank;
        const sideways = x * cy + z * sy;
        const yawDepth = -x * sy + z * cy;
        const vertical = y * cp - yawDepth * sp;
        return [
            sideways * cb - vertical * sb,
            sideways * sb + vertical * cb,
            y * sp + yawDepth * cp,
        ];
    }

    function project([x, y, depth], pose) {
        const scale = 1180 / (pose.dolly - depth);
        return [pose.x + x * scale, pose.y + y * scale];
    }

    function lightOn([a, b, c]) {
        const u = b.map((coordinate, i) => coordinate - a[i]);
        const v = c.map((coordinate, i) => coordinate - a[i]);
        const normal = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        const magnitude = Math.hypot(...normal);
        const sign = normal[2] < 0 ? -1 : 1;
        const key = (normal[0] * .53 - normal[1] * .57 + normal[2] * .63) * sign / magnitude;
        return clamp(.42 + key * .52);
    }

    function drawFace(face, view, screen) {
        const [a, b, c] = face.corners.map(corner => screen[corner]);
        const illumination = lightOn(face.corners.map(corner => view[corner]));
        const grade = (from, to, light) => from.map((value, i) => Math.round(blend(value, to[i], light)));
        const tip = screen.nose;
        const end = [(b[0] + c[0]) * .5, (b[1] + c[1]) * .5];
        path(context, [a, b, c], true);
        context.save();
        context.clip();
        context.fillStyle = wash(context, end, tip, [
            [0, rgba(grade(face.shade, face.light, illumination * .34))],
            [.58, rgba(grade(face.shade, face.light, illumination * .84))],
            [1, rgba(grade(face.shade, face.light, .95))],
        ]);
        context.fill();

        // Light falls off into each overlapping crease, along the face's own normal in the image.
        const fold = screen[face.fold];
        const free = fold === b ? c : b;
        const dx = fold[0] - a[0];
        const dy = fold[1] - a[1];
        const span = Math.hypot(dx, dy);
        const perpendicular = [-dy / span, dx / span];
        const distance = (free[0] - a[0]) * perpendicular[0] + (free[1] - a[1]) * perpendicular[1];
        const offset = clamp(Math.abs(distance) * .64, 12, 46) * Math.sign(distance);
        const crease = [(a[0] + fold[0]) * .5, (a[1] + fold[1]) * .5];
        const litSide = [crease[0] + perpendicular[0] * offset, crease[1] + perpendicular[1] * offset];
        context.fillStyle = wash(context, crease, litSide, [
            [0, 'rgba(31,42,39,.22)'], [.24, 'rgba(62,63,51,.10)'], [1, 'rgba(62,63,51,0)'],
        ]);
        context.fill();

        context.transform((b[0] - a[0]) / fibers.width, (b[1] - a[1]) / fibers.width,
            (c[0] - a[0]) / fibers.height, (c[1] - a[1]) / fibers.height, a[0], a[1]);
        context.globalAlpha = face.fiber;
        context.drawImage(fibers, 0, 0);
        context.restore();
    }

    function drawPaper(view, screen) {
        const sorted = faces.map(face => ({
            face,
            depth: face.corners.reduce((sum, corner) => sum + view[corner][2], 0) / 3,
        })).sort((a, b) => a.depth - b.depth);
        for (const { face } of sorted) drawFace(face, view, screen);

        const { nose, leftWing, spine, heel, notch, rightWing } = screen;
        const rim = wash(context, leftWing, nose, [
            [0, 'rgba(217,222,205,.15)'], [.52, 'rgba(237,225,194,.67)'], [1, 'rgba(255,239,197,.90)'],
        ]);
        stroke(context, [leftWing, nose, rightWing], rim, 1.3);
        stroke(context, [nose, spine, heel], 'rgba(47,57,52,.60)', 2);
        stroke(context, [nose, [spine[0] - .75, spine[1] - 1.25], [heel[0] - .48, heel[1] - .95]], rim, .95);
        stroke(context, [nose, notch, heel], 'rgba(244,216,169,.47)', 1);
        stroke(context, [leftWing, spine], 'rgba(104,126,114,.54)', .8);
        const hotFold = [blend(nose[0], spine[0], .30), blend(nose[1], spine[1], .30)];
        stroke(context, [nose, hotFold], wash(context, nose, hotFold, [
            [0, 'rgba(255,244,212,.80)'], [1, 'rgba(255,244,212,0)'],
        ]), 1.15);
    }

    function wake(anchor, samples, screen, curl, color) {
        const points = [screen[anchor], ...samples.map(({ age, time, pose }) => {
            const [x, y] = project(viewPoint(anchor, pose), pose);
            const [mx, my] = advect(x, y, time, age / 1000);
            return [mx, my + curl * (age / 1750) ** 2];
        })];
        const trail = wash(context, points[0], points[points.length - 1], [
            [0, rgba(color, .15)], [.21, rgba(color, .36)], [.63, rgba(color, .14)], [1, rgba(color, 0)],
        ]);
        stroke(context, points, trail, 1.25);
        const diffuse = wash(context, points[0], points[points.length - 1], [
            [0, rgba(color, .02)], [.28, rgba(color, .08)], [1, rgba(color, 0)],
        ]);
        stroke(context, points, diffuse, 5.2);
    }

    function airPoint(track, age) {
        const sample = Math.max(0, age) / track.step;
        const index = Math.floor(sample);
        const [x, y] = track.points[index];
        const [nx, ny] = track.points[index + 1];
        return [blend(x, nx, sample - index), blend(y, ny, sample - index)];
    }

    function drawAir(time, foreground) {
        for (const track of airTracks) {
            if (track.foreground !== foreground) continue;
            const age = cycle(time - track.birth);
            if (age >= track.life) continue;
            const [x, y] = airPoint(track, age);
            // Particles become legible inside the fixed light band, like smoke in a light sheet.
            const lit = ease((x - 155) / 330) * ease(1 - Math.abs(y - (432 - .26 * x)) / 245);
            const strength = ease(age / 620) * ease((track.life - age) / 970) * lit;
            if (strength < .014) continue;
            const color = foreground ? [239, 218, 172] : [179, 213, 202];
            if (track.ribbon) {
                const span = foreground ? 660 : 840;
                const points = Array.from({ length: 6 }, (_, i) => airPoint(track, age - i * span / 5));
                const tail = points[points.length - 1];
                const glow = strength * track.opacity;
                const filament = wash(context, points[0], tail, [
                    [0, rgba(color, 0)], [.20, rgba(color, glow * .53)],
                    [.49, rgba(color, glow * .27)], [1, rgba(color, 0)],
                ]);
                stroke(context, points, wash(context, points[0], tail, [
                    [0, rgba(color, 0)], [.31, rgba(color, glow * .09)], [1, rgba(color, 0)],
                ]), foreground ? 5.8 : 9);
                stroke(context, points, filament, foreground ? 1.26 : 1.65);
                continue;
            }
            if (foreground && track.depth > .67) {
                haze(context, x, y, 4 + track.depth * 7, 2 + track.depth * 3, -.24, color, strength * .29);
                continue;
            }
            context.fillStyle = rgba(color, strength * (.26 + track.depth * .35));
            const size = .72 + track.depth * 1.25;
            context.fillRect(x, y, size, size);
        }
    }

    let elapsed = posterTime;
    let frameId;
    let lastFrame;
    let lastPaint;
    let visible = true;

    function paint() {
        const time = motion.matches ? posterTime : elapsed;
        const pose = poseAt(time);
        const view = Object.fromEntries(Object.keys(model).map(name => [name, viewPoint(name, pose)]));
        const screen = Object.fromEntries(Object.entries(view).map(([name, point]) => [name, project(point, pose)]));
        const wakeSamples = Array.from({ length: 22 }, (_, i) => {
            const age = (i + 1) / 22 * 1750;
            const emission = time - age;
            return { age, time: emission, pose: poseAt(emission) };
        });
        context.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
        context.clearRect(0, 0, width, height);
        context.drawImage(backdrop, 0, 0);
        context.drawImage(distantCloud, -18 + (pose.x - center[0]) * .10, -7 + (pose.y - center[1]) * .06, width + 42, height + 13);
        context.drawImage(plot, 0, 0);
        context.drawImage(closerCloud, -27 + (pose.x - center[0]) * .17, 22 + (pose.y - center[1]) * .14, width + 46, height);
        drawAir(time, false);
        wake('leftWing', wakeSamples, screen, -13, [184, 219, 212]);
        wake('heel', wakeSamples, screen, 2, [231, 194, 135]);
        wake('rightWing', wakeSamples, screen, 15, [162, 206, 199]);
        drawPaper(view, screen);
        drawAir(time, true);
    }

    function resize() {
        const nextWidth = Math.round(Math.min(1600, (canvas.getBoundingClientRect().width || width)
            * Math.min(window.devicePixelRatio || 1, 2)));
        if (canvas.width !== nextWidth) {
            canvas.width = nextWidth;
            canvas.height = Math.round(nextWidth * height / width);
        }
        paint();
    }

    function frame(now) {
        if (lastFrame !== undefined) elapsed += Math.min(65, now - lastFrame);
        lastFrame = now;
        if (lastPaint === undefined || now - lastPaint >= 1000 / 60 - 1) {
            paint();
            lastPaint = now;
        }
        frameId = window.requestAnimationFrame(frame);
    }

    function sync() {
        if (visible && !document.hidden && !motion.matches) {
            if (frameId === undefined) frameId = window.requestAnimationFrame(frame);
            return;
        }
        if (frameId !== undefined) window.cancelAnimationFrame(frameId);
        frameId = lastFrame = lastPaint = undefined;
        if (motion.matches) paint();
    }

    canvas.hidden = false;
    if (poster) poster.hidden = true;
    resize();
    if ('ResizeObserver' in window) new ResizeObserver(resize).observe(canvas);
    else window.addEventListener('resize', resize);
    if ('IntersectionObserver' in window) {
        new IntersectionObserver(([entry]) => {
            visible = entry.isIntersecting;
            sync();
        }).observe(canvas);
    }
    motion.addEventListener('change', sync);
    document.addEventListener('visibilitychange', sync);
    sync();
})();
