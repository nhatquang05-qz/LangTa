// Deterministic frame extraction; no gameplay data or dependencies are changed.
const fs = require('node:fs')
const { chromium } = require(process.argv[2] || 'playwright')
;(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true })
  try {
    const page = await browser.newPage()
    for (const [folder, name, columns, rows] of [
      ['trees', 'nature_rock_states', 2, 2],
      ['buildings', 'building_rice_field_stages', 3, 2],
    ]) {
      const base = `apps/client/public/assets/${folder}/${name}`
      const result = await page.evaluate(async ({ source, columns, rows, rice }) => {
        const img = new Image(); img.src = source; await img.decode()
        const sw = img.width / columns, sh = img.height / rows
        const sheet = document.createElement('canvas'); sheet.width = columns * 512; sheet.height = rows * 512
        const frames = []
        for (let i = 0; i < columns * rows; i++) {
          const c = document.createElement('canvas'); c.width = c.height = 512
          const g = c.getContext('2d')
          g.drawImage(img, i % columns * sw, Math.floor(i / columns) * sh, sw, sh, 0, 0, 512, 512)
          if (rice) {
            // Shared silhouette: identical footprint and anchor on all six stages.
            const outline = [[16,378],[24,329],[35,283],[46,236],[54,205],[67,179],[83,160],[64,136],[46,113],[44,85],[58,84],[78,94],[94,113],[110,144],[132,134],[148,126],[183,135],[219,128],[258,129],[300,127],[340,139],[382,144],[400,151],[402,94],[413,92],[418,115],[447,129],[452,113],[462,116],[466,144],[473,146],[473,158],[465,164],[470,192],[481,216],[478,247],[482,287],[489,326],[492,359],[501,383],[493,407],[470,425],[431,434],[386,442],[334,445],[277,444],[220,444],[170,441],[120,435],[78,427],[45,413],[24,399]]
            g.globalCompositeOperation = 'destination-in'
            g.beginPath(); outline.forEach(([x,y], n) => n ? g.lineTo(x,y) : g.moveTo(x,y)); g.closePath(); g.fill()
          }
          frames.push(c.toDataURL('image/webp', 0.95).split(',')[1])
          sheet.getContext('2d').drawImage(c, i % columns * 512, Math.floor(i / columns) * 512)
        }
        return { frames, sheet: sheet.toDataURL('image/webp', 0.95).split(',')[1] }
      }, { source: `data:image/png;base64,${fs.readFileSync(base + '.png').toString('base64')}`, columns, rows, rice: columns === 3 })
      fs.writeFileSync(base + '.webp', Buffer.from(result.sheet, 'base64'))
      result.frames.forEach((frame, i) => fs.writeFileSync(`${base}_${i}.webp`, Buffer.from(frame, 'base64')))
    }
  } finally { await browser.close() }
})().catch(error => { console.error(error); process.exitCode = 1 })
