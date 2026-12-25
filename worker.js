
// AI商店 Cloudflare Workers 单文件版
// 部署: wrangler deploy ; 后台密码: wrangler secret put ADMIN_PASSWORD
// 持久化: 绑定 KV 命名空间为 DB 后数据存 KV(JSON键 "db")，未绑定则内存（重启/回收后重置）
const HTML = "<!doctype html><html lang=\"zh\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>AI商店</title>\n<style>body{font-family:system-ui;margin:0;background:#0f1115;color:#eee}header{padding:16px;background:#171b22;position:sticky;top:0}h1{margin:0;font-size:22px}.sub{color:#9aa;font-size:13px}nav{display:flex;gap:8px;overflow:auto;padding:10px 16px}button{background:#232833;color:#eee;border:1px solid #333;border-radius:20px;padding:7px 14px;cursor:pointer}button.on{background:#f5c518;color:#111}.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:12px;padding:16px}.card{background:#171b22;border:1px solid #262c38;border-radius:14px;padding:14px}.price{color:#f5c518;font-size:20px;font-weight:700}.buy{background:#f5c518;color:#111;width:100%;margin-top:10px;border-radius:10px;padding:10px;font-weight:700}input,select{width:100%;padding:10px;margin:6px 0;border-radius:8px;border:1px solid #333;background:#0f1115;color:#eee;box-sizing:border-box}.modal{position:fixed;inset:0;background:#000a;display:none;align-items:center;justify-content:center}.box{background:#171b22;padding:20px;border-radius:16px;width:min(440px,92vw);max-height:90vh;overflow:auto}.qr{width:220px;height:220px;object-fit:contain;background:#fff;border-radius:10px;display:block;margin:10px auto}section{padding:16px}table{width:100%;font-size:13px}td,th{padding:6px;border-bottom:1px solid #262c38;text-align:left}</style></head>\n<body><header><h1>🤖 AI商店</h1><div class=\"sub\">AI账号与虚拟产品 · 自动发货 · 客服 <span id=\"svc\"></span> <a href=\"https://qm.qq.com/q/mIdN1RlSyA\" target=\"_blank\" style=\"color:#12b7f5;text-decoration:none;font-weight:700\">🐧QQ联系</a> <a href=\"https://t.me/TL8188\" target=\"_blank\" style=\"color:#229ed9;text-decoration:none;font-weight:700\">✈️TG联系</a> <span style=\"color:#26a17b;font-weight:700\">💵支持USDT</span></div>\n<div style=\"margin-top:10px\"><button onclick=\"show('shop')\">商店</button> <button onclick=\"show('account')\">我的账户</button> <button onclick=\"show('query')\">查订单</button> <button onclick=\"show('admin')\">后台</button> <span id=\"who\"></span></div></header>\n<div id=\"shop\"><nav id=\"cats\"></nav><div class=\"grid\" id=\"grid\"></div></div>\n<section id=\"account\" style=\"display:none\"></section>\n<section id=\"query\" style=\"display:none\"><h3>查订单</h3><input id=\"qid\" placeholder=\"订单号\"><input id=\"qcode\" placeholder=\"查询码\"><button class=\"buy\" onclick=\"queryOrder()\">查询</button><pre id=\"qres\"></pre></section>\n<section id=\"admin\" style=\"display:none\"></section>\n<div class=\"modal\" id=\"modal\"><div class=\"box\" id=\"mbox\"></div></div>\n<script>\nlet shop,cat='全部',token=localStorage.token||'',me=null;\nconst $=id=>document.getElementById(id);\nasync function api(p,m='GET',b,h={}){const r=await fetch(p,{method:m,headers:{'Content-Type':'application/json',Authorization:'Bearer '+token,...h},body:b?JSON.stringify(b):undefined});const j=await r.json();if(!r.ok)throw j.error||'失败';return j}\nfunction show(s){['shop','account','query','admin'].forEach(x=>$(x).style.display=x===s?'block':'none');if(s==='account')renderAccount();if(s==='admin')renderAdmin()}\nasync function load(){shop=await api('/api/shop');$('svc').textContent=shop.settings.service;const cats=['全部',...new Set(shop.products.map(p=>p.cat))];\n $('cats').innerHTML=cats.map(c=>`<button class=\"${c===cat?'on':''}\" onclick=\"cat='${c}';load()\">${c}</button>`).join('');\n $('grid').innerHTML=shop.products.filter(p=>cat==='全部'||p.cat===cat).map(p=>`<div class=\"card\"><div class=\"sub\">${p.cat} · 库存${p.stock}</div><h3>${p.name}</h3><div class=\"sub\">${p.desc}</div><div class=\"price\">¥${p.price}</div><button class=\"buy\" onclick=\"buy(${p.id})\">购买</button></div>`).join('');\n if(token){try{me=(await api('/api/me')).member;$('who').textContent=me.username+' 余额¥'+me.balance}catch{token='';localStorage.token=''}}}\nfunction modal(h){$('mbox').innerHTML=h;$('modal').style.display='flex'}\nfunction closeM(){$('modal').style.display='none';load()}\nfunction buy(id){const p=shop.products.find(x=>x.id===id);modal(`<h3>${p.name}</h3><div class=\"price\">¥${p.price}</div>\n <input id=\"contact\" placeholder=\"联系方式（游客必填）\"><input id=\"promo\" placeholder=\"推广码（选填）\">\n <select id=\"pay\"><option value=\"wechat\">微信支付</option><option value=\"alipay\">支付宝</option><option value=\"balance\">钱包余额</option><option value=\"usdt\">USDT (TRC20)</option></select>\n <button class=\"buy\" onclick=\"doBuy(${id})\">提交订单</button><button onclick=\"closeM()\">取消</button>`)}\nasync function doBuy(id){try{const pay=$('pay').value;const {order}=await api('/api/order','POST',{productId:id,pay,contact:$('contact').value,promo:$('promo').value});payView(order,pay)}catch(e){alert(e)}}\nfunction payView(o,pay){const qr=pay==='wechat'?shop.settings.wechatQr:pay==='alipay'?shop.settings.alipayQr:'';\n const acc=pay==='wechat'?shop.settings.wechatAccount:shop.settings.alipayAccount;\n modal(`<h3>订单 ${o.id}</h3><p>应付 ¥${o.amount} · 查询码 <b>${o.queryCode}</b>（保存好）</p>\n ${pay==='usdt'?'<p>USDT TRC20 地址：<br><b>TX6WzHruCTFdK8zMxVe7T9WCQnq9YL4gW1</b><br>按实时汇率付等值USDT，付完联系客服</p>':pay==='balance'?'<p>余额已扣，等待发货，凭订单号+查询码查卡密。</p>':qr?`<img class=\"qr\" src=\"${qr}\"><p>扫码付款，备注订单号 ${o.id}</p>${acc?'<p>'+acc+'</p>':''}`:'<p>收款码还没上传，找客服确认付款 '+shop.settings.service+'</p>'}\n <button class=\"buy\" onclick=\"closeM()\">完成</button>`)}\nasync function queryOrder(){try{const {order}=await api('/api/query','POST',{id:$('qid').value,code:$('qcode').value});$('qres').textContent=JSON.stringify(order,null,2)}catch(e){alert(e)}}\nasync function renderAccount(){if(!me){$('account').innerHTML=`<h3>登录 / 注册</h3><input id=\"u\" placeholder=\"用户名\"><input id=\"pw\" type=\"password\" placeholder=\"密码\"><input id=\"inv\" placeholder=\"邀请/推广码（选填）\">\n <button class=\"buy\" onclick=\"auth('/api/login')\">登录</button><button class=\"buy\" onclick=\"auth('/api/register')\">注册（送1次额度）</button>`;return}\n const {orders}=await api('/api/me');\n $('account').innerHTML=`<h3>${me.username}</h3><p>钱包余额 ¥${me.balance} · 额度 ${me.quota}次 · 佣金 ¥${me.commission}</p>\n <p>我的推广码 <b>${me.promo}</b>（拉1人+3次，佣金25%）</p>\n <button onclick=\"logout()\">退出</button>\n <h4>钱包充值（只购店内，不退款）</h4>${[5,10,20,50].map(a=>`<button onclick=\"recharge(${a})\">¥${a}</button>`).join(' ')}\n <h4>我的订单</h4><table>${orders.map(o=>`<tr><td>${o.id}</td><td>${o.productName||'充值'}</td><td>¥${o.amount}</td><td>${o.status}</td><td>${o.card||''}</td></tr>`).join('')}</table>`}\nasync function auth(p){try{const r=await api(p,'POST',{username:$('u').value,password:$('pw').value,invite:$('inv').value});token=r.token;localStorage.token=token;me=r.member;load();renderAccount()}catch(e){alert(e)}}\nfunction logout(){token='';me=null;localStorage.token='';load();renderAccount()}\nasync function recharge(a){const pay=prompt('付款方式 wechat/alipay','wechat');try{const {order}=await api('/api/recharge','POST',{amount:a,pay});payView(order,pay)}catch(e){alert(e)}}\nasync function renderAdmin(){const pw=sessionStorage.admin||prompt('后台密码');if(!pw)return;sessionStorage.admin=pw;\n try{const d=await api('/api/admin/data','GET',null,{'x-admin':pw});window._admin=d;\n $('admin').innerHTML=`<h3>后台</h3><p>订单${d.stats.orders} 会员${d.stats.members} 已收款¥${d.stats.sales}</p>\n <h4>收款码上传</h4>微信<input type=\"file\" accept=\"image/*\" onchange=\"upQr(this,'wechatQr')\">支付宝<input type=\"file\" accept=\"image/*\" onchange=\"upQr(this,'alipayQr')\">\n <input id=\"svcIn\" placeholder=\"客服\" value=\"${d.settings.service}\"><button onclick=\"saveSettings()\">保存客服</button>\n <h4>订单</h4><table>${d.orders.map(o=>`<tr><td>${o.id}</td><td>${o.username}</td><td>${o.productName||'充值'}</td><td>¥${o.amount}</td><td>${o.pay}</td><td>${o.status}</td><td><button onclick=\"ship('${o.id}')\">确认到账/发货</button></td></tr>`).join('')}</table>\n <h4>会员</h4><table>${d.members.map(m=>`<tr><td>${m.username}</td><td>余额<input id=\"bal-${m.id}\" value=\"${m.balance}\" style=\"width:80px\"></td><td>额度<input id=\"quo-${m.id}\" value=\"${m.quota}\" style=\"width:60px\"></td><td><button onclick=\"saveMember('${m.id}')\">保存</button></td></tr>`).join('')}</table>\n <h4>商品改价/库存</h4><table>${d.products.map(p=>`<tr><td>${p.name}</td><td><input id=\"pr-${p.id}\" value=\"${p.price}\" style=\"width:80px\"></td><td><input id=\"st-${p.id}\" value=\"${p.stock}\" style=\"width:70px\"></td><td><button onclick=\"saveProd(${p.id})\">保存</button></td></tr>`).join('')}</table>`;\n }catch(e){alert(e);sessionStorage.admin=''}}\nconst ah=()=>({'x-admin':sessionStorage.admin});\nasync function ship(id){const card=prompt('卡密（留空自动生成）','');await api('/api/admin/ship','POST',{id,card},ah());renderAdmin()}\nasync function saveProd(id){await api('/api/admin/product','POST',{id,price:+$('pr-'+id).value,stock:+$('st-'+id).value},ah());alert('已保存');load()}\nasync function saveMember(id){await api('/api/admin/member','POST',{id,balance:+$('bal-'+id).value,quota:+$('quo-'+id).value},ah());alert('已保存')}\nasync function saveSettings(){await api('/api/admin/settings','POST',{service:$('svcIn').value},ah());alert('已保存');load()}\nfunction upQr(input,key){const f=input.files[0];const r=new FileReader();r.onload=async()=>{await api('/api/admin/settings','POST',{[key]:r.result},ah());alert('收款码已上传');load()};r.readAsDataURL(f)}\nload();\n</script></body></html>\n";
const PRODUCTS=[
['Muse','Muse 邀请码秒充（1次=10亿 token）',0.14],['Muse','Muse 绝版310亿账户',23.27],['Muse','Muse 10亿成品号',0.78],['Muse','Muse 30次母卡 CDK（300亿 token）',4.13],
['ChatGPT','ChatGPT Plus 菲区直充',146.52],
['苹果账号','美区苹果ID·半年',11.57],['苹果账号','美区苹果ID·带小火箭',34.97],['苹果账号','香港苹果ID',10.14],['苹果账号','日本苹果ID',11.05],['苹果账号','韩国苹果ID',9.88],
['谷歌账号','Gmail接码API',5.07],['谷歌账号','Gmail注册7天',11.96],['谷歌账号','美国Gmail老号',33.67],['谷歌账号','美区Gmail一手新号',32.37],['谷歌账号','Gmail新号',25.87],
['Telegram','加拿大·飞机号·会员',7.67],['Telegram','美国·飞机号·会员',11.18],['Telegram','印度尼西亚·飞机号',7.28],['Telegram','美国·飞机号·1-5个月',10.27],['Telegram','哥伦比亚·飞机号',11.57],['Telegram','美国·飞机号·1-2年',16.77],
['Instagram','Instagram美国新号',11.44],['Instagram','Instagram老号',11.96],
['X社媒','X普通号',5.07],['X社媒','X onet邮箱号',7.67],['X社媒','X美国真人号',47.97],['X社媒','X日本真人号',49.27],
['接码服务','ChatGPT接码·美国实卡｜一次性',5.07],['接码服务','ChatGPT接码·美国实卡｜长效',12.87],['接码服务','Claude接码·美国实卡｜一次性',7.67],['接码服务','Claude接码·美国实卡｜长效',11.57],['接码服务','Gmail接码·美国实卡｜一次性',12.87],['接码服务','Gmail接码·美国实卡｜长效',16.77],['接码服务','Instagram接码·美国实卡｜一次性',5.07],['接码服务','Instagram接码·美国实卡｜长效',10.27],['接码服务','Facebook接码·美国实卡',11.57],['接码服务','TikTok接码·美国实卡｜一次性',5.07],['接码服务','TikTok接码·美国实卡｜长效',8.97],['接码服务','Apple接码·美国实卡｜一次性',5.07],['接码服务','Apple接码·美国实卡｜长效',11.57],['接码服务','X接码·美国实卡',5.07],
['IP专区','美国原生ISP静态IP｜30天独享',38.87],['IP专区','日本原生ISP静态IP｜30天独享',40.04],['IP专区','新加坡原生ISP静态IP｜30天独享',39.26],['IP专区','德国原生ISP静态IP｜30天独享',38.48],['IP专区','香港原生ISP静态IP｜30天独享',38.09]
].map((p,i)=>({id:i+1,cat:p[0],name:p[1],price:p[2],stock:999,desc:'自动发货，质保以商品标注为准，交付后即检查。'}));
// 同步商品时改 PRODUCTS 必须同时改 PRODUCTS_VERSION，KV 里旧商品才会换新（会员/订单/设置不动）
const PRODUCTS_VERSION='2026-12-26-sync6';
const fresh=()=>({products:JSON.parse(JSON.stringify(PRODUCTS)),productsVersion:PRODUCTS_VERSION,members:[],orders:[],settings:{wechatQr:'',alipayQr:'',wechatAccount:'',alipayAccount:'',service:'@TL8188'},sessions:{}});
let memDb=null;
async function loadDb(env){
  if(env && env.DB){ try{ const v=await env.DB.get('db'); if(v){ const db=JSON.parse(v); db.settings=db.settings||{}; if(!db.settings.service) db.settings.service='@TL8188'; if(db.productsVersion!==PRODUCTS_VERSION){ db.products=JSON.parse(JSON.stringify(PRODUCTS)); db.productsVersion=PRODUCTS_VERSION; try{ await env.DB.put('db',JSON.stringify(db)); }catch(e){} } return db; } }catch(e){} return fresh(); }
  if(!memDb) memDb=fresh(); return memDb;
}
async function saveDb(env,db){
  if(env && env.DB){ await env.DB.put('db', JSON.stringify(db)); }
  else memDb=db;
}
const rnd=n=>{const a=new Uint8Array(n);crypto.getRandomValues(a);return [...a].map(x=>x.toString(16).padStart(2,'0')).join('')};
async function hash(s){const buf=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s));return [...new Uint8Array(buf)].map(x=>x.toString(16).padStart(2,'0')).join('')}
const json=(o,c=200)=>new Response(JSON.stringify(o),{status:c,headers:{'Content-Type':'application/json;charset=utf-8'}});
const pub=m=>m&&{id:m.id,username:m.username,balance:m.balance,quota:m.quota,promo:m.promo,commission:m.commission};
const PAY_LABEL={wechat:'微信',alipay:'支付宝',balance:'钱包余额',usdt:'USDT'};
async function notifyOwner(env,db,text){
  const BOT=env&&env.BOT_TOKEN; const id=db&&db.settings&&db.settings.ownerTgId;
  if(!BOT||!id) return;
  try{ await fetch(`https://api.telegram.org/bot${BOT}/sendMessage`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({chat_id:id,text})}); }catch(e){}
}

