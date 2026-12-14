import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const outDir = join(process.cwd(), 'public', 'captures')
mkdirSync(outDir, { recursive: true })

const defs = `
<defs>
  <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#111b28"/>
    <stop offset=".56" stop-color="#0a121b"/>
    <stop offset="1" stop-color="#070c12"/>
  </linearGradient>
  <linearGradient id="road" x1=".2" y1="0" x2=".8" y2="1">
    <stop offset="0" stop-color="#1c2732"/>
    <stop offset=".55" stop-color="#111921"/>
    <stop offset="1" stop-color="#0b1117"/>
  </linearGradient>
  <linearGradient id="wet" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#193042" stop-opacity=".1"/>
    <stop offset=".5" stop-color="#5bb8dd" stop-opacity=".34"/>
    <stop offset="1" stop-color="#152c3d" stop-opacity=".05"/>
  </linearGradient>
  <linearGradient id="water" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#23485a" stop-opacity=".22"/>
    <stop offset=".5" stop-color="#4ba7c7" stop-opacity=".5"/>
    <stop offset="1" stop-color="#152a38" stop-opacity=".1"/>
  </linearGradient>
  <radialGradient id="lamp" cx=".5" cy=".5" r=".5">
    <stop offset="0" stop-color="#ffe6a7" stop-opacity=".8"/>
    <stop offset=".22" stop-color="#f6b85a" stop-opacity=".26"/>
    <stop offset="1" stop-color="#e59f3d" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="cyanGlow" cx=".5" cy=".5" r=".5">
    <stop offset="0" stop-color="#66d6f7" stop-opacity=".46"/>
    <stop offset=".48" stop-color="#2c9ac1" stop-opacity=".14"/>
    <stop offset="1" stop-color="#2c9ac1" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="vignette" cx=".5" cy=".5" r=".72">
    <stop offset=".35" stop-color="#000" stop-opacity="0"/>
    <stop offset="1" stop-color="#000" stop-opacity=".72"/>
  </radialGradient>
  <filter id="grain">
    <feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="4" stitchTiles="stitch"/>
    <feColorMatrix type="saturate" values="0"/>
    <feComponentTransfer><feFuncA type="linear" slope=".19"/></feComponentTransfer>
  </filter>
  <filter id="blur6"><feGaussianBlur stdDeviation="6"/></filter>
  <filter id="blur16"><feGaussianBlur stdDeviation="16"/></filter>
  <filter id="blur2"><feGaussianBlur stdDeviation="2"/></filter>
</defs>`

const frame = (scene, variant = 0) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 760" width="1200" height="760">
${defs}
<rect width="1200" height="760" fill="url(#bg)"/>
${scene}
<rect width="1200" height="760" fill="url(#vignette)"/>
<rect width="1200" height="760" filter="url(#grain)" opacity=".4"/>
<rect y="0" width="1200" height="1" fill="#fff" opacity=".05"/>
<g opacity=".11">
  ${Array.from({ length: 19 }, (_, i) => `<rect x="${i * 67}" y="0" width="1" height="760" fill="#b6d5e6"/>`).join('')}
</g>
<rect x="18" y="18" width="1164" height="724" rx="2" fill="none" stroke="#b6d5e6" stroke-opacity=".075"/>
<path d="M18 82V18h64M1118 18h64v64M18 678v64h64M1182 678v64h-64" fill="none" stroke="#8fd3e8" stroke-opacity=".22" stroke-width="1.5"/>
</svg>`

const skyline = `
<g opacity=".65" fill="#0b141e">
  <path d="M0 265h70v-80h55v80h38v-125h58v125h46v-60h76v60h31v-96h82v96h43v-42h62v42h38v-114h62v114h41v-65h41v65h52v-112h66v112h39v-78h62v78h36v-140h58v140h46v-67h62v67h50v141H0z"/>
</g>
<g opacity=".25" fill="#f6c86e">
  ${Array.from({ length: 16 }, (_, i) => `<rect x="${90 + i * 69}" y="${210 + (i % 3) * 13}" width="4" height="6"/>`).join('')}
