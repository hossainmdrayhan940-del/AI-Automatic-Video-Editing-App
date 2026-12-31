const videoInput = document.getElementById("videoInput");
const clipList = document.getElementById("clipList");
const musicPreset = document.getElementById("musicPreset");
const musicInput = document.getElementById("musicInput");
const musicVolume = document.getElementById("musicVolume");
const volumeValue = document.getElementById("volumeValue");
const styleSelect = document.getElementById("styleSelect");
const ratioSelect = document.getElementById("ratioSelect");
const saveDraftBtn = document.getElementById("saveDraftBtn");
const exportBtn = document.getElementById("exportBtn");
const statusText = document.getElementById("statusText");

let clips = [];
let selectedVideoFiles = [];
let customMusicName = "";
let isExporting = false;

function formatDuration(seconds) {
  if (!Number.isFinite(seconds)) return "00:00";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function renderClips() {
  clipList.innerHTML = "";
  if (clips.length === 0) {
    clipList.innerHTML = `<div class="clip-item">কোনো ভিডিও ক্লিপ যোগ করা হয়নি।</div>`;
    return;
  }
  clips.forEach((clip, index) => {
    const item = document.createElement("div");
    item.className = "clip-item";
    item.textContent = `${index + 1}. ${clip.name} — Duration: ${formatDuration(clip.duration)}`;
    clipList.appendChild(item);
  });
}

function updateVolumeLabel() {
  volumeValue.textContent = `${musicVolume.value}%`;
}

musicVolume.addEventListener("input", updateVolumeLabel);

musicInput.addEventListener("change", (event) => {
  const file = event.target.files && event.target.files[0];
  customMusicName = file ? file.name : "";
  statusText.textContent = customMusicName
    ? `স্ট্যাটাস: কাস্টম মিউজিক সিলেক্ট হয়েছে (${customMusicName})।`
    : "স্ট্যাটাস: কাস্টম মিউজিক সরানো হয়েছে।";
});

videoInput.addEventListener("change", async (event) => {
  const files = Array.from(event.target.files || []);
  selectedVideoFiles = files;
  clips = [];
  for (const file of files) {
    const url = URL.createObjectURL(file);
    const duration = await new Promise((resolve) => {
      const video = document.createElement("video");
      video.preload = "metadata";
      video.onloadedmetadata = () => { URL.revokeObjectURL(url); resolve(video.duration || 0); };
      video.onerror = () => { URL.revokeObjectURL(url); resolve(0); };
      video.src = url;
    });
    clips.push({ name: file.name, duration });
  }
  renderClips();
  statusText.textContent = `স্ট্যাটাস: ${clips.length}টি ক্লিপ লোড হয়েছে।`;
});

saveDraftBtn.addEventListener("click", () => {
  const draft = {
    clips,
    musicPreset: musicPreset.value,
    customMusicName,
    musicVolume: Number(musicVolume.value),
    style: styleSelect.value,
    ratio: ratioSelect.value,
    savedAt: new Date().toISOString()
  };
  localStorage.setItem("cutline_draft", JSON.stringify(draft));
  statusText.textContent = `স্ট্যাটাস: ড্রাফট সেভ হয়েছে (${draft.style}, ${draft.ratio}, ভলিউম ${draft.musicVolume}%)।`;
});

exportBtn.addEventListener("click", async () => {
  if (isExporting) return;
  if (!selectedVideoFiles.length) {
    statusText.textContent = "স্ট্যাটাস: আগে একটি ভিডিও ফাইল সিলেক্ট করুন।";
    return;
  }
  if (typeof MediaRecorder === "undefined") {
    statusText.textContent = "স্ট্যাটাস: এই ব্রাউজারে Export সাপোর্ট করছে না।";
    return;
  }

  isExporting = true;
  exportBtn.disabled = true;
  statusText.textContent = "স্ট্যাটাস: ভিডিও রেন্ডার হচ্ছে...";

  const file = selectedVideoFiles[0];
  const url = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.src = url;
  video.muted = true;
  video.playsInline = true;

  try {
    await new Promise((resolve, reject) => {
      video.onloadedmetadata = resolve;
      video.onerror = reject;
    });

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

    recorder.start();
    await video.play();

    const drawFrame = () => {
      if (video.paused || video.ended) return;
      ctx.fillStyle = "#000000";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      const vw = video.videoWidth || canvas.width;
      const vh = video.videoHeight || canvas.height;
      const scale = Math.min(canvas.width / vw, canvas.height / vh);
      const dw = vw * scale;
      const dh = vh * scale;
      ctx.drawImage(video, (canvas.width - dw) / 2, (canvas.height - dh) / 2, dw, dh);
      requestAnimationFrame(drawFrame);
    };
    drawFrame();

    await new Promise((resolve) => { video.onended = resolve; });
    recorder.stop();
    await stopped;

    const blob = new Blob(chunks, { type: mimeType || "video/webm" });
    const downloadUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = downloadUrl;
    a.download = `cutline-${ratioSelect.value.replace(":", "x")}.webm`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(downloadUrl), 2000);

    statusText.textContent = "স্ট্যাটাস: ভিডিও ডাউনলোড শুরু হয়েছে।";
  } catch (err) {
    console.error(err);
    statusText.textContent = "স্ট্যাটাস: এক্সপোর্টে সমস্যা হয়েছে। ছোট ভিডিও দিয়ে চেষ্টা করুন।";
  } finally {
    URL.revokeObjectURL(url);
    isExporting = false;
    exportBtn.disabled = false;
  }
});

const savedDraftRaw = localStorage.getItem("cutline_draft");
if (savedDraftRaw) {
  try {
    const savedDraft = JSON.parse(savedDraftRaw);
    if (savedDraft.style) styleSelect.value = savedDraft.style;
    if (savedDraft.ratio) ratioSelect.value = savedDraft.ratio;
    if (savedDraft.musicPreset) musicPreset.value = savedDraft.musicPreset;
    if (typeof savedDraft.customMusicName === "string") customMusicName = savedDraft.customMusicName;
    if (typeof savedDraft.musicVolume === "number") musicVolume.value = String(savedDraft.musicVolume);
    if (Array.isArray(savedDraft.clips)) { clips = savedDraft.clips; renderClips(); }
    updateVolumeLabel();
    statusText.textContent = "স্ট্যাটাস: আগের ড্রাফট লোড হয়েছে।";
  } catch (e) { console.error(e); }
} else {
  updateVolumeLabel();
  renderClips();
}