export default {
  async fetch(request, env) {
    const url=new URL(request.url), p=url.pathname;
    const ADMIN_PASSWORD=(env && env.ADMIN_PASSWORD)||'改我';

    if(p==='/tg'&&request.method==='POST'){
      const BOT=env.BOT_TOKEN; if(!BOT) return json({ok:true});
      const up=await request.json().catch(()=>({}));
      const msg=up.message||up.callback_query?.message; const chat=msg?.chat?.id; const from=up.message?.from||up.callback_query?.from;
      if(!chat) return json({ok:true});
      const send=async(text,markup)=>fetch(`https://api.telegram.org/bot${BOT}/sendMessage`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({chat_id:chat,text,parse_mode:'HTML',reply_markup:markup})});
      const db=await loadDb(env); const save=()=>saveDb(env,db);
      let ownerJustBound=false;
      if(from&&from.username&&from.username.toLowerCase()==='tl8188'&&db.settings.ownerTgId!==from.id){db.settings.ownerTgId=from.id;ownerJustBound=true;await save();}
      let m=db.members.find(x=>x.tg===from.id);
      if(!m){m={id:rnd(8),username:'tg'+from.id,password:'',balance:0,quota:1,promo:rnd(3).toUpperCase(),commission:0,checkinDays:0,lastCheckin:'',tg:from.id};db.members.push(m);await save();}
      const menu={inline_keyboard:[[{text:'🛒商店',callback_data:'shop'}],[{text:'👛钱包余额',callback_data:'wallet'},{text:'👤我的账户',callback_data:'me'}],[{text:'🌐打开网站',url:'https://aishop.tl818.workers.dev'}]]};
      const data=up.callback_query?.data; const text=(up.message?.text||'').trim();
      if(data==='wallet') await send(`钱包余额 ¥${m.balance}\n额度 ${m.quota} 次`,menu);
      else if(data==='me') await send(`账户 tg${from.id}\n余额 ¥${m.balance} 额度 ${m.quota}\n推广码 ${m.promo}`,menu);
      else if(data==='shop'){const cats=[...new Set(db.products.map(x=>x.cat))]; await send('选分类：',{inline_keyboard:cats.map(c=>[{text:c,callback_data:'cat:'+c}])});}
      else if(data&&data.startsWith('cat:')){const c=data.slice(4); await send(c+' 选商品：',{inline_keyboard:db.products.filter(x=>x.cat===c).map(x=>[{text:`${x.name} ¥${x.price}`,callback_data:'buy:'+x.id}])});}
      else if(data&&data.startsWith('buy:')){const prod=db.products.find(x=>x.id===+data.slice(4)); if(prod) await send(`${prod.name}\n价格 ¥${prod.price} 库存 ${prod.stock}\n余额 ¥${m.balance}`,{inline_keyboard:[[{text:'💰余额支付',callback_data:'payb:'+prod.id}],[ {text:'📱微信/支付宝扫码',callback_data:'payq:'+prod.id}],[{text:'💵USDT支付',callback_data:'payu:'+prod.id}]]});}
      else if(data&&data.startsWith('payb:')){const prod=db.products.find(x=>x.id===+data.slice(5)); if(!prod||prod.stock<=0) await send('无库存',menu); else if(m.balance<prod.price) await send(`余额不足 ¥${m.balance}，先扫码充值或直接扫码买`,menu); else{m.balance=+(m.balance-prod.price).toFixed(2);prod.stock--;const o={id:'O'+Date.now(),memberId:m.id,product:prod.name,amount:prod.price,status:'待发货',card:'',type:'product'};db.orders.push(o);await save();await notifyOwner(env,db,`🔔 新订单 ${o.id}\n商品：${prod.name}\n金额：¥${prod.price}\n付款：钱包余额（已扣）\n客户：${from.username?'@'+from.username:'tg'+from.id}`);await send(`下单成功 ${o.id}\n${prod.name} ¥${prod.price}\n客服发货 @TL8188`,menu);}}
      else if(data&&data.startsWith('payq:')){const prod=db.products.find(x=>x.id===+data.slice(5)); if(prod){const o={id:'O'+Date.now(),memberId:m.id,product:prod.name,amount:prod.price,status:'待付款',card:'',type:'product'};db.orders.push(o);await save();await notifyOwner(env,db,`🔔 新订单 ${o.id}\n商品：${prod.name}\n金额：¥${prod.price}\n付款：微信/支付宝扫码（待付款）\n客户：${from.username?'@'+from.username:'tg'+from.id}`); const qr=db.settings.wechatQr||db.settings.alipayQr; if(qr&&qr.startsWith('data:image')){await fetch(`https://api.telegram.org/bot${BOT}/sendPhoto`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({chat_id:chat,photo:qr,caption:`订单 ${o.id}\n${prod.name} ¥${prod.price}\n扫码付款备注订单号，付完联系客服 @TL8188`})});} else await send(`订单 ${o.id}\n${prod.name} ¥${prod.price}\n收款码未上传，联系客服付款 @TL8188`,menu);}}
      else if(data&&data.startsWith('payu:')){const prod=db.products.find(x=>x.id===+data.slice(5)); if(prod){const o={id:'O'+Date.now(),memberId:m.id,product:prod.name,amount:prod.price,status:'待付款',card:'',type:'product'};db.orders.push(o);await save();await notifyOwner(env,db,`🔔 新订单 ${o.id}\n商品：${prod.name}\n金额：¥${prod.price}\n付款：USDT（待付款）\n客户：${from.username?'@'+from.username:'tg'+from.id}`);await send(`订单 ${o.id}\n${prod.name} ¥${prod.price}\nUSDT TRC20 地址：\nTX6WzHruCTFdK8zMxVe7T9WCQnq9YL4gW1\n按实时汇率付等值USDT，付完联系客服 @TL8188`,menu);}}
      else await send('🤖 AI商店\nMuse额度·AI账号·自动发货\n拉人得奖励'+(ownerJustBound?'\n\n✅ 店主通知已绑定，以后有订单我第一时间发给你':''),menu);
      return json({ok:true});
    }
    try{
      if(p==='/'||p==='/index.html') return new Response(HTML,{headers:{'Content-Type':'text/html;charset=utf-8'}});
      const db=await loadDb(env);
      const save=()=>saveDb(env,db);
      if(p==='/api/shop'&&request.method==='GET') return json({products:db.products,settings:{service:db.settings.service,wechatQr:db.settings.wechatQr,alipayQr:db.settings.alipayQr,wechatAccount:db.settings.wechatAccount,alipayAccount:db.settings.alipayAccount}});
      let b={}; if(request.method==='POST'){ try{b=await request.json()}catch{b={}} }
      const token=(request.headers.get('authorization')||'').replace('Bearer ','');
      const me=db.members.find(m=>m.id===db.sessions[token]);
      if(p==='/api/register'){
        if(!b.username||!b.password) return json({error:'填用户名密码'},400);
        if(db.members.some(m=>m.username===b.username)) return json({error:'用户名已存在'},400);
        const m={id:rnd(8),username:b.username,pass:await hash(b.password),balance:0,quota:1,promo:'grow_'+rnd(4),commission:0,checkinDays:0,lastCheckin:'',invitedBy:b.invite||''};
        if(b.invite){const inv=db.members.find(x=>x.promo===b.invite); if(inv) inv.quota=Math.min(30,inv.quota+3);}
        db.members.push(m); const t=rnd(16); db.sessions[t]=m.id; await save();
        return json({token:t,member:pub(m)});
      }
      if(p==='/api/login'){
        const h=await hash(b.password||'');
        const m=db.members.find(x=>x.username===b.username&&x.pass===h);
        if(!m) return json({error:'账号或密码错误'},401);
        const t=rnd(16); db.sessions[t]=m.id; await save();
        return json({token:t,member:pub(m)});
      }
      if(p==='/api/me'){ if(!me) return json({error:'未登录'},401); return json({member:pub(me),orders:db.orders.filter(o=>o.memberId===me.id)}); }
      if(p==='/api/recharge'){
        if(!me) return json({error:'未登录'},401);
        if(![5,10,20,50].includes(+b.amount)) return json({error:'充值档位5/10/20/50'},400);
        const o={id:'R'+Date.now(),type:'recharge',memberId:me.id,username:me.username,amount:+b.amount,pay:b.pay||'wechat',status:'待付款',queryCode:rnd(3),created:new Date().toISOString()};
        db.orders.push(o); await save();
        await notifyOwner(env,db,`🔔 充值订单 ${o.id}\n金额：¥${o.amount}\n付款：${PAY_LABEL[o.pay]||o.pay}（待付款）\n会员：${me.username}`);
        return json({order:o});
      }
      if(p==='/api/order'){
        const prod=db.products.find(x=>x.id===+b.productId);
        if(!prod) return json({error:'商品不存在'},400);
        if(prod.stock<=0) return json({error:'缺货'},400);
        if(b.pay==='balance'){
          if(!me) return json({error:'余额付款需登录'},401);
          if(me.balance<prod.price) return json({error:'余额不足'},400);
          me.balance=+(me.balance-prod.price).toFixed(2);
        }
        const o={id:'O'+Date.now(),type:'product',memberId:me?me.id:'',username:me?me.username:(b.contact||'游客'),productId:prod.id,productName:prod.name,amount:prod.price,pay:b.pay||'wechat',promo:b.promo||'',status:b.pay==='balance'?'已付款待发货':'待付款',queryCode:rnd(3),card:'',created:new Date().toISOString()};
        prod.stock--; db.orders.push(o);
        if(b.promo){const inv=db.members.find(x=>x.promo===b.promo); if(inv) inv.commission=+(inv.commission+prod.price*0.25).toFixed(2);}
        await save();
        await notifyOwner(env,db,`🔔 新订单 ${o.id}\n商品：${o.productName}\n金额：¥${o.amount}\n付款：${PAY_LABEL[o.pay]||o.pay}${o.pay==='balance'?'（已扣）':'（待付款）'}\n客户：${o.username}${b.contact&&b.contact!==o.username?' / '+b.contact:''}`);
        return json({order:o});
      }
      if(p==='/api/query'){
        const o=db.orders.find(x=>x.id===b.id&&x.queryCode===b.code);
        if(!o) return json({error:'订单号或查询码错误'},404);
        return json({order:o});
      }
      if(p.startsWith('/api/admin/')){
        if(request.headers.get('x-admin')!==ADMIN_PASSWORD) return json({error:'后台密码错误'},401);
        if(p==='/api/admin/data') return json({products:db.products,orders:db.orders,members:db.members.map(pub),settings:db.settings,stats:{orders:db.orders.length,members:db.members.length,sales:+db.orders.filter(o=>o.status.includes('已')).reduce((s,o)=>s+o.amount,0).toFixed(2)}});
        if(p==='/api/admin/product'){const prod=db.products.find(x=>x.id===+b.id); if(prod){if(b.price!=null)prod.price=+b.price; if(b.stock!=null)prod.stock=+b.stock; if(b.name)prod.name=b.name;} await save(); return json({ok:true});}
        if(p==='/api/admin/ship'){
          const o=db.orders.find(x=>x.id===b.id); if(!o) return json({error:'订单不存在'},404);
          if(o.type==='recharge'){const m=db.members.find(x=>x.id===o.memberId); if(m)m.balance=+(m.balance+o.amount).toFixed(2); o.status='已到账';}
          else{o.status='已发货'; o.card=b.card||('CARD-'+rnd(6).toUpperCase());}
          await save(); return json({order:o});
        }
        if(p==='/api/admin/member'){const m=db.members.find(x=>x.id===b.id); if(m){if(b.balance!=null)m.balance=+b.balance; if(b.quota!=null)m.quota=+b.quota;} await save(); return json({ok:true});}
        if(p==='/api/admin/settings'){Object.assign(db.settings,b); await save(); return json({ok:true});}
      }
      return json({error:'not found'},404);
    }catch(e){ return json({error:String(e)},500); }
  }
};
