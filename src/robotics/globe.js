import { Vector3 } from "three/src/math/Vector3.js";
import { createGlobeMotion, globe, lens } from "./globeMotion.js";

const rad = Math.PI / 180;
const meridian = 131;
const { distance: perspective, radius } = globe;
const horizon = 1 / perspective;
const tau = Math.PI * 2;

function unit(lon, lat) {
  const lambda = (lon - meridian) * rad;
  const phi = lat * rad;
  return [
    Math.cos(phi) * Math.sin(lambda),
    Math.sin(phi),
    Math.cos(phi) * Math.cos(lambda),
  ];
}

// Rasterise each latitude band into dots on the sphere instead of a flat map.
// Spacing the meridians by cos(latitude) keeps the density even near the poles.
function geography() {
  const land = [],
    coasts = [];
  const rows = Array.from({ length: 180 }, () => []);
  for (const encoded of shoreline) {
    const bytes = atob(encoded);
    const ring = [];
    for (let i = 0; i < bytes.length; i += 3) {
      const a = bytes.charCodeAt(i);
      const b = bytes.charCodeAt(i + 1);
      const c = bytes.charCodeAt(i + 2);
      ring.push([
        ((a << 4) + (b >> 4)) / 10 - 180,
        (((b & 15) << 8) + c) / 10 - 90,
      ]);
    }
    ring.push(ring[0]);
    let coast = [unit(...ring[0])];
    for (let k = 1; k < ring.length; k++) {
      const [x0, y0] = ring[k - 1],
        [x1, y1] = ring[k];
      // Date-line edges close polygons but aren't coastlines.
      if (Math.abs(x0) === 180 && Math.abs(x1) === 180) {
        if (coast.length > 1) coasts.push(coast);
        coast = [];
      }
      coast.push(unit(x1, y1));
      for (
        let j = Math.ceil(Math.min(y0, y1) - 0.5);
        j + 0.5 < Math.max(y0, y1);
        j++
      ) {
        rows[j + 90].push(x0 + ((j + 0.5 - y0) * (x1 - x0)) / (y1 - y0));
      }
    }
    if (coast.length > 1) coasts.push(coast);
  }
  // Include every longitude and let projection cull the hidden hemisphere.
  // Combining intersections across rings also preserves inland water.
  rows.forEach((cuts, j) => {
    const lat = j - 89.5;
    const step = 1 / Math.cos(lat * rad);
    const offset = ((j & 1) * step) / 2;
    cuts.sort((a, b) => a - b);
    for (let k = 1; k < cuts.length; k += 2) {
      const first = Math.ceil((cuts[k - 1] - offset) / step) * step + offset;
      for (let lon = first; lon < cuts[k]; lon += step)
        land.push(unit(lon, lat));
    }
  });

  const grid = [];
  for (let lat = -75; lat < 90; lat += 15) {
    grid.push(Array.from({ length: 181 }, (_, i) => unit(i * 2, lat)));
  }
  for (let lon = 0; lon < 360; lon += 15) {
    grid.push(Array.from({ length: 91 }, (_, i) => unit(lon, i * 2 - 90)));
  }
  return { land, coasts, grid };
}

