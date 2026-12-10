/**
 * Panelcraft's original, resizable story cast and prop illustrations.
 * Art functions return SVG contents for a 220 × 340 or 180 × 180 viewBox.
 */
const ink = '#202032';
const deepInk = '#171724';

export const poses = ['standing', 'walking', 'waving', 'sitting', 'running', 'pointing', 'thinking'];
export const expressions = ['neutral', 'happy', 'sad', 'angry', 'surprised'];
export const tops = ['default', 'jacket', 'coat', 'cardigan', 'tee', 'hoodie', 'tunic', 'track', 'uniform', 'apron', 'overalls', 'space', 'cloak'];
export const headAngles = ['default', 'left', 'right', 'up', 'down'];
export const bodyAngles = ['default', 'left', 'right', 'back'];
export const gestures = ['default', 'relaxed', 'waving', 'pointing', 'thinking', 'crossed', 'hands-on-hips'];
export const stances = ['default', 'standing', 'walking', 'running', 'sitting', 'wide', 'kneeling'];
export const accessoryStates = ['default', 'on', 'off'];

const wardrobe = [
  ['mara', 'Mara', 'Everyday', 'detective lead traveler woman jacket', 'medium', '#c68566', '#e6ab50', '#312537', '#38364e', 'waves', 'jacket', 'satchel'],
  ['jules', 'Jules', 'Everyday', 'traveler companion man beanie jacket', 'tall', '#996350', '#497f82', '#282633', '#4e3c47', 'short', 'jacket', 'beanie'],
  ['amira', 'Amira', 'Everyday', 'woman hijab teacher long cardigan', 'medium', '#ae6d56', '#ad5c7a', '#543f6a', '#454961', 'hijab', 'coat', 'none'],
  ['noah', 'Noah', 'Everyday', 'man teen hoodie glasses friend', 'tall', '#d39d7d', '#758e70', '#513947', '#4a465d', 'top', 'hoodie', 'glasses'],
  ['imogen', 'Imogen', 'Everyday', 'woman blonde curly creative student', 'medium', '#ecc0a0', '#b45b69', '#bf7b53', '#304f5b', 'curls', 'tunic', 'earring'],
  ['kenji', 'Kenji', 'Everyday', 'man executive glasses cardigan', 'tall', '#bb866e', '#7e6d92', '#2c2a3c', '#354958', 'side', 'cardigan', 'glasses'],
  ['davi', 'Davi', 'Everyday', 'man husky beard casual', 'broad', '#a06a4f', '#b66c50', '#3e2a34', '#4f4a62', 'short', 'tee', 'beard'],
  ['priya', 'Priya', 'Everyday', 'woman ponytail modern casual', 'medium', '#a36b51', '#537f86', '#302334', '#50415c', 'ponytail', 'cardigan', 'earring'],
  ['miles', 'Miles', 'Kids & elders', 'child kid boy backpack student', 'child', '#835345', '#d18e50', '#242735', '#40546d', 'curls', 'hoodie', 'backpack'],
  ['lucia', 'Lucía', 'Kids & elders', 'child kid girl young braids student', 'child', '#ce9477', '#9b6898', '#48313f', '#56657a', 'braids', 'tunic', 'earring'],
  ['theo', 'Theo', 'Kids & elders', 'older man grandpa beard newsboy retiree', 'broad', '#d09a82', '#67766f', '#b7a1a6', '#4f445a', 'bald', 'cardigan', 'flatcap'],
  ['evelyn', 'Evelyn', 'Kids & elders', 'elder woman grandma glasses retiree', 'petite', '#855848', '#849069', '#b8acbd', '#564256', 'bun', 'coat', 'glasses'],
  ['coach-avery', 'Coach Avery', 'At work', 'sport gym trainer sneakers nonbinary', 'broad', '#b97863', '#657fa7', '#412b3d', '#363b56', 'shaved', 'track', 'none'],
  ['captain-reyes', 'Captain Reyes', 'At work', 'pilot transit uniform railway conductor captain', 'tall', '#ba7959', '#4f627c', '#383147', '#323c58', 'side', 'uniform', 'cap'],
  ['dr-sen', 'Dr. Sen', 'At work', 'doctor lab coat scientist nurse', 'medium', '#95614f', '#c8dace', '#333145', '#415c65', 'bob', 'coat', 'stethoscope'],
  ['chef-nico', 'Chef Nico', 'At work', 'cook restaurant baker apron toque', 'broad', '#e1a286', '#d4a789', '#5b3f3c', '#454258', 'side', 'apron', 'chefhat'],
  ['mechanic-ada', 'Mechanic Ada', 'At work', 'worker engineer overalls headscarf grease', 'petite', '#754c44', '#637e91', '#352936', '#536f80', 'curls', 'overalls', 'bandana'],
  ['detective-vale', 'Detective Vale', 'Adventure', 'film noir trenchcoat investigator spy', 'tall', '#c38a71', '#7e6559', '#3e2c3c', '#35334c', 'short', 'coat', 'fedora'],
  ['scout-ellis', 'Scout Ellis', 'Adventure', 'explorer hiker adventurer nonbinary outdoors', 'medium', '#986754', '#93945d', '#322a3a', '#51465b', 'locs', 'jacket', 'backpack'],
  ['commander-isha', 'Commander Isha', 'Adventure', 'space astronaut sci-fi explorer spacesuit', 'broad', '#b4775d', '#c9b6aa', '#433043', '#aa9faa', 'short', 'space', 'helmet'],
  ['ember', 'Ember', 'Adventure', 'fantasy knight traveler elf magic cloak', 'tall', '#bb7961', '#8e5770', '#d3976f', '#4a435b', 'ponytail', 'cloak', 'hood'],
  ['sol', 'Sol', 'Adventure', 'wizard magic old fantasy cloak silver', 'tall', '#aa775f', '#73678d', '#d2afac', '#524360', 'locs', 'cloak', 'wizardhat'],
  ['rosa', 'Rosa', 'Everyday', 'woman afro natural blazer glasses creative designer', 'broad', '#7f4b42', '#bc7159', '#302333', '#4a4f67', 'afro', 'jacket', 'earring'],
  ['aiko', 'Aiko', 'Kids & elders', 'older lady grandmother pink cardigan', 'petite', '#c89377', '#a87a91', '#bba6ae', '#54495f', 'bob', 'cardigan', 'glasses'],
  ['terry', 'Terry', 'Everyday', 'streetwear nonbinary pink hair sleeveless', 'medium', '#d29377', '#629b99', '#b36482', '#534363', 'shaved', 'tee', 'piercing'],
  ['samir', 'Samir', 'At work', 'barista baker waiter apron beard glasses', 'tall', '#9a6353', '#8f7b65', '#34273a', '#475165', 'top', 'apron', 'beard']
];

function swatch(value, fallback) {
  return /^#[0-9a-f]{6}$/i.test(value ?? '') ? value : fallback;
}

function tone(hex, strength) {
  const end = strength < 0 ? 0 : 255;
  return '#' + [1, 3, 5].map(index => {
    const channel = Number.parseInt(hex.slice(index, index + 2), 16);
    return Math.round(channel + (end - channel) * Math.abs(strength)).toString(16).padStart(2, '0');
  }).join('');
}

const path = (d, fill, stroke = ink, width = 2.4, extra = '') =>
  `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
const line = (d, color = ink, width = 2, extra = '') => path(d, 'none', color, width, extra);
const oval = (x, y, rx, ry, fill, stroke = 'none', width = 2, extra = '') =>
  `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" stroke="${stroke}" stroke-width="${width}" ${extra}/>`;
const rect = (x, y, width, height, fill, radius = 2, stroke = ink, border = 2.4) =>
  `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${radius}" fill="${fill}" stroke="${stroke}" stroke-width="${border}"/>`;
const group = (transform, contents) => `<g transform="${transform}">${contents}</g>`;

const measures = {
  petite: { scaleX: 0.88, scaleY: 0.94, neck: 0 },
  medium: { scaleX: 1, scaleY: 1, neck: 0 },
  tall: { scaleX: 1.04, scaleY: 1.03, neck: 1 },
  broad: { scaleX: 1.15, scaleY: 0.99, neck: 2 },
  child: { scaleX: 0.8, scaleY: 0.79, neck: -3 }
};

const positions = {
  standing: {
    legs: [[[-14, 180], [-18, 253], [-24, 309]], [[14, 180], [18, 253], [22, 309]]],
    arms: [[[-25, 107], [-38, 147], [-36, 183]], [[25, 107], [40, 146], [38, 180]]],
    tilt: 0, head: [0, 0, 0], lift: 0
  },
  walking: {
    legs: [[[-14, 180], [-28, 245], [-46, 302]], [[14, 180], [28, 248], [48, 305]]],
    arms: [[[-25, 107], [-31, 148], [1, 161]], [[25, 107], [36, 149], [58, 166]]],
    tilt: -2, head: [2, 0, 3], lift: 2
  },
  waving: {
    legs: [[[-14, 180], [-18, 253], [-23, 309]], [[14, 180], [18, 253], [29, 309]]],
    arms: [[[-25, 107], [-43, 140], [-48, 172]], [[25, 107], [56, 127], [69, 88]]],
    tilt: -3, head: [1, 0, 6], lift: 0
  },
  sitting: {
    legs: [[[-14, 180], [28, 216], [31, 282]], [[14, 180], [63, 205], [71, 265]]],
    arms: [[[-25, 107], [-28, 157], [4, 188]], [[25, 107], [45, 148], [49, 189]]],
    tilt: 5, head: [1, 1, 1], lift: 19
  },
  running: {
    legs: [[[-14, 180], [-41, 229], [-77, 203]], [[14, 180], [60, 216], [57, 268]]],
    arms: [[[-25, 107], [-56, 127], [-77, 113]], [[25, 107], [48, 124], [78, 94]]],
    tilt: 15, head: [2, -1, -3], lift: 12
  },
  pointing: {
    legs: [[[-14, 180], [-19, 252], [-30, 308]], [[14, 180], [17, 249], [27, 310]]],
    arms: [[[-25, 107], [-40, 149], [-42, 182]], [[25, 107], [60, 110], [94, 99]]],
    tilt: 1, head: [2, -2, -4], lift: 0
  },
  thinking: {
    legs: [[[-14, 180], [-16, 253], [-24, 309]], [[14, 180], [20, 253], [19, 309]]],
    arms: [[[-25, 107], [-31, 155], [16, 154]], [[25, 107], [32, 144], [18, 85]]],
    tilt: -5, head: [2, 0, 6], lift: 0
  }
};

const walkFrames={
  passing:{legs:[[[-14,180],[-10,246],[19,288]],[[14,180],[21,251],[24,310]]],
    arms:[[[-25,107],[-33,147],[-33,176]],[[25,107],[37,143],[51,166]]],tilt:-1,head:[1,0,2],lift:-1,shoe:[0,10]},
  return:{legs:[[[-14,180],[10,249],[44,305]],[[14,180],[-4,247],[-33,297]]],
    arms:[[[-25,107],[-35,136],[12,148]],[[25,107],[31,150],[28,179]]],tilt:-3,head:[2,1,4],lift:2,shoe:[-12,12]},
};

const gestureArms = {
  relaxed: positions.standing.arms,
  waving: positions.waving.arms,
  pointing: positions.pointing.arms,
  thinking: positions.thinking.arms,
  crossed: [[[-25, 107], [-35, 144], [14, 131]], [[25, 107], [34, 143], [-13, 136]]],
  'hands-on-hips': [[[-25, 107], [-46, 135], [-27, 153]], [[25, 107], [49, 133], [28, 153]]]
};

const stancePositions = {
  standing: positions.standing,
  walking: positions.walking,
  running: positions.running,
  sitting: positions.sitting,
  wide: {
    legs: [[[-14, 180], [-27, 250], [-40, 309]], [[14, 180], [29, 250], [42, 309]]],
    tilt: 0, lift: 0
  },
  kneeling: {
    legs: [[[-14, 180], [-26, 246], [-57, 249]], [[14, 180], [51, 206], [61, 254]]],
    tilt: 5, lift: 55
  }
};

