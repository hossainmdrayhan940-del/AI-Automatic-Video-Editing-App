const videoInput = document.getElementById("videoInput");
const clearMediaBtn = document.getElementById("clearMediaBtn");
const clipList = document.getElementById("clipList");
const audioInput = document.getElementById("audioInput");
const clearAudioBtn = document.getElementById("clearAudioBtn");
const audioName = document.getElementById("audioName");
const topicInput = document.getElementById("topicInput");
const generateHookBtn = document.getElementById("generateHookBtn");
const captionInput = document.getElementById("captionInput");
const captionPos = document.getElementById("captionPos");
const durationMode = document.getElementById("durationMode");
const styleSelect = document.getElementById("styleSelect");
const ratioSelect = document.getElementById("ratioSelect");
const saveDraftBtn = document.getElementById("saveDraftBtn");
const exportBtn = document.getElementById("exportBtn");
const statusText = document.getElementById("statusText");

let mediaItems = [];
let audioFile = null;
let isExporting = false;
let hookIndex = 0;

const sampleCanvas = document.createElement("canvas");
sampleCanvas.width = 32;
sampleCanvas.height = 32;
const sampleCtx = sampleCanvas.getContext("2d", { willReadFrequently: true });

function formatDuration(seconds) {
  if (!Number.isFinite(seconds)) return "00:00";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function renderClips() {
  clipList.innerHTML = "";
  if (mediaItems.length === 0) {
    const empty = document.createElement("div");
    empty.className = "clip-item";
    empty.innerHTML = `<span class="clip-text">কোনো ভিডিও বা ছবি যোগ করা হয়নি।</span>`;
    clipList.appendChild(empty);
    return;
  }

  mediaItems.forEach((item, index) => {
    const div = document.createElement("div");
    div.className = "clip-item";

    const label = item.type === "image" ? "ছবি (Zoom)" : `ভিডিও (${formatDuration(item.duration)})`;
    const span = document.createElement("span");
    span.className = "clip-text";
    span.textContent = `${index + 1}. ${item.name} — ${label}`;

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "item-remove-btn";
    btn.title = "এই ফাইলটি বাতিল করুন";
    btn.setAttribute("aria-label", `${item.name} বাতিল করুন`);
    btn.textContent = "×";
    btn.addEventListener("click", () => {
      mediaItems.splice(index, 1);
      if (mediaItems.length === 0) videoInput.value = "";
      renderClips();
      statusText.textContent = mediaItems.length
        ? `স্ট্যাটাস: ${mediaItems.length}টি ফাইল বাকি আছে।`
        : "স্ট্যাটাস: সব ভিডিও/ছবি বাতিল করা হয়েছে।";
    });

    div.appendChild(span);
    div.appendChild(btn);
    clipList.appendChild(div);
  });
}

function renderAudio() {
  audioName.innerHTML = "";
  const div = document.createElement("div");
  div.className = "clip-item";

  const span = document.createElement("span");
  span.className = "clip-text";
  span.textContent = audioFile
    ? `অডিও যুক্ত হয়েছে: ${audioFile.name}`
    : "কোনো অডিও সিলেক্ট করা হয়নি (সাউন্ড ছাড়া রেন্ডার হবে)।";
  div.appendChild(span);

  if (audioFile) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "item-remove-btn";
    btn.title = "অডিও বাতিল করুন";
    btn.setAttribute("aria-label", "অডিও বাতিল করুন");
    btn.textContent = "×";
    btn.addEventListener("click", () => {
      audioFile = null;
      audioInput.value = "";
      renderAudio();
      statusText.textContent = "স্ট্যাটাস: অডিও বাতিল করা হয়েছে।";
    });
    div.appendChild(btn);
  }

  audioName.appendChild(div);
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

clearMediaBtn.addEventListener("click", () => {
  mediaItems = [];
  videoInput.value = "";
  renderClips();
  statusText.textContent = "স্ট্যাটাস: ভিডিও/ছবি বাতিল করা হয়েছে।";
});

audioInput.addEventListener("change", (event) => {
  const file = (event.target.files && event.target.files[0]) || null;
  audioFile = file;
  renderAudio();
  if (file) statusText.textContent = "স্ট্যাটাস: অডিও লোড হয়েছে।";
});

clearAudioBtn.addEventListener("click", () => {
  audioFile = null;
  audioInput.value = "";
  renderAudio();
  statusText.textContent = "স্ট্যাটাস: অডিও বাতিল করা হয়েছে।";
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
    captionPos: captionPos.value,
    durationMode: durationMode.value,
    style: styleSelect.value,
    ratio: ratioSelect.value,
    savedAt: new Date().toISOString()
  };
  localStorage.setItem("cutline_draft_v4", JSON.stringify(draft));
  statusText.textContent = "স্ট্যাটাস: ড্রাফট সেভ হয়েছে।";
});

