const $ = (id) => document.getElementById(id);
const STORE = "fitnessTrackerPro_v1";
const defaults = {profile:null,weights:[],workouts:[],food:[],water:0,waterDate:new Date().toDateString(),menuIndex:0};
let state = loadState(), timerSeconds=90, timerInterval=null;

function loadState(){try{return {...defaults,...JSON.parse(localStorage.getItem(STORE)||"{}")}}catch{return {...defaults}}}
function save(){localStorage.setItem(STORE,JSON.stringify(state));}
function toast(msg){const t=$("toast");t.textContent=msg;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),2200)}
function today(){return new Date().toLocaleDateString("ru-RU",{day:"numeric",month:"long",year:"numeric"})}
function switchTab(name){document.querySelectorAll(".page").forEach(p=>p.classList.toggle("active",p.id===name));document.querySelectorAll(".tab").forEach(b=>b.classList.toggle("active",b.dataset.tab===name));if(name==="profile")fillProfile()}
document.querySelectorAll(".tab").forEach(b=>b.addEventListener("click",()=>switchTab(b.dataset.tab)));
document.querySelectorAll("[data-go]").forEach(b=>b.addEventListener("click",()=>switchTab(b.dataset.go)));
$("profileShortcut").onclick=()=>switchTab("profile");
$("todayDate").textContent=today();

