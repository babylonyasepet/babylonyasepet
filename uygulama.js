'use strict';
if(window.top!==window.self){document.documentElement.hidden=true;throw new Error('Sayfa başka bir sitenin içinde açılamaz')}
const CFG=window.AYAR||{},SB_URL=String(CFG.supabaseUrl||'').replace(/\/+$/,''),SB_KEY=String(CFG.supabaseAnahtar||''),BUCKET='babylonya';
const configured=/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(SB_URL)&&/^(sb_publishable_|eyJ)/.test(SB_KEY);
let sb=null,version=null,draft=null,busy=0;
let S,cart=[],bk='',bkColor='',pay='havale',cust={name:'',phone:'',addr:'',note:''},fImgs=[],admin=false,dirty=false,editId=null,pick={};
const $=s=>document.querySelector(s),app=$('#app');
const text=(v,max=200)=>String(v??'').slice(0,max);
const num=v=>{const n=Number(v);return Number.isFinite(n)&&n>0?Math.min(Math.round(n),1000000):0};
const safeId=v=>/^[\w-]{1,40}$/.test(v)?v:'x'+Math.random().toString(36).slice(2,10);
const okImg=u=>typeof u==='string'&&(/^img\/[\w-]+\.(webp|jpg|png)$/.test(u)||/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+\/=]+$/.test(u)||(configured&&u.startsWith(SB_URL+'/storage/v1/object/public/'+BUCKET+'/')&&/^[\w\-.\/:]+$/.test(u)));
const list=v=>Array.isArray(v)?v:[];
const names=v=>[...new Set(list(v).map(x=>text(x,40).trim()).filter(Boolean))];
function normalize(){if(!S||typeof S!=='object'||!S.settings)throw new Error('Mağaza verisi okunamadı');const o=S.settings;
 S={settings:{ig:text(o.ig,40).replace(/[^\w.]/g,''),fullPrice:num(o.fullPrice),iban:text(o.iban||'TR57 0004 6002 1788 8000 1750 86',40),holder:text(o.holder||'Büşra Elmalı Çelik',80),codFee:o.codFee===0?0:num(o.codFee??100),shipFee:o.shipFee===0?0:num(o.shipFee??150),freeShip:num(o.freeShip??1000),wa:text(o.wa||'905531732552',20).replace(/\D/g,''),
  baskets:list(o.baskets).map(x=>({id:safeId(x.id),name:text(x.name,80),price:num(x.price),min:num(x.min),note:text(x.note),imgs:list(x.imgs).filter(okImg),colors:names(x.colors)}))},
 products:list(S.products).map(p=>({id:safeId(p.id),name:text(p.name,80),price:num(p.price),imgs:list(p.imgs||(p.img?[p.img]:[])).filter(okImg),colors:names(p.colors),sizes:list(p.sizes).map(z=>({s:text(z.s,30),n:Math.floor(Math.max(0,Number(z.n)||0))}))}))}}
