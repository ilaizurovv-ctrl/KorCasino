let data=null,selectedId=null,activeMines=false,minePicks=[];
const $=id=>document.getElementById(id);
const fmt=n=>Number(n||0).toLocaleString("ru-RU");
function toast(msg){const el=$("toast");el.textContent=msg;el.classList.add("show");clearTimeout(window.toastTimer);window.toastTimer=setTimeout(()=>el.classList.remove("show"),2600)}
async function api(url,body){const r=await fetch(url,{method:body?"POST":"GET",headers:{"Content-Type":"application/json"},credentials:"same-origin",body:body?JSON.stringify(body):undefined});const j=await r.json();if(!r.ok)throw new Error(j.error||"Ошибка запроса");return j}
async function refresh(){try{data=await api("/api/state");activeMines=!!data.mines;minePicks=data.mines?.picks||[];render();if(activeMines)renderMineBoard()}catch(e){toast(e.message)}}
function showPage(name){document.querySelectorAll(".page").forEach(x=>x.classList.toggle("active",x.id==="page-"+name));document.querySelectorAll(".nav").forEach(x=>x.classList.toggle("active",x.dataset.page===name));document.querySelectorAll(".mobile-nav button").forEach(x=>x.classList.toggle("active",x.dataset.page===name));window.scrollTo({top:0,behavior:"smooth"});if(name==="profile")loadProfile()}
document.querySelectorAll(".nav").forEach(b=>b.addEventListener("click",()=>showPage(b.dataset.page)));
const mobilePages=[["home","Главная"],["cases","Кейсы"],["upgrade","Апгрейд"],["games","Игры"],["mines","Мины"],["inventory","Инвентарь"],["bonuses","Бонусы"]];
$("mobile-nav").innerHTML=mobilePages.map(([id,label])=>'<button data-page="'+id+'" onclick="showPage(\''+id+'\')">'+label+'</button>').join("");
function render(){if(!data)return;renderProfileCard(data.profile||{});$("balance").textContent=fmt(data.balance)+" ◈";$("home-balance").textContent=fmt(data.balance)+" ◈";$("home-items").textContent=fmt(data.inventory.length);$("home-games").textContent=fmt(data.stats?.totalGames||0);$("home-level").textContent=String(data.stats?.vipLevel||1).padStart(2,"0");$("inventory-count").textContent=data.inventory.length;$("inventory-total").textContent=data.inventory.length;$("stat-items").textContent=data.inventory.length;$("seed-hash").textContent=data.serverSeedHash||"—";renderItems();renderCases();renderHistory();renderTargets();renderProfileStats();if(data.mines){$("mines-result").textContent="Раунд идёт · безопасных клеток: "+data.mines.picks.length+" · множитель ×"+data.mines.multiplier.toFixed(2);$("mines-multiplier").textContent="МНОЖИТЕЛЬ ×"+data.mines.multiplier.toFixed(2);$("mines-cashout").disabled=data.mines.picks.length===0;$("potential-win").textContent=fmt(Math.floor(data.mines.bet*data.mines.multiplier))+" ◈"}else{$("mines-cashout").disabled=true;$("mines-multiplier").textContent="МНОЖИТЕЛЬ ×1.00";$("potential-win").textContent="—"}}
function giftCard(item,selectable=false){const selected=selectedId===item.instanceId;return '<div class="gift-card '+(selected?"selected":"")+'" '+(selectable?'onclick="selectItem(\''+item.instanceId+'\')"':'')+'><div class="gift-emoji">'+item.emoji+'</div><b>'+item.name+'</b><small>'+item.collection+'</small><div class="gift-value">'+fmt(item.value)+' ◈</div></div>'}
function renderItems(){$("inventory-grid").innerHTML=data.inventory.length?data.inventory.map(x=>'<div>'+giftCard(x)+'<button class="sell-button" data-id="'+x.instanceId+'" onclick="sellItem(this.dataset.id)">Продать за '+fmt(Math.floor(x.value*.8))+' ◈</button></div>').join(""):'<div class="info-note">Инвентарь пока пуст. Открой кейс, чтобы получить первый подарок.</div>';$("upgrade-items").innerHTML=data.inventory.length?data.inventory.map(x=>giftCard(x,true)).join(""):'<div class="info-note">Пока нет подарков для апгрейда. Перейди в каталог кейсов.</div>'}
function caseCard(c){return '<article class="case-card"><div class="case-visual">'+c.emoji+'</div><h3>'+c.name+'</h3><p>Открой кейс и получи один из цифровых подарков коллекции.</p><div class="case-drops">'+c.drops.map(d=>d.name+' · '+d.chance+'%').join(' &nbsp;•&nbsp; ')+'</div><div class="case-bottom"><span class="case-price">'+fmt(c.price)+' ◈</span><button class="btn btn-primary" onclick="openCase(\''+c.id+'\')">Открыть →</button></div></article>'}
function renderCases(){$("cases-grid").innerHTML=data.cases.map(caseCard).join("");$("home-cases").innerHTML=data.cases.slice(0,3).map(caseCard).join("")}
async function openCase(id){try{const result=await api("/api/cases/open",{caseId:id,count:1});data=result;render();const win=result.wins?.[0];toast(win?"Выпало: "+win.emoji+" "+win.name:"Кейс открыт")}catch(e){toast(e.message)}}
async function sellItem(id){try{const result=await api("/api/inventory/sell",{itemId:id});data=result;if(selectedId===id){selectedId=null;$("selected-item").innerHTML='<span class="empty-icon">◇</span><b>Выбери предмет ниже</b><small>Сначала нужен подарок в инвентаре</small>'}render();toast("Предмет продан · +"+fmt(result.payout)+" ◈")}catch(e){toast(e.message)}}
function renderTargets(){const select=$("target-gift");if(!select)return;const current=select.value;select.innerHTML='<option value="">Выбери подарок</option>'+data.gifts.map(g=>'<option value="'+g.id+'">'+g.emoji+' '+g.name+' · '+fmt(g.value)+' ◈</option>').join("");if(data.gifts.some(g=>g.id===current))select.value=current;updateChance()}
function selectItem(id){selectedId=id;const item=data.inventory.find(x=>x.instanceId===id);$("selected-item").innerHTML=item?'<div style="font-size:38px">'+item.emoji+'</div><b>'+item.name+'</b><small>'+fmt(item.value)+' ◈</small>':'<b>Выбери предмет</b>';updateChance();renderItems()}
function updateChance(){if(!data)return;const item=data.inventory.find(x=>x.instanceId===selectedId);const target=data.gifts.find(x=>x.id===$("target-gift").value);const chance=item&&target&&target.value>item.value?Math.min(.95,item.value/target.value*.96):0;$("chance").textContent=chance?(chance*100).toFixed(2)+"%":"—";$("chance-meter").style.width=(chance*100)+"%";$("upgrade-btn").disabled=!(item&&target&&target.value>item.value)}
$("target-gift").addEventListener("change",updateChance);
$("upgrade-btn").onclick=async()=>{try{const result=await api("/api/upgrade",{itemId:selectedId,targetGiftId:$("target-gift").value});data=result;selectedId=null;$("selected-item").innerHTML='<span class="empty-icon">◇</span><b>Выбери предмет ниже</b><small>Сначала нужен подарок в инвентаре</small>';render();toast(result.won?"Апгрейд успешен · "+result.prize.name:"Апгрейд не прошёл · предмет потерян")}catch(e){toast(e.message)}};
$("daily-bonus").onclick=async()=>{try{data=await api("/api/bonus/daily",{});render();toast("Получено +50 ◈")}catch(e){toast(e.message)}};
const promoButton=$("redeem-promo");promoButton.onclick=async()=>{try{const result=await api("/api/promo/redeem",{code:$("promo-code").value});data=result;render();$("promo-code").value="";toast("Промокод активирован · +"+fmt(result.reward)+" ◈")}catch(e){toast(e.message)}};
function renderHistory(){const rows=data.recentRounds||[];const markup=rows.length?rows.slice(0,12).map(r=>'<div class="history-row"><span>'+String(r.type||"event").toUpperCase()+'</span><span>'+JSON.stringify(r.details||{}).slice(0,110)+'</span></div>').join(""):'<div class="history-row"><span>Пока нет операций</span><span>Твои открытия появятся здесь</span></div>';$("history").innerHTML=markup;$("home-history").innerHTML=rows.length?rows.slice(0,4).map(r=>'<div class="history-row"><span>'+String(r.type||"event").toUpperCase()+'</span><span>'+JSON.stringify(r.details||{}).slice(0,85)+'</span></div>').join(""):'<div class="history-row"><span>История пока пуста</span><span>Открой первый кейс</span></div>'}
function renderProfileStats(){const s=data.stats||{};$("stat-games").textContent=fmt(s.totalGames);$("stat-wagered").textContent=fmt(s.totalWagered)+" ◈";$("stat-won").textContent=fmt(s.totalWon)+" ◈";$("profile-level").textContent=s.vipLevel||1}
function renderProfileCard(profile={}) {
  const nick=profile.nickname||"Новый игрок", user=profile.username?"@"+profile.username:"@username";
  $("profile-preview-name").textContent=nick; $("profile-preview-username").textContent=user;
  $("profile-banner-name").textContent=nick;
  const avatar=profile.avatar||"";
  ["profile-avatar-preview","profile-banner-avatar"].forEach(id=>{
    const el=$(id); if(!el)return;
    if(id==="profile-avatar-preview"){el.hidden=!avatar;if(avatar)el.src=avatar;}
    else {el.innerHTML=avatar?'<img src="'+avatar+'" alt="Аватар">':"K";}
  });
  $("profile-avatar-fallback").style.display=avatar?"none":"grid";
}
async function loadProfile(){try{const p=await api("/api/profile");$("player-id").textContent=String(p.playerId||"").slice(0,8)+"…";const profile=p.profile||{};$("profile-nickname").value=profile.nickname||"";$("profile-username").value=profile.username||"";window.profileAvatar=profile.avatar||"";renderProfileCard(profile);}catch(e){$("player-id").textContent="Локальный аккаунт"}}
$("profile-nickname").addEventListener("input",()=>{$("profile-preview-name").textContent=$("profile-nickname").value.trim()||"Новый игрок"});
$("profile-username").addEventListener("input",()=>{$("profile-preview-username").textContent="@"+$("profile-username").value.replace(/^@+/,"")||"@username"});
$("avatar-file").addEventListener("change",event=>{
  const file=event.target.files?.[0];if(!file)return;
  if(!["image/jpeg","image/png","image/webp"].includes(file.type)){toast("Выбери JPG, PNG или WebP");return;}
  const reader=new FileReader();
  reader.onload=()=>{const img=new Image();img.onload=()=>{const canvas=document.createElement("canvas");canvas.width=256;canvas.height=256;const ctx=canvas.getContext("2d");const side=Math.min(img.width,img.height);ctx.drawImage(img,(img.width-side)/2,(img.height-side)/2,side,side,0,0,256,256);window.profileAvatar=canvas.toDataURL("image/jpeg",.78);renderProfileCard({nickname:$("profile-nickname").value,username:$("profile-username").value,avatar:window.profileAvatar});};img.src=reader.result;};
  reader.readAsDataURL(file);
});
$("save-profile").addEventListener("click",async()=>{
  const btn=$("save-profile");btn.disabled=true;btn.textContent="Сохраняем…";
  try{const result=await api("/api/profile",{nickname:$("profile-nickname").value,username:$("profile-username").value,avatar:window.profileAvatar||""});data=result;render();renderProfileCard(result.profile);toast("Профиль сохранён");}
  catch(e){toast(e.message)}
  finally{btn.disabled=false;btn.textContent="Сохранить профиль";}
});
function renderMineBoard(revealed=[]){$("mine-grid").innerHTML=Array.from({length:25},(_,i)=>{const hit=revealed.includes(i),picked=minePicks.includes(i);return '<button class="mine-cell '+(hit?"boom":picked?"open":"")+'" '+(activeMines&&!picked?'onclick="pickMine('+i+')"':'disabled')+'>'+(hit?"💣":picked?"✦":"?")+'</button>'}).join("")}
$("play-mines").onclick=async()=>{try{const result=await api("/api/mines/start",{bet:Number($("mines-bet").value),mineCount:Number($("mine-count").value)});data=result;activeMines=true;minePicks=[];render();renderMineBoard();$("mines-result").textContent="Раунд начат. Выбирай безопасные клетки.";toast("Раунд начат")}catch(e){toast(e.message)}};
window.pickMine=async cell=>{if(!activeMines||minePicks.includes(cell))return;try{const result=await api("/api/mines/pick",{cell});data=result;if(result.hit){activeMines=false;minePicks=result.revealedMines||[];render();renderMineBoard(result.revealedMines||[]);$("mines-result").textContent="Мина! Ставка проиграна."}else{minePicks=data.mines.picks;render();renderMineBoard();$("mines-result").textContent="Безопасно! Множитель ×"+data.mines.multiplier.toFixed(2)} }catch(e){toast(e.message)}};
$("mines-cashout").onclick=async()=>{try{const result=await api("/api/mines/cashout",{});data=result;activeMines=false;minePicks=[];render();renderMineBoard();$("mines-result").textContent="Выигрыш: "+fmt(result.payout)+" ◈ · ×"+result.multiplier.toFixed(2);toast("Выигрыш зачислен")}catch(e){toast(e.message)}};
refresh();

function acceptCookies(){try{localStorage.setItem("kor_cookie_ok","1")}catch(e){}const el=$("rub-cookie");if(el)el.remove()}
try{if(localStorage.getItem("kor_cookie_ok")==="1")$("rub-cookie")?.remove()}catch(e){}
