(() => {
    const canvas = document.querySelector('[data-flight-canvas]');
    const fallback = document.querySelector('[data-flight-fallback]');
    const motionButton = document.querySelector('[data-flight-motion]');
    if (!canvas || typeof canvas.getContext !== 'function') return;

    const context = canvas.getContext('2d');
    const plate = document.createElement('canvas');
    const ink = plate.getContext('2d');
    if (!context || !ink) return;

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

    function colorWash(from, to, stops) {
        const wash = ink.createLinearGradient(...from, ...to);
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
            ink.fillStyle = colorWash([0, 0], end, [
                [0, '#fff0'], [start, '#fff'], [finish, '#fff'], [1, '#fff0'],
            ]);
            ink.fillRect(0, 0, width, height);
        }
        ink.restore();
    }

    function dust(count, seed, color, opacity) {
        let state = seed;
        ink.fillStyle = color;
        for (let index = 0; index < count; index += 1) {
            state = (state * 48271) % 2147483647;
            const x = (state / 2147483647) * width;
            state = (state * 48271) % 2147483647;
            const y = (state / 2147483647) * height;
            const size = index % 11 === 0 ? 1.6 : .85;
            ink.globalAlpha = index % 9 === 0 ? opacity : opacity * .38;
            ink.fillRect(x, y, size, size);
        }
        ink.globalAlpha = 1;
    }

    function polygon(points) {
        ink.beginPath();
        ink.moveTo(...points[0]);
        for (const point of points.slice(1)) ink.lineTo(...point);
        ink.closePath();
    }

    function facet(points, fill, hatching, spacing, run) {
        polygon(points);
        ink.fillStyle = fill;
        ink.fill();

        ink.save();
        ink.clip();
        for (let x = 95, index = 0; x < 880; x += spacing, index += 1) {
            const wander = Math.sin(index * 2.38) * 1.6;
            ink.globalAlpha = .66 + Math.sin(index * 1.19) * .29;
            line(ink, [[x, 90], [x + run + wander, 490]], hatching, index % 7 === 0 ? .88 : .62);
        }
        ink.restore();
        line(ink, [...points, points[0]], 'rgba(37, 42, 39, .7)', 1.15);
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
        dust(3700, 193, '#b7d2c5', .24);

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
        fadeBackdrop();

        const upper = colorWash(leftWing, nose, [[0, '#cfa86e'], [.33, '#ebd6ae'], [.78, '#fff1d3'], [1, '#f6c98d']]);
        const fold = colorWash([270, 430], [590, 194], [[0, '#6c6450'], [.48, '#9f744a'], [1, '#c99c68']]);
        const keel = colorWash([282, 465], [588, 225], [[0, '#b78653'], [.53, '#6a513c'], [1, '#624d3d']]);
        const wing = colorWash([406, 347], [647, 214], [[0, '#b89266'], [.42, '#ead0a2'], [.72, '#f0dcb6'], [1, '#fff0ca']]);

        facet([leftWing, nose, spine], upper, 'rgba(100, 74, 49, .23)', 6, -270);
        facet([nose, spine, heel], fold, 'rgba(62, 49, 36, .38)', 5, -146);
        facet([nose, heel, notch], keel, 'rgba(39, 35, 29, .55)', 5, -351);
        facet([nose, notch, rightWing], wing, 'rgba(97, 76, 47, .24)', 7, -213);

        ink.save();
        polygon([leftWing, nose, rightWing, notch, heel, spine]);
        ink.clip();
        dust(10000, 932, '#fff4dd', .26);
        dust(4000, 341, '#3b3028', .14);
        ink.restore();

        const leadingEdge = colorWash(leftWing, nose, [[0, '#e6c58f'], [.68, '#fff4d6'], [1, '#ffe6b9']]);
        line(ink, [leftWing, nose, rightWing], leadingEdge, 1.65);
        line(ink, [spine, nose], 'rgba(255, 242, 207, .8)', 1.4);
        line(ink, [nose, notch], 'rgba(251, 222, 171, .63)', 1.15);
        line(ink, [spine, heel, notch], 'rgba(231, 170, 91, .65)', 1.2);
        line(ink, [[154, 232], [350, 286], [663, 142]], 'rgba(113, 78, 45, .31)', .85);
        line(ink, [[440, 366], [542, 379], [687, 148]], 'rgba(104, 72, 42, .35)', .9);

        arc(nose[0], nose[1], 14, -.88, .72, 'rgba(239, 205, 145, .67)');
        cross(742, 122, 5, 'rgba(239, 205, 145, .58)');
    }

    function routePoint(progress) {
        const times = [0, .43, .87, 1];
        const index = progress < times[1] ? 0 : progress < times[2] ? 1 : 2;
        const t = (progress - times[index]) / (times[index + 1] - times[index]);
        const [start, a, b, end] = route[index];
        const reverse = 1 - t;
        return start.map((coordinate, axis) => reverse ** 3 * coordinate
            + 3 * reverse ** 2 * t * a[axis] + 3 * reverse * t ** 2 * b[axis]
            + t ** 3 * end[axis]);
    }

    let elapsed = 1880;
    let previousFrame;
    let previousPaint;
    let frameId;
    let inView = true;
    let paused = false;

    function paint() {
        context.setTransform(1, 0, 0, 1, 0, 0);
        context.clearRect(0, 0, canvas.width, canvas.height);
        context.drawImage(plate, 0, 0);
        context.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
        const position = reducedMotion.matches ? .58 : (elapsed % 11500) / 11500;
        const [x, y] = routePoint(position);
        context.beginPath();
        context.arc(x, y, 5.2, 0, 2 * Math.PI);
        context.strokeStyle = 'rgba(244, 194, 120, .52)';
        context.lineWidth = 1;
        context.stroke();
        context.beginPath();
        context.arc(x, y, 2.35, 0, 2 * Math.PI);
        context.fillStyle = '#f3c77f';
        context.fill();
    }

    function resize() {
        const ratio = Math.min(window.devicePixelRatio || 1, 2);
        const nextWidth = Math.round((canvas.getBoundingClientRect().width || width) * ratio);
        const nextHeight = Math.round(nextWidth * height / width);
        if (canvas.width !== nextWidth || canvas.height !== nextHeight || plate.width !== nextWidth) {
            canvas.width = plate.width = nextWidth;
            canvas.height = plate.height = nextHeight;
            ink.setTransform(nextWidth / width, 0, 0, nextHeight / height, 0, 0);
            drawPlate();
        }
        paint();
    }

    function animate(now) {
        if (previousFrame !== undefined) elapsed += Math.min(60, now - previousFrame);
        previousFrame = now;
        if (previousPaint === undefined || now - previousPaint >= 30) {
            paint();
            previousPaint = now;
        }
        frameId = window.requestAnimationFrame(animate);
    }

    function syncMotion() {
        const supported = Boolean(motionButton && !reducedMotion.matches);
        if (motionButton) {
            motionButton.hidden = !supported;
            motionButton.textContent = paused ? 'Play flight animation' : 'Pause flight animation';
        }
        if (supported && !paused && inView && !document.hidden) {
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
    if (motionButton) {
        motionButton.addEventListener('click', () => {
            paused = !paused;
            syncMotion();
        });
    }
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
