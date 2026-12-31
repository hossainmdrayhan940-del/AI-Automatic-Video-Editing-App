const videoInput = document.getElementById("videoInput");
const clipList = document.getElementById("clipList");
const topicInput = document.getElementById("topicInput");
const generateHookBtn = document.getElementById("generateHookBtn");
const captionInput = document.getElementById("captionInput");
const durationMode = document.getElementById("durationMode");
const styleSelect = document.getElementById("styleSelect");
const ratioSelect = document.getElementById("ratioSelect");
const saveDraftBtn = document.getElementById("saveDraftBtn");
const exportBtn = document.getElementById("exportBtn");
const statusText = document.getElementById("statusText");

let mediaItems = [];
let isExporting = false;
let hookIndex = 0;

function formatDuration(seconds) {
  if (!Number.isFinite(seconds)) return "00:00";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function renderClips() {
  clipList.innerHTML = "";
  if (mediaItems.length === 0) {
    clipList.innerHTML = `<div class="clip-item">কোনো ভিডিও বা ছবি যোগ করা হয়নি।</div>`;
    return;
  }
  mediaItems.forEach((item, index) => {
    const div = document.createElement("div");
    div.className = "clip-item";
    const label = item.type === "image" ? "ছবি (Zoom)" : `ভিডিও (${formatDuration(item.duration)})`;
    div.textContent = `${index + 1}. ${item.name} — ${label}`;
    clipList.appendChild(div);
  });
}

function buildHooks(topic) {
  const t = (topic || "এই ভিডিওটি").trim();
  return [
    `মাত্র ৩ সেকেন্ডে দেখুন: ${t} কেন সেরা!`,
    `বাজেট কম? ${t} দিয়েই পান প্রো-লেভেল রেজাল্ট`,
    `ভুল করবেন না—${t} নেওয়ার আগে এটা দেখুন`
  ];
}

generateHookBtn.addEventListener("click", () => {
  const hooks = buildHooks(topicInput.value);
  captionInput.value = hooks[hookIndex % hooks.length];
  hookIndex += 1;
  statusText.textContent = "স্ট্যাটাস: নতুন হুক তৈরি হয়েছে।";
});

videoInput.addEventListener("change", async (event) => {
  const files = Array.from(event.target.files || []);
  mediaItems = [];

  for (const file of files) {
    if (file.type.startsWith("image/")) {
      mediaItems.push({ file, name: file.name, type: "image", duration: 4 });
    } else {
      const url = URL.createObjectURL(file);
      const duration = await new Promise((resolve) => {
        const video = document.createElement("video");
        video.preload = "metadata";
        video.onloadedmetadata = () => { URL.revokeObjectURL(url); resolve(video.duration || 0); };
        video.onerror = () => { URL.revokeObjectURL(url); resolve(0); };
        video.src = url;
      });
      mediaItems.push({ file, name: file.name, type: "video", duration });
    }
  }
  renderClips();
  statusText.textContent = `স্ট্যাটাস: ${mediaItems.length}টি ফাইল লোড হয়েছে।`;
});

saveDraftBtn.addEventListener("click", () => {
  const draft = {
    topic: topicInput.value.trim(),
    caption: captionInput.value.trim(),
    durationMode: durationMode.value,
    style: styleSelect.value,
    ratio: ratioSelect.value,
    savedAt: new Date().toISOString()
  };
  localStorage.setItem("cutline_draft_v2", JSON.stringify(draft));
  statusText.textContent = "স্ট্যাটাস: ড্রাফট সেভ হয়েছে।";
});

function getFilterByStyle(style) {
  if (style === "promo") return "contrast(1.12) saturate(1.22) brightness(1.05)";
  if (style === "cinematic") return "contrast(1.15) saturate(0.9)";
  if (style === "reel") return "contrast(1.08) saturate(1.15)";
  return "none";
}

function getTypedCaption(fullText, elapsedSec) {
  const chars = Array.from(fullText || "");
  if (!chars.length) return "";
  const speed = 12;
  const count = Math.min(chars.length, Math.max(1, Math.floor(elapsedSec * speed)));
  const typed = chars.slice(0, count).join("");
  const cursor = count < chars.length && Math.floor(elapsedSec * 4) % 2 === 0 ? "|" : "";
  return typed + cursor;
}

function wrapText(ctx, text, maxWidth) {
  const words = text.split(" ");
  const lines = [];
  let current = "";
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, 3);
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawCaption(ctx, canvas, text) {
  if (!text) return;
  const isVertical = canvas.height > canvas.width;
  const fontSize = isVertical ? 34 : 30;
  const lineHeight = fontSize + 10;
  const maxWidth = canvas.width - 112;

  ctx.save();
  ctx.font = `700 ${fontSize}px sans-serif`;
  const lines = wrapText(ctx, text, maxWidth);
  const padY = 18;
  const boxHeight = lines.length * lineHeight + padY * 2;
  const bottomMargin = isVertical ? 140 : 88;
  const boxY = canvas.height - boxHeight - bottomMargin;

  let widest = 0;
  for (const line of lines) {
    widest = Math.max(widest, ctx.measureText(line).width);
  }
  const boxWidth = Math.min(canvas.width - 64, widest + 56);
  const boxX = (canvas.width - boxWidth) / 2;

  drawRoundedRect(ctx, boxX, boxY, boxWidth, boxHeight, 14);
  ctx.fillStyle = "rgba(0, 0, 0, 0.78)";
  ctx.fill();

  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  lines.forEach((line, i) => {
    const y = boxY + padY + lineHeight * (i + 0.5);
    ctx.fillText(line, canvas.width / 2, y);
  });
  ctx.restore();
}

function drawEndCta(ctx, canvas, topic) {
  const isVertical = canvas.height > canvas.width;
  const cardW = Math.min(canvas.width - 80, 560);
  const cardH = isVertical ? 170 : 140;
  const x = (canvas.width - cardW) / 2;
  const y = (canvas.height - cardH) / 2;
  const label = (topic || "এই অফারটি").trim();

  ctx.save();
  drawRoundedRect(ctx, x, y, cardW, cardH, 20);
  ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#38bdf8";
  ctx.stroke();

  ctx.fillStyle = "#38bdf8";
  ctx.font = "700 24px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("Save & Share", canvas.width / 2, y + 48);

  ctx.fillStyle = "#ffffff";
  ctx.font = "700 30px sans-serif";
  ctx.fillText(`${label} — বিস্তারিত জানতে কমেন্ট করুন`, canvas.width / 2, y + 104, cardW - 36);
  ctx.restore();
}

function drawVideoFrame(ctx, canvas, video, filterCss, captionText, showCta, topicText) {
  ctx.save();
  ctx.fillStyle = "#000000";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const vw = video.videoWidth || canvas.width;
  const vh = video.videoHeight || canvas.height;
  const scale = Math.min(canvas.width / vw, canvas.height / vh);
  const dw = vw * scale;
  const dh = vh * scale;

  ctx.filter = filterCss;
  ctx.drawImage(video, (canvas.width - dw) / 2, (canvas.height - dh) / 2, dw, dh);
  ctx.restore();

  drawCaption(ctx, canvas, captionText);
  if (showCta) drawEndCta(ctx, canvas, topicText);
}

exportBtn.addEventListener("click", async () => {
  if (isExporting) return;
  if (!mediaItems.length) {
    statusText.textContent = "স্ট্যাটাস: আগে একটি ভিডিও বা ছবি সিলেক্ট করুন।";
    return;
  }
  if (typeof MediaRecorder === "undefined") {
    statusText.textContent = "স্ট্যাটাস: এই ব্রাউজারে Export সাপোর্ট করছে না।";
    return;
  }

  isExporting = true;
  exportBtn.disabled = true;
  const limitSec = durationMode.value === "full" ? Infinity : Number(durationMode.value);
  const topicText = (topicInput.value || "").trim();
  const captionText = (captionInput.value || "").trim() || buildHooks(topicText)[0];
  const filterCss = getFilterByStyle(styleSelect.value);

  const isVertical = ratioSelect.value === "9:16";
  const canvas = document.createElement("canvas");
  canvas.width = isVertical ? 540 : 960;
  canvas.height = isVertical ? 960 : 540;
  const ctx = canvas.getContext("2d");

  const stream = canvas.captureStream(24);
  const mimeType = ["video/webm;codecs=vp8", "video/webm"]
    .find((t) => MediaRecorder.isTypeSupported(t)) || "";
  const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);

  const chunks = [];
  recorder.ondataavailable = (e) => { if (e.data && e.data.size > 0) chunks.push(e.data); };
  const stopped = new Promise((resolve) => { recorder.onstop = resolve; });

  let startTime = 0;
  let recorderStarted = false;
  statusText.textContent = "স্ট্যাটাস: প্রথম ফ্রেম প্রস্তুত হচ্ছে...";

  try {
    for (let i = 0; i < mediaItems.length; i += 1) {
      const item = mediaItems[i];
      const elapsedBefore = recorderStarted ? (performance.now() - startTime) / 1000 : 0;
      if (elapsedBefore >= limitSec) break;

      const isLastItem = i === mediaItems.length - 1;

      if (item.type === "image") {
        const imgUrl = URL.createObjectURL(item.file);
        const img = new Image();
        img.src = imgUrl;
        await new Promise((res, rej) => { img.onload = res; img.onerror = rej; });

        const segStart = performance.now();
        const segDuration = Math.min(3.5, limitSec - elapsedBefore);

        ctx.fillStyle = "#000000";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        const scale0 = Math.min(canvas.width / img.width, canvas.height / img.height);
        ctx.filter = filterCss;
        ctx.drawImage(img, (canvas.width - img.width * scale0) / 2, (canvas.height - img.height * scale0) / 2, img.width * scale0, img.height * scale0);
        ctx.filter = "none";
        drawCaption(ctx, canvas, getTypedCaption(captionText, 0));

        if (!recorderStarted) {
          recorder.start(250);
          startTime = performance.now();
          recorderStarted = true;
          statusText.textContent = "স্ট্যাটাস: CTA ও টাইপিং ক্যাপশনসহ রেন্ডার হচ্ছে...";
        }

        await new Promise((resolve) => {
          const step = () => {
            const now = performance.now();
            const p = Math.min(1, (now - segStart) / (segDuration * 1000));
            const zoom = 1 + p * 0.14;
            const elapsedNow = (now - startTime) / 1000;

            ctx.fillStyle = "#000000";
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            const scale = Math.min(canvas.width / img.width, canvas.height / img.height) * zoom;
            const dw = img.width * scale;
            const dh = img.height * scale;
            ctx.filter = filterCss;
            ctx.drawImage(img, (canvas.width - dw) / 2, (canvas.height - dh) / 2, dw, dh);
            ctx.filter = "none";
            drawCaption(ctx, canvas, getTypedCaption(captionText, elapsedNow));
            if (isLastItem && p > 0.65) drawEndCta(ctx, canvas, topicText);

            if (p < 1 && elapsedNow < limitSec) {
              requestAnimationFrame(step);
            } else {
              resolve();
            }
          };
          requestAnimationFrame(step);
        });
        URL.revokeObjectURL(imgUrl);
      } else {
        const vidUrl = URL.createObjectURL(item.file);
        const video = document.createElement("video");
        video.src = vidUrl;
        video.muted = true;
        video.playsInline = true;
        await new Promise((res, rej) => {
          video.onloadedmetadata = res;
          video.onerror = rej;
        });

        await new Promise((resolve) => {
          video.currentTime = 0;
          video.onseeked = resolve;
        });
        drawVideoFrame(ctx, canvas, video, filterCss, getTypedCaption(captionText, 0), false, topicText);

        if (!recorderStarted) {
          recorder.start(250);
          startTime = performance.now();
          recorderStarted = true;
          statusText.textContent = "স্ট্যাটাস: CTA ও টাইপিং ক্যাপশনসহ রেন্ডার হচ্ছে...";
        }

        await video.play();
        await new Promise((resolve) => {
          const draw = () => {
            const elapsedNow = (performance.now() - startTime) / 1000;
            if (video.paused || video.ended || elapsedNow >= limitSec) {
              video.pause();
              resolve();
              return;
            }
            const nearEnd = isLastItem && video.duration && video.currentTime >= video.duration - 1.8;
            drawVideoFrame(ctx, canvas, video, filterCss, getTypedCaption(captionText, elapsedNow), nearEnd, topicText);
            requestAnimationFrame(draw);
          };
          requestAnimationFrame(draw);
        });
        URL.revokeObjectURL(vidUrl);
      }
    }

    if (recorderStarted) {
      recorder.stop();
      await stopped;
    }

    const blob = new Blob(chunks, { type: mimeType || "video/webm" });
    const downloadUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = downloadUrl;
    a.download = `cutline-${durationMode.value}s-${ratioSelect.value.replace(":", "x")}.webm`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(downloadUrl), 2000);

    statusText.textContent = "স্ট্যাটাস: Save & Share কার্ডসহ ভিডিও ডাউনলোড শুরু হয়েছে।";
  } catch (err) {
    console.error(err);
    statusText.textContent = "স্ট্যাটাস: রেন্ডারে সমস্যা হয়েছে। ছোট ফাইল দিয়ে চেষ্টা করুন।";
  } finally {
    isExporting = false;
    exportBtn.disabled = false;
  }
});

const savedRaw = localStorage.getItem("cutline_draft_v2");
if (savedRaw) {
  try {
    const saved = JSON.parse(savedRaw);
    if (saved.topic) topicInput.value = saved.topic;
    if (saved.caption) captionInput.value = saved.caption;
    if (saved.durationMode) durationMode.value = saved.durationMode;
    if (saved.style) styleSelect.value = saved.style;
    if (saved.ratio) ratioSelect.value = saved.ratio;
    statusText.textContent = "স্ট্যাটাস: আগের ড্রাফট লোড হয়েছে।";
  } catch (e) { console.error(e); }
}
renderClips();