export function mountGlobe(canvas, onReady) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => {};
  const data = geography();
  const marker = unit(151.21, -33.87);
  const motion = createGlobeMotion(canvas, draw);
  onReady?.(motion.reset);
  const east = new Vector3(),
    north = new Vector3(),
    forward = new Vector3();
  let width,
    disposed = false;

  function ring(x, y, r, color, stroke, from = 0, to = tau) {
    ctx.beginPath();
    ctx.arc(x, y, r, from, to);
    if (stroke) {
      ctx.lineWidth = stroke;
      ctx.strokeStyle = color;
      ctx.stroke();
    } else {
      ctx.fillStyle = color;
      ctx.fill();
    }
  }

  function glow(x, y, radius, ...colors) {
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
    for (const [stop, color] of colors) gradient.addColorStop(stop, color);
    ring(x, y, radius, gradient);
  }

  function draw() {
    if (!width || disposed) return;
    const scale = canvas.width / globe.size;
    ctx.setTransform(scale, 0, 0, scale, globe.x * scale, globe.y * scale);
    ctx.clearRect(-globe.x, -globe.y, globe.size, globe.size);

    // Rotate the basis once per frame and share it across all map layers.
    const { orientation, phase } = motion;
    east.set(1, 0, 0).applyQuaternion(orientation);
    north.set(0, 1, 0).applyQuaternion(orientation);
    forward.set(0, 0, 1).applyQuaternion(orientation);
    function project([a, b, c]) {
      const z = a * east.z + b * north.z + c * forward.z;
      if (z < horizon) return null;
      const k = (radius * lens) / (perspective - z);
      return [
        (a * east.x + b * north.x + c * forward.x) * k,
        -(a * east.y + b * north.y + c * forward.y) * k,
        z,
      ];
    }

    // The narrow light pool grounds the projection on the laboratory table.
    ctx.save();
    ctx.translate(0, 225);
    ctx.scale(1, 0.095);
    glow(0, 0, 156, [0, "#6effffc4"], [0.25, "#09eeff7d"], [1, "#00acff00"]);
    ring(0, 0, 88, "#69ffff7a", 1.4);
    ring(0, 0, 112, "#69ffff4a", 1);
    ctx.restore();

    glow(
      0,
      0,
      229,
      [0, "#07374326"],
      [0.745, "#0877934d"],
      [0.808, "#0ee5ff69"],
      [0.855, "#02d7f518"],
      [1, "#00c3ff00"],
    );
    glow(
      0,
      0,
      radius,
      [0, "#031923d9"],
      [0.65, "#06222ed9"],
      [0.91, "#064456b8"],
      [1, "#14f7ff96"],
    );

    function lines(paths, color, thickness) {
      ctx.beginPath();
      for (const path of paths) {
        let connected = false;
        for (const vertex of path) {
          const p = project(vertex);
          if (p) {
            if (connected) ctx.lineTo(p[0], p[1]);
            else ctx.moveTo(p[0], p[1]);
          }
          connected = !!p;
        }
      }
      ctx.strokeStyle = color;
      ctx.lineWidth = thickness;
      ctx.stroke();
    }

    lines(data.grid, "#79eeff46", 0.76);
    lines(data.coasts, "#64ffff9c", 0.96);
    const dotColor = ctx.createRadialGradient(-54, -65, 8, 0, 0, radius);
    dotColor.addColorStop(0, "#d3ffff");
    dotColor.addColorStop(0.55, "#60faff");
    dotColor.addColorStop(1, "#19cce7");
    ctx.fillStyle = dotColor;
    ctx.beginPath();
    // Batch a few dozen circles per path to bound the tessellation cost.
    let count = 0;
    for (const vertex of data.land) {
      const p = project(vertex);
      if (!p) continue;
      const [x, y, z] = p;
      const r = 0.35 + z * 0.96;
      ctx.moveTo(x + r, y);
      ctx.arc(x, y, r, 0, tau);
      if (++count % 48 === 0) {
        ctx.fill();
        ctx.beginPath();
      }
    }
    ctx.fill();
    ring(0, 0, radius, "#76ffffd6", 1.2);
    ring(0, 0, radius - 3, "#4deafc69", 0.65);

    ctx.save();
    ctx.rotate(phase * 0.5 - 0.23);
    for (let i = 0; i < 4; i++) {
      const angle = (i * Math.PI) / 2;
      ring(0, 0, 199, "#89f8ff72", 0.86, angle + 0.04, angle + 1.34);
      ring(0, 0, 218, "#81e5f676", 0.72, angle + 0.72, angle + 1.33);
      ring(0, 0, 218, "#75fcffcf", 1.6, angle + 0.67, angle + 0.7);
      ring(Math.cos(angle) * 199, Math.sin(angle) * 199, 2, "#aaffff");
    }
    ctx.beginPath();
    for (let i = 0; i < 180; i++) {
      if (i % 45 < 2 || i % 45 > 36) continue;
      const angle = (i * tau) / 180,
        vx = Math.cos(angle),
        vy = Math.sin(angle);
      const r = i % 5 === 0 ? 212 : 206;
      ctx.moveTo(203 * vx, 203 * vy);
      ctx.lineTo(r * vx, r * vy);
    }
    ctx.strokeStyle = "#96f6ff8e";
    ctx.lineWidth = 0.95;
    ctx.stroke();
    ctx.restore();

    // Elliptical orbital path, faint through the globe and bright on the rim.
    ctx.save();
    ctx.rotate(-0.44 + (north.z + 0.208) * 0.16);
    ctx.beginPath();
    ctx.ellipse(0, 0, 243, 83, 0, 0, tau);
    const path = ctx.createLinearGradient(-240, 0, 240, 0);
    path.addColorStop(0, "#a4ffffda");
    path.addColorStop(0.21, "#3de9fc40");
    path.addColorStop(0.78, "#3de9fc40");
    path.addColorStop(1, "#a4ffffda");
    ctx.strokeStyle = path;
    ctx.lineWidth = 1;
    ctx.stroke();
    for (const angle of [0.34 + phase, 3.78 + phase]) {
      const x = 243 * Math.cos(angle),
        y = 83 * Math.sin(angle);
      glow(x, y, 10, [0, "#96ffffed"], [1, "#33eeff00"]);
      ring(x, y, 2.5, "#ffffff");
    }
    ctx.restore();

    const city = project(marker);
    if (!city) return;
    const [x, y, depth] = city;
    ctx.save();
    ctx.globalAlpha = Math.min(1, (depth - horizon) / 0.12);
    const fontSize = Math.min(25, Math.max(16, 6000 / width));
    ctx.font = "500 " + fontSize + 'px "IBM Plex Mono", monospace';
    // A short leader follows the city continuously through the centre.
    const endX = Math.min(263, x + 180);
    const textLeft = endX - 6 - ctx.measureText("Sydney").width;
    const endY = y + Math.max(31, fontSize + 18);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 26, endY);
    ctx.lineTo(endX, endY);
    ctx.strokeStyle = "#e9fbff";
    ctx.lineWidth = 1;
    ctx.stroke();
    glow(x, y, 30, [0, "#ffc878"], [0.16, "#ff7f04d9"], [1, "#ff6a0300"]);
    ring(x, y, 12, "#ffb14a", 1.5);
    ring(x, y, 5, "#ffac35");
    ring(x, y, 2.2, "#fff7d8");
    ctx.shadowColor = "#001019";
    ctx.shadowBlur = 6 * scale;
    ctx.strokeStyle = "#02131bbb";
    ctx.lineWidth = 4.5;
    ctx.strokeText("Sydney", textLeft, endY - 7);
    ctx.fillStyle = "#f4ffff";
    ctx.fillText("Sydney", textLeft, endY - 7);
    ctx.restore();
  }

  function resize() {
    width = canvas.clientWidth;
    if (!width || disposed) return;
    const pixels = Math.round(
      width * Math.min(2.5, window.devicePixelRatio || 1),
    );
    if (canvas.width !== pixels || canvas.height !== pixels) {
      canvas.width = pixels;
      canvas.height = pixels;
    }
    draw();
  }

  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  document.fonts?.ready.then(draw);
  return () => {
    disposed = true;
    observer.disconnect();
    motion.dispose();
  };
}

