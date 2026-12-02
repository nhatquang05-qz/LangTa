import type Phaser from 'phaser'

// All coordinates describe the illustration in logical pixels.
export function drawLandscape(graphics: Phaser.GameObjects.Graphics) {
  const rect = (x: number, y: number, w: number, h: number, color: number) =>
    graphics.fillStyle(color).fillRect(x, y, w, h)
  const polygon = (points: number[][], color: number) =>
    graphics.fillStyle(color).fillPoints(
      points.map(([x, y]) => ({ x, y })),
      true,
    )
  let seed = 37
  function random(limit: number) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return Math.floor((seed / 4294967296) * limit)
  }
  rect(0, 0, 480, 240, 0xa8bc72)
  for (let i = 0; i < 2100; i++)
    rect(random(480), random(240), 2 + random(4), 1, 0x98b070)
  for (let y = 0; y < 240; y += 2) {
    const edge = Math.round((325 + 0.5 * y - 23 * Math.sin(y / 37)) / 2) * 2
    rect(edge - 4, y, 60, 2, 0xd3c58d)
    rect(edge, y, 50, 2, 0x75ada0)
    rect(edge + 3, y, 44, 2, 0x83bcb0)
    if (y % 6 === 0) rect(edge + 5 + random(26), y, 4 + random(9), 1, 0xb4d2b8)
  }
  function field(x: number, y: number, w: number, h: number, gold: boolean) {
    rect(x, y, w, h, 0x75834e)
    rect(x + 2, y + 2, w - 4, h - 5, gold ? 0xcab55e : 0x94ae60)
    for (let row = y + 5; row < y + h - 3; row += 5)
      for (let col = x + 4; col < x + w - 4; col += 5) {
        rect(col, row, 3, 2, gold ? 0xaca056 : 0x728e52)
        rect(col + 1, row - 2, 1, 3, gold ? 0xe9cf74 : 0xb1c57b)
      }
  }
  field(10, 19, 81, 49, false)
  field(96, 17, 59, 52, true)
  field(9, 74, 62, 37, true)
  field(19, 162, 89, 54, true)
  field(116, 174, 73, 56, false)
  field(197, 182, 55, 50, true)
  polygon(
    [
      [0, 135],
      [110, 129],
      [200, 101],
      [323, 104],
      [349, 115],
      [349, 123],
      [321, 113],
      [201, 112],
      [109, 138],
      [0, 145],
    ],
    0xd2bf90,
  )
  polygon(
    [
      [152, 240],
      [153, 185],
      [181, 115],
      [191, 113],
      [162, 187],
      [162, 240],
    ],
    0xd2bf90,
  )
  function tree(x: number, y: number, size: number) {
    rect(x - 3, y - 3, size, 4, 0x8c9f60)
    rect(x, y - 9, 3, 10, 0x856f4b)
    for (const [dx, dy, w, h, c] of [
      [-7, -18, 15, 12, 0x537a50],
      [-10, -15, 18, 7, 0x537a50],
      [-7, -22, 12, 12, 0x648952],
      [-4, -25, 8, 13, 0x779d5e],
      [-5, -20, 5, 3, 0x91ae68],
    ])
      rect(
        (x + (dx * size) / 14) | 0,
        (y + (dy * size) / 14) | 0,
        ((w * size) / 14) | 0,
        ((h * size) / 14) | 0,
        c,
      )
  }
  function house(x: number, y: number) {
    rect(x + 2, y + 4, 35, 10, 0x8b9e64)
    rect(x, y - 3, 30, 15, 0xdec495)
    rect(x + 20, y - 3, 10, 15, 0xc6a575)
    rect(x + 5, y + 2, 6, 10, 0x705f49)
    rect(x + 15, y + 1, 4, 5, 0x786746)
    polygon(
      [
        [x - 5, y],
        [x + 3, y - 14],
        [x + 24, y - 14],
        [x + 32, y],
        [x + 31, y + 2],
        [x - 5, y + 2],
      ],
      0x985e46,
    )
    polygon(
      [
        [x - 4, y - 1],
        [x + 3, y - 13],
        [x + 23, y - 13],
        [x + 16, y - 1],
      ],
      0xc17851,
    )
    for (let i = 0; i < 4; i++) rect(x + 1 - i, y - 10 + i * 3, 20, 1, 0xd08b5c)
  }
  for (const [x, y] of [
    [171, 21],
    [196, 26],
    [218, 19],
    [283, 24],
    [296, 32],
    [55, 156],
    [72, 152],
    [263, 147],
    [279, 153],
    [304, 157],
    [275, 211],
    [295, 228],
  ])
    tree(x, y, 13 + random(6))
  house(166, 70)
  house(219, 88)
  house(267, 68)
  house(86, 106)
  house(218, 146)
  for (let y = 8; y < 255; y += 16)
    for (let x = 400; x < 501; x += 16)
      if (x > 391 + y * 0.5) tree(x + random(7), y + random(6), 13 + random(6))
  for (let i = 0; i < 15; i++) {
    rect(341 + i * 4, 111, 3, 13, 0x9f8059)
    rect(341 + i * 4, 111, 3, 2, 0xd6b27b)
  }
  rect(340, 109, 61, 2, 0x786746)
  rect(340, 121, 61, 2, 0x786746)
}