const focusNames={chest:"Грудь",back:"Спина",arms:"Руки",shoulders:"Плечи",legs:"Ноги",glutes:"Ягодицы",abs:"Пресс"};
const goalNames={bulk:"Набор мышечной массы",cut:"Похудение",maintain:"Поддержание формы",recomp:"Рекомпозиция тела",strength:"Увеличение силы"};
function getChecked(name){return [...document.querySelectorAll(`input[name="${name}"]:checked`)].map(x=>x.value)}
function profileFromForm(prefix){return {name:$(prefix+"Name")?.value||"",sex:$(prefix+"Sex").value,age:+$(prefix+"Age").value,height:+$(prefix+"Height").value,weight:+$(prefix+"Weight").value,goal:$(prefix+"Goal").value,days:+$(prefix+"Days").value,level:$(prefix+"Level")?.value||"beginner",place:$(prefix+"Place")?.value||"gym",activity:+($(prefix+"Activity")?.value||1.55),focus:getChecked(prefix==="setup"?"setupFocus":"focus")}}
function validProfile(p){return p.age>=14&&p.age<=100&&p.height>=120&&p.height<=230&&p.weight>=35&&p.weight<=250}
function calculate(p){
 const bmr=10*p.weight+6.25*p.height-5*p.age+(p.sex==="male"?5:-161);
 const tdee=bmr*(p.activity||1.55);
 let calories=tdee;
 if(p.goal==="bulk")calories+=250;
 if(p.goal==="cut")calories-=350;
 if(p.goal==="recomp")calories-=100;
 if(p.goal==="strength")calories+=100;
 const protein=p.weight*(p.goal==="cut"?2:1.8), fat=p.weight*.8, carbs=Math.max(0,(calories-protein*4-fat*9)/4);
 return {bmr:Math.round(bmr),tdee:Math.round(tdee),calories:Math.round(calories),protein:Math.round(protein),fat:Math.round(fat),carbs:Math.round(carbs)};
}
function setProfile(p){state.profile=p;state.weights.push({date:new Date().toLocaleDateString("ru-RU"),weight:p.weight});save();renderAll();$("setupDialog").close();toast("Профиль сохранён, план создан!")}
$("startSetup").onclick=()=>$("setupDialog").showModal();
$("setupForm").addEventListener("submit",e=>{e.preventDefault();const p=profileFromForm("setup");p.level="beginner";p.place="gym";p.activity=1.55;if(!validProfile(p)){toast("Проверь возраст, рост и вес");return}setProfile(p)});
$("profileForm").addEventListener("submit",e=>{e.preventDefault();const p=profileFromForm("profile");if(!validProfile(p)){toast("Проверь возраст, рост и вес");return}setProfile(p);switchTab("dashboard")});
function fillProfile(){const p=state.profile;if(!p)return;["name","sex","age","height","weight","goal","level","days","place","activity"].forEach(k=>{const el=$("profile"+k[0].toUpperCase()+k.slice(1));if(el&&p[k]!=null)el.value=p[k]});document.querySelectorAll('input[name="focus"]').forEach(x=>x.checked=(p.focus||[]).includes(x.value))}
function todayFood(){
 const date=new Date().toLocaleDateString("ru-RU");
 return state.food.filter(x=>x.date===date).reduce((a,x)=>({
  kcal:a.kcal+(+x.kcal||0),p:a.p+(+x.p||0),f:a.f+(+x.f||0),c:a.c+(+x.c||0)
 }),{kcal:0,p:0,f:0,c:0});
}
function setBar(id,value,target){
 const percent=target>0?Math.min(100,Math.round(value/target*100)):0;
 $(id).style.width=percent+"%";
}
function renderDashboard(){
 const p=state.profile;if(!p){$("welcomeTitle").textContent="Начни с настройки профиля";$("welcomeSubtitle").textContent="Ответь на несколько вопросов — приложение подготовит план тренировок и питания.";return}
 const c=calculate(p), eaten=todayFood();$("welcomeTitle").textContent=`Привет${p.name?", "+p.name:""}! Готов к прогрессу?`;$("welcomeSubtitle").textContent=`Цель: ${goalNames[p.goal]}. Твой ориентир — ${c.calories} ккал в день.`;
 $("dashWeight").textContent=p.weight;$("dashCalories").textContent=c.calories;$("dashWorkouts").textContent=state.workouts.length;$("dashWater").textContent=state.water;
 $("proteinGoal").textContent=`${Math.round(eaten.p)} / ${c.protein} г`;$("fatGoal").textContent=`${Math.round(eaten.f)} / ${c.fat} г`;$("carbGoal").textContent=`${Math.round(eaten.c)} / ${c.carbs} г`;
 setBar("proteinBar",eaten.p,c.protein);setBar("fatBar",eaten.f,c.fat);setBar("carbBar",eaten.c,c.carbs);
 const day=new Date().getDay(), dayNames=["Воскресенье","Понедельник","Вторник","Среда","Четверг","Пятница","Суббота"];
 const plan=makePlan(p);const todayPlan=plan.find(x=>x.dayIndex===day);
 $("todayPlan").innerHTML=todayPlan?`<strong>${todayPlan.title}</strong><p class="muted">${todayPlan.exercises.length} упражнений · примерно 45–70 минут</p><button class="secondary" onclick="switchTab('workouts')">Перейти к тренировке</button>`:`<strong>Восстановление</strong><p class="muted">Сегодня можно отдохнуть, прогуляться и восстановиться.</p>`;
}
function exerciseSet(p,group){
 const home=p.place==="home";
 const bank={
 chest:home?["Отжимания от пола — 3×8–15","Отжимания с узкой постановкой — 3×8–12","Отжимания с ногами на возвышении — 3×8–12"]:["Жим штанги лёжа — 3×6–10","Жим гантелей на наклонной скамье — 3×8–12","Сведение рук в кроссовере — 3×12–15"],
 back:home?["Тяга резинки к поясу — 3×12–15","Тяга гантели в наклоне — 3×10–12","Обратные снежные ангелы — 3×12"]:["Подтягивания или верхний блок — 3×8–12","Тяга горизонтального блока — 3×10–12","Тяга гантели одной рукой — 3×10–12"],
 arms:home?["Сгибание рук с гантелями — 3×10–12","Разгибание рук с гантелью — 3×10–12"]:["Подъём штанги на бицепс — 3×8–12","Разгибание рук на блоке — 3×10–15"],
 shoulders:home?["Жим гантелей вверх — 3×8–12","Махи гантелями в стороны — 3×12–15"]:["Жим гантелей сидя — 3×8–12","Махи гантелями в стороны — 3×12–15","Обратная бабочка — 3×12–15"],
 legs:home?["Приседания с собственным весом — 3×12–20","Выпады назад — 3×10 на ногу","Ягодичный мост — 3×12–15"]:["Приседания со штангой или гоблет-присед — 3×6–10","Жим ногами — 3×10–12","Сгибание ног — 3×10–15"],
 glutes:home?["Ягодичный мост — 4×12–15","Болгарские выпады — 3×10 на ногу","Отведение ноги назад — 3×15"]:["Ягодичный мост со штангой — 4×8–12","Румынская тяга — 3×8–12","Отведение ног в тренажёре — 3×12–15"],
 abs:["Планка — 3×30–45 сек","Скручивания — 3×12–15","Подъём коленей — 3×10–15"]
 };
 return bank[group]||[];
}
function makePlan(p){
 const days=+p.days||3, groups=(p.focus&&p.focus.length?p.focus:["chest","back","legs","shoulders"]);
 let templates;
 if(days===2)templates=[["Всё тело A",["legs","chest","back","abs"]],["Всё тело B",["glutes","shoulders","back","arms"]]];
 else if(days===3)templates=[["Верх тела",["chest","back","arms"]],["Ноги и корпус",["legs","glutes","abs"]],["Верх + плечи",["back","chest","shoulders"]]];
 else if(days===4)templates=[["Верх A",["chest","back","arms"]],["Низ A",["legs","glutes","abs"]],["Верх B",["back","shoulders","chest"]],["Низ B",["legs","glutes","abs"]]];
 else templates=[["Грудь + трицепс",["chest","arms"]],["Спина + бицепс",["back","arms"]],["Ноги + ягодицы",["legs","glutes"]],["Плечи + пресс",["shoulders","abs"]],["Верх тела",["chest","back","shoulders"]],["Ноги + корпус",["legs","glutes","abs"]]].slice(0,days);
 const weekDays=days===2?["Понедельник","Четверг"]:days===3?["Понедельник","Среда","Пятница"]:days===4?["Понедельник","Вторник","Четверг","Суббота"]:["Понедельник","Вторник","Среда","Четверг","Пятница","Суббота"];
 return templates.map((t,i)=>{let selected=t[1].filter(g=>groups.includes(g));if(!selected.length)selected=[t[1][0]];let exercises=selected.flatMap(g=>exerciseSet(p,g));if(p.goal==="cut")exercises.push("Кардио умеренной интенсивности — 10–20 минут");return {day:weekDays[i],dayIndex:["Понедельник","Вторник","Среда","Четверг","Пятница","Суббота"].indexOf(weekDays[i])+1,title:t[0],exercises}})}
