const rect = (x,y,w,h,r=3,fill='url(#body)') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`;
const path = (d, fill='none') => `<path d="${d}" fill="${fill}"/>`;
const circle = (x,y,r,fill='url(#body)') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const pale = '#fff0d1', metal = '#9baeb2', dark = '#43575a';
const packet = path('M85 30H155L160 42 155 119 161 130H79L85 119 80 42Z','url(#body)') + path('M82 40H157M81 121H159');
const label = rect(88,55,64,47,7,pale);
const grains = [[104,79,-35],[112,73,30],[120,81,-25],[129,72,35],[135,84,-30],[112,89,20],[126,91,-20]]
  .map(([x,y,r])=>`<ellipse cx="${x}" cy="${y}" rx="4" ry="1.8" transform="rotate(${r} ${x} ${y})" fill="#d5a365" stroke="#9b7449" stroke-width=".7"/>`).join('');
const stalk = path('M103 93Q112 78 135 68M112 82l-2 -7m7 2l-1 -8m7 5l1 -7M112 83l9 1m-3 -5l10 0m-3 -5l10 -1') + grains;
const bag = packet+label+path('M102 90Q113 63 138 67M110 82L126 84');
const biscuit = packet+rect(88,54,64,49,5,pale)+circle(109,78,13,'#d59a56')+circle(130,83,12,'#d59a56')+path('M104 74h3m5 5h3m10 1h3m4 6h3');
const bottle = path('M105 35H135V49L148 64V119Q148 130 139 130H101Q92 130 92 119V64L105 49Z','url(#body)')+rect(102,25,36,14,3,dark)+rect(94,73,52,35,4,pale)
  +path('M98 65L107 54M98 111V119Q98 124 104 124','none')
  +`<path d="M96 64L105 52M97 111V118" fill="none" stroke="#fff8dc" stroke-width="2" opacity=".7"/>`
  +[109,115,121,127,133].map(x=>`<path d="M${x} 28v7" stroke="#a6b5ac" opacity=".55" stroke-width="1"/>`).join('');
const carton = path('M88 47L99 28H142L154 47V130H88Z','url(#body)')+path('M88 47H154L142 28M99 28L111 47V130')+rect(114,67,35,36,3,pale);
const tube = path('M88 27H152L140 113H100Z','url(#body)')+rect(100,113,40,17,3,dark)+path('M90 35H150')+rect(102,57,36,31,3,pale);
const jar = rect(83,53,74,76,12)+rect(80,39,80,20,5,dark)+rect(87,73,66,32,4,pale);
const book = path('M74 37L151 27 164 112 86 125Z','url(#body)')+path('M86 125L85 117 163 105 164 112Z',pale)+path('M88 36L101 116')+rect(105,47,36,22,2,pale)
  +`<path d="M91 120L160 109M92 123L161 112" stroke="#b2a48b" stroke-width=".8" fill="none"/>`
  +`<path d="M106 78l38 -5m-37 10l38 -5m-37 10l37 -5" stroke="#fff2d6" opacity=".5" stroke-width="1.2" fill="none"/>`;
const pen = (tip,cap) => path('M105 29L123 25 144 111 129 115Z','url(#body)')+path('M129 115L144 111 145 129Z',tip)+path('M106 34L124 30')+rect(110,28,7,24,2,cap);
const handle = path('M112 67L128 67 132 119Q120 135 108 119Z','url(#body)');
const can = rect(94,39,52,89,9)+rect(93,32,54,13,5,metal)+rect(98,61,44,37,3,pale);
const coil = circle(120,77,45)+circle(120,77,32,pale)+circle(120,77,23)+circle(120,77,13,pale)+path('M148 105Q164 119 179 112');
const shapes = {
  riceBag:packet+label+stalk, flourBag:packet+label+path('M101 88Q119 69 139 88Z','#e9cf9e')+path('M106 92H135'), lentilBag:packet+label+grains,
  milkCarton:carton+path('M126 85q7 -12 12 0q-5 10 -12 0', '#91b5cd'),
  curdTub:jar, butterPack:rect(75,57,90,61,8,'#e9be69')+rect(80,65,80,38,3,pale),
  bread:path('M82 67Q64 44 90 34Q120 18 150 34Q175 44 157 67V122H82Z','#d9a568')+path('M88 68Q76 48 99 43Q120 32 144 43Q165 48 151 68V112H88Z',pale),
  eggs:path('M75 99H165L156 124H84Z','url(#body)')+[91,119,147].map(x=>`<ellipse cx="${x}" cy="91" rx="13" ry="23" fill="${pale}"/>`).join(''),
  biscuitPack:biscuit, creamBiscuitPack:biscuit+path('M98 82Q109 87 120 82M120 87Q131 92 141 87',pale),
  chipsBag:packet+label+path('M100 86q7 -19 19 -8t20 -6q-3 20 -18 18Z','#e3b856'),
  grainBag:bag, cerealBox:carton+grains, noodlePack:packet+label+path('M98 73q8 -9 16 0t16 0t16 0M98 84q8 -9 16 0t16 0t16 0'),
  teaPacket:packet+label+path('M103 87Q106 66 135 66Q132 89 103 87Z','#78a477')+path('M104 88L132 69'),
  coffeeJar:jar+path('M108 92q-7 -15 8 -17q10 9 -2 18Z','#a66e45'),
  juiceCarton:carton, colaBottle:bottle, waterBottle:bottle+path('M94 53H146M94 113H146'),
  soapPack:rect(77,60,86,56,11)+rect(84,67,72,36,6,pale), shampooBottle:bottle,
  toothpasteTube:tube, pumpBottle:bottle+path('M118 25V16H146V22H124V25',dark),
  hygienePack:rect(78,43,84,86,12)+rect(85,63,70,43,7,pale)+path('M103 83h34'),
  detergentBag:packet+label+path('M106 88l14 -18 14 18Z','#85a9bb'),
  dishwashBottle:bottle, cleanerBottle:bottle,
  spongePack:rect(78,62,84,54,7,'#e5b85b')+rect(78,91,84,12,2,'#73967d')+path('M90 72h4m10 8h4m16 -9h4m12 12h4'),
  tissueBox:rect(75,66,90,59,5)+path('M96 65Q93 40 110 30Q128 47 143 38L145 66Z',pale),
  notebook:book, register:book+path('M79 44l12 -2m-9 13l12 -2m-10 13l12 -2'),
  journal:book, graphBook:book+path('M108 52v14m8 -15v14m8 -15v14m-16 -7l29 -4'),
  ballPen:pen(pale,dark), gelPen:pen(pale,metal), pencil:pen('#d8a55a','#cf8585'),
  marker:rect(105,27,28,101,6)+rect(104,27,30,30,4,dark),
  whiteboardMarker:rect(105,27,28,101,6,pale)+rect(104,27,30,30,4),
  fountainPen:pen(metal,dark)+path('M144 112L150 125 145 129Z',metal),
  drawingBook:book, watercolours:rect(71,48,98,71,6,dark)+[0,1,2,3,4,5].map((n)=>circle(88+n%3*30,66+Math.floor(n/3)*31,11,['#da8b70','#dcba62','#78a995','#799cc1','#ae88b5','#d098a1'][n])).join(''),
  crayons:[0,1,2,3].map(n=>rect(83+n*19,39+n%2*9,14,78,3,['#d78070','#e1b45f','#78a38a','#82a4c4'][n])+path(`M${83+n*19} 39 L${90+n*19} 28 L${97+n*19} 39Z`,'url(#body)')).join(''),
  geometryBox:rect(72,48,96,69,10)+path('M85 106L113 63 142 106Z',pale)+path('M99 96L113 76 127 96Z',metal),
  pencilSet:pen('#d8a55a','#cf8585')+path('M83 42L90 29 98 47 119 105 108 110Z','url(#body)'),
  paperReam:rect(76,52,89,71,4,pale)+path('M78 106H164M78 112H164M78 118H164')+rect(77,54,86,38,3),
  fileFolder:path('M73 48H106L116 57H166V121H73Z','url(#body)')+path('M73 71H166'),
  envelope:rect(72,51,96,67,4,pale)+path('M73 53L120 91 167 53M73 116L104 81M167 116L136 81'),
  ringFile:book+circle(87,62,3,metal)+circle(92,91,3,metal),
  sheetProtectors:rect(82,32,67,94,3,metal)+rect(89,39,67,94,3,pale)+path('M98 43V128')+[55,75,95,115].map(y=>circle(94,y,2,dark)).join(''),
  erasers:rect(77,58,86,58,6,'#d78d91')+rect(104,58,38,58,2,pale),
  sharpener:rect(86,47,68,73,9)+rect(104,53,29,60,3,metal)+circle(119,82,4,dark),
  ruler:rect(69,62,102,33,4,'#dfb56e')+Array.from({length:12},(_,i)=>path(`M${76+i*8} 63v${i%2?9:15}`)).join(''),
  examPad:book, glueStick:rect(101,38,38,91,7)+rect(99,29,42,24,4,dark)+rect(103,65,34,36,3,pale),
  stapler:path('M74 93L156 66 164 82 91 109Z','url(#body)')+rect(75,110,91,12,4,dark),
  staples:rect(76,58,88,58,4,metal)+Array.from({length:9},(_,i)=>path(`M${84+i*8} 61v49`)).join(''),
  paperClips:[0,1,2].map(n=>`<g transform="translate(${n*21} 0)">${path('M86 92V52q0 -17 12 -17t12 17v45q0 17 -12 17t-12 -17V61',metal)}</g>`).join(''),
  scissors:circle(98,105,14,dark)+circle(139,105,14,dark)+path('M105 94L147 30 125 94M132 94L92 30 115 94',metal)+circle(118,79,4,dark),
  tapeDispenser:path('M73 109L91 68 142 63 164 93 164 119H73Z','url(#body)')+circle(118,85,22,pale)+circle(118,85,10,metal),
  ledBulb:path('M98 92Q73 67 93 43Q120 19 147 43Q168 67 142 92L134 108H106Z',pale)+rect(105,108,30,19,3,metal)+path('M106 115H134M106 121H134'),
  wireCoil:coil,
  switchPlate:rect(76,30,88,98,10)+rect(95,46,50,66,5,pale)+path('M96 78H144'),
  powerStrip:rect(72,48,96,67,9)+[91,119,147].map(x=>rect(x-10,61,20,38,4,pale)+path(`M${x} 68v9m-5 7v6m10 -6v6`)).join(''),
  connector:rect(87,45,66,72,7)+[100,120,140].map(x=>circle(x,68,6,metal)+path(`M${x-4} 68h8`)).join(''),
  ledBatton:rect(67,64,106,27,9,pale)+rect(65,60,12,35,3,metal)+rect(163,60,12,35,3,metal),
  hammer:path('M108 50L126 47 137 120 120 126Z','#b38957')+path('M81 37L145 33 159 48 134 55 85 54Z',metal),
  pliers:path('M111 75L91 120 102 125 122 83 142 125 153 118 130 75','url(#body)')+path('M111 75L102 46 111 30 120 57 129 30 138 46 130 75Z',metal)+circle(120,75,5,dark),
  tapeMeasure:rect(81,44,68,71,18)+circle(115,78,20,pale)+rect(147,91,28,12,2,'#d9b65d')+path('M154 91v7m8 -7v7'),
  spanner:path('M108 70Q83 50 103 29L108 49 128 52 140 33Q153 58 131 70L132 119Q120 137 108 119Z',metal)+circle(120,118,5,pale),
  screwdrivers:rect(100,67,17,61,7)+rect(126,67,17,61,7)+path('M108 67V29L104 23M134 67V28L140 22'),
  drill:path('M77 39H142L155 55 143 77H121L130 121H105L99 76H77Z','url(#body)')+rect(149,49,19,17,2,metal)+path('M168 56H184')+rect(98,70,14,8,2,dark)+path('M83 47H125M83 53H98M83 58H98M109 91l12 -2m-11 9l12 -2m-10 9l12 -2',metal)+rect(101,116,34,11,3,dark),
  screws:path('M101 38l15 5 -23 73 -8 -4Z',metal)+path('M125 35l15 5 -23 73 -8 -4Z',metal)+Array.from({length:6},(_,i)=>path(`M${96-i*2.1} ${63+i*8}l12 4m12 -7l12 4`)).join(''),
  nails:path('M88 41L112 41 112 46 103 46 103 116 99 128 96 46 88 46Z',metal)+path('M125 35L149 35 149 40 140 40 140 110 136 122 133 40 125 40Z',metal),
  wallPlugs:rect(89,39,19,86,6)+rect(130,39,19,86,6)+path('M98 44v77m41 -77v77'),
  bolts:rect(104,44,30,77,3,metal)+path('M91 37L103 27H136L149 37 136 50H103Z',metal)+path('M104 81h30m-30 9h30m-30 9h30m-30 9h30'),
  washers:circle(101,79,28,metal)+circle(101,79,12,pale)+circle(140,94,28,metal)+circle(140,94,12,pale),
  pipe:rect(74,55,95,39,16,metal)+`<ellipse cx="77" cy="74" rx="12" ry="20" fill="${dark}"/>`,
  elbow:path('M80 48H109V75Q109 91 128 91H153V120H123Q80 120 80 77Z',metal)+rect(74,39,41,15,3,metal)+rect(149,85,15,40,3,metal),
  tap:path('M91 65H137Q153 65 153 83V96H135V84H91Z','#c89c51')+rect(102,44,18,25,3,'#c89c51')+rect(91,36,42,12,5,'#c89c51'),
  sealTape:circle(120,78,40,pale)+circle(120,78,23,metal)+circle(120,78,16,pale),
  pipeWrench:path('M109 65V34H136V47H121V66L133 75 126 125H108L111 76Z',metal)+rect(105,84,24,35,5),
  paintCan:can+path('M94 50Q72 15 120 16Q168 15 146 50'),
  paintRoller:rect(77,31,65,24,8)+path('M142 43H155V73H120V91',metal)+rect(110,90,20,39,6),
  paintBrush:rect(103,26,34,43,4,'#cda979')+rect(101,64,38,14,2,metal)+path('M110 78H130L127 124H113Z','url(#body)'),
  sandpaper:rect(78,36,74,88,3,'#bf895e')+path('M90 52h4m12 8h4m13 -13h4m-34 30h4m21 10h4m-28 15h4'),
  cementBag:bag, gloves:path('M92 119L83 79 88 70 99 87 94 45 101 39 110 74 110 32 118 30 123 73 130 36 138 39 135 82 147 61 154 66 144 116Z','url(#body)'),
  goggles:rect(71,53,98,52,18)+rect(78,60,37,35,11,pale)+rect(125,60,37,35,11,pale)+path('M115 72H125'),
  dustMasks:path('M77 58Q120 33 163 58L150 106Q120 132 90 106Z',pale)+path('M87 72H153M91 84H149M96 96H144M77 63Q57 90 90 106M163 63Q183 90 150 106'),
  builderLine:coil,
  faceTube:tube, creamJar:jar, sunscreenTube:tube, serumDropper:bottle+rect(109,15,22,15,8,dark),
  cleansingBottle:bottle, gelTube:tube, shampooBottle:bottle, conditionerBottle:bottle,
  hairOilBottle:bottle, sprayBottle:bottle+rect(102,18,36,12,4,dark),
  lipstick:rect(99,82,42,48,5,dark)+rect(105,62,30,23,3,'#d7ae62')+path('M108 62V36L132 23V62Z','#b95f68'),
  foundationBottle:rect(93,52,54,77,7,'#ca996f')+rect(101,27,38,27,4,dark),
  compact:circle(120,89,35,dark)+circle(120,89,27,'#d6a67e')+path('M88 62Q75 23 120 19Q165 23 152 62Z',metal),
  kajal:pen(dark,dark), mascara:rect(99,70,29,60,6)+path('M139 72V36',metal)+rect(134,23,10,21,3,dark),
  blushPalette:rect(75,42,90,80,7,dark)+[0,1,2,3].map(n=>rect(83+n%2*39,50+Math.floor(n/2)*34,33,28,4,['#d99483','#c67d77','#e2ac92','#b57073'][n])).join(''),
  perfumeBottle:rect(86,53,68,76,9,'#dcb183')+rect(104,37,32,18,3,metal)+rect(99,24,42,15,3,dark)+rect(96,72,48,31,3,pale),
  mistBottle:bottle, deodorantCan:can, rollOn:rect(100,57,40,72,13)+circle(120,52,15,metal),
  lotionPump:bottle+path('M118 25V16H146V22H124V25',dark), pumpBottle:bottle+path('M118 25V16H146V22H124V25',dark),
  creamTube:tube, scrubJar:jar, lipBalm:rect(106,57,28,72,5)+rect(109,32,22,29,6,'#e5bd89'),
  makeupBrushes:[0,1,2].map(n=>rect(87+n*24,66,10,61,4)+path(`M${83+n*24} 66Q${78+n*24} 35 ${92+n*24} 30Q${107+n*24} 35 ${101+n*24} 66Z`,'#c69c7d')).join(''),
  spongePack:`<ellipse cx="103" cy="91" rx="21" ry="31" fill="#d99b93"/><ellipse cx="141" cy="91" rx="21" ry="31" fill="#d9ad96"/>`,
  nailKit:rect(73,38,94,87,7,dark)+rect(80,45,80,73,4,pale)+path('M98 59L116 100 107 105 90 65Z',metal)+path('M132 55L142 101 133 105 124 60Z',metal),
  hairClips:[0,1,2].map(n=>path(`M${75+n*9} ${52+n*18}q40 -20 82 -4l-8 13 -69 5Z`,'url(#body)')).join(''),
  mirror:circle(120,65,37,metal)+circle(120,65,29,pale)+path('M111 99H129L126 130H114Z','url(#body)'),
};
module.exports = shapes;