function saveCart(){try{localStorage.setItem('bs_sepet',JSON.stringify({cart,bk,bkColor,pay}))}catch(e){}}
// kayıtlı sepeti güncel fiyat ve stokla yeniden doğrular (kişisel bilgi saklanmaz)
function checkCart(src){const out=[];for(const c of list(src)){const p=S.products.find(x=>x.id===c.id);if(!p||(p.colors.length&&!p.colors.includes(c.c)))continue;const used=out.filter(o=>o.id===p.id&&o.s===c.s).reduce((a,o)=>a+o.q,0),q=Math.min(Math.floor(num(c.q)),stockOf(p,c.s)-used);if(q>0)out.push({id:p.id,name:p.name,price:p.price,s:c.s,c:p.colors.length?c.c:'',q})}return out}
function loadCart(){try{const d=JSON.parse(localStorage.getItem('bs_sepet'));if(!d)return;cart=checkCart(d.cart);const B=S.settings.baskets.find(x=>x.id===d.bk);if(B){bk=B.id;bkColor=B.colors.includes(d.bkColor)?d.bkColor:''}if(d.pay==='kapida')pay='kapida'}catch(e){}}
const esc=t=>String(t??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const tl=n=>Number(n).toLocaleString('tr-TR')+' ₺';
const stockOf=(p,s)=>(p.sizes.find(x=>x.s===s)||{n:0}).n;
const inCart=(id,s)=>cart.filter(c=>c.id===id&&c.s===s).reduce((a,c)=>a+c.q,0);
function totals(){const t=totals0(),st=S.settings;t.ship=!t.B&&t.cnt>0&&t.cl<st.freeShip?st.shipFee:0;t.fee=t.ok&&pay==='kapida'?st.codFee:0;t.total+=t.ship+t.fee;return t}
function totals0(){const S0=S.settings,B=S0.baskets.find(x=>x.id===bk),cnt=cart.reduce((a,c)=>a+c.q,0),cl=cart.reduce((a,c)=>a+c.q*c.price,0);
 if(!B)return{B,cnt,cl,bp:0,need:0,full:false,ok:cnt>0,total:cl};
 const need=Math.max(0,B.min-cnt),full=need===0,bp=full?S0.fullPrice:B.price;
 return{B,cnt,cl,bp,need,full,ok:!(B.colors.length&&!bkColor),total:bp+cl}}
let cartOpen=false,view=null,filter='',sort='';
const prod=id=>S.products.find(x=>x.id===id);
const inStock=p=>p.sizes.some(z=>z.n>0);
function gal(key,imgs,em,alt,badge,open){const i=(pick[key]&&pick[key].i)||0,m=imgs[i]||imgs[0];return `<div class="ph">${badge?`<span class="badge">${badge}</span>`:''}${m?`<img src="${m}" alt="${esc(alt)}" loading="lazy">`:em}${open?`<button data-a="view" data-id="${open}" aria-label="${esc(alt)} ayrıntıları"></button>`:''}</div>`+(imgs.length>1?`<div class="th nowrap">${imgs.map((u,j)=>`<img src="${u}" alt="Fotoğraf ${j+1}" tabindex="0" loading="lazy" data-a="th" data-key="${key}" data-i="${j}" class="${j===(imgs[i]?i:0)?'on':''}">`).join('')}</div>`:'')}
function basketsHtml(){const full=S.settings.fullPrice;return S.settings.baskets.map(x=>{const on=bk===x.id;return `<article class="card ${on?'sel':''}">${gal('b_'+x.id,x.imgs,'🧺',x.name)}<h3>${esc(x.name)}</h3><div class="price">${tl(x.price)}</div><div class="small">${esc(x.note)}</div>${full<x.price?`<div class="deal">İçine en az ${x.min} ürün eklersen sepet ${tl(full)}</div>`:''}${x.colors.length?`<div class="small">Sepet rengi</div><div class="chips">${x.colors.map(c=>`<button class="chip ${on&&bkColor===c?'on':''}" aria-pressed="${on&&bkColor===c}" data-a="bcol" data-id="${x.id}" data-v="${esc(c)}">${esc(c)}</button>`).join('')}</div>`:''}<button class="b wide end ${on?'g':'p'}" data-a="bsel" data-id="${x.id}">${on?'Seçildi ✓ (kaldır)':'Bu sepeti seç'}</button></article>`}).join('')}
function choices(p){const k=pick[p.id]||{};return `${p.colors.length?`<div class="small">Renk</div><div class="chips">${p.colors.map(c=>`<button class="chip ${k.c===c||p.colors.length===1?'on':''}" data-a="col" data-id="${p.id}" data-v="${esc(c)}">${esc(c)}</button>`).join('')}</div>`:''}<div class="small">Beden</div><div class="chips">${p.sizes.map(z=>`<button class="chip ${k.s===z.s?'on':''}" ${z.n<=0?'disabled title="Tükendi"':''} data-a="siz" data-id="${p.id}" data-v="${esc(z.s)}">${esc(z.s)}</button>`).join('')||'-'}</div><button class="b wide end" data-a="add" data-id="${p.id}" ${inStock(p)?'':'disabled'}>${inStock(p)?'Sepete ekle':'Tükendi'}</button>`}
function productsHtml(){const sizes=[...new Set(S.products.flatMap(p=>p.sizes.filter(z=>z.n>0).map(z=>z.s)))].sort((a,b)=>parseInt(a)-parseInt(b));
 if(filter&&!sizes.includes(filter))filter='';
 const list=S.products.filter(p=>!filter||p.sizes.some(z=>z.s===filter&&z.n>0)).sort((a,b)=>(inStock(b)-inStock(a))||(sort==='asc'?a.price-b.price:sort==='desc'?b.price-a.price:0));
 return `<div class="head"><div><h2>Kıyafetler</h2></div>${S.products.length>1?`<select id="sort" aria-label="Sıralama" style="width:auto"><option value="">Önerilen sıra</option><option value="asc" ${sort==='asc'?'selected':''}>Fiyat: düşükten yükseğe</option><option value="desc" ${sort==='desc'?'selected':''}>Fiyat: yüksekten düşüğe</option></select>`:''}</div>
 ${sizes.length>1?`<div class="chips" style="margin-bottom:16px" aria-label="Bedene göre süz"><button class="chip ${filter?'':'on'}" data-a="flt" data-v="">Tüm bedenler</button>${sizes.map(s=>`<button class="chip ${filter===s?'on':''}" data-a="flt" data-v="${esc(s)}">${esc(s)}</button>`).join('')}</div>`:''}
 <div class="grid prod">${list.map(p=>`<article class="card">${gal(p.id,p.imgs,'👕',p.name,inStock(p)?'':'Tükendi',p.id)}<h3>${esc(p.name)}</h3><div class="price">${tl(p.price)}</div>${choices(p)}</article>`).join('')||'<p>Ürünler çok yakında! 🌈</p>'}</div>`}
function modalHtml(){const p=prod(view);if(!p)return'';return `<div class="veil" data-a="close"></div><div class="modal" role="dialog" aria-modal="true" aria-label="${esc(p.name)}"><div class="gal">${gal(p.id,p.imgs,'👕',p.name)}</div><div class="info"><div class="top"><h2>${esc(p.name)}</h2><button class="x" data-a="close" aria-label="Kapat">×</button></div><div class="price">${tl(p.price)}</div>${choices(p)}</div></div>`}
function drawerHtml(t){const st=S.settings;let h=`<div class="veil" data-a="close"></div><aside class="drawer" role="dialog" aria-modal="true" aria-label="Sepetim"><div class="dhead"><h2>Sepetim</h2><button class="x" data-a="close" aria-label="Kapat">×</button></div><div class="dbody">`;
 if(!cart.length&&!t.B)return h+`<div class="empty"><i>🧺</i><p>Sepetin henüz boş.</p><button class="b p" data-a="go" data-v="sepetler">Sepetlere bak</button> <button class="b" data-a="go" data-v="urunler">Kıyafetlere bak</button></div></div></aside>`;
 if(t.B){const B=t.B;h+=`<div class="item">${B.imgs[0]?`<img class="mini" src="${B.imgs[0]}" alt="">`:'<span class="mini">🧺</span>'}<div class="grow"><b>${esc(B.name)}</b><div class="small">${bkColor?esc(bkColor)+' · ':''}${tl(t.bp)}</div></div><button class="b o" data-a="bsel" data-id="${B.id}">Kaldır</button></div>`;
  if(B.colors.length&&!bkColor)h+=`<div class="tag">Sepet rengini seç:<div class="chips" style="margin-top:6px">${B.colors.map(c=>`<button class="chip" style="color:#06372c;border-color:#06372c" data-a="bcol" data-id="${B.id}" data-v="${esc(c)}">${esc(c)}</button>`).join('')}</div></div>`}
 cart.forEach((c,i)=>{const p=prod(c.id),m=p&&p.imgs[0];h+=`<div class="item">${m?`<img class="mini" src="${m}" alt="">`:'<span class="mini">👕</span>'}<div class="grow"><b>${esc(c.name)}</b><div class="small">${[c.c,c.s].filter(Boolean).map(esc).join(' · ')}</div><div>${tl(c.price*c.q)}</div></div><div class="qty"><button data-a="dec" data-i="${i}" aria-label="Azalt">−</button><span>${c.q}</span><button data-a="inc" data-i="${i}" aria-label="Artır">+</button></div></div>`});
 if(t.B)h+=`<div class="meter"><div class="slots">${Array.from({length:Math.min(t.B.min,12)},(_,i)=>`<i class="${i<t.cnt?'f':''}"></i>`).join('')}</div>${t.full?`🎉 ${t.B.min} ürün tamam! Sepet fiyatı ${tl(st.fullPrice)} oldu (kargo dahil).`:`${t.need} ürün daha eklersen ${esc(t.B.name)} ${tl(t.B.price)} yerine ${tl(st.fullPrice)} olur.<div style="margin-top:8px"><button class="b" data-a="go" data-v="urunler">Ürün ekle</button></div>`}</div>`;
 else h+=`<p><button class="b p" data-a="go" data-v="sepetler">Hediye sepeti ekle</button></p>`;
 h+=`<h3 class="sub">Teslimat bilgileri</h3><div class="f"><input data-c="name" aria-label="İsim soyisim" autocomplete="name" placeholder="İsim soyisim" value="${esc(cust.name)}"><input data-c="phone" type="tel" aria-label="Telefon" autocomplete="tel" placeholder="Telefon" value="${esc(cust.phone)}"><textarea data-c="addr" rows="3" aria-label="Adres" autocomplete="street-address" placeholder="Adres">${esc(cust.addr)}</textarea><textarea data-c="note" rows="2" aria-label="Not" placeholder="Not veya özel talebin (isimlik için bebeğin adı vb.)">${esc(cust.note)}</textarea></div>
 <h3 class="sub">Ödeme yöntemi</h3><div class="pay"><label class="${pay==='havale'?'on':''}"><input type="radio" name="pay" value="havale" ${pay==='havale'?'checked':''}> Havale / EFT</label><label class="${pay==='kapida'?'on':''}"><input type="radio" name="pay" value="kapida" ${pay==='kapida'?'checked':''}> Kapıda ödeme (+${tl(st.codFee)})</label></div>
 ${pay==='havale'?`<div class="tag">IBAN: <b>${esc(st.iban)}</b><br>${esc(st.holder)}<br><button class="b" data-a="ibn" style="margin-top:6px">IBAN’ı kopyala</button></div>`:''}
 <div class="row"><span>Kıyafetler</span><span>${tl(t.cl)}</span></div>${t.B?`<div class="row"><span>${esc(t.B.name)}${t.full?' (dolu sepet fiyatı)':''}</span><span>${tl(t.bp)}</span></div>`:''}${t.cnt||t.B?`<div class="row"><span>Kargo</span><span>${t.ship?tl(t.ship):'Ücretsiz'}</span></div>`:''}${t.ship?`<div class="tag">${tl(st.freeShip-t.cl)} daha ürün eklersen kargo ücretsiz.</div>`:''}${t.fee?`<div class="row"><span>Kapıda ödeme farkı</span><span>${tl(t.fee)}</span></div>`:''}<div class="row tot"><span>Toplam</span><span>${tl(t.total)}</span></div>
 <button class="b p big wide" id="order" ${t.ok?'':'disabled'}>Siparişi oluştur</button><div id="ordOut"></div>`;
 return h+'</div></aside>'}
function thHtml(){return fImgs.map((u,j)=>`<span><img src="${u}"><button class="b r" data-a="rmimg" data-i="${j}">×</button></span>`).join('')}
function shrink(file){return new Promise((res,rej)=>{if(!/^image\//.test(file.type))return rej(new Error('Yalnızca resim dosyası seç'));const url=URL.createObjectURL(file),i=new Image(),done=()=>URL.revokeObjectURL(url);i.onerror=()=>{done();rej(new Error('Resim açılamadı (JPG veya PNG dene)'))};i.onload=()=>{const k=Math.min(1,1200/Math.max(i.width,i.height)),c=document.createElement('canvas');c.width=Math.round(i.width*k);c.height=Math.round(i.height*k);const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(i,0,0,c.width,c.height);done();c.toBlob(b=>b?res(b):rej(new Error('Resim işlenemedi')),'image/jpeg',.82)};i.src=url})}
async function store(blob){const path=crypto.randomUUID()+'.jpg';const{error}=await sb.storage.from(BUCKET).upload(path,blob,{contentType:'image/jpeg',cacheControl:'31536000'});if(error)throw error;return sb.storage.from(BUCKET).getPublicUrl(path).data.publicUrl}
async function up(file){busy++;try{return await store(await shrink(file))}finally{busy--}}
function toast(m){const e=document.getElementById('toast');e.textContent=m;e.style.display='block';clearTimeout(window._t);window._t=setTimeout(()=>e.style.display='none',3500)}
function render(){
 const f=document.activeElement,sel=f&&app.contains(f)?(f.id?'#'+CSS.escape(f.id):['a','id','v','i','c','key','s','b','k'].filter(k=>f.dataset[k]!==undefined).map(k=>`[data-${k}="${CSS.escape(f.dataset[k])}"]`).join('')+(f.name?`[name="${f.name}"][value="${f.value}"]`:'')):'';
 const st=S.settings,t=totals(),keep=s=>{const e=$(s);return e?e.scrollTop:0},dy=keep('.dbody'),my=keep('.modal');
 const strips=[...document.querySelectorAll('.th.nowrap')].map(e=>e.scrollLeft);
 const shots=st.baskets.slice().reverse().map(x=>x.imgs[0]).filter(Boolean).slice(0,3);
 const mins=st.baskets.map(x=>x.min);
 let h=`<div class="hero"><div class="wrap"><div><h1>Minik hoş geldinler için hediye sepetleri</h1><p>Sepetini ve rengini seç, içine bebek kıyafetleri ekle. Siparişini WhatsApp ya da Instagram’dan gönder.</p><div class="acts"><a class="b g big" href="#sepetler">Sepetini seç</a><a class="b o big" href="#urunler">Kıyafetlere bak</a></div></div>${shots.length===3?`<div class="shots">${shots.map(u=>`<div><img src="${u}" alt="Babylonya hediye sepeti" width="700" height="700" fetchpriority="high"></div>`).join('')}</div>`:''}</div></div>
 <main class="wrap"><div class="perks"><div><i>🎀</i><div><b>İsimlik dahil</b><span>Tüm sepet siparişlerinde bilgisini notta yaz</span></div></div><div><i>📦</i><div><b>${tl(st.freeShip)} ve üzeri kargo ücretsiz</b><span>Sepetlerde kargo her zaman dahil</span></div></div><div><i>💳</i><div><b>İki ödeme seçeneği</b><span>Havale / EFT veya kapıda ödeme (+${tl(st.codFee)})</span></div></div></div>
 <section id="sepetler"><div class="head"><div><h2>Sepetler</h2><p>Boyunu ve rengini seç.</p></div></div><div class="grid">${basketsHtml()}</div></section>
 <section id="urunler">${productsHtml()}</section>
 <section id="nasil"><div class="head"><h2>Nasıl sipariş verilir</h2></div><ol class="steps"><li><b>Sepetini ve kıyafetleri seç</b><p>Beden ve renk seçip sepete ekle. Kıyafetleri sepetsiz de alabilirsin.</p></li><li><b>Bilgilerini yaz</b><p>Teslimat bilgilerini ve ödeme yöntemini gir.</p></li><li><b>Mesajını gönder</b><p>Hazırlanan sipariş mesajını WhatsApp ya da Instagram’dan bize ilet.</p></li></ol></section>
 <section id="sorular"><div class="head"><h2>Sık sorulanlar</h2></div>
 <details><summary>Sepet fiyatı ne zaman ${tl(st.fullPrice)} olur?</summary><p>${st.baskets.map(x=>`${esc(x.name)}: en az ${x.min} ürün`).join('. ')}. Kıyafet ücretleri ayrıca eklenir.</p></details>
 <details><summary>Nasıl ödeme yapabilirim?</summary><p>Havale / EFT ile ya da kapıda ödeme ile. Kapıda ödemede ${tl(st.codFee)} fark eklenir.</p></details>
 <details><summary>Kargo ücreti ne kadar?</summary><p>Sepet siparişlerinde kargo dahildir. Sepetsiz alışverişte ${tl(st.freeShip)} altındaki siparişlerde ${tl(st.shipFee)} kargo ücreti eklenir, ${tl(st.freeShip)} ve üzerinde kargo ücretsizdir.</p></details>
 <details><summary>Özel bir isteğim varsa?</summary><p>Sipariş notuna yazabilir ya da WhatsApp’tan bize sorabilirsin.</p></details></section>
 ${admin?adminHtml():''}</main>
 <footer><div class="wrap"><div><b>Babylonya Sepet</b><div>Bebekler için kıyafet &amp; hediye sepetleri 🍼</div></div><div class="acts"><a class="b" href="https://wa.me/${esc(st.wa)}" target="_blank" rel="noopener">WhatsApp</a><a class="b p" href="https://instagram.com/${esc(st.ig)}" target="_blank" rel="noopener">Instagram</a></div></div></footer>
 <button class="b g big fab" data-a="open">🧺 ${t.cnt+(t.B?1:0)?`Sepetim (${t.cnt+(t.B?1:0)}) ${tl(t.total)}`:'Sepetim'}</button>${view?modalHtml():''}${cartOpen?drawerHtml(t):''}`;
 app.innerHTML=h;
 document.body.classList.toggle('lock',cartOpen||!!view);document.body.classList.toggle('adm-on',admin);
 if($('.dbody'))$('.dbody').scrollTop=dy;if($('.modal'))$('.modal').scrollTop=my;
 document.querySelectorAll('.th.nowrap').forEach((e,i)=>e.scrollLeft=strips[i]||0);
 const over=cartOpen||!!view;for(const e of [$('header'),...app.children])e.inert=over&&!e.matches('.veil,.drawer,.modal');
 if(sel){const e=app.querySelector(sel);if(e)e.focus({preventScroll:true})}
 saveCart();
 $('#bar').style.display=admin?'block':'none';$('#waTop').href='https://wa.me/'+st.wa;$('#dirty').textContent=dirty?'• yayınlanmamış değişiklik var':'';
}
function adminHtml(){const st=S.settings,p0=S.products.find(p=>p.id===editId)||{name:'',price:'',colors:[],sizes:[]},d=draft||{fn:p0.name,fp:p0.price,fc:p0.colors.join(', '),fs:p0.sizes.map(z=>z.s+':'+z.n).join(', ')};
 return`<h2>⚙️ Yönetim</h2><div class="panel adm"><b>Instagram ve sepetler</b><label>Instagram kullanıcı adı</label><input data-s="ig" value="${esc(st.ig)}"><label>Dolu sepet fiyatı (₺, kargo dahil)</label><input type="number" data-s="fullPrice" value="${st.fullPrice}"><label>IBAN</label><input data-s="iban" value="${esc(st.iban)}"><label>Hesap sahibi</label><input data-s="holder" value="${esc(st.holder)}"><label>Kapıda ödeme farkı (₺)</label><input type="number" data-s="codFee" value="${st.codFee}"><label>Kargo ücreti (₺)</label><input type="number" data-s="shipFee" value="${st.shipFee}"><label>Ücretsiz kargo alt sınırı (₺)</label><input type="number" data-s="freeShip" value="${st.freeShip}"><label>WhatsApp numarası (905xxxxxxxxx)</label><input data-s="wa" value="${esc(st.wa)}">
 ${st.baskets.map((x,i)=>`<div class="two" style="border-top:1px dashed var(--line);margin-top:8px"><div><label>Sepet adı</label><input data-b="${i}" data-k="name" value="${esc(x.name)}"></div><div><label>Boş sepet fiyatı (₺)</label><input type="number" data-b="${i}" data-k="price" value="${x.price}"></div><div><label>Dolu sayılması için ürün</label><input type="number" data-b="${i}" data-k="min" value="${x.min}"></div><div><label>Not</label><input data-b="${i}" data-k="note" value="${esc(x.note)}"></div><div><label>Sepet renkleri (virgülle)</label><input data-b="${i}" data-k="colors" value="${esc((x.colors||[]).join(', '))}"></div><div><label>Sepet fotoğrafları</label><input type="file" accept="image/*" multiple data-bi="${i}"></div><div class="th" style="grid-column:1/-1">${(x.imgs||[]).map((u,j)=>`<span><img src="${u}"><button class="b r" data-a="rmb" data-i="${i}" data-j="${j}">×</button></span>`).join('')}</div></div>`).join('')}</div>
 <div class="panel adm" id="pform" style="margin-top:12px"><b>${editId?'Ürünü düzenle':'Yeni ürün ekle'}</b>
 <label>Ürün adı</label><input id="fn" value="${esc(d.fn)}"><label>Fiyat (₺)</label><input id="fp" type="number" value="${esc(d.fp)}">
 <label>Renkler (virgülle: Pembe, Mavi)</label><input id="fc" value="${esc(d.fc)}">
 <label>Bedenler ve stok (virgülle: 0-3 ay:5, 3-6 ay:2)</label><input id="fs" value="${esc(d.fs)}">
 <label>Fotoğraflar (birden fazla seçebilirsin)</label><input id="fi" type="file" accept="image/*" multiple><div class="th" id="fth" style="margin-top:6px">${thHtml()}</div>
 <div style="margin-top:10px;display:flex;gap:8px"><button class="b g" data-a="save">${editId?'Güncelle':'Ürünü ekle'}</button>${editId?'<button class="b" data-a="cancel">Vazgeç</button>':''}</div></div>
 <div class="panel adm" style="margin-top:12px"><b>Ürün listesi / stok</b>${S.products.map(p=>`<div class="row"><div><b>${esc(p.name)}</b> ${tl(p.price)}<div class="small">${p.sizes.map(z=>esc(z.s)+': '+z.n).join(' · ')}</div></div><div><button class="b" data-a="edit" data-id="${p.id}">Düzenle</button> <button class="b r" data-a="del" data-id="${p.id}">Sil</button></div></div>`).join('')||'<p class="small">Ürün yok.</p>'}</div>`}
function setDirty(){dirty=true;$('#dirty').textContent='• yayınlanmamış değişiklik var'}
app.addEventListener('click',async ev=>{const b=ev.target.closest('[data-a]');if(!b)return;const a=b.dataset.a,id=b.dataset.id,p=S.products.find(x=>x.id===id);
 if(a==='open'){cartOpen=true;view=null;render();$('.drawer .x').focus();return}
 if(a==='close'){cartOpen=false;view=null;render();return}
 if(a==='go'){cartOpen=false;view=null;render();document.getElementById(b.dataset.v).scrollIntoView();return}
 if(a==='view'){view=id;render();$('.modal .x').focus();return}
 if(a==='flt'){filter=b.dataset.v;render();return}
 if(a==='ibn'){try{await navigator.clipboard.writeText(S.settings.iban)}catch(e){}toast('IBAN kopyalandı');return}
 if(a==='th'){pick[b.dataset.key]=pick[b.dataset.key]||{};pick[b.dataset.key].i=+b.dataset.i;render();return}
 if(a==='bsel'){if(bk===id){bk='';bkColor=''}else{bk=id;bkColor='';if(S.settings.baskets.find(y=>y.id===id).colors.length)toast('Sepet rengini seç')}render();return}
 if(a==='bcol'){bk=id;bkColor=b.dataset.v;render();return}
 if(a==='rmimg'){fImgs.splice(+b.dataset.i,1);$('#fth').innerHTML=thHtml();return}
 if(a==='rmb'){S.settings.baskets[+b.dataset.i].imgs.splice(+b.dataset.j,1);setDirty();render();return}
 if(a==='col'||a==='siz'){pick[id]=pick[id]||{};pick[id][a==='col'?'c':'s']=b.dataset.v;render();return}
 if(a==='add'){const k={...pick[id]};if(p.colors.length===1)k.c=p.colors[0];if(!k.c&&p.colors.length){toast('Lütfen renk seç');return}if(!k.s){toast('Lütfen beden seç');return}
  if(inCart(id,k.s)>=stockOf(p,k.s)){toast('Bu bedenden stokta yeterli yok');return}
  const f=cart.find(c=>c.id===id&&c.s===k.s&&c.c===(k.c||''));f?f.q++:cart.push({id,name:p.name,price:p.price,s:k.s,c:k.c||'',q:1});view=null;render();toast('Sepete eklendi ✓');return}
 if(a==='inc'){const c=cart[b.dataset.i],pp=S.products.find(x=>x.id===c.id);if(pp&&inCart(c.id,c.s)<stockOf(pp,c.s))c.q++;render();return}
 if(a==='dec'){const c=cart[b.dataset.i];if(--c.q<=0)cart.splice(b.dataset.i,1);render();return}
 if(a==='edit'){editId=id;draft=null;fImgs=(p.imgs||[]).slice();render();$('#pform').scrollIntoView();return}
 if(a==='cancel'){editId=null;draft=null;fImgs=[];render();return}
 if(a==='del'){if(!b.dataset.sure){b.dataset.sure='1';b.textContent='Emin misin?';return}S.products=S.products.filter(x=>x.id!==id);cart=cart.filter(c=>c.id!==id);setDirty();render();toast('Silindi. Yayınla butonuna basmayı unutma.');return}
 if(a==='save'){if(busy){toast('Resimler yükleniyor, biraz bekle');return}const n=$('#fn').value.trim(),pr=+$('#fp').value;if(!n||!(pr>0)){toast('Ad ve sıfırdan büyük fiyat gerekli');return}
  const parts=$('#fs').value.split(',').map(x=>x.trim()).filter(Boolean),found=parts.map(x=>x.match(/^([^:;]+?)\s*[:;]\s*(\d+)$/)),bad=found.findIndex(m=>!m);
  if(!parts.length||bad>=0){toast('Beden ve stok şöyle yazılmalı: 0-3:2, 3-6:1'+(bad>=0?' (hatalı: '+parts[bad]+')':''));return}
  const sizes=found.map(m=>({s:m[1].trim(),n:+m[2]}));if(new Set(sizes.map(z=>z.s)).size<sizes.length){toast('Aynı beden iki kez yazılmış');return}
  const o=S.products.find(x=>x.id===editId)||{id:'p'+Date.now()};
  Object.assign(o,{imgs:fImgs.slice(),name:n,price:pr,colors:$('#fc').value.split(',').map(x=>x.trim()).filter(Boolean),sizes});
  if(!editId)S.products.push(o);draft=null;editId=null;fImgs=[];cart=checkCart(cart);setDirty();render();return}
});
document.addEventListener('keydown',ev=>{if(ev.key==='Escape'&&(cartOpen||view)){cartOpen=false;view=null;render()}if(ev.key==='Enter'&&ev.target.dataset.a==='th')ev.target.click()});
app.addEventListener('input',ev=>{const k=ev.target.dataset.c;if(k)cust[k]=ev.target.value;if(['fn','fp','fc','fs'].includes(ev.target.id))draft={fn:$('#fn').value,fp:$('#fp').value,fc:$('#fc').value,fs:$('#fs').value}});
app.addEventListener('change',ev=>{const t=ev.target;
 if(t.id==='sort'){sort=t.value;render()}if(t.name==='pay'){pay=t.value;render()}if(t.id==='fi'){const fs=[...t.files];t.value='';(async()=>{try{for(const f of fs)fImgs.push(await up(f));$('#fth').innerHTML=thHtml();toast('Resimler eklendi. Şimdi Ürünü ekle/Güncelle butonuna bas')}catch(e){toast('Resim yüklenemedi: '+e.message)}})()}
 if(t.dataset.bi!==undefined){const x=S.settings.baskets[t.dataset.bi],fs=[...t.files];(async()=>{try{for(const f of fs)x.imgs.push(await up(f));setDirty();render();toast('Resimler eklendi')}catch(e){toast('Resim yüklenemedi: '+e.message)}})()}if(t.dataset.b!==undefined){const x=S.settings.baskets[t.dataset.b],k=t.dataset.k;if(t.type==='number'&&(t.value===''||+t.value<0)){toast('Geçerli bir sayı gir');render();return}x[k]=k==='colors'?t.value.split(',').map(s=>s.trim()).filter(Boolean):(t.type==='number'?+t.value:t.value.trim());setDirty();render()}
 if(t.dataset.s){const k=t.dataset.s;if(t.type==='number'&&(t.value===''||+t.value<0)){toast('Geçerli bir sayı gir');render();return}S.settings[k]=t.type==='number'?+t.value:k==='wa'?t.value.replace(/\D/g,''):k==='ig'?t.value.replace(/[^\w.]/g,''):t.value.trim();setDirty();render()}});
app.addEventListener('click',ev=>{if(ev.target.id!=='order')return;const t=totals(),st=S.settings;
 if(!t.ok)return;if(!cust.name.trim()||!cust.phone.trim()||!cust.addr.trim()){toast('Lütfen isim soyisim, telefon ve adres bilgilerini doldur');return}if(!/^\d{10,13}$/.test(cust.phone.replace(/[\s()+-]/g,''))){toast('Telefon numarasını kontrol et (örnek: 05xx xxx xx xx)');return}let m='Merhaba, sipariş vermek istiyorum:\n'+(t.B?`Sepet: ${t.B.name}${bkColor?' - '+bkColor:''}${t.full?' (dolu sepet)':''}\n`:'')+cart.map(c=>`• ${c.name} - ${c.c} - ${c.s} x${c.q}`).join('\n')+`\n\nAd soyad: ${cust.name}\nTelefon: ${cust.phone}\nAdres: ${cust.addr}`+(cust.note.trim()?`\nNot: ${cust.note}`:'')+`\nKargo: ${t.ship?tl(t.ship):'Ücretsiz'}\nÖdeme: ${pay==='kapida'?'Kapıda ödeme (+'+tl(t.fee)+')':'Havale/EFT'}\nToplam: ${tl(t.total)}`;
 $('#ordOut').innerHTML=`<textarea id="ot" rows="7" readonly>${esc(m)}</textarea><p class="small">Mesajını WhatsApp’tan gönder ya da kopyalayıp Instagram’dan ilet 💌</p><button class="b g" id="cp">Kopyala</button> <div class="order-acts"><a class="b g" href="https://wa.me/${esc(st.wa)}?text=${encodeURIComponent(m)}" target="_blank" rel="noopener">WhatsApp’tan gönder</a><a class="b p" href="https://ig.me/m/${esc(st.ig)}" target="_blank" rel="noopener">Instagram’ı aç</a></div>`;
 $('#ordOut').scrollIntoView({block:'nearest'});
 $('#cp').onclick=async()=>{const o=$('#ot');o.select();try{await navigator.clipboard.writeText(o.value)}catch(e){document.execCommand('copy')}$('#cp').textContent='Kopyalandı ✓'}});
$('#pubBtn').onclick=async()=>{if(busy){toast('Resimler yükleniyor, biraz bekle');return}const btn=$('#pubBtn');btn.disabled=true;
 try{for(const x of [...S.settings.baskets,...S.products])for(let i=0;i<x.imgs.length;i++)if(x.imgs[i].startsWith('data:')){toast('Fotoğraflar taşınıyor…');x.imgs[i]=await store(await(await fetch(x.imgs[i])).blob())}
  const now=new Date().toISOString();let q;
  if(version)q=sb.from('site').update({data:S,updated_at:now}).eq('id',1).eq('updated_at',version);else q=sb.from('site').insert({id:1,data:S,updated_at:now});
  const{data,error}=await q.select('updated_at');if(error)throw error;
  if(!data.length)throw new Error('Site başka bir yerden güncellenmiş ya da yetkin yok. Sayfayı yenile.');
  version=data[0].updated_at;dirty=false;render();toast('Yayınlandı ✓')}
 catch(e){toast('Yayınlanamadı: '+e.message)}finally{btn.disabled=false}};
$('#outBtn').onclick=async()=>{await sb.auth.signOut();location.hash='';location.reload()};
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}});
function showLogin(){const box=$('#login');if(location.hash!=='#yonetici'||admin||!sb){box.innerHTML='';return}
 box.innerHTML='<form class="panel adm" style="max-width:360px;margin:10px auto"><b>Yönetici girişi</b><label for="le">E-posta</label><input id="le" name="email" type="email" required autocomplete="username"><label for="lp">Şifre</label><input id="lp" name="password" type="password" required autocomplete="current-password"><button class="b g" style="margin-top:10px;width:100%">Giriş yap</button></form>';
 box.scrollIntoView();
 box.firstChild.onsubmit=async ev=>{ev.preventDefault();const btn=ev.target.querySelector('button'),f=new FormData(ev.target);btn.disabled=true;
  try{const{error}=await sb.auth.signInWithPassword({email:f.get('email'),password:f.get('password')});if(error){toast('Giriş yapılamadı: e-posta veya şifre hatalı olabilir');return}await checkAdmin();if(!admin){await sb.auth.signOut();toast('Bu hesabın yönetici yetkisi yok')}}
  catch(e){toast('Bağlantı hatası, tekrar dene')}finally{btn.disabled=false}}}
async function checkAdmin(){const{data:{session}}=await sb.auth.getSession();if(!session)return;const{data,error}=await sb.rpc('is_admin');if(!error&&data===true){admin=true;render();showLogin()}}
async function fetchStore(){const r=await fetch(SB_URL+'/rest/v1/site?id=eq.1&select=data,updated_at',{headers:{apikey:SB_KEY},cache:'no-store',signal:AbortSignal.timeout(12000)});if(!r.ok)throw new Error('Sunucu hatası '+r.status);return(await r.json())[0]}
let sbLoading=null;
function loadSb(){return sbLoading=sbLoading||new Promise((res,rej)=>{const s=document.createElement('script');s.src='vendor/supabase.js';s.onload=()=>{sb=window.supabase.createClient(SB_URL,SB_KEY);res()};s.onerror=()=>{sbLoading=null;rej(new Error('Yönetici modülü yüklenemedi'))};document.head.appendChild(s)})}
const hasSession=()=>{try{return Object.keys(localStorage).some(k=>/^sb-.*-auth-token$/.test(k))}catch(e){return false}};
async function adminStart(){if(!configured){if(location.hash==='#yonetici')toast('Yönetici girişi için ayar.js dosyası doldurulmalı');return}if(location.hash!=='#yonetici'&&!hasSession())return;
 try{await loadSb();showLogin();await checkAdmin()}catch(e){toast(e.message)}}
async function start(){
 try{if(configured){const row=await fetchStore();if(row){S=row.data;version=row.updated_at}}
  if(!S){const r=await fetch('baslangic.json',{cache:'no-cache'});if(!r.ok)throw new Error('baslangic.json bulunamadı');S=await r.json()}
  normalize();loadCart();render();
  if(location.hash.length>1&&location.hash!=='#yonetici'){const e=document.getElementById(location.hash.slice(1));if(e)e.scrollIntoView()}
  window.addEventListener('hashchange',adminStart);adminStart()}
 catch(e){console.error(e);app.innerHTML='<div style="padding:30px;text-align:center"><p>Mağaza şu an yüklenemedi. İnternet bağlantını kontrol edip tekrar dene.</p><button class="b g" id="retry">Tekrar dene</button></div>';$('#retry').onclick=()=>location.reload()}}
start();
