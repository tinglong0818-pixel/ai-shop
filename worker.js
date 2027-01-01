
// AI商店 Cloudflare Workers 单文件版
// 部署: wrangler deploy ; 后台密码: wrangler secret put ADMIN_PASSWORD
// 持久化: 绑定 KV 命名空间为 DB 后数据存 KV(JSON键 "db")，未绑定则内存（重启/回收后重置）
const HTML = "<!doctype html><html lang=\"zh\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>AI商店</title>\n<style>body{font-family:system-ui;margin:0;background:#0f1115;color:#eee}header{padding:16px;background:#171b22;position:sticky;top:0}h1{margin:0;font-size:22px}.sub{color:#9aa;font-size:13px}nav{display:flex;gap:8px;overflow:auto;padding:10px 16px}button{background:#232833;color:#eee;border:1px solid #333;border-radius:20px;padding:7px 14px;cursor:pointer}button.on{background:#f5c518;color:#111}.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:12px;padding:16px}.card{background:#171b22;border:1px solid #262c38;border-radius:14px;padding:14px}.price{color:#f5c518;font-size:20px;font-weight:700}.buy{background:#f5c518;color:#111;width:100%;margin-top:10px;border-radius:10px;padding:10px;font-weight:700}input,select{width:100%;padding:10px;margin:6px 0;border-radius:8px;border:1px solid #333;background:#0f1115;color:#eee;box-sizing:border-box}.modal{position:fixed;inset:0;background:#000a;display:none;align-items:center;justify-content:center}.box{background:#171b22;padding:20px;border-radius:16px;width:min(440px,92vw);max-height:90vh;overflow:auto}.qr{width:220px;height:220px;object-fit:contain;background:#fff;border-radius:10px;display:block;margin:10px auto}section{padding:16px}table{width:100%;font-size:13px}td,th{padding:6px;border-bottom:1px solid #262c38;text-align:left}</style></head>\n<body><header><h1>🤖 AI商店</h1><div class=\"sub\">AI账号与虚拟产品 · 自动发货 · 客服 <span id=\"svc\"></span> <a href=\"https://qm.qq.com/q/mIdN1RlSyA\" target=\"_blank\" style=\"color:#12b7f5;text-decoration:none;font-weight:700\">🐧QQ联系</a> <a href=\"https://t.me/TL8188\" target=\"_blank\" style=\"color:#229ed9;text-decoration:none;font-weight:700\">✈️TG联系</a> <span style=\"color:#26a17b;font-weight:700\">💵支持USDT</span></div>\n<div style=\"margin-top:10px\"><button onclick=\"show('shop')\">商店</button> <button onclick=\"show('account')\">我的账户</button> <button onclick=\"show('query')\">查订单</button> <button onclick=\"show('admin')\">后台</button> <span id=\"who\"></span></div></header>\n<div id=\"shop\"><nav id=\"cats\"></nav><div class=\"grid\" id=\"grid\"></div></div>\n<section id=\"account\" style=\"display:none\"></section>\n<section id=\"query\" style=\"display:none\"><h3>查订单</h3><input id=\"qid\" placeholder=\"订单号\"><input id=\"qcode\" placeholder=\"查询码\"><button class=\"buy\" onclick=\"queryOrder()\">查询</button><pre id=\"qres\"></pre></section>\n<section id=\"admin\" style=\"display:none\"></section>\n<div class=\"modal\" id=\"modal\"><div class=\"box\" id=\"mbox\"></div></div>\n<script>\nlet shop,cat='全部',token=localStorage.token||'',me=null;\nconst $=id=>document.getElementById(id);\nasync function api(p,m='GET',b,h={}){const r=await fetch(p,{method:m,headers:{'Content-Type':'application/json',Authorization:'Bearer '+token,...h},body:b?JSON.stringify(b):undefined});const j=await r.json();if(!r.ok)throw j.error||'失败';return j}\nfunction show(s){['shop','account','query','admin'].forEach(x=>$(x).style.display=x===s?'block':'none');if(s==='account')renderAccount();if(s==='admin')renderAdmin()}\nasync function load(){shop=await api('/api/shop');$('svc').textContent=shop.settings.service;const cats=['全部',...new Set(shop.products.map(p=>p.cat))];\n $('cats').innerHTML=cats.map(c=>`<button class=\"${c===cat?'on':''}\" onclick=\"cat='${c}';load()\">${c}</button>`).join('');\n $('grid').innerHTML=shop.products.filter(p=>cat==='全部'||p.cat===cat).map(p=>`<div class=\"card\"><div class=\"sub\">${p.cat} · 库存${p.stock}</div><h3>${p.name}</h3><div class=\"sub\" style=\"white-space:pre-line\">${p.desc}</div><div class=\"price\">¥${p.price}</div><button class=\"buy\" onclick=\"buy(${p.id})\">购买</button></div>`).join('');\n if(token){try{me=(await api('/api/me')).member;$('who').textContent=me.username+' 余额¥'+me.balance}catch{token='';localStorage.token=''}}}\nfunction modal(h){$('mbox').innerHTML=h;$('modal').style.display='flex'}\nfunction closeM(){$('modal').style.display='none';load()}\nfunction chgQty(d,price){const q=$('qty');if(d===0&&q.value===''){$('total').textContent='¥0.00';return}let v=(parseInt(q.value)||1)+d;v=Math.max(1,Math.min(window._maxQ||100,v));q.value=v;$('total').textContent='¥'+(price*v).toFixed(2)}\nfunction buy(id){const p=shop.products.find(x=>x.id===id);const maxQ=/每单限购\s*1/.test(p.desc||'')?1:Math.max(1,Math.min(p.stock||1,100));window._maxQ=maxQ;modal(`<h3>${p.name}</h3><div class=\"price\">¥${p.price} <span class=\"sub\">/件 · 库存${p.stock}</span></div>\n <div style=\"display:flex;align-items:center;gap:8px;margin:8px 0\"><span>数量</span><button type=\"button\" onclick=\"chgQty(-1,${p.price})\">−</button><input id=\"qty\" type=\"number\" min=\"1\" max=\"${maxQ}\" value=\"1\" style=\"width:80px;text-align:center\" oninput=\"chgQty(0,${p.price})\"><button type=\"button\" onclick=\"chgQty(1,${p.price})\">+</button><span>总价 <b id=\"total\" style=\"color:#f5c518\">¥${p.price}</b></span></div>${maxQ===1?'<div class=\"sub\">本商品每单限购1件</div>':''}\n <input id=\"contact\" placeholder=\"联系方式（游客必填）\">${/邀请码秒充|Muse助力|CDK/.test(p.name)?'<input id=\"inviteCode\" placeholder=\"你的Muse邀请码（必填，直充到这个码）\">':''}<input id=\"promo\" placeholder=\"推广码（选填）\">\n <select id=\"pay\"><option value=\"wechat\">微信支付</option><option value=\"alipay\">支付宝</option><option value=\"balance\">钱包余额</option><option value=\"usdt\">USDT (TRC20)</option></select>\n <button class=\"buy\" onclick=\"doBuy(${id})\">提交订单</button><button onclick=\"closeM()\">取消</button>`)}\nasync function doBuy(id){const ic=$('inviteCode');if(ic&&!ic.value.trim()){alert('请填写你的Muse邀请码');ic.focus();return}try{const pay=$('pay').value;const quantity=Math.max(1,parseInt($('qty').value)||1);const {order}=await api('/api/order','POST',{productId:id,quantity,pay,contact:$('contact').value,promo:$('promo').value,inviteCode:ic?ic.value.trim():''});payView(order,pay)}catch(e){alert(e)}}\nfunction payView(o,pay){const qr=pay==='wechat'?shop.settings.wechatQr:pay==='alipay'?shop.settings.alipayQr:'';\n const acc=pay==='wechat'?shop.settings.wechatAccount:shop.settings.alipayAccount;\n modal(`<h3>订单 ${o.id}</h3><p>${o.productName||''}${o.quantity>1?' ×'+o.quantity:''}</p><p>应付 ¥${o.amount} · 查询码 <b>${o.queryCode}</b>（保存好）</p>\n ${pay==='usdt'?'<p>USDT TRC20 地址：<br><b>TX6WzHruCTFdK8zMxVe7T9WCQnq9YL4gW1</b><br>按实时汇率付等值USDT，付完联系客服</p>':pay==='balance'?'<p>余额已扣，等待发货，凭订单号+查询码查卡密。</p>':qr?`<img class=\"qr\" src=\"${qr}\"><p>扫码付款，备注订单号 ${o.id}</p>${acc?'<p>'+acc+'</p>':''}`:'<p>收款码还没上传，找客服确认付款 '+shop.settings.service+'</p>'}\n <button class=\"buy\" onclick=\"closeM()\">完成</button>`)}\nasync function queryOrder(){try{const {order}=await api('/api/query','POST',{id:$('qid').value,code:$('qcode').value});$('qres').textContent=JSON.stringify(order,null,2)}catch(e){alert(e)}}\nasync function renderAccount(){if(!me){$('account').innerHTML=`<h3>登录 / 注册</h3><input id=\"u\" placeholder=\"用户名\"><input id=\"pw\" type=\"password\" placeholder=\"密码\"><input id=\"inv\" placeholder=\"邀请/推广码（选填）\">\n <button class=\"buy\" onclick=\"auth('/api/login')\">登录</button><button class=\"buy\" onclick=\"auth('/api/register')\">注册（送1次额度）</button>`;return}\n const {orders}=await api('/api/me');\n $('account').innerHTML=`<h3>${me.username}</h3><p>钱包余额 ¥${me.balance} · 额度 ${me.quota}次 · 佣金 ¥${me.commission}</p>\n <p>我的推广码 <b>${me.promo}</b>（拉1人+3次，佣金25%）</p>\n <button onclick=\"logout()\">退出</button>\n <h4>钱包充值（只购店内，不退款）</h4>${[5,10,20,50].map(a=>`<button onclick=\"recharge(${a})\">¥${a}</button>`).join(' ')}\n <h4>我的订单</h4><table>${orders.map(o=>`<tr><td>${o.id}</td><td>${o.productName||'充值'}${o.quantity>1?' ×'+o.quantity:''}</td><td>¥${o.amount}</td><td>${o.status}</td><td>${o.card||''}</td></tr>`).join('')}</table>`}\nasync function auth(p){try{const r=await api(p,'POST',{username:$('u').value,password:$('pw').value,invite:$('inv').value});token=r.token;localStorage.token=token;me=r.member;load();renderAccount()}catch(e){alert(e)}}\nfunction logout(){token='';me=null;localStorage.token='';load();renderAccount()}\nasync function recharge(a){const pay=prompt('付款方式 wechat/alipay','wechat');try{const {order}=await api('/api/recharge','POST',{amount:a,pay});payView(order,pay)}catch(e){alert(e)}}\nasync function renderAdmin(){const pw=sessionStorage.admin||prompt('后台密码');if(!pw)return;sessionStorage.admin=pw;\n try{const d=await api('/api/admin/data','GET',null,{'x-admin':pw});window._admin=d;\n $('admin').innerHTML=`<h3>后台</h3><p>订单${d.stats.orders} 会员${d.stats.members} 已收款¥${d.stats.sales}</p>\n <h4>收款码上传</h4>微信<input type=\"file\" accept=\"image/*\" onchange=\"upQr(this,'wechatQr')\">支付宝<input type=\"file\" accept=\"image/*\" onchange=\"upQr(this,'alipayQr')\">\n <input id=\"svcIn\" placeholder=\"客服\" value=\"${d.settings.service}\"><button onclick=\"saveSettings()\">保存客服</button>\n <h4>订单</h4><table>${d.orders.map(o=>`<tr><td>${o.id}</td><td>${o.username}</td><td>${o.productName||'充值'}${o.quantity>1?' ×'+o.quantity:''}</td><td>¥${o.amount}</td><td>${o.pay}</td><td>${o.status}</td><td>${o.inviteCode?'邀请码:'+o.inviteCode:''}${o.supplierOrderId?'<br>327单:'+o.supplierOrderId+' '+(o.supplierStatus||''):''}${o.supplierError?'<br><span style=\"color:#f66\">'+String(o.supplierError).replace(/</g,'&lt;')+'</span>':''}</td><td><button onclick=\"ship('${o.id}')\">确认到账/发货</button></td></tr>`).join('')}</table>\n <h4>会员</h4><table>${d.members.map(m=>`<tr><td>${m.username}</td><td>余额<input id=\"bal-${m.id}\" value=\"${m.balance}\" style=\"width:80px\"></td><td>额度<input id=\"quo-${m.id}\" value=\"${m.quota}\" style=\"width:60px\"></td><td><button onclick=\"saveMember('${m.id}')\">保存</button></td></tr>`).join('')}</table>\n <h4>商品改价/库存</h4><table>${d.products.map(p=>`<tr><td>${p.name}</td><td><input id=\"pr-${p.id}\" value=\"${p.price}\" style=\"width:80px\"></td><td><input id=\"st-${p.id}\" value=\"${p.stock}\" style=\"width:70px\"></td><td><button onclick=\"saveProd(${p.id})\">保存</button></td></tr>`).join('')}</table>`;\n }catch(e){alert(e);sessionStorage.admin=''}}\nconst ah=()=>({'x-admin':sessionStorage.admin});\nasync function ship(id){const card=prompt('卡密（留空自动发货：已配327走327，未配自动生成）','');if(card===null)return;try{const r=await api('/api/admin/ship','POST',{id,card},ah());const o=r.order||{};alert('发货结果：'+(o.status||'完成')+(o.supplierOrderId?' 327单:'+o.supplierOrderId:'')+(o.supplierError?' '+o.supplierError:''));renderAdmin()}catch(e){alert('发货失败：'+e)}}\nasync function saveProd(id){await api('/api/admin/product','POST',{id,price:+$('pr-'+id).value,stock:+$('st-'+id).value},ah());alert('已保存');load()}\nasync function saveMember(id){await api('/api/admin/member','POST',{id,balance:+$('bal-'+id).value,quota:+$('quo-'+id).value},ah());alert('已保存')}\nasync function saveSettings(){await api('/api/admin/settings','POST',{service:$('svcIn').value},ah());alert('已保存');load()}\nfunction upQr(input,key){const f=input.files[0];const r=new FileReader();r.onload=async()=>{await api('/api/admin/settings','POST',{[key]:r.result},ah());alert('收款码已上传');load()};r.readAsDataURL(f)}\nload();\n</script></body></html>\n";
const PRODUCTS=[
["ChatGPT", "ChatGPT Plus 菲区直充", 146.52, 999, "🛡️ 保修：卡密本身无效可退换；账号状态不符合不支持退款\n卡密本身无效联系客服@TL8188，可退换；因账号状态不符合导致无法兑换，不支持退款。\n❞ 商品说明\n菲律宾区直充一个月，付款后自动发卡密，按使用教程到兑换网址自助兑换到你自己的账号。\n要求：当前为免费个人账号，无生效中的 Go/Plus/Pro/Team 套餐；兑换处理期间不要退出登录、不要改密码、不要自己操作订阅。\n卡密只发给你本人，不要转发；兑换时只需提供会话信息，不需要密码。\n⚠️ 卡密发出即视为交付，兑换前请确认账号为免费个人账号且无生效套餐；因账号状态不符合导致无法兑换，不支持退款。\n🤝 量大批发：长期拿货 / B端合作私聊客服@TL8188，报预计数量拿批发价。\n✏️ 请选择数量，或直接输入数字。"],
["Muse", "Muse助力（1次=10亿 token）", 0.35, 999, "🛡️ 保修：无保修\n❞ 商品说明\n填你的 Muse 邀请码，机器人自动助力，1 次 = +10 亿 token，可选 1/5/10/30 次或自定义 1~30 次。\n下单前请先看邀请好友页已兑现次数，只买剩余次数；撞上限/未涨够的部分，差价退回商店余额。申请退款请发充值前和充值后的额度截图。\n• ⚠️ 新注册账号最多只能充 3 次（30 亿），新号请只选 1~3 次，不要买 5/10/30 次\n• 金额不超过 ¥5 不能单笔直付，用人民币余额 / USDT 余额扣款\n• 老账号按自己剩余次数购买，账号上限以 Muse 页面显示为准\n• 邀请码填错可免费换绑一次\n• 不要发账号密码，只发邀请码\n遇到问题联系客服@TL8188。\n⚡ Muse助力：填邀请码自动助力，1 次 = +10 亿 token，单价 ¥0.35/次。\n金额不超过 ¥5 不能单笔直付，用人民币余额 / USDT 余额扣款（充一次余额可多次购买）。\n👇 选择充值次数（也可点自定义输入 1~30）："],
["Muse", "绝版310亿成品号", 25.87, 999, "❞ 商品说明\n🔥 绝版310亿成品号｜可长期使用\n🔥【商品介绍】\n1. 独享成品账号：1 个独立 Muse AI 成品号，一单一号绝不共享，自带 310亿 亿满额 Token，到手即用，无需再自行折腾邀请扩容。\n2附带专属接码链接：发货格式为「登录邮箱 | 专属接码链接」，网页直接一键查收验证码，无需配置任何邮箱客户端。\n【使用步骤（重要必看）】\n1. 请先使用干净海外网络 / 独立节点打开 Muse 官网muse.ai，选择邮箱验证码登录并输入发货邮箱；\n2. 点击附带的「专属接码链接」刷新页面，复制 6 位验证码即可完成登录，有的免验证，有的需要扫脸直接上传自拍图片要么验证真人就行\n3. ⚠️【必做】登录成功并确认账户内 310 亿 Token 无误后，请务必第一时间在账号设置中【换绑为您自己的个人邮箱】再长期使用，确保账号完全归个人永久持有，避免原邮箱后续失效或触发校验！\n4. 完整登录与换绑个人邮箱图文教程：https://327shop.com/tutorial/muse-guide/\n【质保与售后提示】\n1. 质保时长：自发货起享 首登售后质保（发货前系统均已实时验活并验证收码正常）。\n2. 质保范围：发货后 遇账号异常无法登录、无故封号、接码链接收不到码或首次登录核对 Token 额度与 310亿不符，请保留完整报错截图并凭订单号联系客服，核实后免费补发同款新号或退款。\n3. 不在质保范围：\n- 因使用脏机场/多人共享 IP、高频脚本或违规内容导致的人为风控/封号；\n- 虚拟账号类商品一经发货非质量问题不支持无理由退换，介意勿拍\n✏️ 请选择数量，或直接输入数字。"],
["Muse", "绝版310亿账号已绑卡版", 38.87, 999, "❞ 商品说明\n【商品介绍】\n1. 成品账号：1 个独立 Muse AI 成品号，一单一号绝不共享，自带 310 亿满额 Token，到手即用，可个人长期使用，无需再自行折腾邀请扩容。\n2. 已过绑卡认证（更稳定）：已完成官方绑卡认证（CCV 验证），相比普通未绑卡 10 亿号风控权重更高、更不易触发异常验证，想长期稳定自用优先选这款！\n3. 附带专属接码链接：发货格式为「登录邮箱 | 专属接码链接」，网页直接一键查收验证码，无需配置任何邮箱客户端。\n【使用步骤（重要必看）】\n1. 请先使用干净海外网络 / 独立节点打开 Muse 官网，选择邮箱验证码登录并输入发货邮箱；\n2. 点击附带的「专属接码链接」刷新页面，复制 6 位验证码即可完成登录，登入后有可能需要验证是否真人使用，你点上传个人自拍或者验证是真人在使用就行\n3. ⚠️ 【必做】登录成功并确认账户内 310 亿 Token 无误后，请务必第一时间在账号设置中【换绑为您自己的个人邮箱】再长期使用，确保账号完全归个人永久持有，避免原邮箱后续失效或触发校验！\n4. 完整登录与换绑个人邮箱图文教程：https://327shop.com/tutorial/rebind/\n登陆后换绑邮箱和更改密码 最好再设置两步验证\n【质保与售后提示（3天质保）】\n1. 质保时长：自发货起享 3 天售后质保（发货前系统均已实时验活并验证收码正常）。\n2. 质保范围：发货后 3 天内如遇账号异常无法登录、无故封号、接码链接收不到码或首次登录核对 Token 额度与 310 亿不符，请保留完整报错截图并凭订单号联系客服，核实后免费补发同款新号或退款。\n3. 不在质保范围：\n- 因使用脏机场/多人共享 IP、高频脚本或违规内容导致的人为风控/封号；\n- 超出 3 天质保期后产生的异常；\n- 虚拟账号类商品一经发货非质量问题不支持无理由退换，介意勿拍。\n✏️ 请选择数量，或直接输入数字。"],
["Muse", "Muse补差价代验证", 11.05, 999, "❞ 商品说明\n🛠️ Muse补差价代验证｜人工处理\n适用：本店310亿成品号登录跳绑卡/添加信用卡验证的客人\n价格：¥11.05，每单限购1件\n发货方式：付款后人工待处理，不自动发货、不发卡号\n处理方式：带310订单号 + 补差价订单号打开老板助理 @TL8188，由老板人工处理\n处理时间：一般北京时间06:00-14:00，其他时间拍下先排队\n⚠️不要重复付款 卡号仅限于Muse验证一次\n处理时使用干净IP，固定干净节点并开 TUN + 全局；老板开始处理后请在1小时内配合完成。\n✏️ 本商品每单限购 1 件，点下方 1 继续。"],
["Muse", "40亿成品号｜已绑卡认证｜7天质保", 12.87, 999, "❞ 商品说明\n【商品介绍】\n1. 成品账号：1 个独立 Muse AI 成品号，一单一号绝不共享，自带 40 亿满额 Token，到手即用，无需再自行折腾邀请扩容，账号可长期使用\n2. 已过绑卡认证（更稳定）：已完成官方绑卡认证（CCV 验证），相比普通未绑卡 10 亿号风控权重更高、更不易触发异常验证，想长期稳定自用优先选这款！\n3. 附带专属接码链接：发货格式为「登录邮箱 | 专属接码链接」，网页直接一键查收验证码，无需配置任何邮箱客户端。\n【使用步骤（重要必看）】\n1. 请先使用干净海外网络 / 独立节点打开 Muse 官网，选择邮箱验证码登录并输入发货邮箱；\n2. 点击附带的「专属接码链接」刷新页面，复制 6 位验证码即可完成登录；\n3. 登录成功并确认账户内 40 亿 Token 无误后，先正常用两三天，再在账号设置中换绑为您自己的个人邮箱长期使用。刚登录就换绑容易触发重新登录验证、收不到码。\n4. 完整登录与换绑个人邮箱图文教程：https://327shop.com/tutorial/muse-guide/\n登陆后换绑邮箱和更改密码 最好再设置两步验证\n【质保与售后提示（7天质保）】\n1. 质保时长：自发货起享 7 天售后质保（发货前系统均已实时验活并验证收码正常）。\n2. 质保范围：发货后 7 天内如遇账号异常无法登录、无故封号、接码链接收不到码或首次登录核对 Token 额度与 40 亿不符，请保留完整报错截图并凭订单号联系客服，核实后免费补发同款新号或退款。\n3. 不在质保范围：\n- 因使用脏机场/多人共享 IP、高频脚本或违规内容导致的人为风控/封号；\n- 超出 7 天质保期后产生的异常；\n- 虚拟账号类商品一经发货非质量问题不支持无理由退换，介意勿拍。\n✏️ 请选择数量，或直接输入数字。"],
["Muse", "10亿成品号｜已绑卡认证｜可长期使用", 10.26, 999, "❞ 商品说明\n【商品介绍】\n1. 独享成品账号：1 个独立 Muse AI 成品号，一单一号绝不共享，自带10亿token账号可升40亿token，店里可下单秒充助力40亿\n2. 已过绑卡认证（更稳定）：已完成官方绑卡认证（CCV 验证），相比普通未绑卡 10 亿号风控权重更高、更不易触发异常验证，想长期稳定自用优先选这款！\n3. 附带专属接码链接：发货格式为「登录邮箱 | 专属接码链接」，网页直接一键查收验证码，无需配置任何邮箱客户端。\n【使用步骤（重要必看）】\n1. 请先使用干净海外网络 / 独立节点打开 Muse 官网，选择邮箱验证码登录并输入发货邮箱；\n2. 点击附带的「专属接码链接」刷新页面，复制 6 位验证码即可完成登录；\n3. ⚠️ 【必做】登录成功并确认账户内 10亿 Token 无误后，请务必第一时间在账号设置中【换绑为您自己的个人邮箱】再长期使用，确保账号完全归个人永久持有，避免原邮箱后续失效或触发校验！\n4. 完整登录与换绑个人邮箱图文教程https://327shop.com/tutorial/muse-guide/\n【质保与售后提示（7天质保）】\n1. 质保时长：自发货起享 7 天售后质保（发货前系统均已实时验活并验证收码正常）。\n2. 质保范围：发货后 7 天内如遇账号异常无法登录、无故封号、接码链接收不到码或首次登录核对 Token 额度与 10亿不符，请保留完整报错截图并凭订单号联系客服，核实后免费补发同款新号或退款。\n3. 不在质保范围：\n- 因使用脏机场/多人共享 IP、高频脚本或违规内容导致的人为风控/封号；\n- 超出 7 天质保期后产生的异常；\n- 虚拟账号类商品一经发货非质量问题不支持无理由退换，介意勿拍。\n✏️ 请选择数量，或直接输入数字。"],
["Muse","Muse Ai成品号10亿| 没有售后！",2.6,999,"❞ 商品说明\nMuse Ai成品号10亿| 没有售后！\n没有售后！没有售后！没有售后！\n需要1小时内首次登录验证。\n有问题先找店内客服\n本产品为10亿token账号\n本店新增：私域邮箱+api接技术！\n发货格式：邮箱账号----邮箱api----cookie\n登录教程：\n1.在muse界面输入卡密中的邮箱账号\n2.链接复制到浏览器打开提取验证码\n3.登录成功，可以重置密码，设置2FA保管账号\n绿色IP纯净度，全球代理，美国或加拿大IP。\n绿色IP纯净度，全球代理，美国或加拿大IP。\n关于换绑邮箱：不支持！！不支持！！不支持！！不支持！！不支持！！不支持！！不支持！！\n二次提醒，有问题先找店内客服，无售后！！！！本产品为10亿token账号\n注意事项请看三遍：\n需要拍下1小时内首登，介意勿拍，本产品为10亿token账号\n1.您收到apimail后，请按教程一步操作\n2.我们为您提供交付账号后，交付后不提供售后服务，欢迎您有问题时随时跟我们反馈反馈反馈。\n输入账号登录，然后选择验证码登录，复制链接，接收验证码\n✏️ 请选择数量，或直接输入数字。"],
["苹果ID", "美区 · 苹果ID · 半年 · 带小火箭", 34.97, 999, "🛡️ 保修：1 天，自发货起计算\n包24小时首登，非登录问题不售后。\n❞ 商品说明\n🍎 美区 · 苹果ID · 半年\n• 地区：美区\n• 时长/类型：半年号，带密保，可下载 APP，带小火箭，没开IC\n• 登录方式：只在 App Store 登录下载，不要登录 iCloud/设置\n⚠️ 复制提醒：账号和密码分别复制、分别粘贴，不要复制整串；不要带 ----、标签、密保或生日，密码大小写按发货原样，不要自己改。\n⚠️ 登录位置：打开 App Store，点右上角头像，先退出自己的账号，只在 App Store 头像处登录；不要登录设置/iCloud。\n⚠️ 提示升级账户安全/添加手机号时，点「其他选项」→「不升级/稍后设置」，不要绑自己的手机号。\n📦 交付：付款确认后自动发货，账号信息以实际交付内容为准，请保存好。\n🔐 安全：登录后先正常使用几天，再考虑修改密码；不要频繁切换 IP/设备。\n⚠️ 说明：个别账号可能有使用痕迹，介意慎拍。\n遇到问题联系客服：@TL8188\n✏️ 请选择数量，或直接输入数字。"],
["苹果ID", "日本 · 苹果ID · 半年", 11.05, 999, "🛡️ 保修：1 天，自发货起计算\n包24小时首登，非登录问题不售后。\n❞ 商品说明\n🍎 日本 · 苹果ID · 半年\n• 地区：日本\n• 时长/类型：半年号，带密保，可下载 APP，开 IC\n• 登录方式：只在 App Store 登录下载，不要登录 iCloud/设置\n⚠️ 复制提醒：账号和密码分别复制、分别粘贴，不要复制整串；不要带 ----、标签、密保或生日，密码大小写按发货原样，不要自己改。\n⚠️ 登录位置：打开 App Store，点右上角头像，先退出自己的账号，只在 App Store 头像处登录；不要登录设置/iCloud。\n⚠️ 提示升级账户安全/添加手机号时，点「其他选项」→「不升级/稍后设置」，不要绑自己的手机号。\n📦 交付：付款确认后自动发货，账号信息以实际交付内容为准，请保存好。\n🔐 安全：登录后先正常使用几天，再考虑修改密码；不要频繁切换 IP/设备。\n⚠️ 说明：个别账号可能有使用痕迹，介意慎拍。\n遇到问题联系客服：@TL8188\n✏️ 请选择数量，或直接输入数字。"],
["苹果ID", "韩国 · 苹果ID · 半年", 9.88, 999, "🛡️ 保修：1 天，自发货起计算\n包24小时首登，非登录问题不售后。\n❞ 商品说明\n🍎 韩国 · 苹果ID · 半年\n• 地区：韩国\n• 时长/类型：半年号，带密保，可下载 APP，开 IC\n• 登录方式：只在 App Store 登录下载，不要登录 iCloud/设置\n⚠️ 复制提醒：账号和密码分别复制、分别粘贴，不要复制整串；不要带 ----、标签、密保或生日，密码大小写按发货原样，不要自己改。\n⚠️ 登录位置：打开 App Store，点右上角头像，先退出自己的账号，只在 App Store 头像处登录；不要登录设置/iCloud。\n⚠️ 提示升级账户安全/添加手机号时，点「其他选项」→「不升级/稍后设置」，不要绑自己的手机号。\n📦 交付：付款确认后自动发货，账号信息以实际交付内容为准，请保存好。\n🔐 安全：登录后先正常使用几天，再考虑修改密码；不要频繁切换 IP/设备。\n⚠️ 说明：个别账号可能有使用痕迹，介意慎拍。\n遇到问题联系客服：@TL8188\n✏️ 请选择数量，或直接输入数字。"],
["谷歌账号", "Gmail注册7天+ · 随机IP", 8.58, 999, "❞ 商品说明\n📧 Gmail注册7天+ · 随机IP\n• 注册时长：7天以上\n• 注册地区：随机IP（不指定国家）\n• 2FA：未标注带2FA，以实际交付为准\n• 适合：临时/备用、图便宜的；想稳一点选美国IP带2FA那款\n\n📦 交付：付款确认后自动发货，账号信息以实际交付内容为准，请逐项复制保存，不要整串粘贴登录。\n🔐 安全：登录后先正常使用几天，再修改密码，并绑定/更新2FA和辅助邮箱；改密提示无法验证身份时不要反复尝试，等几天后再改。不要频繁切换IP/设备，不要把账号密码发到客服聊天。\n⚠️ 说明：随机IP新环境登录更容易触发Google安全验证，按页面提示完成即可；不建议当重要长期号，介意慎拍。\n遇到问题联系客服：@TL8188\n✏️ 请选择数量，或直接输入数字。"],
["谷歌账号", "Gmail接码API · 非成品号", 5.07, 999, "❞ 商品说明\n📧 Gmail接码API · 非成品号\n• 类型：接码API（引流款），不是现成 Gmail 成品号\n• 用途：按交付信息里的链接/API 说明取码，配合自己注册使用\n• 售后：无售后，不懂接码、不会用的慎拍\n• 区别：这款 ¥5.07 是接码API/链接，自己注册、无售后；接码服务里的「Gmail 美国实卡接码 ¥12.87」是美国实卡号码，一次性10分钟没码自动退余额。想要实卡号码和没码退款，选 ¥12.87 那款；只图便宜、会用API再拍这款\n📦 交付：付款确认后自动发货，交付内容以实际到账为准，请保存好，不要把链接/API 发给任何人。\n⚠️ 说明：能不能注册成功受 Google 风控和你自己的网络环境影响，不保证注册结果；介意慎拍。\n遇到问题联系客服：@TL8188\n✏️ 请选择数量，或直接输入数字。"],
["Telegram", "美国 · 会员号 · 2-3天", 11.18, 0, "❞ 商品说明\n✈️ 美国 · 会员号 · 2-3天\n• 地区：美国\n• 时长/类型：会员2-3天（带会员）\n• 登录方式：手机号+验证码 / 扫码 / tdata / session / 直登链接，具体以发货为准\n⚠️ 购买前请确认登录方式和质保范围；交付后请及时登录保存。\n📦 交付：付款确认后自动发货，账号信息以实际交付内容为准，请保存好。\n🔐 安全：登录后先正常使用几天，再考虑修改密码；不要频繁切换 IP/设备。\n⚠️ 说明：个别账号可能有使用痕迹，介意慎拍。\n遇到问题联系客服：@TL8188\n✏️ 请选择数量，或直接输入数字。"],
["Telegram", "印尼 · 飞机号 · 1-5个月", 7.28, 999, "🛡️ 保修：1 天，自发货起计算\n包24小时首登。登录后请及时换绑自己的号码、改密码、开二步验证；未及时换绑或使用后被找回/被封，不售后。\n❞ 商品说明\n✈️ 印尼 · 飞机号 · 1-5个月\n• 地区：印尼（+62）\n• 账号时长：1-5 个月\n• 会员：普通号，不带会员\n• 登录方式：按交付信息登录（可能是取码链接/卡密/session，以实际交付为准）\n📦 交付：付款确认后自动发货，账号信息以实际交付内容为准，请保存好，不要把卡密/session 发给任何人。\n🔐 安全：登录后先正常使用几天，再设置/修改两步验证（2FA）并绑定邮箱；不要频繁切换 IP/设备。\n⚠️ 说明：个别账号可能有使用痕迹，介意慎拍。\n遇到问题联系客服：@TL8188\n✏️ 请选择数量，或直接输入数字。"],
["Telegram", "美国 · 飞机号 · 1-5个月", 10.27, 999, "🛡️ 保修：1 天，自发货起计算\n包24小时首登。登录后请及时换绑自己的号码、改密码、开二步验证；未及时换绑或使用后被找回/被封，不售后。\n❞ 商品说明\n✈️ 美国 · 飞机号 · 1-5个月\n• 地区：美国（+1）\n• 账号时长：1-5 个月\n• 会员：普通号，不带会员\n• 登录方式：按交付信息登录（可能是取码链接/卡密/session，以实际交付为准）\n📦 交付：付款确认后自动发货，账号信息以实际交付内容为准，请保存好，不要把卡密/session 发给任何人。\n🔐 安全：登录后先正常使用几天，再设置/修改两步验证（2FA）并绑定邮箱；不要频繁切换 IP/设备。\n⚠️ 说明：个别账号可能有使用痕迹，介意慎拍。\n遇到问题联系客服：@TL8188"],
["Telegram", "哥伦比亚 · 飞机号 · 1-2年", 11.57, 999, "🛡️ 保修：1 天，自发货起计算\n包24小时首登。登录后请及时换绑自己的号码、改密码、开二步验证；未及时换绑或使用后被找回/被封，不售后。\n❞ 商品说明\n✈️ 哥伦比亚 · 飞机号 · 1-2年\n• 地区：哥伦比亚（+57）\n• 账号时长：1-2 年\n• 会员：普通号，不带会员\n• 登录方式：按交付信息登录（可能是取码链接/卡密/session，以实际交付为准）\n📦 交付：付款确认后自动发货，账号信息以实际交付内容为准，请保存好，不要把卡密/session 发给任何人。\n🔐 安全：登录后先正常使用几天，再设置/修改两步验证（2FA）并绑定邮箱；不要频繁切换 IP/设备。\n⚠️ 说明：个别账号可能有使用痕迹，介意慎拍。\n遇到问题联系客服：@TL8188\n✏️ 请选择数量，或直接输入数字。"],
["Telegram", "美国 · 飞机号 · 1-2年", 16.77, 999, "🛡️ 保修：1 天，自发货起计算\n包24小时首登。登录后请及时换绑自己的号码、改密码、开二步验证；未及时换绑或使用后被找回/被封，不售后。\n❞ 商品说明\n✈️ 美国 · 飞机号 · 1-2年\n• 地区：美国（+1）\n• 账号时长：1-2 年\n• 会员：普通号，不带会员\n• 登录方式：按交付信息登录（可能是取码链接/卡密/session，以实际交付为准）\n📦 交付：付款确认后自动发货，账号信息以实际交付内容为准，请保存好，不要把卡密/session 发给任何人。\n🔐 安全：登录后先正常使用几天，再设置/修改两步验证（2FA）并绑定邮箱；不要频繁切换 IP/设备。\n⚠️ 说明：个别账号可能有使用痕迹，介意慎拍。\n遇到问题联系客服：@TL8188\n✏️ 请选择数量，或直接输入数字。"],
["X社媒", "X普通号·带2FA邮箱", 5.07, 999, "❞ 商品说明\nTwitter | 已启用2FA。已通过@hotmail.com/@outlook.com 邮箱验证，附带邮箱。附带Token。注册国家/地区：MIX。\n✏️ 请选择数量，或直接输入数字。"],
["X社媒", "X号·onet邮箱·带2FA", 7.67, 999, "🛡️ 保修：1 天，自发货起计算\n包24小时首登，非登录问题不售后。\n❞ 商品说明\n已绑定邮箱（onet.pl）的 Twitter 账号，已启用 2FA Key。邮箱为手动注册并已完成验证，已开启 2FA Key，登录方便。男女混合，IP 地址混合。\n✏️ 请选择数量，或直接输入数字。"],
["X社媒", "X美国真人号·带粉丝", 47.97, 999, "🛡️ 保修：1 天，自发货起计算\n包24小时首登，非登录问题不售后。\n❞ 商品说明\n账号-密码-2FA-CT0-Token-邮箱-邮箱密码\n✏️ 请选择数量，或直接输入数字。"],
["X社媒", "X日本真人号·带粉丝", 49.27, 999, "🛡️ 保修：1 天，自发货起计算\n包24小时首登，非登录问题不售后。\n❞ 商品说明\n账号-密码-2FA-CT0-Token-邮箱-邮箱密码\n✏️ 请选择数量，或直接输入数字。"],
["接码服务", "Claude 美国实卡接码", 7.67, 999, "🛡️ 保修：1 天，自发货起计算\n❞ 商品说明\n用于Claude注册绑手机号，不是成品号。美国实卡号码，自动发货。点进来选一次性或长效。一次性AT&T实卡号，10分钟没码自动退余额；长效T-Mobile实卡，最少21天，租期内反复收码，号码交付后不退款，没收到验证码也不退，能接受再拍。\n⚠️ 第一次没收到验证码别急，点「重新发送」，第二次一般就能收到。\n👇 选择接码类型：\n• 一次性：只收一次验证码，10分钟没码自动退余额\n• 长效：最少天数见按钮，租期内可反复收码；号码交付后不退款，没收到验证码也不退，能接受再拍"],
["接码服务", "Gmail 美国实卡接码", 12.87, 999, "🛡️ 保修：1 天，自发货起计算\n❞ 商品说明\n用于Gmail注册绑手机号，不是成品号。美国实卡号码，自动发货。点进来选一次性或长效。一次性AT&T实卡号，10分钟没码自动退余额；长效T-Mobile实卡，最少27天，租期内反复收码，号码交付后不退款，没收到验证码也不退，能接受再拍。\n⚠️ 第一次没收到验证码别急，点「重新发送」，第二次一般就能收到。\n👇 选择接码类型：\n• 一次性：只收一次验证码，10分钟没码自动退余额\n• 长效：最少天数见按钮，租期内可反复收码；号码交付后不退款，没收到验证码也不退，能接受再拍"],
["接码服务", "Instagram 美国实卡接码", 5.07, 999, "🛡️ 保修：1 天，自发货起计算\n❞ 商品说明\n用于Instagram注册绑手机号，不是成品号。美国实卡号码，自动发货。点进来选一次性或长效。一次性15分钟没码自动退余额；长效T-Mobile实卡，最少20天，租期内反复收码，号码交付后不退款，没收到验证码也不退，能接受再拍。一次性当前以随机运营商为主，成功率一般，没码自动退余额；想要更稳推荐长效，成功率更高。\n⚠️ 第一次没收到验证码别急，点「重新发送」，第二次一般就能收到。\n👇 选择接码类型：\n• 一次性：只收一次验证码，15分钟没码自动退余额\n• 长效：最少天数见按钮，租期内可反复收码；号码交付后不退款，没收到验证码也不退，能接受再拍"],
["接码服务", "Facebook 美国实卡接码", 11.57, 999, "🛡️ 保修：1 天，自发货起计算\n❞ 商品说明\n用于Facebook注册绑手机号，不是成品号。美国实卡号码，自动发货。点进来选一次性或长效。一次性AT&T实卡号，10分钟没码自动退余额；长效T-Mobile实卡，最少21天，租期内反复收码，号码交付后不退款，没收到验证码也不退，能接受再拍。\n⚠️ 第一次没收到验证码别急，点「重新发送」，第二次一般就能收到。\n👇 选择接码类型：\n• 一次性：只收一次验证码，10分钟没码自动退余额\n• 长效：最少天数见按钮，租期内可反复收码；号码交付后不退款，没收到验证码也不退，能接受再拍"],
["接码服务", "TikTok 美国实卡接码", 5.07, 999, "🛡️ 保修：1 天，自发货起计算\n❞ 商品说明\n用于TikTok注册绑手机号，不是成品号。美国实卡号码，自动发货。点进来选一次性或长效。一次性AT&T实卡号，15分钟没码自动退余额；长效T-Mobile实卡，最少16天，租期内反复收码，号码交付后不退款，没收到验证码也不退，能接受再拍。\n⚠️ 第一次没收到验证码别急，点「重新发送」，第二次一般就能收到。\n👇 选择接码类型：\n• 一次性：只收一次验证码，15分钟没码自动退余额\n• 长效：最少天数见按钮，租期内可反复收码；号码交付后不退款，没收到验证码也不退，能接受再拍"],
["接码服务", "Apple 美国实卡接码｜长效", 11.57, 999, "🛡️ 保修：1 天，自发货起计算\n❞ 商品说明\n用于注册美区Apple ID绑手机号，不是成品号。美国实卡号码，自动发货。Apple接码现在只售长效：T-Mobile实卡，最少21天，租期内反复收码，号码交付后不退款，没收到验证码也不退，能接受再拍\n⚠️ 第一次没收到验证码别急，点「重新发送」，第二次一般就能收到。\n👇 选择接码类型：\n• 长效：最少天数见按钮，租期内可反复收码；号码交付后不退款，没收到验证码也不退，能接受再拍"],
["IP专区", "美国ISP静态IP｜30天独享", 38.87, 0, "🛡️ 保修：交付后不退款；明显低速联系客服核实，可换1次。100GB公平使用，超量可能限速。\n❞ 商品说明\n🌐 美国ISP静态IP｜30天独享\n这是ISP静态IP，机房托管，检测可能显示Hosting/机房，不保证住宅判定，介意检测结果的不要买。\n✅ 一人一 IP、30天固定不变：不和别人共用，不会今天一个地区明天换一个地区，登录环境更稳定，也少了共享节点多人滥用带来的连带风控。\n✅ 为什么是这个价：便宜的几块钱多是共享节点，一条线路很多人挤；ISP 静态 IP 独享要单独占一个固定 IP 30天，成本本身就高。我们还包自动开通、小火箭/Clash 一键导入和售后核查，明显低速可申请换1次。\n付款后自动发货：IP、端口、账号、密码 + 小火箭 socks5 链接 + Clash 配置，导入就能用。适合 AI 工具、养号、跨境电商等需要固定 IP 的场景。\n⚠️ 请固定地区使用，别频繁换国家。100GB 公平使用，超量可能限速。每单限购1个，需要多个分开下单。交付后不退款。\n📖 配置方式：发货带小火箭 socks5 链接 + Clash 配置和完整教程。必须先有机场节点做代理链，没有机场节点不要买，这个IP不能单独当节点用。\n✏️ 本商品每单限购 1 件，点下方 1 继续。"],
["IP专区", "日本ISP静态IP｜30天独享", 40.04, 0, "🛡️ 保修：交付后不退款；明显低速联系客服核实，可换1次。100GB公平使用，超量可能限速。\n❞ 商品说明\n🌐 日本ISP静态IP｜30天独享\n这是ISP静态IP，机房托管，检测可能显示Hosting/机房，不保证住宅判定，介意检测结果的不要买。\n✅ 一人一 IP、30天固定不变：不和别人共用，不会今天一个地区明天换一个地区，登录环境更稳定，也少了共享节点多人滥用带来的连带风控。\n✅ 为什么是这个价：便宜的几块钱多是共享节点，一条线路很多人挤；ISP 静态 IP 独享要单独占一个固定 IP 30天，成本本身就高。我们还包自动开通、小火箭/Clash 一键导入和售后核查，明显低速可申请换1次。\n付款后自动发货：IP、端口、账号、密码 + 小火箭 socks5 链接 + Clash 配置，导入就能用。适合 AI 工具、养号、跨境电商等需要固定 IP 的场景。\n⚠️ 请固定地区使用，别频繁换国家。100GB 公平使用，超量可能限速。每单限购1个，需要多个分开下单。交付后不退款。\n📖 配置方式：发货带小火箭 socks5 链接 + Clash 配置和完整教程。必须先有机场节点做代理链，没有机场节点不要买，这个IP不能单独当节点用。\n✏️ 本商品每单限购 1 件，点下方 1 继续。"],
["IP专区", "新加坡ISP静态IP｜30天独享", 39.26, 0, "🛡️ 保修：交付后不退款；明显低速联系客服核实，可换1次。100GB公平使用，超量可能限速。\n❞ 商品说明\n🌐 新加坡ISP静态IP｜30天独享\n这是ISP静态IP，机房托管，检测可能显示Hosting/机房，不保证住宅判定，介意检测结果的不要买。\n✅ 一人一 IP、30天固定不变：不和别人共用，不会今天一个地区明天换一个地区，登录环境更稳定，也少了共享节点多人滥用带来的连带风控。\n✅ 为什么是这个价：便宜的几块钱多是共享节点，一条线路很多人挤；ISP 静态 IP 独享要单独占一个固定 IP 30天，成本本身就高。我们还包自动开通、小火箭/Clash 一键导入和售后核查，明显低速可申请换1次。\n付款后自动发货：IP、端口、账号、密码 + 小火箭 socks5 链接 + Clash 配置，导入就能用。适合 AI 工具、养号、跨境电商等需要固定 IP 的场景。\n⚠️ 请固定地区使用，别频繁换国家。100GB 公平使用，超量可能限速。每单限购1个，需要多个分开下单。交付后不退款。\n📖 配置方式：发货带小火箭 socks5 链接 + Clash 配置和完整教程。必须先有机场节点做代理链，没有机场节点不要买，这个IP不能单独当节点用。\n✏️ 本商品每单限购 1 件，点下方 1 继续。"],
["IP专区", "德国ISP静态IP｜30天独享", 38.48, 0, "🛡️ 保修：交付后不退款；明显低速联系客服核实，可换1次。100GB公平使用，超量可能限速。\n❞ 商品说明\n🌐 德国ISP静态IP｜30天独享\n这是ISP静态IP，机房托管，检测可能显示Hosting/机房，不保证住宅判定，介意检测结果的不要买。\n✅ 一人一 IP、30天固定不变：不和别人共用，不会今天一个地区明天换一个地区，登录环境更稳定，也少了共享节点多人滥用带来的连带风控。\n✅ 为什么是这个价：便宜的几块钱多是共享节点，一条线路很多人挤；ISP 静态 IP 独享要单独占一个固定 IP 30天，成本本身就高。我们还包自动开通、小火箭/Clash 一键导入和售后核查，明显低速可申请换1次。\n付款后自动发货：IP、端口、账号、密码 + 小火箭 socks5 链接 + Clash 配置，导入就能用。适合 AI 工具、养号、跨境电商等需要固定 IP 的场景。\n⚠️ 请固定地区使用，别频繁换国家。100GB 公平使用，超量可能限速。每单限购1个，需要多个分开下单。交付后不退款。\n📖 配置方式：发货带小火箭 socks5 链接 + Clash 配置和完整教程。必须先有机场节点做代理链，没有机场节点不要买，这个IP不能单独当节点用。\n✏️ 本商品每单限购 1 件，点下方 1 继续。"],
["IP专区", "香港ISP静态IP｜30天独享", 38.09, 0, "🛡️ 保修：交付后不退款；明显低速联系客服核实，可换1次。100GB公平使用，超量可能限速。\n❞ 商品说明\n🌐 香港ISP静态IP｜30天独享\n这是ISP静态IP，机房托管，检测可能显示Hosting/机房，不保证住宅判定，介意检测结果的不要买。\n✅ 一人一 IP、30天固定不变：不和别人共用，不会今天一个地区明天换一个地区，登录环境更稳定，也少了共享节点多人滥用带来的连带风控。\n✅ 为什么是这个价：便宜的几块钱多是共享节点，一条线路很多人挤；ISP 静态 IP 独享要单独占一个固定 IP 30天，成本本身就高。我们还包自动开通、小火箭/Clash 一键导入和售后核查，明显低速可申请换1次。\n付款后自动发货：IP、端口、账号、密码 + 小火箭 socks5 链接 + Clash 配置，导入就能用。适合 AI 工具、养号、跨境电商等需要固定 IP 的场景。\n⚠️ 请固定地区使用，别频繁换国家。100GB 公平使用，超量可能限速。每单限购1个，需要多个分开下单。交付后不退款。\n📖 配置方式：发货带小火箭 socks5 链接 + Clash 配置和完整教程。必须先有机场节点做代理链，没有机场节点不要买，这个IP不能单独当节点用。\n注意：香港 IP 可以用 Muse（已于2026年12月10日登陆香港），但不能用 ChatGPT，需要 ChatGPT 请选美国/日本/新加坡。\n✏️ 本商品每单限购 1 件，点下方 1 继续。"],
].map((p,i)=>({id:i+1,cat:p[0],name:p[1],price:p[2],stock:p[3],desc:p[4]}));
// 同步商品时改 PRODUCTS 必须同时改 PRODUCTS_VERSION，KV 里旧商品才会换新（会员/订单/设置不动）
const PRODUCTS_VERSION='2027-01-01-sync90';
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


