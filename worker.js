
// AI商店 Cloudflare Workers 单文件版
// 部署: wrangler deploy ; 后台密码: wrangler secret put ADMIN_PASSWORD
// 持久化: 绑定 KV 命名空间为 DB 后数据存 KV(JSON键 "db")，未绑定则内存（重启/回收后重置）
const HTML = "<!doctype html><html lang=\"zh\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>AI商店</title>\n<style>body{font-family:system-ui;margin:0;background:#0f1115;color:#eee}header{padding:16px;background:#171b22;position:sticky;top:0}h1{margin:0;font-size:22px}.sub{color:#9aa;font-size:13px}nav{display:flex;gap:8px;overflow:auto;padding:10px 16px}button{background:#232833;color:#eee;border:1px solid #333;border-radius:20px;padding:7px 14px;cursor:pointer}button.on{background:#f5c518;color:#111}.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:12px;padding:16px}.card{background:#171b22;border:1px solid #262c38;border-radius:14px;padding:14px}.price{color:#f5c518;font-size:20px;font-weight:700}.buy{background:#f5c518;color:#111;width:100%;margin-top:10px;border-radius:10px;padding:10px;font-weight:700}input,select{width:100%;padding:10px;margin:6px 0;border-radius:8px;border:1px solid #333;background:#0f1115;color:#eee;box-sizing:border-box}.modal{position:fixed;inset:0;background:#000a;display:none;align-items:center;justify-content:center}.box{background:#171b22;padding:20px;border-radius:16px;width:min(440px,92vw);max-height:90vh;overflow:auto}.qr{width:220px;height:220px;object-fit:contain;background:#fff;border-radius:10px;display:block;margin:10px auto}section{padding:16px}table{width:100%;font-size:13px}td,th{padding:6px;border-bottom:1px solid #262c38;text-align:left}</style></head>\n<body><header><h1>🤖 AI商店</h1><div class=\"sub\">AI账号与虚拟产品 · 自动发货 · 客服 <span id=\"svc\"></span> <a href=\"https://qm.qq.com/q/mIdN1RlSyA\" target=\"_blank\" style=\"color:#12b7f5;text-decoration:none;font-weight:700\">🐧QQ联系</a> <a href=\"https://t.me/TL8188\" target=\"_blank\" style=\"color:#229ed9;text-decoration:none;font-weight:700\">✈️TG联系</a> <span style=\"color:#26a17b;font-weight:700\">💵支持USDT</span></div>\n<div style=\"margin-top:10px\"><button onclick=\"show('shop')\">商店</button> <button onclick=\"show('account')\">我的账户</button> <button onclick=\"show('query')\">查订单</button> <button onclick=\"show('admin')\">后台</button> <span id=\"who\"></span></div></header>\n<div id=\"shop\"><nav id=\"cats\"></nav><div class=\"grid\" id=\"grid\"></div></div>\n<section id=\"account\" style=\"display:none\"></section>\n<section id=\"query\" style=\"display:none\"><h3>查订单</h3><input id=\"qid\" placeholder=\"订单号\"><input id=\"qcode\" placeholder=\"查询码\"><button class=\"buy\" onclick=\"queryOrder()\">查询</button><pre id=\"qres\"></pre></section>\n<section id=\"admin\" style=\"display:none\"></section>\n<div class=\"modal\" id=\"modal\"><div class=\"box\" id=\"mbox\"></div></div>\n<script>\nlet shop,cat='全部',token=localStorage.token||'',me=null;\nconst $=id=>document.getElementById(id);\nasync function api(p,m='GET',b,h={}){const r=await fetch(p,{method:m,headers:{'Content-Type':'application/json',Authorization:'Bearer '+token,...h},body:b?JSON.stringify(b):undefined});const j=await r.json();if(!r.ok)throw j.error||'失败';return j}\nfunction show(s){['shop','account','query','admin'].forEach(x=>$(x).style.display=x===s?'block':'none');if(s==='account')renderAccount();if(s==='admin')renderAdmin()}\nasync function load(){shop=await api('/api/shop');$('svc').textContent=shop.settings.service;const cats=['全部',...new Set(shop.products.map(p=>p.cat))];\n $('cats').innerHTML=cats.map(c=>`<button class=\"${c===cat?'on':''}\" onclick=\"cat='${c}';load()\">${c}</button>`).join('');\n $('grid').innerHTML=shop.products.filter(p=>cat==='全部'||p.cat===cat).map(p=>`<div class=\"card\"><div class=\"sub\">${p.cat} · 库存${p.stock}</div><h3>${p.name}</h3><div class=\"sub\" style=\"white-space:pre-line\">${p.desc}</div><div class=\"price\">¥${p.price}</div><button class=\"buy\" onclick=\"buy(${p.id})\">购买</button></div>`).join('');\n if(token){try{me=(await api('/api/me')).member;$('who').textContent=me.username+' 余额¥'+me.balance}catch{token='';localStorage.token=''}}}\nfunction modal(h){$('mbox').innerHTML=h;$('modal').style.display='flex'}\nfunction closeM(){$('modal').style.display='none';load()}\nfunction chgQty(d,price){const q=$('qty');if(d===0&&q.value===''){$('total').textContent='¥0.00';return}let v=(parseInt(q.value)||1)+d;v=Math.max(1,Math.min(window._maxQ||100,v));q.value=v;$('total').textContent='¥'+(price*v).toFixed(2)}\nfunction buy(id){const p=shop.products.find(x=>x.id===id);const maxQ=/每单限购\s*1/.test(p.desc||'')?1:Math.max(1,Math.min(p.stock||1,100));window._maxQ=maxQ;modal(`<h3>${p.name}</h3><div class=\"price\">¥${p.price} <span class=\"sub\">/件 · 库存${p.stock}</span></div>\n <div style=\"display:flex;align-items:center;gap:8px;margin:8px 0\"><span>数量</span><button type=\"button\" onclick=\"chgQty(-1,${p.price})\">−</button><input id=\"qty\" type=\"number\" min=\"1\" max=\"${maxQ}\" value=\"1\" style=\"width:80px;text-align:center\" oninput=\"chgQty(0,${p.price})\"><button type=\"button\" onclick=\"chgQty(1,${p.price})\">+</button><span>总价 <b id=\"total\" style=\"color:#f5c518\">¥${p.price}</b></span></div>${maxQ===1?'<div class=\"sub\">本商品每单限购1件</div>':''}\n <input id=\"contact\" placeholder=\"联系方式（游客必填）\">${/邀请码秒充|CDK/.test(p.name)?'<input id=\"inviteCode\" placeholder=\"你的Muse邀请码（必填，直充到这个码）\">':''}<input id=\"promo\" placeholder=\"推广码（选填）\">\n <select id=\"pay\"><option value=\"wechat\">微信支付</option><option value=\"alipay\">支付宝</option><option value=\"balance\">钱包余额</option><option value=\"usdt\">USDT (TRC20)</option></select>\n <button class=\"buy\" onclick=\"doBuy(${id})\">提交订单</button><button onclick=\"closeM()\">取消</button>`)}\nasync function doBuy(id){const ic=$('inviteCode');if(ic&&!ic.value.trim()){alert('请填写你的Muse邀请码');ic.focus();return}try{const pay=$('pay').value;const quantity=Math.max(1,parseInt($('qty').value)||1);const {order}=await api('/api/order','POST',{productId:id,quantity,pay,contact:$('contact').value,promo:$('promo').value,inviteCode:ic?ic.value.trim():''});payView(order,pay)}catch(e){alert(e)}}\nfunction payView(o,pay){const qr=pay==='wechat'?shop.settings.wechatQr:pay==='alipay'?shop.settings.alipayQr:'';\n const acc=pay==='wechat'?shop.settings.wechatAccount:shop.settings.alipayAccount;\n modal(`<h3>订单 ${o.id}</h3><p>${o.productName||''}${o.quantity>1?' ×'+o.quantity:''}</p><p>应付 ¥${o.amount} · 查询码 <b>${o.queryCode}</b>（保存好）</p>\n ${pay==='usdt'?'<p>USDT TRC20 地址：<br><b>TX6WzHruCTFdK8zMxVe7T9WCQnq9YL4gW1</b><br>按实时汇率付等值USDT，付完联系客服</p>':pay==='balance'?'<p>余额已扣，等待发货，凭订单号+查询码查卡密。</p>':qr?`<img class=\"qr\" src=\"${qr}\"><p>扫码付款，备注订单号 ${o.id}</p>${acc?'<p>'+acc+'</p>':''}`:'<p>收款码还没上传，找客服确认付款 '+shop.settings.service+'</p>'}\n <button class=\"buy\" onclick=\"closeM()\">完成</button>`)}\nasync function queryOrder(){try{const {order}=await api('/api/query','POST',{id:$('qid').value,code:$('qcode').value});$('qres').textContent=JSON.stringify(order,null,2)}catch(e){alert(e)}}\nasync function renderAccount(){if(!me){$('account').innerHTML=`<h3>登录 / 注册</h3><input id=\"u\" placeholder=\"用户名\"><input id=\"pw\" type=\"password\" placeholder=\"密码\"><input id=\"inv\" placeholder=\"邀请/推广码（选填）\">\n <button class=\"buy\" onclick=\"auth('/api/login')\">登录</button><button class=\"buy\" onclick=\"auth('/api/register')\">注册（送1次额度）</button>`;return}\n const {orders}=await api('/api/me');\n $('account').innerHTML=`<h3>${me.username}</h3><p>钱包余额 ¥${me.balance} · 额度 ${me.quota}次 · 佣金 ¥${me.commission}</p>\n <p>我的推广码 <b>${me.promo}</b>（拉1人+3次，佣金25%）</p>\n <button onclick=\"logout()\">退出</button>\n <h4>钱包充值（只购店内，不退款）</h4>${[5,10,20,50].map(a=>`<button onclick=\"recharge(${a})\">¥${a}</button>`).join(' ')}\n <h4>我的订单</h4><table>${orders.map(o=>`<tr><td>${o.id}</td><td>${o.productName||'充值'}${o.quantity>1?' ×'+o.quantity:''}</td><td>¥${o.amount}</td><td>${o.status}</td><td>${o.card||''}</td></tr>`).join('')}</table>`}\nasync function auth(p){try{const r=await api(p,'POST',{username:$('u').value,password:$('pw').value,invite:$('inv').value});token=r.token;localStorage.token=token;me=r.member;load();renderAccount()}catch(e){alert(e)}}\nfunction logout(){token='';me=null;localStorage.token='';load();renderAccount()}\nasync function recharge(a){const pay=prompt('付款方式 wechat/alipay','wechat');try{const {order}=await api('/api/recharge','POST',{amount:a,pay});payView(order,pay)}catch(e){alert(e)}}\nasync function renderAdmin(){const pw=sessionStorage.admin||prompt('后台密码');if(!pw)return;sessionStorage.admin=pw;\n try{const d=await api('/api/admin/data','GET',null,{'x-admin':pw});window._admin=d;\n $('admin').innerHTML=`<h3>后台</h3><p>订单${d.stats.orders} 会员${d.stats.members} 已收款¥${d.stats.sales}</p>\n <h4>收款码上传</h4>微信<input type=\"file\" accept=\"image/*\" onchange=\"upQr(this,'wechatQr')\">支付宝<input type=\"file\" accept=\"image/*\" onchange=\"upQr(this,'alipayQr')\">\n <input id=\"svcIn\" placeholder=\"客服\" value=\"${d.settings.service}\"><button onclick=\"saveSettings()\">保存客服</button>\n <h4>订单</h4><table>${d.orders.map(o=>`<tr><td>${o.id}</td><td>${o.username}</td><td>${o.productName||'充值'}${o.quantity>1?' ×'+o.quantity:''}</td><td>¥${o.amount}</td><td>${o.pay}</td><td>${o.status}</td><td>${o.inviteCode?'邀请码:'+o.inviteCode:''}${o.supplierOrderId?'<br>327单:'+o.supplierOrderId+' '+(o.supplierStatus||''):''}${o.supplierError?'<br><span style=\"color:#f66\">'+String(o.supplierError).replace(/</g,'&lt;')+'</span>':''}</td><td><button onclick=\"ship('${o.id}')\">确认到账/发货</button></td></tr>`).join('')}</table>\n <h4>会员</h4><table>${d.members.map(m=>`<tr><td>${m.username}</td><td>余额<input id=\"bal-${m.id}\" value=\"${m.balance}\" style=\"width:80px\"></td><td>额度<input id=\"quo-${m.id}\" value=\"${m.quota}\" style=\"width:60px\"></td><td><button onclick=\"saveMember('${m.id}')\">保存</button></td></tr>`).join('')}</table>\n <h4>商品改价/库存</h4><table>${d.products.map(p=>`<tr><td>${p.name}</td><td><input id=\"pr-${p.id}\" value=\"${p.price}\" style=\"width:80px\"></td><td><input id=\"st-${p.id}\" value=\"${p.stock}\" style=\"width:70px\"></td><td><button onclick=\"saveProd(${p.id})\">保存</button></td></tr>`).join('')}</table>`;\n }catch(e){alert(e);sessionStorage.admin=''}}\nconst ah=()=>({'x-admin':sessionStorage.admin});\nasync function ship(id){const card=prompt('卡密（留空自动发货：已配327走327，未配自动生成）','');await api('/api/admin/ship','POST',{id,card},ah());renderAdmin()}\nasync function saveProd(id){await api('/api/admin/product','POST',{id,price:+$('pr-'+id).value,stock:+$('st-'+id).value},ah());alert('已保存');load()}\nasync function saveMember(id){await api('/api/admin/member','POST',{id,balance:+$('bal-'+id).value,quota:+$('quo-'+id).value},ah());alert('已保存')}\nasync function saveSettings(){await api('/api/admin/settings','POST',{service:$('svcIn').value},ah());alert('已保存');load()}\nfunction upQr(input,key){const f=input.files[0];const r=new FileReader();r.onload=async()=>{await api('/api/admin/settings','POST',{[key]:r.result},ah());alert('收款码已上传');load()};r.readAsDataURL(f)}\nload();\n</script></body></html>\n";
const PRODUCTS=[
["ChatGPT", "ChatGPT Plus 菲区直充", 146.52, 3, "🛡️ 保修：卡密本身无效可退换；账号状态不符合不支持退款\n卡密本身无效联系客服@TL8188，可退换；因账号状态不符合导致无法兑换，不支持退款。\n❞ 商品说明\n菲律宾区直充，付款后自动发卡密，按使用教程到兑换网址自助兑换到你自己的账号。\n要求：当前为免费个人账号，无生效中的 Go/Plus/Pro/Team 套餐；兑换处理期间不要退出登录、不要改密码、不要自己操作订阅。\n卡密只发给你本人，不要转发；兑换时只需提供会话信息，不需要密码。\n⚠️ 卡密发出即视为交付，兑换前请确认账号为免费个人账号且无生效套餐；因账号状态不符合导致无法兑换，不支持退款。\n🤝 量大批发：长期拿货 / B端合作私聊客服@TL8188，报预计数量拿批发价。\n✏️ 请选择数量，或直接输入数字。"],
["Muse", "Muse 邀请码秒充（1次=10亿 token）", 0.35, 0, "🛡️ 保修：1 天，自发货起计算\n包24小时首登，非登录问题不售后。\n❞ 商品说明\n🤖 Muse 邀请码秒充（1次=10亿 token）\n• ⚠️新注册账号有几率被风控，建议使用老号/常用号\n• 1次=10亿 token，付款后自动发货，按教程兑换到自己账号\n📦 交付：付款确认后自动发货，账号信息以实际交付内容为准，请保存好。\n🛡️ 质保：包 24 小时首登，交付后请第一时间登录检查；非登录问题不售后。\n🔐 安全：登录后先正常使用几天，不要频繁切换 IP/设备。\n⚠️ 说明：个别账号可能有使用痕迹，介意慎拍。\n遇到问题联系客服：@TL8188"],
["Muse", "Muse 绝版310亿账户", 23.27, 0, "🛡️ 保修：1 小时，自发货起计算\n包1小时首登，非登录问题不售后。\n❞ 商品说明\n🚀 发货即310亿，无需补齐，登录就能用。\n⚠️ 重要：本商品为独立账号，不能把310亿转到自己的 Muse 账号；额度以发货时为准，后续使用消耗正常减少。\n⚠️ 使用须知：登录后正常使用，不要频繁切换设备 / IP，不要共享账号；账号触发平台风控、违规使用或自行修改资料导致异常，不在质保范围内。\n⚠️ 请勿自行修改密码、绑定邮箱或开启双重验证；如需修改，请先联系客服确认，修改后可能影响售后处理。\n⚠️ 网络：尽量固定节点地区和设备使用；频繁换节点、换设备、异地登录容易触发验证。\n⚠️ 登录方式：按交付信息登录（可能是账号密码/取码链接/session，以实际交付为准）。登录时如遇验证码/风控验证，先截图联系客服处理，不要反复重试；不要填银行卡信息、不要拍照验证。\n💡 前2-3天每天登录用一下、保持固定节点，系统更容易熟悉你，后面用起来更顺。真跳验证别慌，停手截图找客服，回到上次成功登录的手机和节点再试。\n本商品为独立账号，额度和使用规则以平台页面显示为准。\n一、登录方式\n① 先登录邮箱（按发货信息）\n② 在邮箱里搜索 Muse\n③ 点击邮件里的 Muse 登录链接\n④ 选择 Continue with email\n⑤ 如需验证码，回到邮箱查看最新验证码\n二、售后说明\n• 质保时间：1小时\n• 收到商品后请立即登录检查，确认账号正常、额度无误\n• 质保期内出现无法登录、额度异常等问题，请第一时间联系客服\n• 因个人操作、网络环境、频繁切换设备/IP、修改资料或平台风控导致的异常，不在质保范围内\n• 本商品属于虚拟商品，发出后不支持无理由退款\n三、注意事项\n本商品发货即310亿，无需补齐，登录就能用。\n🔴 收到后请先确认账号和额度，确认无误后再进行其他操作。\n✏️ 请选择数量，或直接输入数字。"],
["Muse", "Muse 10亿成品号", 0.78, 0, "🛡️ 保修：1 小时，自发货起计算\n包1小时首登，非登录问题不售后。\n❞ 商品说明\nMuse 独立账号，10亿 token，成品号，登录即可使用。\n⚠️ 这是独立账号，额度不能转到自己的 Muse 账号。\n• 仅包1小时首登，超出后无法售后\n• 每单限购 1 件\n• 登录方式：发货后自动给 Muse 邮箱链接，点开即可使用（免邮箱验证码直登）\n• 💡 前2-3天每天登录用一下、保持固定节点，系统更容易熟悉你，后面用起来更顺。真跳验证别慌，停手截图找客服，回到上次成功登录的手机和节点再试。\n• 页面可能延迟显示额度，先对话一轮或刷新再看\n• 前3天不要改账号名、头像等资料，不要添加/删除邀请码，不要改绑邮箱或密码，否则影响售后。\n• 请勿自行修改密码、绑定邮箱或开启双重验证；如需修改，请先联系客服确认，修改后可能影响售后处理。\n遇到问题联系客服 @TL8188。\n✏️ 本商品每单限购 1 件，点下方 1 继续。"],
["Muse", "Muse 30次母卡 CDK（300亿 token）", 9.33, 0, "🛡️ 保修：1 天，自发货起计算\n包24小时首登，非登录问题不售后。\n❞ 商品说明\n🤖 Muse 30次母卡 CDK（300亿 token）\n• 30次母卡 CDK，合计300亿 token\n• 付款后自动发货，按教程兑换使用\n📦 交付：付款确认后自动发货，账号信息以实际交付内容为准，请保存好。\n🛡️ 质保：包 24 小时首登，交付后请第一时间登录检查；非登录问题不售后。\n🔐 安全：登录后先正常使用几天，不要频繁切换 IP/设备。\n⚠️ 说明：个别账号可能有使用痕迹，介意慎拍。\n遇到问题联系客服：@TL8188"],
["苹果ID", "美区 · 苹果ID · 半年", 11.57, 999, "🛡️ 保修：1 天，自发货起计算\n包24小时首登，非登录问题不售后。\n❞ 商品说明\n🍎 美区 · 苹果ID · 半年\n• 地区：美区\n• 时长/类型：半年号，带密保，可下载 APP，没开IC\n• 登录方式：只在 App Store 登录下载，不要登录 iCloud/设置\n⚠️ 复制提醒：账号和密码分别复制、分别粘贴，不要复制整串；不要带 ----、标签、密保或生日，密码大小写按发货原样，不要自己改。\n⚠️ 登录位置：打开 App Store，点右上角头像，先退出自己的账号，只在 App Store 头像处登录；不要登录设置/iCloud。\n⚠️ 提示升级账户安全/添加手机号时，点「其他选项」→「不升级/稍后设置」，不要绑自己的手机号。\n📦 交付：付款确认后自动发货，账号信息以实际交付内容为准，请保存好。\n🛡️ 质保：包 24 小时首登，交付后请第一时间登录检查；非登录问题不售后。\n🔐 安全：登录后先正常使用几天，再考虑修改密码；不要频繁切换 IP/设备。\n⚠️ 说明：个别账号可能有使用痕迹，介意慎拍。\n遇到问题联系客服：@TL8188\n✏️ 请选择数量，或直接输入数字。"],
["苹果ID", "美区 · 苹果ID · 半年 · 带小火箭", 34.97, 999, "🛡️ 保修：1 天，自发货起计算\n包24小时首登，非登录问题不售后。\n❞ 商品说明\n🍎 美区 · 苹果ID · 半年\n• 地区：美区\n• 时长/类型：半年号，带密保，可下载 APP，带小火箭，没开IC\n• 登录方式：只在 App Store 登录下载，不要登录 iCloud/设置\n⚠️ 复制提醒：账号和密码分别复制、分别粘贴，不要复制整串；不要带 ----、标签、密保或生日，密码大小写按发货原样，不要自己改。\n⚠️ 登录位置：打开 App Store，点右上角头像，先退出自己的账号，只在 App Store 头像处登录；不要登录设置/iCloud。\n⚠️ 提示升级账户安全/添加手机号时，点「其他选项」→「不升级/稍后设置」，不要绑自己的手机号。\n📦 交付：付款确认后自动发货，账号信息以实际交付内容为准，请保存好。\n🛡️ 质保：包 24 小时首登，交付后请第一时间登录检查；非登录问题不售后。\n🔐 安全：登录后先正常使用几天，再考虑修改密码；不要频繁切换 IP/设备。\n⚠️ 说明：个别账号可能有使用痕迹，介意慎拍。\n遇到问题联系客服：@TL8188\n✏️ 请选择数量，或直接输入数字。"],
["苹果ID", "香港 · 苹果ID · 半年", 10.14, 999, "🛡️ 保修：1 天，自发货起计算\n包24小时首登，非登录问题不售后。\n❞ 商品说明\n🍎 香港 · 苹果ID · 半年\n• 地区：香港\n• 时长/类型：半年号，带密保，可下载 APP，没开IC\n• 登录方式：只在 App Store 登录下载，不要登录 iCloud/设置\n⚠️ 复制提醒：账号和密码分别复制、分别粘贴，不要复制整串；不要带 ----、标签、密保或生日，密码大小写按发货原样，不要自己改。\n⚠️ 登录位置：打开 App Store，点右上角头像，先退出自己的账号，只在 App Store 头像处登录；不要登录设置/iCloud。\n⚠️ 提示升级账户安全/添加手机号时，点「其他选项」→「不升级/稍后设置」，不要绑自己的手机号。\n📦 交付：付款确认后自动发货，账号信息以实际交付内容为准，请保存好。\n🛡️ 质保：包 24 小时首登，交付后请第一时间登录检查；非登录问题不售后。\n🔐 安全：登录后先正常使用几天，再考虑修改密码；不要频繁切换 IP/设备。\n⚠️ 说明：个别账号可能有使用痕迹，介意慎拍。\n遇到问题联系客服：@TL8188\n✏️ 请选择数量，或直接输入数字。"],
["苹果ID", "日本 · 苹果ID · 半年", 11.05, 999, "🛡️ 保修：1 天，自发货起计算\n包24小时首登，非登录问题不售后。\n❞ 商品说明\n🍎 日本 · 苹果ID · 半年\n• 地区：日本\n• 时长/类型：半年号，带密保，可下载 APP，没开IC\n• 登录方式：只在 App Store 登录下载，不要登录 iCloud/设置\n⚠️ 复制提醒：账号和密码分别复制、分别粘贴，不要复制整串；不要带 ----、标签、密保或生日，密码大小写按发货原样，不要自己改。\n⚠️ 登录位置：打开 App Store，点右上角头像，先退出自己的账号，只在 App Store 头像处登录；不要登录设置/iCloud。\n⚠️ 提示升级账户安全/添加手机号时，点「其他选项」→「不升级/稍后设置」，不要绑自己的手机号。\n📦 交付：付款确认后自动发货，账号信息以实际交付内容为准，请保存好。\n🛡️ 质保：包 24 小时首登，交付后请第一时间登录检查；非登录问题不售后。\n🔐 安全：登录后先正常使用几天，再考虑修改密码；不要频繁切换 IP/设备。\n⚠️ 说明：个别账号可能有使用痕迹，介意慎拍。\n遇到问题联系客服：@TL8188\n✏️ 请选择数量，或直接输入数字。"],
["苹果ID", "韩国 · 苹果ID · 半年", 9.88, 999, "🛡️ 保修：1 天，自发货起计算\n包24小时首登，非登录问题不售后。\n❞ 商品说明\n🍎 韩国 · 苹果ID · 半年\n• 地区：韩国\n• 时长/类型：半年号，带密保，可下载 APP，没开IC\n• 登录方式：只在 App Store 登录下载，不要登录 iCloud/设置\n⚠️ 复制提醒：账号和密码分别复制、分别粘贴，不要复制整串；不要带 ----、标签、密保或生日，密码大小写按发货原样，不要自己改。\n⚠️ 登录位置：打开 App Store，点右上角头像，先退出自己的账号，只在 App Store 头像处登录；不要登录设置/iCloud。\n⚠️ 提示升级账户安全/添加手机号时，点「其他选项」→「不升级/稍后设置」，不要绑自己的手机号。\n📦 交付：付款确认后自动发货，账号信息以实际交付内容为准，请保存好。\n🛡️ 质保：包 24 小时首登，交付后请第一时间登录检查；非登录问题不售后。\n🔐 安全：登录后先正常使用几天，再考虑修改密码；不要频繁切换 IP/设备。\n⚠️ 说明：个别账号可能有使用痕迹，介意慎拍。\n遇到问题联系客服：@TL8188\n✏️ 请选择数量，或直接输入数字。"],
["谷歌账号", "Gmail新号 · 美国IP · 带2FA", 14.17, 0, "🛡️ 保修：1 天，自发货起计算\n包24小时首登，非登录问题不售后。\n❞ 商品说明\n📧 Gmail新号 · 美国IP · 带2FA\n• 地区：美国IP注册\n• 类型：新号，带2FA\n• 登录方式：按交付信息登录，登录后尽快改密码并更新2FA/辅助邮箱\n📦 交付：付款确认后自动发货，账号信息以实际交付内容为准，请保存好。\n🛡️ 质保：包 24 小时首登，交付后请第一时间登录检查；非登录问题不售后。\n🔐 安全：登录后先正常使用几天，再修改密码，并把 2FA 和绑定邮箱更新成自己的；不要频繁切换 IP/设备。\n⚠️ 说明：新环境登录可能触发 Google 安全验证，按页面提示完成即可；个别账号可能有使用痕迹，介意慎拍。\n遇到问题联系客服：@TL8188"],
["谷歌账号", "Gmail注册7天+ · 随机IP", 8.58, 999, "🛡️ 保修：1 天，自发货起计算\n包24小时首登，非登录问题不售后。\n❞ 商品说明\n📧 Gmail注册7天+ · 随机IP\n• 账号年龄：注册7天以上\n• 注册地区：随机IP\n• 登录方式：按交付信息登录，登录后尽快改密码并更新2FA/辅助邮箱\n📦 交付：付款确认后自动发货，账号信息以实际交付内容为准，请保存好。\n🛡️ 质保：包 24 小时首登，交付后请第一时间登录检查；非登录问题不售后。\n🔐 安全：登录后先正常使用几天，再修改密码，并把 2FA 和绑定邮箱更新成自己的；不要频繁切换 IP/设备。\n⚠️ 说明：新环境登录可能触发 Google 安全验证，按页面提示完成即可；个别账号可能有使用痕迹，介意慎拍。\n遇到问题联系客服：@TL8188\n✏️ 请选择数量，或直接输入数字。"],
["谷歌账号", "Gmail接码API · 非成品号", 5.07, 999, "🛡️ 保修：1 天，自发货起计算\n包24小时首登，非登录问题不售后。\n❞ 商品说明\n📧 Gmail接码API · 非成品号\n• 这是接码API，不是成品 Gmail 账号\n• 区别：想要能直接登录的成品号选 ¥9.90 那款；只图便宜、会用API再拍这款\n📦 交付：付款确认后自动发货，账号信息以实际交付内容为准，请保存好。\n🛡️ 质保：包 24 小时首登，交付后请第一时间登录检查；非登录问题不售后。\n🔐 安全：不要把卡密/API 信息发给任何人。\n⚠️ 说明：个别账号可能有使用痕迹，介意慎拍。\n遇到问题联系客服：@TL8188\n✏️ 请选择数量，或直接输入数字。"],
["Telegram", "加拿大 · 会员号 · 1天", 7.67, 0, "🛡️ 保修：1 天，自发货起计算\n包24小时首登，非登录问题不售后。\n❞ 商品说明\n✈️ 加拿大 · 会员号 · 1天\n• 地区：加拿大（+1）\n• 账号时长：1天\n• 会员：会员号\n• 登录方式：按交付信息登录（可能是取码链接/卡密/session，以实际交付为准）\n📦 交付：付款确认后自动发货，账号信息以实际交付内容为准，请保存好，不要把卡密/session 发给任何人。\n🛡️ 质保：包 24 小时首登，交付后请第一时间登录检查；非登录问题不售后。\n🔐 安全：登录后先正常使用几天，再设置/修改两步验证（2FA）并绑定邮箱；不要频繁切换 IP/设备。\n⚠️ 说明：个别账号可能有使用痕迹，介意慎拍。\n遇到问题联系客服：@TL8188"],
["Telegram", "美国 · 会员号 · 2-3天", 11.18, 999, "🛡️ 保修：1 天，自发货起计算\n包24小时首登，非登录问题不售后。\n❞ 商品说明\n✈️ 美国 · 会员号 · 2-3天\n• 地区：美国（+1）\n• 账号时长：2-3天\n• 会员：会员号\n• 登录方式：按交付信息登录（可能是取码链接/卡密/session，以实际交付为准）\n📦 交付：付款确认后自动发货，账号信息以实际交付内容为准，请保存好，不要把卡密/session 发给任何人。\n🛡️ 质保：包 24 小时首登，交付后请第一时间登录检查；非登录问题不售后。\n🔐 安全：登录后先正常使用几天，再设置/修改两步验证（2FA）并绑定邮箱；不要频繁切换 IP/设备。\n⚠️ 说明：个别账号可能有使用痕迹，介意慎拍。\n遇到问题联系客服：@TL8188\n✏️ 请选择数量，或直接输入数字。"],
["Telegram", "印尼 · 飞机号 · 1-5个月", 7.28, 999, "🛡️ 保修：1 天，自发货起计算\n包24小时首登，非登录问题不售后。\n❞ 商品说明\n✈️ 印尼 · 飞机号 · 1-5个月\n• 地区：印尼（+62）\n• 账号时长：1-5个月\n• 会员：普通号，不带会员\n• 登录方式：按交付信息登录（可能是取码链接/卡密/session，以实际交付为准）\n📦 交付：付款确认后自动发货，账号信息以实际交付内容为准，请保存好，不要把卡密/session 发给任何人。\n🛡️ 质保：包 24 小时首登，交付后请第一时间登录检查；非登录问题不售后。\n🔐 安全：登录后先正常使用几天，再设置/修改两步验证（2FA）并绑定邮箱；不要频繁切换 IP/设备。\n⚠️ 说明：个别账号可能有使用痕迹，介意慎拍。\n遇到问题联系客服：@TL8188\n✏️ 请选择数量，或直接输入数字。"],
["Telegram", "美国 · 飞机号 · 1-5个月", 10.27, 999, "🛡️ 保修：1 天，自发货起计算\n包24小时首登，非登录问题不售后。\n❞ 商品说明\n✈️ 美国 · 飞机号 · 1-5个月\n• 地区：美国（+1）\n• 账号时长：1-5个月\n• 会员：普通号，不带会员\n• 登录方式：按交付信息登录（可能是取码链接/卡密/session，以实际交付为准）\n📦 交付：付款确认后自动发货，账号信息以实际交付内容为准，请保存好，不要把卡密/session 发给任何人。\n🛡️ 质保：包 24 小时首登，交付后请第一时间登录检查；非登录问题不售后。\n🔐 安全：登录后先正常使用几天，再设置/修改两步验证（2FA）并绑定邮箱；不要频繁切换 IP/设备。\n⚠️ 说明：个别账号可能有使用痕迹，介意慎拍。\n遇到问题联系客服：@TL8188\n✏️ 请选择数量，或直接输入数字。"],
["Telegram", "哥伦比亚 · 飞机号 · 1-2年", 11.57, 999, "🛡️ 保修：1 天，自发货起计算\n包24小时首登，非登录问题不售后。\n❞ 商品说明\n✈️ 哥伦比亚 · 飞机号 · 1-2年\n• 地区：哥伦比亚（+57）\n• 账号时长：1-2 年\n• 会员：普通号，不带会员\n• 登录方式：按交付信息登录（可能是取码链接/卡密/session，以实际交付为准）\n📦 交付：付款确认后自动发货，账号信息以实际交付内容为准，请保存好，不要把卡密/session 发给任何人。\n🛡️ 质保：包 24 小时首登，交付后请第一时间登录检查；非登录问题不售后。\n🔐 安全：登录后先正常使用几天，再设置/修改两步验证（2FA）并绑定邮箱；不要频繁切换 IP/设备。\n⚠️ 说明：个别账号可能有使用痕迹，介意慎拍。\n遇到问题联系客服：@TL8188\n✏️ 请选择数量，或直接输入数字。"],
["Telegram", "美国 · 飞机号 · 1-2年", 16.77, 999, "🛡️ 保修：1 天，自发货起计算\n包24小时首登，非登录问题不售后。\n❞ 商品说明\n✈️ 美国 · 飞机号 · 1-2年\n• 地区：美国（+1）\n• 账号时长：1-2 年\n• 会员：普通号，不带会员\n• 登录方式：按交付信息登录（可能是取码链接/卡密/session，以实际交付为准）\n📦 交付：付款确认后自动发货，账号信息以实际交付内容为准，请保存好，不要把卡密/session 发给任何人。\n🛡️ 质保：包 24 小时首登，交付后请第一时间登录检查；非登录问题不售后。\n🔐 安全：登录后先正常使用几天，再设置/修改两步验证（2FA）并绑定邮箱；不要频繁切换 IP/设备。\n⚠️ 说明：个别账号可能有使用痕迹，介意慎拍。\n遇到问题联系客服：@TL8188\n✏️ 请选择数量，或直接输入数字。"],
["Instagram", "Instagram老号·5个月+·带Cookie", 11.96, 999, "🛡️ 保修：1 天，自发货起计算\n包24小时首登，非登录问题不售后。\n❞ 商品说明\n📸 Instagram老号·5个月+·带Cookie\n• 账号年龄：5个月以上\n• 注册地区：混合（MIX）\n• 2FA：已启用，已通过手机号验证，附带 Cookie\n• 登录方式：按交付信息登录，个别账号可能有使用痕迹\n📦 交付：付款确认后自动发货，账号信息以实际交付内容为准，请保存好。\n🛡️ 质保：包 24 小时首登，交付后请第一时间登录检查；非登录问题不售后。\n🔐 安全：登录后先正常使用几天，再修改密码，并把 2FA 和绑定邮箱更新成自己的；不要频繁切换 IP/设备。\n⚠️ 说明：新环境登录可能触发 Instagram 安全验证，按页面提示完成即可；个别账号可能有使用痕迹，介意慎拍。\n遇到问题联系客服：@TL8188\n✏️ 请选择数量，或直接输入数字。"],
["X社媒", "X普通号·带2FA邮箱", 5.07, 999, "🛡️ 保修：1 天，自发货起计算\n包24小时首登，非登录问题不售后。\n❞ 商品说明\n🐦 X普通号·带2FA邮箱\n• 类型：普通号，带2FA和邮箱\n• 登录方式：按交付信息登录，登录后尽快改密码并更新2FA/邮箱\n📦 交付：付款确认后自动发货，账号信息以实际交付内容为准，请保存好。\n🛡️ 质保：包 24 小时首登，交付后请第一时间登录检查；非登录问题不售后。\n🔐 安全：登录后先正常使用几天，再修改密码，并把 2FA 和绑定邮箱更新成自己的；不要频繁切换 IP/设备。\n⚠️ 说明：个别账号可能有使用痕迹，介意慎拍。\n遇到问题联系客服：@TL8188\n✏️ 请选择数量，或直接输入数字。"],
["X社媒", "X号·onet邮箱·带2FA", 7.67, 999, "🛡️ 保修：1 天，自发货起计算\n包24小时首登，非登录问题不售后。\n❞ 商品说明\n🐦 X号·onet邮箱·带2FA\n• 邮箱：onet 邮箱\n• 2FA：带2FA\n• 登录方式：按交付信息登录，登录后尽快改密码并更新2FA/邮箱\n📦 交付：付款确认后自动发货，账号信息以实际交付内容为准，请保存好。\n🛡️ 质保：包 24 小时首登，交付后请第一时间登录检查；非登录问题不售后。\n🔐 安全：登录后先正常使用几天，再修改密码，并把 2FA 和绑定邮箱更新成自己的；不要频繁切换 IP/设备。\n⚠️ 说明：个别账号可能有使用痕迹，介意慎拍。\n遇到问题联系客服：@TL8188\n✏️ 请选择数量，或直接输入数字。"],
["X社媒", "X美国真人号·带粉丝", 47.97, 999, "🛡️ 保修：1 天，自发货起计算\n包24小时首登，非登录问题不售后。\n❞ 商品说明\n🐦 X美国真人号·带粉丝\n• 账号-密码登录，带粉丝\n📦 交付：付款确认后自动发货，账号信息以实际交付内容为准，请保存好。\n🛡️ 质保：包 24 小时首登，交付后请第一时间登录检查；非登录问题不售后。\n🔐 安全：登录后先正常使用几天，再修改密码，并把 2FA 和绑定邮箱更新成自己的；不要频繁切换 IP/设备。\n⚠️ 说明：个别账号可能有使用痕迹，介意慎拍。\n遇到问题联系客服：@TL8188\n✏️ 请选择数量，或直接输入数字。"],
["X社媒", "X日本真人号·带粉丝", 49.27, 999, "🛡️ 保修：1 天，自发货起计算\n包24小时首登，非登录问题不售后。\n❞ 商品说明\n🐦 X日本真人号·带粉丝\n• 账号-密码登录，带粉丝\n📦 交付：付款确认后自动发货，账号信息以实际交付内容为准，请保存好。\n🛡️ 质保：包 24 小时首登，交付后请第一时间登录检查；非登录问题不售后。\n🔐 安全：登录后先正常使用几天，再修改密码，并把 2FA 和绑定邮箱更新成自己的；不要频繁切换 IP/设备。\n⚠️ 说明：个别账号可能有使用痕迹，介意慎拍。\n遇到问题联系客服：@TL8188\n✏️ 请选择数量，或直接输入数字。"],
["接码服务", "ChatGPT 美国实卡接码｜一次性", 5.07, 999, "🛡️ 保修：10分钟没码自动退余额\n❞ 商品说明\n📱 ChatGPT 美国实卡接码｜一次性\n• 美国实卡号码，一次性接码，自动发货\n• 10分钟内没收到验证码自动退余额\n• 成功率一般、不能保证收到码，能接受再拍\n⚠️ 说明：号码交付后请尽快使用；遇到问题联系客服：@TL8188\n✏️ 本商品每单限购 1 件，点下方 1 继续。"],
["接码服务", "ChatGPT 美国实卡接码｜长效最少21天", 12.87, 999, "🛡️ 保修：号码交付后不退款\n❞ 商品说明\n📱 ChatGPT 美国实卡接码｜长效最少21天\n• T-Mobile美国实卡，长效接码，自动发货\n• 最少21天，租期内可反复收码\n• 号码交付后不退款，没收到验证码也不退，能接受再拍\n⚠️ 说明：请固定使用，不要频繁更换；遇到问题联系客服：@TL8188\n✏️ 本商品每单限购 1 件，点下方 1 继续。"],
["接码服务", "Claude 美国实卡接码｜一次性", 7.67, 999, "🛡️ 保修：10分钟没码自动退余额\n❞ 商品说明\n📱 Claude 美国实卡接码｜一次性\n• 美国实卡号码，一次性接码，自动发货\n• 10分钟内没收到验证码自动退余额\n• 成功率一般、不能保证收到码，能接受再拍\n⚠️ 说明：号码交付后请尽快使用；遇到问题联系客服：@TL8188\n✏️ 本商品每单限购 1 件，点下方 1 继续。"],
["接码服务", "Claude 美国实卡接码｜长效最少21天", 11.57, 999, "🛡️ 保修：号码交付后不退款\n❞ 商品说明\n📱 Claude 美国实卡接码｜长效最少21天\n• 美国实卡号码，长效接码，自动发货\n• 最少21天，租期内可反复收码\n• 号码交付后不退款，没收到验证码也不退，能接受再拍\n⚠️ 说明：请固定使用，不要频繁更换；遇到问题联系客服：@TL8188\n✏️ 本商品每单限购 1 件，点下方 1 继续。"],
["接码服务", "Gmail 美国实卡接码｜一次性", 12.87, 999, "🛡️ 保修：10分钟没码自动退余额\n❞ 商品说明\n📱 Gmail 美国实卡接码｜一次性\n• 美国实卡号码，一次性接码，自动发货\n• 10分钟内没收到验证码自动退余额\n• 成功率一般、不能保证收到码，能接受再拍\n⚠️ 说明：号码交付后请尽快使用；遇到问题联系客服：@TL8188\n✏️ 本商品每单限购 1 件，点下方 1 继续。"],
["接码服务", "Gmail 美国实卡接码｜长效最少27天", 16.77, 0, "🛡️ 保修：号码交付后不退款\n❞ 商品说明\n📱 Gmail 美国实卡接码｜长效最少27天\n• 美国实卡号码，长效接码，自动发货\n• 最少27天，租期内可反复收码\n• 号码交付后不退款，没收到验证码也不退，能接受再拍\n⚠️ 说明：请固定使用，不要频繁更换；遇到问题联系客服：@TL8188"],
["接码服务", "Instagram 美国实卡接码｜一次性", 5.07, 999, "🛡️ 保修：10分钟没码自动退余额\n❞ 商品说明\n📱 Instagram 美国实卡接码｜一次性\n• 美国实卡号码，一次性接码，自动发货\n• 10分钟内没收到验证码自动退余额\n• 成功率一般、不能保证收到码，能接受再拍\n⚠️ 说明：号码交付后请尽快使用；遇到问题联系客服：@TL8188\n✏️ 本商品每单限购 1 件，点下方 1 继续。"],
["接码服务", "Instagram 美国实卡接码｜长效最少20天", 10.27, 999, "🛡️ 保修：号码交付后不退款\n❞ 商品说明\n📱 Instagram 美国实卡接码｜长效最少20天\n• 美国实卡号码，长效接码，自动发货\n• 最少20天，租期内可反复收码\n• 号码交付后不退款，没收到验证码也不退，能接受再拍\n⚠️ 说明：请固定使用，不要频繁更换；遇到问题联系客服：@TL8188\n✏️ 本商品每单限购 1 件，点下方 1 继续。"],
["接码服务", "Facebook 美国实卡接码｜一次性", 11.57, 999, "🛡️ 保修：10分钟没码自动退余额\n❞ 商品说明\n📱 Facebook 美国实卡接码｜一次性\n• 美国实卡号码，一次性接码，自动发货\n• 10分钟内没收到验证码自动退余额\n• 成功率一般、不能保证收到码，能接受再拍\n⚠️ 说明：号码交付后请尽快使用；遇到问题联系客服：@TL8188\n✏️ 本商品每单限购 1 件，点下方 1 继续。"],
["接码服务", "Facebook 美国实卡接码｜长效最少21天", 11.57, 999, "🛡️ 保修：号码交付后不退款\n❞ 商品说明\n📱 Facebook 美国实卡接码｜长效最少21天\n• 美国实卡号码，长效接码，自动发货\n• 最少21天，租期内可反复收码\n• 号码交付后不退款，没收到验证码也不退，能接受再拍\n⚠️ 说明：请固定使用，不要频繁更换；遇到问题联系客服：@TL8188\n✏️ 本商品每单限购 1 件，点下方 1 继续。"],
["接码服务", "TikTok 美国实卡接码｜一次性", 5.07, 999, "🛡️ 保修：10分钟没码自动退余额\n❞ 商品说明\n📱 TikTok 美国实卡接码｜一次性\n• 美国实卡号码，一次性接码，自动发货\n• 10分钟内没收到验证码自动退余额\n• 成功率一般、不能保证收到码，能接受再拍\n⚠️ 说明：号码交付后请尽快使用；遇到问题联系客服：@TL8188\n✏️ 本商品每单限购 1 件，点下方 1 继续。"],
["接码服务", "TikTok 美国实卡接码｜长效最少16天", 8.97, 999, "🛡️ 保修：号码交付后不退款\n❞ 商品说明\n📱 TikTok 美国实卡接码｜长效最少16天\n• 美国实卡号码，长效接码，自动发货\n• 最少16天，租期内可反复收码\n• 号码交付后不退款，没收到验证码也不退，能接受再拍\n⚠️ 说明：请固定使用，不要频繁更换；遇到问题联系客服：@TL8188\n✏️ 本商品每单限购 1 件，点下方 1 继续。"],
["接码服务", "Apple 美国实卡接码｜一次性", 5.07, 999, "🛡️ 保修：10分钟没码自动退余额\n❞ 商品说明\n📱 Apple 美国实卡接码｜一次性\n• 美国实卡号码，一次性接码，自动发货\n• 10分钟内没收到验证码自动退余额\n• 成功率一般、不能保证收到码，能接受再拍\n⚠️ 说明：号码交付后请尽快使用；遇到问题联系客服：@TL8188\n✏️ 本商品每单限购 1 件，点下方 1 继续。"],
["接码服务", "Apple 美国实卡接码｜长效最少21天", 11.57, 999, "🛡️ 保修：号码交付后不退款\n❞ 商品说明\n📱 Apple 美国实卡接码｜长效最少21天\n• 美国实卡号码，长效接码，自动发货\n• 最少21天，租期内可反复收码\n• 号码交付后不退款，没收到验证码也不退，能接受再拍\n⚠️ 说明：请固定使用，不要频繁更换；遇到问题联系客服：@TL8188\n✏️ 本商品每单限购 1 件，点下方 1 继续。"],
["接码服务", "X 美国实卡接码｜一次性", 5.07, 999, "🛡️ 保修：10分钟没码自动退余额\n❞ 商品说明\n📱 X 美国实卡接码｜一次性\n• 美国实卡号码，一次性接码，自动发货\n• 10分钟内没收到验证码自动退余额\n• 成功率一般、不能保证收到码，能接受再拍\n⚠️ 说明：号码交付后请尽快使用；遇到问题联系客服：@TL8188\n✏️ 本商品每单限购 1 件，点下方 1 继续。"],
["IP专区", "美国原生ISP静态IP｜30天独享", 38.87, 999, "🛡️ 保修：交付后不退款；明显低速联系客服核实，可换1次。100GB公平使用，超量可能限速。\n❞ 商品说明\n🌐 美国原生 ISP 静态 IP｜30天独享\n✅ 是原生 ISP，不是机房 IP、不是机场共享节点：IP 归属美国本地运营商（ISP/ASN），网站看到的更像当地正常用户网络。\n✅ 一人一 IP、30天固定不变：不和别人共用，不会今天一个地区明天换一个地区，登录环境更稳定，也少了共享节点多人滥用带来的连带风控。\n✅ 为什么是这个价：便宜的几块钱多是共享/机房节点，一条线路很多人挤；原生 ISP 独享要单独占一个固定 IP 30天，成本本身就高。我们还包自动开通、小火箭/Clash 一键导入和售后核查，明显低速可申请换1次。\n付款后自动发货：IP、端口、账号、密码 + 小火箭 socks5 链接 + Clash 配置，导入就能用。适合 AI 工具、养号、跨境电商等需要固定干净 IP 的场景。\n⚠️ 原生 IP 只能降低风控概率，不能保证任何平台一定不验证；请固定地区使用，别频繁换国家。100GB 公平使用，超量可能限速。每单限购1个，需要多个分开下单。交付后不退款。\n📖 配置方式：发货带小火箭 socks5 链接 + Clash 配置和完整教程。这是静态 IP 不是机场订阅，需要配合你已有的机场节点做代理链使用（教程里有步骤），没有机场节点的请先问客服再买。\n✏️ 本商品每单限购 1 件，点下方 1 继续。"],
["IP专区", "日本原生ISP静态IP｜30天独享", 40.04, 999, "🛡️ 保修：交付后不退款；明显低速联系客服核实，可换1次。100GB公平使用，超量可能限速。\n❞ 商品说明\n🌐 日本原生 ISP 静态 IP｜30天独享\n✅ 是原生 ISP，不是机房 IP、不是机场共享节点：IP 归属日本本地运营商（ISP/ASN），网站看到的更像当地正常用户网络。\n✅ 一人一 IP、30天固定不变：不和别人共用，不会今天一个地区明天换一个地区，登录环境更稳定，也少了共享节点多人滥用带来的连带风控。\n✅ 为什么是这个价：便宜的几块钱多是共享/机房节点，一条线路很多人挤；原生 ISP 独享要单独占一个固定 IP 30天，成本本身就高。我们还包自动开通、小火箭/Clash 一键导入和售后核查，明显低速可申请换1次。\n付款后自动发货：IP、端口、账号、密码 + 小火箭 socks5 链接 + Clash 配置，导入就能用。适合 AI 工具、养号、跨境电商等需要固定干净 IP 的场景。\n⚠️ 原生 IP 只能降低风控概率，不能保证任何平台一定不验证；请固定地区使用，别频繁换国家。100GB 公平使用，超量可能限速。每单限购1个，需要多个分开下单。交付后不退款。\n📖 配置方式：发货带小火箭 socks5 链接 + Clash 配置和完整教程。这是静态 IP 不是机场订阅，需要配合你已有的机场节点做代理链使用（教程里有步骤），没有机场节点的请先问客服再买。\n✏️ 本商品每单限购 1 件，点下方 1 继续。"],
["IP专区", "新加坡原生ISP静态IP｜30天独享", 39.26, 999, "🛡️ 保修：交付后不退款；明显低速联系客服核实，可换1次。100GB公平使用，超量可能限速。\n❞ 商品说明\n🌐 新加坡原生 ISP 静态 IP｜30天独享\n✅ 是原生 ISP，不是机房 IP、不是机场共享节点：IP 归属新加坡本地运营商（ISP/ASN），网站看到的更像当地正常用户网络。\n✅ 一人一 IP、30天固定不变：不和别人共用，不会今天一个地区明天换一个地区，登录环境更稳定，也少了共享节点多人滥用带来的连带风控。\n✅ 为什么是这个价：便宜的几块钱多是共享/机房节点，一条线路很多人挤；原生 ISP 独享要单独占一个固定 IP 30天，成本本身就高。我们还包自动开通、小火箭/Clash 一键导入和售后核查，明显低速可申请换1次。\n付款后自动发货：IP、端口、账号、密码 + 小火箭 socks5 链接 + Clash 配置，导入就能用。适合 AI 工具、养号、跨境电商等需要固定干净 IP 的场景。\n⚠️ 原生 IP 只能降低风控概率，不能保证任何平台一定不验证；请固定地区使用，别频繁换国家。100GB 公平使用，超量可能限速。每单限购1个，需要多个分开下单。交付后不退款。\n📖 配置方式：发货带小火箭 socks5 链接 + Clash 配置和完整教程。这是静态 IP 不是机场订阅，需要配合你已有的机场节点做代理链使用（教程里有步骤），没有机场节点的请先问客服再买。\n✏️ 本商品每单限购 1 件，点下方 1 继续。"],
["IP专区", "德国原生ISP静态IP｜30天独享", 38.48, 999, "🛡️ 保修：交付后不退款；明显低速联系客服核实，可换1次。100GB公平使用，超量可能限速。\n❞ 商品说明\n🌐 德国原生 ISP 静态 IP｜30天独享\n✅ 是原生 ISP，不是机房 IP、不是机场共享节点：IP 归属德国本地运营商（ISP/ASN），网站看到的更像当地正常用户网络。\n✅ 一人一 IP、30天固定不变：不和别人共用，不会今天一个地区明天换一个地区，登录环境更稳定，也少了共享节点多人滥用带来的连带风控。\n✅ 为什么是这个价：便宜的几块钱多是共享/机房节点，一条线路很多人挤；原生 ISP 独享要单独占一个固定 IP 30天，成本本身就高。我们还包自动开通、小火箭/Clash 一键导入和售后核查，明显低速可申请换1次。\n付款后自动发货：IP、端口、账号、密码 + 小火箭 socks5 链接 + Clash 配置，导入就能用。适合 AI 工具、养号、跨境电商等需要固定干净 IP 的场景。\n⚠️ 原生 IP 只能降低风控概率，不能保证任何平台一定不验证；请固定地区使用，别频繁换国家。100GB 公平使用，超量可能限速。每单限购1个，需要多个分开下单。交付后不退款。\n📖 配置方式：发货带小火箭 socks5 链接 + Clash 配置和完整教程。这是静态 IP 不是机场订阅，需要配合你已有的机场节点做代理链使用（教程里有步骤），没有机场节点的请先问客服再买。\n✏️ 本商品每单限购 1 件，点下方 1 继续。"],
["IP专区", "香港原生ISP静态IP｜30天独享", 38.09, 999, "🛡️ 保修：交付后不退款；明显低速联系客服核实，可换1次。100GB公平使用，超量可能限速。\n❞ 商品说明\n🌐 香港原生 ISP 静态 IP｜30天独享\n✅ 是原生 ISP，不是机房 IP、不是机场共享节点：IP 归属香港本地运营商（ISP/ASN），网站看到的更像当地正常用户网络。\n✅ 一人一 IP、30天固定不变：不和别人共用，不会今天一个地区明天换一个地区，登录环境更稳定，也少了共享节点多人滥用带来的连带风控。\n✅ 为什么是这个价：便宜的几块钱多是共享/机房节点，一条线路很多人挤；原生 ISP 独享要单独占一个固定 IP 30天，成本本身就高。我们还包自动开通、小火箭/Clash 一键导入和售后核查，明显低速可申请换1次。\n付款后自动发货：IP、端口、账号、密码 + 小火箭 socks5 链接 + Clash 配置，导入就能用。适合 AI 工具、养号、跨境电商等需要固定干净 IP 的场景。\n⚠️ 原生 IP 只能降低风控概率，不能保证任何平台一定不验证；请固定地区使用，别频繁换国家。100GB 公平使用，超量可能限速。每单限购1个，需要多个分开下单。交付后不退款。\n📖 配置方式：发货带小火箭 socks5 链接 + Clash 配置和完整教程。这是静态 IP 不是机场订阅，需要配合你已有的机场节点做代理链使用（教程里有步骤），没有机场节点的请先问客服再买。\n✏️ 本商品每单限购 1 件，点下方 1 继续。"]
].map((p,i)=>({id:i+1,cat:p[0],name:p[1],price:p[2],stock:p[3],desc:p[4]}));
// 同步商品时改 PRODUCTS 必须同时改 PRODUCTS_VERSION，KV 里旧商品才会换新（会员/订单/设置不动）
const PRODUCTS_VERSION='2026-12-26-sync19';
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
const isBoost=/邀请码秒充/.test(orderName), isCdk=/CDK/i.test(orderName);
let best=null,bestScore=0;
for(const it of list){
const name=it.name||it.title||it.product_name||''; const n=norm327(name); if(!n) continue;
const kind=String(it.kind||it.type||'');
if(isBoost&&!(kind==='muse_boost'||/邀请码秒充/.test(name))) continue;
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
      const needInviteProd=prod=>/邀请码秒充|CDK/.test(prod.name);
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
        if(/邀请码秒充|CDK/.test(prod.name)&&!inviteCode) return json({error:'请填写你的Muse邀请码'},400);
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