const hairArtwork = {
  waves: [
    'M-29 75Q-36 61-29 46Q-26 25-7 21Q12 16 25 28Q31 34 28 52Q28 65 36 81Q27 92 13 94L-1 86Q-23 95-31 84Z',
    'M-28 61Q-34 39-18 26Q-10 19 6 21Q26 19 30 39Q18 43 12 33Q4 49-20 51L-17 76Q-25 72-28 61Z',
    'M-24 39Q-16 24 4 27M-26 45Q-24 69-20 79M24 29Q29 35 29 43M27 61Q28 76 32 81'
  ],
  short: [
    'M-26 58V39Q-21 21 6 23Q25 23 28 39L28 54Z',
    'M-25 57Q-30 40-22 29Q-16 19 1 22Q17 16 28 27L32 38Q17 43 11 34Q-2 45-19 41L-19 58Z',
    'M-21 32Q-12 25 2 27M17 24L25 29'
  ],
  side: [
    'M-24 56L-27 39Q-20 24 5 24Q25 24 28 48L27 61Z',
    'M-26 53Q-30 30-17 24Q3 17 21 27Q30 30 30 43Q18 38 13 30Q3 44-18 43L-20 55Z',
    'M-23 37Q-11 25 10 28M23 33L28 39'
  ],
  top: [
    'M-25 58L-23 35Q-13 23 9 25Q26 24 28 48L26 58Z',
    'M-26 54L-29 34Q-35 27-26 25Q-34 16-20 17Q-19 8-5 14Q4 5 12 14Q25 9 27 20Q40 22 30 34L27 44Q20 42 16 35Q1 42-20 40L-20 53Z',
    'M-23 25Q-19 19-13 24M-4 17Q1 14 7 18M21 21Q26 20 27 25'
  ],
  curls: [
    'M-31 54Q-38 52-31 43Q-36 34-26 31Q-27 22-15 21Q-11 12 0 17Q10 12 16 18Q27 16 28 27Q38 29 34 39Q42 48 33 55Q37 65 28 70L-23 69Q-36 67-31 54Z',
    'M-27 56Q-37 49-29 41Q-34 34-26 30Q-25 18-13 21Q-6 12 3 19Q12 11 18 20Q27 15 29 27Q39 30 34 39Q37 47 29 49Q24 54 19 45Q13 44 15 36Q4 46-2 39Q-14 47-20 41L-20 55Z',
    'M-26 37Q-22 32-17 35M-14 27Q-9 22-5 27M4 26Q8 22 12 26M22 30Q28 27 29 31'
  ],
  afro: [
    'M-40 58Q-49 46-39 39Q-44 25-31 23Q-31 11-19 12Q-10 1 1 9Q14 3 22 12Q35 8 37 22Q49 27 44 37Q55 51 43 57Q49 69 37 75L-30 77Q-49 72-40 58Z',
    'M-31 57Q-41 51-37 42Q-40 34-33 30Q-34 19-22 19Q-15 11-5 15Q4 7 12 15Q23 11 28 21Q38 18 40 29Q48 36 41 44Q47 53 35 56Q20 53 17 36Q5 48-20 46L-22 59Z',
    'M-36 46Q-34 39-27 42M-31 30Q-29 26-23 26M-18 21Q-14 17-8 21M0 18Q5 14 9 19M16 22Q21 20 24 25M31 30Q36 28 39 33M36 44Q41 43 43 47'
  ],
  shaved: [
    'M-24 55Q-26 35-12 26Q1 21 21 28Q29 35 25 51Z',
    'M-24 54Q-23 45-22 43Q-29 42-26 30Q-21 19-5 22Q0 15 15 22L30 31L28 41Q20 42 13 32Q4 42-18 43L-18 54Z',
    'M-21 28Q-12 22-4 25M4 22Q15 23 22 28M-22 46L-20 47M-23 50L-21 51'
  ],
  bald: [
    'M-25 59Q-30 38-16 29Q8 20 23 38L27 60Z',
    'M-24 58Q-27 53-25 43L-20 43L-19 54ZM22 43L27 44L26 58L22 57Z',
    'M-24 48L-22 51M25 48L25 52'
  ],
  bob: [
    'M-30 69Q-37 58-29 38Q-27 23-9 20Q11 16 26 27Q35 36 33 54L35 75Q19 86 9 77L-16 79Q-24 80-34 72Z',
    'M-28 68Q-34 54-29 37Q-25 23-10 21Q14 17 25 28Q32 32 33 46L31 70L23 73L23 49Q21 40 12 33Q2 47-20 48L-19 71Z',
    'M-24 41Q-20 31-10 28M-30 55V66M27 41L29 62'
  ],
  bun: [
    'M-23 49Q-30 41-23 30Q-33 22-22 13Q-13 7-4 17Q7 20 8 26Q26 24 28 45L26 59Z',
    'M-27 55Q-30 33-14 25Q8 17 24 31Q29 35 28 47Q22 44 19 33Q7 42-19 43L-20 56Z',
    'M-21 30Q-12 24 0 27M-24 18Q-20 13-15 17'
  ],
  ponytail: [
    'M-19 45Q-41 38-43 64Q-42 83-57 92Q-29 105-22 84Q-10 64-17 56L26 59L26 34L11 23L-14 26Z',
    'M-26 57Q-32 42-22 30Q-12 20 6 22Q24 23 29 39L29 48Q21 45 16 34Q2 46-19 45L-20 59Z',
    'M-33 50Q-39 59-39 69M-24 36Q-16 27-6 27M23 34L26 42'
  ],
  braids: [
    'M-27 53Q-40 52-37 68Q-43 80-38 86Q-43 99-48 105Q-35 113-27 101Q-27 95-23 86Q-25 71-19 64ZM23 50Q37 53 33 67Q38 78 34 85Q41 95 44 101Q34 111 24 99Q24 88 20 85Q23 71 18 63Z',
    'M-27 55Q-33 36-19 27Q-9 19 7 22Q27 21 29 40L28 51Q23 46 17 36Q5 43-20 45L-21 58Z',
    'M-36 73L-28 77M-36 84L-29 87M-36 95L-31 96M24 72L32 75M26 85L34 90'
  ],
  locs: [
    'M-17 25Q-37 23-36 44L-40 77L-30 84L-22 97L-10 91L19 94L33 86L38 77L33 63L35 44Q30 22 6 21Z',
    'M-26 59Q-34 38-23 31Q-14 18 5 22Q22 18 31 31L35 51L26 64L21 47L20 34Q3 46-21 43L-20 64Z',
    'M-23 36Q-16 27-6 28M-27 44L-29 72L-24 86M-34 57L-35 72M26 44L29 74L25 84M33 52L34 72'
  ],
  hijab: [
    'M-30 86Q-33 69-32 49Q-33 24-11 17Q14 9 30 31Q40 54 29 70L41 92L20 109L-1 104L-38 100Z',
    'M-29 60Q-35 38-20 25Q-10 14 9 20Q28 23 33 45Q27 36 20 33Q8 27-7 31Q-20 33-24 47L-22 65Q-13 80 12 80Q23 78 27 68Q27 81 15 89L30 95Q23 106 8 105L-11 97Q-21 93-35 96L-30 80Z',
    'M-24 37Q-14 21 9 24M-27 55Q-27 76-12 82M-13 92Q0 97 16 96'
  ]
};

export const hairStyles = ['default', ...Object.keys(hairArtwork)];

function speechMouth(shape, x, y, lip) {
  if (shape==='open') return oval(x,y,4.7,2.5,'#512e3b',lip,1.25);
  if (shape==='round') return oval(x,y,3.3,4.1,'#573442',lip,1.25);
  if (shape==='wide') return group(`translate(${x} ${y})`,path('M-6-1Q1-4 6-1Q5 4 0 4Q-4 4-6-1Z','#512e3b',lip,1.2)+line('M-4-1q4-1 8 0','#fff1d8',.9));
  return '';
}

function face(skin, hair, style, expression, accessory, neck, elder, addGlasses, addBeard, mouthShape) {
  const shadow = tone(skin, -0.22);
  const litSkin = tone(skin, 0.33);
  const [back, front, texture] = hairArtwork[style];
  const lip = tone(skin, -0.49);
  const ageLines = elder
    ? line('M-19 58l-2 1m2 3l-3 2m40-7l2 2m-2 1l2 2M-10 66q2 5 6 7m20-7l-2 4m-21 3q2 3 6 4', shadow, 1)
    : '';
  const eyebrows = {
    neutral: ['M-16 49q5-3 10-1', 'M8 47q5-2 10 1'],
    happy: ['M-17 48q5-4 11-1', 'M8 46q6-3 11 1'],
    sad: ['M-16 50q5 0 10-3', 'M8 47q7 3 10 3'],
    angry: ['M-17 46l11 5', 'M8 50l11-6'],
    surprised: ['M-16 45q5-5 11-2', 'M8 42q6-3 11 1']
  }[expression];
  const mouths = {
    neutral: line('M2 69q5 1 11-1', lip, 1.6),
    happy: path('M-1 67Q6 70 15 66Q12 76 5 74Q0 73-1 67Z', '#653f4b', lip, 1.2) + line('M2 69Q8 71 12 68', '#fff1d8', 1.1),
    sad: line('M0 72Q6 67 13 70', lip, 1.6),
    angry: line('M1 71q4-4 11-3', lip, 1.8),
    surprised: oval(7, 70, 3.8, 4.1, '#6b4449', lip, 1)
  }[expression];
  const eyes = expression === 'happy'
    ? line('M-16 55q4-4 9 0M9 54q4-4 9 0', deepInk, 1.65)
    : oval(-10, 56, 1.85, expression === 'surprised' ? 3.05 : 2.25, deepInk)
      + oval(14, 55, 1.75, expression === 'surprised' ? 2.9 : 2.1, deepInk)
      + oval(-9.6, 55.5, 0.47, 0.58, '#f6dfd1') + oval(14.4, 54.5, 0.43, 0.54, '#f6dfd1');
  return path(back, tone(hair, -0.13)) +
    path(`M-10 72L-12 ${92 + neck}Q0 ${104 + neck} 14 ${92 + neck}L12 71Z`, skin) +
    path('M-10 76L10 74L11 84Q4 90-10 87Z', shadow, 'none') +
    path('M-22 41Q-19 28 1 28Q24 27 25 45L25 58Q24 68 17 75Q10 82 1 81Q-14 79-20 69L-23 60Q-32 61-31 54Q-30 49-24 50Z', skin) +
    path('M-25 53Q-29 52-29 56Q-28 59-23 59L-20 69Q-9 79 1 79Q12 79 18 73Q8 83-3 81Q-15 80-21 71L-25 62Q-32 61-31 55Q-30 52-25 53Z', shadow, 'none') +
    path('M0 36Q11 33 19 42Q21 47 19 48Q10 45 4 50Q2 56-1 55Q-5 52-3 47Z', litSkin, 'none', 0, 'opacity=".31"') +
    path('M17 59Q20 55 23 59Q21 64 17 64ZM-15 60q4-2 7 1q-2 5-6 4Z', '#c95b67', 'none', 0, 'opacity=".25"') +
    line(eyebrows[0], hair, 1.75) + line(eyebrows[1], hair, 1.75) + eyes +
    line('M2 52l-1 8q-1 3 5 2', shadow, 1.5) + line('M-28 56q1-2 4 0', shadow, 1.3) + ageLines +
    (addBeard ? path('M-21 62Q-16 65-12 65Q-8 68-2 66Q7 65 15 65L23 61Q22 72 13 78Q1 86-11 77Q-17 73-21 62Z', hair, ink, 1.3)
      + line('M-14 69Q-9 74-5 75M-6 68l4 6M16 68q-2 4-5 5', tone(hair, 0.23), 1) : '') +
    (speechMouth(mouthShape,7,69,lip) || mouths) + path(front, hair, ink, 1.9) +
    line(texture, tone(hair, 0.24), 1.25) +
    line('M-25 43Q-25 33-16 27', '#f7ca9b', 1.2, 'opacity=".52"') +
    faceAccessory(accessory) + (addGlasses ? faceAccessory('glasses') : '');
}

function faceAccessory(accessory) {
  const brass = '#dcbc78';
  switch (accessory) {
    case 'glasses':
      return path('M-20 51Q-16 48-4 50Q-2 56-5 61Q-14 65-19 59ZM6 49Q15 46 23 50Q25 55 20 59Q11 62 7 57Z',
        '#f7eeed', '#57404e', 1.8, 'fill-opacity=".18"') + line('M-4 53Q1 49 7 52M-20 53l-5-1', '#57404e', 1.8);
    case 'earring':
      return oval(-25, 62, 2.9, 4, 'none', brass, 1.4);
    case 'piercing':
      return oval(-26, 56, 1.6, 1.5, brass) + oval(2, 61.7, 1.1, 1.3, brass);
    case 'beanie':
      return path('M-26 41Q-28 23-14 18Q-7 14 9 16Q22 19 28 32L28 41Z', '#954f52') +
        path('M-28 38Q-2 29 28 34L30 42Q3 37-27 47Z', '#ae6666', ink, 1.7) +
        line('M-21 35l1-7M-14 33l2-9M-6 31l1-10M5 31l-1-9M15 31l-2-8M23 33l-2-5', '#ce8982', 1.2);
    case 'flatcap':
      return path('M-26 40Q-26 22-8 22Q6 21 22 26L29 36L40 39L39 43Q15 37-23 45Z', '#737472') +
        line('M-22 36Q2 28 20 35M-10 23Q-19 26-22 34', '#a8a393', 1.4);
    case 'cap':
      return path('M-27 39L-23 25Q-17 18 4 20Q25 19 31 32L31 39Q13 36-24 45Z', '#465b73') +
        path('M-24 39Q0 34 29 36L45 40Q36 48 9 44L-23 46Z', '#303f58') +
        rect(1, 29, 9, 6, brass, 1, '#51425a', 1);
    case 'fedora':
      return path('M-29 38L-23 23Q-16 17-3 22Q10 17 22 22L28 37Z', '#725767') +
        path('M-29 35Q-3 32 28 34L45 39Q42 45 12 43L-42 47Q-49 43-45 40Z', '#493b53') +
        line('M-22 34q30-5 46 0', '#bd8c7a', 1.6);
    case 'bandana':
      return path('M-30 37Q-5 24 29 31L34 38Q1 34-29 48Z', '#c76865', ink, 1.7) +
        path('M-27 40q-13-3-17 8l11-3l-9 10q11 0 16-9Z', '#a94f58', ink, 1.2) +
        line('M-22 39l4-1M-11 35l4-1M1 33h4M14 32l4 1', '#f4b08e', 1.2);
    case 'chefhat':
      return path('M-24 35L-26 21Q-40 17-35 8Q-30-2-20 5Q-18-4-6 1Q0-5 9 1Q26-3 29 8Q42 9 36 20Q33 24 25 24L26 35Q-4 27-24 35Z', '#e9d8bd') +
        line('M-26 21Q-11 18 26 23M-15 10l4 12M9 9l-1 12', '#b6a390', 1.35);
    case 'helmet':
      return oval(0, 54, 38, 37, '#d2c2b1', ink, 2.6, 'fill-opacity=".21"') +
        path('M-34 54Q-38 37-19 22Q2 10 22 23L29 30Q-1 19-21 37Q-25 43-29 57Z', '#f7e6d4', ink, 1.7) +
        path('M-28 67Q1 82 26 67L19 83Q10 90-10 87Z', '#9c8790') +
        line('M-9 29Q8 25 18 33M-25 41l-2 7', '#fff8e8', 2.3);
    case 'hood':
      return path('M-32 78Q-45 68-42 47Q-35 22-9 13Q13 8 32 36Q38 51 31 70L24 80L21 77Q31 58 25 44Q16 29 5 27Q-19 24-25 48Q-29 64-19 78Z', '#835369') +
        line('M-36 53Q-31 30-14 22', '#ba8190', 1.4);
    case 'wizardhat':
      return path('M-26 37Q-27 25-17 12Q-8 1 6-3L16 2Q3 8 9 14L26 36Z', '#766080') +
        path('M-28 34Q-11 31 14 33L41 38Q40 44 16 44Q-11 43-38 49L-50 45Q-41 38-28 34Z', '#5b486d') +
        path('M-24 29Q-4 25 19 27L24 35Q1 33-27 38Z', '#a17988', ink, 1.3) +
        oval(-3, 31, 4, 3.5, '#ebc680', '#704862', 1.4);
    default:
      return '';
  }
}