function renderWorkouts(){
 const p=state.profile;if(!p){$("workoutSchedule").textContent="Сначала настрой профиль.";$("activeWorkout").textContent="Нет данных.";return}
 const plan=makePlan(p);$("splitTag").textContent=p.days+" ДНЯ В НЕДЕЛЮ";$("workoutDescription").textContent=`${goalNames[p.goal]} · ${p.place==="home"?"домашние тренировки":"тренажёрный зал"} · ${p.level==="beginner"?"начальный":p.level==="advanced"?"продвинутый":"средний"} уровень`;
 $("workoutSchedule").innerHTML=plan.map((d,i)=>`<div class="day-card"><div class="day-head"><strong>${d.day} · ${d.title}</strong><button class="secondary" onclick="showWorkout(${i})">Открыть</button></div><small class="muted">${d.exercises.length} упражнений</small></div>`).join("");showWorkout(0);
}
function showWorkout(index){const p=state.profile;if(!p)return;const d=makePlan(p)[index];$("activeWorkout").innerHTML=`<h3>${d.day}: ${d.title}</h3>`+d.exercises.map((x,i)=>`<label class="exercise-row"><input type="checkbox"> <span>${x}</span></label>`).join("")+`<button class="primary full" id="finishWorkout">Завершить тренировку</button>`;$("finishWorkout").onclick=()=>{state.workouts.unshift({date:new Date().toLocaleDateString("ru-RU"),name:d.title});save();renderAll();toast("Тренировка добавлена в историю")}}
$("regenerateWorkout").onclick=()=>{renderWorkouts();toast("План обновлён по твоим настройкам")};
function menus(goal){const bulk=goal==="bulk"||goal==="strength";const cut=goal==="cut";return [
[{icon:"🥣",name:"Завтрак",desc:bulk?"Овсянка, молоко, банан и яйца":"Омлет с овощами и цельнозерновой тост"},
{icon:"🍚",name:"Обед",desc:bulk?"Рис, куриная грудка и овощи":"Индейка, гречка и большой овощной салат"},
{icon:"🥛",name:"Перекус",desc:bulk?"Творог, ягоды и орехи":"Греческий йогурт и яблоко"},
{icon:"🐟",name:"Ужин",desc:bulk?"Картофель, рыба и овощи":"Рыба, запечённые овощи и немного крупы"}],
[{icon:"🍳",name:"Завтрак",desc:"Яйца, цельнозерновой хлеб и овощи"},{icon:"🍗",name:"Обед",desc:"Курица, булгур и овощной салат"},{icon:"🍌",name:"Перекус",desc:"Банан и натуральный йогурт"},{icon:"🥩",name:"Ужин",desc:"Постная говядина, гречка и овощи"}],
[{icon:"🥞",name:"Завтрак",desc:"Творожные оладьи и ягоды"},{icon:"🍝",name:"Обед",desc:"Макароны из твёрдых сортов и индейка"},{icon:"🥜",name:"Перекус",desc:"Кефир и небольшая порция орехов"},{icon:"🥗",name:"Ужин",desc:"Тунец, картофель и салат"}]
][state.menuIndex%3]}
function renderNutrition(){const p=state.profile;if(!p){$("mealList").textContent="Настрой профиль, чтобы получить рекомендации.";return}const c=calculate(p),e=todayFood();$("foodCalories").textContent=c.calories;$("foodProtein").textContent=c.protein;$("foodFat").textContent=c.fat;$("foodCarbs").textContent=c.carbs;$("todayFoodCalories").textContent=Math.round(e.kcal);$("todayFoodTarget").textContent=c.calories;$("todayFoodProtein").textContent=Math.round(e.p);$("todayFoodFat").textContent=Math.round(e.f);$("todayFoodCarbs").textContent=Math.round(e.c);$("todayFoodBar").style.width=Math.min(100,c.calories?e.kcal/c.calories*100:0)+"%";const remaining=c.calories-e.kcal;$("todayFoodRemaining").textContent=remaining>=0?`Осталось примерно ${Math.round(remaining)} ккал на сегодня.`:`Превышение ориентира примерно на ${Math.round(Math.abs(remaining))} ккал.`;$("mealList").innerHTML=menus(p.goal).map(m=>`<div class="meal"><span class="meal-icon">${m.icon}</span><div><strong>${m.name}</strong><small>${m.desc}</small></div></div>`).join("");$("menuNote").textContent=`Цель: ${goalNames[p.goal]}. Ориентир — ${c.calories} ккал, ${c.protein} г белка, ${c.fat} г жиров и ${c.carbs} г углеводов. Меню примерное.`;renderFoodLog()}
$("newMenu").onclick=()=>{state.menuIndex++;save();renderNutrition();toast("Показан другой вариант меню")};
$("foodForm").addEventListener("submit",e=>{e.preventDefault();state.food.unshift({name:$("foodName").value,kcal:+$("foodKcal").value,p:+$("foodP").value||0,f:+$("foodF").value||0,c:+$("foodC").value||0,date:new Date().toLocaleDateString("ru-RU")});save();e.target.reset();$("foodP").value=$("foodF").value=$("foodC").value=0;renderFoodLog();renderDashboard();renderNutrition();toast("Добавлено в дневник")});
function renderFoodLog(){$("foodLog").innerHTML=state.food.length?state.food.slice(0,12).map((f,i)=>`<div class="log-item"><span>${f.name} <small class="muted">· ${f.kcal} ккал</small></span><button onclick="removeFood(${i})">Удалить</button></div>`).join(""):"<p class='muted'>Пока нет записей.</p>"}
function removeFood(i){state.food.splice(i,1);save();renderFoodLog();renderDashboard();renderNutrition()}
$("calcForm").addEventListener("submit",e=>{e.preventDefault();const p={sex:$("calcSex").value,age:+$("calcAge").value,height:+$("calcHeight").value,weight:+$("calcWeight").value,activity:+$("calcActivity").value,goal:$("calcGoal").value};if(!validProfile(p)){toast("Проверь введённые данные");return}const c=calculate(p);$("calcResult").innerHTML=`<strong>Твой ориентир</strong><div class="result-grid"><div><small>Основной обмен</small><b>${c.bmr}</b><small>ккал</small></div><div><small>Поддержание</small><b>${c.tdee}</b><small>ккал</small></div><div><small>Твоя цель</small><b>${c.calories}</b><small>ккал</small></div><div><small>Белки</small><b>${c.protein} г</b></div><div><small>Жиры</small><b>${c.fat} г</b></div><div><small>Углеводы</small><b>${c.carbs} г</b></div></div><p class="muted">Это оценка, а не медицинское назначение. Корректируй рацион по динамике веса, самочувствию и рекомендациям специалиста.</p>`});
$("bmiForm").addEventListener("submit",e=>{e.preventDefault();const h=+$("bmiHeight").value/100,w=+$("bmiWeight").value;if(h<1.2||h>2.3||w<25||w>300){toast("Проверь рост и вес");return}const bmi=w/(h*h);let label=bmi<18.5?"Ниже условного диапазона":bmi<25?"Условный диапазон нормы":bmi<30?"Выше условного диапазона":"Высокое значение";$("bmiResult").innerHTML=`<strong>ИМТ: ${bmi.toFixed(1)}</strong><p>${label}</p><small class="muted">Для подростков ИМТ оценивают с учётом возраста и пола. У тренирующихся людей показатель может быть неточным из-за мышечной массы.</small>`});
$("weightForm").addEventListener("submit",e=>{e.preventDefault();const w=+$("weightInput").value;if(w<25||w>300)return;state.weights.push({date:new Date().toLocaleDateString("ru-RU"),weight:w});if(state.profile)state.profile.weight=w;save();$("weightInput").value="";renderAll();toast("Вес сохранён")});
$("workoutLogForm").addEventListener("submit",e=>{e.preventDefault();state.workouts.unshift({date:new Date().toLocaleDateString("ru-RU"),name:$("workoutLogName").value});save();$("workoutLogName").value="";renderAll();toast("Запись добавлена")});
function renderProgress(){$("weightHistory").innerHTML=state.weights.length?[...state.weights].reverse().slice(-10).map(x=>`<div class="history-item"><span>${x.date}</span><b>${x.weight} кг</b></div>`).join(""):"<p class='muted'>Добавь первое измерение веса.</p>";$("workoutHistory").innerHTML=state.workouts.length?state.workouts.slice(0,10).map(x=>`<div class="history-item"><span>${x.name}</span><b>${x.date}</b></div>`).join(""):"<p class='muted'>Здесь появятся выполненные тренировки.</p>";$("waterTotal").textContent=state.water+" мл"}
function updateWater(n){const now=new Date().toDateString();if(state.waterDate!==now){state.water=0;state.waterDate=now}state.water=Math.max(0,state.water+n);save();renderProgress();renderDashboard()}
$("waterAdd").onclick=()=>updateWater(250);$("waterQuick").onclick=()=>{updateWater(250);toast("+250 мл воды")};$("waterReset").onclick=()=>{state.water=0;state.waterDate=new Date().toDateString();save();renderAll()};
function renderAll(){renderDashboard();renderWorkouts();renderNutrition();renderProgress();if(state.profile){$("welcomeCard").querySelector("button").textContent="Изменить профиль"}}
$("exportData").onclick=()=>{const blob=new Blob([JSON.stringify({exportedAt:new Date().toISOString(),data:state},null,2)],{type:"application/json"});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="fitness-tracker-backup.json";a.click();URL.revokeObjectURL(url);toast("Резервная копия скачана")};
$("clearData").onclick=()=>{if(confirm("Удалить профиль, тренировки, питание и всю историю?")){localStorage.removeItem(STORE);state={...defaults};renderAll();fillProfile();toast("Данные удалены")}};
function tickTimer(){timerSeconds--;if(timerSeconds<=0){clearInterval(timerInterval);timerInterval=null;timerSeconds=0;toast("Отдых завершён!");}renderTimer()}
function renderTimer(){$("timerDisplay").textContent=String(Math.floor(timerSeconds/60)).padStart(2,"0")+":"+String(timerSeconds%60).padStart(2,"0")}
$("timerStart").onclick=()=>{if(timerInterval){clearInterval(timerInterval);timerInterval=null;$("timerStart").textContent="Продолжить"}else{if(timerSeconds===0)timerSeconds=90;timerInterval=setInterval(tickTimer,1000);$("timerStart").textContent="Пауза"}};
$("timerReset").onclick=()=>{clearInterval(timerInterval);timerInterval=null;timerSeconds=90;$("timerStart").textContent="Старт";renderTimer()};
if(state.waterDate!==new Date().toDateString()){state.water=0;state.waterDate=new Date().toDateString();save()}
renderTimer();renderAll();
if(!state.profile)setTimeout(()=>$("setupDialog").showModal(),450);
