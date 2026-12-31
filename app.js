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
  const t = (topic || "এই অফারটি").trim();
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
  statusText.textContent = "স্ট্যাটাস: নতুন হুক তৈরি হয়েছে (আবার চাপলে অন্য হুক আসবে)।";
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

function drawCaption(ctx, canvas, text) {
  if (!text) return;
  const fontSize = canvas.height > canvas.width ? 42 : 36;
  ctx.font = `bold ${fontSize}px sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  const maxWidth = canvas.width - 70;
  const boxHeight = fontSize + 26;
  const boxY = canvas.height - boxHeight - 70;
  const boxWidth = Math.min(ctx.measureText(text).width + 48, maxWidth);
  const boxX = (canvas.width - boxWidth) / 2;

  ctx.fillStyle = "rgba(0, 0, 0, 0.7)";
  ctx.fillRect(boxX, boxY, boxWidth, boxHeight);
  ctx.fillStyle = "#ffffff";
  ctx.fillText(text, canvas.width / 2, boxY + boxHeight / 2, maxWidth - 24);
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
  const captionText = captionInput.value.trim();
  const filterCss = getFilterByStyle(styleSelect.value);

  const isVertical = ratioSelect.value === "9:16";
  const canvas = document.createElement("canvas");
  canvas.width = isVertical ? 720 : 1280;
  canvas.height = isVertical ? 1280 : 720;
  const ctx = canvas.getContext("2d");

  const stream = canvas.captureStream(30);
  const mimeType = ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"]
    .find((t) => MediaRecorder.isTypeSupported(t)) || "";
  const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);

  const chunks = [];
  recorder.ondataavailable = (e) => { if (e.data && e.data.size > 0) chunks.push(e.data); };
  const stopped = new Promise((resolve) => { recorder.onstop = resolve; });

  const startTime = performance.now();
  recorder.start();
  statusText.textContent = "স্ট্যাটাস: প্রমো ভিডিও রেন্ডার হচ্ছে...";

  try {
    for (const item of mediaItems) {
      const elapsed = (performance.now() - startTime) / 1000;
      if (elapsed >= limitSec) break;

      if (item.type === "image") {
        const imgUrl = URL.createObjectURL(item.file);
        const img = new Image();
        img.src = imgUrl;
        await new Promise((res, rej) => { img.onload = res; img.onerror = rej; });

        const segStart = performance.now();
        const segDuration = Math.min(3.5, limitSec - elapsed);

        await new Promise((resolve) => {
          const step = () => {
            const now = performance.now();
            const p = Math.min(1, (now - segStart) / (segDuration * 1000));
            const zoom = 1 + p * 0.14;

            ctx.filter = "none";
            ctx.fillStyle = "#000000";
            ctx.fillRect(0, 0, canvas.width, canvas.height);

            const scale = Math.min(canvas.width / img.width, canvas.height / img.height) * zoom;
            const dw = img.width * scale;
            const dh = img.height * scale;
            ctx.filter = filterCss;
            ctx.drawImage(img, (canvas.width - dw) / 2, (canvas.height - dh) / 2, dw, dh);
            ctx.filter = "none";
            drawCaption(ctx, canvas, captionText);

            if (p < 1 && (now - startTime) / 1000 < limitSec) {
              requestAnimationFrame(step);
            } else {
              resolve();
            }
          };
          step();
        });
        URL.revokeObjectURL(imgUrl);
      } else {
        const vidUrl = URL.createObjectURL(item.file);
        const video = document.createElement("video");
        video.src = vidUrl;
        video.muted = true;
        video.playsInline = true;
        await new Promise((res, rej) => { video.onloadedmetadata = res; video.onerror = rej; });

        await video.play();
        await new Promise((resolve) => {
          const draw = () => {
            const elapsedNow = (performance.now() - startTime) / 1000;
            if (video.paused || video.ended || elapsedNow >= limitSec) {
              video.pause();
              resolve();
              return;
            }
            ctx.filter = "none";
            ctx.fillStyle = "#000000";
            ctx.fillRect(0, 0, canvas.width, canvas.height);

            const vw = video.videoWidth || canvas.width;
            const vh = video.videoHeight || canvas.height;
            const scale = Math.min(canvas.width / vw, canvas.height / vh);
            const dw = vw * scale;
            const dh = vh * scale;
            ctx.filter = filterCss;
            ctx.drawImage(video, (canvas.width - dw) / 2, (canvas.height - dh) / 2, dw, dh);
            ctx.filter = "none";
            drawCaption(ctx, canvas, captionText);

            requestAnimationFrame(draw);
          };
          draw();
        });
        URL.revokeObjectURL(vidUrl);
      }
    }

    recorder.stop();
    await stopped;

    const blob = new Blob(chunks, { type: mimeType || "video/webm" });
    const downloadUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = downloadUrl;
    a.download = `cutline-${durationMode.value}s-${ratioSelect.value.replace(":", "x")}.webm`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(downloadUrl), 2000);

    statusText.textContent = "স্ট্যাটাস: প্রমো ভিডিও ডাউনলোড শুরু হয়েছে।";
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