function rearHead(skin, hair, style, accessory, neck) {
  const [back, , texture] = hairArtwork[style];
  const exposed = ['bald', 'shaved', 'short', 'side', 'top'].includes(style);
  const hairline = style === 'bald' ? skin : hair;
  const helmet = accessory === 'helmet';
  return path(`M-11 70L-12 ${93 + neck}Q0 ${100 + neck} 14 ${92 + neck}L12 70Z`, skin) +
    path('M-25 53Q-33 52-29 62Q-26 67-22 62H22Q29 66 32 59Q34 53 26 52Z', skin, ink, 1.7) +
    path(back, hair) +
    (exposed ? path('M-26 54Q-27 28-5 24Q24 20 27 49L26 59Q23 72 11 76Q-2 81-14 73Q-22 69-26 54Z', hairline, ink, 2) +
      line('M-18 43q5-9 17-12m-19 18q3-5 6-7', tone(hairline, 0.24), 1.4) : line(texture, tone(hair, 0.2), 1.35)) +
    (helmet ? oval(0, 54, 39, 39, '#c6bac1', ink, 2.6) + line('M-31 53q4-37 36-35', '#eadbd4', 1.7) : faceAccessory(accessory));
}

function profileHead(skin, hair, style, expression, accessory, neck, glasses, beard, mouthShape) {
  const [back, front, texture] = hairArtwork[style];
  const shadow = tone(skin, -0.24);
  const brow = { neutral: 'M7 48q6-2 11-1', happy: 'M7 47q6-3 11-2', sad: 'M7 47q6 2 11 1',
    angry: 'M7 45l11 5', surprised: 'M7 43q6-4 11-2' }[expression];
  const mouth = { neutral: 'M15 68l9-1', happy: 'M15 66q4 5 9 0', sad: 'M15 70q4-4 9-2',
    angry: 'M15 69l9-3', surprised: 'M18 66q6 0 5 5q-3 3-5-5Z' }[expression];
  const eye = expression === 'happy' ? line('M7 55q5-4 10-1', ink, 1.7)
    : oval(14, 54, 2.2, expression === 'surprised' ? 3.4 : 2.25, ink) + oval(14.5, 53, 0.55, 0.6, '#f6dfd1');
  const cheek = path('M-8 59q6-4 11 4q-4 6-10 1Z', '#c95b67', 'none', 0, 'opacity=".22"');
  const facialHair = beard ? path('M-9 64q9 7 20 2l14 1q2 9-11 15q-13 5-22-3Z', hair, ink, 1.4) : '';
  const frame = glasses ? path('M4 52q7-4 20-2l1 5q-7 8-19 5Z', '#e9dce2', '#57404e', 1.75, 'fill-opacity=".27"') +
    line('M4 52l-18 4m39-3l3 1', '#57404e', 1.6) : '';
  return path(back, tone(hair, -0.13)) +
    path(`M-10 72L-12 ${92 + neck}Q0 ${103 + neck} 13 ${92 + neck}L11 72Z`, skin) +
    path('M-17 43Q-17 28 6 28Q27 31 26 48L26 52L34 61Q34 64 27 65L25 73Q20 81 10 81Q-4 79-11 67Q-20 70-24 60Q-25 52-17 52Z', skin) +
    path('M-22 55q-5 7 3 11l8-1q8 12 18 13l14 0q-8 8-21 1q-8-4-13-12q-8 3-11-6Z', shadow, 'none') +
    cheek + line(brow, hair, 1.7) + eye + line('M-22 58q3-3 6 1m44 4h2', shadow, 1.55) +
    facialHair + (speechMouth(mouthShape,20,69,tone(skin,-0.45)) || line(mouth, tone(skin, -0.45), 1.75)) + path(front, hair, ink, 1.9) +
    line(texture, tone(hair, 0.24), 1.25) + faceAccessory(accessory) + frame;
}

function leg(joints, color, shadow, scale, back) {
  const [[x, y], [kneeX, kneeY], [footX, footY]] = joints;
  const width = 13 * scale;
  const sx = back ? -1 : 1;
  const smooth = `M${x - width} ${y}Q${x - width + sx * 2} ${y + 25} ${kneeX - width * 0.82} ${kneeY}L${footX - width * 0.58} ${footY}Q${footX} ${footY + 4} ${footX + width * 0.63} ${footY}L${kneeX + width * 0.75} ${kneeY}Q${x + width} ${y + 22} ${x + width} ${y}Z`;
  const seam = `M${x + width * 0.62} ${y + 8}L${kneeX + width * 0.36} ${kneeY}L${footX + width * 0.35} ${footY - 6}`;
  return path(smooth, color) +
    line(seam, shadow, 3.15) +
    line(`M${kneeX - width * 0.67} ${kneeY - 3}l${width * 0.61} -3M${footX - width * 0.53} ${footY - 5}l${width * 1.06} 1`, tone(color, 0.23), 1.3);
}

function shoe([x, y], outfit, angle, back, style, rear) {
  const track = style === 'track' || style === 'space' || style === 'hoodie';
  const leather = track ? tone(outfit, 0.29) : tone(outfit, -0.42);
  const sole = track ? '#e4ceaf' : '#665060';
  const heel = path('M-8-3Q-2 1 6-3L10 5L9 13Q0 16-11 12L-12 7Z', leather) +
    path('M-11 10Q-2 13 9 10L9 15Q-2 18-11 14Z', sole, ink, 1.4) +
    line('M-6 3q4 2 9 0', tone(leather, 0.3), 1.1);
  return group(`translate(${x} ${y}) rotate(${angle}) scale(${back ? 0.92 : 1} 1)`, rear ? heel :
    path('M-8-3Q-2 1 5-3L10 1L16 4Q25 4 27 10L25 14L-11 14Q-13 7-8-3Z', leather) +
    path('M-11 10Q4 12 26 10L25 15H-11Z', sole, ink, 1.4) +
    line('M7 2l-2 3M12 4L9 7M19 7l4 1', tone(leather, 0.34), 1.1));
}

function sleeve(joints, color, skin, style, back, gesture) {
  const [[x, y], [elbowX, elbowY], [handX, handY]] = joints;
  const angle = Math.atan2(handY - elbowY, handX - elbowX) * 180 / Math.PI - 90;
  const arm = `M${x} ${y}Q${(x + elbowX) / 2} ${(y + elbowY) / 2} ${elbowX} ${elbowY}L${handX} ${handY}`;
  const sleeveShadow = tone(color, -0.28);
  const short = style === 'tee';
  const cuff = short ? '' :
    group(`translate(${handX} ${handY}) rotate(${angle})`, rect(-8.2, -5, 16.4, 7.5, sleeveShadow, 2.8, ink, 1.5));
  const palm = gesture === 'pointing'
    ? 'M-6 0Q-9 11-3 12L-3 21Q-2 28 1 24L3 13Q6 16 8 13Q8 7 5 4L5 0Z'
    : gesture === 'waving'
      ? 'M-6 0Q-8 6-7 12L-5 20Q-2 25-1 20L-2 11L2 21Q4 24 5 21L4 10L8 17Q10 18 10 15L8 5L5 0Z'
      : 'M-6 0L-8 9Q-8 14-5 16L1 15Q6 13 7 8L5 0Z';
  return line(arm, ink, back ? 19 : 21) +
    line(arm, short ? skin : color, back ? 15 : 17) +
    (short ? line(`M${x} ${y}L${x + (elbowX - x) * 0.63} ${y + (elbowY - y) * 0.63}`, color, back ? 17 : 19) : '') +
    line(`M${x - 3} ${y + 6}L${elbowX - 4} ${elbowY - 1}l${(handX - elbowX) * 0.53} ${(handY - elbowY) * 0.53}`, tone(short ? skin : color, 0.22), 1.6) +
    cuff + group(`translate(${handX} ${handY}) rotate(${angle})`,
      path(palm, skin, ink, 1.6) + line('M-5 5Q-3 8 1 8', tone(skin, -0.25), 1.05));
}

function torso(color, pants, style, accessory) {
  const shadow = tone(color, -0.23);
  const light = tone(color, 0.3);
  const shirt = '#c3a7a0';
  const long = ['coat', 'cloak', 'tunic'].includes(style);
  const jacket = ['coat', 'jacket', 'cardigan', 'uniform'].includes(style);
  const bottom = style === 'cloak' ? 228 : long ? 207 : 181;
  const hem = long ? 39 : 28;
  const shape = `M-28 102Q-21 93-12 90Q-2 101 13 90Q26 93 31 103L27 142Q26 163 ${hem} ${bottom}Q8 ${bottom + 8} -${hem} ${bottom}Q-27 161-27 140Z`;
  const seam = `M-25 111Q-21 129-22 147L-${hem - 5} ${bottom - 5}`;
  let details = '';
  if (jacket) {
    details = path(`M-10 93Q0 102 12 93L9 ${bottom + 2}L-12 ${bottom + 1}Z`, style === 'uniform' ? '#aca290' : shirt, ink, 1.3) +
      path('M-11 91L-24 100L-18 119L-11 116L-14 125L-6 137L-9 106Z', light, ink, 1.55) +
      path('M12 91L23 100L21 113L14 116L18 121L7 138L9 108Z', light, ink, 1.55) +
      line(`M-13 135l-3 ${bottom - 139}M14 135l4 ${bottom - 140}`, shadow, 1.55) +
      line('M-26 149l10-5M18 146l8 2', ink, 1.7);
    if (style === 'jacket' || style === 'uniform') {
      details += path('M-26 122l10-1l-1 9l-9 1ZM16 121l9 1v8l-8-1Z', color, ink, 1.05);
    }
    if (style === 'uniform') {
      details += rect(-32, 101, 13, 3.5, '#d9b174', 1, ink, 0.8) + rect(20, 101, 12, 3.5, '#d9b174', 1, ink, 0.8) +
        line('M0 108v37', '#6b5363', 2) + oval(22, 124, 2.8, 3.5, '#e2be72', ink, 0.8);
    }
    if (style === 'cardigan') {
      details += oval(13, 140, 1.65, 1.65, ink) + oval(14, 153, 1.65, 1.65, ink) + oval(15, 165, 1.65, 1.65, ink);
    }
  } else if (style === 'hoodie') {
    details = path('M-21 98Q-19 87-11 90Q4 105 14 90Q29 86 26 98L15 116L-9 112Z', shadow, ink, 1.5) +
      line('M-6 102l-5 24M9 103l2 24', '#ddd0b1', 1.35) +
      path('M-16 153Q0 157 16 152L19 171H-19Z', light, ink, 1.3) +
      line('M-16 155l-3 11M16 154l3 11M-21 175h44', shadow, 1.5);
  } else if (style === 'apron' || style === 'overalls') {
    const material = style === 'overalls' ? tone(pants, 0.15) : '#755d66';
    details = path('M-18 95L-10 93L-8 118H10L13 93L21 98L21 130L28 181Q0 186-27 180L-19 132Z', material, ink, 1.6) +
      path('M-12 126H13L11 144Q-3 149-12 141ZM-20 158Q4 163 22 155L23 173Q6 179-22 173Z',
        tone(material, 0.22), ink, 1.15) +
      oval(-13, 116, 2, 2.4, '#e8c480') + oval(16, 116, 2, 2.4, '#e8c480');
  } else if (style === 'space') {
    details = path('M-20 97L-10 93L-7 103H9L13 93L25 98L18 113H-13Z', '#79697d', ink, 1.6) +
      path('M-18 146L20 144L26 167L-24 169Z', '#a8a7aa', ink, 1.6) +
      rect(-11, 122, 26, 15, '#715c77', 3, ink, 1.3) +
      line('M-6 129h3m4 0h3m4 0h3', '#f3c975', 1.6) +
      line('M-15 153l2 7M18 151l1 8M-18 176h40', '#e6d5c2', 1.45);
  } else if (style === 'cloak') {
    details = path('M-15 92Q-7 105 8 103L17 91L30 101L20 118L-1 111L-20 116L-30 104Z', light, ink, 1.7) +
      path('M-3 108Q7 146 15 220L5 227Q9 171-6 111Z', shadow, 'none') +
      oval(0, 110, 4, 3.7, '#e7bb72', ink, 1.3) +
      line('M-31 212q24 9 59 3', tone(color, 0.32), 1.7);
  } else {
    details = path('M-13 91Q-5 102 13 92L15 99Q0 111-17 99Z', light, ink, 1.3);
    if (style === 'track') {
      details += line('M-21 106l-3 55M20 106l6 55', '#d8c8b8', 2.7) + line('M0 105l1 75', ink, 1.8) + line('M-19 146l11 4M13 148l11-4', ink, 1.45);
    }
    if (style === 'tunic') {
      details += path('M-28 154Q0 163 29 154L30 162Q0 172-30 164Z', '#52435b', ink, 1.2) +
        rect(-3, 158, 10, 8, '#e0b77c', 2, ink, 1.05);
    }
    if (style === 'tee') {
      details += line('M-12 123h20m-14 5h21', light, 1.6) + line('M-22 171q20 5 43 0', shadow, 1.5);
    }
  }
  return path(shape, color) +
    path(`M18 99Q25 99 31 105L27 142L${hem} ${bottom}Q${hem - 6} ${bottom + 2} ${hem - 11} ${bottom + 4}Q22 164 18 99Z`, shadow, 'none') +
    line(seam, light, 1.8) +
    line(`M-${hem - 5} ${bottom - 5}Q0 ${bottom + 2} ${hem - 6} ${bottom - 5}`, light, 1.45, 'opacity=".67"') +
    details + bodyAccessory(accessory);
}