// Natural Earth 1:110m land, public domain. All exterior and interior rings.
// https://www.naturalearthdata.com/downloads/110m-physical-vectors/110m-land/
// Omit the duplicate closing point and pack longitude +180 and latitude +90
// as two unsigned 12-bit tenths of degrees, big endian, then base64 each ring.
const shoreline = [
  "S0BkSxBfSuBaSZBbSDBbR3BeR3BfRxBhSIBhSdBgSlBkSqBo",
  "DQBpC9BoCwBrCqBvCpBvCjByCjByCpB2C8B0DGBxDNBu",
  "VEB4VRBzVVBtVWBpVXBkVHBhU3BeUkBcUPBaT3BaTqBeTsBiUBBlUKBoUQBsUVBwUbBzUhB4UhB4UmB4U1B6",
  "JMClJZCjJlClJfCiJWCfJICgI+CjI+CjJACn",
  "IgClIwChIqCiIdCjIPClIPClIWCo",
  "MqC1M1CzNAC0NGCvM+CwMyCvMmCwMYCvMOCxMJC1MJC1MPC3McC1",
  "RbC+RdC6RbC2RYCyRMCxRBCvQ0CvQ5CzQtCyQiCwQaCzQaC3QlC7QlC7QsC8Q3C8Q6DBQ7DFQ7DNRADSRJDTRPDPRRDMRVDHRZDD",
  "S+ECS6EASyECSqEBSjD/ScD8SXD5SWD1SWDxSbDuSUDsSLDrSFDoR/DkR5DgR3DcR7DYSADVSIDTSQDQSUDMSWDISZDESeDBShC9SiC0SlCwSmCsSpCoSoCjSiCfScCcSPCaSLCXSECTR1CQRoCORcCMROCKRGCGQ2CFQkCGQUCFQECFQHCBQWB/QhB8QnB5QcB2QLB3P9B0P8BwP8BsQIBpQKBlQWBhQsBgQ+BdRMBaReBXR3BVSPBTSgBQSzBMS9BITCBETOBHTeBKTwBNUFBQUWBTUvBTVIBSVcBPViBTVwBWWKBXWdBZWwBbXFBcXbBeXrBhXjBkXfBoXfBrXMBrW3BpWkBpWhBtWiB1WnB3W1B5XGB7XSB+XeCBXnCFX1CHYCCIYJCJYZCKYnCLY0CNZACPZLCSZZCVZiCYZrCbZuCfZjChZnClZuCpZ4CqaDCtaNCwaVC0aaC5ahC7atC7ayC3a+C3a+C7bDC/bOC+bRC6bdC5bqC7b2C8cBC8cGC4cRC7cbC9cmC+cxC/c8DCdHDDdPDGdVDJddDHdnDIduDDd0DAeADCeEDGeODIebDIefDEenDIeyDJe+DJfJDJfUDIffDHfjDEfqDBf1DDgADDgMDDgXDDghDFgsDGg0DJg+DKhIDLhQDOhVDUhbDXhlDVhpDShyDQh8DQiDDNiKDKiVDNiYDRihDTisDWi1DXjBDZjJDbjRDejZDgjiDfjrDijyDlj7DlkEDnkFDrkODukWDvkgDxkpDykyDxk8DwlEDulFDplNDmlTDjlfDilmDfluDcl4DcmADemJDimSDgmcDfmlDdmvDdm5DdnBDSnBDQnADLm2DJmuDFmvDBm7DBm5C9m0C6mvC1m3CynDCxnOCznUC3nXC7ndC+njDBnlDEnrDJnxDKn8DLoGDMoQDNoVDRoYDVofDZopDboxDdo3Dho9DipEDkpODjpXDkphDlpsDkpzDnp4Dup8DrqADmqJDkqSDkqcDlqmDkqvDkq2Dlq+DkrGDirPDkraDkrjDlrtDkr0Dnr5DqsADtsMD0sTDzsaDwshDtsuDns4DmtBDmtMDotWDptfDstlDvtxDvt4DxuADvuFDsuMDpuXDpueDnuqDku2DjvBDkvJDnvPDqvYDrvhDqvsDpv1Dqv+DqwHDpwQDowZDqwkDswuDsw5DsxDDtxMDuxODzxPD3xVD0xXDwxaDsxeDoxnDmxyDnx/DnyIDoyVDoyfDoysDoy3Dny+Dky8DgzCDdzNDbzYDYzlDWzzDVz9DT0IDT0PDW0YDU0fDR0oDO00DN1ADM1FDI1QDG1YDC1jDB1uDB15DA2FDA2RDA2cC+2nC82xC624C323Cz2yCw2tCr2qCo2lCj2YCi2SCe2FCc2ACY16CV1yCR1uCN1sCK1rCF1rCB1xB91zB613B22KB12OBw18Bv1tBt1aBs1RBn1PBi1LBe1GBb1TBX1YBT1hBP1tBM17BJ2KBG2hBD2mA+3DA83FA73MA43oA63/A34QA14QAAAAAAAAA1ABA1AJA7AbA3AdA4AfA5AjA6AmA7AnA7ApA7AqA7A4A3BFA7BHA7BkA9BuA7BzA6CCA2CeA0C1AxDbAuD4AxEjAvE7AsFVAvFxAyFzA2FMA3ErA5EjA9EIA/EKBEEOBIERBLEPBQD/BSD3BWDoBZEABYEXBaEmBXE3BaFIBdFQBhFMBlE/BnExBqEcBrEKBsD3BtDwBxDjB0DbB4DYCDDdCCDmB/D3CAEHCBEPB9EfB+EsCAE5CDFECGFTCHFTCLFPCPFSCSFfCUFlCRF0CTGACVGOCVGbCWGpCZG0CbHACdHICcHPCcHdCdHrCbH4CbIGCdITCcIiCbIwCbI+CbJNCbJbCbJlCeJxCgJ+CeKKCfKVCjKbCgKfCcKlCZKvCcK7CYLJCXLUCULjCVLvCXL+CWMMCVMaCTMfCXMYCbMTCeMHCfMBCjL/CmL7CuMDCsMQCsMdCsMpCrMzCoM3CkNFCkNSClNfCnNsCoN2CmODCnOMCuOUCqOfCoOsCpO0ClPBClPNCkPZChPhClPlCpPvClP9CmQHCkQOCgQbChQlCjQwCmQ8CnRKCpRXCqRgCsRmCvRpC0RnC4RkC8RhC/ReDDRbDHRbDLRcDPRgDSRkDXRmDbRkDfRjDjRnDnRtDqRzDuR6DxSCD0SGD4SMD7SSD+ScD+SiEBSpEDSxEES4EHS+EKTGELTMEJTIEF",
  "RiFqRwFkR+FhR5FcRwFcRqFfRnFbRfFYRUFZRMFcRCFdQ1FjQrFoQdF0QmFyQ0FrRBFnRGFsRJFzRTF3RaF2RaF2ReFx",
  "S+GFTGGATEF9S2F6SyF+SpF5SkF+SwGES4GB",
  "nHGTm3GSm3GYm5Gcm5GenAGbnJGZnKGX",
  "y2HszAHpzFHqzNHszTHrzUHfzQHczPHUzMHXzFHQzDHQy8HRy2HZy1HgyvHoyvHt",
  "3KHr3MHn3UHr3WHn3WHi3THe3MHW3HHS3LHN3DHN27HK24HD2yG52qG02lGy2cGy2WG12LG22JG52OHB2bHL2hHN2pHQ2xHW23Hb28Hi2/Hl3BHq3IHv",
  "3aIa3hIQ3iIX3mIU3oIM3wIJ32II38IM4BIL3/IC38H830H93xH63yH13xHz3tHu3oHn3gHj3fHm3bHn3gHv3dH13SH53TH93aIA3bII3bIO3XIV3XIX3SIb3LIk3GIr3KIr3QIm3XIj",
  "2PKm2LKk2GKn1/Kr14Kx1yK41wK711K716K31/K02CKx2KKr",
  "4ALX4DLU4CLO37LN32LO31LT35LW39LV",
  "4KLc4DLa4CLe4HLg4KLg4QLj4QLe",
  "ABLfAALeAALjACLk",
  "2WLf2TLe2QLi2QLl",
  "2PLv2RLn2OLo2MLn2KLq2KLy",
  "j9L8j+LwkBLskALnj+Lkj7Lqj5Lnj7Lfj6Lbj3LZj2LQjyLFjtK3jnKkjjKWjfKLjXKIjOKEjIKHjAKKi+KPi9KYi5Kgi5Kni6Kvi/Kwi/K0jEK7jFLCjCLGjALNjALWjDLbjELijJLijPLkjTLmjXLmjdLsjlLyjoL3jnL7jrL6jwMBjxMHj0MMj3MHj6MD",
  "ykL6ynLzyuL2yxLyy2Luy1Lqy3Lhy4Lcy7Lby+LSy9LNzALGzLLBzSK8zYK4zXK2zdKvzhKlzlKnzpKizrKkztKZz0KTz5KP0BKH0DJ/0EJ60DJz0IJr0HJi0FJd0DJU0DJP0BJIz9I+z1I6zxIyzuItzrIkznIfzlIYzjIRzkIOzeIKzTIKzKIGzFICy/H+y3ICyxIEyyIJytIHykIAybIDyWIEyQIFyGIIyAIOx+IWx8Ibx3IfxtIgxwIlxuIsxpIlxgIjxmIpxnIvxrI0xqI7xiIyxcIvxYInxQIrxQIxxKI4xFI8xHI+w6JEwzJEwpJJwXJIwKJFv/JBv1JCvrI9viI6vgI1vdIxvUIxvOIwvFIyu+Ixu3IwuxIruuIrupIpukIludImuWImuMIsuGIuuGI0uLI1uNI3uNI7uOJCuNJIuIJSuGJYuGJduCJkuCJnt+Jrt8Jzt3J7t1J/t6J7t2KEt7KBt+J9t+KCt5KKt4KNt2KQt3KWt5KYt6Kdt5Kjt9Kqt+KjuCKquLKtuPKxuXK1ucK2ueK1umK4usK5uuK8uxK8u2K8vBK/vGLEvJLJvOLOvPLSvPLXvWLgvaLXvfLZvbLeveLjvjLhvkLovpLtvsLxvxLzvxL2v1L1v1L3v6L4v/L6wGL1wMLvwSLvwYLuwWL0wbL8wfL+weMBwiMHwoMKwtMJw2MLw2MQwuMTw0MVw6MSxAMOxIMMxLMNxRMKxXMMxbMMxdMNxiMIxfMDxbL/xYL/xZL7xWL2xSLxxTLuxbLoxjLlxoLixvLcxyLcx3LZx5LWyCLTyJLWyLLcyNLgyOLmyRLuyQLyyQL1yPL7yRMDySMFyRMIyTMNyVMTyVMWyZMZycMUydMOyfMNygMJyjMEykL+",
  "1dMb1gMY1ZMY1VMe1bMc",
  "u/Meu7MduuMku3Mmu8MjvAMg",
  "1RMh1NMh1GMi1EMk1FMo1MMm1PMk",
  "1ZMk1XMi1QMr1OMx1RMx1VMp",
  "vkMfvcMcvbMevcMhvgMnvqMrvrMtvzMwv6Mwv+MxwBMwv+MtvzMpvrMm",
  "ujMzunMwutMxuvMtukMrudMquXMqubMvugMw",
  "vVMzvUMuvFMru3Msu3Mwu/MyvFMvvMMv",
  "1HMx1HMv0/Mz06M202M604M708M41EM0",
  "0vM70tM60pM80lNA0lNC0rM+",
  "tGNAtZM/tcNDtuM/tyM4uBM2uNMwuCMst3MxtuMwtjMxtaMztOM3tHM4tDM2sxM6svM/smM/stNJs5NItBNFtFNE",
  "xLNGxGM/xFNHxHNKxJNOxLNL",
  "0fNA0cM/0YND0TNJ0RNR0TNS0UNP0XNM0bNG0gND",
  "z4NNzzNMzxNKzsNHzmNFzhNFzZNIzTNLzUNOzdNMziNNzkNSzlNSzmNNzsNNzvNRz0NUzzNaz5Nbz7NZz7NT",
  "wANhv9Nev2Ngv0Nkv+Nl",
  "whNlwkNdwcNiwUNiwONiwHNiwJNowWNo",
  "0DNX0ANUz+Naz8Nez4NhzyNmzrNpztNrzzNoz2Nmz6Nkz+Nf0CNc",
  "xFN4xINoxTNixbNtxmNzxvNzx4Nvx/NsyKNqybNjyuNdy1NYy6NTy8NNzMNHzPNCzGNBzIM6zRM0zXMpzdMpzdMlzkMjzhMhzsMdzrMazkMZziMczZMdzPMfzHMlzCMry8MzyvM4ynM1yhMyyiMqyaMnyVMoyKMpyBMxx3Mzx1MwxoMwxsM4xzM7xwNGxrNOxYNXxQNXxBNhw+Ncw6Nbw4Nfw4NjwwNow7NrxCNrxBNuwyNuwuN0wlN2whN7wvN9w0OAxEN8",
  "vsOSvkOIvdOGvTOIvDOIu6OGu4N/vBN2vHN6vZN+vZN5vUN7vQN1vHNxvRNkvPNhvYNVvYNPvSNMvONPvTNXvJNTvHNWvINavBNgvCNqu7Nnu8Nbu8NNu2NLuyNOu1NXuzNhuvNhusNouwNvuxN2u2OGu4OKvBORvJOOvVONvhONvrOU",
  "wPOPwOOHwJOIwIOBwMN8wJN7wFOBwCOOwEOWwHOawIOUwOOT",
  "sqNJsfNJsXNSsKNasGNgr+Nor5NvrxN9rpOGrmOOriOWrZOdrUOlrMOrrCO2rBO7rHO6rXO4rgOvrnOortOkr2OZsBOZsJOSsPOKsWOFsSN9sYN5scN5sdNyshNtsoNsstNlsrNZ",
  "ujOWuuONuiOMufOFufN8uWN1uVNruRNcuQNfuFNbuBNht6Nit1NltpNhtlNmteNmtWNntVN0tQN3tLN/tKOItLORtROYtYOVtgOXtiOftmOhtyOjt5Ort+OxuCO1uLO6uSPBuXPJubPJugPEuhPAunO9uwO6uvO2uoO2uqOxujOtudOkukOb",
  "v4PYv5PSv5PMv2PDvyPNvuPIvxPAvuO8viPCvfPJviPOvcPSvZPOvUPPvNPJvLPMvPPUvVPXvbPbvePWvmPZvoPevvPevuPmv2Phv3Pc",
  "o0PCorPAonPIolPWopPmowPho1Pao6PPo4PF",
  "SnPpSePoScPpSfPsSfPwSlPxSnPx",
  "vgPrvcPovZPhvWPevQPlvSPovUPrvVPxvbPxvZPrvhP0",
  "upPhucPYuhPfuoPluuPsuzP2u1PuuuPo",
  "vLP7vRP4vXP4vXP0vSPvvMPsvMPxvMP2",
  "vvP+vyPyvqP1vqPyvtPsvoPpvoPwvlPxvjP3vpP2vpP6vjQCvsQB",
  "vHQHvFP+vAQDu7QLvEQK",
  "vFQ9vLQ6vOQ9vPQ6vOQ2vRQvvPQnvJQjvHQbvJQTvPQSvTQTvgQOvfQIviQGvhQBvZQGvVQMvTQIvMQOvDQMu+QPu/QTvCQVu/QYu+QUu5Qau3Qeu3Qou7Qku8Q0u/Q9",
  "R4Q6R2Q4RuQ4RoQ3RoQ8RpQ9RxQ9R2Q8",
  "QHQ3QEQ1P+Q3P5Q6P6Q9P+Q9QAQ9QHQ8QMQ6QOQ3",
  "QyRLQ7RJQ8RLRERLRKRIRMRIRORFRURFRTRCRYRCRdQ+RZQ6RUQ8RQQ8RMQ8RLQ6RHQ6RFQ8RCQ7Q+Q0Q7Q2Q7Q4Q0Q6QwQ5QpQ6QlQ4QfQ7QgQ/QqQ9QxQ8Q1Q/QwRDQwRHQqRIQsRL",
  "tXQ/tPQ6tHQ9tGRGtLRKtWRNtcRNteRJtaRF",
  "D1RDDzRBDxRDDxRFDvRJDwRKDxRMDxRODxRPDyROD2RND4RMD5RLD8RHD8RHD4RE",
  "DvRSDsRSDqRUDpRVDpRVDqRWDtRVDwRU",
  "DoRYDoRXDjRXDjRY",
  "DfRZDfRZDeRZDbRZDZRbDZRcDcRdDdRd",
  "DPRgDNRfDKRhDLRhDMRiDORi",
  "PrRoPvRkP5RlP8RjQFRdQLRYQORYQURWQTRTQbRTQiRPQhRNQaRLQURLQNRMP+RLQFRQQBRTP7RTP3RWP1RcPvRcPmRePjRgPWRiPSRkPWRmPMRnPFRiPBRiO/RfO7ReO2RfO8RiO+RmPCRoPHRqPPRrPRRsPaRrPiRr",
  "QBRyP+RxP8R3P4R6P6SAP9SAQBR3",
  "vERou/Rgu6Rou5Rwu/R5vHSBvMR+vKR4",
  "P+SOPzSMPySQP3SRP+SQ",
  "QGSOQESHQCSIQDSNP+SRP+SS",
  "xKTZxMTWxGTQxCTTw9TRw6TLw0TOw0TTw5TZw/TXxDTc",
  "hiTphbTkhcTjhcTihSTehNTfhLTjhPTjhQTjhRTmhZTm",
  "f1Tpf6TmgCTmgKTmgJTkgPTlgOTif/Thf/TjfzTl",
  "ejUCegT6ehT3efTyeXT2eST3eET8eGUBeRUAecUB",
  "dkUgdqUZdpUMdkUMdgUJdcUMdcUYdaUedfUd",
  "yKT3yGTvyITqyDTjx2TfxkTexWTTxPTWxPTew9TcwyTXwmTXwwTPwpS/wjS6weS+wgTHwaTKwWTRwgTUwlTawvTfw2TmxKTpxVTnxfT5xmT0x1T+x6UCyBUOx/UayDUgyOUiyTUUyTUMyKUC",
  "doUqdkUidgUkddUrdfUudmUy",
  "ynU+yuU8y1VAy3U1ypUyygUoyQUvyLUkyAUkx+UuyDU1yOU2yRVEyUVMyfVB",
  "SLVWSTVUScVUSXVQSTVQSHVUSEVXSIVa",
  "SeVvSZVvSMVySDV3SGV4STV1SeVx",
  "I1VpIwVoIfVsIcVwITVzISV2IHV4IEV9IEWAIPV+IVV8IeV7IiV4InVzIxVv",
  "TXV/TQV2TXV6TdV3TaV0TjVxTnV0TxVwTuVpT1VrT2VmT6VfT1VXTxVWTqVYTsVgTqViTeVZTYVZTfVeTVVgTLVgS3VgS2VjS8VnS4VpTAVvTKV/TRWFTZWITeWITcWF",
  "HZWgHZWgHZWgHZWgHjWhHgWWHoWOHkWOHeWSHbWXHVWaHUWfHUWi",
  "ykV/yvVuygVxyaVjyjVYyjVRybVXyVVQyTVYyUViyTVtyVV0yWWCyQWLyRWZyaWeyWWiybWkydWdyhWTygWK",
  "bEWPayWJakWKasWVanWfa1Wna8WrbFWsbPWmbKWfbMWY",
  "eHWweBWod2Wud1WyeEW1",
  "EOW/EEW7D/W+D9XDEGXGEMXIESXHEXXE",
  "bqXObfXEbpXFb0XFbyW9bpW0bzWzb9WmcEWlcKWZcNWVcZWTcYWNcTWKcWWFcOWAcAWAbvV9bqV/bkV6bbV7bUV4bOV6bdWEbmWGbWWIbTWMbeWPbYWUbaWbbpWabrWgbkWmbYWobVWrbZWvbWWybQWtbQW3bLW8bOXGbWXObeXO",
  "CQXbCKXaCEXbB9XeCHXgCPXf",
  "PvXyPrXsPnXtPkXwPlXxPpX0PtX0",
  "PVX3PJXyPCXyPAX1PHX5PVX5",
  "BTYCBZYABfYBBnX+BxX9BwX8BpX6BhX8BdX+BUX9BSX+",
  "O0YVO2YQO7YSPBYPPMYMPYYJPYYEPgYFPnYBPeX+PPYBPJYFO/YAOxX7OtYAOgX/OoYEOqYMOtYV",
  "Z3YdZ1YWaAYPZzYIZWYBZNX/ZAYAYkYEYuYIYYYNYqYPYqYSYVYUYbYbYrYcY6YVZJYbZWYYZmYd",
  "QRYjQGYjQEYoQIYtQRYvQZYsQZYoQYYm",
  "AyYeA5YbA2YjBRYhBlYYBbYTBLYSBKYJBGYHA9YHA1YKAoYNAmYSAcYTAQYSALYVANYZABYXAGYSAAYOAAY2AYYuAzYk",
  "NMY3NFY0M4Y3MwY2MiY6MrY9MyZBM8Y/NCY9NFY7",
  "4QZI4FZI4DZL4QZP",
  "ANZJAAZIAAZPABZQAKZQAYZNAXZL",
  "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",
  "LzZiLqZcLbZjLeZkLrZk",
  "QNZfQNZcQDZdP4ZdPtZbPqZcPfZhPgZlPkZmP7Zl",
  "OmZgOuZZO3ZhPRZmPiZbPhZVP0ZYP+ZbQUZWQiZSQjZNQ2ZQRAZJRYZFRhZBRqY4RYYzRwYtR/YqSOYhSdYhSaYaSJYOR9YSRtYcRgYbRfYVRpYPR3YKR7YISBX+R+X3RxX5RYYBRmX5RxXzRyXvRXXzRCX5Q2X+Q5YBQqYGQcYLQcYIP/YGP2YKP9YRQQYRQkYTQhYWQlYbQxYlQvYpQrYtQcYyQHY1QOY3QDY+P6Y+PyZCPtY/PbY9O3ZAOhZDORZEOJZIOTZMOFZMOCZWOKZfOUZjOuZm",
  "McZmMoZkM6ZmM9ZjMzZeNDZaNBZRMwZNMnZOMgZRMHZZMHZcMcZbMRZi",
  "ykZgyVZgyAZhx/ZiyIZmyVZnyjZj",
  "NkZcNZZUNOZVNIZdNIZiNNZnNXZpNsZpN/ZnNwZe",
  "JTZOI5ZJI0ZNIdZTIgZWIoZeIxZlInZrJJZsJXZqJwZqJ6ZnKFZjJ4ZgJgZZJTZS",
  "zrZzzgZvzQZwy9Z0zAZ3zSZ1",
  "NgZyNaZuNMZvNAZxNFZ2NTZ4NcZ1",
  "yzZ4yrZwyGZwx2ZuxiZ1xnZ7x0Z9yPZ9",
  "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",
  "NeaLNZaLNGaMNEaONYaONfaM",
  "K6aNKnaKKZaNKhaRKvaSK9aQ",
  "f/aPfpaKfXaNfeaPfYaTftaVfxaR",
  "K/aWKzaUKjaUKjaWKtaYKyaY",
  "NKaRM7aPMzaRMuaVMuaZM7aYNAaYNMaU",
  "MfaTMjaPMTaQMDaTLsaUL2aXLqaZLpadL9acMYaY",
  "sjaTrqaPr9acsFadsMadsmaX",
  "e/ahffaafGaWfBaOe4aMezaEenaEeSaKebaNeMaQd4aZdwaheMakeRahefahejakeyal",
  "gGaogaalgLaffuaefRagfPaifBaje2anfVaqfjaoftar",
  "kHapj6aojxanjwamjkakjZamjfaqjIaqjcasjrasjtapjzasj8atkLar",
  "rvaZraaYq+aaqtaeqlalqYanqyaurHaxrbarryai",
  "OiahOuadOgaaOOaTN8aSNnaTNcaYNdabNlaeNSaeNHahNBamNIaqNPatNZauNVawNsaxN5arOKapOaan",
  "RbbDR2bCSLbBSea+Sda8SFa3Rsa1RjazR5azRiatRRaqRAaiQsagQlaeQHadQVacQOaaQWaVQNaSP9aPP4aLPqaIPsaGP9aGP9aEPiZ+PIaBOrZ/OcaAOJaBOIaGOaaIOVaPOcaQO2aLOpaSOYaUOgaYOyaaO1adOnahOjanO+amPGalPWapO/aqOcapOKatOCaxN2a0N0a3ODa5OPa5Oia7Oxa/O9a+PIa7PQbBPdbCPvbDQObEQTbDQwbERFbE",
  "X5bHY4a/Yla7X/a7XJa6XOa4Xxa5YQa2Yja5Yra1YgawY6azZqa3aIa1aOaxZlaqZgaoZAamZXalZLaeZDaYZDaMZPaGZAaFYvaCZCZ9ZEZ0Y5Z0ZGZrYwZqY8ZmY4ZjYqZhYcZhYpZaYpZWYVZaYQZXYeZVYrZPYuZHYdZFYVZJYJZOYMZIYAZCYbZCYpZBYOY5XzYxXVYtXKYtXAYpWyYfWcYYWWYXWIYVV6YTVxYMVxYFVsX/VcX3VgXvVbXnVWXdVIXcU5XlUlXlUcXqUVX0UEYAT/YHT9YQTvYZTzYgTsYkT2YwUFYzUJY3ULY/UAY8T6Y6TxY5TlY8TkZDToZITyZIUGZGT1ZMTsZPTiZOTaZRTlZaTfZeTXZkTLZvS+ZzS+Z3SjZ9SOZ+RzZ9RbZ9RPaAQ+aGRYaJRsaKRCaMQraQQsaURSaZR3aeR7aiRgalRoapSLawSaaxSVa2Sta4TMa6Tra6T2a3UQa8Uoa5U2a4VLa1Uza6U0a+VWbEV5bEWGbHWpbI",
];