function estimateAutoBrightness(source) {
  if (!sampleCtx) return 1.05;
  try {
    sampleCtx.clearRect(0, 0, 32, 32);
    sampleCtx.drawImage(source, 0, 0, 32, 32);
    const data = sampleCtx.getImageData(0, 0, 32, 32).data;
    let sum = 0;
    let count = 0;
    for (let i = 0; i < data.length; i += 16) {
      const lum = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
      sum += lum;
      count += 1;
    }
    const avg = count ? sum / count : 128;
    if (avg < 55) return 1.32;
    if (avg < 85) return 1.2;
    if (avg < 115) return 1.1;
    if (avg > 195) return 0.96;
    return 1.04;
  } catch (_) {
    return 1.06;
  }
}

function getNaturalFilter(style, source) {
  const autoBright = estimateAutoBrightness(source);
  if (style === "vlog") {
    return `brightness(${(1.06 * autoBright).toFixed(2)}) contrast(1.06) saturate(1.12)`;
  }
  if (style === "reel") {
    return `brightness(${(1.04 * autoBright).toFixed(2)}) contrast(1.08) saturate(1.16)`;
  }
  if (style === "cinematic") {
    return `brightness(${(1.0 * autoBright).toFixed(2)}) contrast(1.1) saturate(0.96)`;
  }
  return `brightness(${(1.05 * autoBright).toFixed(2)}) contrast(1.08) saturate(1.18)`;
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
  const words = text.split(/\s+/).filter(Boolean);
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

function drawNatureTint(ctx, canvas) {
  ctx.save();
  // ন্যাচারাল আকাশ (ওপরে হালকা নীল) ও গাছের সবুজের ভারসাম্য বজায় রাখতে সূক্ষ্ম গ্রেডিয়েন্ট
  const skyGrad = ctx.createLinearGradient(0, 0, 0, canvas.height * 0.45);
  skyGrad.addColorStop(0, "rgba(56, 189, 248, 0.08)");
  skyGrad.addColorStop(1, "rgba(56, 189, 248, 0)");
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, canvas.width, canvas.height * 0.45);

  const grassGrad = ctx.createLinearGradient(0, canvas.height * 0.55, 0, canvas.height);
  grassGrad.addColorStop(0, "rgba(34, 197, 94, 0)");
  grassGrad.addColorStop(1, "rgba(22, 163, 74, 0.07)");
  ctx.fillStyle = grassGrad;
  ctx.fillRect(0, canvas.height * 0.55, canvas.width, canvas.height * 0.45);
  ctx.restore();
}