function rearTorso(color, style, accessory) {
  const long = ['cloak', 'tunic', 'coat'].includes(style);
  const bottom = style === 'cloak' ? 228 : long ? 207 : 181;
  const hem = long ? 39 : 28;
  const highlight = tone(color, 0.29);
  const shade = tone(color, -0.25);
  const cut = `M-29 104Q-22 93-11 90L10 90Q28 94 31 103L27 145L${hem} ${bottom}Q0 ${bottom + 6}-${hem} ${bottom}L-25 146Z`;
  const collar = path('M-15 92Q0 100 15 92L20 100Q0 111-19 101Z', shade, ink, 1.55);
  const seam = line(`M0 112v${bottom - 120}m-14 7h28`, shade, 1.5);
  const yoke = line('M-24 110q23 11 49 0M-26 114l4 26', highlight, 1.8);
  const bag = accessory === 'backpack'
    ? path('M-23 115q7-9 24-9q19 0 25 12l5 38q0 16-18 17h-28q-18-2-17-17Z', '#9e6a73') +
      path('M-18 145q16-8 33-4l4 20q-19 9-41 0Z', '#ba8585', ink, 1.55) +
      line('M-17 122q13-11 36-1m-31 29q15-4 27 0', '#d8ac94', 1.3)
    : '';
  const strap = accessory === 'satchel' ? path('M19 96Q0 130-28 165l3 7q35-41 49-72Z', '#634456', ink, 1.5) +
    path('M-43 161q19-9 35-3l4 28q-19 11-39 3Z', '#8d6163') : '';
  return path(cut, color) + collar + yoke + seam + strap + bag;
}

function bodyAccessory(accessory) {
  switch (accessory) {
    case 'satchel':
      return path('M-22 96Q-5 125 26 164L23 170Q-8 133-27 99Z', '#634456', ink, 1.5) +
        line('M-24 99q20 35 47 65', '#deb785', 1, 'opacity=".65"') +
        path('M15 159l19-4q7 1 11 7l5 23q1 5-5 6l-25 6q-5 0-7-6l-4-23Z', '#79555c') +
        path('M12 164l27-5l3 13q-10 8-27 7Z', '#ac715c', ink, 1.35) +
        rect(24, 174, 8, 6, '#dbb679', 1.2, ink, 1.1);
    case 'backpack':
      return path('M-28 101l5-3q5 19 9 38l-5 2q-5-26-9-37ZM22 99l5 3l-2 35l-5-1Z', '#6f5263', ink, 1.35) +
        line('M-20 126q20 9 43 1', '#6f5263', 2.2);
    case 'stethoscope':
      return line('M-14 97q-5 31 6 36q17 7 24-16l-1-18M-8 133q0 16 14 9l8-10', '#566477', 2.25) +
        oval(15, 132, 4.5, 4.5, '#c5ac9d', '#49556b', 1.45);
    default:
      return '';
  }
}

function humanArt(profile, options) {
  const [id, , , , stature, naturalSkin, naturalOutfit, naturalHair, pants, naturalHairStyle, naturalTop, accessory] = profile;
  const outfit = swatch(options.outfit, naturalOutfit);
  const hair = swatch(options.hair, naturalHair);
  const skin = swatch(options.skin, naturalSkin);
  const pose = poses.includes(options.pose) ? options.pose : 'standing';
  const expression = expressions.includes(options.expression) ? options.expression : 'neutral';
  const style = tops.includes(options.top) && options.top !== 'default' ? options.top : naturalTop;
  const hairStyle = Object.hasOwn(hairArtwork, options.hairStyle) ? options.hairStyle : naturalHairStyle;
  const customStance = Object.hasOwn(stancePositions, options.stance) ? options.stance : null;
  const stance = customStance ?? pose;
  const step=stance==='walking' && Object.hasOwn(walkFrames,options.walkPhase)?walkFrames[options.walkPhase]:null;
  const naturalPose = pose==='walking' && step ? step : positions[pose];
  const { legs, tilt, lift } = step || (customStance ? stancePositions[customStance] : naturalPose);
  const customGesture = Object.hasOwn(gestureArms, options.gesture) ? options.gesture : null;
  const gesture = customGesture ?? pose;
  const arms = customGesture ? gestureArms[customGesture] : naturalPose.arms;
  const { head: [headX, headY, headRotation] } = naturalPose;
  const bodyAngle = bodyAngles.includes(options.bodyAngle) ? options.bodyAngle : 'default';
  const headAngle = headAngles.includes(options.headAngle) ? options.headAngle : 'default';
  const rear = bodyAngle === 'back';
  const bodyMirrored = bodyAngle === 'left';
  const sideOn = ['left', 'right'].includes(bodyAngle);
  const headSideways = ['left', 'right'].includes(headAngle);
  const headMirrored = headSideways && (headAngle === 'left') !== bodyMirrored;
  const headPitch = { default: [0, 1], left: [0, 1], right: [0, 1], up: [-13, 1.04], down: [12, 0.9] }[headAngle];
  const addGlasses = options.glasses === 'on' || (options.glasses !== 'off' && accessory === 'glasses');
  const addBeard = options.beard === 'on' || (options.beard !== 'off' && accessory === 'beard');
  const headAccessory = ['glasses', 'beard'].includes(accessory) ? 'none' : accessory;
  const { scaleX, scaleY, neck } = measures[stature];
  const grounding = stance === 'sitting' ? 5 : stance === 'running' ? -6 : 0;
  const frontShoe = step?.shoe[1] ?? (stance === 'running' ? 12 : stance === 'walking' ? -9 : 0);
  const backShoe = step?.shoe[0] ?? (stance === 'walking' ? 14 : stance === 'running' ? -22 : stance === 'kneeling' ? -161 : 0);
  const limbScale = stature === 'child' ? 0.86 : 1;
  const armsOut = gesture === 'pointing' || gesture === 'running';
  const bothArmsInFront = ['crossed', 'hands-on-hips'].includes(gesture) && !rear;
  const direction = bodyMirrored ? -1 : 1;
  const baseWidth = gesture === 'pointing' ? 0.84 : armsOut ? 0.91 : 1;
  const horizontalScale = scaleX * baseWidth * (sideOn ? 0.73 : 1) * direction;
  const horizontalOrigin = gesture === 'pointing' ? 110 - direction * 9 : 110;
  const tallHeadpiece = ['wizardhat', 'chefhat', 'beanie'].includes(accessory) || headAngle === 'up';
  const verticalScale = scaleY * (tallHeadpiece ? 0.95 : 1);
  const elder = ['theo', 'aiko', 'evelyn', 'sol'].includes(id);
  const shirt = tone(outfit, -0.14);
  const shadowPants = tone(pants, -0.19);
  const bag = accessory === 'backpack' && !rear
    ? path('M-38 153Q-47 121-35 110Q-23 102-17 120L-20 155Z', '#966b70') +
      line('M-41 130q12-5 18 2', '#c38e86', 1.6)
    : '';
  const shadow = oval(113, 325 + grounding, stance === 'walking' ? 55 : 47, 5.5, '#241930', 'none', 0, 'opacity=".23"');
  const legArt =
    leg(legs[0], shadowPants, tone(shadowPants, -0.24), limbScale, true) +
    shoe(legs[0][2], pants, backShoe, true, style, rear) +
    leg(legs[1], pants, shadowPants, limbScale, false) +
    shoe(legs[1][2], pants, frontShoe, false, style, rear);
  let headArt;
  if (rear && !headSideways) {
    headArt = rearHead(skin, hair, hairStyle, headAccessory, neck);
  } else if (headSideways || sideOn) {
    headArt = profileHead(skin, hair, hairStyle, expression, headAccessory, neck, addGlasses, addBeard, options.mouth);
  } else {
    headArt = face(skin, hair, hairStyle, expression, headAccessory, neck, elder, addGlasses, addBeard, options.mouth);
  }
  const armBehind = sleeve(arms[0], shirt, tone(skin, -0.11), style, true);
  const chest = rear ? rearTorso(outfit, style, accessory) : torso(outfit, pants, style, accessory);
  const headWidth = (headSideways ? 0.8 : 1) * (headMirrored ? -1 : 1);
  const headTurn = `translate(${headX} ${headY}) rotate(${headRotation + headPitch[0]} 0 72) translate(0 84) scale(${headWidth} ${headPitch[1]}) translate(0 -84)`;
  const upperArt =
    bag + (bothArmsInFront ? chest + armBehind : armBehind + chest) +
    group(headTurn, headArt) + sleeve(arms[1], outfit, skin, style, false, gesture);
  return shadow + group(`translate(${horizontalOrigin} ${323 - 323 * verticalScale + lift}) scale(${horizontalScale} ${verticalScale})`,
    legArt + group(`rotate(${tilt} 0 178)`, upperArt));
}

const animals = [
  ['bramble', 'Bramble', 'Animals', 'dog pet canine hound', '#b57b62'],
  ['pepper', 'Pepper', 'Animals', 'cat pet kitten feline', '#62566e'],
  ['rue', 'Rue', 'Animals', 'fox forest wild animal', '#d18b54'],
  ['pippin', 'Pippin', 'Animals', 'rabbit bunny pet forest', '#c6a5a1'],
  ['moss', 'Moss', 'Animals', 'owl forest bird night pet', '#896e69'],
  ['coda', 'Coda', 'Adventure', 'robot droid mascot mechanical sci-fi', '#6c9ba0']
];

function creatureArt(id, options, color) {
  const colorFill = swatch(options.outfit, color);
  const shade = tone(colorFill, -0.27);
  const pale = tone(colorFill, 0.57);
  const action = poses.includes(options.pose) ? options.pose : 'standing';
  const lean = { walking: -4, running: 10, waving: -5, pointing: 5, thinking: -4, sitting: 2, standing: 0 }[action];
  const faceMark = options.expression === 'surprised' ? oval(142, 88, 3.2, 4.2, ink)
    : options.expression === 'angry' ? line('M132 63l10 4M155 65l7-4', ink, 2.6)
    : options.expression === 'happy' ? line('M136 83q4 5 10 0', ink, 2.1) : '';
  let drawing;
  if (id === 'coda') {
    const eye = options.expression === 'angry' ? 'M87 70l12 5M119 75l12-5' : 'M88 72v6m40-6v6';
    drawing =
      path('M68 127l-20 28l5 31q5 9 12 3l-1-29l24-28ZM148 126l24 25l-3 38q-6 9-13 1l-2-31l-22-18Z', shade) +
      path('M78 174l-2 29l-14 9l-2 10h42l2-43ZM120 178l3 43h44l-1-10l-16-8l-2-31Z', shade) +
      rect(72, 109, 78, 72, colorFill, 16) + rect(90, 124, 41, 23, '#414b64', 6) +
      path('M66 69q-4-17 14-26l22-7h28q23 2 28 27v28q-1 19-23 24H91Q71 109 67 93Z', pale) +
      rect(75, 60, 74, 43, '#3f4b62', 12) +
      line(eye, '#f8cd7f', 4) + (options.mouth?rect(101,85,options.mouth==='wide'?17:13,options.mouth==='round'?8:5,'#95bec0',3,'none'):line('M99 88q10 3 20 0', '#95bec0', 2.6)) +
      path('M124 35l8-27h4l-2 30Z', shade) + oval(135, 9, 5, 5, '#e69c65', ink, 2) +
      line('M98 134h6m6 0h6m6 0h3M80 158h30', '#efce91', 2.6);
  } else if (id === 'moss') {
    drawing = path('M78 126Q65 153 83 184L88 215L114 202L143 218L150 188Q172 154 151 121Z', shade) +
      path('M77 76L65 48L93 62Q113 52 135 62L160 48L154 82Q171 115 147 142Q130 160 108 161Q73 165 63 132Q54 100 77 76Z', colorFill) +
      oval(113, 130, 39, 31, pale, shade, 1.6) +
      oval(93, 96, 24, 23, pale, ink, 1.7) + oval(133, 96, 24, 23, pale, ink, 1.7) +
      oval(98, 96, 6.5, 7.5, ink) + oval(129, 96, 6.5, 7.5, ink) +
      path('M106 107h11l-5 12Z', '#e0a653', ink, 1.65) +
      line('M92 128l4 4l4-4m8 2l4 4l4-4m8-2l4 4l4-4m-30 15l4 4l4-4m7 0l4 4l4-4', shade, 1.45) +
      path('M91 190q6-8 13 0l-2 8H85Zm30 0q6-8 13 0l4 8h-19Z', '#d69d64', ink, 1.6);
  } else if (id === 'pippin') {
    drawing = path('M102 84Q69 47 72 22Q80 14 95 58L108 76ZM119 71Q122 23 134 25Q146 29 136 64L132 85Z', colorFill) +
      path('M102 75Q81 43 78 29Q88 46 105 76ZM123 73Q128 34 135 32Q137 40 128 76Z', '#c88591', shade, 1) +
      oval(54, 142, 22, 21, pale, ink, 2.05) +
      path('M60 154Q52 111 86 104Q107 102 134 110L155 138L153 161L143 172L121 171L113 163L95 167L84 176L62 173Q50 166 60 154Z', colorFill) +
      path('M98 156Q111 144 114 120L133 119Q142 136 143 156L131 166L118 161Z', pale, 'none') +
      path('M98 78Q114 68 136 76Q149 80 154 97Q160 99 168 103Q170 112 158 121Q144 128 126 123Q101 122 95 106Q88 91 98 78Z', colorFill) +
      oval(137, 94, 3, 4, ink) + oval(162, 105, 5, 2.8, shade) +
      line('M157 112l9 1M120 117q2 7 11 6M70 162q13-23 31-13', shade, 1.6);
  } else {
    const cat = id === 'pepper';
    const fox = id === 'rue';
    const tail = cat ? 'M73 131Q33 146 30 120Q28 103 42 99Q54 97 53 108Q41 109 44 119Q52 127 74 112Z'
      : fox ? 'M75 129Q38 149 19 122Q14 112 9 105Q31 106 50 112Q65 117 77 109Z'
      : 'M78 132Q45 128 41 103Q43 94 51 101Q57 113 80 113Z';
    const ear = cat ? 'M118 68L116 41L139 58L156 43L164 68'
      : fox ? 'M113 68L111 33L139 58L157 37L164 68'
      : 'M120 67Q102 43 91 58Q91 73 112 89L123 77';
    const body = action === 'sitting' ? 'M76 144Q53 137 64 117Q83 101 101 122Q116 111 125 103L145 102L151 135L150 168L137 179H117L114 166H84Q57 175 54 163Q48 153 76 144Z'
      : 'M69 111Q91 99 120 111L133 86L152 100L157 125L150 148L157 167Q153 175 141 174L129 171L122 145L105 147L96 169Q88 178 72 173L77 155L71 147L59 168Q48 171 41 165L54 141Q45 126 69 111Z';
    drawing = path(tail, colorFill) +
      (fox ? path('M10 105q14 0 29 6q-2 11-14 17q-8-8-15-23Z', pale, shade, 1.3) : '') +
      path(body, colorFill) +
      path('M111 125Q123 121 129 104L147 104L152 124Q149 139 141 143Q129 134 111 132Z', pale, 'none') +
      line('M61 130q10-15 25-13M97 141q-7 5-10 14M130 152l5 15', shade, 2.1) +
      path(ear, colorFill) +
      path('M115 64Q126 52 149 57Q164 63 166 76L181 83Q187 88 181 96Q162 110 137 104Q115 102 111 85Q107 74 115 64Z', colorFill) +
      path('M128 87Q144 93 156 79L179 84Q182 87 180 94Q163 106 143 102Z', pale, 'none') +
      oval(176, 85, 5, 3.3, ink) + oval(151, 73, 2.4, 3.3, ink) +
      line('M167 94q5 3 10-1', shade, 1.4) +
      (cat ? line('M156 89l24-5m-24 9l26 4m-48 6l-8 7', shade, 1.15) : '') +
      (id === 'bramble' ? path('M124 102l25 1l1 7l-27-2Z', '#9b596a', ink, 1.25) + oval(146, 112, 3.5, 4, '#dfa862', ink, 1.05) : '');
  }
  const offsetY = id === 'coda' ? 100 : id === 'moss' ? 115 : 147;
  return oval(111, 324, 56, 5, '#261a2d', 'none', 0, 'opacity=".2"') +
    group(`translate(0 ${offsetY}) rotate(${lean} 106 168)`, drawing + faceMark);
}