</g>`

const scenes = {
  road: (variant) => `
    ${skyline}
    <circle cx="${variant ? 295 : 955}" cy="280" r="190" fill="url(#lamp)" opacity=".44"/>
    <path d="M0 760 468 282h264L1200 760Z" fill="url(#road)"/>
    <path d="M0 760 468 282h34L370 760Z" fill="#26313a" opacity=".55"/>
    <path d="M1200 760 732 282h-34l198 478Z" fill="#26313a" opacity=".4"/>
    <path d="M600 300 598 760" stroke="#d8dfd8" stroke-width="7" stroke-dasharray="42 52" opacity=".58"/>
    <path d="M540 350 390 760M660 350 810 760" stroke="#b5c3c9" stroke-width="1.2" stroke-dasharray="8 22" opacity=".16"/>
    <ellipse cx="${variant ? 710 : 830}" cy="590" rx="122" ry="45" fill="#04080c" opacity=".88"/>
    <ellipse cx="${variant ? 710 : 830}" cy="582" rx="104" ry="31" fill="url(#water)" opacity=".72"/>
    <path d="M${variant ? 608 : 728} 575l22-18 44-4 26 11 14 18-19 25-46 17-36-7-17-20Z" fill="#03070a"/>
    <path d="M${variant ? 620 : 740} 572c27-13 53-8 80 7M${variant ? 651 : 771} 584l-17 27M${variant ? 681 : 801} 582l13 25" stroke="#46535b" stroke-width="2" opacity=".7"/>
    <path d="M${variant ? 743 : 863} 578l45-20 38 4M${variant ? 655 : 775} 563l-50-17" stroke="#728188" stroke-width="1.2" opacity=".56"/>
    <path d="M120 620c160-24 225-9 328-31M930 495c82-11 148-2 222-25" stroke="#87b2c4" stroke-width="1" opacity=".2"/>
    <ellipse cx="${variant ? 710 : 830}" cy="605" rx="220" ry="50" fill="url(#wet)" opacity=".45"/>
    <path d="M370 760l130-250M887 760 794 510" stroke="#18242e" stroke-width="2" opacity=".5"/>
    <g fill="#101a23" opacity=".9">
      <rect x="40" y="465" width="82" height="210" rx="2"/>
      <rect x="1090" y="430" width="72" height="250" rx="2"/>
    </g>
    <g opacity=".3" stroke="#d7b172">
      <path d="M81 465v160M1108 430v190"/>
    </g>
    <circle cx="${variant ? 100 : 1090}" cy="310" r="8" fill="#ffdc96" opacity=".85"/>
    <path d="M${variant ? 100 : 1090} 318v138M${variant ? 100 : 1090} 456l-30 58M${variant ? 100 : 1090} 456l30 58" stroke="#18242e" stroke-width="4"/>
  `,
  waste: (variant) => `
    <g opacity=".5">
      <rect x="0" y="155" width="260" height="450" fill="#0c1720"/>
      <rect x="915" y="110" width="285" height="500" fill="#0c1720"/>
      <path d="M0 155h260v450H0z" fill="none" stroke="#2b3d48" opacity=".45"/>
      <path d="M915 110h285v500H915z" fill="none" stroke="#2b3d48" opacity=".45"/>
      <g fill="#30434b" opacity=".28">
        <rect x="35" y="205" width="60" height="92"/><rect x="125" y="205" width="60" height="92"/>
        <rect x="35" y="330" width="60" height="92"/><rect x="125" y="330" width="60" height="92"/>
        <rect x="963" y="170" width="55" height="105"/><rect x="1058" y="170" width="55" height="105"/>
      </g>
    </g>
    <path d="M0 760V500h1200v260Z" fill="url(#road)"/>
    <path d="M0 554h1200M0 645h1200" stroke="#5a6c73" stroke-width="1.4" opacity=".16"/>
    <path d="M0 500h1200" stroke="#7d9198" stroke-width="2" opacity=".2"/>
    <circle cx="430" cy="480" r="112" fill="#f7be5b" opacity=".14" filter="url(#blur16)"/>
    <ellipse cx="760" cy="688" rx="390" ry="52" fill="#05090d" opacity=".54"/>
    <g transform="translate(${variant ? 515 : 540} 468)">
      <path d="M0 35 24 0h152l24 35v163H0Z" fill="#1f4235"/>
      <path d="M24 42h152v126H24z" fill="#142a22"/>
      <path d="M22 42h156" stroke="#335c4b" stroke-width="3"/>
      <path d="M54 69h92M54 97h72M54 125h108" stroke="#5d8e78" stroke-opacity=".36" stroke-width="4"/>
      <path d="M-5 35h211" stroke="#2e624d" stroke-width="8" stroke-linecap="round"/>
      <path d="M37 35c8-23 26-32 50-29M147 35c2-19 14-29 35-27" stroke="#284f40" stroke-width="4" fill="none"/>
    </g>
    <g transform="translate(${variant ? 770 : 745} 560)">
      <path d="M0 30 18 0h118l14 30v82H0z" fill="#26342d"/>
      <path d="M-13 30h171" stroke="#3c5146" stroke-width="7" stroke-linecap="round"/>
      <path d="M14 47h119M14 68h85" stroke="#647c6a" stroke-width="8" opacity=".25"/>
      <path d="M135 112c26 6 39 22 44 41M0 112c-25 10-32 29-28 52" stroke="#2b3d33" stroke-width="11" stroke-linecap="round"/>
    </g>
    <g>
      <path d="M318 680c-3-34 10-53 32-59 21-8 40 5 43 30 2 21-10 42-33 46-20 4-38-1-42-17Z" fill="#182b25"/>
      <path d="M352 680c13-32 44-41 73-21 22 16 18 42-5 54-24 10-54-5-68-33Z" fill="#223a31"/>
      <path d="M886 671c-8-26 9-49 36-51 29-4 53 16 51 37-2 23-23 38-45 37-23 0-37-7-42-23Z" fill="#172b24"/>
      <path d="M913 655c28-13 47-6 57 17" stroke="#496255" stroke-width="2" fill="none" opacity=".38"/>
      <path d="M300 684c35 15 75 14 112 2M835 690c36 12 81 11 123-2" stroke="#778579" stroke-width="1" opacity=".26"/>
      <path d="M$v 720c32 8 72 8 107-1M850 722c37 8 80 7 118-4" stroke="#6fc3d7" stroke-width="1.2" opacity=".18"/>
    </g>
    <path d="M455 618c38 17 94 18 135 0M470 692c25 8 62 8 84-1" stroke="url(#water)" stroke-width="2" opacity=".55"/>
    <g fill="#83968a" opacity=".2">
      <rect x="420" y="648" width="24" height="7" transform="rotate(-18 420 648)"/>
      <rect x="800" y="626" width="19" height="5" transform="rotate(24 800 626)"/>
      <rect x="574" y="704" width="30" height="6" transform="rotate(-9 574 704)"/>
    </g>
  `.replaceAll('$v', variant ? '1160' : '200'),
  water: (variant) => `
    ${skyline}
    <circle cx="${variant ? 790 : 330}" cy="300" r="230" fill="url(#lamp)" opacity=".3"/>
    <path d="M0 760V470h1200v290Z" fill="url(#road)"/>
    <path d="M0 500h1200M0 620h1200" stroke="#79888d" stroke-width="2" opacity=".14"/>
    <path d="M0 760 490 300h220L1200 760Z" fill="#131e27" opacity=".8"/>
    <path d="M590 330 560 760M700 330 730 760" stroke="#aeb8b5" stroke-width="5" stroke-dasharray="42 60" opacity=".35"/>
    <ellipse cx="${variant ? 700 : 620}" cy="625" rx="${variant ? 500 : 420}" ry="${variant ? 135 : 110}" fill="url(#water)" opacity=".64"/>
    <ellipse cx="${variant ? 700 : 620}" cy="620" rx="${variant ? 440 : 370}" ry="${variant ? 92 : 74}" fill="#10232d" opacity=".7"/>
    <g stroke="#8ddfef" fill="none" opacity=".32">
      <ellipse cx="${variant ? 700 : 618}" cy="610" rx="${variant ? 330 : 290}" ry="64"/>
      <ellipse cx="${variant ? 700 : 618}" cy="610" rx="${variant ? 215 : 180}" ry="42"/>
      <path d="M${variant ? 300 : 250} 630c100-22 197-16 310-2M${variant ? 850 : 800} 602c80-11 132-7 195 2"/>
    </g>
    <g transform="translate(${variant ? 745 : 345} 440)">
      <path d="M42 101c-19 3-30 18-25 33 6 16 25 23 40 17" stroke="#5f7074" stroke-width="18" fill="none" stroke-linecap="round"/>
      <path d="M48 98V30h34v68" fill="#2f4148"/>
      <rect x="42" y="20" width="46" height="15" rx="4" fill="#71878c"/>
      <rect x="52" y="90" width="26" height="9" rx="2" fill="#43565b"/>
      <path d="M87 38c30-18 66-11 87 19" stroke="#6ebdd0" stroke-width="3" opacity=".62" fill="none"/>
      <path d="M84 48c45 22 77 26 111 15M85 58c37 31 76 43 119 50" stroke="#9be4f2" stroke-width="1.5" opacity=".3" fill="none"/>
      <circle cx="65" cy="30" r="43" fill="url(#cyanGlow)" opacity=".7"/>
    </g>
    <g opacity=".55">
      <path d="M${variant ? 1000 : 75} 492c-26-12-46-2-53 19l-2 95h141v-96c-4-21-24-31-51-19Z" fill="#18302e"/>
      <path d="M${variant ? 1035 : 70} 480v36M${variant ? 1010 : 95} 484v28" stroke="#4c6b68" stroke-width="3"/>
    </g>
    <path d="M${variant ? 550 : 180} 700c100 22 252 27 354 6" stroke="#a5e7f1" stroke-width="2" opacity=".18"/>
    <path d="M${variant ? 780 : 430} 570c50 7 90 4 133-7" stroke="#e2f7fa" stroke-width="1.2" opacity=".3"/>
  `,
  light: (variant) => `
    <path d="M0 0h1200v380H0z" fill="#09111a"/>
    <g opacity=".58" fill="#0c1721">
      <path d="M0 295h120v-90h70v90h96v-150h58v150h50v-94h110v94h52v-130h58v130h70v-75h110v75h49v-112h64v112h52v-87h82v87h58v-120h61v120z"/>
    </g>
    <circle cx="${variant ? 305 : 840}" cy="238" r="240" fill="url(#lamp)" opacity="${variant ? '.58' : '.36'}"/>
    <path d="M0 760 498 250h204L1200 760Z" fill="url(#road)"/>
    <path d="M0 760 498 250h34L450 760Z" fill="#252b31" opacity=".4"/>
    <path d="M600 300v460" stroke="#cfc8ab" stroke-width="4" stroke-dasharray="35 58" opacity=".35"/>
    <g transform="translate(${variant ? 335 : 800} 0)">
      <path d="M31 220v540" stroke="#1b2832" stroke-width="11"/>
      <path d="M31 224c0-15 15-103 22-132" stroke="#1b2832" stroke-width="7" fill="none"/>
      <path d="M55 90h58" stroke="#26353d" stroke-width="7" stroke-linecap="round"/>
      <path d="M84 96h34v9H84z" fill="${variant ? '#f0c172' : '#3b474d'}"/>
      <ellipse cx="102" cy="113" rx="73" ry="31" fill="url(#lamp)" opacity="${variant ? '.85' : '.06'}"/>
      ${variant ? '<path d="M88 108c15 14 33 12 43 0" stroke="#d8a446" stroke-width="2" opacity=".4"/>' : '<path d="M88 107l9 25 10-11" stroke="#344148" stroke-width="1.5" fill="none"/>'}
    </g>
    <g transform="translate(${variant ? 890 : 286} 0)" opacity=".8">
      <path d="M19 300v450" stroke="#131f28" stroke-width="8"/>
      <path d="M19 304c0-9 10-66 16-83" stroke="#131f28" stroke-width="5" fill="none"/>
      <path d="M35 219h44" stroke="#17242c" stroke-width="5"/>
      <path d="M56 223h27v7H56z" fill="#26343c"/>
    </g>
    <g fill="#0a131b" opacity=".85">
      <path d="M80 540c-21 20-27 60-13 220h160c12-150-2-200-28-220-38-28-84-28-119 0Z"/>
      <path d="M1040 490c-20 18-25 55-12 193h148c11-132-1-175-26-193-34-25-76-25-110 0Z"/>
    </g>
    <g opacity=".25" stroke="#6b909c" fill="none">
      <path d="M380 650c90-16 167-17 260-2M740 700c95-22 195-22 290-5"/>
    </g>
    <path d="M102 113h44M102 113l22 26" stroke="#e5b25e" stroke-width="1" opacity=".2"/>
    <path d="M${variant ? 520 : 690} 470c34-6 65 2 94 22" stroke="#a8c5ce" stroke-width="1" opacity=".2"/>
    <path d="M1 670h1199" stroke="#6f868f" stroke-width="1" opacity=".12"/>
  `,
  drain: (variant) => `
    <path d="M0 0h1200v390H0z" fill="#0a121a"/>
    ${skyline}
    <circle cx="${variant ? 960 : 250}" cy="270" r="180" fill="url(#lamp)" opacity=".26"/>
    <path d="M0 760V385h1200v375Z" fill="url(#road)"/>
    <path d="M0 500h1200M0 625h1200" stroke="#5a6c73" stroke-width="1.4" opacity=".16"/>
    <path d="M0 385h1200" stroke="#75888e" stroke-width="2" opacity=".2"/>
    <path d="M0 760 532 320h136L1200 760Z" fill="#101922" opacity=".7"/>
    <ellipse cx="${variant ? 520 : 680}" cy="680" rx="${variant ? 430 : 500}" ry="${variant ? 122 : 145}" fill="url(#water)" opacity=".42"/>
    <g transform="translate(${variant ? 515 : 670} ${variant ? 600 : 585}) rotate(${variant ? -5 : 4})">
      <rect x="0" y="0" width="230" height="112" rx="3" fill="#0a0f13" stroke="#4b5d63" stroke-width="3"/>
      <g stroke="#596a70" stroke-width="5">
        <path d="M16 12v88M48 12v88M80 12v88M112 12v88M144 12v88M176 12v88M208 12v88"/>
      </g>
      <g stroke="#2a373d" stroke-width="6">
        <path d="M8 28h220M8 58h220M8 88h220"/>
      </g>
      <ellipse cx="110" cy="54" rx="84" ry="30" fill="url(#water)" opacity=".45"/>
    </g>
    <g opacity=".7">
      <path d="M280 562c44 2 79 18 102 45M862 500c-32 32-45 68-44 112" stroke="#566b70" stroke-width="2" fill="none"/>
      <path d="M750 611c47 12 99 4 133-22" stroke="#88bfcf" stroke-width="1.4" opacity=".28" fill="none"/>
      <path d="M340 685c90-14 178-11 254 7" stroke="#8fc8d5" stroke-width="1.2" opacity=".22"/>
    </g>
    <g fill="#24331f" opacity=".7">
      <path d="M318 630c25-21 58-23 76-7-6 25-24 36-47 35-19-1-31-10-29-28Z"/>
      <path d="M930 548c17-14 41-16 53-5-4 18-17 26-33 25-13-1-22-8-20-20Z"/>
    </g>
    <g fill="#6d6d55" opacity=".5">
      <rect x="420" y="590" width="35" height="5" transform="rotate(22 420 590)"/>
      <rect x="800" y="650" width="27" height="4" transform="rotate(-31 800 650)"/>
      <rect x="330" y="700" width="40" height="6" transform="rotate(9 330 700)"/>
    </g>
    <path d="M780 412l-5 70 58 3-23-73Z" fill="#19272c" opacity=".7"/>
    <path d="M0 760v-82c142-12 240 17 358 3v79Z" fill="#0b151c"/>
  `,
  other: (variant) => `
    ${skyline}
    <circle cx="${variant ? 820 : 370}" cy="285" r="200" fill="url(#lamp)" opacity=".36"/>
    <path d="M0 760V500h1200v260Z" fill="url(#road)"/>
    <path d="M0 500h1200" stroke="#82969d" stroke-width="2" opacity=".24"/>
    <g opacity=".38" fill="#c1cfca">
      <path d="M95 540h124l18 54H82Z"/><path d="M300 540h124l13 54H290Z"/>
      <path d="M505 540h124l9 54H497Z"/><path d="M710 540h124l5 54H703Z"/>
      <path d="M915 540h124l0 54H910Z"/>
    </g>
    <path d="M0 622h1200M0 690h1200" stroke="#8c9ca1" stroke-width="1.3" opacity=".13"/>
    <path d="M0 760 438 474h324L1200 760Z" fill="#111b24" opacity=".8"/>
    <g transform="translate(${variant ? 215 : 610} 430)">
      <path d="M0 82c120-8 234-2 354 19" stroke="#8a989c" stroke-width="11" fill="none" stroke-linecap="round"/>
      <path d="M0 125c118-7 236-1 359 23" stroke="#8a989c" stroke-width="9" fill="none" stroke-linecap="round"/>
      <g stroke="#64757b" stroke-width="8">
        <path d="M24 80v50M92 81v47M162 84v44M233 87v41M306 91v37"/>
      </g>
      <path d="M232 88c28-20 47-19 65 6l36 78" stroke="#67777c" stroke-width="9" fill="none"/>
      <path d="M288 156l38 23" stroke="#576a70" stroke-width="7"/>
      <circle cx="326" cy="180" r="12" fill="#c26f46" opacity=".6"/>
    </g>
    <g transform="translate(${variant ? 760 : 380} 590)">
      <path d="M30 60 52 0h36l22 60Z" fill="#d87343" opacity=".88"/>
      <path d="M0 64h140c-10 19-23 26-41 26H39C21 90 8 84 0 64Z" fill="#bd6136" opacity=".9"/>
      <path d="M40 42h54" stroke="#f4d2b6" stroke-width="4" opacity=".35"/>
      <ellipse cx="70" cy="105" rx="99" ry="14" fill="#010406" opacity=".48"/>
    </g>
    <g opacity=".22" stroke="#83d7eb" fill="none">
      <path d="M460 667c93-12 182-13 278-2M680 713c102-18 209-18 317-6"/>
    </g>
    <g opacity=".35">
      <path d="M900 315v170" stroke="#1d2a32" stroke-width="5"/>
      <path d="M900 315h48" stroke="#1d2a32" stroke-width="4"/>
      <rect x="942" y="315" width="22" height="6" rx="2" fill="#5c6f76"/>
    </g>
    <path d="M15 730h1170" stroke="#b2c3c6" stroke-width="1" opacity=".1"/>
  `,
}

const files = [
  ['road-1', 'road', 0],
  ['road-2', 'road', 1],
  ['waste-1', 'waste', 0],
  ['waste-2', 'waste', 1],
  ['water-1', 'water', 0],
  ['water-2', 'water', 1],
  ['light-1', 'light', 0],
  ['light-2', 'light', 1],
  ['drain-1', 'drain', 0],
  ['drain-2', 'drain', 1],
  ['other-1', 'other', 0],
  ['other-2', 'other', 1],
]

for (const [name, key, variant] of files) {
  writeFileSync(join(outDir, `${name}.svg`), frame(scenes[key](variant), variant), 'utf8')
  console.log(`created ${name}.svg`)
}
