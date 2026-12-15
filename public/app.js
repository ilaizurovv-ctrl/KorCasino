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
  $("upgrade-targets").innerHTML=gifts.length?gifts.map(g=>'<button type="button" class="gift-card target-card '+(selectedTargetId===g.id?"selected":"")+'" data-target-id="'+g.id+'">'+(g.previewImage?'<img class="gift-art" src="'+g.previewImage+'" alt="'+g.name+'" loading="lazy">':'<div class="gift-emoji">'+g.emoji+'</div>')+'<b>'+g.name+'</b><small>'+g.collection+'</small><div class="gift-value">'+fmt(g.value)+' ◈</div><span class="target-select-mark">✓</span></button>').join(""):'<div class="info-note">Нет целей под выбранную ставку. Выбери другой предмет.</div>';
  $("upgrade-targets").querySelectorAll("[data-target-id]").forEach(button=>button.addEventListener("click",()=>selectTarget(button.dataset.targetId)));
}
function selectTarget(id){
  const target=data?.gifts?.find(g=>String(g.id)===String(id));
  if(!target)return;
  selectedTargetId=target.id;
  const select=$("target-gift");
  if(select)select.value=target.id;
  $("target-emoji").innerHTML=target.previewImage?'<img class="wheel-target-art" src="'+target.previewImage+'" alt="'+target.name+'">':target.emoji;
  $("target-name").textContent=target.name;
  $("target-value").textContent=fmt(target.value)+" ◈";
  const targetButton=$("upgrade-target-preview");if(targetButton)targetButton.innerHTML=(target.previewImage?'<img class="preview-gift-art" src="'+target.previewImage+'" alt="'+target.name+'">':'<span class="preview-emoji">'+target.emoji+'</span>')+'<b>'+target.name+'<small>'+fmt(target.value)+' ◈</small></b>';
  renderTargetCards();
  updateChance();
}
function selectItem(id){
  selectedId=id;const item=data.inventory.find(x=>x.instanceId===id);
  $("selected-item").innerHTML=item?'<div class="selected-gift-emoji">'+item.emoji+'</div><b>'+item.name+'</b><strong>'+fmt(item.value)+' ◈</strong><small>Предмет для ставки</small>':'<b>Выбери предмет</b>';
  const betButton=$("upgrade-bet-preview");
  if(betButton)betButton.innerHTML=item?'<span class="preview-emoji">'+item.emoji+'</span><b>'+item.name+'<small>'+fmt(item.value)+' ◈</small></b>':'<span>＋</span><b>Выбрать подарок</b>';
  selectedTargetId=null;$("target-gift").value="";$("target-emoji").textContent="💎";$("target-name").textContent="Выбери цель";$("target-value").textContent="—";
  const targetButton=$("upgrade-target-preview");if(targetButton)targetButton.innerHTML='<span>＋</span><b>Выбрать подарок</b>';
  updateChance();renderItems();renderTargetCards();
}
function updateChance(){
  if(!data)return;
  const item=data.inventory.find(x=>x.instanceId===selectedId);
  const targetId=selectedTargetId||$("target-gift").value;
  const target=data.gifts.find(x=>String(x.id)===String(targetId));
  const multiplier=item&&target?target.value/item.value:0;
  const valid=item&&target&&multiplier>=1.05&&multiplier<=50;
  const chance=valid?Math.min(.95,(item.value/target.value)*.96):0;
  $("chance").textContent=chance?(chance*100).toFixed(2)+"%":"—";
  $("chance-meter").style.width=(chance*100)+"%";
  const wheel=document.querySelector(".upgrade-wheel");if(wheel)wheel.style.setProperty("--chance-angle",(chance*360)+"deg");
  const chanceLabel=document.querySelector(".upgrade-sector-label");if(chanceLabel)chanceLabel.textContent=chance?(chance*100).toFixed(2)+"%":"";
  $("upgrade-multiplier").textContent=multiplier? "×"+multiplier.toFixed(2):"—";
  $("upgrade-btn").disabled=!(valid&&chance>0);
  renderTargetCardsIfNeeded();
}
function renderTargetCardsIfNeeded(){/* cards are refreshed on selection and search to avoid layout jumps */}
$("target-gift").addEventListener("change",()=>{const id=$("target-gift").value||null;if(id)selectTarget(id);else{selectedTargetId=null;$("target-emoji").textContent="💎";$("target-name").textContent="Выбери цель";$("target-value").textContent="—";const targetButton=$("upgrade-target-preview");if(targetButton)targetButton.innerHTML='<span>＋</span><b>Выбрать подарок</b>';updateChance();renderTargetCards()}});
$("upgrade-inventory-search").addEventListener("input",renderItems);
$("upgrade-target-search").addEventListener("input",renderTargetCards);
document.querySelectorAll(".upgrade-sort button").forEach(button=>button.addEventListener("click",()=>{upgradeSort=button.dataset.sort;document.querySelectorAll(".upgrade-sort button").forEach(x=>x.classList.toggle("selected",x===button));renderTargetCards()}));
function closeUpgradeResult(){$("upgrade-result").hidden=true;document.querySelector(".upgrade-stage")?.classList.remove("upgrade-win","upgrade-lose") }
$("upgrade-result-close").onclick=closeUpgradeResult;$("upgrade-result-ok").onclick=closeUpgradeResult;
let upgradeInFlight=false;
let upgradePointerAnimation=null;
$("upgrade-btn").onclick=async()=>{
  if(upgradeInFlight||!data)return;
  const btn=$("upgrade-btn");
  const item=data.inventory.find(x=>String(x.instanceId)===String(selectedId));
  const targetId=selectedTargetId||$("target-gift").value;
  const target=data.gifts.find(x=>String(x.id)===String(targetId));
  if(!item){toast("Сначала выбери подарок для ставки");return}
  if(!target){toast("Сначала выбери подарок-цель");return}
  const multiplier=target.value/item.value;
  if(multiplier<1.05||multiplier>50){toast("Выбери цель дороже ставки: множитель от ×1,05 до ×50");return}
  const sourceName=item.name,sourceEmoji=item.emoji,sourceValue=item.value;
  const shownChance=$("chance").textContent,shownMultiplier=$("upgrade-multiplier").textContent;
  upgradeInFlight=true;btn.disabled=true;btn.classList.add("is-rolling");btn.innerHTML='<span>Ищем результат…</span><b>✦</b>';$("upgrade-orb").classList.add("is-spinning");
  const stage=document.querySelector(".upgrade-stage"),wheel=document.querySelector(".upgrade-wheel");
  stage?.classList.remove("upgrade-win","upgrade-lose","upgrade-spinning");
  const orbit=document.querySelector(".upgrade-roulette-orbit");
  if(orbit){upgradePointerAnimation?.cancel();upgradePointerAnimation=null;orbit.classList.remove("is-looping");orbit.style.animation="none";orbit.style.transition="none";orbit.style.transform="rotate(0deg)";}
  void stage?.offsetWidth;
  stage?.classList.add("upgrade-spinning");
  if(orbit){orbit.classList.add("is-looping");orbit.style.animation="none";upgradePointerAnimation=orbit.animate([{transform:"rotate(0deg)"},{transform:"rotate(360deg)"}],{duration:900,iterations:Infinity,easing:"linear"});}
  btn.querySelector("span").textContent="Крутим барабан…";
  try{
    const result=await api("/api/upgrade",{itemId:item.instanceId,targetGiftId:target.id});
    const roll=Math.max(0,Math.min(.999999,Number(result.roll)||0));
    if(orbit){
      const matrix=getComputedStyle(orbit).transform;
      let currentAngle=0;
      if(matrix&&matrix!=="none"){
        const values=matrix.match(/matrix\(([^)]+)\)/);
        if(values){const parts=values[1].split(",").map(Number);currentAngle=Math.atan2(parts[1],parts[0])*180/Math.PI;}
      }
      upgradePointerAnimation?.cancel();
      upgradePointerAnimation=null;
      orbit.classList.remove("is-looping");
      const finalAngle=currentAngle+2160+roll*360;
      const stopAnimation=orbit.animate([{transform:"rotate("+currentAngle+"deg)"},{transform:"rotate("+finalAngle+"deg)"}],{duration:6500,easing:"cubic-bezier(.12,.72,.18,1)",fill:"forwards"});
      await stopAnimation.finished;
      orbit.style.transform="rotate("+finalAngle+"deg)";
      stopAnimation.cancel();
    } else {
      await new Promise(resolve=>setTimeout(resolve,6500));
    }
    stage?.classList.remove("upgrade-spinning");
    stage?.classList.add(result.won?"upgrade-win":"upgrade-lose");
    data=result;selectedId=null;selectedTargetId=null;
    const betPreview=$("upgrade-bet-preview");if(betPreview)betPreview.innerHTML='<span>＋</span><b>Выбрать подарок</b>';
    const targetPreview=$("upgrade-target-preview");if(targetPreview)targetPreview.innerHTML='<span>＋</span><b>Выбрать подарок</b>';
    $("selected-item").innerHTML='<span class="empty-icon">◇</span><b>Выбери предмет ниже</b><small>Предмет будет использован в ставке</small>';
    $("target-emoji").textContent="💎";$("target-name").textContent="Выбери цель";$("target-value").textContent="—";
    render();
    $("upgrade-result").classList.remove("result-win","result-lose");
    $("upgrade-result").hidden=false;
    $("upgrade-result").classList.add(result.won?"result-win":"result-lose");
    $("upgrade-result-icon").textContent=result.won?(result.prize?.emoji||target.emoji):"💔";
    $("upgrade-result-title").textContent=result.won?"Апгрейд успешен!":"Не повезло";
    $("upgrade-result-copy").textContent=result.won?"Ты получил "+(result.prize?.name||target.name):"Предмет «"+sourceName+"» не удалось улучшить. Попробуй ещё раз.";
    $("upgrade-result-meta").innerHTML='<span>Ставка <b>'+sourceEmoji+' '+fmt(sourceValue)+' ◈</b></span><span>Цель <b>'+target.emoji+' '+target.name+'</b></span><span>Шанс <b>'+shownChance+'</b></span><span>Множитель <b>'+shownMultiplier+'</b></span>';
  }catch(e){toast(e.message||"Не удалось выполнить апгрейд")}
  finally{upgradePointerAnimation?.cancel();upgradePointerAnimation=null;orbit?.classList.remove("is-looping");stage?.classList.remove("upgrade-spinning");upgradeInFlight=false;btn.classList.remove("is-rolling");btn.innerHTML='<span>Запустить апгрейд</span><b>↗</b>'; $("upgrade-orb").classList.remove("is-spinning");updateChance()}
};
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
const initialPage=location.pathname.replace(/\/$/,"")==="/game/upgrade"?"upgrade":location.pathname.replace(/^\//,"")||"home";showPage(["home","cases","upgrade","games","mines","inventory","bonuses","profile"].includes(initialPage)?initialPage:"home",false);window.addEventListener("popstate",()=>{const p=location.pathname.replace(/\/$/,"")==="/game/upgrade"?"upgrade":location.pathname.replace(/^\//,"")||"home";showPage(["home","cases","upgrade","games","mines","inventory","bonuses","profile"].includes(p)?p:"home",false)});refresh();

function acceptCookies(){try{localStorage.setItem("kor_cookie_ok","1")}catch(e){}const el=$("rub-cookie");if(el)el.remove()}
try{if(localStorage.getItem("kor_cookie_ok")==="1")$("rub-cookie")?.remove()}catch(e){}