export function characterArt(id, options = {}) {
  const human = wardrobe.find(entry => entry[0] === id);
  if (human) return humanArt(human, options);
  const creature = animals.find(entry => entry[0] === id);
  return creature ? creatureArt(id, options, creature[4]) : '';
}

export const characters = [...wardrobe, ...animals].map((profile) => {
  const [id, name, category, tags, stature, skin, outfit, hair] = profile;
  const colors = skin ? { skin, outfit, hair } : { outfit: stature };
  return { id, name, category, tags, colors, kind: skin ? 'human' : 'creature', art: characterArt(id) };
});

const clay = '#ca7866';
const gold = '#e3ad61';
const blue = '#688ca0';
const mint = '#83a58b';
const plum = '#725c7c';
const maroon = '#9b586b';
const paper = '#f0dcb7';
const brass = '#c09467';
const slate = '#4e526c';
const paleBlue = '#afc5c4';
const warmInk = '#503c53';

function asset(id, name, category, tags, body, baseline = 148, width = 53) {
  return {
    id, name, category, tags,
    art: oval(90, baseline + 3, width, 5, warmInk, 'none', 0, 'opacity=".14"') + body
  };
}

const travelProps = [
  asset('suitcase', 'Suitcase', 'Travel', 'luggage bag case airport station train',
    path('M65 56V43q2-9 12-9h22q11 0 13 8v14h-9V45q0-3-5-3H80q-6 0-6 4v10Z', slate) +
    path('M44 64l21-12h74q12 2 13 11v68q-4 13-16 14l-19 2H48q-16-3-17-17V79q0-11 13-15Z', tone(clay, -0.22)) +
    rect(32, 64, 105, 80, clay, 14) +
    path('M39 77q0-9 11-10h68q14 2 15 14v49q-1 7-9 9H44Z', tone(clay, 0.18), 'none') +
    path('M52 64h10v80H52Zm50 0h12v80h-12Z', warmInk, ink, 1.65) +
    rect(49, 81, 16, 15, gold, 2, ink, 1.55) + rect(99, 81, 17, 15, gold, 2, ink, 1.55) +
    line('M38 82v43m91-47v52M68 75h25', '#f2af85', 1.6) +
    rect(70, 110, 20, 12, paper, 2, warmInk, 1.2)),
  asset('briefcase', 'Briefcase', 'Travel', 'business office case luggage work',
    rect(46, 65, 91, 73, '#976c61', 9) +
    path('M65 63v-8q0-7 9-7h33q8 0 8 8v8h-8v-7H74v7Z', warmInk) +
    path('M46 71q42 6 91 0v33q-8 9-45 9q-40 0-46-9Z', '#bf8d78') +
    rect(83, 101, 16, 16, gold, 2, ink, 1.7) + line('M54 115v13m76-13v13M58 83l16 2m30 0l22-3', '#d7a68c', 1.5), 139, 43),
  asset('backpack', 'Backpack', 'Travel', 'bag hike camping school pack',
    path('M66 56q-4-14 11-16h28q12 0 11 15l-8 6q0-11-8-12H82q-9 0-6 11Z', warmInk) +
    path('M55 75Q68 58 88 58L112 60Q128 62 135 86L144 135Q138 149 119 146H61Q42 144 38 132Z', blue) +
    path('M69 59q-14 12-13 31h62q4-21-13-30Z', paleBlue) +
    path('M59 102q28-10 55-1l4 30q-1 7-10 8H65q-13-2-13-8Z', tone(blue, 0.22)) +
    line('M59 109q25-9 51 0m-7 1v7M50 89l-7 38m89-36l7 35', paper, 1.7) +
    rect(82, 80, 13, 11, clay, 3, ink, 1.35)),
  asset('transit-pass', 'Transit pass', 'Travel', 'ticket subway train rail pass metro',
    group('rotate(-12 90 91)',
      path('M35 58H145V76a10 10 0 0 0 0 20v19H35V96a10 10 0 0 0 0-20Z', paper) +
      path('M39 62h102v10H39Z', clay, 'none') +
      line('M112 74v34', warmInk, 1.45, 'stroke-dasharray="3 4"') +
      path('M50 81h21l6 14H48Z', blue, ink, 1.45) +
      oval(55, 99, 2, 2, ink) + oval(69, 99, 2, 2, ink) +
      line('M84 83h17m-17 6h14m-14 6h11m22-10h12m-12 5h11m-11 6h8', warmInk, 1.3)), 124, 46),
  asset('map', 'Folded map', 'Travel', 'paper route city adventure hiking navigation',
    path('M30 56l39-12l38 13l41-12l4 84l-43 12l-37-11l-40 13Z', paper) +
    path('M69 45l39 13l1 82l-37-11Z', '#d3c7a5', 'none') +
    path('M35 76l26-9l1 14l-25 15ZM117 69l26-9l1 24l-19 8Z', mint, 'none') +
    line('M36 119q15-21 31-18q19 2 33-18q12-17 39-15', blue, 4) +
    line('M40 65l15 54m-19-20q37-21 54-5l36 27m-7-59l8 70m-70-15l47-8l42-18', '#f7edcb', 2.1) +
    line('M69 45l3 83m35-69l2 80M50 110l48-8l27-24', maroon, 2.1, 'stroke-dasharray="4 4"') +
    path('M126 78q-12-15 0-18q12 2 0 18Z', clay, ink, 1.1) + oval(126, 65, 2, 2, paper)),
  asset('passport', 'Passport', 'Travel', 'boarding visa airport identity book',
    group('rotate(9 90 90)', rect(55, 39, 72, 103, maroon, 5) +
      path('M61 42h-7v97h7Z', warmInk, 'none') +
      line('M74 65h35M79 112h27m-23 5h20', gold, 2) +
      oval(92, 90, 15, 15, 'none', gold, 1.75) +
      oval(92, 90, 7.5, 15, 'none', gold, 1.25) +
      line('M77 90h30m-26-8h22m-22 16h22', gold, 1.25)), 145, 36),
  asset('car', 'Compact car', 'Travel', 'vehicle hatchback city parking automobile',
    path('M17 102q0-12 18-16l13-3l24-27q4-4 10-4h37q10 1 14 10l13 23q16 4 21 14l1 21q-2 15-18 16H34q-18-1-18-15Z', clay) +
    path('M59 83l16-23h43q5 1 8 7l10 17Z', paleBlue) +
    path('M94 59v24H62l14-22Z', tone(blue, 0.5), 'none') +
    line('M95 59v54m40-27l-2 32m-53-23h9m31 0h10m-110 14h21m88-2h34', warmInk, 1.8) +
    oval(51, 134, 15, 15, slate, ink, 2.5) + oval(136, 134, 15, 15, slate, ink, 2.5) +
    oval(51, 134, 7.5, 7.5, paper, ink, 1.5) + oval(136, 134, 7.5, 7.5, paper, ink, 1.5) +
    rect(19, 99, 17, 8, paper, 3, ink, 1.35) + rect(149, 98, 15, 7, gold, 2, ink, 1.35), 151, 68),
  asset('bicycle', 'Bicycle', 'Travel', 'cycle bike ride outdoors wheels',
    oval(45, 116, 31, 31, 'none', slate, 5) + oval(137, 116, 31, 31, 'none', slate, 5) +
    line('M45 85v62m-31-31h62M22 94l45 44m0-44l-45 44m115-53v62m-31-31h62m-52-22l45 44m0-44l-45 44', tone(blue, 0.15), 1.25) +
    path('M46 116l27-49l53 4l-36 45Z', 'none', clay, 4.8) +
    line('M73 67l17 49m47 0l-19-69l-13-3m-38 23l-5-14m24 62l9 13h8', slate, 3.5) +
    path('M51 50l23 1l2 4q-10 7-24 0Z', maroon, ink, 1.5) +
    oval(90, 116, 7, 7, gold, ink, 1.5), 149, 70)
];

const investigationProps = [
  asset('flashlight', 'Flashlight', 'Mystery', 'torch light investigation night battery',
    group('rotate(-37 90 90)',
      rect(42, 78, 68, 28, blue, 6) +
      path('M106 81l8-12h24v47h-24l-8-10Z', slate) +
      oval(138, 93, 10, 24, warmInk, ink, 2) +
      oval(140, 93, 7, 18, gold, paper, 1.5) +
      line('M52 86h44m-43 5h43m-43 5h43M48 81v22', paleBlue, 1.3) +
      rect(83, 75, 13, 6, clay, 2, ink, 1.1)), 130, 47),
  asset('newspaper', 'Newspaper', 'Mystery', 'press clue paper headline report',
    group('rotate(-9 90 86)',
      path('M44 40h77v14h26v72q0 11-12 11H48q-12-1-14-13V52q2-11 10-12Z', paper) +
      path('M122 55h25v71q0 11-12 11h-12Z', '#d0b59c') +
      line('M44 57h67m-67 6h67m17 2h12m-12 7h12m-12 7h12m-12 7h12m-12 7h12m-12 7h12m-12 7h12m-12 7h12', warmInk, 1.15) +
      path('M45 75h31v28H45Z', blue, ink, 1.2) +
      path('M47 101l13-14l15 14Z', paleBlue, 'none') +
      line('M83 77h29m-29 5h27m-27 6h29m-29 6h25m-25 6h29M45 112h67m-67 6h67m-67 6h62', warmInk, 1.35)), 145, 49),
  asset('magnifier', 'Magnifying glass', 'Mystery', 'detective search clue enlarge lens',
    path('M103 104l13-13l35 35q8 11-3 18q-9 7-16-1Z', '#997060') +
    path('M106 99l11-10l11 11l-10 12Z', gold, ink, 1.65) +
    oval(79, 74, 39, 39, gold, ink, 2.6) + oval(79, 74, 31, 31, paleBlue, ink, 2) +
    path('M55 79q-2-19 16-29q8-5 16-3', 'none', '#e9ebd1', 3.5) +
    line('M125 113l18 18', '#ddb198', 2), 150, 45),
  asset('keys', 'Keys', 'Mystery', 'door brass lock clue keyring',
    oval(69, 63, 25, 25, 'none', slate, 4.5) +
    group('rotate(-17 91 93)', path('M80 65q11-9 20 0q7 8 0 18v44l-6 3l-4-5l-5 1l-4-9l5-5V84q-12-7-6-19Z', gold) +
      oval(91, 72, 4.5, 5, paper, ink, 1.25) + line('M94 84v37', '#f1d28f', 1.5)) +
    group('rotate(30 84 89)', path('M65 72q10-11 21 0q6 10-3 17v38l-5 3l-6-4l-5-5l5-5v-27q-12-6-7-17Z', brass) +
      oval(75, 78, 4.1, 4.1, paper, ink, 1.35) + line('M77 91v29', '#e9c895', 1.4)), 143, 32),
  asset('camera', 'Film camera', 'Mystery', 'photo photography evidence vintage camera',
    path('M35 67h27l9-12h36l9 12h28q10 1 10 11v48q0 10-12 10H35q-9 0-9-9V77q0-10 9-10Z', slate) +
    path('M28 78q0-9 10-9h25l9-12h34l10 12h26q11 2 10 11H28Z', tone(slate, 0.35), ink, 1.45) +
    rect(119, 75, 22, 15, paleBlue, 3, ink, 1.55) + rect(37, 87, 17, 9, clay, 2, ink, 1.15) +
    oval(89, 101, 32, 31, blue, ink, 2.45) + oval(89, 101, 26, 25, '#292b44', gold, 1.35) +
    oval(89, 101, 19, 19, '#556881', ink, 1.45) + oval(89, 101, 11, 10, '#33445b', paleBlue, 1.45) +
    oval(83, 94, 4.5, 4.5, paleBlue) + line('M33 118h17m77 5h19', '#7c7e8d', 2.2), 139),
  asset('binoculars', 'Binoculars', 'Mystery', 'detective lookout optics spy birds',
    path('M40 66q-5-17 11-20h23q15 0 15 16l5 44H32Z', '#6e776e') +
    path('M92 63q-3-17 11-19h25q16 1 15 18l11 42H92Z', '#6e776e') +
    rect(78, 65, 30, 23, slate, 4) +
    path('M38 73q20-11 43 0l13 30q5 25-26 35Q33 143 27 119ZM98 73q22-10 42-1l15 34q3 26-30 31q-29 5-35-19Z', mint) +
    oval(60, 113, 29, 21, slate, ink, 2.4) + oval(124, 113, 28, 21, slate, ink, 2.4) +
    oval(60, 113, 20, 14, paleBlue, ink, 1.45) + oval(124, 113, 20, 14, paleBlue, ink, 1.45) +
    line('M48 112q9-8 21-4m43 4q8-8 20-4M42 56h34m25-2h33', paper, 1.8), 141),
  asset('envelope', 'Sealed letter', 'Mystery', 'letter envelope mail clue documents',
    group('rotate(8 90 90)', rect(33, 57, 118, 76, paper, 5) +
      path('M34 127l53-36l61 37l-6 5H40Z', '#d6b698', warmInk, 1.55) +
      path('M35 59l53 49q3 3 8 0l54-49Z', '#edcdaa', ink, 1.8) +
      oval(91, 104, 11, 10, maroon, warmInk, 1.5) + line('M88 108l6-9m-6 1l6 8', '#dd9d91', 1.15)), 141, 52),
  asset('lantern', 'Lantern', 'Mystery', 'camping flame light adventure night',
    path('M65 61Q62 32 89 31Q116 31 115 61h-7q2-22-19-23q-19 1-17 23Z', slate) +
    path('M61 64l58 1l-6 65H68Z', gold) +
    path('M72 74h34l-3 44H78Z', '#f9ce7d', warmInk, 1.55) +
    path('M86 111q-10-5 3-23l1 10l6-3q10 15-2 16Z', clay, maroon, 1.3) +
    path('M68 59l7-8h29l8 8l10 6v7H58v-6ZM67 127h45l10 7v8H57v-8Z', slate) +
    line('M69 76l8 43m34-43l-9 43M67 66h46m-51 70h55', paleBlue, 1.6), 144, 33)
];

