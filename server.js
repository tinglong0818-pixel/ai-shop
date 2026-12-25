const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto'),url=require('url');
const PORT=process.env.PORT||3000, ADMIN_PASSWORD=process.env.ADMIN_PASSWORD||'改我';
const DBF=path.join(__dirname,'data','db.json');
const PRODUCTS=[
['Muse','Muse邀请码秒充（1次=10亿token）',0.14],['Muse','Muse绝版310亿账户',23.27],['Muse','Muse 10亿成品号',0.78],['Muse','Muse 30次母卡CDK（300亿token）',4.13],
['ChatGPT','ChatGPT Plus 菲区直充',146.52],
['苹果账号','香港·苹果ID·半年',10.14],['苹果账号','日本·苹果ID·半年',11.05],['苹果账号','韩国·苹果ID·半年',9.88],['苹果账号','美区·小火箭·苹果ID·半年',44.07],
['谷歌账号','Gmail成品号（邮箱+密码+辅助邮箱）',1.72],['谷歌账号','Gmail老号·2020-2022',7.22],['谷歌账号','Gmail老号·2018-2019',8.97],['谷歌账号','Gmail老号·2015-2017',10.14],['谷歌账号','谷歌账号·美国',7.74],
['Telegram','Telegram账号·新号',10.99],['Telegram','Telegram账号·老号',15.15],
['Instagram','IG账号·带帖子（0-5贴）',14.14],['Instagram','IG账号·有粉丝（1-10粉）',13.65],['Instagram','IG账号·高权重',16.77],
['X社媒','X账号·带粉丝',14.95],['X社媒','X账号·老号',14.95],['X社媒','X账号·高权重',20.67],
['接码服务','ChatGPT美国实卡接码·一次性',11.26],['接码服务','ChatGPT美国实卡接码·长期',12.09],['接码服务','Muse美国实卡接码·一次性',15.44],['接码服务','Muse美国实卡接码·长期',14.82],['接码服务','Instagram实卡接码',3.90],['接码服务','X实卡接码',3.74],['接码服务','Discord实卡接码',4.03],['接码服务','WhatsApp实卡接码',3.82],
['IP专区','美国住宅IP·30天',29.90],['IP专区','日本住宅IP·30天',29.90],['IP专区','香港住宅IP·30天',26.52],['IP专区','台湾住宅IP·30天',26.52],['IP专区','新加坡住宅IP·30天',24.83],['IP专区','英国住宅IP·30天',24.83],['IP专区','德国住宅IP·30天',27.30]
].map((p,i)=>({id:i+1,cat:p[0],name:p[1],price:p[2],stock:999,desc:'自动发货，质保以商品标注为准，交付后即检查。'}));
let db;
function load(){try{db=JSON.parse(fs.readFileSync(DBF))}catch{db={products:PRODUCTS,members:[],orders:[],settings:{wechatQr:'',alipayQr:'',wechatAccount:'',alipayAccount:'',service:'@TL8188'},sessions:{}}} }
function save(){fs.mkdirSync(path.dirname(DBF),{recursive:true});fs.writeFileSync(DBF,JSON.stringify(db,null,2))}
load();save();
const hash=s=>crypto.createHash('sha256').update(s).digest('hex');
const rnd=n=>crypto.randomBytes(n).toString('hex');
const json=(res,o,c=200)=>{res.writeHead(c,{'Content-Type':'application/json;charset=utf-8'});res.end(JSON.stringify(o))};
function body(req){return new Promise(r=>{let d='';req.on('data',c=>d+=c);req.on('end',()=>{try{r(JSON.parse(d||'{}'))}catch{r({})}})})}
function member(req){const t=(req.headers.authorization||'').replace('Bearer ','');const id=db.sessions[t];return db.members.find(m=>m.id===id)}
const pub=m=>m&&{id:m.id,username:m.username,balance:m.balance,quota:m.quota,promo:m.promo,commission:m.commission,checkinDays:m.checkinDays};
http.createServer(async(req,res)=>{
 const u=url.parse(req.url,true),p=u.pathname;
 try{
  if(p==='/'||p==='/index.html'){res.writeHead(200,{'Content-Type':'text/html;charset=utf-8'});return res.end(fs.readFileSync(path.join(__dirname,'public','index.html')))}
  if(p==='/api/shop'&&req.method==='GET')return json(res,{products:db.products,settings:{service:db.settings.service,wechatQr:db.settings.wechatQr,alipayQr:db.settings.alipayQr,wechatAccount:db.settings.wechatAccount,alipayAccount:db.settings.alipayAccount}});
  const b=req.method==='POST'?await body(req):{};
  if(p==='/api/register'){if(!b.username||!b.password)return json(res,{error:'填用户名密码'},400);if(db.members.some(m=>m.username===b.username))return json(res,{error:'用户名已存在'},400);
   const m={id:rnd(8),username:b.username,pass:hash(b.password),balance:0,quota:1,promo:'grow_'+rnd(4),commission:0,checkinDays:0,lastCheckin:'',invitedBy:b.invite||''};
   if(b.invite){const inv=db.members.find(x=>x.promo===b.invite);if(inv&&inv.quota<30){inv.quota=Math.min(30,inv.quota+3)}}
   db.members.push(m);const t=rnd(16);db.sessions[t]=m.id;save();return json(res,{token:t,member:pub(m)})}
  if(p==='/api/login'){const m=db.members.find(x=>x.username===b.username&&x.pass===hash(b.password||''));if(!m)return json(res,{error:'账号或密码错误'},401);const t=rnd(16);db.sessions[t]=m.id;save();return json(res,{token:t,member:pub(m)})}
  const me=member(req);
  if(p==='/api/me'){if(!me)return json(res,{error:'未登录'},401);return json(res,{member:pub(me),orders:db.orders.filter(o=>o.memberId===me.id)})}
  if(p==='/api/checkin'){if(!me)return json(res,{error:'未登录'},401);const today=new Date().toISOString().slice(0,10);if(me.lastCheckin===today)return json(res,{error:'今日已签到'},400);me.lastCheckin=today;me.checkinDays++;me.quota=Math.min(30,me.quota+1);save();return json(res,{member:pub(me)})}
  if(p==='/api/recharge'){if(!me)return json(res,{error:'未登录'},401);if(![5,10,20,50].includes(+b.amount))return json(res,{error:'充值档位5/10/20/50'},400);
   const o={id:'R'+Date.now(),type:'recharge',memberId:me.id,username:me.username,amount:+b.amount,pay:b.pay||'wechat',status:'待付款',queryCode:rnd(3),created:new Date().toISOString()};db.orders.push(o);save();return json(res,{order:o})}
  if(p==='/api/order'){const prod=db.products.find(x=>x.id===+b.productId);if(!prod)return json(res,{error:'商品不存在'},400);if(prod.stock<=0)return json(res,{error:'缺货'},400);
   if(b.pay==='balance'){if(!me)return json(res,{error:'余额付款需登录'},401);if(me.balance<prod.price)return json(res,{error:'余额不足'},400);me.balance=+(me.balance-prod.price).toFixed(2)}
   const o={id:'O'+Date.now(),type:'product',memberId:me?me.id:'',username:me?me.username:(b.contact||'游客'),productId:prod.id,productName:prod.name,amount:prod.price,pay:b.pay||'wechat',promo:b.promo||'',status:b.pay==='balance'?'已付款待发货':'待付款',queryCode:rnd(3),card:'',created:new Date().toISOString()};
   prod.stock--;db.orders.push(o);
   if(b.promo){const inv=db.members.find(x=>x.promo===b.promo);if(inv)inv.commission=+(inv.commission+prod.price*0.25).toFixed(2)}
   save();return json(res,{order:o})}
  if(p==='/api/query'){const o=db.orders.find(x=>x.id===b.id&&x.queryCode===b.code);if(!o)return json(res,{error:'订单号或查询码错误'},404);return json(res,{order:o})}
  // admin
  if(p.startsWith('/api/admin/')){if(req.headers['x-admin']!==ADMIN_PASSWORD)return json(res,{error:'后台密码错误'},401);
   if(p==='/api/admin/data')return json(res,{products:db.products,orders:db.orders,members:db.members.map(pub),settings:db.settings,stats:{orders:db.orders.length,members:db.members.length,sales:+db.orders.filter(o=>o.status.includes('已')).reduce((s,o)=>s+o.amount,0).toFixed(2)}});
   if(p==='/api/admin/product'){const prod=db.products.find(x=>x.id===+b.id);if(prod){if(b.price!=null)prod.price=+b.price;if(b.stock!=null)prod.stock=+b.stock;if(b.name)prod.name=b.name}save();return json(res,{ok:true})}
   if(p==='/api/admin/ship'){const o=db.orders.find(x=>x.id===b.id);if(!o)return json(res,{error:'订单不存在'},404);
    if(o.type==='recharge'){const m=db.members.find(x=>x.id===o.memberId);if(m)m.balance=+(m.balance+o.amount).toFixed(2);o.status='已到账'}
    else{o.status='已发货';o.card=b.card||('CARD-'+rnd(6).toUpperCase())}
    save();return json(res,{order:o})}
   if(p==='/api/admin/member'){const m=db.members.find(x=>x.id===b.id);if(m){if(b.balance!=null)m.balance=+b.balance;if(b.quota!=null)m.quota=+b.quota}save();return json(res,{ok:true})}
   if(p==='/api/admin/settings'){Object.assign(db.settings,b);save();return json(res,{ok:true})}
  }
  json(res,{error:'not found'},404);
 }catch(e){json(res,{error:String(e)},500)}
}).listen(PORT,()=>console.log('AI商店 listening on '+PORT));
