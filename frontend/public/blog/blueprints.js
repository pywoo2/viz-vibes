/* Blueprint linework for viz-vibes blog posts (dark themes).
   window.vvBlueprints.mount({ clip, layer, scroller, content }) -> cleanup()
   clip: positioned, overflow-hidden box behind the post; layer: absolutely positioned child of clip;
   scroller: the element that scrolls; content: the text column to keep clear. */
(function () {
  var C = {};
  function seeded(seed) { return function () { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }
    /* ---------- drawing primitives ---------- */
    function P(cx) {
      var o = {};
      o.ln = function (x1, y1, x2, y2) { cx.beginPath(); cx.moveTo(x1, y1); cx.lineTo(x2, y2); cx.stroke(); };
      o.rect = function (x, y, w, h) { cx.strokeRect(x, y, w, h); };
      o.circ = function (x, y, r) { cx.beginPath(); cx.arc(x, y, r, 0, Math.PI * 2); cx.stroke(); };
      o.arc = function (x, y, r, a0, a1) { cx.beginPath(); cx.arc(x, y, r, a0, a1); cx.stroke(); };
      o.poly = function (pts, close) { cx.beginPath(); pts.forEach(function (p, i) { i ? cx.lineTo(p[0], p[1]) : cx.moveTo(p[0], p[1]); }); if (close) cx.closePath(); cx.stroke(); };
      o.dash = function (pat) { cx.setLineDash(pat || []); };
      o.lw = function (w) { cx.lineWidth = w; };
      o.col = function (c) { cx.strokeStyle = c; cx.fillStyle = c; };
      o.txt = function (t, x, y, size, rot) { cx.save(); cx.font = (size || 8) + 'px "IBM Plex Mono", ui-monospace, monospace'; cx.translate(x, y); if (rot) cx.rotate(rot); cx.fillText(t, 0, 0); cx.restore(); };
      o.hatch = function (clipFn, gap, ang, x, y, w, h) {
        cx.save(); cx.beginPath(); clipFn(); cx.clip('evenodd'); var lw = cx.lineWidth; cx.lineWidth = .35;
        var d = Math.max(w, h) * 1.5, c = Math.cos(ang || Math.PI / 4), s = Math.sin(ang || Math.PI / 4), mx = x + w / 2, my = y + h / 2;
        for (var k = -d; k < d; k += gap) { cx.beginPath(); cx.moveTo(mx + k * s - d * c, my - k * c - d * s); cx.lineTo(mx + k * s + d * c, my - k * c + d * s); cx.stroke(); }
        cx.lineWidth = lw; cx.restore();
      };
      o.dim = function (x1, y1, x2, y2, label, off) {
        off = off || 0; var a = Math.atan2(y2 - y1, x2 - x1), nx = -Math.sin(a), ny = Math.cos(a);
        var X1 = x1 + nx * off, Y1 = y1 + ny * off, X2 = x2 + nx * off, Y2 = y2 + ny * off, lw = cx.lineWidth; cx.lineWidth = .5;
        o.ln(x1 + nx * (off > 0 ? 3 : -3), y1 + ny * (off > 0 ? 3 : -3), X1 + nx * (off >= 0 ? 4 : -4), Y1 + ny * (off >= 0 ? 4 : -4));
        o.ln(x2 + nx * (off > 0 ? 3 : -3), y2 + ny * (off > 0 ? 3 : -3), X2 + nx * (off >= 0 ? 4 : -4), Y2 + ny * (off >= 0 ? 4 : -4));
        o.ln(X1, Y1, X2, Y2);
        [[X1, Y1], [X2, Y2]].forEach(function (p) { o.ln(p[0] - 3 * Math.cos(a) + 3 * nx, p[1] - 3 * Math.sin(a) + 3 * ny, p[0] + 3 * Math.cos(a) - 3 * nx, p[1] + 3 * Math.sin(a) - 3 * ny); });
        cx.lineWidth = lw; var m = label.length * 2.4; o.txt(label, (X1 + X2) / 2 - m * Math.cos(a) - 3 * nx, (Y1 + Y2) / 2 - m * Math.sin(a) - 3 * ny, 7.5, a);
      };
      o.bubble = function (x, y, label, r) { r = r || 9; o.circ(x, y, r); o.txt(label, x - label.length * 2.4, y + 3, 8); };
      o.leader = function (x1, y1, x2, y2, label) { var lw = cx.lineWidth; cx.lineWidth = .45; o.ln(x1, y1, x2, y2); o.ln(x2, y2, x2 + (x2 > x1 ? 1 : -1) * (label.length * 4.9 + 4), y2); cx.beginPath(); cx.arc(x1, y1, 1.6, 0, Math.PI * 2); cx.fill(); o.txt(label, x2 > x1 ? x2 + 2 : x2 - label.length * 4.9 - 2, y2 - 3, 7.5); cx.lineWidth = lw; };
      o.center = function (x1, y1, x2, y2) { o.dash([12, 3, 2, 3]); o.ln(x1, y1, x2, y2); o.dash(); };
      o.level = function (x, y, label) { cx.beginPath(); cx.moveTo(x, y); cx.lineTo(x - 6, y - 8); cx.lineTo(x + 6, y - 8); cx.closePath(); cx.stroke(); o.ln(x - 6, y - 8, x + 30, y - 8); o.txt(label, x + 8, y - 11, 7.5); };
      o.gear = function (x, y, rp, z, hub) {
        var m = rp * 2 / z, ra = rp + m, rf = rp - 1.25 * m, pts = [];
        for (var i = 0; i < z; i++) { var b = i / z * Math.PI * 2, t = Math.PI / z;
          pts.push([rf, b - t * .55], [rf, b - t * .45], [ra, b - t * .22], [ra, b + t * .22], [rf, b + t * .45], [rf, b + t * .55]); }
        o.poly(pts.map(function (p) { return [x + p[0] * Math.cos(p[1]), y + p[0] * Math.sin(p[1])]; }), true);
        o.dash([6, 3]); o.circ(x, y, rp); o.dash();
        o.circ(x, y, hub); o.circ(x, y, rf * .72);
        for (var k = 0; k < 6; k++) { var a = k / 6 * Math.PI * 2; o.circ(x + (hub + (rf * .72 - hub) / 2) * Math.cos(a), y + (hub + (rf * .72 - hub) / 2) * Math.sin(a), (rf * .72 - hub) * .28); }
        o.rect(x - hub * .25, y - hub - 3, hub * .5, 4);
        o.center(x - ra - 12, y, x + ra + 12, y); o.center(x, y - ra - 12, x, y + ra + 12);
      };
      return o;
    }

    /* ---------- the drawings (each fits roughly a 420 x 420 box) ---------- */
    var D = {};
    D.plan = function (cx, p) {
      var X = [0, 130, 250, 380], Y = [0, 120, 230, 330];
      p.col(C.c); p.lw(.5); X.forEach(function (x, i) { p.center(x, -40, x, 370); p.bubble(x, -52, 'ABCD'[i]); }); Y.forEach(function (y, i) { p.center(-40, y, 420, y); p.bubble(-52, y, String(i + 1)); });
      p.col(C.a); p.lw(1.6);
      var outer = function () { cx.rect(-6, -6, 392, 342); cx.rect(6, 6, 368, 318); };
      p.hatch(outer, 4, Math.PI / 4, -6, -6, 392, 342); cx.strokeRect(-6, -6, 392, 342); cx.strokeRect(6, 6, 368, 318);
      p.lw(1); [[130, 6, 130, 120], [130, 160, 130, 324], [6, 120, 100, 120], [130, 230, 250, 230], [250, 6, 250, 190], [250, 230, 374, 230]].forEach(function (w) { p.ln(w[0] - 2, w[1], w[2] - 2, w[3]); p.ln(w[0] + 2, w[1], w[2] + 2, w[3]); });
      p.lw(.6); [[40, -6, 60], [170, -6, 50], [290, -6, 60]].forEach(function (w) { cx.clearRect(w[0], -7, w[2], 14); p.ln(w[0], -6, w[0] + w[2], -6); p.ln(w[0], 0, w[0] + w[2], 0); p.ln(w[0], 6, w[0] + w[2], 6); p.ln(w[0], -6, w[0], 6); p.ln(w[0] + w[2], -6, w[0] + w[2], 6); });
      [[100, 120, 30, 0], [130, 120, 40, 1], [250, 190, 40, 1], [174, 324, 34, 3]].forEach(function (d) { var a0 = d[3] * Math.PI / 2; p.arc(d[0], d[1], d[2], a0, a0 + Math.PI / 2); p.ln(d[0], d[1], d[0] + d[2] * Math.cos(a0 + Math.PI / 2), d[1] + d[2] * Math.sin(a0 + Math.PI / 2)); });
      p.lw(.55); p.rect(24, 30, 86, 30); p.rect(24, 30, 86, 8); p.rect(24, 30, 10, 30); p.rect(100, 30, 10, 30);
      p.circ(70, 88, 14); [[52, 88], [88, 88], [70, 70], [70, 106]].forEach(function (c) { p.rect(c[0] - 5, c[1] - 5, 10, 10); });
      p.rect(150, 24, 84, 70); p.rect(150, 24, 84, 14); p.rect(156, 28, 32, 8); p.rect(196, 28, 32, 8); p.ln(150, 60, 234, 60);
      p.rect(268, 24, 92, 20); [282, 302, 322].forEach(function (x) { p.circ(x, 34, 5); }); p.rect(336, 26, 18, 16); p.circ(345, 34, 4);
      p.rect(268, 60, 20, 110);
      p.rect(150, 250, 80, 62); p.rect(155, 255, 70, 52); p.ln(162, 300, 218, 300);
      p.rect(20, 270, 26, 40); cx.beginPath(); cx.ellipse(66, 292, 12, 16, 0, 0, Math.PI * 2); cx.stroke(); p.rect(56, 272, 20, 6);
      for (var t = 0; t < 10; t++) p.ln(262 + t * 11, 240, 262 + t * 11, 318); p.ln(262, 279, 372, 279); p.poly([[262, 279], [368, 279], [360, 274]]); p.txt('UP', 300, 296, 8);
      p.lw(.7); p.ln(-60, 175, -20, 175); p.ln(400, 175, 440, 175); p.poly([[-40, 165], [-40, 175]]); p.bubble(-70, 175, 'A'); p.bubble(450, 175, 'A');
      p.col(C.b); p.lw(.6);
      for (var i = 0; i < 3; i++) p.dim(X[i], -6, X[i + 1], -6, ['3 900', '3 600', '3 900'][i], -78);
      p.dim(-6, -6, 386, -6, '11 400', -96); p.dim(386, -6, 386, 336, '10 000', -30); p.dim(0, 336, 130, 336, '3 900', 22); p.dim(130, 336, 380, 336, '7 500', 22);
      p.col(C.a); [['LIVING', 40, 112], ['18.4 m²', 40, 102], ['BED 1', 170, 112], ['KITCHEN', 280, 160], ['BATH', 20, 262], ['STUDY', 160, 242], ['HALL', 150, 180]].forEach(function (l) { p.txt(l[0], l[1], l[2], 8); });
      p.leader(386, 60, 430, 30, 'EXT. WALL 300 CMU + 75 INSUL.'); p.leader(200, 230, 230, 200, 'GWB PARTITION 100');
      p.txt('A-201   GROUND FLOOR PLAN   1:50', 0, 392, 9);
    };
    D.elevation = function (cx, p) {
      p.col(C.a); p.lw(1.4);
      p.poly([[0, 300], [0, 70], [200, -30], [400, 70], [400, 300]]); p.ln(-20, 70, 420, 70); p.ln(-20, 62, 420, 62);
      p.lw(.5); for (var d = -16; d < 418; d += 8) p.rect(d, 70, 4, 5);
      p.lw(.3); for (var r = 80; r < 300; r += 6) { p.ln(0, r, 400, r); var off = ((r / 6) % 2) * 9; for (var j = off; j < 400; j += 18) p.ln(j, r, j, r + 6); }
      p.col(C.b); p.lw(.35); for (var tl = 0; tl < 16; tl++) { var f = tl / 16; p.ln(200 - 200 * f, -30 + 100 * f, 200 + 200 * f, -30 + 100 * f); }
      p.col(C.a); p.lw(1); p.rect(290, -10, 34, 60); p.rect(286, -16, 42, 8);
      [[40, 100], [170, 100], [300, 100], [40, 190], [300, 190]].forEach(function (w) {
        cx.clearRect(w[0] - 4, w[1] - 6, 68, 76); p.lw(1); p.rect(w[0], w[1], 60, 64); p.lw(.5); p.rect(w[0] + 4, w[1] + 4, 52, 56);
        p.ln(w[0] + 30, w[1] + 4, w[0] + 30, w[1] + 60); p.ln(w[0] + 4, w[1] + 22, w[0] + 56, w[1] + 22); p.ln(w[0] + 4, w[1] + 41, w[0] + 56, w[1] + 41);
        p.rect(w[0] - 4, w[1] + 64, 68, 4); p.rect(w[0] - 2, w[1] - 6, 64, 6);
        for (var v = 0; v < 7; v++) p.ln(w[0] - 2 + v * 10.6, w[1] - 6, w[0] + 2 + v * 10, w[1]);
      });
      cx.clearRect(166, 186, 68, 116); p.lw(1); p.rect(170, 190, 60, 110); p.lw(.5); p.rect(176, 196, 22, 44); p.rect(202, 196, 22, 44); p.rect(176, 246, 22, 48); p.rect(202, 246, 22, 48); p.circ(222, 248, 2);
      p.arc(200, 190, 30, Math.PI, Math.PI * 2); p.arc(200, 190, 26, Math.PI, Math.PI * 2);
      for (var vv = 0; vv < 9; vv++) { var aa = Math.PI + vv / 8 * Math.PI; p.ln(200 + 26 * Math.cos(aa), 190 + 26 * Math.sin(aa), 200 + 30 * Math.cos(aa), 190 + 30 * Math.sin(aa)); }
      p.rect(160, 300, 80, 6); p.rect(152, 306, 96, 6);
      p.lw(.9); p.ln(-40, 312, 440, 312); p.lw(.4); for (var h = -40; h < 440; h += 7) p.ln(h, 320, h + 7, 312);
      p.col(C.c); p.lw(.5); [[460, 250, 40], [490, 225, 32], [440, 220, 30]].forEach(function (t) { for (var q = 0; q < 14; q++) { var a = q / 14 * Math.PI * 2; p.arc(t[0] + t[2] * .8 * Math.cos(a), t[1] + t[2] * .8 * Math.sin(a), t[2] * .32, a - 1.4, a + 1.4); } }); p.ln(465, 270, 465, 312);
      p.col(C.b); p.lw(.6); p.level(-50, 312, '±0.000'); p.level(-50, 180, '+3.200'); p.level(-50, 70, '+6.100'); p.level(-50, -30, '+9.400');
      p.dim(400, 312, 400, 70, '6 100', -40); p.dim(400, 70, 400, -30, '3 300', -40); p.dim(0, 312, 400, 312, '12 000', 34);
      p.col(C.a); p.leader(70, 140, 20, 140, 'W2 TIMBER CASEMENT'); p.leader(330, 88, 380, 40, 'BRICK FLEMISH BOND'); p.leader(200, 160, 250, 140, 'GAUGED ARCH');
      p.txt('A-301   NORTH ELEVATION   1:50', 0, 360, 9);
    };
    D.section = function (cx, p) {
      p.col(C.a); p.lw(1.2);
      [[0, 300, 400, 16], [0, 190, 400, 14], [0, 82, 400, 14]].forEach(function (s) { var f = function () { cx.rect(s[0], s[1], s[2], s[3]); }; p.hatch(f, 3.5, Math.PI / 4, s[0], s[1], s[2], s[3]); p.rect(s[0], s[1], s[2], s[3]); });
      [[-14, 82, 14, 234], [400, 82, 14, 234]].forEach(function (w) { var f = function () { cx.rect(w[0], w[1], w[2], w[3]); }; p.hatch(f, 4, -Math.PI / 4, w[0], w[1], w[2], w[3]); p.rect(w[0], w[1], w[2], w[3]); });
      p.lw(.8); var sx = 150, sy = 300; for (var st = 0; st < 12; st++) { p.ln(sx + st * 14, sy - st * 9.2, sx + st * 14, sy - (st + 1) * 9.2); p.ln(sx + st * 14, sy - (st + 1) * 9.2, sx + (st + 1) * 14, sy - (st + 1) * 9.2); }
      p.ln(150, 316, 318, 205); p.lw(.4); p.ln(150, 270, 318, 160); for (var b = 0; b < 8; b++) p.ln(160 + b * 20, 264 - b * 13.2, 160 + b * 20, 296 - b * 13.2);
      p.lw(1); p.poly([[-20, 82], [200, -40], [420, 82]]); p.lw(.6); p.ln(0, 82, 400, 82);
      for (var k = 1; k < 8; k++) { var x = k * 50, yt = -40 + Math.abs(200 - x) * (122 / 220); p.ln(x, 82, x, yt); p.ln(x, 82, x + (x < 200 ? 50 : -50), -40 + Math.abs(200 - (x + (x < 200 ? 50 : -50))) * (122 / 220)); }
      p.lw(.4); cx.beginPath(); for (var z = 0; z <= 80; z++) { var xx = 10 + z * 4.75, yy = 70 - Math.abs(200 - xx) * (110 / 220) + (z % 2 ? -4 : 4); z ? cx.lineTo(xx, yy) : cx.moveTo(xx, yy); } cx.stroke();
      p.lw(1); p.poly([[-30, 316], [-30, 340], [30, 340], [30, 316]]); p.poly([[370, 316], [370, 340], [430, 340], [430, 316]]);
      p.lw(.35); for (var e = -60; e < 460; e += 9) { p.ln(e, 360, e + 9, 348); } for (var dd = 0; dd < 60; dd++) { var rx = -50 + (dd * 37) % 500, ry = 322 + (dd * 13) % 36; p.circ(rx, ry, .8); }
      p.col(C.b); p.lw(.6); p.level(440, 316, '±0.000'); p.level(440, 204, '+3.200'); p.level(440, 96, '+6.100');
      p.dim(-14, 316, -14, 204, '3 200', 40); p.dim(-14, 204, -14, 96, '2 900', 40);
      p.col(C.a); [['LIVING', 40, 260], ['BED 1', 40, 150], ['STAIR', 230, 270], ['LOFT', 170, 40]].forEach(function (l) { p.txt(l[0], l[1], l[2], 8); });
      p.leader(300, 88, 340, 120, '200 R.C. SLAB'); p.leader(120, 30, 70, 0, 'TIMBER TRUSS @ 600'); p.leader(0, 330, -40, 380, 'STRIP FOOTING 600x250');
      p.txt('A-401   SECTION A–A   1:50', 0, 410, 9);
    };
    D.gears = function (cx, p) {
      p.col(C.b); p.lw(.8);
      p.gear(120, 140, 90, 36, 18); p.gear(120 + 90 + 45 + 1, 140 - 0, 45, 18, 10); p.gear(120 + 135 + 1, 140 - 45 - 32 - 1, 32, 13, 8);
      p.gear(60, 300, 56, 22, 12);
      p.lw(.5); p.dim(120, 140, 256, 140, 'a = 135.0', 120); p.col(C.a);
      p.txt('G1  z=36  m=5  Ø180', 40, 260 - 20, 8); p.txt('G2  z=18  m=5', 230, 210, 8); p.txt('G3  z=13', 270, 40, 8); p.txt('G4  z=22  m=5', 120, 360, 8);
      p.leader(120, 140, 30, 20, 'KEYWAY 8x7 DIN 6885'); p.leader(150, 230, 210, 270, 'PITCH Ø DASHED');
      p.lw(.5); p.rect(260, 290, 150, 70); for (var r = 1; r < 5; r++) p.ln(260, 290 + r * 14, 410, 290 + r * 14); p.ln(300, 290, 300, 360); p.ln(350, 290, 350, 360);
      [['ITEM', 'z', 'm'], ['G1', '36', '5'], ['G2', '18', '5'], ['G3', '13', '5'], ['G4', '22', '5']].forEach(function (row, i) { p.txt(row[0], 264, 301 + i * 14, 7); p.txt(row[1], 306, 301 + i * 14, 7); p.txt(row[2], 356, 301 + i * 14, 7); });
      p.txt('M-110   GEAR TRAIN LAYOUT   1:2', 0, 410, 9);
    };
    D.flange = function (cx, p) {
      p.col(C.b); p.lw(1); var x = 110, y = 150;
      p.circ(x, y, 100); p.circ(x, y, 40); p.dash([5, 3]); p.circ(x, y, 72); p.dash();
      for (var k = 0; k < 8; k++) { var a = k / 8 * Math.PI * 2; p.circ(x + 72 * Math.cos(a), y + 72 * Math.sin(a), 8); p.lw(.4); p.center(x + 60 * Math.cos(a), y + 60 * Math.sin(a), x + 84 * Math.cos(a), y + 84 * Math.sin(a)); p.lw(1); }
      p.lw(.5); p.center(x - 120, y, x + 120, y); p.center(x, y - 120, x, y + 120);
      var sx = 260;
      var prof = function () { cx.rect(sx, y - 100, 30, 60); cx.rect(sx, y + 40, 30, 60); cx.rect(sx + 30, y - 58, 50, 18); cx.rect(sx + 30, y + 40, 50, 18); };
      p.lw(.9); p.hatch(prof, 4, Math.PI / 4, sx, y - 100, 80, 200); p.rect(sx, y - 100, 30, 60); p.rect(sx, y + 40, 30, 60); p.rect(sx + 30, y - 58, 50, 18); p.rect(sx + 30, y + 40, 50, 18);
      p.ln(sx, y - 40, sx, y + 40); p.ln(sx + 80, y - 40, sx + 80, y + 40); p.dash([4, 2]); p.ln(sx, y - 80, sx + 30, y - 80); p.ln(sx, y - 64, sx + 30, y - 64); p.ln(sx, y + 64, sx + 30, y + 64); p.ln(sx, y + 80, sx + 30, y + 80); p.dash();
      p.lw(.5); p.center(sx - 20, y, sx + 100, y);
      p.dim(x - 100, y + 100, x + 100, y + 100, 'Ø200', 36); p.dim(sx, y + 100, sx + 80, y + 100, '80', 36); p.dim(sx + 80, y - 40, sx + 80, y + 40, 'Ø80 H7', -40);
      p.col(C.a); p.leader(x + 51, y + 51, x + 140, y + 130, '8x Ø16 EQ. SP. ON PCD 144'); p.leader(sx + 15, y - 100, sx + 60, y - 140, 'Ra 1.6');
      p.lw(.6); p.rect(220, 330, 120, 18); p.ln(244, 330, 244, 348); p.ln(300, 330, 300, 348); p.txt('⌖', 227, 343, 10); p.txt('Ø0.05', 250, 343, 8); p.txt('A', 316, 343, 8);
      p.poly([[200, 252], [190, 266], [210, 266]], true); p.rect(194, 266, 12, 12); p.txt('A', 197, 276, 8);
      p.txt('M-204   FLANGE  DN80 PN16   1:2', 0, 410, 9);
    };
    D.truss = function (cx, p) {
      p.col(C.a); var n = 8, w = 52, top = 60, bot = 140;
      p.lw(1.3); p.ln(0, top, n * w, top); p.ln(0, top + 4, n * w, top + 4); p.ln(0, bot, n * w, bot); p.ln(0, bot - 4, n * w, bot - 4);
      p.lw(.8); for (var i = 0; i <= n; i++) { p.ln(i * w, top + 4, i * w, bot - 4); if (i < n) { if (i < n / 2) p.ln(i * w, bot - 4, (i + 1) * w, top + 4); else p.ln(i * w, top + 4, (i + 1) * w, bot - 4); } }
      p.lw(.5); for (var j = 0; j <= n; j++) { p.circ(j * w, top + 2, 4); p.circ(j * w, bot - 2, 4); p.txt('U' + j, j * w - 6, top - 10, 7); p.txt('L' + j, j * w - 6, bot + 16, 7); }
      p.lw(1); [[-20, 140], [n * w - 20, 140]].forEach(function (q) { var f = function () { cx.rect(q[0], q[1] + 6, 40, 120); }; p.hatch(f, 4, Math.PI / 4, q[0], q[1], 40, 130); p.rect(q[0], q[1] + 6, 40, 120); p.poly([[q[0] + 20, q[1]], [q[0] + 10, q[1] + 6], [q[0] + 30, q[1] + 6]], true); });
      p.col(C.b); p.lw(.4); for (var wv = 0; wv < 4; wv++) { cx.beginPath(); for (var t = -40; t <= n * w + 40; t += 4) { var yy = 230 + wv * 12 + Math.sin(t / 14 + wv) * 2.4; t === -40 ? cx.moveTo(t, yy) : cx.lineTo(t, yy); } cx.stroke(); }
      p.lw(.6); for (var k = 0; k < n; k++) p.dim(k * w, bot, (k + 1) * w, bot, '6 500', 44); p.dim(0, bot, n * w, bot, '52 000', 66); p.dim(n * w, top, n * w, bot, '8 000', -24);
      p.col(C.a); p.leader(w * 2.5, top + 2, w * 2, top - 40, 'TOP CHORD HEB 300'); p.leader(w * 5.5, 100, w * 6.5, 30, 'DIAG. 2L 120x12');
      p.txt('S-501   PRATT TRUSS ELEVATION   1:200', 0, 300, 9);
    };
    D.assembly = function (cx, p) {
      function iso(x, y, z) { return [200 + (x - y) * .866, 220 + (x + y) * .5 - z]; }
      function box(x, y, z, a, b, c) { var v = [[x, y, z], [x + a, y, z], [x + a, y + b, z], [x, y + b, z], [x, y, z + c], [x + a, y, z + c], [x + a, y + b, z + c], [x, y + b, z + c]].map(function (q) { return iso(q[0], q[1], q[2]); });
        p.poly([v[4], v[5], v[6], v[7]], true); p.poly([v[0], v[1], v[5], v[4]], true); p.poly([v[1], v[2], v[6], v[5]], true); }
      function hexBolt(x, y, z, len) { var c = iso(x, y, z); for (var k = 0; k < 6; k++) { var a = k / 6 * Math.PI * 2, b = (k + 1) / 6 * Math.PI * 2; p.ln(c[0] + 9 * Math.cos(a), c[1] + 5 * Math.sin(a), c[0] + 9 * Math.cos(b), c[1] + 5 * Math.sin(b)); p.ln(c[0] + 9 * Math.cos(a), c[1] + 5 * Math.sin(a), c[0] + 9 * Math.cos(a), c[1] + 5 * Math.sin(a) + 6); }
        p.ln(c[0] - 4, c[1] + 8, c[0] - 4, c[1] + 8 + len); p.ln(c[0] + 4, c[1] + 8, c[0] + 4, c[1] + 8 + len); for (var th = 8; th < len; th += 3) p.ln(c[0] - 4, c[1] + 8 + th, c[0] + 4, c[1] + 10 + th); }
      p.col(C.a); p.lw(.9);
      box(0, 0, 0, 160, 110, 14);
      box(20, 30, 90, 120, 16, 70); box(20, 30, 90, 16, 60, 70);
      p.col(C.b); p.lw(.7); [[40, 20], [120, 20], [40, 90], [120, 90]].forEach(function (b, i) { hexBolt(b[0], b[1], 230 + i * 4, 34); var w0 = iso(b[0], b[1], 200 + i * 4); cx.beginPath(); cx.ellipse(w0[0], w0[1], 10, 5.5, 0, 0, Math.PI * 2); cx.stroke(); p.dash([5, 3]); var t0 = iso(b[0], b[1], 14); p.ln(w0[0], w0[1] + 6, t0[0], t0[1]); p.dash(); });
      p.col(C.a); p.lw(.5);
      [[iso(80, 55, 14), 1], [iso(80, 38, 160), 2], [iso(40, 20, 270), 3], [iso(120, 90, 210), 4]].forEach(function (b, i) { var bx = b[0][0] + (i % 2 ? 90 : -90), by = b[0][1] - 40 - i * 6; p.ln(b[0][0], b[0][1], bx, by); p.bubble(bx + (i % 2 ? 9 : -9), by, String(b[1]), 9); });
      p.rect(260, 330, 160, 70); for (var r = 1; r < 5; r++) p.ln(260, 330 + r * 14, 420, 330 + r * 14); p.ln(280, 330, 280, 400); p.ln(380, 330, 380, 400);
      [['#', 'PART', 'QTY'], ['1', 'BASE PLATE 14', '1'], ['2', 'ANGLE BRACKET', '1'], ['3', 'M12x40 HEX BOLT', '4'], ['4', 'WASHER M12', '4']].forEach(function (row, i) { p.txt(row[0], 264, 341 + i * 14, 7); p.txt(row[1], 284, 341 + i * 14, 7); p.txt(row[2], 388, 341 + i * 14, 7); });
      p.txt('M-302   BRACKET ASSY. EXPLODED ISO', 0, 420, 9);
    };
    D.stair = function (cx, p) {
      var x = 150, y = 160, R = 130, r = 22; p.col(C.a); p.lw(1);
      p.circ(x, y, R); p.circ(x, y, R - 6); p.circ(x, y, r); p.circ(x, y, r - 6);
      p.lw(.6); for (var k = 0; k < 16; k++) { var a = k / 16 * Math.PI * 2 - Math.PI / 2; p.ln(x + r * Math.cos(a), y + r * Math.sin(a), x + (R - 6) * Math.cos(a), y + (R - 6) * Math.sin(a)); p.txt(String(k + 1), x + (R - 22) * Math.cos(a + .2) - 4, y + (R - 22) * Math.sin(a + .2) + 3, 7); }
      p.col(C.b); p.lw(.7); p.arc(x, y, 70, -Math.PI / 2, Math.PI * 1.2); var e = Math.PI * 1.2; p.poly([[x + 70 * Math.cos(e) + 6, y + 70 * Math.sin(e) - 4], [x + 70 * Math.cos(e), y + 70 * Math.sin(e)], [x + 70 * Math.cos(e) + 7, y + 70 * Math.sin(e) + 5]]); p.txt('UP', x - 8, y - 76, 8);
      p.dash([6, 4]); p.ln(x - R - 20, y + 20, x + R + 20, y - 20); p.dash();
      p.dim(x - R, y + R, x + R, y + R, 'Ø2 600', 30); p.dim(x, y, x + r, y, 'Ø450', -40);
      p.col(C.a); p.leader(x + R * .7, y - R * .7, x + R + 30, y - R - 10, '16R @ 187.5  GOING 255'); p.leader(x, y + r, x - 60, y + R + 50, 'STEEL CORE Ø450');
      p.txt('A-512   SPIRAL STAIR PLAN   1:20', 0, 360, 9);
    };
    D.arch = function (cx, p) {
      var x = 200, y = 230, R = 120, T = 34; p.col(C.a); p.lw(1);
      p.arc(x, y, R, Math.PI, Math.PI * 2); p.arc(x, y, R + T, Math.PI, Math.PI * 2);
      p.lw(.6); for (var k = 0; k <= 15; k++) { var a = Math.PI + k / 15 * Math.PI; p.ln(x + R * Math.cos(a), y + R * Math.sin(a), x + (R + T) * Math.cos(a), y + (R + T) * Math.sin(a)); }
      p.lw(1); p.poly([[x - 12, y - R], [x - 16, y - R - T - 6], [x + 16, y - R - T - 6], [x + 12, y - R]]);
      [[x - R - T, y, T, 150], [x + R, y, T, 150]].forEach(function (pier) { p.rect(pier[0], pier[1], pier[2], pier[3]); for (var c = 0; c < 6; c++) p.ln(pier[0], pier[1] + c * 25, pier[0] + pier[2], pier[1] + c * 25); p.rect(pier[0] - 6, pier[1] - 10, pier[2] + 12, 10); });
      p.lw(.4); for (var row = 0; row < 8; row++) for (var col = 0; col < 12; col++) { var bx = x - R - T - 60 + col * 36 + (row % 2) * 18, by = y - R - T - 70 + row * 14; var dx = bx + 18 - x, dy = by + 7 - y; if (Math.sqrt(dx * dx + dy * dy) > R + T + 6 || by > y) p.rect(bx, by, 34, 12); }
      p.col(C.c); p.lw(.5); p.center(x, y + 160, x, y - R - T - 30); p.center(x - R - T - 30, y, x + R + T + 30, y);
      p.col(C.b); p.lw(.6); p.ln(x, y, x + R * Math.cos(-.6), y + R * Math.sin(-.6)); p.txt('R 1 200', x + 40, y - 40, 8); p.dim(x - R, y + 150, x + R, y + 150, '2 400 CLEAR', 24);
      p.col(C.a); p.leader(x, y - R - T - 4, x + 80, y - R - T - 50, 'KEYSTONE'); p.leader(x - R - T / 2, y - 5, x - R - 90, y - 40, 'IMPOST');
      p.txt('A-605   ARCH DETAIL   1:20', 0, 440, 9);
    };
    var ORDER = ['plan', 'gears', 'elevation', 'flange', 'section', 'truss', 'assembly', 'stair', 'arch'];

  function mount(o) {
    var BAND = 1000, bands = [], io, rt, dead = false;
    function colors() { var cs = getComputedStyle(o.scroller); C.a = cs.getPropertyValue('--fg-dim').trim() || '#888'; C.b = cs.getPropertyValue('--accent').trim() || '#aaa'; C.c = cs.getPropertyValue('--accent2').trim() || '#999'; }
    function sync() { o.layer.style.transform = 'translate3d(0,' + (-o.scroller.scrollTop) + 'px,0)'; }
    function layout() {
      if (dead) return; colors();
      var H = o.scroller.scrollHeight; o.layer.style.height = H + 'px'; o.layer.innerHTML = ''; bands = [];
      for (var i = 0; i < Math.ceil(H / BAND); i++) { var c = document.createElement('canvas'); c.style.cssText = 'position:absolute;left:0;top:' + i * BAND + 'px;width:100%;height:' + Math.min(BAND, H - i * BAND) + 'px'; c.dataset.i = i; o.layer.appendChild(c); bands.push(c); }
      if (io) io.disconnect();
      io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) render(e.target); else { e.target.width = 0; e.target.height = 0; e.target.dataset.done = ''; } }); }, { rootMargin: '900px 0px' });
      bands.forEach(function (b) { io.observe(b); }); sync();
    }
    function render(c) {
      if (c.dataset.done) return; c.dataset.done = '1';
      var i = +c.dataset.i, W = o.layer.clientWidth, H = c.clientHeight, dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      c.width = W * dpr; c.height = H * dpr; var cx = c.getContext('2d'); cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.lineJoin = 'round'; cx.lineCap = 'round';
      var p = P(cx), R = seeded(31 + i * 7);
      cx.strokeStyle = C.a; cx.lineWidth = .4; cx.globalAlpha = .18;
      for (var gx = 0; gx < W; gx += 24) p.ln(gx, 0, gx, H); for (var gy = (24 - (i * BAND) % 24) % 24; gy < H; gy += 24) p.ln(0, gy, W, gy);
      cx.globalAlpha = .32; cx.lineWidth = .6; for (gx = 0; gx < W; gx += 120) p.ln(gx, 0, gx, H); for (gy = (120 - (i * BAND) % 120) % 120; gy < H; gy += 120) p.ln(0, gy, W, gy);
      cx.globalAlpha = 1;
      var lr = o.layer.getBoundingClientRect(), ar = o.content.getBoundingClientRect(), aL = ar.left - lr.left, aR = ar.right - lr.left, wide = W - (aR - aL) > 380;
      function place(name, x, y, sc) { cx.save(); cx.translate(x, y); cx.scale(sc, sc); D[name](cx, p); cx.restore(); }
      var ln = ORDER[(i * 2) % ORDER.length], rn = ORDER[(i * 2 + 1) % ORDER.length];
      if (wide) {
        var gl = aL, gr = W - aR, ls = Math.max(.45, Math.min(.9, (gl - 30) / 470)), rs = Math.max(.45, Math.min(.9, (gr - 30) / 470));
        place(ln, Math.max(20, aL - 40 - 430 * ls), 140 + R() * 160, ls);
        place(rn, aR + 40, 540 + R() * 120, rs);
      } else {
        place(i % 2 ? rn : ln, 10 + R() * 30, 160 + R() * 200, Math.min(.8, (W - 30) / 460));
      }
      cx.save(); cx.globalCompositeOperation = 'destination-out';
      var pad = wide ? 50 : 6, x0 = Math.max(0, aL - pad), x1 = Math.min(W, aR + pad), f = Math.min(60, pad), e = f / Math.max(1, x1 - x0), st = wide ? .92 : .88;
      var g = cx.createLinearGradient(x0, 0, x1, 0); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(e, 'rgba(0,0,0,' + st + ')'); g.addColorStop(1 - e, 'rgba(0,0,0,' + st + ')'); g.addColorStop(1, 'rgba(0,0,0,0)');
      cx.fillStyle = g; cx.fillRect(x0, 0, x1 - x0, H); cx.restore();
    }
    function relayout() { clearTimeout(rt); rt = setTimeout(layout, 150); }
    o.scroller.addEventListener('scroll', sync, { passive: true });
    addEventListener('resize', relayout);
    var ro; try { ro = new ResizeObserver(relayout); ro.observe(o.content); } catch (e) {}
    var mo; try { mo = new MutationObserver(relayout); mo.observe(document.documentElement, { attributes: true, attributeFilter: ['style', 'class', 'data-theme'] }); } catch (e) {}
    layout();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(relayout);
    return function () { dead = true; clearTimeout(rt); o.scroller.removeEventListener('scroll', sync); removeEventListener('resize', relayout); if (io) io.disconnect(); if (ro) ro.disconnect(); if (mo) mo.disconnect(); o.layer.innerHTML = ''; };
  }
  window.vvBlueprints = { mount: mount };
})();