const indoorProps = [
  asset('chair', 'Cafe chair', 'Interior', 'seat furniture cafe restaurant wood',
    path('M63 89l-9-51h8l13 48m27 2l12-51h8l-9 53M58 49h62l-3 13H61Z', brass) +
    path('M56 96l2 52h8l10-48m29-2l10 49h8l-5-50', clay) +
    path('M52 89q37-8 73 1l-4 15H56Z', gold) +
    line('M65 57h48m-53 41h58', paper, 1.7)),
  asset('bench', 'Station bench', 'Interior', 'park platform seat public waiting furniture',
    path('M29 98v49h11l5-43m89-5l5 48h10v-48', slate) +
    path('M33 57h8v41h-8zm105 0h8v41h-8Z', blue) +
    rect(24, 54, 132, 13, brass, 3) + rect(25, 72, 131, 13, brass, 3) +
    path('M24 91h133l7 14H18Z', gold) + rect(19, 104, 145, 9, clay, 2) +
    line('M31 59h116M31 77h116M26 102h129', paper, 1.8)),
  asset('sofa', 'Sofa', 'Interior', 'couch seat living room furniture',
    path('M34 106V64q0-10 10-10h93q11 0 11 12v43Z', maroon) +
    path('M26 113V92q0-10 10-10h10q6 2 7 13L56 108h64l5-17q2-8 12-8h10q12-2 13 12l-4 38q-1 7-15 8H40q-17 0-17-12Z', plum) +
    rect(51, 96, 36, 16, tone(plum, 0.29), 5) + rect(91, 96, 36, 16, tone(plum, 0.29), 5) +
    path('M39 141h10l-2 8h-7zm93 0h10l1 8h-7Z', gold, ink, 1.65) +
    line('M43 73q20-14 39-6m12 1q22-8 45 3M33 132h115', '#c98d94', 1.7)),
  asset('side-table', 'Side table', 'Interior', 'wood furniture surface stool desk',
    path('M50 92l-4 57h7l14-52m47-4l12 56h9l-5-56M74 98l-2 38h7l10-38', brass) +
    path('M34 84q0-10 19-14h72q20 2 23 13l-3 14H37Z', clay) +
    oval(90, 81.5, 56, 13, gold, ink, 2) +
    line('M49 81q39-9 76-3m-55 8q27-5 53 0', '#b67260', 1.5)),
  asset('desk-lamp', 'Desk lamp', 'Interior', 'light reading office desk study lamp',
    path('M85 116l14-33l-25-21l4-8l34 24l-14 48Z', slate) +
    path('M62 128q9-12 20-12h15q16 2 22 12v10H62Z', blue) +
    path('M31 69l13-19q9-14 25-10l16 7l-8 19l-29 21Z', mint) +
    path('M33 68q14 13 42-1q-14 27-43 15Z', gold) + oval(108, 80, 5, 5, brass, ink, 1.45) +
    line('M50 53q8-8 17-7m7 84h31', paper, 1.5), 141, 40),
  asset('potted-plant', 'Potted monstera', 'Interior', 'leaves green plant foliage home pot',
    line('M91 117Q87 62 62 38m30 77Q93 61 126 42m-33 69q13-25 41-35m-42 35Q71 85 52 83', '#4f796d', 4.1) +
    path('M63 55Q26 48 35 25q11-7 25 2q19 9 8 24ZM91 65q-15-39 3-53q24 11 6 51ZM112 68q-7-28 19-38q20 0 14 17q-5 13-33 21ZM106 91q20-32 49-18q13 15-17 25ZM70 94q-32 5-40-13q24-16 40 13Z', mint, ink, 1.65) +
    path('M68 107h49l-5 36q-4 8-19 8q-18 0-20-8Z', clay) +
    rect(65, 103, 55, 11, '#e09a79', 3) +
    line('M77 118l4 22m25-20l-4 20M40 28l23 23m31-32l1 37m41-20l-20 25m26 22l-32 5', paper, 1.3), 153, 34),
  asset('wall-clock', 'Wall clock', 'Interior', 'time round office kitchen clock',
    oval(90, 89, 45, 45, brass, ink, 3) +
    oval(90, 89, 38, 38, paper, ink, 1.85) +
    line('M90 55v6m0 54v6m33-32h-6m-54 0h-6m10-24l4 4m38 40l4 4m0-48l-4 4m-38 40l-4 4', slate, 1.9) +
    line('M90 70v21l20 11', warmInk, 3.4) + oval(90, 90, 4, 4, maroon, ink, 1.25), 138, 39),
  asset('door', 'Apartment door', 'Interior', 'architecture doorway entry entrance home',
    rect(53, 26, 77, 122, '#655269', 1) +
    rect(60, 32, 62, 115, blue, 1) +
    rect(66, 40, 50, 48, tone(blue, 0.2), 1, slate, 1.6) +
    rect(66, 97, 50, 44, tone(blue, 0.12), 1, slate, 1.6) +
    line('M71 80V45h40m-40 88v-31h40', paleBlue, 1.5) +
    oval(109, 91, 4.2, 4.2, gold, ink, 1.4) + oval(92, 56, 2, 2, ink), 151, 43),
  asset('window', 'Bay window', 'Interior', 'architecture light frame wall sunset',
    path('M43 125V69q1-27 19-36q28-16 56-1q20 11 20 38v56Z', paleBlue) +
    path('M48 104q24-23 42-13q11-17 43-25v56H48Z', '#b290a3', 'none') +
    path('M50 112q20-14 40-5q18-18 43-15v29H50Z', blue, 'none') +
    oval(111, 63, 9, 9, gold) +
    line('M90 29v98m-44-51h90', slate, 4) + rect(39, 123, 102, 8, paper, 2), 137, 44),
  asset('table', 'Dining table', 'Interior', 'wood furniture dining cafe wide table',
    path('M44 107l-7 42h8l15-43m64 3l11 40h7l-5-42M80 103l-9 33h9l11-33', brass) +
    path('M19 85q1-12 22-15h96q19 2 25 14v21H19Z', clay) +
    path('M20 85q3-9 22-12h95q18 2 24 12q-5 9-31 10H48Q27 94 20 85Z', gold) +
    line('M45 84q35-11 76-4m-43 9q24-3 48 0M26 100h127', paper, 1.5)),
  asset('bookshelf', 'Bookshelf', 'Interior', 'bookcase library wood living study',
    rect(39, 35, 103, 113, brass, 2) + rect(45, 43, 91, 97, warmInk, 1) +
    rect(53, 51, 13, 37, blue, 1, ink, 1.4) + rect(67, 55, 10, 33, maroon, 1, ink, 1.4) +
    rect(78, 47, 13, 41, paper, 1, ink, 1.4) + rect(93, 58, 11, 30, mint, 1, ink, 1.4) +
    group('rotate(-15 117 88)', rect(109, 53, 14, 35, clay, 1, ink, 1.4)) +
    rect(46, 86, 89, 6, brass, 1, ink, 1.4) + rect(54, 114, 53, 11, gold, 1, ink, 1.35) +
    rect(58, 104, 46, 10, blue, 1, ink, 1.35) + rect(52, 125, 58, 11, plum, 1, ink, 1.35) +
    line('M56 57h7m-7 4h7m23-8v24m-24 32h35m-34 20h40', paper, 1.1)),
  asset('picture-frame', 'Framed artwork', 'Interior', 'frame art picture print wall landscape',
    rect(47, 37, 85, 102, brass, 2) + rect(53, 43, 73, 91, paper, 1) +
    rect(60, 50, 59, 76, paleBlue, 1, warmInk, 1.3) +
    oval(101, 69, 9, 9, gold) +
    path('M61 101l19-31l17 27l10-12l11 26v14H61Z', blue, warmInk, 1.2) +
    path('M61 115l23-9l34 4v15H61Z', mint, warmInk, 1.2) +
    line('M71 81l9-11l8 13m-35 48h72', paper, 1.25), 143, 37)
];

const dailyProps = [
  asset('phone', 'Phone', 'Everyday', 'mobile cellphone screen device handheld',
    group('rotate(10 90 90)', rect(62, 33, 54, 112, slate, 10) +
      rect(67, 39, 44, 100, blue, 7, ink, 1.5) +
      path('M68 111l43-45v61l-11 11H73q-5-1-5-8Z', '#92afb6', 'none') +
      rect(79, 41, 20, 5, slate, 2, ink, 1) +
      rect(72, 61, 29, 16, paper, 4, ink, 1.15) +
      rect(85, 82, 18, 13, mint, 3, ink, 1.15) + line('M79 68h15m-15 3h10m-2 58h13', warmInk, 1.25)), 147, 34),
  asset('laptop', 'Laptop', 'Everyday', 'computer technology work screen desk',
    rect(40, 50, 101, 68, slate, 6) +
    rect(45, 56, 91, 55, blue, 3, ink, 1.5) +
    path('M47 95l45-38h40v6L75 110H47Z', paleBlue, 'none') +
    rect(64, 64, 42, 27, paper, 2, warmInk, 1.2) +
    line('M68 70h23m-23 6h16m-16 5h25', maroon, 1.45) +
    path('M40 115h101l20 17q-1 5-13 6H32q-14 0-14-5Z', '#b9aab0') +
    line('M43 121h94m-106 5h118m-76 5h33', slate, 1.6), 141, 61),
  asset('book', 'Hardcover book', 'Everyday', 'reading writing notebook story school',
    group('rotate(-12 90 91)',
      path('M60 47h69v92H58q-9-3-9-12V58q0-12 11-11Z', slate) +
      path('M129 50v79H62q-12 0-12-6V57q0-7 11-7Z', maroon) +
      path('M59 125h68v10H61q-9-1-9-5q0-4 7-5Z', paper, warmInk, 1.3) +
      path('M63 49h-7v70h7Z', warmInk, 'none') +
      rect(73, 65, 42, 35, 'none', 2, gold, 1.55) +
      line('M81 77h26m-22 6h17m-10 7h6M62 130h61', gold, 1.45)), 146, 40),
  asset('pen', 'Fountain pen', 'Everyday', 'writing office school ink pencil',
    group('rotate(40 90 90)',
      path('M82 35q8-10 15 0l3 64H80Z', slate) +
      rect(79, 74, 22, 14, gold, 2) +
      path('M81 88h18l-1 27l-8 31l-9-30Z', brass) +
      path('M82 111h15l-7 35Z', paper, warmInk, 1.15) +
      line('M90 143v-20M87 42v27m5-24l2 22', paleBlue, 1.65) + oval(90, 121, 1.9, 2.8, ink)), 138, 39),
  asset('headphones', 'Headphones', 'Everyday', 'headset audio music headphones audio',
    path('M48 104V77q1-40 42-41q41 1 42 41v29h-10V77q-1-30-33-31q-30 1-31 32v26Z', slate) +
    path('M47 93q-14 1-15 14v19q3 15 17 15h17v-49Zm86 0q14 1 15 14v19q-3 15-17 15h-17v-49Z', maroon) +
    rect(58, 91, 15, 52, clay, 6) + rect(107, 91, 15, 52, clay, 6) +
    line('M59 65q11-25 31-23m-49 63v23m98-23v23', paleBlue, 1.65), 145),
  asset('microphone', 'Microphone', 'Everyday', 'audio voice studio broadcast interview',
    rect(74, 34, 34, 64, blue, 17) +
    path('M66 84v7q0 26 25 26q25 0 25-26v-7h-6v8q0 19-19 19T72 92v-8Z', slate) +
    path('M87 116h8v19h17l7 8H64l7-8h16Z', slate) +
    line('M82 42l17 0m-20 4h23m-25 5h27m-27 5h27m-27 5h27m-27 5h27m-27 5h27', paleBlue, 1.3) +
    oval(91, 83, 3, 3, gold, ink, 1.15), 145, 30),
  asset('alarm-clock', 'Alarm clock', 'Everyday', 'time bedside vintage bell morning',
    path('M57 118l-9 27h7l15-23m40 0l15 23h8l-10-27', slate) +
    path('M49 63q-8-11 5-19q12-8 23 5Zm54-15q13-10 23-3q12 8 4 19Z', gold) +
    oval(90, 94, 38, 38, clay, ink, 2.6) + oval(90, 94, 31, 31, paper, ink, 1.45) +
    line('M90 67v6m0 42v6m28-27h-6m-44 0h-6m28-15v17l14 3', slate, 2) +
    oval(90, 95, 3, 3, maroon, ink, 1.15), 148, 40),
  asset('tote-bag', 'Canvas tote', 'Everyday', 'shopping grocery canvas bag market',
    path('M66 72V57q0-14 15-14h18q14 0 14 14v15h-7V58q0-8-8-8H82q-9 0-9 8v14Z', clay) +
    path('M45 68h90l-8 67q-1 10-15 10H67q-14-1-15-10Z', paper) +
    path('M119 69h15l-8 67q-1 9-16 9l-11-1Z', '#c3a48d', 'none') +
    path('M78 104q1-15 12-16q17 3 13 18q-3 10-16 12q-9-1-9-14Z', mint, warmInk, 1.4) +
    line('M86 114l9-17M53 77h75m-67 55l4 6m52-5l-5 5', brass, 1.5)),
  asset('gift-box', 'Wrapped gift', 'Everyday', 'present package celebration ribbon',
    rect(45, 78, 93, 62, clay, 4) +
    rect(39, 63, 104, 22, gold, 4) +
    path('M80 63h17v77H80Z', maroon, ink, 1.4) +
    path('M87 64q-27-2-23-17q6-14 25 14q8-33 23-19q12 20-23 22Z', maroon) +
    line('M65 53l20 8m8 0l17-15M51 91v41m79-40v40', '#edaa8d', 1.55), 145, 42),
  asset('record-player', 'Record player', 'Everyday', 'turntable vinyl music sound audio',
    path('M32 79l22-26h77l22 26v25H32Z', paleBlue) +
    path('M35 85h115l6 21v27H28v-23Z', plum) +
    path('M29 109h126v14H29Z', blue, ink, 1.35) +
    oval(78, 97, 32, 11, slate, ink, 1.45) +
    oval(78, 97, 23, 7, 'none', '#8b879c', 1.1) +
    oval(78, 97, 7, 3.7, clay, gold, 1.2) +
    line('M131 91l-8 9l-23 3m-45-46h75m-73 62h36', paper, 1.75) +
    oval(131, 92, 4, 3.7, gold, ink, 1.2) + oval(135, 118, 4, 3.7, gold, ink, 1.2), 137),
  asset('glasses', 'Eyeglasses', 'Everyday', 'spectacles eyes lenses reading frame',
    path('M35 101l10-43l25-7m70 50l-1-42l-21-7', 'none', slate, 4.4) +
    path('M30 99q10-16 47-13q10 4 8 15q-5 24-27 25q-27-2-28-27Zm62 1q-1-11 12-14q29-5 46 10q1 25-23 29q-29 4-35-25Z',
      paleBlue, warmInk, 3, 'fill-opacity=".78"') +
    line('M83 98q5-6 12 0', warmInk, 3.25) +
    line('M39 100l18-9m46 10l17-11m-63 27l18-13m42 12l20-15', paper, 1.65), 132)
];

