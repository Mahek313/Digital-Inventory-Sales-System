import {
  AlertTriangle,
  ArrowUpRight,
  Package,
  ShoppingBag,
  ShoppingCart,
} from 'lucide-react'
import { useState } from 'react'

const rooms = [
  { name: 'Dashboard', title: 'Business control room', icon: '▥', className: 'room-dashboard' },
  { name: 'Inventory', title: 'Inventory warehouse', icon: '▣', className: 'room-inventory' },
  { name: 'Sales', title: 'Sales and checkout', icon: '▱', className: 'room-sales' },
  { name: 'Purchases', title: 'Receiving and delivery', icon: '↗', className: 'room-purchases' },
  { name: 'Categories', title: 'Product categories', icon: '◆', className: 'room-categories' },
  { name: 'Suppliers', title: 'Supplier office', icon: '↔', className: 'room-suppliers' },
  { name: 'Reports', title: 'Analytics office', icon: '◔', className: 'room-reports' },
]

function RoomLabel({ x, y, label, icon }) {
  const width = Math.max(150, label.length * 10 + 70)
  return (
    <g className="room-label" transform={`translate(${x} ${y})`} aria-hidden="true">
      <rect width={width} height="40" rx="20" />
      <circle cx="21" cy="20" r="13" />
      <text className="room-label-icon" x="21" y="25" textAnchor="middle">{icon}</text>
      <text className="room-label-text" x="43" y="25">{label}</text>
      <path d={`M${width - 19} 16l5 4-5 4`} className="label-arrow" />
    </g>
  )
}