// ---- 327 分销 API 自动发货（Key 只从 Cloudflare 环境变量 SHOP327_KEY 读取）----
const SHOP327_BASE='https://327shop.com/api/partner/v1/reseller';
const sleep327=ms=>new Promise(r=>setTimeout(r,ms));
async function shop327(env,method,path,body,extraHeaders){
const key=env&&env.SHOP327_KEY; if(!key) throw new Error('未配置 SHOP327_KEY');
const r=await fetch(SHOP327_BASE+path,{method,headers:{'Authorization':'Bearer '+key,'Content-Type':'application/json','User-Agent':'Mozilla/5.0',...(extraHeaders||{})},body:body!=null?JSON.stringify(body):undefined});
let d=null; try{d=await r.json();}catch(e){}
if(!r.ok){const msg=(d&&(d.message||d.error||d.detail))||('HTTP '+r.status);const err=new Error(r.status===402?'327余额不足：'+msg:msg);err.status=r.status;throw err;}
return d;
}
const norm327=t=>String(t||'').toLowerCase().replace(/[\s·｜|_\-—–()（）\[\],，.。:：/\\]+/g,'');
function catalogList327(d){
if(Array.isArray(d)) return d;
for(const k of ['products','items','catalog','data','list']) if(d&&Array.isArray(d[k])) return d[k];
if(d&&d.data&&typeof d.data==='object') return catalogList327(d.data);
return [];
}
function matchCatalog327(list,orderName){
const target=norm327(orderName); if(!target) return null;
const isBoost=/邀请码秒充|Muse助力/.test(orderName), isCdk=/CDK/i.test(orderName);
let best=null,bestScore=0;
for(const it of list){
const name=it.name||it.title||it.product_name||''; const n=norm327(name); if(!n) continue;
const kind=String(it.kind||it.type||'');
if(isBoost&&!(kind==='muse_boost'||/邀请码秒充|Muse助力/.test(name))) continue;
if(isCdk&&!(kind==='muse_cdk'||/CDK/i.test(name))) continue;
let score=0;
if(n===target) score=100;
else if(n.includes(target)||target.includes(n)) score=80+Math.min(n.length,target.length);
else{
const grams=t=>{const g=new Set();for(let i=0;i<t.length-1;i++)g.add(t.slice(i,i+2));return g;};
const a=grams(target),b=grams(n);let hit=0;a.forEach(g=>{if(b.has(g))hit++;});
score=a.size?Math.round(hit/a.size*70):0;
// 一次性/长效、地区等关键差异词不一致时扣分，避免配错
for(const w of ['一次性','长效','美国','日本','香港','韩国','新加坡','德国','台湾','加拿大','印尼','哥伦比亚','老号','新号','会员','半年','独享']) if(target.includes(w)!==n.includes(w)) score-=12;
}
if(score>bestScore){bestScore=score;best=it;}
}
return bestScore>=45?best:null;
}
const supplierOrder327=d=>(d&&(d.order||d.data))||d||{};
function credentialsText327(c){
if(c==null||c==='') return '';
if(typeof c==='string') return c;
if(Array.isArray(c)) return c.map(credentialsText327).filter(Boolean).join('\n');
if(typeof c==='object') return Object.entries(c).map(([k,v])=>k+': '+(typeof v==='object'?JSON.stringify(v):v)).join('\n');
return String(c);
}
function applySupplier327(o,so){
if(so.id!=null) o.supplierOrderId=String(so.id);
if(so.status) o.supplierStatus=String(so.status);
const cred=credentialsText327(so.credentials);
if(o.supplierStatus==='delivered'){
o.card=cred||o.card||'已直充到账（327已发货）';
o.status='已发货'; delete o.supplierError;
}else if(['pending','invalid_code','review'].includes(o.supplierStatus)){
o.status=o.pay==='balance'?'已付款待发货':'待发货';
o.supplierError=o.supplierStatus==='invalid_code'?'327：邀请码无效，改码后点确认发货重试':o.supplierStatus==='review'?'327：人工处理中':'327：处理中，稍后点确认发货刷新';
}else if(o.supplierStatus==='refunded'){
o.status=o.pay==='balance'?'已付款待发货':'待发货';
o.supplierError='327：已退款到分销余额，需人工处理';
}
return o;
}
async function pollSupplier327(env,o,times){
for(let i=0;i<times;i++){
if(o.supplierStatus!=='pending') break;
await sleep327(3000);
try{applySupplier327(o,supplierOrder327(await shop327(env,'GET','/orders/'+encodeURIComponent(o.supplierOrderId))));}
catch(e){o.supplierError='327查单失败：'+e.message;break;}
}
return o;
}
// 返回 true=已尝试327（成功/处理中/失败都记录在订单上）；false=无Key，走原手动发货
async function autoFulfill327(env,o){
if(!(env&&env.SHOP327_KEY)) return false;
if(o.type==='recharge') return false;
try{
if(o.supplierOrderId&&o.supplierStatus==='invalid_code'&&o.inviteCode){
applySupplier327(o,supplierOrder327(await shop327(env,'POST','/orders/'+encodeURIComponent(o.supplierOrderId)+'/invite-code',{invite_code:o.inviteCode})));
await pollSupplier327(env,o,3); return true;
}
if(o.supplierOrderId&&['pending','review'].includes(o.supplierStatus)){
applySupplier327(o,supplierOrder327(await shop327(env,'GET','/orders/'+encodeURIComponent(o.supplierOrderId))));
await pollSupplier327(env,o,3); return true;
}
if(o.supplierStatus==='delivered') return true;
const list=catalogList327(await shop327(env,'GET','/catalog'));
const item=matchCatalog327(list,o.productName||o.product||'');
if(!item) throw new Error('327目录未匹配到商品：'+(o.productName||o.product||''));
const pid=item.id!=null?item.id:item.product_id;
const body={product_id:pid,quantity:Math.max(1,parseInt(o.quantity)||1)};
if(o.inviteCode) body.invite_code=o.inviteCode;
else if(item.requires_invite_code) throw new Error('该商品需要邀请码，订单未填');
const d=await shop327(env,'POST','/orders',body,{'Idempotency-Key':'aishop-'+o.id});
applySupplier327(o,supplierOrder327(d));
await pollSupplier327(env,o,3);
}catch(e){
o.supplierError='327自动发货失败：'+e.message;
if(o.status!=='已发货') o.status=o.pay==='balance'?'已付款待发货':'待发货';
}
return true;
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
      const needInviteProd=prod=>/邀请码秒充|Muse助力|CDK/.test(prod.name);
      const doBotOrder=async(prod,pay,inviteCode,qty)=>{
        qty=Math.max(1,Math.min(100,parseInt(qty)||1)); if(/每单限购\s*1/.test(prod.desc||'')) qty=1; const total=+(prod.price*qty).toFixed(2);
        if(prod.stock<qty){await send('库存不足，仅剩 '+prod.stock,menu);return;}
        if(pay==='balance'&&m.balance<total){await send(`余额不足 ¥${m.balance}，需 ¥${total}，先扫码充值或直接扫码买`,menu);return;}
        if(pay==='balance'){m.balance=+(m.balance-total).toFixed(2);} prod.stock-=qty;
        const o={id:'O'+Date.now(),memberId:m.id,username:from.username?'@'+from.username:'tg'+from.id,product:prod.name,productName:prod.name,amount:total,quantity:qty,unitPrice:prod.price,pay,inviteCode:inviteCode||'',status:pay==='balance'?'待发货':'待付款',card:'',type:'product',queryCode:rnd(3),created:new Date().toISOString()};
        db.orders.push(o); if(pay==='balance') await autoFulfill327(env,o); await save();
        await notifyOwner(env,db,`🔔 新订单 ${o.id}\n商品：${prod.name} ×${qty}\n金额：¥${total}\n付款：${pay==='balance'?'钱包余额（已扣）':pay==='usdt'?'USDT（待付款）':'微信/支付宝扫码（待付款）'}\n客户：${o.username}${o.inviteCode?'\nMuse邀请码：'+o.inviteCode:''}`);
        const invLine=o.inviteCode?`\n邀请码：${o.inviteCode}`:'';
        if(pay==='balance') await send(`下单成功 ${o.id}\n${prod.name} ×${qty} ¥${total}${invLine}\n${o.status==='已发货'?'已发货：'+o.card:'客服发货 @TL8188'}`,menu);
        else if(pay==='usdt') await send(`订单 ${o.id}\n${prod.name} ×${qty} ¥${total}${invLine}\nUSDT TRC20 地址：\nTX6WzHruCTFdK8zMxVe7T9WCQnq9YL4gW1\n按实时汇率付等值USDT，付完联系客服 @TL8188`,menu);
        else{const qr=db.settings.wechatQr||db.settings.alipayQr; if(qr&&qr.startsWith('data:image')){await fetch(`https://api.telegram.org/bot${BOT}/sendPhoto`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({chat_id:chat,photo:qr,caption:`订单 ${o.id}\n${prod.name} ×${qty} ¥${total}${invLine}\n扫码付款备注订单号，付完联系客服 @TL8188`})});} else await send(`订单 ${o.id}\n${prod.name} ×${qty} ¥${total}${invLine}\n收款码未上传，联系客服付款 @TL8188`,menu);}
      };
      if(text==='/start'&&m.pendingInvite){delete m.pendingInvite;await save();}
      if(text&&m.pendingInvite&&text!=='/start'){const pend=m.pendingInvite;const prod=db.products.find(x=>x.id===pend.prodId);delete m.pendingInvite;if(!prod){await save();await send('商品已下架，请重新选购',menu);}else await doBotOrder(prod,pend.pay,text.trim(),pend.quantity||1);}
      else if(data==='wallet') await send(`钱包余额 ¥${m.balance}\n额度 ${m.quota} 次`,menu);
      else if(data==='me') await send(`账户 tg${from.id}\n余额 ¥${m.balance} 额度 ${m.quota}\n推广码 ${m.promo}`,menu);
      else if(data==='shop'){const cats=[...new Set(db.products.map(x=>x.cat))]; await send('选分类：',{inline_keyboard:cats.map(c=>[{text:c,callback_data:'cat:'+c}])});}
      else if(data&&data.startsWith('cat:')){const c=data.slice(4); await send(c+' 选商品：',{inline_keyboard:db.products.filter(x=>x.cat===c).map(x=>[{text:`${x.name} ¥${x.price}`,callback_data:'buy:'+x.id}])});}
      else if(data&&data.startsWith('buy:')){const parts=data.split(':');const prod=db.products.find(x=>x.id===+parts[1]); if(prod){const maxQ=/每单限购\s*1/.test(prod.desc||'')?1:Math.max(1,Math.min(prod.stock||1,100));let qty=Math.max(1,Math.min(maxQ,parseInt(parts[2])||1));const total=+(prod.price*qty).toFixed(2); await send(`${prod.name}\n单价 ¥${prod.price} 库存 ${prod.stock} 余额 ¥${m.balance}\n数量：${qty} 件，总价 ¥${total}${maxQ===1?'\n（每单限购1件）':''}`,{inline_keyboard:[[{text:'➖',callback_data:'buy:'+prod.id+':'+Math.max(1,qty-1)},{text:qty+' 件',callback_data:'buy:'+prod.id+':'+qty},{text:'➕',callback_data:'buy:'+prod.id+':'+Math.min(maxQ,qty+1)}],[1,3,5,10].filter(n=>n<=maxQ).map(n=>({text:n+'件',callback_data:'buy:'+prod.id+':'+n})),[{text:'💰余额支付 ¥'+total,callback_data:'payb:'+prod.id+':'+qty}],[{text:'📱微信/支付宝扫码 ¥'+total,callback_data:'payq:'+prod.id+':'+qty}],[{text:'💵USDT支付 ¥'+total,callback_data:'payu:'+prod.id+':'+qty}]]});}}
      else if(data&&/^pay[bqu]:/.test(data)){const parts=data.split(':');const prod=db.products.find(x=>x.id===+parts[1]);const qty=Math.max(1,parseInt(parts[2])||1);const pay=data[3]==='b'?'balance':data[3]==='q'?'qr':'usdt';if(!prod) await send('商品不存在',menu);else if(needInviteProd(prod)){m.pendingInvite={prodId:prod.id,pay,quantity:qty};await save();await send(`「${prod.name}」×${qty} 是直充商品，需要你的邀请码。\n请直接回复发送你的 Muse 邀请码（只发邀请码本身），收到后我再生成订单。发 /start 可取消。`);}else await doBotOrder(prod,pay,'',qty);}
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
        let quantity=parseInt(b.quantity); if(!Number.isInteger(quantity)||quantity<1) quantity=1; if(/每单限购\s*1/.test(prod.desc||'')) quantity=1; if(quantity>100) return json({error:'单笔最多100件'},400); if(prod.stock<quantity) return json({error:'库存不足，仅剩'+prod.stock},400); const total=+(prod.price*quantity).toFixed(2);
        const inviteCode=(b.inviteCode||'').trim();
        if(/邀请码秒充|Muse助力|CDK/.test(prod.name)&&!inviteCode) return json({error:'请填写你的Muse邀请码'},400);
        if(b.pay==='balance'){
          if(!me) return json({error:'余额付款需登录'},401);
          if(me.balance<total) return json({error:'余额不足，需¥'+total},400);
          me.balance=+(me.balance-total).toFixed(2);
        }
        const o={id:'O'+Date.now(),type:'product',memberId:me?me.id:'',username:me?me.username:(b.contact||'游客'),productId:prod.id,productName:prod.name,amount:total,quantity,unitPrice:prod.price,pay:b.pay||'wechat',promo:b.promo||'',inviteCode,status:b.pay==='balance'?'已付款待发货':'待付款',queryCode:rnd(3),card:'',created:new Date().toISOString()};
        prod.stock-=quantity; db.orders.push(o); if(b.pay==='balance') await autoFulfill327(env,o);
        if(b.promo){const inv=db.members.find(x=>x.promo===b.promo); if(inv) inv.commission=+(inv.commission+total*0.25).toFixed(2);}
        await save();
        await notifyOwner(env,db,`🔔 新订单 ${o.id}\n商品：${o.productName} ×${o.quantity||1}\n金额：¥${o.amount}\n付款：${PAY_LABEL[o.pay]||o.pay}${o.pay==='balance'?'（已扣）':'（待付款）'}\n客户：${o.username}${b.contact&&b.contact!==o.username?' / '+b.contact:''}${o.inviteCode?'\nMuse邀请码：'+o.inviteCode:''}`);
        return json({order:o});
      }
      if(p==='/api/query'){
        const o=db.orders.find(x=>x.id===b.id&&x.queryCode===b.code);
        if(!o) return json({error:'订单号或查询码错误'},404); if(o.supplierOrderId&&['pending','review'].includes(o.supplierStatus)&&env.SHOP327_KEY){try{applySupplier327(o,supplierOrder327(await shop327(env,'GET','/orders/'+encodeURIComponent(o.supplierOrderId))));await save();}catch(e){}}
        return json({order:o});
      }
      if(p.startsWith('/api/admin/')){
        if(request.headers.get('x-admin')!==ADMIN_PASSWORD) return json({error:'后台密码错误'},401);
        if(p==='/api/admin/data') return json({products:db.products,orders:db.orders,members:db.members.map(pub),settings:db.settings,stats:{orders:db.orders.length,members:db.members.length,sales:+db.orders.filter(o=>o.status.includes('已')).reduce((s,o)=>s+o.amount,0).toFixed(2)}});
        if(p==='/api/admin/product'){const prod=db.products.find(x=>x.id===+b.id); if(prod){if(b.price!=null)prod.price=+b.price; if(b.stock!=null)prod.stock=+b.stock; if(b.name)prod.name=b.name;} await save(); return json({ok:true});}
        if(p==='/api/admin/ship'){
          const o=db.orders.find(x=>x.id===b.id); if(!o) return json({error:'订单不存在'},404);
          if(o.type==='recharge'){const m=db.members.find(x=>x.id===o.memberId); if(m)m.balance=+(m.balance+o.amount).toFixed(2); o.status='已到账';}
          else if(b.card){o.status='已发货'; o.card=b.card; delete o.supplierError;} else if(await autoFulfill327(env,o)){} else{o.status='已发货'; o.card='CARD-'+rnd(6).toUpperCase();}
          await save(); return json({order:o});
        }
        if(p==='/api/admin/member'){const m=db.members.find(x=>x.id===b.id); if(m){if(b.balance!=null)m.balance=+b.balance; if(b.quota!=null)m.quota=+b.quota;} await save(); return json({ok:true});}
        if(p==='/api/admin/settings'){Object.assign(db.settings,b); await save(); return json({ok:true});}
      }
      return json({error:'not found'},404);
    }catch(e){ return json({error:String(e)},500); }
  }
};