function drawCaption(ctx, canvas, text, position) {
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
  const margin = isVertical ? 120 : 72;
  const boxY = position === "top" ? margin : canvas.height - boxHeight - margin;

  let widest = 0;
  for (const line of lines) {
    widest = Math.max(widest, ctx.measureText(line).width);
  }
  const boxWidth = Math.min(canvas.width - 64, widest + 56);
  const boxX = (canvas.width - boxWidth) / 2;

  drawRoundedRect(ctx, boxX, boxY, boxWidth, boxHeight, 14);
  ctx.fillStyle = "rgba(0, 0, 0, 0.76)";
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

function drawVideoFrame(ctx, canvas, video, style, captionText, position) {
  const filterCss = getNaturalFilter(style, video);
  ctx.save();
  ctx.clearRect(0, 0, canvas.width, canvas.height);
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
  drawNatureTint(ctx, canvas);
  ctx.restore();

  drawCaption(ctx, canvas, captionText, position);
}

async function setupAudioTracks(canvasStream) {
  if (!audioFile) return { stream: canvasStream, cleanup: () => {} };

  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return { stream: canvasStream, cleanup: () => {} };

  const audioCtx = new AudioCtx();
  const audioUrl = URL.createObjectURL(audioFile);
  const audioEl = new Audio(audioUrl);
  audioEl.loop = true;
  audioEl.crossOrigin = "anonymous";

  const source = audioCtx.createMediaElementSource(audioEl);
  const dest = audioCtx.createMediaStreamDestination();
  source.connect(dest);

  const combinedTracks = [
    ...canvasStream.getVideoTracks(),
    ...dest.stream.getAudioTracks()
  ];

  await audioEl.play().catch(() => {});

  return {
    stream: new MediaStream(combinedTracks),
    cleanup: () => {
      audioEl.pause();
      URL.revokeObjectURL(audioUrl);
      audioCtx.close().catch(() => {});
    }
  };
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
  const position = captionPos.value;
  const style = styleSelect.value;

  const isVertical = ratioSelect.value === "9:16";
  const canvas = document.createElement("canvas");
  canvas.width = isVertical ? 540 : 960;
  canvas.height = isVertical ? 960 : 540;
  const ctx = canvas.getContext("2d");

  const canvasStream = canvas.captureStream(24);
  let audioSetup = { stream: canvasStream, cleanup: () => {} };

  let recorder = null;
  let mimeType = "";
  const chunks = [];
  let stopped = Promise.resolve();

  let startTime = 0;
  let recorderStarted = false;
  let lastFrameDataUrl = null;
  statusText.textContent = "স্ট্যাটাস: প্রথম ফ্রেম প্রস্তুত হচ্ছে...";

  try {
    audioSetup = await setupAudioTracks(canvasStream);
    mimeType = [
      "video/webm;codecs=vp8,opus",
      "video/webm;codecs=vp9,opus",
      "video/webm;codecs=vp8",
      "video/webm"
    ].find((t) => MediaRecorder.isTypeSupported(t)) || "";

    recorder = new MediaRecorder(audioSetup.stream, mimeType ? { mimeType } : undefined);
    recorder.ondataavailable = (e) => { if (e.data && e.data.size > 0) chunks.push(e.data); };
    stopped = new Promise((resolve) => { recorder.onstop = resolve; });

    for (let i = 0; i < mediaItems.length; i += 1) {
      const item = mediaItems[i];
      const elapsedBefore = recorderStarted ? (performance.now() - startTime) / 1000 : 0;
      if (elapsedBefore >= limitSec) break;

      if (item.type === "image") {
        const imgUrl = URL.createObjectURL(item.file);
        const img = new Image();
        img.src = imgUrl;
        await new Promise((res, rej) => { img.onload = res; img.onerror = rej; });

        const segStart = performance.now();
        const segDuration = Math.min(4, limitSec - elapsedBefore);
        const filterCss = getNaturalFilter(style, img);

        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = "#000000";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        const scale0 = Math.min(canvas.width / img.width, canvas.height / img.height);
        ctx.filter = filterCss;
        ctx.drawImage(img, (canvas.width - img.width * scale0) / 2, (canvas.height - img.height * scale0) / 2, img.width * scale0, img.height * scale0);
        ctx.filter = "none";
        drawNatureTint(ctx, canvas);
        drawCaption(ctx, canvas, getTypedCaption(captionText, 0), position);

        if (!recorderStarted) {
          recorder.start(250);
          startTime = performance.now();
          recorderStarted = true;
          statusText.textContent = "স্ট্যাটাস: রেন্ডার হচ্ছে...";
        }

        await new Promise((resolve) => {
          const step = () => {
            const now = performance.now();
            const p = Math.min(1, (now - segStart) / (segDuration * 1000));
            const zoom = 1 + p * 0.1;
            const elapsedNow = (now - startTime) / 1000;

            ctx.clearRect(0, 0, canvas.width, canvas.height);
            ctx.fillStyle = "#000000";
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            const scale = Math.min(canvas.width / img.width, canvas.height / img.height) * zoom;
            const dw = img.width * scale;
            const dh = img.height * scale;
            ctx.filter = filterCss;
            ctx.drawImage(img, (canvas.width - dw) / 2, (canvas.height - dh) / 2, dw, dh);
            ctx.filter = "none";
            drawNatureTint(ctx, canvas);
            drawCaption(ctx, canvas, getTypedCaption(captionText, elapsedNow), position);

            if (p < 1 && elapsedNow < limitSec) {
              requestAnimationFrame(step);
            } else {
              lastFrameDataUrl = canvas.toDataURL("image/jpeg", 0.72);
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
        drawVideoFrame(ctx, canvas, video, style, getTypedCaption(captionText, 0), position);

        if (!recorderStarted) {
          recorder.start(250);
          startTime = performance.now();
          recorderStarted = true;
          statusText.textContent = "স্ট্যাটাস: রেন্ডার হচ্ছে...";
        }

        await video.play();
        await new Promise((resolve) => {
          const draw = () => {
            const elapsedNow = (performance.now() - startTime) / 1000;
            if (video.paused || video.ended || elapsedNow >= limitSec) {
              video.pause();
              lastFrameDataUrl = canvas.toDataURL("image/jpeg", 0.72);
              resolve();
              return;
            }
            drawVideoFrame(ctx, canvas, video, style, getTypedCaption(captionText, elapsedNow), position);
            requestAnimationFrame(draw);
          };
          requestAnimationFrame(draw);
        });
        URL.revokeObjectURL(vidUrl);
      }
    }

    // ক্লিপ আগে শেষ হলে কালো স্ক্রিনের বদলে শেষ ফ্রেম ধরে রাখা
    if (recorderStarted && Number.isFinite(limitSec) && lastFrameDataUrl) {
      const remaining = limitSec - (performance.now() - startTime) / 1000;
      if (remaining > 0.3 && remaining <= 10) {
        const holdImg = new Image();
        holdImg.src = lastFrameDataUrl;
        await new Promise((res) => { holdImg.onload = res; holdImg.onerror = res; });

        const holdUntil = performance.now() + Math.min(remaining, 5) * 1000;
        await new Promise((resolve) => {
          const hold = () => {
            const now = performance.now();
            const elapsedNow = (now - startTime) / 1000;
            if (now >= holdUntil || elapsedNow >= limitSec) {
              resolve();
              return;
            }
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(holdImg, 0, 0, canvas.width, canvas.height);
            drawCaption(ctx, canvas, getTypedCaption(captionText, elapsedNow), position);
            requestAnimationFrame(hold);
          };
          requestAnimationFrame(hold);
        });
      }
    }

    if (recorderStarted && recorder) {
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

    statusText.textContent = audioFile
      ? "স্ট্যাটাস: ন্যাচারাল কালার ও অডিওসহ ভিডিও ডাউনলোড শুরু হয়েছে।"
      : "স্ট্যাটাস: ন্যাচারাল কালারসহ ভিডিও ডাউনলোড শুরু হয়েছে।";
  } catch (err) {
    console.error(err);
    statusText.textContent = "স্ট্যাটাস: রেন্ডারে সমস্যা হয়েছে। ছোট ফাইল দিয়ে চেষ্টা করুন।";
  } finally {
    audioSetup.cleanup();
    isExporting = false;
    exportBtn.disabled = false;
  }
});

const savedRaw = localStorage.getItem("cutline_draft_v4");
if (savedRaw) {
  try {
    const saved = JSON.parse(savedRaw);
    if (saved.topic) topicInput.value = saved.topic;
    if (saved.caption) captionInput.value = saved.caption;
    if (saved.captionPos) captionPos.value = saved.captionPos;
    if (saved.durationMode) durationMode.value = saved.durationMode;
    if (saved.style) styleSelect.value = saved.style;
    if (saved.ratio) ratioSelect.value = saved.ratio;
    statusText.textContent = "স্ট্যাটাস: আগের ড্রাফট লোড হয়েছে।";
  } catch (e) { console.error(e); }
}
renderClips();
renderAudio();
