(() => {
    const canvas = document.querySelector('[data-flight-canvas]');
    const fallback = document.querySelector('[data-flight-fallback]');
    if (!canvas || typeof canvas.getContext !== 'function') return;

    const context = canvas.getContext('2d');
    const plate = document.createElement('canvas');
    const ink = plate.getContext('2d');
    const plane = document.createElement('canvas');
    const paper = plane.getContext('2d');
    if (!context || !ink || !paper) return;

    const width = 820;
    const height = 620;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const route = [
        [[36, 430], [112, 539], [326, 557], [487, 477]],
        [[487, 477], [627, 413], [655, 239], [751, 174]],
        [[751, 174], [772, 159], [801, 151], [823, 138]],
    ];
    const nose = [709, 124];
    const leftWing = [107, 229];
    const spine = [352, 300];
    const heel = [283, 465];
    const notch = [399, 364];
    const rightWing = [557, 394];
    const silhouette = [leftWing, nose, rightWing, notch, heel, spine];
    const pivot = [416, 282];
    const fullTurn = Math.PI * 2;
    const flightCycle = 14600;

    function line(ctx, points, color, weight = 1) {
        ctx.beginPath();
        ctx.moveTo(...points[0]);
        for (const point of points.slice(1)) ctx.lineTo(...point);
        ctx.strokeStyle = color;
        ctx.lineWidth = weight;
        ctx.stroke();
    }

    function arc(x, y, radius, start, end, color) {
        ink.beginPath();
        ink.arc(x, y, radius, start, end);
        ink.strokeStyle = color;
        ink.lineWidth = 1;
        ink.stroke();
    }

    function cross(x, y, radius = 5, color = 'rgba(142, 189, 183, .45)') {
        line(ink, [[x - radius, y], [x + radius, y]], color);
        line(ink, [[x, y - radius], [x, y + radius]], color);
    }

    function colorWash(ctx, from, to, stops) {
        const wash = ctx.createLinearGradient(...from, ...to);
        stops.forEach(([position, color]) => wash.addColorStop(position, color));
        return wash;
    }

    function atmosphere(x, y, radiusX, radiusY, rotation, stops) {
        ink.save();
        ink.translate(x, y);
        ink.rotate(rotation);
        ink.scale(radiusX, radiusY);
        const wash = ink.createRadialGradient(0, 0, 0, 0, 0, 1);
        for (const [position, color] of stops) wash.addColorStop(position, color);
        ink.fillStyle = wash;
        ink.fillRect(-1, -1, 2, 2);
        ink.restore();
    }

    function fadeBackdrop() {
        ink.save();
        ink.globalCompositeOperation = 'destination-in';
        for (const [end, start, finish] of [[[width, 0], .17, .91], [[0, height], .14, .90]]) {
            ink.fillStyle = colorWash(ink, [0, 0], end, [
                [0, '#fff0'], [start, '#fff'], [finish, '#fff'], [1, '#fff0'],
            ]);
            ink.fillRect(0, 0, width, height);
        }
        ink.restore();
    }

    function dust(ctx, count, seed, color, opacity) {
        let state = seed;
        ctx.fillStyle = color;
        for (let index = 0; index < count; index += 1) {
            state = (state * 48271) % 2147483647;
            const x = (state / 2147483647) * width;
            state = (state * 48271) % 2147483647;
            const y = (state / 2147483647) * height;
            const size = index % 11 === 0 ? 1.6 : .85;
            ctx.globalAlpha = index % 9 === 0 ? opacity : opacity * .38;
            ctx.fillRect(x, y, size, size);
        }
        ctx.globalAlpha = 1;
    }

    function polygon(ctx, points) {
        ctx.beginPath();
        ctx.moveTo(...points[0]);
        for (const point of points.slice(1)) ctx.lineTo(...point);
        ctx.closePath();
    }

    function facet(points, fill, hatching, spacing, run) {
        polygon(paper, points);
        paper.fillStyle = fill;
        paper.fill();

        paper.save();
        paper.clip();
        for (let x = 95, index = 0; x < 880; x += spacing, index += 1) {
            const wander = Math.sin(index * 2.38) * 1.6;
            paper.globalAlpha = .66 + Math.sin(index * 1.19) * .29;
            line(paper, [[x, 90], [x + run + wander, 490]], hatching, index % 7 === 0 ? .88 : .62);
        }
        paper.restore();
        line(paper, [...points, points[0]], 'rgba(37, 42, 39, .7)', 1.15);
    }

    function drawPlate() {
        atmosphere(496, 348, 394, 221, -.34, [
            [0, 'rgba(113, 170, 156, .24)'], [.52, 'rgba(59, 128, 124, .12)'], [1, 'rgba(59, 128, 124, 0)'],
        ]);
        atmosphere(663, 125, 287, 170, -.47, [
            [0, 'rgba(224, 192, 131, .13)'], [.36, 'rgba(165, 178, 137, .095)'], [1, 'rgba(148, 171, 134, 0)'],
        ]);
        atmosphere(390, 393, 284, 106, -.17, [
            [0, 'rgba(5, 23, 30, .36)'], [.55, 'rgba(8, 28, 36, .16)'], [1, 'rgba(8, 28, 36, 0)'],
        ]);
        dust(ink, 3700, 193, '#b7d2c5', .24);

        // Partial compass marks follow the flight path and leave the edges open.
        arc(499, 293, 201, -.86, 2.67, 'rgba(131, 177, 171, .35)');
        arc(499, 293, 211, -.44, 1.34, 'rgba(131, 177, 171, .17)');
        arc(499, 293, 149, 1.47, 3.65, 'rgba(131, 177, 171, .18)');
        arc(499, 293, 245, -.88, -.52, 'rgba(182, 192, 157, .22)');
        for (let angle = 7; angle <= 157; angle += 5) {
            const theta = angle * Math.PI / 180;
            const outer = angle % 15 === 7 ? 214 : 208;
            const point = radius => [499 + Math.cos(theta) * radius, 293 + Math.sin(theta) * radius];
            line(ink, [point(202), point(outer)], 'rgba(159, 199, 191, .43)');
        }

        // Measured lines project from the folds rather than from fake readings.
        cross(167, 158, 5, 'rgba(158, 197, 184, .3)');
        cross(694, 466, 4, 'rgba(158, 197, 184, .27)');
        ink.setLineDash([2, 6]);
        line(ink, [[129, 230], [129, 496], [274, 496]], 'rgba(163, 199, 192, .48)');
        line(ink, [[287, 463], [722, 463], [722, 123]], 'rgba(163, 199, 192, .38)');
        ink.setLineDash([]);
        cross(129, 496, 4);
        cross(722, 463, 4);

        ink.beginPath();
        ink.moveTo(...route[0][0]);
        for (const [, controlA, controlB, end] of route) {
            ink.bezierCurveTo(...controlA, ...controlB, ...end);
        }
        ink.lineWidth = 1;
        ink.strokeStyle = 'rgba(234, 184, 110, .53)';
        ink.setLineDash([5, 7]);
        ink.stroke();
        ink.setLineDash([]);
        arc(nose[0], nose[1], 14, -.88, .72, 'rgba(239, 205, 145, .38)');
        cross(742, 122, 5, 'rgba(239, 205, 145, .47)');
        fadeBackdrop();
    }

    function drawPlane() {
        const upper = colorWash(paper, leftWing, nose, [[0, '#cfa86e'], [.33, '#ebd6ae'], [.78, '#fff1d3'], [1, '#f6c98d']]);
        const fold = colorWash(paper, [270, 430], [590, 194], [[0, '#6c6450'], [.48, '#9f744a'], [1, '#c99c68']]);
        const keel = colorWash(paper, [282, 465], [588, 225], [[0, '#b78653'], [.53, '#6a513c'], [1, '#624d3d']]);
        const wing = colorWash(paper, [406, 347], [647, 214], [[0, '#b89266'], [.42, '#ead0a2'], [.72, '#f0dcb6'], [1, '#fff0ca']]);

        facet([leftWing, nose, spine], upper, 'rgba(100, 74, 49, .23)', 6, -270);
        facet([nose, spine, heel], fold, 'rgba(62, 49, 36, .38)', 5, -146);
        facet([nose, heel, notch], keel, 'rgba(39, 35, 29, .55)', 5, -351);
        facet([nose, notch, rightWing], wing, 'rgba(97, 76, 47, .24)', 7, -213);

        paper.save();
        polygon(paper, silhouette);
        paper.clip();
        dust(paper, 10000, 932, '#fff4dd', .26);
        dust(paper, 4000, 341, '#3b3028', .14);
        paper.restore();

        const leadingEdge = colorWash(paper, leftWing, nose, [[0, '#e6c58f'], [.68, '#fff4d6'], [1, '#ffe6b9']]);
        line(paper, [leftWing, nose, rightWing], leadingEdge, 1.65);
        line(paper, [spine, nose], 'rgba(255, 242, 207, .8)', 1.4);
        line(paper, [nose, notch], 'rgba(251, 222, 171, .63)', 1.15);
        line(paper, [spine, heel, notch], 'rgba(231, 170, 91, .65)', 1.2);
        line(paper, [[154, 232], [350, 286], [663, 142]], 'rgba(113, 78, 45, .31)', .85);
        line(paper, [[440, 366], [542, 379], [687, 148]], 'rgba(104, 72, 42, .35)', .9);
    }

    function flightPose(time) {
        const phase = time / flightCycle * fullTurn;
        const bank = -.064 * Math.sin(phase + .6) + .031 * Math.sin(2 * phase + .32);
        return {
            phase,
            x: 59 * Math.sin(phase) + 12 * Math.sin(2 * phase + .35),
            y: -38 * Math.sin(phase + .21) + 13 * Math.sin(2 * phase - .6),
            cos: Math.cos(bank),
            sin: Math.sin(bank),
            pitch: .98 + .09 * Math.cos(phase - .45),
            shear: .064 * Math.sin(phase - .9),
        };
    }

    function flightPoint([x, y], pose) {
        const dx = x - pivot[0] + (y - pivot[1]) * pose.shear;
        const dy = (y - pivot[1]) * pose.pitch;
        return [
            pivot[0] + pose.x + dx * pose.cos - dy * pose.sin,
            pivot[1] + pose.y + dx * pose.sin + dy * pose.cos,
        ];
    }

    function wake(anchor, length, fall, color, pose) {
        const points = [flightPoint(anchor, pose)];
        for (let step = 1; step <= 16; step += 1) {
            const age = step / 16;
            const [x, y] = flightPoint(anchor, flightPose(elapsed - age * 1700));
            points.push([
                x - length * age,
                y + fall * age + 5 * age * Math.sin(pose.phase - 6 * age),
            ]);
        }
        const trail = colorWash(context, points[0], points[points.length - 1], [
            [0, `rgba(${color}, .09)`], [.25, `rgba(${color}, .46)`], [1, `rgba(${color}, 0)`],
        ]);
        line(context, points, trail, 1.45);
    }

    function movingPlane(pose) {
        context.save();
        context.translate(pivot[0] + pose.x, pivot[1] + pose.y);
        context.transform(pose.cos, pose.sin, -pose.sin, pose.cos, 0, 0);
        context.transform(1, 0, pose.shear, pose.pitch, -pivot[0], -pivot[1]);
        context.drawImage(plane, 0, 0, width, height);

        // A soft band of light travels across the paper as the angle changes.
        const highlight = 415 + 210 * Math.sin(pose.phase - .4);
        polygon(context, silhouette);
        context.clip();
        context.fillStyle = colorWash(context, [highlight - 112, 212], [highlight + 112, 354], [
            [0, '#fff6d700'], [.5, '#fff6d727'], [1, '#fff6d700'],
        ]);
        context.fillRect(100, 100, 620, 370);
        context.restore();
    }

    let elapsed = 1880;
    let previousFrame;
    let previousPaint;
    let frameId;
    let inView = true;

    function paint() {
        context.setTransform(1, 0, 0, 1, 0, 0);
        context.clearRect(0, 0, canvas.width, canvas.height);
        context.drawImage(plate, 0, 0);
        context.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
        if (reducedMotion.matches) {
            context.drawImage(plane, 0, 0, width, height);
            return;
        }
        const pose = flightPose(elapsed);
        wake([169, 239], 215, 22, '226, 186, 119', pose);
        wake(heel, 251, 24, '146, 195, 183', pose);
        movingPlane(pose);
    }

    function resize() {
        const ratio = Math.min(window.devicePixelRatio || 1, 2);
        const nextWidth = Math.round((canvas.getBoundingClientRect().width || width) * ratio);
        const nextHeight = Math.round(nextWidth * height / width);
        if (canvas.width !== nextWidth || canvas.height !== nextHeight || plate.width !== nextWidth) {
            canvas.width = plate.width = nextWidth;
            canvas.height = plate.height = nextHeight;
            plane.width = nextWidth;
            plane.height = nextHeight;
            ink.setTransform(nextWidth / width, 0, 0, nextHeight / height, 0, 0);
            paper.setTransform(nextWidth / width, 0, 0, nextHeight / height, 0, 0);
            drawPlate();
            drawPlane();
        }
        paint();
    }

    function animate(now) {
        if (previousFrame !== undefined) elapsed += Math.min(60, now - previousFrame);
        previousFrame = now;
        if (previousPaint === undefined || now - previousPaint >= 1000 / 48) {
            paint();
            previousPaint = now;
        }
        frameId = window.requestAnimationFrame(animate);
    }

    function syncMotion() {
        if (!reducedMotion.matches && inView && !document.hidden) {
            if (frameId === undefined) frameId = window.requestAnimationFrame(animate);
        } else {
            if (frameId !== undefined) window.cancelAnimationFrame(frameId);
            frameId = previousFrame = previousPaint = undefined;
            paint();
        }
    }

    canvas.hidden = false;
    if (fallback) fallback.hidden = true;
    resize();
    if ('ResizeObserver' in window) new ResizeObserver(resize).observe(canvas);
    else window.addEventListener('resize', resize);
    if ('IntersectionObserver' in window) {
        const observer = new IntersectionObserver(([entry]) => {
            inView = entry.isIntersecting;
            syncMotion();
        });
        observer.observe(canvas);
    }
    reducedMotion.addEventListener('change', syncMotion);
    document.addEventListener('visibilitychange', syncMotion);
    syncMotion();
})();
