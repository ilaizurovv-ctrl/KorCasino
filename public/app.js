let data=null,selectedId=null,selectedTargetId=null,activeMines=false,minePicks=[],upgradeSort="popular";
const $=id=>document.getElementById(id);
const fmt=n=>Number(n||0).toLocaleString("ru-RU");
function toast(msg){const el=$("toast");el.textContent=msg;el.classList.add("show");clearTimeout(window.toastTimer);window.toastTimer=setTimeout(()=>el.classList.remove("show"),2600)}
async function api(url,body){const r=await fetch(url,{method:body?"POST":"GET",headers:{"Content-Type":"application/json"},credentials:"same-origin",body:body?JSON.stringify(body):undefined});const j=await r.json();if(!r.ok)throw new Error(j.error||"Ошибка запроса");return j}
async function refresh(){try{data=await api("/api/state");activeMines=!!data.mines;minePicks=data.mines?.picks||[];render();if(activeMines)renderMineBoard()}catch(e){toast(e.message)}}
function showPage(name,updateUrl=true){document.querySelectorAll(".page").forEach(x=>x.classList.toggle("active",x.id==="page-"+name));document.querySelectorAll(".nav").forEach(x=>x.classList.toggle("active",x.dataset.page===name));document.querySelectorAll(".mobile-nav button").forEach(x=>x.classList.toggle("active",x.dataset.page===name));if(updateUrl){const path=name==="upgrade"?"/game/upgrade":name==="home"?"/":"/"+name;history.pushState({page:name},"",path)}window.scrollTo({top:0,behavior:"smooth"});if(name==="profile")loadProfile()}
document.querySelectorAll(".nav").forEach(b=>b.addEventListener("click",()=>showPage(b.dataset.page)));
const mobilePages=[["home","Главная"],["cases","Кейсы"],["upgrade","Апгрейд"],["games","Игры"],["mines","Мины"],["inventory","Инвентарь"],["bonuses","Бонусы"]];
$("mobile-nav").innerHTML=mobilePages.map(([id,label])=>'<button data-page="'+id+'" onclick="showPage(\''+id+'\')">'+label+'</button>').join("");
function render(){if(!data)return;renderProfileCard(data.profile||{});$("balance").textContent=fmt(data.balance)+" ◈";$("home-balance").textContent=fmt(data.balance)+" ◈";$("home-items").textContent=fmt(data.inventory.length);$("home-games").textContent=fmt(data.stats?.totalGames||0);$("home-level").textContent=String(data.stats?.vipLevel||1).padStart(2,"0");$("inventory-count").textContent=data.inventory.length;$("inventory-total").textContent=data.inventory.length;$("stat-items").textContent=data.inventory.length;$("seed-hash").textContent=data.serverSeedHash||"—";renderItems();renderCases();renderHistory();renderTargets();renderProfileStats();if(data.mines){$("mines-result").textContent="Раунд идёт · безопасных клеток: "+data.mines.picks.length+" · множитель ×"+data.mines.multiplier.toFixed(2);$("mines-multiplier").textContent="МНОЖИТЕЛЬ ×"+data.mines.multiplier.toFixed(2);$("mines-cashout").disabled=data.mines.picks.length===0;$("potential-win").textContent=fmt(Math.floor(data.mines.bet*data.mines.multiplier))+" ◈"}else{$("mines-cashout").disabled=true;$("mines-multiplier").textContent="МНОЖИТЕЛЬ ×1.00";$("potential-win").textContent="—"}}
function nftBackdrop(name){
  const colors={"Black":"#20242f","Onyx Black":"#171923","Raspberry":"#c13d70","Steel Grey":"#687783","Pacific Cyan":"#25a9b5","Midnight Blue":"#253b78","Satin Gold":"#c69b42","Moonstone":"#9da9b7","Chocolate":"#79503e","Pacific Green":"#258b78","Pistachio":"#9aaa61","Sky Blue":"#5aa6d6","Azure Blue":"#4386d1","Coral Red":"#d65d57","Rosewood":"#914d59","Ivory White":"#e9dfc8","Platinum":"#aeb7c2","Malachite":"#22a078","Old Gold":"#ad8535","Mint Green":"#71b99a","Electric Purple":"#8250b4","Dark Lilac":"#72548f","Desert Sand":"#c6a47b","Neon Blue":"#2876d0","Pure Gold":"#d1a329","Gunmetal":"#505b68","Carmine":"#a52d4a"};
  return colors[name]||"#64748b";
}
function giftCard(item,selectable=false){
  const selected=selectedId===item.instanceId;
  const traits=item.model?'<div class="nft-traits"><span>Модель: '+item.model+'</span><span>Фон: '+item.background+'</span><span>Узор: '+(item.symbol||'—')+'</span></div>':'';
  const art=item.image?'<img class="gift-art" src="'+item.image+'" alt="'+item.name+' — '+item.model+'" loading="lazy">':'<div class="gift-emoji">'+item.emoji+'</div>';
  const click=selectable?'data-id="'+item.instanceId+'" onclick="selectItem(this.dataset.id)"':'';
  return '<div class="gift-card '+(selected?"selected":"")+'" '+click+'>'+art+'<b>'+item.name+'</b><small>'+item.collection+'</small>'+traits+'<div class="gift-value">'+fmt(item.value)+' ◈</div></div>';
}
function renderItems(){
  $("inventory-grid").innerHTML=data.inventory.length?data.inventory.map(x=>'<div>'+giftCard(x)+'<button class="sell-button" data-id="'+x.instanceId+'" onclick="sellItem(this.dataset.id)">Продать за '+fmt(Math.floor(x.value*.8))+' ◈</button></div>').join(""):'<div class="info-note">Инвентарь пока пуст. Открой кейс, чтобы получить первый подарок.</div>';
  const query=($("upgrade-inventory-search")?.value||"").trim().toLowerCase();
  const items=data.inventory.filter(x=>(x.name+" "+x.collection).toLowerCase().includes(query));
  $("upgrade-items").innerHTML=items.length?items.map(x=>giftCard(x,true)).join(""):'<div class="info-note">Нет подходящих предметов. Открой кейс или измени поиск.</div>';
  $("upgrade-inventory-count").textContent=data.inventory.length+" предметов";
}
function renderTargets(){
  const select=$("target-gift");if(!select)return;
  const current=selectedTargetId||select.value;
  select.innerHTML='<option value="">Выбери подарок</option>'+data.gifts.map(g=>'<option value="'+g.id+'">'+g.emoji+' '+g.name+' · '+fmt(g.starPrice||g.value)+' 🌟</option>').join("");
  if(data.gifts.some(g=>g.id===current)){select.value=current;selectedTargetId=current;}else{select.value="";selectedTargetId=null;}
  renderTargetCards();updateChance();
}
function renderTargetCards(){
  const source=data.inventory.find(x=>x.instanceId===selectedId);
  const query=($("upgrade-target-search")?.value||"").trim().toLowerCase();
  let gifts=data.gifts.filter(g=>(!source||(g.value>source.value&&g.value/source.value>=1.05&&g.value/source.value<=50))&&(g.name+" "+g.collection).toLowerCase().includes(query));
  if(upgradeSort==="cheap")gifts.sort((a,b)=>a.value-b.value);
  else if(upgradeSort==="expensive")gifts.sort((a,b)=>b.value-a.value);
  else gifts.sort((a,b)=>b.value-a.value);
  $("upgrade-targets").innerHTML=gifts.length?gifts.map(g=>'<button class="gift-card target-card '+(selectedTargetId===g.id?"selected":"")+'" onclick="selectTarget(\\''+g.id+'\\')">'+(g.previewImage?'<img class="gift-art" src="'+g.previewImage+'" alt="'+g.name+'" loading="lazy">':'<div class="gift-emoji">'+g.emoji+'</div>')+'<b>'+g.name+'</b><small>'+g.collection+'</small><div class="gift-value">'+fmt(g.value)+' ◈</div><span class="target-select-mark">✓</span></button>').join(""):'<div class="info-note">Нет целей под выбранную ставку. Выбери другой предмет.</div>';
