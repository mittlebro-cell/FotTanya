"use strict";
const $ = selector => document.querySelector(selector);
const glass = $(".glass");
const canvas = $("canvas");
const ctx = canvas.getContext("2d", {willReadFrequently: true});
const width = canvas.width = 800;
const height = canvas.height = 380;

function paintFog() {
  const gradient = ctx.createLinearGradient(0, 0, width * .35, height);
  gradient.addColorStop(0, "#ffe8f0");
  gradient.addColorStop(.45, "#ffbad2");
  gradient.addColorStop(1, "#fa91ae");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);
  ctx.filter = "blur(24px)";
  for (let i = 0; i < 36; i++) {
    ctx.fillStyle = i % 2 ? "#ffeff752" : "#f4678c33";
    ctx.beginPath();
    ctx.arc(Math.random()*width, Math.random()*height, 20+Math.random()*86, 0, 2*Math.PI);
    ctx.fill();
  }
  ctx.filter = "none";
  const mist = ctx.getImageData(0, 0, width, height);
  for (let i=0; i<mist.data.length; i+=4) {
    const grain = (Math.random() - .5) * 23;
    for (let c=0; c<3; c++) mist.data[i+c] += grain;
  }
  ctx.putImageData(mist, 0, 0);

  // Condensation with a soft shadow, a bright rim and a reflected highlight.
  for (let i=0; i<680; i++) {
    const x = Math.random()*width, y = Math.random()*height;
    const r = 1 + Math.random() ** 7 * 9;
    if (r > 4 && Math.abs(x-width/2)<165 && Math.abs(y-height/2)<130) continue;
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(r,r*(1+Math.random()*.55));
    const drop = ctx.createLinearGradient(0,-1,0,1);
    drop.addColorStop(0,"#bd46662e");
    drop.addColorStop(.55,"#fff1");
    drop.addColorStop(1,"#fff9");
    ctx.fillStyle = drop;
    ctx.beginPath();
    ctx.arc(0,0,1,0,2*Math.PI);
    ctx.shadowColor = "#ab425940";
    ctx.shadowOffsetY = r*.3;
    ctx.shadowBlur = r*.4;
    ctx.fill();
    ctx.fillStyle = "#fffd";
    ctx.beginPath();
    ctx.ellipse(-.3,-.48,.33,.2,-.6,0,2*Math.PI);
    ctx.fill();
    ctx.restore();
  }
}

function reveal() {
  glass.classList.add("wiping","clear");
  $("#skip").hidden = true;
  $("#next").hidden = false;
  $("#next").focus({preventScroll:true});
}

if (ctx) {
  paintFog();
  ctx.globalCompositeOperation = "destination-out";
  ctx.lineWidth = 128;
  ctx.lineCap = "round";
  let pointer, last, lastCheck = 0;
  function wipe(event) {
    if (event.pointerId !== pointer || glass.classList.contains("clear")) return;
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left)*width/rect.width;
    const y = (event.clientY - rect.top)*height/rect.height;
    ctx.beginPath();
    ctx.moveTo(last?.x ?? x, last?.y ?? y);
    ctx.lineTo(x,y);
    ctx.stroke();
    last = {x,y};
    if (event.type === "pointermove" && event.timeStamp-lastCheck < 90) return;
    lastCheck = event.timeStamp;
    const pixels = ctx.getImageData(0,0,width,height).data;
    let cleared = 0;
    for (let i=3;i<pixels.length;i+=4*97) if (pixels[i]<100) cleared++;
    if (cleared*97 > width*height*.24) {
      glass.classList.add("clear");
      $("#skip").style.visibility = "hidden";
    }
  }
  canvas.onpointerdown = event => {
    if (!event.isPrimary || event.button !== 0) return;
    pointer = event.pointerId;
    last = null;
    canvas.setPointerCapture(pointer);
    glass.classList.add("wiping");
    wipe(event);
  };
  canvas.onpointermove = wipe;
  canvas.onpointerup = wipe;
  canvas.onlostpointercapture = () => {
    pointer = undefined;
    // Touch browsers may suppress a tap made immediately after a swipe.
    if (glass.classList.contains("clear")) setTimeout(reveal, 350);
  };
}
$("#skip").onclick = reveal;

const date = $("#date"), time = $("#time");
const statusLine = $('[role="status"]');
let activity;
function localDay(now) {
  return [now.getFullYear(),String(now.getMonth()+1).padStart(2,"0"),String(now.getDate()).padStart(2,"0")].join("-");
}
function show(id) {
  for (const screen of document.querySelectorAll("section")) screen.hidden = screen.id !== id;
  if (id === "when") date.min = localDay(new Date());
  $("#error").textContent = statusLine.textContent = "";
  window.scrollTo(0,0);
  $("#" + id + " h1").focus({preventScroll:true});
}
$("#next").onclick = () => show("invite");
$("#yes").onclick = () => show("activity");
for (const back of document.querySelectorAll("[data-back]")) {
  back.onclick = () => show(back.dataset.back);
}

// One small dodge on hover or touch. A keyboard click always works.
const no = $("#no");
let dodged = false;
function dodge() {
  if (dodged || matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  dodged = true;
  no.classList.add("moved");
  return true;
}
no.onpointerenter = event => {if (event.pointerType === "mouse") dodge();};
no.onclick = event => {
  if (event.detail && dodge()) return;
  show("decline");
};

for (const choice of document.querySelectorAll(".choices button")) {
  choice.onclick = () => {
    activity = choice.lastChild.textContent;
    $("#plan").textContent = choice.querySelector("span").textContent + " " + activity;
    show("when");
  };
}
$("form").oninput = () => {$("#error").textContent = "";};
$("form").onsubmit = event => {
  event.preventDefault();
  const stamp = date.value + "T" + time.value;
  const meeting = new Date(stamp);
  if (!(meeting > new Date()) || localDay(meeting) !== date.value ||
      meeting.toTimeString().slice(0,5) !== time.value) {
    $("#error").textContent = "Выбери дату и время в будущем";
    return;
  }
  const day = meeting.toLocaleDateString("ru-RU",{day:"numeric",month:"long",year:"numeric"});
  const text = `Паша, давай пойдём на свидание! ❤️\nМой выбор — ${activity.toLowerCase()}.\nМне удобно ${day} в ${time.value}.\nТаня`;
  $("#message").textContent = text;
  $("#send").href = "https://t.me/pash1ik?text=" + encodeURIComponent(text);
  show("final");
};
$("#copy").onclick = async () => {
  const message = $("#message");
  try {
    await navigator.clipboard.writeText(message.textContent);
    statusLine.textContent = "Сообщение скопировано ♥";
  } catch {
    const range = document.createRange();
    range.selectNodeContents(message);
    getSelection().removeAllRanges();
    getSelection().addRange(range);
    statusLine.textContent = "Выдели текст сообщения и нажми «Копировать»";
  }
};
