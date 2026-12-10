/**
 * Original Panelcraft location studies. All coordinates are in a 960 × 540
 * artboard and all paint is inline so a study can be nested in an exported SVG.
 */
const rect = (x, y, width, height, fill, extra = '') =>
  `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="${fill}" ${extra}/>`;
const ellipse = (x, y, rx, ry, fill, extra = '') =>
  `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" ${extra}/>`;
const path = (d, fill, extra = '') => `<path d="${d}" fill="${fill}" ${extra}/>`;
const line = (x1, y1, x2, y2, color, width = 1, extra = '') =>
  `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="${width}" ${extra}/>`;
const repeat = (count, draw) => Array.from({length: count}, (_, i) => draw(i)).join('');
const group = (body, extra = '') => `<g ${extra}>${body}</g>`;
const dot = (x, y, r, fill, extra = '') => ellipse(x, y, r, r, fill, extra);
const mid = (a, b, t) => a + (b - a) * t;
const pick = (list, i) => list[i % list.length];

function noise(index, salt = 1) {
  const n = Math.sin((index + 71) * 127.1 + salt * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function blend(a, b, progress) {
  return '#' + [1, 3, 5].map(offset =>
    Math.round(mid(parseInt(a.slice(offset, offset + 2), 16), parseInt(b.slice(offset, offset + 2), 16), progress))
      .toString(16).padStart(2, '0')
  ).join('');
}

function wash(top, bottom, height = 540) {
  return repeat(42, i => {
    const y = Math.floor(i * height / 42);
    return rect(0, y, 960, Math.ceil((i + 1) * height / 42) - y, blend(top, bottom, i / 41));
  });
}

function flecks(salt, count, range, color, size = 1.5, opacity = 0.35) {
  const [x, y, w, h] = range;
  return repeat(count, i => dot(
    Math.round(x + noise(i, salt) * w), Math.round(y + noise(i, salt + 1) * h),
    Number((0.25 + noise(i, salt + 2) * size).toFixed(1)), color,
    `opacity="${(opacity * (0.25 + noise(i, salt + 3) * 0.75)).toFixed(2)}"`
  ));
}

function glow(x, y, radius, color) {
  return repeat(12, i => dot(x, y, radius * (1 - i / 13), color, `opacity="${0.015 + i * 0.003}"`));
}

function skyline(baseline, seed, color, light, scale = 1, spacing = 37) {
  return repeat(Math.ceil(960 / spacing) + 1, i => {
    const x = i * spacing;
    const h = (24 + Math.round(noise(i, seed) * 119)) * scale;
    const w = spacing - 4 + Math.round(noise(i, seed + 1) * 9);
    const top = baseline - h;
    const rooftop = noise(i, seed + 7) > 0.62
      ? rect(x + 7, top - 7, Math.min(18, w - 9), 8, color)
        + line(x + 12, top - 6, x + 12, top - 14, color) : '';
    const windows = light && repeat(Math.floor(h / 12), row =>
      repeat(Math.floor(w / 8) - 1, col =>
        noise(row * 13 + col, seed + i * 2) > 0.61
          ? rect(x + 5 + col * 8, top + 7 + row * 11, 2 + (col % 2), 3, light, 'opacity=".56"') : ''
      )
    );
    return rooftop + rect(x, top, w, h + 2, color) + (windows || '');
  });
}

function ridge(y, seed, paint, rate = 24, relief = 90) {
  let points = `M0 ${y}`;
  for (let x = 0; x <= 960; x += rate) {
    const height = Math.round((0.45 + Math.sin(x / 121 + seed) * 0.26 + noise(x + seed, seed) * 0.29) * relief);
    points += ` L${x} ${y - height}`;
  }
  return path(`${points} L960 540H0Z`, paint);
}

function pine(x, foot, height, paint, detail) {
  const s = height / 100;
  return group(
    rect(-2, -44, 4, 47, paint) +
    path('M0 -100 17 -69 10 -71 25 -49 15 -52 33 -29 22 -34 42 -8 0 -14 -41 -8 -24 -31 -33 -28 -17 -53 -24 -49 -10 -73 -17 -70Z', paint) +
    (detail ? path('M0 -93 6 -71 2 -73 14 -49 9 -52 23 -28 16 -32 29 -13 0 -18Z', detail, 'opacity=".55"') : ''),
    `transform="translate(${x} ${foot}) scale(${s})"`
  );
}

function plant(x, foot, scale = 1, leaves = '#526d54', pot = '#9e583f') {
  return group(
    ellipse(0, -5, 26, 5, '#222d36', 'opacity=".24"') +
    path('M-18 -34H18L12 -5H-12Z', pot) + rect(-20, -35, 40, 5, blend(pot, '#ffffff', .18), 'rx="2"') +
    path('M0 -36C-4 -54 -20 -67 -24 -90Q-5 -84 0 -63Q-2 -93 11 -105Q24 -84 5 -62Q21 -83 37 -82Q29 -61 7 -49Q25 -55 34 -48Q20 -36 0 -36Q-16 -44 -31 -46Q-26 -61 -5 -49Z', leaves) +
    path('M1 -36Q-1 -67 12 -94M3 -52Q15 -65 30 -76M0 -53Q-8 -69 -18 -81', 'none', `stroke="${blend(leaves, '#ffffff', .4)}" stroke-opacity=".62" stroke-width="1.2"`),
    `transform="translate(${x} ${foot}) scale(${scale})"`
  );
}

function indoor(wall, floor, trim, light) {
  return wash(wall, blend(wall, '#ffffff', .2), 390)
    + path('M0 392H960V540H0Z', floor)
    + rect(0, 387, 960, 9, trim)
    + line(0, 397, 960, 397, blend(floor, '#000000', .23), 2)
    + repeat(8, i => line(-650 + i * 314, 540, 300 + i * 63, 393, light, 1, 'opacity=".24"'))
    + repeat(5, i => line(0, 403 + i * i * 6, 960, 403 + i * i * 6, light, 1, 'opacity=".22"'));
}

function windowFrame(x, y, w, h, frame, outdoors) {
  return group(
    rect(-10, -10, w + 20, h + 25, '#242335', 'rx="3" opacity=".14"') +
    rect(0, 0, w, h, frame, 'rx="3"') +
    `<svg x="8" y="8" width="${w - 16}" height="${h - 16}" viewBox="0 0 300 180" preserveAspectRatio="xMidYMid slice" overflow="hidden">${outdoors}</svg>` +
    rect(w / 2 - 2, 3, 5, h - 5, frame) + rect(3, h / 2 - 2, w - 5, 5, frame) +
    rect(-8, h - 2, w + 16, 9, frame, 'rx="2"'),
    `transform="translate(${x} ${y})"`
  );
}

const morningWindow = rect(0, 0, 300, 180, '#b6d7da')
  + ellipse(223, 36, 28, 28, '#fff1c4')
  + path('M0 107Q53 90 100 113T201 107T300 98V180H0Z', '#a6b8a3')
  + path('M0 139Q101 101 164 147Q234 123 300 150V180H0Z', '#77977d')
  + path('M20 0H42L0 113V76ZM279 0H295L234 180H216Z', '#ffffff', 'opacity=".22"');

const nightWindow = rect(0, 0, 300, 180, '#39345f')
  + flecks(66, 24, [0, 0, 300, 102], '#f8e1ca', .8, .78)
  + dot(235, 37, 16, '#f5cdaf') + dot(242, 30, 15, '#39345f')
  + group(skyline(179, 9, '#27274b', '#eea98b', .68, 36), 'transform="scale(.34 1)"')
  + path('M22 0H32L0 96V68ZM264 0H272L220 180H213Z', '#ddd8ff', 'opacity=".15"');

function station() {
  const city = skyline(297, 4, '#614968', '#ffa67a', .81, 37)
    + skyline(302, 21, '#302d4e', '#e7a1a2', .64, 34);
  const stationRoof = path('M0 0H960V87L618 103 385 73 0 44Z', '#191e38')
    + path('M0 43 385 73 618 103 960 87V97L617 115 383 85 0 56Z', '#4d4059')
    + path('M0 0H372L624 92 439 70 0 33Z', '#222640')
    + line(0, 13, 443, 69, '#37364d', 3)
    + line(270, 0, 546, 83, '#34354b', 3);
  const rails = path('M0 332 960 268 960 375 0 437Z', '#1d1c32')
    + line(8, 356, 960, 291, '#7c6273', 7)
    + line(0, 383, 960, 310, '#100f25', 10)
    + line(0, 385, 960, 312, '#916b78', 3)
    + repeat(19, i => {
      const x = i * 63 - 42;
      const y = 387 - i * 4.6;
      return line(x, y, x + 111, y - 32, '#55455a', 2);
    });
  const platform = path('M0 426 960 346V540H0Z', '#4b3e57')
    + path('M0 451 960 365V540H0Z', '#53455d')
    + path('M0 472 960 387V540H0Z', '#5b4a60')
    + path('M0 460 960 374V382L0 478Z', '#7d5e70', 'opacity=".5"')
    + path('M0 438 960 355V361L0 447Z', '#e6a96c')
    + path('M0 442 960 357 960 361 0 450Z', '#ae704f')
    + repeat(36, i => line(i * 29 - 20, 442 - i * 2.56, i * 29 - 16, 447 - i * 2.64, '#fae0a2', 1, 'opacity=".66"'))
    + repeat(7, i => line(0, 464 + i * 19, 960, 380 + i * 17, '#ad7f87', 1, 'opacity=".3"'))
    + repeat(16, i => line(i * 72 - 96, 540, i * 42 + 284, 417 - i * 3.8, '#242137', 1, 'opacity=".37"'));
  const glowLights = glow(609, 280, 60, '#f69965') + glow(702, 257, 54, '#ef945d');
  const train = path('M432 261Q459 237 505 230L960 151V326L518 360Q467 363 435 340Q415 324 417 298Q418 275 432 261Z', '#747285')
    + path('M432 261Q461 240 508 238L960 164V182L517 263Q466 263 431 285Z', '#a0999e')
    + path('M418 291Q444 267 510 263L960 184V269L513 325Q447 330 420 312Z', '#312c49')
    + path('M420 311Q450 325 511 318L960 267V281L513 337Q446 342 423 325Z', '#c07271')
    + path('M432 336Q469 350 512 348L960 305V326L518 360Q466 363 435 340Z', '#51495f')
    + path('M432 280Q453 265 487 265V305Q451 311 431 301Z', '#362f57', 'stroke="#1d233d" stroke-width="3"')
    + path('M436 285Q457 273 483 271V282Q455 284 438 294Z', '#6a587c')
    + path('M499 269 519 268V315L498 317Z', '#b0a0a2')
    + line(507, 271, 507, 315, '#3b3b52', 2, 'opacity=".78"')
    + repeat(6, i => {
      const x = 535 + i * 71;
      const y = 263 - i * 12.6;
      return path(`M${x} ${y}l56 -10v40l-56 7Z`, pick(['#ffc184', '#e59b78', '#f3b47b'], i), 'stroke="#272940" stroke-width="4" stroke-linejoin="round"')
        + path(`M${x + 7} ${y + 24}l25 -27 8 -1 -25 28Z`, '#fff0b8', 'opacity=".24"')
        + line(x + 41, y - 6, x + 41, y + 39, '#9e695d', 2, 'opacity=".6"')
        + path(`M${x + 12} ${y + 43}q5 -13 15 -13t14 8z`, '#956271', 'opacity=".54"');
    })
    + dot(445, 322, 4.2, '#ffe5a6') + dot(482, 326, 3.9, '#ffe5a6')
    + dot(445, 322, 2, '#fff7d8') + dot(482, 326, 2, '#fff7d8')
    + path('M444 326q22 7 41 4', 'none', 'stroke="#352d44" stroke-width="2"');
  const stationDetails = path('M69 70 89 71 89 426 70 430Z', '#28253c')
    + path('M76 86 82 85 82 417 76 419Z', '#594962')
    + path('M0 118 170 137 170 145 0 132Z', '#323049')
    + path('M88 136 172 145 172 186 88 181Z', '#22233b', 'stroke="#68566b" stroke-width="2"')
    + line(103, 150, 149, 154, '#eabc93', 2)
    + line(111, 163, 158, 166, '#c5a288', 1)
    + path('M25 399 132 394 145 401 141 409 30 417Z', '#30283e')
    + path('M29 375 126 369 132 373 131 391 31 397Z', '#5d4354', 'stroke="#332a42" stroke-width="3"')
    + path('M39 394 39 425 34 427 34 395ZM127 390 127 413 121 414 121 391Z', '#29273d');
  const ceilingLight = glow(595, 101, 54, '#f3bd92')
    + path('M539 85 654 94 654 100 539 92Z', '#fff0c7')
    + line(541, 93, 654, 101, '#e6a37c', 2);
  return wash('#262945', '#bb758b', 404)
    + flecks(4, 69, [0, 70, 960, 185], '#e9d1d1', 1.1, .66)
    + path('M0 167Q158 132 334 178Q411 200 518 186Q685 159 960 210V229Q671 195 519 214Q404 232 303 206Q158 171 0 198Z', '#d48e98', 'opacity=".29"')
    + path('M0 231Q122 212 267 229L412 238Q272 245 171 240T0 250Z', '#ef9d9a', 'opacity=".25"')
    + dot(317, 177, 45, '#f6a998', 'opacity=".17"')
    + dot(317, 177, 30, '#f5bd9c')
    + path('M264 170Q303 169 325 173T365 171V178Q334 181 302 177T268 179Z', '#c97991', 'opacity=".59"')
    + city + path('M0 304Q200 290 485 295T960 269V331H0Z', '#282740')
    + repeat(4, i => path(`M0 ${204 + i * 9} Q390 ${233 + i * 10} 960 ${157 + i * 11}`, 'none', 'stroke="#24243d" stroke-width="1.2" opacity=".55"'))
    + rails + glowLights + train + platform
    + glow(445, 322, 31, '#faca87') + glow(482, 326, 28, '#ffcc86')
    + path('M429 337 544 423 312 448 438 337Z', '#f8ad79', 'opacity=".082"')
    + path('M655 366 780 395 577 416 613 369Z', '#f4a073', 'opacity=".085"')
    + stationRoof + ceilingLight + stationDetails
    + flecks(91, 180, [0, 463, 960, 77], '#c2a0b9', .95, .26);
}

function carriage() {
  const vanishing = [479, 224];
  const leftWindows = repeat(4, i => {
    const ratio = 1 - i * .18;
    const x = 5 + i * 82;
    const w = 65 * ratio;
    const h = 161 * ratio;
    const y = 137 + i * 16;
    return path(`M${x} ${y}l${w} 13v${h}l-${w} 14Z`, '#272c4d', 'stroke="#aa9088" stroke-width="4"')
      + path(`M${x + 3} ${y + h * .68}l${w - 7} 2v${h * .23}l-${w - 7} 12Z`, '#6a4e71')
      + line(x + 6, y + h * .63, x + w - 7, y + h * .61, '#eea794', 2)
      + line(x + 4, y + h * .7, x + w - 12, y + h * .68, '#ffc188', 1);
  });
  const seats = repeat(4, i => {
    const x = 377 - i * 111;
    const y = 338 + i * 34;
    const s = .44 + i * .27;
    return group(
      path('M0 0 0 -57Q0 -64 10 -66L82 -77Q93 -78 92 -67L93 -9 120 1 112 40 14 42Z', '#7d4a61', 'stroke="#392d48" stroke-width="3"')
      + path('M5 -57 84 -71 84 -18 6 -7Z', '#bd7181')
      + path('M9 -4 93 -14 118 0 35 14Z', '#e09996')
      + path('M35 14 118 0 114 15 40 30Z', '#a05c71')
      + line(32, 34, 25, 51, '#36293e', 5),
      `transform="translate(${x} ${y}) scale(${s}) rotate(-2)"`
    );
  });
  const reflect = body => group(body, 'transform="translate(960 0) scale(-1 1)"');
  return wash('#32263e', '#866066')
    + path('M0 0H960L610 145H350Z', '#513845')
    + path('M0 540H960L584 305H372Z', '#705464')
    + repeat(12, i => line(i * 105 - 99, 540, ...vanishing, '#3a3349', 1.8, 'opacity=".68"'))
    + path('M0 0 352 142 376 328 0 486Z', '#9f706c')
    + reflect(path('M0 0 352 142 376 328 0 486Z', '#ab7b71'))
    + path('M0 96 350 173 352 187 0 143Z', '#d2967d')
    + reflect(path('M0 96 350 173 352 187 0 143Z', '#d69c82'))
    + leftWindows + reflect(leftWindows)
    + path('M0 381 376 304V329L0 489Z', '#725360')
    + reflect(path('M0 381 376 304V329L0 489Z', '#77565f'))
    + rect(363, 137, 235, 198, '#725261', 'rx="12" stroke="#362940" stroke-width="5"')
    + rect(406, 155, 149, 177, '#ad786e', 'rx="52" stroke="#4f3c4a" stroke-width="6"')
    + rect(424, 171, 112, 77, '#3f385a', 'rx="34"')
    + path('M430 229 522 180 531 197 458 239Z', '#af8793', 'opacity=".49"')
    + line(424, 258, 537, 258, '#624657', 3)
    + ellipse(481, 357, 119, 15, '#e8a379', 'opacity=".25"')
    + seats + reflect(seats)
    + repeat(5, i => {
      const n = 1 - i * .17;
      return rect(480 - 193 * n, 20 + 29 * i, 386 * n, 7 * n, '#ffe3aa', 'rx="3"')
        + line(480 - 196 * n, 24 + 29 * i, 480 + 196 * n, 24 + 29 * i, '#fcc69d', 13 * n, 'opacity=".27"');
    });
}

function cityCrossing() {
  return wash('#262848', '#87566c')
    + dot(496, 143, 48, '#e19a93', 'opacity=".25"')
    + skyline(334, 17, '#6d5576', '#f8bc9c', 1.43, 30)
    + skyline(335, 23, '#45405e', '#eda390', 1.32, 45)
    + path('M0 314 375 297 584 297 960 321V540H0Z', '#282c46')
    + path('M0 406 391 305 573 304 960 402V540H0Z', '#383650')
    + path('M0 415 388 318 570 317 960 410', 'none', 'stroke="#7e6677" stroke-width="3"')
    + path('M0 0 311 118 320 331 0 428Z', '#252741')
    + path('M0 19 308 127 307 177 0 104Z', '#37344e')
    + path('M960 0 669 128 655 326 960 426Z', '#292843')
    + path('M960 60 668 141 666 191 960 140Z', '#44334d')
    + repeat(7, i => {
      const x = i * 45;
      const y = 125 + i * 11;
      return path(`M${x} ${y}l33 9v78l-33 -6Z`, pick(['#754f72', '#9f5d77', '#6f5879'], i), 'stroke="#24263d" stroke-width="4"')
        + path(`M${960 - x} ${y + 25}l-33 8v76l33 -5Z`, pick(['#e39484', '#8f5c74', '#bb7374'], i), 'stroke="#25253d" stroke-width="4"');
    })
    + path('M16 215 168 232 168 268 16 270Z', '#422e55', 'stroke="#e689a8" stroke-width="3"')
    + path('M29 249 40 237l11 16 13-12 12 15m16-12h24m-24 8h34', 'none', 'stroke="#fbb2bf" stroke-width="2.7" stroke-linecap="round"')
    + path('M787 204 913 182V231L787 246Z', '#433754', 'stroke="#f0ac8d" stroke-width="3"')
    + path('M803 225 816 211 832 219 849 203 869 216 889 199', 'none', 'stroke="#ffddaa" stroke-width="2.5" stroke-linecap="round"')
    + glow(907, 346, 99, '#d27d75') + glow(37, 319, 119, '#db81a5')
    + repeat(11, i => {
      const x = 58 + i * 77;
      return path(`M${x} 492l44 -1 18 -37 -40 1Z`, '#cbb7bc', 'opacity=".53"');
    })
    + repeat(44, i => {
      const x = noise(i, 39) * 955;
      const y = 374 + noise(i, 57) * 170;
      return line(x, y, x + 9 + noise(i, 45) * 67, y - 2, pick(['#f6a68f', '#cc76ac', '#8b80af', '#a55771'], i), 1.5, 'opacity=".32"');
    })
    + repeat(37, i => {
      const x = noise(i, 16) * 960;
      const y = noise(i, 47) * 440;
      return line(x, y, x - 8, y + 23, '#f8d2da', 1, 'opacity=".19"');
    });
}

function cafe() {
  const trim = '#824d45';
  const cups = repeat(17, i => {
    const x = 607 + i % 9 * 29;
    const y = i < 9 ? 168 : 211;
    const paint = pick(['#eedebc', '#cc836f', '#80a59a'], i);
    return path(`M${x} ${y}h15l-2 15h-10Z`, paint) + ellipse(x + 15, y + 6, 5, 4, 'none', `stroke="${paint}" stroke-width="2"`);
  });
  return indoor('#bea283', '#827269', '#735a51', '#cfac90')
    + windowFrame(53, 73, 375, 256, trim, morningWindow)
    + rect(588, 102, 316, 122, '#a77c65', 'rx="3"')
    + repeat(3, i => rect(578, 140 + i * 41, 334, 6, trim, 'rx="2"'))
    + cups
    + rect(566, 273, 358, 123, '#745049', 'rx="5"')
    + repeat(14, i => line(586 + i * 23, 289, 586 + i * 23, 382, '#bc8869', 1))
    + rect(553, 263, 378, 19, '#4f4847', 'rx="5"')
    + rect(703, 208, 107, 54, '#53545b', 'rx="7"')
    + rect(713, 217, 85, 24, '#8f9b95', 'rx="3"')
    + rect(753, 248, 31, 14, '#dfb496', 'rx="3"')
    + repeat(3, i => {
      const x = 164 + i * 275;
      return line(x, 0, x, 87, '#756050', 3)
        + path(`M${x - 32} 94q32 -42 64 0Z`, '#856156')
        + ellipse(x, 94, 32, 5, '#ffd99b') + glow(x, 100, 51, '#ffda99');
    })
    + ellipse(301, 464, 167, 34, '#644d4c', 'opacity=".34"')
    + path('M177 356 189 355 176 473 166 473ZM417 356 429 358 439 474 428 474Z', '#684847')
    + ellipse(300, 358, 137, 30, '#684747') + ellipse(300, 350, 141, 28, '#b27857')
    + ellipse(265, 348, 25, 6, '#ebcca7')
    + path('M250 327H275L271 347H254Z', '#d79b7f')
    + ellipse(262, 327, 13, 4, '#f4c3a7')
    + plant(471, 396, .85, '#597769', '#bc7961');
}

function apartment() {
  return indoor('#a69c9b', '#735c65', '#594b61', '#ceab9f')
    + windowFrame(685, 59, 214, 229, '#68576d', nightWindow)
    + path('M657 40H716L701 317H638Q650 248 657 40ZM877 40H915Q927 190 934 317H880Z', '#c39b9a')
    + path('M672 44H692L681 314H660ZM894 44H903L920 313H903Z', '#dfb0a4', 'opacity=".48"')
    + rect(111, 96, 96, 137, '#705b6e', 'rx="3"')
    + rect(119, 104, 80, 121, '#ddccae')
    + dot(153, 145, 19, '#bc715f')
    + path('M126 213 153 167 192 213Z', '#908576')
    + rect(227, 78, 138, 103, '#705b6e', 'rx="3"')
    + rect(235, 85, 122, 89, '#dbbaac')
    + path('M236 171 255 103 287 134 335 102 354 171Z', '#8f8790')
    + ellipse(493, 471, 298, 40, '#c0988c', 'opacity=".44"')
    + path('M114 403 130 465H157L160 405ZM560 405 561 461H583L599 401Z', '#453848')
    + rect(110, 288, 493, 155, '#476a73', 'rx="34"')
    + rect(134, 279, 208, 106, '#688c8c', 'rx="23"')
    + rect(354, 279, 225, 106, '#608485', 'rx="24"')
    + rect(129, 365, 454, 52, '#7f9a91', 'rx="18"')
    + rect(326, 365, 4, 51, '#63827f', 'rx="2"')
    + rect(97, 333, 68, 87, '#668986', 'rx="18"')
    + rect(551, 331, 69, 88, '#5b7e7c', 'rx="18"')
    + path('M171 301q30 -7 66 3l14 61q-36 -5 -74 4z', '#c18778')
    + path('M525 302q-27 -5 -57 1l-13 63q37 -6 73 1z', '#d9b184')
    + plant(773, 424, 1.6, '#64816c', '#b37b70')
    + line(861, 293, 861, 445, '#524652', 5)
    + ellipse(861, 444, 31, 6, '#56505b')
    + path('M823 291 838 232H882L901 291Z', '#f1cb9a')
    + glow(863, 294, 93, '#ffca83');
}

function classroom() {
  const desk = (x, y, s) => group(
    path('M-53 -1H-42L-43 50H-50ZM45 0H55L58 50H49Z', '#6d635a')
    + path('M-59 -9 -41 -27H56L71 -9V0H-59Z', '#b78769')
    + path('M-57 -9 -41 -25H56L70 -9Z', '#ddbc92')
    + path('M-18 -21 19 -21 24 -13H-22Z', '#f5e2bb') + line(4, -21, 5, -14, '#b4aaa1'),
    `transform="translate(${x} ${y}) scale(${s})"`
  );
  return indoor('#bcbba7', '#9e8974', '#82715f', '#e4c9aa')
    + windowFrame(48, 73, 204, 241, '#796c56', morningWindow)
    + path('M57 317 270 266 475 540H284Z', '#f8e4ac', 'opacity=".2"')
    + rect(331, 88, 481, 235, '#806d54', 'rx="5"')
    + rect(342, 99, 459, 211, '#4a6864', 'rx="2"')
    + rect(327, 309, 491, 11, '#a59170', 'rx="4"')
    + path('M399 240Q413 219 430 226T467 217T504 213m-102 20 102-20m-26 32 130-1m12-43 24-30 34 23-16 31z', 'none', 'stroke="#d9d4ad" stroke-width="3" opacity=".67" stroke-linecap="round"')
    + dot(857, 111, 31, '#7c6c5c') + dot(857, 111, 26, '#eee7cc')
    + line(857, 111, 842, 111, '#5f625d', 2) + line(857, 111, 863, 96, '#5f625d', 2)
    + rect(382, 309, 24, 6, '#e7c799', 'rx="2"')
    + desk(268, 398, .84) + desk(484, 398, .84) + desk(697, 398, .84)
    + desk(141, 478, 1.13) + desk(458, 484, 1.2) + desk(777, 488, 1.25);
}

function office() {
  const towers = rect(0, 0, 300, 180, '#b5cfd4')
    + path('M0 95H24V73H55V138H77V55H96V45H124V127H145V36H175V99H194V67H231V139H250V55H268V44H294V180H0Z', '#718fa0')
    + repeat(38, i => {
      const x = 4 + noise(i, 38) * 293;
      const y = 102 + noise(i, 61) * 71;
      return rect(x, y, 3, 5, '#cbdbd3', 'opacity=".8"');
    });
  return indoor('#aebec2', '#86979b', '#6f838e', '#c4c8bf')
    + windowFrame(38, 43, 426, 305, '#728a97', towers)
    + windowFrame(492, 43, 426, 305, '#728a97', towers)
    + path('M99 348 304 348 578 540 343 540Z', '#e4d9b0', 'opacity=".17"')
    + ellipse(519, 454, 308, 40, '#4e6a78', 'opacity=".29"')
    + path('M247 363 266 365 248 469H233ZM723 365 742 363 764 467H747Z', '#556979')
    + path('M255 328H716L789 364H193Z', '#b2a091')
    + path('M193 364H789V385H193Z', '#716d72')
    + rect(454, 263, 126, 77, '#4b586b', 'rx="5"')
    + rect(461, 270, 112, 63, '#7c9fa3', 'rx="3"')
    + path('M479 330 532 269 559 269 503 331Z', '#a6c2bb', 'opacity=".4"')
    + rect(510, 338, 13, 13, '#5b6270') + ellipse(518, 352, 24, 4, '#727180')
    + rect(677, 356, 38, 4, '#dcd3af')
    + plant(118, 412, 1.21, '#688a77', '#a68e86')
    + plant(872, 404, 1.14, '#5b7f76', '#b6a39b');
}

function hospital() {
  return indoor('#bfd2cc', '#a7beb9', '#809b97', '#e4e7d7')
    + rect(617, 55, 241, 296, '#6e9297', 'rx="4"')
    + rect(625, 61, 225, 288, '#9ab9b8', 'rx="3"')
    + rect(662, 88, 154, 96, '#e5e6d4', 'rx="4"')
    + rect(728, 104, 19, 65, '#bd817a', 'rx="2"')
    + rect(705, 127, 65, 19, '#bd817a', 'rx="2"')
    + rect(807, 236, 27, 5, '#668993', 'rx="2"')
    + path('M0 18H466L485 32H0Z', '#759397')
    + repeat(11, i => {
      const x = 10 + i * 42;
      return path(`M${x} 34h29q5 62 0 119l7 211q-18 9 -36 0l4-161q-6-87 -4-169Z`, pick(['#e1e8d6', '#c9dbc9', '#d5e2ce'], i));
    })
    + rect(231, 315, 317, 88, '#82a9ac', 'rx="15" stroke="#668893" stroke-width="4"')
    + rect(227, 311, 322, 48, '#e9e4d2', 'rx="19"')
    + rect(231, 300, 98, 39, '#f0e9da', 'rx="14" stroke="#cbd8c8" stroke-width="2"')
    + rect(329, 327, 216, 38, '#acbeb6', 'rx="9"')
    + repeat(6, i => line(356 + i * 30, 339, 356 + i * 30, 356, '#cdd9cd', 1.5))
    + line(248, 383, 248, 439, '#64848a', 6) + line(529, 383, 529, 439, '#64848a', 6)
    + dot(248, 443, 7, '#567175') + dot(529, 443, 7, '#567175')
    + line(574, 231, 574, 405, '#708b8d', 3)
    + line(552, 403, 594, 403, '#708b8d', 3)
    + path('M568 245h-15v49q6 7 15 0z', '#edf0d5', 'stroke="#96aca4" stroke-width="2"')
    + path('M561 297v15q0 12 -14 16', 'none', 'stroke="#8eaaa5" stroke-width="1.6"');
}

function library() {
  const shelves = repeat(4, bank => {
    const x = 20 + bank * 236;
    return rect(x, 31, 210, 357, '#674a48', 'rx="4"')
      + rect(x + 11, 43, 188, 334, '#433844')
      + repeat(5, row => {
        const y = 75 + row * 68;
        return repeat(14, i => {
          const height = 23 + Math.round(noise(i + row * 13, 20 + bank) * 42);
          const bx = x + 16 + i * 12.7;
          const color = pick(['#9a575e', '#74909d', '#ac795e', '#c7a373', '#596577', '#8e727c', '#b77d76'], i + row + bank);
          return rect(bx, y + 34 - height, 7 + i % 5, height, color, 'rx="1"')
            + rect(bx + 1, y + 28 - height, 5 + i % 5, 2, '#e8cb9b', 'opacity=".55"');
        })
          + rect(x + 10, y + 34, 190, 8, '#916c59');
      });
  });
  return indoor('#766464', '#806668', '#695052', '#b6937b') + shelves
    + path('M20 0H940V15H20Z', '#4e3e49')
    + ellipse(460, 462, 295, 35, '#482e41', 'opacity=".36"')
    + path('M230 359 263 362 280 466H259ZM695 360 724 361 699 469H677Z', '#5e4247')
    + path('M249 326H699L757 363H207Z', '#ac795f') + rect(207, 362, 550, 18, '#765054', 'rx="3"')
    + path('M366 339q46 -13 88 2 31 -11 91 -1l-15 15q-35 -5 -76 2 -39 -7 -77 -2z', '#ecdbb5', 'stroke="#9e7f77" stroke-width="2"')
    + line(453, 342, 454, 355, '#a7887a', 1.8)
    + path('M797 490l67 -373 9 2 -62 376zM861 495l63 -374 10 2 -61 373z', '#b08262')
    + repeat(8, i => line(806 + i * 8, 461 - i * 46, 867 + i * 8, 461 - i * 46, '#c39670', 5))
    + glow(476, 91, 101, '#ffc678')
    + line(476, 0, 476, 66, '#372e3b', 4)
    + path('M431 98Q438 65 476 65T521 98Z', '#756464')
    + ellipse(476, 98, 45, 6, '#fed7a2');
}

function kitchen() {
  return indoor('#d5c1a7', '#a88673', '#927368', '#e8bd9c')
    + rect(0, 218, 960, 94, '#e0cdb0')
    + repeat(5, i => line(0, 221 + i * 22, 960, 221 + i * 22, '#c5ac98'))
    + repeat(21, i => line(i * 49, 219, i * 49, 311, '#c3ad99'))
    + windowFrame(100, 39, 270, 195, '#937a66', morningWindow)
    + repeat(4, i => {
      const x = 423 + i * 116;
      return rect(x, 57, 107, 154, '#8f9d88', 'rx="4"')
        + rect(x + 7, 65, 93, 138, '#aab39a', 'rx="3" stroke="#70836e" stroke-width="2"')
        + rect(x + 84, 132, 6, 22, '#c9a77d', 'rx="2"');
    })
    + path('M0 314H960V339H0Z', '#6f6861')
    + path('M0 332H960V407H0Z', '#86917e')
    + repeat(10, i => {
      const x = 10 + i * 95;
      return rect(x, 339, 80, 60, '#a3aa91', 'rx="3" stroke="#748475"')
        + rect(x + 30, 348, 20, 4, '#d9c4a6', 'rx="2"');
    })
    + rect(147, 313, 163, 16, '#434d53', 'rx="8"')
    + path('M226 311V290q0 -19 16 -19h12q15 0 15 16v5', 'none', 'stroke="#657375" stroke-width="6" stroke-linecap="round"')
    + rect(557, 318, 155, 89, '#5d696b', 'rx="5"')
    + rect(568, 343, 132, 53, '#414e58', 'rx="5"')
    + repeat(4, i => dot(587 + i * 31, 330, 5, '#c2b8a6'))
    + path('M435 293H474L467 316H441Z', '#b46d60')
    + path('M448 293q-12-27-22-29 14-8 24 16 3-27 12-33 10 12-7 46m-2-13q17-20 30-17-7 17-30 23', '#7a9070')
    + ellipse(403, 490, 268, 35, '#705968', 'opacity=".28"')
    + path('M171 443H646V459H171Z', '#866358') + path('M215 451H238L223 532H207ZM579 451H603L616 532H599Z', '#795f57')
    + path('M225 411H584L647 443H170Z', '#ca9e7b')
    + ellipse(451, 425, 37, 8, '#e9ca97') + dot(437, 414, 8, '#b76561') + dot(453, 415, 9, '#bc7761') + dot(465, 416, 7, '#c88663');
}

function museum() {
  const frame = (x, y, w, h, palette, type) => {
    const [mat, a, b, c] = palette;
    const painting = type === 0
      ? dot(w * .7, h * .27, 20, c) + path(`M12 ${h * .72} ${w * .34} ${h * .27} ${w * .56} ${h * .58} ${w * .74} ${h * .48} ${w - 12} ${h * .63}V${h - 12}H12Z`, b)
      : type === 1
        ? ellipse(w * .49, h * .39, w * .22, h * .22, c) + ellipse(w * .57, h * .72, w * .25, h * .18, b)
        : path(`M12 ${h - 12} 45 21 ${w * .55} ${h - 29} ${w * .7} 38 ${w - 12} ${h - 12}Z`, c) + dot(w * .5, h * .36, 23, b);
    return group(
      rect(-5, -1, w + 10, h + 13, '#5f5c6c', 'opacity=".22"')
      + rect(0, 0, w, h, '#6e5962', 'rx="3"')
      + rect(6, 6, w - 12, h - 12, mat)
      + rect(12, 12, w - 24, h - 24, a)
      + painting + rect(w - 53, h + 18, 45, 15, '#e8dcd1', 'rx="2"'),
      `transform="translate(${x} ${y})"`
    );
  };
  return indoor('#b9adb6', '#a194a1', '#85717e', '#d8c5cb')
    + path('M0 0H960L869 55H85Z', '#a294a9')
    + line(0, 52, 960, 52, '#807285', 2)
    + frame(79, 161, 171, 137, ['#dec9b4', '#b6a4a5', '#6d787c', '#efbe8f'], 0)
    + frame(350, 111, 260, 199, ['#dbbda7', '#a07080', '#5e606f', '#d99886'], 1)
    + frame(724, 164, 155, 134, ['#e2cdb4', '#7d8493', '#e6bd89', '#66677e'], 2)
    + path('M227 459H751V479H227Z', '#615966')
    + path('M260 440H718L750 459H228Z', '#855e66')
    + rect(249, 476, 18, 32, '#655869') + rect(716, 476, 18, 32, '#655869')
    + repeat(6, i => {
      const x = 105 + i * 150;
      return rect(x, 44, 15, 25, '#656371', 'rx="3"') + ellipse(x + 7, 68, 8, 4, '#eae4c2');
    })
    + plant(22, 430, .93, '#697e70', '#a47a84') + plant(932, 425, .93, '#6b7d73', '#ae878d');
}

function stage() {
  return wash('#201e39', '#58364e')
    + path('M0 51H960V62H0Z', '#1d2037')
    + repeat(16, i => line(i * 66, 60, i * 66 - 58, 26, '#5a445c', 3))
    + line(0, 25, 960, 25, '#23223a', 7)
    + path('M0 66Q441 126 960 53V185Q453 237 0 158Z', '#6d395b')
    + repeat(15, i => {
      const x = i * 71;
      return path(`M${x} ${67 + Math.sin(i / 14 * Math.PI) * 41}q26 49 15 109l-18 -2q6-67 -9-111z`, '#905475', 'opacity=".52"');
    })
    + ellipse(480, 500, 581, 109, '#865d6e')
    + path('M0 491Q480 421 960 491V540H0Z', '#694a60')
    + repeat(13, i => line(0, 494 + i * 6, 960, 494 + i * 6, '#bc8592', 1, 'opacity=".26"'))
    + path('M166 87 213 94 445 463 123 490Z', '#e8a38c', 'opacity=".13"')
    + path('M765 94 804 85 862 490 586 457Z', '#a5a4c9', 'opacity=".15"')
    + path('M458 111 503 110 627 490 348 490Z', '#eed0a4', 'opacity=".12"')
    + ellipse(479, 485, 130, 24, '#d6a98b', 'opacity=".34"')
    + line(478, 325, 478, 479, '#31283b', 3)
    + line(478, 333, 495, 311, '#31283b', 3)
    + ellipse(495, 309, 8, 4, '#302539', 'transform="rotate(-25 495 309)"')
    + line(458, 480, 498, 480, '#32283d', 4)
    + rect(56, 344, 79, 127, '#2d2942', 'rx="4"')
    + rect(825, 344, 79, 127, '#2d2942', 'rx="4"')
    + repeat(2, i => dot(95 + i * 770, 422, 22, '#4c3a52', 'stroke="#1e223a" stroke-width="3"'))
    + flecks(9, 59, [110, 190, 735, 255], '#ffe0c3', 1, .35);
}

function warehouse() {
  return indoor('#6b6971', '#656371', '#534e60', '#b6978d')
    + path('M0 0H960L737 143H217Z', '#4d4959')
    + repeat(7, i => line(i * 157, 0, 266 + i * 73, 141, '#756576', 3))
    + path('M35 151H925V172H35Z', '#554f60')
    + windowFrame(77, 198, 257, 142, '#645564', nightWindow)
    + windowFrame(364, 198, 212, 142, '#645564', nightWindow)
    + windowFrame(606, 198, 257, 142, '#645564', nightWindow)
    + path('M684 338 754 338 915 540H721Z', '#d8a08b', 'opacity=".13"')
    + repeat(6, i => {
      const x = i * 176 + 31;
      return rect(x, 134, 10, 287, '#4b4556') + rect(x + 11, 134, 4, 287, '#817078');
    })
    + repeat(5, i => {
      const x = 52 + i * 74;
      const y = 356 + i % 2 * 29;
      return rect(x, y, 65, 58, '#927167', 'stroke="#584956" stroke-width="3"')
        + line(x + 7, y + 7, x + 57, y + 51, '#b08973', 2)
        + line(x + 57, y + 7, x + 7, y + 51, '#b08973', 2);
    })
    + repeat(3, i => {
      const x = 241 + i * 242;
      return line(x, 63, x, 126, '#38374a', 2) + rect(x - 47, 121, 94, 9, '#574955', 'rx="4"')
        + rect(x - 42, 127, 84, 4, '#f6cca2', 'rx="2"') + glow(x, 139, 69, '#ebb994');
    })
    + flecks(28, 77, [0, 441, 960, 99], '#c4b4b2', 1.1, .38);
}

function sunsetRidge() {
  return wash('#685377', '#f3a382')
    + glow(704, 203, 156, '#ffe3a0')
    + dot(704, 203, 83, '#ffd49e')
    + path('M378 152q226 4 465 -26h117v17q-198 38 -344 28zM0 189q215 -26 467 1h-49q-195 -9 -418 15z', '#f5bcab', 'opacity=".37"')
    + ridge(383, 7, '#af7288', 30, 104)
    + ridge(442, 15, '#895972', 30, 140)
    + path('M0 391Q108 351 274 418T525 415Q694 341 960 456V540H0Z', '#694b63')
    + path('M0 415Q123 410 299 457T573 454Q818 404 960 461V540H0Z', '#51435a')
    + path('M0 540Q318 437 499 427Q652 423 688 442Q569 456 542 489L524 540Z', '#89707a')
    + path('M0 540Q214 465 385 450T628 442Q409 471 364 540Z', '#bea092', 'opacity=".43"')
    + repeat(45, i => {
      const x = noise(i, 82) * 960;
      const y = 481 + noise(i, 89) * 58;
      return path(`M${x} ${y}q-1-13 -7-21m7 21q2-15 7-26m-7 26q-10-10-14-11`, 'none', 'stroke="#bd918d" stroke-width="1.2" opacity=".43"');
    });
}

function forestTrack() {
  return wash('#698787', '#c6d3a7')
    + glow(453, 174, 176, '#f7e3a8')
    + path('M0 302Q240 269 345 290T603 271Q787 243 960 283V540H0Z', '#677e75')
    + repeat(35, i => pine(i * 30 - 15, 333 + noise(i, 18) * 20, 69 + noise(i, 33) * 161, '#779488', '#abc1a1'))
    + path('M0 367Q236 328 425 343T960 347V540H0Z', '#5a7265')
    + repeat(22, i => pine(i * 47 - 13, 386 + noise(i, 23) * 44, 106 + noise(i, 37) * 170, '#526b64', '#728d7b'))
    + path('M0 436Q171 389 402 404T960 383V540H0Z', '#415d57')
    + path('M324 540Q375 479 478 442Q583 408 516 374Q498 365 474 362Q550 367 556 389Q583 416 505 465Q467 488 485 540Z', '#b99e83')
    + path('M362 540Q410 488 487 451Q555 422 550 398Q561 425 512 454Q467 483 466 540Z', '#d9b691', 'opacity=".68"')
    + pine(56, 524, 382, '#304e4e', '#4a6862') + pine(936, 529, 401, '#314d50', '#49645f')
    + pine(172, 487, 257, '#355552', '#557367') + pine(802, 478, 243, '#3a5652', '#5a7469')
    + path('M181 0 222 0 517 410 462 410Z', '#fff3bf', 'opacity=".065"')
    + path('M238 0 271 0 584 388 546 389Z', '#fff3bf', 'opacity=".073"')
    + flecks(16, 130, [0, 420, 960, 120], '#d5c39b', 1.2, .58);
}

function alpineLake() {
  return wash('#789eac', '#d7d7bb')
    + dot(726, 103, 38, '#f5e3b4')
    + path('M0 258 104 182 167 234 289 62 374 160 455 95 621 256 696 164 803 70 960 244V351H0Z', '#718693')
    + path('M123 209 289 62 385 173 338 164 307 139 270 158 252 146 196 192ZM391 149 455 95 546 186 484 167 457 150 431 165ZM711 158 803 70 903 175 850 150 817 148 784 127 760 155Z', '#e7e6ca')
    + path('M289 62 307 139 338 164 374 160 455 247 326 209 252 257 190 260Z', '#526d81', 'opacity=".55"')
    + path('M0 282 82 255 159 277 243 239 354 270 431 245 553 276 671 265 789 242 879 254 960 244V344H0Z', '#507580')
    + path('M0 309Q156 283 360 307T720 296T960 312V540H0Z', '#668e98')
    + path('M0 342Q390 305 697 337T960 344V395Q752 371 510 382T0 401Z', '#8daab0', 'opacity=".52"')
    + repeat(36, i => {
      const x = noise(i, 17) * 959;
      const y = 319 + noise(i, 21) * 206;
      return line(x, y, x + (19 + noise(i, 37) * 150), y, pick(['#bcc4b8', '#507d8c', '#d8cfb3'], i), 1 + (i % 3) * .5, 'opacity=".46"');
    })
    + path('M0 441Q115 449 181 486L252 540H0ZM960 405Q850 427 781 489L728 540H960Z', '#4c6971')
    + pine(53, 515, 272, '#375962', '#507982') + pine(120, 510, 161, '#3e6069', '#6f8790')
    + pine(909, 501, 214, '#34545d', '#557880')
    + path('M338 415q46 14 112 -2l-20 16q-45 8-82 0z', '#684e58')
    + path('M336 414q68 5 116 -2', 'none', 'stroke="#c58e73" stroke-width="4" stroke-linecap="round"');
}

function seaCliff() {
  return wash('#829eac', '#d0cec1', 352)
    + ellipse(785, 114, 58, 55, '#eddebc', 'opacity=".73"')
    + path('M0 147q112-25 221-3t195-6l190-32-98 37q-204 51-508 26zm639 17q185-34 321-27v19q-154-15-321 8z', '#e4d9cc', 'opacity=".63"')
    + path('M0 281Q196 273 372 277T960 265V540H0Z', '#658e9e')
    + path('M0 328Q156 310 327 329T732 316T960 314V352Q811 339 670 359T392 364T0 369Z', '#86aab0')
    + repeat(28, i => {
      const x = noise(i, 77) * 960;
      const y = 293 + noise(i, 88) * 246;
      return path(`M${x} ${y}q19 3 36 0t42 -1`, 'none', 'stroke="#d3dad0" stroke-width="1.5" opacity=".51"');
    })
    + path('M0 149 157 143 205 188 268 209 306 272 253 317 261 369 182 429 121 462 90 540H0Z', '#6b7172')
    + path('M0 169 109 165 130 203 211 224 224 277 180 347 191 418 121 462 90 540H0Z', '#526169')
    + path('M0 148 161 141 207 188 269 210 295 252 224 228 153 224 93 190 0 193Z', '#888f76')
    + path('M0 166 142 157 201 196 237 214 152 196 135 190 0 191Z', '#a3a385')
    + path('M185 420q45-31 79-54m-132 92q29-5 53-36m-55 34q32 17 63-20', 'none', 'stroke="#e0dfd4" stroke-width="4" opacity=".75"')
    + path('M674 417q45-22 67-65 34 41 58 66z', '#b38278')
    + line(749, 353, 749, 426, '#615967', 2)
    + path('M661 427q79 5 150-2l-20 13h-109z', '#585d6a')
    + repeat(5, i => path(`M${525 + i * 55} ${113 + noise(i, 15) * 70}q5-3 10 1 5-4 10-2`, 'none', 'stroke="#667080" stroke-width="1.6"'));
}

function desert() {
  return wash('#a886ac', '#f6b48d')
    + glow(722, 202, 126, '#ffdc96') + dot(722, 202, 67, '#ffd9a5')
    + path('M0 268Q153 221 274 278T608 262T960 271V540H0Z', '#bd7581')
    + path('M0 316Q149 288 251 310T542 300Q690 277 790 318T960 303V540H0Z', '#d78982')
    + path('M0 353Q143 319 282 357T633 364T960 352V540H0Z', '#e1a082')
    + path('M0 449Q123 352 270 380T603 433Q802 433 960 365V540H0Z', '#b97473')
    + path('M0 467Q258 381 469 436T960 423V540H0Z', '#d39579')
    + path('M0 483Q199 416 350 453T611 492T960 448V540H0Z', '#c48376')
    + repeat(19, i => {
      const x = noise(i, 66) * 960;
      const y = 448 + noise(i, 67) * 91;
      return path(`M${x} ${y}q27 -4 45 -1t62 -5`, 'none', 'stroke="#f0b48d" stroke-width="1.15" opacity=".52"');
    })
    + path('M113 457V327q0-13 8-13t9 13v36h26v-34q0-8 7-8t7 8v40q-1 10-12 10h-28v78zM112 420H90q-9-1-10-13v-29q0-7 6-7t6 7v24q2 5 7 5h13Z', '#73636a')
    + path('M841 410v-84q0-9 6-9 7 0 7 9v27h13v-21q0-5 4-5 6 0 6 5v26q0 8-9 8h-14v44z', '#8d6970')
    + flecks(44, 86, [0, 469, 960, 71], '#f3ceb0', 1, .48);
}

function garden() {
  return wash('#9ac3c4', '#e2dfb6')
    + glow(835, 141, 103, '#fff0a6')
    + path('M0 283Q127 202 272 259T560 244T960 237V540H0Z', '#80a087')
    + path('M0 330Q164 247 307 307T665 305T960 297V540H0Z', '#69917c')
    + path('M0 434Q194 338 352 383T709 352T960 360V540H0Z', '#86a17e')
    + path('M230 540q55-93 201-138 144-42 118-94 54 40 -49 91-93 46-107 141z', '#d7bf9e')
    + path('M259 540q39-80 163-133 60-25 102-51-35 26-89 57-107 55-118 127Z', '#e4cdab')
    + path('M177 442V220a97 97 0 0 1 194 0v222h-12V220a85 85 0 0 0-170 0v222z', '#64816c')
    + path('M189 220a85 85 0 0 1 170 0M184 252h23m145 0h23M184 283h23m145 0h23M184 313h23m145 0h23', 'none', 'stroke="#b5b89a" stroke-width="2.5"')
    + repeat(16, i => {
      const angle = i * .19;
      const x = 274 + Math.cos(angle) * 102;
      const y = 219 - Math.sin(angle) * 100;
      return dot(x, y, 10, '#689275') + dot(x + 4, y - 1, 4, pick(['#e4aaa3', '#e5b8a6', '#b7788e'], i));
    })
    + repeat(92, i => {
      const x = (i % 2 ? 30 : 580) + noise(i, 17) * (i % 2 ? 185 : 380);
      const y = 352 + noise(i, 23) * 184;
      const h = 5 + noise(i, 41) * 18;
      const flower = pick(['#eab280', '#d8949a', '#ecd4a1', '#bc849b'], i);
      return line(x, y, x + 3, y - h, '#517968', 1.2)
        + dot(x + 3, y - h, 1.8 + h / 8, flower)
        + dot(x + 3, y - h, 1, '#eee1a9');
    })
    + pine(913, 369, 133, '#5e897c', '#87aa88');
}

function snowVillage() {
  const house = (x, y, w, h, tint) => group(
    path(`M0 0H${w}V${h}H0Z`, tint)
    + path(`M-13 5 ${w / 2} -63 ${w + 13} 5Z`, '#65576c')
    + path(`M-22 5 ${w / 2} -73 ${w + 23} 5l-13 2 -${w / 2 + 11} -59 -${w / 2 + 13} 62z`, '#e8e8dc')
    + rect(w * .45, h - 51, 24, 51, '#6e5d6c', 'rx="2"')
    + repeat(2, i => {
      const wx = 13 + i * (w - 49);
      return rect(wx, 15, 23, 30, '#f2bc89', 'stroke="#786574" stroke-width="3" rx="2"')
        + line(wx + 11.5, 17, wx + 11.5, 43, '#9a7576', 1.5)
        + line(wx + 2, 29, wx + 21, 29, '#9a7576', 1.5);
    }),
    `transform="translate(${x} ${y})"`
  );
  return wash('#7b8eac', '#d0bcc7')
    + dot(832, 112, 49, '#e9ccbe')
    + path('M0 281 95 190 149 224 267 113 417 259 542 166 648 241 778 145 960 268V417H0Z', '#a1a9bf')
    + path('M147 227 267 113 394 237 306 212 267 174 223 211 193 207ZM653 236 778 145 908 234 846 218 784 183 747 211Z', '#d8d8d5')
    + path('M0 376q219-64 412-39t548-32v235H0Z', '#d4d6dd')
    + house(137, 270, 132, 90, '#a58a96') + house(567, 242, 121, 94, '#967e90')
    + house(709, 292, 164, 102, '#9f838e') + house(307, 331, 181, 120, '#a68791')
    + path('M0 464Q274 415 500 457T960 418V540H0Z', '#e8e5dc')
    + path('M388 540q110-92 142-106 26-8 58-8-62 25-72 114z', '#bfc4d6')
    + pine(61, 490, 229, '#637b8a', '#d5d9dc') + pine(898, 486, 187, '#728897', '#c9d2d8')
    + pine(506, 376, 115, '#798897', '#d4d9dc')
    + flecks(121, 123, [0, 0, 960, 540], '#ffffff', 2.05, .78);
}

function canal() {
  return wash('#89a7b2', '#ead2ad')
    + path('M0 324 960 310V540H0Z', '#7b9ca1')
    + path('M0 374Q231 352 479 377T960 367V439Q750 417 513 448T0 438Z', '#a0b6b1')
    + repeat(37, i => {
      const x = noise(i, 49) * 960;
      const y = 356 + noise(i, 57) * 184;
      return line(x, y, x + 17 + noise(i, 61) * 104, y, pick(['#d7cab1', '#638995', '#e0b3a1'], i), 1.5, 'opacity=".52"');
    })
    + repeat(11, i => {
      const x = i * 89 - 11;
      const h = 98 + noise(i, 45) * 112;
      const y = 324 - h;
      return path(`M${x} ${y} l42 -39 42 39v${h}h-84z`, pick(['#b98178', '#ccaa8c', '#ab8c90', '#c48d7e', '#9c929b'], i))
        + path(`M${x - 4} ${y + 3}l46 -46 46 46z`, '#776774')
        + repeat(3, row => repeat(3, j => {
          const wx = x + 13 + j * 23;
          const wy = y + 24 + row * 25;
          return rect(wx, wy, 11, 16, '#605e73', 'rx="2"') + line(wx + 5, wy + 1, wx + 5, wy + 15, '#b7a29a');
        }))
        + rect(x + 35, 293, 14, 31, '#716474', 'rx="3"');
    })
    + path('M0 318H960V331H0Z', '#755f6c')
    + path('M0 312H960V321H0Z', '#bbb0a1')
    + path('M62 425q67 17 162 2h53l-27 21q-91 13-163 1z', '#6b5b6d')
    + path('M75 425q29-23 58-23h79l22 24q-85 11-159-1z', '#b38278')
    + line(123, 400, 249, 400, '#e0b899', 3)
    + path('M0 494q211-15 379 10t581-34v70H0Z', '#92808a')
    + path('M0 489q230-21 396 11t564-35v13q-365 57-564 31t-396-8z', '#cfbdab')
    + rect(87, 425, 7, 72, '#655e71', 'rx="3"')
    + rect(544, 446, 8, 67, '#655e71', 'rx="3"')
    + rect(808, 418, 8, 68, '#655e71', 'rx="3"')
    + path('M91 439q242 39 458 23 99 16 262-31', 'none', 'stroke="#5d5364" stroke-width="2"');
}

function farm() {
  return wash('#9eb8b1', '#eed4a6')
    + dot(700, 132, 69, '#f6db9d')
    + path('M0 290q98-67 215-21 141-89 273-45 89 36 230 4 152-34 242 17v295H0Z', '#98a68b')
    + path('M0 346q174-58 332-14t324-20 304 5v223H0Z', '#a8aa7c')
    + path('M0 458q211-103 359-63t301-21q136-55 300-26v192H0Z', '#c1a778')
    + path('M0 540q185-137 388-107 183 22 349-53-65 74-225 160z', '#d1b17f')
    + repeat(16, i => {
      const x = i * 71 - 48;
      return path(`M${x} 540q${95 - i * 7}-90 ${332 - i * 22}-120`, 'none', 'stroke="#806f63" stroke-width="1.5" opacity=".41"');
    })
    + path('M630 246 764 225 850 272V398H630Z', '#aa695f')
    + path('M606 250 671 187 818 200 867 274 766 241 631 268Z', '#6e5d66')
    + path('M680 194 616 251 764 228 854 268 817 207Z', '#91736e')
    + path('M660 271H741V384H660Z', '#80565c')
    + path('M682 360v-60h38v60z', '#bc8a72')
    + path('M785 277 826 288v45l-41-6z', '#e5bc8d')
    + path('M778 271 834 285v53l-56-8zm7 10v43l42 6v-40z', '#865b60', 'fill-rule="evenodd"')
    + repeat(12, i => line(638 + i * 17, 272 + i * .4, 638 + i * 17, 387, '#714e58', 1, 'opacity=".42"'))
    + path('M79 388q26-64 85-109 41 31 65 108z', '#80977b')
    + plant(110, 416, 1.05, '#93a079', '#9e856c');
}

function beach() {
  return wash('#8ebdc5', '#ecd9af')
    + dot(241, 129, 49, '#f5e1ae')
    + path('M0 218q245-12 432 4t528-22v31q-331 25-528 12t-432-4z', '#d5dcd0', 'opacity=".56"')
    + path('M0 269Q413 249 960 270V540H0Z', '#6e9ea8')
    + path('M0 314q229-16 476 23 282 46 484-31v58q-246 64-487 27t-473-14z', '#92bab5')
    + path('M0 417Q227 363 392 396T960 366V540H0Z', '#d9c29b')
    + path('M0 424q213-57 392-21 280 48 568-40v30q-241 52-568 18t-392 13z', '#b9bbb0')
    + path('M0 417Q227 363 392 396T960 366', 'none', 'stroke="#e9e6ca" stroke-width="8"')
    + path('M0 435Q227 379 392 412T960 388', 'none', 'stroke="#eee4c5" stroke-width="2.6" opacity=".69"')
    + repeat(22, i => {
      const x = noise(i, 14) * 960;
      const y = 281 + noise(i, 46) * 111;
      return line(x, y, x + 19 + noise(i, 12) * 100, y, '#e4e5cd', 1.3, 'opacity=".44"');
    })
    + ellipse(738, 487, 87, 14, '#ae948b', 'opacity=".48"')
    + path('M690 484 725 476l108 17-10 7-131-11z', '#a97775')
    + line(755, 360, 734, 486, '#866571', 3)
    + path('M674 382q48-70 103-55 34 7 61 69-50-33-103-21z', '#d08480')
    + path('M674 382q46-18 66-45 13-13 29-10-17 14-17 46-28-4-78 9z', '#ecd0a2')
    + path('M772 328q25 21 30 53 19 5 36 15-27-62-66-68z', '#e9c39e')
    + flecks(12, 130, [0, 438, 960, 102], '#b58d86', 1, .45);
}

function rooftopFestival() {
  return wash('#46445f', '#c27d85')
    + dot(787, 130, 58, '#e7ad96') + glow(786, 130, 94, '#eab99a')
    + flecks(37, 77, [0, 0, 960, 258], '#fff0cf', 1, .65)
    + skyline(354, 9, '#6e5470', '#f6b68b', 1.5, 41)
    + skyline(369, 2, '#51435e', '#e6a788', 1, 48)
    + path('M0 379 960 341V540H0Z', '#7d6174')
    + path('M0 379 960 341V363L0 404Z', '#a08189')
    + line(0, 435, 960, 392, '#4d4157', 4)
    + repeat(12, i => line(i * 89 - 5, 382 - i * 3.2, i * 68 - 34, 540, '#56485b', 1.5, 'opacity=".55"'))
    + line(78, 29, 78, 507, '#544056', 5) + line(882, 35, 882, 490, '#514058', 5)
    + path('M77 83Q400 222 882 83M80 141Q493 288 881 126', 'none', 'stroke="#533d58" stroke-width="2.3"')
    + repeat(23, i => {
      const x = 84 + i * 36;
      const t = (x - 77) / 805;
      const y = Math.round(mid(83, 83, t) + 244 * t * (1 - t));
      const z = Math.round(mid(141, 126, t) + 282 * t * (1 - t));
      return glow(x, y + 9, 18, '#ffd28b') + dot(x, y + 9, 3.5, '#fbe0a1')
        + path(`M${x - 2} ${z + 4}l21 -4 -5 16z`, pick(['#c67a81', '#e9ac83', '#8ba7a9', '#a27caa'], i));
    })
    + ellipse(713, 451, 66, 16, '#5f475b')
    + path('M667 449h91l-19 28h-54z', '#6e4e55')
    + plant(140, 468, 1.06, '#738d79', '#b67c77')
    + plant(850, 498, .94, '#788c78', '#b68b7a');
}

function arena() {
  return wash('#879faa', '#bac4a5')
    + path('M0 0H960V45Q480 182 0 45Z', '#708490')
    + path('M0 35Q461 161 960 37V63Q492 201 0 59Z', '#455b76')
    + path('M0 183Q473 261 960 177V359Q457 382 0 351Z', '#536780')
    + repeat(11, i => {
      const y = 192 + i * 15;
      return path(`M0 ${y}Q480 ${y + 82 - i * 5} 960 ${y - 5}`, 'none', `stroke="${pick(['#92999a', '#b1a49f', '#a39499', '#809397', '#8d8899'], i)}" stroke-width="8"`)
        + repeat(35, j => {
          const x = j * 28 + i % 3 * 3;
          const py = y + (82 - i * 5) * 2 * (x / 960) * (1 - x / 960);
          return dot(x, py, 1.2 + noise(j, i + 13), pick(['#d7c3a9', '#ddaa98', '#4a5973'], i + j), 'opacity=".66"');
        });
    })
    + path('M0 386q407-103 960-2v156H0Z', '#6c927f')
    + path('M0 450q503-135 960-19v109H0Z', '#7f9b7f')
    + path('M2 535q470-159 959-48M185 540q340-121 685-89', 'none', 'stroke="#d6d2af" stroke-width="4" opacity=".84"')
    + ellipse(502, 468, 183, 24, 'none', 'stroke="#c1c9a7" stroke-width="3"')
    + path('M421 399v-70h131v69m-115-67v60m18-60v56m17-56v55m17-56v55m17-55v55m17-55v59m16-59v63m-117-48h131m-131 15h131m-131 14h131', 'none', 'stroke="#e7ddc4" stroke-width="2.7"');
}

function moonBase() {
  return wash('#242843', '#5b637d')
    + flecks(36, 121, [0, 0, 960, 334], '#e2e9e4', 1.45, .87)
    + glow(228, 159, 111, '#b6d8dd')
    + dot(228, 159, 75, '#a2c0c8')
    + path('M175 112q40-47 90-16 7 23-38 27-6 1-15 17-20 21-58 21-1-23 21-49zm131 43q-13-17-34-14-19 4-20 24-10 15-32 14-34 0-38 32 40 33 83 15 39-11 41-71z', '#809f9b')
    + path('M154 166q44-6 70 13 28 21 79-7-13 41-60 54-65 14-89-60z', '#63768f', 'opacity=".67"')
    + path('M0 340q133-53 278-13 116 35 240-12 145-71 442 21v204H0Z', '#85929c')
    + path('M0 375q153-45 339 6 163 30 309-20t312 16v163H0Z', '#a8aca8')
    + path('M-7 478q131-53 246-12 57 22 146 10 138-25 271 13 167 44 304-25v76H0Z', '#7c8191')
    + repeat(22, i => {
      const x = noise(i, 31) * 960;
      const y = 389 + noise(i, 6) * 145;
      const width = 5 + noise(i, 16) * 25;
      return ellipse(x, y, width, width / 4, '#666b80', 'opacity=".47"')
        + path(`M${x - width} ${y + 1}q${width} ${width / 2} ${width * 2} 0`, 'none', 'stroke="#c9c7b5" stroke-width="1" opacity=".65"');
    })
    + path('M587 370V284Q587 241 651 227H773Q825 233 827 274V370Z', '#d2cfbd', 'stroke="#657381" stroke-width="3"')
    + path('M587 340H827V370H587Z', '#84969d')
    + path('M599 276q6-28 57-35h117q38 8 43 36z', '#e6ded0')
    + rect(635, 282, 149, 37, '#43596d', 'rx="17" stroke="#899ca0" stroke-width="5"')
    + rect(646, 289, 36, 21, '#eab08f', 'rx="8"') + rect(691, 289, 36, 21, '#a6bcaf', 'rx="8"')
    + rect(736, 289, 36, 21, '#eab08f', 'rx="8"')
    + path('M727 227q52-7 65-47l-74-3q-4 24 9 50z', '#c0bcae', 'stroke="#69798c" stroke-width="2"')
    + line(740, 223, 740, 239, '#69798c', 4)
    + line(862, 373, 862, 251, '#6a788a', 3) + line(851, 253, 872, 253, '#6a788a', 2)
    + dot(862, 247, 3, '#f6b496')
    + path('M588 370 602 407h209l16-37z', '#616e83')
    + flecks(49, 81, [0, 377, 960, 163], '#e1d8bc', 1.25, .41);
}

function orbitalWindow() {
  const space = rect(0, 0, 960, 540, '#202741')
    + flecks(57, 175, [0, 0, 960, 540], '#f4e6cb', 1.55, .79)
    + glow(608, 359, 262, '#b6c9ce')
    + dot(620, 384, 259, '#8da9b0')
    + path('M386 293q60-124 231-167 89 21 163 63-42 70-125 42-98-34-110 49-11 69-103 27zm125 154q64-29 116-25 81 35 133-43 37-44 113 15-34 150-167 215-105 0-195-162z', '#6f8a91')
    + path('M370 361q137 119 307 119 101-9 199-115-3 171-122 247-75 42-133 30-224-1-251-281z', '#4f637e', 'opacity=".71"')
    + path('M393 259q210-144 436-29-196-56-347 26zm27 204q110 20 186 6 142-37 231-142-68 123-162 150-122 47-255-14z', '#c2cfc0', 'opacity=".47"')
    + path('M459 71q-131 75-178 232m7-68q46-122 160-183', 'none', 'stroke="#e1ddd0" stroke-width="1" opacity=".29"');
  return space
    + path('M0 0H960V540H0ZM170 66Q129 66 106 125L70 230Q61 277 88 338L145 423Q168 451 208 451H752Q791 451 815 423L872 338Q899 279 890 230L853 125Q831 66 790 66Z', '#4c5169', 'fill-rule="evenodd"')
    + path('M170 66Q129 66 106 125L70 230Q61 277 88 338L145 423Q168 451 208 451H752Q791 451 815 423L872 338Q899 279 890 230L853 125Q831 66 790 66Z', 'none', 'stroke="#808293" stroke-width="13"')
    + path('M0 0H960V25H0ZM0 520H960V540H0Z', '#858494')
    + path('M0 482 138 443 185 451h590l57-11 128 44v36H0Z', '#64667e')
    + repeat(7, i => {
      const x = 148 + i * 109;
      return rect(x, 483, 77, 18, '#434d68', 'rx="4"')
        + rect(x + 8, 490, 22, 4, pick(['#e6a48c', '#94c1bb', '#ccbd9b'], i), 'rx="2"')
        + rect(x + 36, 491, 18, 2, '#c6b6af', 'rx="1"');
    })
    + path('M17 143 52 170V367L17 393Z', '#575b76', 'stroke="#8b8698" stroke-width="2"')
    + path('M943 143 908 170V367L943 393Z', '#575b76', 'stroke="#8b8698" stroke-width="2"')
    + line(193, 86, 151, 194, '#e6dfdd', 2, 'opacity=".34"')
    + line(205, 86, 173, 164, '#e6dfdd', 2, 'opacity=".26"');
}

function castle() {
  return wash('#8a829d', '#d6a5a3')
    + dot(314, 175, 72, '#eac0a5')
    + path('M0 254q145-98 255-25 77 37 149 19 229-60 339 7 114 60 217-3v288H0Z', '#967f9a')
    + path('M0 357q197-43 338-21 119 24 201-16 199-89 421-2v222H0Z', '#7c758e')
    + path('M0 438q196-106 367-67t316-34q192-62 277-6v209H0Z', '#66677d')
    + path('M470 377V213h30v-23h16v23h24v-23h17v23h26v158z', '#716477')
    + path('M574 369V177h37v-26h16v26h28v-26h18v26h33v193z', '#76667b')
    + path('M700 367V222h28v-25h15v25h23v-25h16v25h25v145z', '#6c6379')
    + path('M506 207 531 158 557 209ZM608 173l30-60 34 60zm109 43 34-46 30 46z', '#966f80')
    + path('M634 116v-50q24-12 44-1-23 3-44 15', '#b27e91', 'stroke="#73677b" stroke-width="2"')
    + repeat(8, i => {
      const x = 488 + i * 43;
      const y = 240 - (i % 3) * 9;
      return path(`M${x} ${y + 27}v-21q5-14 11 0v21z`, '#f1b594');
    })
    + path('M618 370v-40q0-39 28-52 27 14 27 52v40z', '#4a455e')
    + path('M0 494q264-86 404-58 156 39 296-60 100-66 260-27v191H0Z', '#565a70')
    + path('M365 540q139-109 271-147 68-25 131-44-71 44-122 62-108 51-141 129z', '#958693')
    + pine(100, 507, 175, '#4c566c', '#656880') + pine(181, 512, 131, '#475368', '#6b677f')
    + pine(858, 464, 156, '#47516b', '#6c6681') + pine(932, 495, 218, '#455167', '#696780')
    + flecks(32, 52, [365, 334, 596, 200], '#e9baa2', 1.1, .36);
}

function enchantedForest() {
  const fungi = (x, y, s, tint) => group(
    glow(0, -26, 43, tint)
    + path('M-4 0-6-27h13L4 0z', '#a8a59d')
    + path('M-22-25q2-19 23-19 18 0 24 20-21 8-47-1z', tint)
    + dot(-8, -32, 2.4, '#e6d2b6') + dot(7, -36, 3.1, '#e9d7bb') + dot(15, -27, 2.4, '#e6d2b6'),
    `transform="translate(${x} ${y}) scale(${s})"`
  );
  return wash('#343957', '#73778d')
    + glow(523, 238, 205, '#ebafba')
    + dot(545, 175, 66, '#e0bfae', 'opacity=".71"')
    + repeat(29, i => pine(i * 35 - 13, 391 + noise(i, 13) * 20, 86 + noise(i, 21) * 220, '#585b78', '#79738c'))
    + path('M0 405q228-48 401-5t559-22v162H0Z', '#4b566b')
    + path('M0 472q217-65 429-37 275 15 531-44v149H0Z', '#3c5061')
    + path('M375 540q208-118 181-130 61 8 46 32-35 42-59 98z', '#8e8293')
    + path('M0 0H103q-3 111 47 196 23 61 17 140T227 540H0Zm960 0H812q15 99-27 154-38 67-31 152 17 96-93 234h299z', '#2e4357')
    + path('M96 0Q40 116 119 252q30 97-2 171m736-423q36 101-47 232-22 69-13 148M95 140q121 20 172 119m524-106q-100 16-157 105', 'none', 'stroke="#546174" stroke-width="5" opacity=".65"')
    + fungi(132, 505, 1.24, '#c384ab') + fungi(189, 467, .7, '#c598b0') + fungi(790, 476, 1.2, '#8fadc0')
    + fungi(841, 523, 1.4, '#b78eb1') + fungi(661, 428, .53, '#8db5b8')
    + flecks(66, 126, [96, 136, 757, 404], '#edc0bd', 2, .85)
    + flecks(45, 77, [106, 167, 753, 364], '#b9cfbf', 1.55, .76);
}

function underwater() {
  const kelp = (x, y, s, c) => group(
    path('M0 0Q-29-44-5-117Q11-157-19-213Q36-172 13-117Q-10-57 0 0Z', c)
    + path('M2-69Q11-125 52-148Q18-104 10-67ZM0-31q-18-54-46-70 20 36 38 72z', c),
    `transform="translate(${x} ${y}) scale(${s})"`
  );
  return wash('#83aeb1', '#2c4669')
    + path('M0 22q206-38 397 7t563-10M0 54q199-38 401 6t559-25', 'none', 'stroke="#bad2bf" stroke-width="2" opacity=".53"')
    + path('M182 0h39l301 540H365ZM340 0h29l216 540H519ZM692 0h27L625 540H475z', '#c3d7c1', 'opacity=".11"')
    + path('M0 480q162-96 357-43 231 54 408-13 128-45 195-36v152H0z', '#506a7f')
    + path('M0 506q175-65 349-41 209 29 389-15 151-35 222-23v113H0z', '#777f8d')
    + repeat(20, i => {
      const x = (i % 2 ? 2 : 718) + noise(i, 3) * 218;
      const color = pick(['#386371', '#527b79', '#5f8784', '#545c7b', '#496c7c'], i);
      return kelp(x, 472 + noise(i, 7) * 69, .38 + noise(i, 19) * .85, color);
    })
    + repeat(22, i => {
      const x = 270 + noise(i, 54) * 571;
      const y = 121 + noise(i, 36) * 205;
      const s = .33 + noise(i, 19) * .64;
      return group(path('M-13 0q16-13 31 0-16 13-31 0l-8 8V-8Z', pick(['#8ec2b4', '#b4cabc', '#7ca4ad'], i)), `transform="translate(${x} ${y}) scale(${s})" opacity=".71"`);
    })
    + path('M426 489q-24-31-40-27 11 13 25 28l-10 2-61-23q29 18 51 29-34-5-65-1 32 10 63 8 29 5 57-9 35-10 50-37-29 7-53 30l-9 1q26-30 20-50-17 22-28 49z', '#ac8d9c')
    + flecks(44, 107, [20, 50, 920, 426], '#d3d9c2', 1.4, .58);
}

function cavern() {
  const crystals = (x, y, s, color) => {
    const lit = blend(color, '#ecded5', .48);
    const dark = blend(color, '#2e3a60', .45);
    return group(
      glow(0, -60, 94, color)
      + path('M-34 0-63-70-50-98-27-85-10-14-13-105 3-151 31-110 25-19 42-70 68-86 73-57 38 0Z', color)
      + path('M-34 0-50-98-27-85-10-14-13-105 3-151 9-107 9 0ZM24-1l18-69 26-16-17 31-15 54z', lit)
      + path('M-63-70-50-98-47-64-25 0h-10ZM9-107l22-3-6 91 17-51 9 15-21 55H9Z', dark),
      `transform="translate(${x} ${y}) scale(${s})"`
    );
  };
  return wash('#392f51', '#624d71')
    + glow(499, 283, 243, '#ab84b5')
    + path('M153 398q-14-214 133-262 131-55 172-50 129-8 237 67 96 74 117 261 0 81-370 95-293-11-289-111z', '#575477')
    + path('M367 392q-41-163 41-196 69-53 162 33 45 59 27 149-73 61-230 14z', '#777192')
    + path('M0 0H960V230L867 168 798 190 730 87 628 98 591 39 506 114 449 79 389 127 289 86 189 199 124 184 55 273 0 271Z', '#433853')
    + path('M0 0H960V69L839 61 809 120 730 45 614 58 581 0 487 81 397 58 329 92 238 31 173 137 108 79 33 186 0 166Z', '#352f4b')
    + path('M0 337 81 310 147 407 250 389 359 444 538 434 631 380 746 406 851 317 960 344V540H0Z', '#4e4968')
    + path('M0 494q191-57 328-25 255 58 632-58v129H0z', '#615c7b')
    + path('M183 540q196-90 358-73 162 17 257-45-102 91-262 118z', '#8b7793', 'opacity=".64"')
    + crystals(163, 497, 1.26, '#a987b9') + crystals(247, 463, .62, '#beb1c8')
    + crystals(771, 500, 1.29, '#91a8bf') + crystals(858, 459, .84, '#b194bc')
    + crystals(591, 409, .42, '#b097c2')
    + flecks(41, 88, [104, 265, 799, 275], '#e3c7d1', 1.3, .65);
}

function spacePassage() {
  return wash('#333950', '#78818d')
    + path('M0 0H960L631 151H332Z', '#54566f')
    + path('M0 0L332 151 339 371 0 540Z', '#69738a')
    + path('M960 0 631 151 625 371 960 540Z', '#6e7489')
    + path('M0 540 339 371 625 371 960 540Z', '#5a657b')
    + path('M108 540 366 371h239l235 169Z', '#728294')
    + repeat(9, i => {
      const x = 8 + i * 67;
      return line(x, 540, x * .29 + 336, 370, '#a7b4b9', 1.45, 'opacity=".37"')
        + line(960 - x, 540, 960 - (x * .29 + 336), 370, '#a7b4b9', 1.45, 'opacity=".37"');
    })
    + repeat(4, i => {
      const x = 17 + i * 78;
      const xm = 960 - x;
      const y = 27 + i * 32;
      return path(`M${x} ${y}L${480 - (380 - i * 84) / 2} ${y + 31}H${480 + (380 - i * 84) / 2}L${xm} ${y}V${495 - i * 32}`, 'none', 'stroke="#4d5871" stroke-width="6"')
        + line(x, y + 12, x, 494 - i * 34, '#4c5871', 7)
        + line(x + 6, y + 13, x + 6, 489 - i * 34, '#8f98a8', 3)
        + line(xm - 6, y + 13, xm - 6, 489 - i * 34, '#a3a8ac', 3)
        + line(365 + i * 22, y + 30, 593 - i * 19, y + 30, '#ccd6c8', 4, 'stroke-linecap="round"');
    })
    + path('M409 181H552L584 227V344L554 369H409L376 344V227Z', '#4d5975', 'stroke="#929eaa" stroke-width="7"')
    + path('M418 202h124l22 33v100l-20 18H416l-22-18V235z', '#828b9c')
    + path('M412 235h136v66H412z', '#485a75', 'stroke="#a7adab" stroke-width="3"')
    + path('M417 278 462 238h20l-45 60h-20zm103 19 25-28v26z', '#748da0')
    + line(480, 204, 480, 351, '#4b5872', 2.4)
    + rect(583, 264, 19, 42, '#3b4966', 'rx="3"')
    + rect(587, 269, 10, 5, '#e2ae92', 'rx="2"') + rect(587, 280, 10, 5, '#9fc3b9', 'rx="2"')
    + line(0, 417, 356, 338, '#ebac92', 3.5)
    + line(960, 417, 604, 338, '#a5d0c4', 3.5);
}

const studies = [
  ['midnight-platform', 'Midnight platform', 'Urban', ['train', 'metro', 'night', 'city', 'station', 'tunnel'], station],
  ['night-carriage', 'Night carriage', 'Urban', ['train', 'interior', 'public transport', 'transit', 'subway'], carriage],
  ['neon-crossing', 'Neon crossing', 'Urban', ['city', 'rain', 'night', 'street', 'neon', 'road'], cityCrossing],
  ['rooftop-festival', 'Rooftop festival', 'Urban', ['city', 'night', 'terrace', 'parties', 'bunting', 'festival'], rooftopFestival],
  ['old-town-canal', 'Old town canal', 'Urban', ['houses', 'boat', 'city', 'historic', 'europe', 'water'], canal],
  ['sports-arena', 'Sports arena', 'Urban', ['soccer', 'football', 'game', 'field', 'stadium', 'sport'], arena],
  ['corner-cafe', 'Corner café', 'Interiors', ['coffee', 'cafe', 'restaurant', 'table', 'business', 'day'], cafe],
  ['evening-apartment', 'Evening apartment', 'Interiors', ['home', 'night', 'sofa', 'living room', 'window'], apartment],
  ['school-classroom', 'School classroom', 'Interiors', ['school', 'desk', 'class', 'education', 'chalkboard'], classroom],
  ['glass-office', 'Glass office', 'Interiors', ['business', 'computer', 'work', 'meeting', 'tower', 'desk'], office],
  ['hospital-room', 'Hospital room', 'Interiors', ['clinic', 'doctor', 'patient', 'medical', 'bed', 'nurse'], hospital],
  ['city-library', 'City library', 'Interiors', ['books', 'school', 'quiet', 'reading', 'archive'], library],
  ['family-kitchen', 'Family kitchen', 'Interiors', ['home', 'food', 'cooking', 'oven', 'table', 'day'], kitchen],
  ['art-museum', 'Art museum', 'Interiors', ['gallery', 'picture', 'paintings', 'art', 'exhibition'], museum],
  ['small-theatre', 'Small theatre', 'Interiors', ['theater', 'concert', 'show', 'music', 'stage', 'performance'], stage],
  ['old-warehouse', 'Old warehouse', 'Interiors', ['industrial', 'crates', 'factory', 'lab', 'night', 'hangar'], warehouse],
  ['sunset-ridge', 'Sunset ridge', 'Nature', ['mountains', 'walk', 'trail', 'sun', 'hills', 'dusk'], sunsetRidge],
  ['forest-track', 'Forest track', 'Nature', ['trees', 'pine', 'walk', 'hiking', 'road', 'woods'], forestTrack],
  ['alpine-lake', 'Alpine lake', 'Nature', ['mountains', 'water', 'boat', 'snow', 'lake', 'wilderness'], alpineLake],
  ['sea-cliff', 'Sea cliff', 'Nature', ['rocks', 'coast', 'water', 'ocean', 'sailboat', 'seaside'], seaCliff],
  ['ochre-desert', 'Ochre dunes', 'Nature', ['sand', 'desert', 'cactus', 'sunset', 'wilderness'], desert],
  ['botanical-garden', 'Botanical garden', 'Nature', ['flowers', 'park', 'garden', 'day', 'outdoors', 'nature'], garden],
  ['snow-village', 'Snow village', 'Nature', ['winter', 'houses', 'snow', 'mountains', 'village'], snowVillage],
  ['harvest-farm', 'Harvest farm', 'Nature', ['countryside', 'barn', 'field', 'crops', 'autumn'], farm],
  ['quiet-beach', 'Quiet beach', 'Nature', ['sea', 'ocean', 'vacation', 'coast', 'sand', 'water'], beach],
  ['moon-base', 'Moon base', 'Fantasy & Sci-fi', ['moon', 'space', 'planet', 'station', 'astronaut', 'research'], moonBase],
  ['orbital-window', 'Orbital window', 'Fantasy & Sci-fi', ['space', 'planet', 'ship', 'observation deck', 'earth', 'interior'], orbitalWindow],
  ['twilight-castle', 'Twilight castle', 'Fantasy & Sci-fi', ['fantasy', 'medieval', 'palace', 'castle', 'mountains', 'road'], castle],
  ['enchanted-forest', 'Enchanted forest', 'Fantasy & Sci-fi', ['fantasy', 'fairy tale', 'magic', 'trees', 'mushrooms', 'woods'], enchantedForest],
  ['underwater-world', 'Underwater world', 'Fantasy & Sci-fi', ['fish', 'ocean', 'sea', 'diving', 'water', 'seabed'], underwater],
  ['crystal-cavern', 'Crystal cavern', 'Fantasy & Sci-fi', ['cave', 'fantasy', 'mine', 'rock', 'crystal', 'magic'], cavern],
  ['space-passage', 'Space passage', 'Fantasy & Sci-fi', ['ship', 'space', 'mission', 'hallway', 'corridor', 'interior'], spacePassage],
];

export const backgrounds = studies.map(([id, name, category, tags, draw]) => {
  let markup;
  return {
    id, name, category, tags,
    get art() {
      markup ??= draw();
      return markup;
    },
  };
});

const byId = new Map(backgrounds.map(background => [background.id, background]));

export function backgroundArt(id) {
  return byId.get(id)?.art ?? '';
}
