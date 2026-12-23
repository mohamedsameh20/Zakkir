/* The sky at any solar altitude, plus a moon lit by the Hijri day. Used by Daylight and the new tab. */
window.Sky = (() => {
const { lerp, clamp } = Z;
/* Sky colours keyed by how high the sun is, in degrees: zenith, middle, horizon. */
const SKY = [[-30,"#070b1f","#0d1433","#1a2553"],[-18,"#0a1030","#151e4d","#2b3772"],[-12,"#101a46","#273375","#51508f"],[-6,"#1b2f6d","#494f96","#b8738f"],[-1,"#264a90","#66609d","#f0997a"],[4,"#245fa8","#5982ba","#f7c89c"],[12,"#1c66b6","#4087cb","#b6d9ee"],[40,"#1560b4","#347fca","#9ccff0"],[90,"#105ab0","#2c79c7","#8ac8f0"]]
  .map(([a, ...c]) => [a, ...c.map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)))]);
const mix = (a, b, t) => a.map((x, i) => lerp(x, b[i], t)), css = (c, o = 1) => `rgb(${c.map(Math.round).join(" ")}/${o})`;
function skyAt(alt) { alt = clamp(alt, -30, 90); let i = SKY.findIndex((s) => s[0] >= alt); if (i < 1) i = 1; const A = SKY[i - 1], B = SKY[i], t = (alt - A[0]) / (B[0] - A[0]); return [1, 2, 3].map((k) => mix(A[k], B[k], t)); }
function moon(c, x, y, r, day, glow) { // lit fraction follows the Hijri day
  const ph = ((day - 1) / 29.5) * 2 * Math.PI, k = Math.cos(ph), wax = day < 15;
  c.save(); c.translate(x, y); if (!wax) c.scale(-1, 1);
  const g = c.createRadialGradient(0, 0, r * 0.8, 0, 0, r * 4); g.addColorStop(0, `rgb(200 214 255/${0.22 * glow})`); g.addColorStop(1, "rgb(200 214 255/0)"); c.fillStyle = g; c.fillRect(-r * 4, -r * 4, r * 8, r * 8);
  c.globalAlpha = glow; c.fillStyle = "rgb(255 255 255/.09)"; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill();
  c.fillStyle = "#eef2ff"; c.beginPath(); c.arc(0, 0, r, -Math.PI / 2, Math.PI / 2); c.ellipse(0, 0, Math.abs(k) * r, r, 0, Math.PI / 2, -Math.PI / 2, k > 0); c.fill(); c.restore();
}
return { mix, css, skyAt, moon };
})();
