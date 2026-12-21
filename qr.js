"use strict";
const input = document.querySelector("#url");
const result = document.querySelector("#result");
const error = document.querySelector('[role="alert"]');
function generate() {
  result.hidden = true;
  error.textContent = "";
  const url = new URL(input.value);
  if (url.protocol !== "https:" || url.username || url.password) {
    error.textContent = "Нужна публичная HTTPS-ссылка без логина и пароля.";
    return;
  }
  const qr = qrcode(0, "H");
  qr.addData(url.href);
  try {
    qr.make();
  } catch {
    error.textContent = "Ссылка слишком длинная. Введи короткий адрес сайта.";
    return;
  }
  const n = qr.getModuleCount();
  const scale = 24;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = (n+10)*scale;
  const ctx = canvas.getContext("2d");
  ctx.scale(scale,scale);
  ctx.fillStyle = "white";
  ctx.fillRect(0,0,n+10,n+10);
  ctx.translate(5,5);
  ctx.fillStyle = "#b51458";
  for (let y=0;y<n;y++) {
    for (let x=0;x<n;x++) if (qr.isDark(y,x)) ctx.fillRect(x,y,1,1);
  }
  // Keep the heart small. From version 7 on, avoid the central alignment pattern.
  ctx.translate(n/2,n/2 + (n>=45 ? 7 : 0));
  ctx.fillStyle = "white";
  ctx.fillRect(-3.5,-3.5,7,7);
  ctx.fillStyle = "#f22d70";
  ctx.fill(new Path2D("M0 2.7C-6 -1.5 -1.7 -4.5 0 -2C1.7 -4.5 6 -1.5 0 2.7Z"));
  const png = canvas.toDataURL();
  document.querySelector("#code").src = png;
  document.querySelector("a").href = png;
  result.hidden = false;
}
document.querySelector("form").onsubmit = event => {
  event.preventDefault();
  generate();
};
input.oninput = () => {result.hidden = true; error.textContent = "";};
if (location.protocol === "https:") {
  input.value = new URL("./", location.href).href;
  generate();
}