const foodProps = [
  asset('mug', 'Coffee mug', 'Food', 'drink tea coffee cup kitchen cafe',
    path('M118 68q31-3 31 18q-1 23-32 24l1-9q19-2 20-15q1-11-19-9Z', clay) +
    path('M52 62h67l-5 59q-4 14-29 14q-23-1-27-13Z', blue) +
    oval(86, 63, 33.5, 10, paleBlue, ink, 2) + oval(86, 64, 27, 5.6, '#735454', warmInk, 1.2) +
    path('M64 75l5 45q3 6 8 7L72 75Z', paleBlue, 'none', 0, 'opacity=".7"') +
    line('M76 49q-10-8-3-18m15 15q-7-6 0-18m12 22q-6-7-1-11', brass, 2), 139, 44),
  asset('takeaway-coffee', 'Takeaway coffee', 'Food', 'paper cup drink coffee tea cafe to go',
    path('M59 56h63l-9 80q-4 12-22 12q-18 0-23-11Z', paper) +
    path('M62 80h57l-4 35H66Z', clay) +
    path('M54 44h73v11H54Zm5-8h62l5 9H54Z', slate) +
    oval(91, 96, 10, 9, gold, warmInk, 1.45) +
    line('M87 100q-3-6 6-9m-23 25l2 15m5 8q14 4 29-1', '#d2a484', 1.5), 151, 32),
  asset('bottle', 'Water bottle', 'Food', 'drink flask canteen hydration reusable',
    path('M76 46h27v14q0 7 10 14q8 6 8 19v39q0 14-14 15H72q-14-1-14-15V94q0-13 9-20q8-6 9-14Z', mint) +
    rect(74, 37, 31, 18, slate, 4) +
    path('M60 95q31-7 58 0v27q-29 5-58 0Z', paper) +
    path('M87 101q-8 13 3 15q10-2 3-10l-4-5Z', blue, warmInk, 1.3) +
    line('M68 92v38m12-84v5m5-5v5m5-5v5m5-5v5m5-5v5', paleBlue, 1.65), 151, 35),
  asset('sandwich', 'Sandwich', 'Food', 'lunch bread picnic plate meal',
    oval(89, 128, 61, 17, paleBlue, slate, 1.75) +
    path('M35 111l54-52l55 49l-19 19l-64 3Z', '#c68d64') +
    path('M38 105l57-43l52 44q-8 13-25 13q-12 14-29 3q-12 10-23 3Z', mint) +
    path('M40 98l53-46q4-3 8 1l46 43l-19 18q-41 16-79 4l-12-13Z', gold) +
    path('M46 100l48-43l42 40q-16 22-76 17Z', paper, '#ad7764', 1.6) +
    line('M73 97l3-2m20-12l4 2m8 12l3 1m-21 8l4-2', brass, 1.75), 146, 52),
  asset('apple', 'Apple', 'Food', 'fruit grocery snack red kitchen',
    path('M88 72q-26-16-46 7q-11 16 1 41q11 24 35 27q13 0 18-8q15 11 30 1q23-17 24-42q1-21-15-28q-25-9-43 3Z', clay) +
    path('M92 73q-6-20 0-31l7 1q-5 11-3 31Z', warmInk) +
    path('M94 57q6-19 31-19q-1 22-30 25Z', mint) +
    line('M54 93q8-20 26-12m35-4q14 1 21 15m-35-33l15-12', paper, 2), 150, 40),
  asset('pizza', 'Pizza slice', 'Food', 'fastfood cheese meal restaurant slice',
    path('M39 51q45-27 106 14l-44 79Z', brass) +
    path('M47 63q42-18 89 10l-36 69Z', clay) +
    path('M54 68q35-14 75 8l-29 62Z', gold) +
    oval(86, 77, 6, 5, maroon, ink, 1.15) + oval(110, 87, 6, 5, maroon, ink, 1.15) +
    oval(96, 103, 6, 5, maroon, ink, 1.15) +
    line('M66 78l2 3m36 31l3-3m7-25l4 2M56 56q34-11 63 4', paper, 1.8), 145, 35),
  asset('bowl', 'Noodle bowl', 'Food', 'meal food kitchen ramen dish soup',
    path('M36 87h108q-4 42-30 48H65q-23-5-29-48Z', maroon) +
    oval(90, 86, 54, 17, paper, ink, 2) +
    oval(90, 86, 46, 11.5, brass, warmInk, 1.2) +
    line('M49 86q23-8 31 1q20 9 43-2m-68 5q22 4 25-3q5-7 28 0m-27-7q13 6 25 4m-61 27q32 11 91-3', gold, 1.65) +
    path('M89 81l46-36l3 3l-44 35zm9 2l52-30l2 4l-52 29Z', clay, ink, 1.2) +
    oval(75, 82, 11, 5, paper, warmInk, 1.2) + oval(74, 82, 4.5, 3, gold), 139),
  asset('cupcake', 'Cupcake', 'Food', 'dessert bakery cake birthday snack',
    path('M59 104h63l-9 35q-3 9-11 9H79q-8 0-10-8Z', plum) +
    path('M58 105q-12-16 5-22q-5-12 11-15q1-13 15-13q-2-10 6-19q-1 18 15 23q11 6 9 17q15 4 13 18q-4 11-12 13Z', '#d8919d') +
    line('M67 94q22 9 51-1m-38-14q13 2 29-3m-30 37l4 27m10-27v28m9-28l-2 26', paper, 1.65) +
    oval(92, 43, 7, 6, '#ab5465', ink, 1.45), 152, 35)
];

const outdoorProps = [
  asset('umbrella', 'Umbrella', 'Outdoors', 'rain weather parasol street',
    path('M88 39q-1-8 5-9v13m-1 48v42q0 13-13 13q-11 0-11-11', 'none', slate, 4) +
    path('M21 93Q32 45 90 41q54 0 70 51q-24-10-44 0q-25-12-48 0q-25-9-47 1Z', plum) +
    path('M68 92q1-32 22-51q21 19 26 51q-27-12-48 0Z', maroon) +
    line('M28 86q13-28 44-39m39 1q25 13 39 39M76 84q2-19 12-35', '#c897a1', 1.9)),
  asset('traffic-cone', 'Traffic cone', 'Outdoors', 'road orange caution parking construction',
    rect(42, 126, 97, 18, slate, 4) +
    path('M58 128l19-77q2-11 13-11q12 0 15 10l19 78Z', clay) +
    path('M74 66h34l4 19H69Zm-9 36h53l4 16H61Z', paper, warmInk, 1.4) +
    line('M85 48l-17 75m-17 14h78', '#f1b28a', 1.8), 147, 45),
  asset('street-sign', 'Wayfinding sign', 'Outdoors', 'signpost direction sidewalk route urban park',
    rect(86, 38, 9, 112, slate, 1) +
    path('M36 49h66l15 10l-15 11H36Z', mint) +
    path('M144 76H76L60 88l16 11h68Z', blue) +
    line('M44 57h51m-51 5h39m-1 24h54m-54 6h46', paper, 1.6) +
    path('M72 142h38l5 9h-48Z', brass, ink, 2), 154, 31),
  asset('trash-can', 'Street bin', 'Outdoors', 'rubbish garbage waste alley city',
    path('M53 70h74l-7 71q-4 9-29 9q-26 0-31-9Z', slate) +
    path('M51 65q5-16 29-16h22q21 0 27 16v10H51Z', blue) +
    rect(75, 42, 32, 9, plum, 3) +
    line('M62 77l6 59m8-59l4 63m11-64v66m12-65l-3 63m13-62l-5 60m-45-72h55', paleBlue, 1.5), 152, 39),
  asset('crates', 'Wooden crates', 'Outdoors', 'warehouse market box delivery shipping',
    path('M29 111l17-15h58l18 14v37H29Z', brass) +
    rect(34, 113, 81, 31, clay, 2, ink, 1.6) +
    path('M68 65l15-12h55l14 12v49H68Z', gold) +
    path('M70 67h80v46H70Z', brass, ink, 1.6) +
    line('M76 72v34m8-35v35m8-35v35m32-35v35m9-35v35m8-35v35m-102 11v21m10-21v21m9-20v19m10-20v20m10-20v20m10-20v20m10-20v20', '#dfae81', 1.35) +
    path('M71 109l68-42l7 4l-68 42ZM35 137l72-23l6 5l-70 24Z', '#a4685a', ink, 1.55), 151),
  asset('tent', 'Camp tent', 'Outdoors', 'camping shelter hiking woodland travel',
    path('M17 134l63-87l63 22l19 65Z', mint) +
    path('M18 133l61-85l45 86Z', gold) +
    path('M38 133l41-69l29 69Z', slate) +
    path('M80 65l6 68H39Z', blue, warmInk, 1.55) +
    line('M78 48l43 83m-44-81l73 81m-70-83L28 140m51-73l-1 59', paper, 1.55), 139, 63),
  asset('campfire', 'Campfire', 'Outdoors', 'fire camping woodland flames night',
    path('M40 134l79-18l18 10l-87 23z', brass) +
    path('M49 114l91 19l-3 12l-91-17Z', '#a1655c') +
    path('M84 131q-38-8-21-32q13-17 13-37q12 6 13 24q15-23 9-43q26 15 22 46q-2 13 8 11q12 13 0 25q-10 10-44 6Z', clay) +
    path('M88 126q-16-9-3-24q9-8 14-27q11 14 4 27q14-3 17 8q4 16-32 16Z', gold, maroon, 1.45) +
    line('M70 62l-4-8m42-19l4-9m12 47l7-6m-83 55l20 3', gold, 2), 151, 54),
  asset('tree', 'Street tree', 'Outdoors', 'maple foliage nature park planted sidewalk',
    path('M80 146l6-55l-15-21l5-6l15 16l12-25l7 5l-10 27l3 59Z', brass) +
    path('M39 76Q25 66 39 53q0-19 22-19q14-23 37-15q31-8 37 16q27 8 22 24q14 19-7 34q-22 13-42 6q-21 13-39 1q-25 8-33-12Z', mint) +
    path('M41 55q10-10 25-6q5-14 20-17q19-6 32 6q16 2 22 13q-16-4-29 3q-17-10-29-1q-18 9-43 12Z', tone(mint, 0.26), 'none') +
    line('M57 76q17-8 27-3m15 15q17-10 33-7M89 105l-1 32', '#52766e', 1.7), 150, 30)
];