function Person({ x, y, scale = 1, shirt = '#d67e4d', pants = '#34465b' }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`} className="scene-person" aria-hidden="true">
      <ellipse cx="0" cy="58" rx="21" ry="5" fill="#604c39" opacity=".16" />
      <path d="M-11 33h9l-1 18h-9zM3 33h9l4 18H6z" fill={pants} />
      <path d="M-13 49h11v4h-14c-2 0-2-3 3-4M7 49h10l8 4H8z" fill="#303a43" />
      <path d="M-15 12q15-9 30 0l4 22H-18z" fill={shirt} stroke="#8d5139" strokeWidth="1.5" />
      <path d="M-10 14l4 11 6-3 7 3 5-11" fill="none" stroke="#f5e7cc" strokeWidth="2" opacity=".75" />
      <path d="M-14 16l-9 13 4 3 12-11M13 16l8 10-5 4-12-8" fill={shirt} stroke="#8d5139" strokeWidth="1.5" />
      <circle cy="-1" r="11" fill="#d39a74" />
      <path d="M-11-4q2-13 14-9 8 2 8 11l-4-3-2-4q-7 7-16 5z" fill="#4a3429" />
      <circle cx="4" cy="-1" r="1" fill="#342a24" />
    </g>
  )
}

function Box({ x, y, width = 36, height = 28, shade = '#d9a66e' }) {
  return (
    <g className="scene-box" transform={`translate(${x} ${y})`} aria-hidden="true">
      <path d={`M0 5l${width / 2} -5 ${width / 2} 5v${height - 5}H0z`} fill={shade} stroke="#9a6b42" strokeWidth="1.3" />
      <path d={`M0 5l${width / 2} 6 ${width / 2} -6M${width / 2} 6v${height - 1}`} fill="none" stroke="#a9794e" strokeWidth="1.2" />
      <path d={`M${width / 2 - 4} 2h8v2h-8z`} fill="#f1d6ae" opacity=".8" />
    </g>
  )
}

function Shelf({ x, y, width = 150, rows = 3, colors = ['#6c9b78', '#d9a45f', '#87a9b5', '#d97f62'] }) {
  return (
    <g transform={`translate(${x} ${y})`} aria-hidden="true">
      <path d={`M0 0v${rows * 28 + 8}M${width} 0v${rows * 28 + 8}`} stroke="#50636a" strokeWidth="6" />
      {Array.from({ length: rows }, (_, row) => (
        <g key={row}>
          <path d={`M-5 ${row * 28 + 8}h${width + 10}`} stroke="#71858a" strokeWidth="5" />
          {Array.from({ length: Math.floor(width / 27) }, (_, item) => (
            <rect key={item} x={7 + item * 27} y={row * 28 - 12 + (item % 2) * 3} width="19" height="18" rx="3" fill={colors[(row + item) % colors.length]} stroke="#e6cfaa" strokeWidth="1" />
          ))}
        </g>
      ))}
    </g>
  )
}

function Room({ page, x, y, width, height, labelX, labelY, onNavigate, children }) {
  const room = rooms.find((item) => item.name === page)
  const open = () => onNavigate(page)
  const onKeyDown = (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      open()
    }
  }

  return (
    <g
      className={`world-room ${room.className}`}
      role="button"
      tabIndex="0"
      aria-label={`Open ${page}: ${room.title}`}
      onClick={open}
      onKeyDown={onKeyDown}
    >
      <rect className="room-base" x={x} y={y} width={width} height={height} />
      {children}
      <rect className="room-focus-outline" x={x + 3} y={y + 3} width={width - 6} height={height - 6} rx="3" />
      <RoomLabel x={labelX} y={labelY} label={page} icon={room.icon} />
    </g>
  )
}

function StockWiseVectorFallback({ onNavigate }) {
  return (
    <svg className="stockwise-building" viewBox="0 0 1600 720" role="group" aria-label="Illustrated StockWise business building. Select any room to open its module.">
      <defs>
        <linearGradient id="sky" x2="0" y2="1"><stop stopColor="#bfe5f8" /><stop offset="1" stopColor="#fff5e7" /></linearGradient>
        <linearGradient id="glass" x2="0" y2="1"><stop stopColor="#d5eff3" /><stop offset="1" stopColor="#f8f2df" /></linearGradient>
        <linearGradient id="roof" x2="0" y2="1"><stop stopColor="#596971" /><stop offset="1" stopColor="#354951" /></linearGradient>
        <linearGradient id="cream" x2="0" y2="1"><stop stopColor="#fff8e9" /><stop offset="1" stopColor="#e8bd8c" /></linearGradient>
        <linearGradient id="floor" x2="0" y2="1"><stop stopColor="#ead9bc" /><stop offset="1" stopColor="#c6a17a" /></linearGradient>
        <filter id="building-shadow" x="-20%" y="-20%" width="140%" height="160%"><feDropShadow dx="0" dy="12" stdDeviation="14" floodColor="#38505a" floodOpacity=".22" /></filter>
        <pattern id="window-lines" width="12" height="12" patternUnits="userSpaceOnUse"><path d="M0 0h12M0 0v12" stroke="#fff" strokeOpacity=".24" /></pattern>
      </defs>

      <rect width="1600" height="720" fill="url(#sky)" />
      <g className="scene-clouds" fill="#fff" opacity=".8" aria-hidden="true">
        <path d="M35 155q-20-25 9-42 3-35 43-29 25-40 66-12 49-5 55 38 30 18 12 45z" />
        <path d="M1300 115q-8-21 17-31 9-39 50-24 30-36 62-8 42-1 46 39 27 13 8 34z" />
        <path d="M710 91q-13-17 7-27 4-26 34-19 22-25 45-6 30 0 31 27 19 10 6 25z" />
      </g>
      <g className="scene-city" aria-hidden="true" opacity=".45">
        <path d="M0 285h70v-93h48v58h52v-126h63v161h76v-88h52v109H0zM1270 300v-86h42v-75h54v117h40v-148h67v192h54v-75h73v75z" fill="#8bb9cf" />
        <path d="M198 159v-30h20v30M1366 139v-26h4v26M1457 114v-29h6v29" stroke="#759eaf" strokeWidth="4" />
        <path d="M86 228h14m-14 18h14m-14 18h14m-14 18h14m-14 18h14m102 0h10m0-18h10m0-18h10m0-18h10m-10-18h10m-10-18h10m-10-18h10m-10-18h10m-10-18h10" stroke="#f6f6e8" strokeWidth="5" />
      </g>
      <g className="scene-trees" aria-hidden="true">
        <path d="M75 523V328m-7 84-43-46m49 22 39-57M76 458l-45-33" stroke="#79583d" strokeWidth="14" fill="none" strokeLinecap="round" />
        <g fill="#7b9e67"><circle cx="33" cy="346" r="39" /><circle cx="77" cy="317" r="47" /><circle cx="116" cy="357" r="37" /><circle cx="34" cy="395" r="35" /></g>
        <g fill="#9ab57a"><circle cx="56" cy="325" r="17" /><circle cx="101" cy="335" r="17" /><circle cx="30" cy="363" r="14" /><circle cx="91" cy="375" r="15" /></g>
        <path d="M1515 530V337m8 78 42-44m-48 21-43-54m42 101 42-31" stroke="#79583d" strokeWidth="14" fill="none" strokeLinecap="round" />
        <g fill="#7b9e67"><circle cx="1472" cy="354" r="37" /><circle cx="1517" cy="322" r="47" /><circle cx="1560" cy="359" r="38" /><circle cx="1555" cy="405" r="33" /></g>
        <g fill="#9ab57a"><circle cx="1495" cy="336" r="16" /><circle cx="1546" cy="343" r="18" /><circle cx="1514" cy="376" r="18" /></g>
      </g>

      <g filter="url(#building-shadow)">
        <Room page="Dashboard" x={112} y={188} width={420} height={250} labelX={226} labelY={205} onNavigate={onNavigate}>
          <rect className="room-glass" x="118" y="194" width="408" height="238" />
          <path d="M130 398h385v28H130z" fill="url(#floor)" />
          <rect x="190" y="276" width="180" height="91" rx="6" fill="#344b57" />
          <rect x="197" y="283" width="166" height="76" rx="3" fill="#e8f4ec" />
          <path d="M213 344v-18h17v18m10 0v-31h17v31m11 0v-42h17v42m12 0v-54h17v54m13 0v-61h17v61" fill="#78a890" />
          <path d="M210 323l34-16 22 7 30-21 42 6" fill="none" stroke="#d87f52" strokeWidth="3" />
          <circle cx="345" cy="295" r="3" fill="#d87f52" />
          <path d="M263 367v17m35-17v17m-52 0h70" stroke="#536269" strokeWidth="5" />
          <path d="M196 392h200v12H196z" fill="#bb875b" />
          <path d="M205 404v20m178-20v20" stroke="#805f44" strokeWidth="5" />
          <Person x={421} y={349} scale={1.08} shirt="#6d9c81" />
          <path d="M395 382q25-21 51 0v12h-51z" fill="#60767a" />
          <path d="M130 300h31v99h-31z" fill="#d7b37e" />
          <path d="M134 299q12-38 24 0" fill="#78936a" />
          <rect x="430" y="277" width="57" height="41" rx="4" fill="#fff1d9" stroke="#af8a63" />
          <circle cx="459" cy="297" r="12" fill="#f4e4c3" stroke="#866a50" strokeWidth="2" />
          <path d="M459 297v-8m0 8 7 4" stroke="#866a50" strokeWidth="2" />
          <rect className="window-overlay" x="118" y="194" width="408" height="238" />
        </Room>

        <Room page="Inventory" x={542} y={188} width={486} height={250} labelX={698} labelY={205} onNavigate={onNavigate}>
          <rect className="room-glass" x="548" y="194" width="474" height="238" />
          <path d="M554 398h462v28H554z" fill="url(#floor)" />
          <Shelf x={579} y={267} width={185} rows={3} colors={['#bc8455', '#d2a270', '#e0ba86', '#759386']} />
          <Box x={592} y={240} width={39} height={28} /><Box x={644} y={240} width={35} height={27} shade="#c68f5b" />
          <Box x={700} y={240} width={43} height={28} shade="#e2b67f" />
          <Shelf x={783} y={278} width={101} rows={3} colors={['#c7925f', '#719486', '#d7aa72']} />
          <path d="M884 391h97v-10h-97zM899 381v-36h8v36m58 0v-36h8v36" fill="#e39b38" stroke="#6c6555" strokeWidth="2" />
          <path d="M914 345q19-22 38 0v36h-38z" fill="#efad48" />
          <circle cx="908" cy="394" r="15" fill="#344550" /><circle cx="966" cy="394" r="15" fill="#344550" />
          <circle cx="908" cy="394" r="7" fill="#bcc7c5" /><circle cx="966" cy="394" r="7" fill="#bcc7c5" />
          <path d="M936 344h-19v-29h15v-18h18v47" fill="#e3a33f" stroke="#5f6260" strokeWidth="3" />
          <Person x={995} y={349} scale={.9} shirt="#d7804d" />
          <rect className="window-overlay" x="548" y="194" width="474" height="238" />
        </Room>

        <Room page="Sales" x={1038} y={188} width={450} height={250} labelX={1180} labelY={205} onNavigate={onNavigate}>
          <rect className="room-glass" x="1044" y="194" width="438" height="238" />
          <path d="M1049 398h427v28h-427z" fill="url(#floor)" />
          <Shelf x={1322} y={277} width={125} rows={3} colors={['#87a48a', '#dba762', '#cb8062', '#6b9bab']} />
          <path d="M1080 365h230v25h-230z" fill="#b98153" />
          <path d="M1088 390v33m214-33v33" stroke="#735641" strokeWidth="6" />
          <rect x="1140" y="335" width="47" height="29" rx="3" fill="#40525a" />
          <rect x="1145" y="340" width="37" height="19" fill="#cfe4db" />
          <path d="M1151 365h24" stroke="#46575b" strokeWidth="3" />
          <path d="M1210 331h44l19 28h-64z" fill="#718f98" stroke="#435a60" strokeWidth="2" />
          <path d="M1194 359h89v8h-89z" fill="#d29a62" />
          <Person x={1104} y={342} scale={.98} shirt="#668ea2" />
          <Person x={1287} y={347} scale={.96} shirt="#cf7d65" pants="#354864" />
          <rect className="window-overlay" x="1044" y="194" width="438" height="238" />
        </Room>

        <Room page="Purchases" x={112} y={454} width={340} height={192} labelX={192} labelY={463} onNavigate={onNavigate}>
          <rect className="room-glass" x="118" y="460" width="328" height="180" />
          <path d="M123 610h318v27H123z" fill="url(#floor)" />
          <path d="M138 542h132v59H138z" fill="#d8e5df" stroke="#73898b" strokeWidth="4" />
          <path d="M138 542h132v18H138z" fill="#66828b" />
          <path d="M152 560h106v40H152z" fill="#eef4e8" />
          <circle cx="163" cy="609" r="16" fill="#3c4d54" /><circle cx="244" cy="609" r="16" fill="#3c4d54" />
          <circle cx="163" cy="609" r="7" fill="#d4d5c8" /><circle cx="244" cy="609" r="7" fill="#d4d5c8" />
          <Box x={287} y={562} width={39} height={34} /><Box x={328} y={566} width={37} height={30} shade="#d29b65" />
          <Box x={367} y={549} width={49} height={47} shade="#c68e58" />
          <Person x={402} y={575} scale={.77} shirt="#d7804d" />
        </Room>

        <Room page="Categories" x={462} y={454} width={330} height={192} labelX={541} labelY={463} onNavigate={onNavigate}>
          <rect className="room-glass" x="468" y="460" width="318" height="180" />
          <path d="M472 610h310v27H472z" fill="url(#floor)" />
          <Shelf x={493} y={515} width={158} rows={3} colors={['#72977c', '#dba45f', '#7ba1ad', '#cf8067']} />
          <Shelf x={672} y={529} width={90} rows={3} colors={['#d58d56', '#91a976', '#6d99a8']} />
          <path d="M500 510h140" stroke="#80908a" strokeWidth="7" />
          <Person x={734} y={575} scale={.8} shirt="#c87562" />
        </Room>

        <Room page="Suppliers" x={802} y={454} width={330} height={192} labelX={876} labelY={463} onNavigate={onNavigate}>
          <rect className="room-glass" x="808" y="460" width="318" height="180" />
          <path d="M812 610h310v27H812z" fill="url(#floor)" />
          <rect x="887" y="505" width="145" height="59" rx="4" fill="#f7efdf" stroke="#b59572" strokeWidth="3" />
          <path d="M899 548v-27l23-13 22 13v27m8 0v-20l20-12 20 12v20m10 0v-30l18-12 18 12v30" fill="#bad0d0" stroke="#8fa8a4" strokeWidth="2" />
          <path d="M843 579h236v20H843z" fill="#a87853" />
          <path d="M854 599v18m212-18v18" stroke="#735640" strokeWidth="5" />
          <Person x={878} y={555} scale={.72} shirt="#71899c" />
          <Person x={1050} y={555} scale={.72} shirt="#dc9a62" />
          <path d="M928 570l20-10 20 10" fill="none" stroke="#e2c49a" strokeWidth="3" />
          <rect x="970" y="572" width="26" height="3" rx="1" fill="#384f57" />
        </Room>

        <Room page="Reports" x={1142} y={454} width={346} height={192} labelX={1240} labelY={463} onNavigate={onNavigate}>
          <rect className="room-glass" x="1148" y="460" width="334" height="180" />
          <path d="M1152 610h326v27h-326z" fill="url(#floor)" />
          <rect x="1190" y="508" width="222" height="78" rx="5" fill="#485a60" />
          <rect x="1197" y="515" width="208" height="64" rx="2" fill="#edf2e7" />
          <path d="M1210 566h24v-17h-24zm36 0h24v-28h-24zm36 0h24v-40h-24zm36 0h24v-23h-24zm36 0h24v-34h-24z" fill="#7da38c" />
          <path d="M1210 546l39-11 34 8 38-20 42 9 26-18" fill="none" stroke="#df8b54" strokeWidth="3" />
          <path d="M1275 587v13m53-13v13m-75 0h96" stroke="#586a6b" strokeWidth="4" />
          <Person x={1443} y={567} scale={.72} shirt="#6f92a0" />
          <rect x="1164" y="551" width="14" height="59" fill="#ad8861" />
          <circle cx="1170" cy="541" r="22" fill="#739471" />
        </Room>

        <path d="M101 179l110-50h1284l111 50v20H101z" fill="url(#roof)" stroke="#34484f" strokeWidth="5" />
        <path d="M101 179l110-50h1284l111 50" fill="none" stroke="#b9c0b8" strokeWidth="7" />
        <path d="M111 434h1378v24H111z" fill="url(#cream)" stroke="#bd8d62" strokeWidth="3" />
        <path d="M102 646h1396v26H102z" fill="url(#cream)" stroke="#bd8d62" strokeWidth="4" />
        <path d="M105 178h20v472h-20m1360-472h20v472h-20" fill="#f4d4aa" stroke="#b9865b" strokeWidth="4" />
        <path d="M536 186v453m493-453v253m-8 11v190m-237-189v190m342-190v190" stroke="#fff2dd" strokeWidth="12" />
        <path d="M543 187v250m491-250v250" stroke="#8c755e" strokeWidth="3" opacity=".75" />
        <path d="M452 452h20v193h-20m330-193h20v193h-20m332-193h20v193h-20" fill="#efd2ab" stroke="#bd8d62" strokeWidth="3" />
        <path d="M113 180h1376" stroke="#f8e4c3" strokeWidth="5" />
        <path d="M119 645h1362" stroke="#96785f" strokeWidth="4" />

        <g className="building-sign" aria-hidden="true">
          <path d="M626 88l174-18 174 18v77H626z" fill="#fff1d9" stroke="#7e6450" strokeWidth="5" />
          <path d="M638 98h324v55H638z" fill="#fff9ed" />
          <path d="M670 108l22-13 23 13v26l-23 14-22-13z" fill="#e8a34d" stroke="#805d3d" strokeWidth="3" />
          <path d="M692 108v26m-22-26 22 13 23-13m-23 13-22 14" fill="none" stroke="#fff4d9" strokeWidth="2" />
          <text x="740" y="132" className="building-sign-text">StockWise</text>
          <text x="742" y="151" className="building-sign-caption">INVENTORY • SALES • SERVICE</text>
        </g>
      </g>

      <g className="ground-scene" aria-hidden="true">
        <path d="M0 678h1600v42H0z" fill="#c5a17c" />
        <path d="M0 680h1600" stroke="#f5e1c3" strokeWidth="8" />
        <path d="M0 704h1600" stroke="#a8815d" strokeWidth="2" opacity=".55" />
        <g fill="#e5d3b5" opacity=".9"><path d="M130 688h58v5h-58zm80 0h32v5h-32zm128 0h44v5h-44zm960 0h42v5h-42zm92 0h62v5h-62z" /></g>
      </g>
    </svg>
  )
}

const roomHotspots = {
  Dashboard: { left: '9%', top: '25%', width: '26%', height: '29%' },
  Inventory: { left: '35%', top: '25%', width: '25%', height: '29%' },
  Sales: { left: '60%', top: '25%', width: '29%', height: '29%' },
  Purchases: { left: '9%', top: '56%', width: '21%', height: '29%' },
  Categories: { left: '30%', top: '56%', width: '20%', height: '29%' },
  Suppliers: { left: '50%', top: '56%', width: '20%', height: '29%' },
  Reports: { left: '70%', top: '56%', width: '23%', height: '29%' },
}

function StockWiseBuilding({ onNavigate }) {
  const [imageFailed, setImageFailed] = useState(false)

  if (imageFailed) return <StockWiseVectorFallback onNavigate={onNavigate} />

  return (
    <div className="stockwise-artwork" role="group" aria-label="Illustrated StockWise business building">
      <picture className="stockwise-picture">
        <source media="(max-width: 780px)" srcSet="/stockwise-building-mobile.webp" />
        <source media="(min-width: 781px)" srcSet="/stockwise-home-clean.webp" />
        <img
          className="stockwise-reference-image"
          src="/stockwise-building-reference.webp"
          alt="Two-storey StockWise building with dashboard, inventory and sales upstairs, and purchases, categories, suppliers and reports downstairs"
          onError={() => setImageFailed(true)}
        />
      </picture>
      {rooms.map((room) => (
        <button
          key={room.name}
          type="button"
          className={`building-room-hotspot ${room.className}`}
          style={roomHotspots[room.name]}
          aria-label={`Open ${room.name}: ${room.title}`}
          title={`Open ${room.name}`}
          onClick={() => onNavigate(room.name)}
        />
      ))}
    </div>
  )
}

function StockWiseHome({ dashboard, loading, error, onRetry, onNavigate }) {
  const lowStock = dashboard?.low_stock_product_count ?? dashboard?.low_stock_products?.length ?? 0
  const stats = [
    { label: 'Total Products', value: dashboard?.total_products, icon: Package, tone: 'stat-products' },
    { label: 'Total Sales', value: dashboard?.total_sales_amount, icon: ShoppingCart, tone: 'stat-sales', currency: true },
    { label: 'Total Purchases', value: dashboard?.total_purchase_amount, icon: ShoppingBag, tone: 'stat-purchases', currency: true },
    { label: 'Low Stock Items', value: lowStock, icon: AlertTriangle, tone: 'stat-low' },
  ]

  return (
    <section className="world-home" aria-label="StockWise home">
      {error && (
        <div className="home-error" role="alert">
          <span>Couldn’t load the latest totals: {error}</span>
          <button onClick={onRetry}>Try again <ArrowUpRight size={15} /></button>
        </div>
      )}

      <div className="building-stage">
        <StockWiseBuilding onNavigate={onNavigate} />
      </div>

      <section className="world-stat-grid" aria-label="Live business totals">
        {stats.map(({ label, value, icon: Icon, tone, currency }) => (
          <article className={`world-stat-card ${tone}`} key={label}>
            <div className="world-stat-icon"><Icon size={21} strokeWidth={2.1} /></div>
            <div className="world-stat-copy">
              <span>{label}</span>
              <strong>{loading ? '—' : currency ? `₹${Number(value || 0).toLocaleString('en-IN')}` : Number(value || 0).toLocaleString('en-IN')}</strong>
            </div>
          </article>
        ))}
      </section>

      <div className="mobile-department-list" aria-label="Departments">
        <p>Choose a department</p>
        <div>{rooms.map((room) => (
          <button key={room.name} onClick={() => onNavigate(room.name)}>
            <span className={`mobile-room-icon ${room.className}`}>{room.icon}</span>
            <span>{room.name}</span>
            <ArrowUpRight size={15} />
          </button>
        ))}</div>
      </div>
    </section>
  )
}

export default StockWiseHome
