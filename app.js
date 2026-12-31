const videoInput = document.getElementById("videoInput");
const clipList = document.getElementById("clipList");
const musicPreset = document.getElementById("musicPreset");
const musicInput = document.getElementById("musicInput");
const musicVolume = document.getElementById("musicVolume");
const volumeValue = document.getElementById("volumeValue");
const styleSelect = document.getElementById("styleSelect");
const ratioSelect = document.getElementById("ratioSelect");
const saveDraftBtn = document.getElementById("saveDraftBtn");
const statusText = document.getElementById("statusText");

let clips = [];
let customMusicName = "";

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
  clips = [];

  for (const file of files) {
    const url = URL.createObjectURL(file);
    const duration = await new Promise((resolve) => {
      const video = document.createElement("video");
      video.preload = "metadata";
      video.onloadedmetadata = () => {
        URL.revokeObjectURL(url);
        resolve(video.duration || 0);
      };
      video.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(0);
      };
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

const savedDraftRaw = localStorage.getItem("cutline_draft");
if (savedDraftRaw) {
  try {
    const savedDraft = JSON.parse(savedDraftRaw);
    if (savedDraft.style) styleSelect.value = savedDraft.style;
    if (savedDraft.ratio) ratioSelect.value = savedDraft.ratio;
    if (savedDraft.musicPreset) musicPreset.value = savedDraft.musicPreset;
    if (typeof savedDraft.customMusicName === "string") {
      customMusicName = savedDraft.customMusicName;
    }
    if (typeof savedDraft.musicVolume === "number") {
      musicVolume.value = String(savedDraft.musicVolume);
    }
    if (Array.isArray(savedDraft.clips)) {
      clips = savedDraft.clips;
      renderClips();
    }
    updateVolumeLabel();
    statusText.textContent = "স্ট্যাটাস: আগের সেভ করা ড্রাফট লোড হয়েছে।";
  } catch (e) {
    console.error(e);
  }
} else {
  updateVolumeLabel();
  renderClips();
}