const productionProps = [
  asset('cinema-camera', 'Cinema camera', 'Production', 'cinematography camera film lens rig filming set',
    path('M64 72V54q0-5 7-5h37q5 0 5 6v17h-8V57H73v15Z', slate) +
    path('M74 55L60 43H37l-6 7l4 15h19l13-7Z', blue) +
    rect(47, 69, 76, 61, slate, 6) + rect(51, 75, 64, 47, blue, 3) +
    path('M117 84h13l10-9h16v48h-15l-12-9h-12Z', '#67647c') +
    path('M148 74l19 3v44l-19 3Z', slate) + oval(166, 99, 8, 24, plum, ink, 2.5) +
    oval(167, 99, 5, 17, paleBlue, gold, 1.65) +
    rect(59, 84, 36, 22, warmInk, 3, ink, 1.4) +
    line('M65 95h5l3-6l5 11l5-7h6m12-9h7m-7 7h7m-7 7h7M58 113h49', paleBlue, 1.6) +
    rect(58, 130, 65, 8, plum, 3) + rect(78, 140, 31, 7, slate, 2)),
  asset('clapperboard', 'Clapperboard', 'Production', 'slate take scene film clap cinema directing',
    group('rotate(-6 90 90)',
      rect(38, 61, 108, 80, slate, 4) +
      path('M39 57l103-36l6 19L43 73Z', paper) +
      path('M47 54l10-4l13 17l-10 4Zm25-8l10-4l13 16l-10 4Zm25-9l10-4l13 18l-11 3Zm25-9l10-3l14 15l-11 4Z', slate, 'none') +
      rect(39, 61, 106, 12, paper, 1, ink, 1.3) +
      path('M47 62h10l9 10H55Zm25 0h10l9 10H81Zm26 0h10l9 10h-10Zm25 0h10l9 10h-10Z', slate, 'none') +
      line('M49 89h83m-83 15h83m-83 15h83M78 89v15m28-15v15', paleBlue, 1.45) +
      oval(45, 62, 3.6, 3.6, brass, ink, 1.45)), 149, 48),
  asset('boom-mic', 'Boom microphone', 'Production', 'sound recording set microphone pole audio',
    path('M42 145l-6-6l89-96l6 6Z', slate) +
    path('M109 62l16-21l18-7l5 6l-16 11l-15 17Z', brass) +
    path('M126 31l28-11q12-3 16 7q3 8-6 14l-28 10q-13 3-16-7q-3-10 6-13Z', plum) +
    line('M130 33l26-10m-23 15l30-11m-28 16l27-10m-112 97l9 7m-16 0l8 7', paper, 1.5), 150, 44),
  asset('director-chair', 'Director’s chair', 'Production', 'set furniture canvas chair producer',
    path('M49 88L66 51h8L58 91m64-1l-16-39h8l17 38M58 94l11 18l49 35h9l-30-30l25-22m-12 0l-13 16l-40 36H46l26-25l-21-28', brass) +
    path('M62 49q26 4 54 0l-4 31q-25 1-47-2Z', maroon) +
    path('M52 92q34 5 78 0l-6 15H57Z', slate) +
    line('M66 57q25 4 46 0m-43 15h37m-47 26h62', paper, 1.5) +
    oval(88, 124, 3, 3, gold, ink, 1.15)),
  asset('film-reel', 'Film reel', 'Production', 'celluloid film cinema movie negative media',
    path('M120 111q31-6 44 3q13 10 1 22l-19 14l-9-7l17-11q7-6-2-7l-43 5Z', plum) +
    line('M143 140l5 4m2-9l4 4m1-11l6 3m-38-10l-1-6m17 6l-1-6', paper, 1.3) +
    oval(82, 89, 50, 48, slate, ink, 2.6) + oval(79, 84, 49, 47, blue, ink, 2.5) +
    oval(79, 84, 41, 39, tone(blue, 0.18), slate, 1.55) +
    oval(79, 84, 7, 7, gold, ink, 1.55) +
    [[77, 57], [104, 75], [96, 103], [63, 105], [55, 77]].map(([x, y]) => oval(x, y, 8, 8.5, slate, ink, 1.45)).join('') +
    line('M53 55q18-15 40-10M44 98q11 26 42 25', paleBlue, 1.7)),
  asset('set-light', 'Fresnel light', 'Production', 'spotlight studio lighting barn doors lamp theater',
    path('M40 75l-12-22l37 8l8 23m58-15l28-16l9 39l-32-7m-4 18l32 17l-13 25l-26-34m-73-5l-20 32l-18-21l29-22', slate) +
    path('M55 58h62q18 8 20 34q-2 27-19 36H56q-15-7-17-34q0-25 16-36Z', blue) +
    oval(116, 93, 23.5, 34, slate, ink, 2.6) +
    oval(118, 93, 16.5, 26, gold, paper, 1.8) +
    oval(119, 93, 10, 18, '#f8d08b', brass, 1.4) +
    line('M51 68l47 0m-51 9h47m-50 9h48m-47 8h46m-46 9h48m-44 8h45M65 131h30', paleBlue, 1.65)),
  asset('light-stand', 'Lighting stand', 'Production', 'grip tripod studio stand photo lighting pole',
    path('M85 47h8v74h-8ZM85 115l-36 29l6 5l35-22l36 22l7-5l-40-31Z', slate) +
    path('M90 116l-3 35h8l3-35Z', brass) +
    path('M73 32l45 3l23 17l-8 17l-55-8Z', blue) +
    oval(136, 52, 6, 16, gold, ink, 1.7, 'transform="rotate(11 136 52)"') +
    rect(81, 72, 16, 10, plum, 3, ink, 1.6) +
    line('M89 84v23M80 38l28 2m-32 7l27 2m-22 6l18 2', paleBlue, 1.45), 153, 46),
  asset('reflector', 'Light reflector', 'Production', 'bounce board disc grip set lighting photo',
    group('rotate(-15 90 88)', oval(90, 88, 52, 51, slate, ink, 2.7) +
      oval(90, 88, 46, 46, '#dfd8c3', brass, 2.15) +
      path('M47 101l66-49q16 10 20 24l-65 48q-13-7-21-23Z', paleBlue, 'none') +
      path('M48 92l54-45q12 0 21 10l-65 59Z', '#eee4cd', 'none') +
      line('M45 89q0-22 16-34m45 75q18-5 26-23', '#fff1d6', 1.8)) +
      path('M67 132l-9 12l6 4l11-13Z', slate, ink, 1.6), 151, 46),
  asset('field-monitor', 'Field monitor', 'Production', 'video camera monitor frame filmmaking director',
    path('M80 115h18v19l25 5v7H57v-7l23-5Z', slate) +
    path('M34 59l5-20h101l8 20v58H34Z', warmInk) +
    rect(39, 58, 104, 60, blue, 4) + rect(47, 64, 88, 45, '#282c46', 2, ink, 1.6) +
    path('M48 99l23-21l16 13l13-7l33 23H48Z', plum, 'none') +
    oval(116, 78, 5, 5, gold) +
    line('M53 76v-6h9m62 0h7v7m0 20v6h-8m-62 0h-8v-8m31-9h13m-6-6v12', paper, 1.2) +
    oval(128, 114, 2.4, 2.4, clay, ink, 1), 148, 46),
  asset('walkie-talkie', 'Walkie-talkie', 'Production', 'crew radio communication set walkie signal',
    rect(105, 26, 8, 27, slate, 2) + rect(62, 50, 56, 93, blue, 8) +
    path('M71 50V42h12v8m20 2v-8h9v8', slate, ink, 1.5) +
    rect(73, 62, 33, 22, paleBlue, 3, ink, 1.55) +
    path('M72 96q16-5 35 0v26q-17 8-35 0Z', slate, ink, 1.6) +
    line('M79 72h17m-17 5h12m-13 24h23m-23 5h23m-23 5h23m-23 5h23', paper, 1.35) +
    rect(61, 67, 6, 19, clay, 1, ink, 1.35) + oval(91, 133, 4, 4, gold, ink, 1.45), 147, 29),
  asset('drone', 'Camera drone', 'Production', 'aerial copter filming rotor aircraft flying camera',
    path('M63 79l-31-12l-7 11l40 19m50-18l32-12l8 11l-42 19', blue) +
    path('M62 91l-31 18l10 6l31-14m42-11l35 20l-10 6l-32-16', slate) +
    oval(28, 70, 22, 5, 'none', slate, 2) + oval(150, 70, 22, 5, 'none', slate, 2) +
    oval(33, 110, 24, 5, 'none', slate, 2) + oval(147, 110, 24, 5, 'none', slate, 2) +
    path('M63 80q0-11 14-13h26q13 2 16 16l4 15q0 9-13 10H67q-13 0-12-8Z', mint) +
    rect(73, 99, 35, 21, slate, 4) + oval(90, 110, 7.5, 7, paleBlue, ink, 1.5) +
    line('M70 77h36m-30 5h26', paper, 1.7), 142, 46),
  asset('camera-dolly', 'Camera dolly', 'Production', 'camera cart track wheels grip filmmaking roll',
    path('M40 125h96l16 13H24Z', slate) + rect(31, 116, 113, 12, blue, 3) +
    oval(42, 138, 9, 9, plum, ink, 2) + oval(128, 138, 9, 9, plum, ink, 2) +
    path('M58 115l27-49l13 7l-23 43Z', brass) +
    path('M81 70l-7-12h57v11Z', slate) +
    rect(86, 46, 36, 17, blue, 3, ink, 1.6) +
    path('M121 49l16-6v21l-16-4Z', plum, ink, 1.8) +
    path('M37 114l-8-41l8-12l8 6l-7 9l8 36Z', mint) +
    line('M29 133h113M45 120h85m-41-69h25', paleBlue, 1.4), 151, 62),
  asset('tripod', 'Tripod', 'Production', 'camera stand stabilizer three legs grip filmmaking',
    path('M80 62h17v29H80Zm-1 23l-32 62l7 3l37-58l35 58l8-4l-33-63Z', slate) +
    path('M85 91l-5 61h8l8-62Z', brass) +
    rect(75, 48, 26, 14, slate, 3) + rect(58, 39, 59, 11, blue, 2) +
    path('M100 63l32 10l-2 6l-33-10Z', plum, ink, 1.55) +
    line('M70 44h35m-51 94l23-40m47 39l-19-39', paleBlue, 1.55), 153, 45),
  asset('grip-sandbag', 'Grip sandbag', 'Production', 'weight stand bag film lighting grip',
    path('M44 103q-8-8-4-18q6-13 20-14h61q17 1 20 17q1 9-5 16l5 21q-4 10-19 11H62q-22-2-24-17Z', plum) +
    path('M48 91q13-23 43-14q37-8 44 19l-7 17H51Z', tone(plum, 0.25), ink, 1.4) +
    path('M76 75q-2-13 13-16q17-1 18 15h-7q-2-7-11-7q-7 1-6 9Z', slate, ink, 1.5) +
    path('M81 80q9-4 20-1l4 55H77Z', slate, ink, 1.45) +
    line('M48 118q15 6 27 2m33 1q11 1 24-6m-77-23q9-11 21-12m34 2q13 3 18 12', paleBlue, 1.5), 139, 48),
  asset('equipment-case', 'Equipment case', 'Production', 'flight case shipping gear production camera storage',
    path('M38 64l24-14h83q11 3 12 12v65l-21 15H37q-12-1-12-11V77q1-9 13-13Z', slate) +
    rect(27, 66, 111, 76, blue, 6) +
    path('M27 106h112m0-40l17-10M138 108l17-14', paleBlue, ink, 1.55) +
    rect(39, 91, 17, 24, brass, 3, ink, 1.65) +
    rect(108, 91, 16, 24, brass, 3, ink, 1.65) +
    rect(66, 109, 32, 12, slate, 4, ink, 1.45) +
    line('M31 71h104m-104 65h102m-92-60l16 0m65 0h9', paper, 1.5), 146, 57),
  asset('power-reel', 'Power cable reel', 'Production', 'electric cord extension cable power equipment grip',
    path('M61 132l8-53h14l-9 54h36l-10-54h13l10 54l13 8v7H47v-7Z', slate) +
    path('M82 52V39h20v14', 'none', plum, 4) +
    oval(91, 88, 42, 40, slate, ink, 2.5) +
    oval(91, 88, 35, 34, plum, ink, 2.2) +
    oval(91, 88, 28, 27, 'none', brass, 1.4) +
    oval(91, 88, 22, 21, 'none', brass, 1.4) +
    oval(91, 88, 13, 13, clay, ink, 1.6) +
    line('M87 83v5m8-5v5m-4 3v3m36 25q31-11 30 14l-6 8', warmInk, 2) +
    rect(147, 140, 11, 6, blue, 2, ink, 1.45), 151),
  asset('script-pages', 'Script pages', 'Production', 'screenplay film script print draft storyboard notes',
    group('rotate(-7 90 90)', rect(54, 46, 80, 103, brass, 3) +
      rect(49, 41, 80, 103, paleBlue, 3) +
      rect(44, 37, 80, 103, paper, 3) +
      line('M53 46l9-3m-3 14h35m-34 5h27m-27 14h48m-48 5h48m-48 5h38m-18 10h14m-23 5h30m-30 5h37m-37 5h32m-43 12h46m-46 5h33', warmInk, 1.55) +
      line('M103 92l3 5l6-9m-5 27l4-6', maroon, 2)), 152, 43),
  asset('location-pin', 'Location marker', 'Production', 'map scout place gps location pre-production',
    path('M33 87l33-10l39 12l42-13l8 55l-46 13l-40-11l-40 10Z', paper) +
    path('M66 79l38 12l6 51l-42-12Z', '#d4bea3', 'none') +
    line('M33 115l36-12l77 20m-2-31l-24 26m-80-20l21 25m40-27l-3 26', '#fff0c7', 2.2) +
    path('M92 115Q60 77 63 58Q65 34 90 34Q118 34 120 59Q122 75 92 115Z', clay) +
    oval(92, 60, 13, 13, gold, warmInk, 2) + oval(90, 58, 4, 4, paper), 148, 53)
];

export const props = [
  ...travelProps, ...investigationProps, ...indoorProps, ...dailyProps, ...foodProps, ...outdoorProps,
  ...productionProps
];

export function propArt(id) {
  return props.find(prop => prop.id === id)?.art ?? '';
}
