"""Build an HTML trip report from a Car Scanner .brc recording."""
import sys, json, datetime, collections, html
sys.path.insert(0, __file__.rsplit('\\', 1)[0])
from parse_brc import parse

src, out = sys.argv[1], sys.argv[2]
hdr, pids, samples, _ = parse(src)
ser = collections.defaultdict(list)
for t, p, v in samples:
    ser[p].append((t, v))
for k in ser:
    ser[k].sort()

BIN = 10.0  # seconds per plotted point
def binned(pid):
    acc = collections.defaultdict(list)
    for t, v in ser[pid]:
        if v == v and abs(v) < 1e300:
            acc[int(t // BIN)].append(v)
    return [[round(k * BIN / 60, 2), round(sum(vs) / len(vs), 2)] for k, vs in sorted(acc.items())]

charts = [
    dict(id='speed', title='Vehicle speed', unit='km/h', pid=13, ymin=0,
         note='Mostly steady highway driving; above 110 km/h for about 22 minutes.'),
    dict(id='coolant', title='Engine coolant temperature', unit='°C', pid=5, ymin=70, ymax=105,
         band=[88, 100], bandLabel='typical warm range',
         note='Warm within 2.5 min (it started at 76 °C, so the engine was already part-warm). Mostly 90–98 °C, with a brief dip to 86 °C near minute 175; never overheated.'),
    dict(id='afr', title='Air-fuel ratio (wideband O2 sensor 1)', unit='AFR', pid=44, ymin=12, ymax=19,
         ref=14.7, refLabel='dashed line: 14.7 stoichiometric',
         note='Closed-loop average 14.6. Spikes to ~18 are normal fuel cut while coasting. 10-second averages shown.'),
    dict(id='throttle', title='Throttle position', unit='%', pid=17, ymin=0,
         note='~15% is the closed-throttle reading on Toyotas. Peak 51%: no full-throttle use.'),
    dict(id='maf', title='Mass air flow', unit='g/s', pid=16, ymin=0,
         note='Range 1.9–36 g/s; smooth and consistent with the speed trace.'),
]
for c in charts:
    c['data'] = binned(c.pop('pid'))

last = lambda p: ser[p][-1][1]
dur = max(t for t, _, _ in samples)
tiles = [
    ('Distance', f'{last(235):.0f}', 'km'),
    ('Duration', f'{int(dur // 3600)} h {int(dur % 3600 // 60)} min', ''),
    ('Fuel used (estimated)', f'{last(232):.1f}', 'L'),
    ('Average consumption', f'{last(234):.1f}', 'L/100 km'),
    ('Top speed', f'{max(v for _, v in ser[13]):.0f}', 'km/h'),
    ('Peak coolant', f'{max(v for _, v in ser[5]):.0f}', '°C'),
]

rows = []
for pid, (name, short, unit) in sorted(pids.items()):
    vs = [v for _, v in ser[pid] if v == v and abs(v) < 1e300]
    if vs:
        rows.append((name, len(ser[pid]), min(vs), sum(vs) / len(vs), max(vs)))

start = hdr['start']
meta = f"{html.escape(hdr['car'])} · {start:%d %b %Y}, {start:%H:%M}–{start + datetime.timedelta(seconds=dur):%H:%M}"

TABLE = ''.join(f'<tr><td>{html.escape(n)}</td><td>{c:,}</td><td>{a:.2f}</td><td>{m:.2f}</td><td>{b:.2f}</td></tr>' for n, c, a, m, b in rows)
TILES = ''.join(f'<div class="tile"><div class="tl">{l}</div><div class="tv">{v}<span>{u}</span></div></div>' for l, v, u in tiles)

page = r"""<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>OBD2 trip report – 29 Nov 2026</title>
<style>
:root{--plane:#f9f9f9;--surface:#fff;--ink:#191919;--ink2:#666;--grid:#e6e6e6;--s1:#257de0;--band:#257de014;--good:#0aac23;--warn:#b77900}
@media (prefers-color-scheme:dark){:root{--plane:#0b0b0b;--surface:#191919;--ink:#efefef;--ink2:#9c9c9c;--grid:#2c2c2c;--s1:#338ced;--band:#338ced1f;--good:#0aac23;--warn:#fbb315}}
*{box-sizing:border-box}body{margin:0;background:var(--plane);color:var(--ink);font:15px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif}
main{max-width:1040px;margin:0 auto;padding:32px 20px 64px}
h1{font-size:26px;margin:0 0 4px;letter-spacing:-.01em}h2{font-size:17px;margin:36px 0 12px}
.meta{color:var(--ink2);margin:0 0 24px}
.tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px}
.tile{background:var(--surface);border-radius:12px;padding:14px 16px}.tl{color:var(--ink2);font-size:13px}
.tv{font-size:24px;font-weight:600;font-variant-numeric:tabular-nums}.tv span{font-size:13px;font-weight:400;color:var(--ink2);margin-left:4px}
.verdict{background:var(--surface);border-radius:12px;padding:16px 20px}
.verdict li{margin:6px 0}.ok{color:var(--good);font-weight:600}.wn{color:var(--warn);font-weight:600}
.card{background:var(--surface);border-radius:12px;padding:16px 16px 8px;margin-bottom:12px;position:relative}
.card h3{font-size:15px;margin:0}.card p{margin:2px 0 6px;color:var(--ink2);font-size:13px}
svg{display:block;width:100%;height:auto;overflow:visible}
.tick{fill:var(--ink2);font-size:11px}.gl{stroke:var(--grid);stroke-width:1}
.line{fill:none;stroke:var(--s1);stroke-width:2;stroke-linejoin:round}
.ref{stroke:var(--ink2);stroke-dasharray:4 4;stroke-width:1}.reflbl{fill:var(--ink2);font-size:11px}
.cross{stroke:var(--ink2);stroke-width:1}.dot{fill:var(--s1);stroke:var(--surface);stroke-width:2}
.tip{position:absolute;pointer-events:none;background:var(--ink);color:var(--surface);font-size:12px;padding:4px 8px;border-radius:6px;white-space:nowrap;display:none;font-variant-numeric:tabular-nums}
table{width:100%;border-collapse:collapse;background:var(--surface);border-radius:12px;overflow:hidden;font-size:13px;font-variant-numeric:tabular-nums}
th,td{text-align:right;padding:6px 10px;border-bottom:1px solid var(--grid)}th:first-child,td:first-child{text-align:left}th{color:var(--ink2);font-weight:500}
details summary{cursor:pointer;color:var(--ink2);margin:8px 0}
</style></head><body><main>
<h1>OBD2 trip report</h1>
<p class="meta">__META__</p>
<div class="tiles">__TILES__</div>
<h2>Verdict</h2>
<div class="verdict"><ul>
<li><span class="ok">✓ Cooling system</span>: reached operating temperature fast and stayed 86–98 °C for 3 hours, with no overheating.</li>
<li><span class="ok">✓ Fuelling / O2 sensor</span>: wideband sensor holds ~14.6 AFR in closed loop and goes lean on coasting, which is how it should behave. Only 2 of 13,684 readings were odd (4.4), and those were single glitches.</li>
<li><span class="ok">✓ Air flow &amp; throttle</span>: MAF and throttle readings are smooth and plausible, with no dropouts in 3¼ hours.</li>
<li><span class="ok">✓ Economy</span>: 6.5 L/100 km (≈ 36 mpg US) over 203 km of mostly highway, which is normal. Fuel figures are the app's estimate from MAF, not a fuel-tank measurement.</li>
<li><span class="wn">! Not in this log</span>: fault codes (DTCs), engine RPM, fuel trims and intake air temperature weren't recorded, so they can't be checked from this file.</li>
</ul></div>
<h2>Trip timeline <span style="font-weight:400;color:var(--ink2);font-size:13px">(minutes from start · hover to read values)</span></h2>
<div id="charts"></div>
<h2>All recorded sensors</h2>
<details><summary>Show table (__NPIDS__ sensors, raw min / average / max)</summary>
<table><thead><tr><th>Sensor</th><th>Readings</th><th>Min</th><th>Avg</th><th>Max</th></tr></thead><tbody>__TABLE__</tbody></table></details>
</main>
<script>
const CHARTS=__DATA__;
const W=1000,H=170,M={l:44,r:12,t:10,b:22};
const tmax=Math.max(...CHARTS.map(c=>c.data[c.data.length-1][0]));
const ns='http://www.w3.org/2000/svg';
function el(t,a,p){const e=document.createElementNS(ns,t);for(const k in a)e.setAttribute(k,a[k]);p&&p.appendChild(e);return e}
function nice(lo,hi){const s=[1,2,5,10,20,25,50,100];const r=hi-lo;const st=s.find(x=>r/x<=5)||100;const out=[];for(let v=Math.ceil(lo/st)*st;v<=hi+1e-9;v+=st)out.push(v);return out}
const views=[];
for(const c of CHARTS){
  const card=document.createElement('div');card.className='card';
  card.innerHTML=`<h3>${c.title} <span style="font-weight:400;color:var(--ink2)">${c.unit}</span></h3><p>${c.note}</p>`;
  document.getElementById('charts').appendChild(card);
  const ys=c.data.map(d=>d[1]);
  const lo=c.ymin??Math.min(...ys), hi=c.ymax??Math.ceil(Math.max(...ys)*1.05);
  const x=t=>M.l+(W-M.l-M.r)*t/tmax, y=v=>M.t+(H-M.t-M.b)*(1-(Math.min(Math.max(v,lo),hi)-lo)/(hi-lo));
  const svg=el('svg',{viewBox:`0 0 ${W} ${H}`,role:'img','aria-label':c.title},card);
  if(c.band){el('rect',{x:M.l,y:y(c.band[1]),width:W-M.l-M.r,height:y(c.band[0])-y(c.band[1]),fill:'var(--band)'},svg);
    const tl=el('text',{x:W-M.r-4,y:y(c.band[1])+12,'text-anchor':'end',class:'reflbl'},svg);tl.textContent=c.bandLabel}
  for(const v of nice(lo,hi)){el('line',{x1:M.l,x2:W-M.r,y1:y(v),y2:y(v),class:'gl'},svg);const t=el('text',{x:M.l-6,y:y(v)+4,'text-anchor':'end',class:'tick'},svg);t.textContent=v}
  for(let m=0;m<=tmax;m+=30){const t=el('text',{x:x(m),y:H-4,'text-anchor':'middle',class:'tick'},svg);t.textContent=m}
  if(c.ref!=null){el('line',{x1:M.l,x2:W-M.r,y1:y(c.ref),y2:y(c.ref),class:'ref'},svg);const t=el('text',{x:W-M.r-4,y:M.t+2,'text-anchor':'end',class:'reflbl'},svg);t.setAttribute('dy','0.7em');t.textContent=c.refLabel}
  el('path',{d:'M'+c.data.map(d=>x(d[0]).toFixed(1)+','+y(d[1]).toFixed(1)).join('L'),class:'line'},svg);
  const cross=el('line',{y1:M.t,y2:H-M.b,class:'cross',visibility:'hidden'},svg);
  const dot=el('circle',{r:5,class:'dot',visibility:'hidden'},svg);
  const tip=document.createElement('div');tip.className='tip';card.appendChild(tip);
  el('rect',{x:M.l,y:0,width:W-M.l-M.r,height:H,fill:'transparent'},svg);
  views.push({c,svg,x,y,cross,dot,tip,card});
}
function show(tm){for(const v of views){const d=v.c.data;let i=0,best=1e9;for(let k=0;k<d.length;k++){const e=Math.abs(d[k][0]-tm);if(e<best){best=e;i=k}}
  const [t,val]=d[i];const px=v.x(t);v.cross.setAttribute('x1',px);v.cross.setAttribute('x2',px);v.cross.setAttribute('visibility','visible');
  v.dot.setAttribute('cx',px);v.dot.setAttribute('cy',v.y(val));v.dot.setAttribute('visibility','visible');
  const r=v.svg.getBoundingClientRect(),cr=v.card.getBoundingClientRect(),sc=r.width/W;
  v.tip.style.display='block';v.tip.textContent=`${Math.floor(t)} min · ${val} ${v.c.unit}`;
  const left=r.left-cr.left+px*sc+10;v.tip.style.left=Math.min(left,cr.width-v.tip.offsetWidth-8)+'px';v.tip.style.top=(r.top-cr.top+v.y(val)*sc-30)+'px'}}
function hide(){for(const v of views){v.cross.setAttribute('visibility','hidden');v.dot.setAttribute('visibility','hidden');v.tip.style.display='none'}}
for(const v of views){v.svg.addEventListener('pointermove',e=>{const r=v.svg.getBoundingClientRect();const px=(e.clientX-r.left)*W/r.width;const tm=(px-M.l)/(W-M.l-M.r)*tmax;if(tm<0||tm>tmax)return hide();show(tm)});v.svg.addEventListener('pointerleave',hide)}
</script></body></html>"""
page = (page.replace('__META__', meta).replace('__TILES__', TILES).replace('__TABLE__', TABLE)
        .replace('__NPIDS__', str(len(rows))).replace('__DATA__', json.dumps(charts, ensure_ascii=False)))
open(out, 'w', encoding='utf-8').write(page)
print('wrote', out, len(page))
