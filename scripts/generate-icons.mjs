import sharp from 'sharp'

const hotelSvg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" rx="112" fill="#0b3b3c"/><path d="M159 200l29 31 68-73 68 73 29-31-21 102H180z" fill="#c99a52"/><circle cx="159" cy="193" r="10" fill="#e7bf7b"/><circle cx="256" cy="151" r="10" fill="#e7bf7b"/><circle cx="353" cy="193" r="10" fill="#e7bf7b"/><path d="M183 318c0-61 34-104 75-104 37 0 66 25 72 62" fill="none" stroke="#c99a52" stroke-width="32" stroke-linecap="round"/><path d="M142 363c38-18 72 18 112 0s76 18 116 0" fill="none" stroke="#58b9c1" stroke-width="16" stroke-linecap="round"/><path d="M174 398c31-14 59 14 91 0s62 14 94 0" fill="none" stroke="#58b9c1" stroke-opacity=".65" stroke-width="10" stroke-linecap="round"/></svg>`)

const staffSvg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="#082e2f"/><circle cx="256" cy="256" r="178" fill="#0e3d3e"/><circle cx="256" cy="256" r="145" fill="none" stroke="#c99a52" stroke-opacity=".22" stroke-width="2"/><rect x="150" y="150" width="212" height="218" rx="38" fill="#f7f3ea"/><path d="M150 210h212" stroke="#c99a52" stroke-width="18"/><path d="M205 128v52M307 128v52" stroke="#c99a52" stroke-width="20" stroke-linecap="round"/><rect x="187" y="242" width="42" height="42" rx="10" fill="#dcebea"/><rect x="267" y="242" width="42" height="42" rx="10" fill="#dcebea"/><rect x="187" y="302" width="42" height="42" rx="10" fill="#dcebea"/><path d="M267 323l17 17 35-39" fill="none" stroke="#2a7270" stroke-width="18" stroke-linecap="round" stroke-linejoin="round"/><circle cx="356" cy="356" r="51" fill="#58b9c1" stroke="#082e2f" stroke-width="12"/><path d="M334 356l15 15 30-34" fill="none" stroke="#082e2f" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/></svg>`)

for (const size of [192, 512, 180]) {
  const name = size === 180 ? 'apple-touch-icon.png' : `icon-${size}.png`
  await sharp(hotelSvg).resize(size, size).png().toFile(`public/icons/${name}`)
}

for (const size of [192, 512, 180]) {
  const name = size === 180 ? 'staff-apple-touch-icon.png' : `staff-${size}.png`
  await sharp(staffSvg).resize(size, size).png().toFile(`public/icons/${name}`)
}

await sharp(staffSvg).resize(512, 512).png().toFile('public/icons/staff-maskable-512.png')

console.log('Hotel Corona public and staff app icons generated.')
