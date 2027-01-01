const $ = (id) => document.getElementById(id);

const videoInput = $("videoInput");
const previewVideo = $("previewVideo");
const previewEmpty = $("previewEmpty");
const clipList = $("clipList");
const exportBtn = $("exportBtn");

let clips = [];
let outputUrl = null;
let ffmpeg = null;
let ffmpegLoaded = false;
let busy = false;

function formatTime(seconds) {
  if (!Number.isFinite(seconds)) return "সময় পাওয়া যায়নি";

  const total = Math.floor(seconds);
  const minutes = Math.floor(total / 60);
  const secs = total % 60;

  return `${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function setStatus(message) {
  const el = $("status");
  if (el) el.textContent = message;
}

function setProgress(percent, message) {
  const wrap = $("progressWrap");
  if (!wrap) return;

  wrap.hidden = false;
  $("progressBar").style.width = `${percent}%`;
  $("progressPercent").textContent = `${Math.round(percent)}%`;
  $("progressLabel").textContent = message;
}

function updateSummary() {
  const count = $("clipCount");
  const duration = $("totalDuration");

  if (!count || !duration) return;

  count.textContent = `${clips.length}টি ক্লিপ`;

  const total = clips.reduce(
    (sum, clip) => sum + clip.duration,
    0
  );

  duration.textContent = `মোট সময়: ${formatTime(total)}`;

  exportBtn.disabled = clips.length === 0 || busy;

  if (clips.length === 0) {
    previewVideo.pause();
    previewVideo.removeAttribute("src");
    previewVideo.load();

    previewEmpty.hidden = false;
    $("previewName").textContent = "কোনো ভিডিও নির্বাচন করা হয়নি";
  }
}

function showPreview(clip) {
  if (!clip) return;

  previewVideo.pause();
  previewVideo.src = clip.url;
  previewVideo.load();

  previewEmpty.hidden = true;
  $("previewName").textContent = clip.file.name;
}

function renderClips() {
  clipList.replaceChildren();

  if (!clips.length) {
    const empty = document.createElement("p");
    empty.className = "empty-list";
    empty.textContent = "এখনো কোনো ভিডিও যোগ করা হয়নি।";
    clipList.append(empty);
    updateSummary();
    return;
  }

  clips.forEach((clip, index) => {
    const item = document.createElement("div");
    item.className = "clip-item";

    const thumb = document.createElement("video");
    thumb.className = "clip-thumb";
    thumb.src = clip.url;
    thumb.muted = true;
    thumb.playsInline = true;
    thumb.preload = "metadata";

    const info = document.createElement("div");
    info.className = "clip-info";

    const name = document.createElement("div");
    name.className = "clip-name";
    name.textContent = `${index + 1}. ${clip.file.name}`;

    const sub = document.createElement("div");
    sub.className = "clip-sub";
    sub.textContent =
      `${formatTime(clip.duration)} · ${(clip.file.size / 1024 / 1024).toFixed(1)} MB`;

    info.append(name, sub);

    const actions = document.createElement("div");
    actions.className = "clip-actions";

    const up = document.createElement("button");
    up.className = "icon-btn";
    up.textContent = "↑";
    up.title = "আগে নিন";
    up.disabled = index === 0;

    up.addEventListener("click", () => {
      [clips[index - 1], clips[index]] =
        [clips[index], clips[index - 1]];

      renderClips();
      showPreview(clips[0]);
    });

    const down = document.createElement("button");
    down.className = "icon-btn";
    down.textContent = "↓";
    down.title = "পরে নিন";
    down.disabled = index === clips.length - 1;

    down.addEventListener("click", () => {
      [clips[index + 1], clips[index]] =
        [clips[index], clips[index + 1]];

      renderClips();
      showPreview(clips[0]);
    });

    const remove = document.createElement("button");
    remove.className = "icon-btn remove";
    remove.textContent = "×";
    remove.title = "মুছুন";

    remove.addEventListener("click", () => {
      URL.revokeObjectURL(clip.url);
      clips.splice(index, 1);

      renderClips();

      if (clips.length) {
        showPreview(clips[0]);
      }

      setStatus("ক্লিপটি সরানো হয়েছে।");
    });

    actions.append(up, down, remove);
    item.append(thumb, info, actions);
    clipList.append(item);
  });

  updateSummary();
  showPreview(clips[0]);
}

async function readVideoDuration(file, url) {
  return new Promise((resolve) => {
    const video = document.createElement("video");

    let finished = false;

    const done = (duration) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      video.removeAttribute("src");
      video.load();
      resolve(Number.isFinite(duration) ? duration : 0);
    };

    const timer = setTimeout(() => done(0), 15000);

    video.preload = "metadata";

    video.onloadedmetadata = () => {
      done(video.duration);
    };

    video.onerror = () => done(0);

    video.src = url;
    video.load();
  });
}

async function addFiles(fileList) {
  const files = [...fileList].filter(file =>
    file.type.startsWith("video/") ||
    /\.(mp4|mov|webm|m4v|mkv)$/i.test(file.name)
  );

  if (!files.length) {
    setStatus("একটি সমর্থিত ভিডিও ফাইল নির্বাচন করো।");
    return;
  }

  setStatus("ভিডিও যোগ হচ্ছে...");

  for (const file of files) {
    const url = URL.createObjectURL(file);
    const duration = await readVideoDuration(file, url);

    clips.push({
      file,
      url,
      duration
    });
  }

  renderClips();
  setStatus(`${files.length}টি ভিডিও যোগ হয়েছে।`);
}

/* ভিডিও আপলোড */

if (videoInput) {
  videoInput.addEventListener("change", async (event) => {
    await addFiles(event.target.files);
    videoInput.value = "";
  });
}

/* Drag and Drop */

const dropzone = $("dropzone");

if (dropzone) {
  dropzone.addEventListener("dragover", (event) => {
    event.preventDefault();
    dropzone.classList.add("dragover");
  });

  dropzone.addEventListener("dragleave", () => {
    dropzone.classList.remove("dragover");
  });

  dropzone.addEventListener("drop", async (event) => {
    event.preventDefault();
    dropzone.classList.remove("dragover");
    await addFiles(event.dataTransfer.files);
  });
}

/* ভিডিও প্রিভিউ সমস্যা দেখানো */

if (previewVideo) {
  previewVideo.addEventListener("error", () => {
    setStatus("এই ভিডিওটি ব্রাউজারে চালানো যাচ্ছে না। অন্য MP4 ভিডিও দিয়ে চেষ্টা করো।");
  });
}

/* FFmpeg ইঞ্জিন */

async function loadEngine() {
  if (ffmpegLoaded) return;

  setProgress(2, "ভিডিও ইঞ্জিন লোড হচ্ছে...");

  const { FFmpeg } = await import(
    "https://cdn.jsdelivr.net/npm/@ffmpeg/ffmpeg@0.12.10/dist/esm/index.js"
  );

  const { toBlobURL } = await import(
    "https://cdn.jsdelivr.net/npm/@ffmpeg/util@0.12.1/dist/esm/index.js"
  );

  ffmpeg = new FFmpeg();

  ffmpeg.on("progress", ({ progress }) => {
    if (busy && Number.isFinite(progress)) {
      setProgress(
        15 + progress * 70,
        "ভিডিও প্রসেস হচ্ছে..."
      );
    }
  });

  const base =
    "https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.6/dist/umd";

  await ffmpeg.load({
    coreURL: await toBlobURL(
      `${base}/ffmpeg-core.js`,
      "text/javascript"
    ),

    wasmURL: await toBlobURL(
      `${base}/ffmpeg-core.wasm`,
      "application/wasm"
    )
  });

  ffmpegLoaded = true;
}

function getVideoFilter() {
  const ratio = $("ratio").value;

  if (ratio === "original") {
    return "scale=trunc(iw/2)*2:trunc(ih/2)*2";
  }

  let width = 1280;
  let height = 720;

  if (ratio === "9:16") {
    width = 720;
    height = 1280;
  } else if (ratio === "1:1") {
    width = 1080;
    height = 1080;
  }

  return (
    `scale=${width}:${height}:force_original_aspect_ratio=decrease,` +
    `pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2,setsar=1`
  );
}

async function exportVideo() {
  if (!clips.length || busy) return;

  busy = true;
  exportBtn.disabled = true;

  const downloadBtn = $("downloadBtn");
  downloadBtn.hidden = true;

  if (outputUrl) {
    URL.revokeObjectURL(outputUrl);
    outputUrl = null;
  }

  try {
    setStatus("ভিডিও তৈরি হচ্ছে। এই সময় পেজ বন্ধ করবে না।");

    await loadEngine();

    const { fetchFile } = await import(
      "https://cdn.jsdelivr.net/npm/@ffmpeg/util@0.12.1/dist/esm/index.js"
    );

    const inputs = [];

    for (let i = 0; i < clips.length; i++) {
      setProgress(
        5 + (i / clips.length) * 10,
        `ক্লিপ ${i + 1}/${clips.length} প্রস্তুত হচ্ছে...`
      );

      const ext = (
        clips[i].file.name.split(".").pop() || "mp4"
      ).toLowerCase().replace(/[^a-z0-9]/g, "");

      const inputName = `input_${i}.${ext}`;
      const outputName = `part_${i}.mp4`;

      await ffmpeg.writeFile(
        inputName,
        await fetchFile(clips[i].file)
      );

      await ffmpeg.exec([
        "-i", inputName,
        "-vf", getVideoFilter(),
        "-r", "30",
        "-c:v", "libx264",
        "-preset", "ultrafast",
        "-crf", $("quality").value,
        "-pix_fmt", "yuv420p",
        "-an",
        "-movflags", "+faststart",
        outputName
      ]);

      inputs.push(outputName);
    }

    const concatText = inputs
      .map(name => `file '${name}'`)
      .join("\n");

    await ffmpeg.writeFile(
      "list.txt",
      new TextEncoder().encode(concatText)
    );

    setProgress(88, "ক্লিপগুলো একসঙ্গে যুক্ত হচ্ছে...");

    const music = $("musicInput").files[0];

    if (music) {
      const musicExt = (
        music.name.split(".").pop() || "mp3"
      ).toLowerCase().replace(/[^a-z0-9]/g, "");

      const musicName = `music.${musicExt}`;

      await ffmpeg.writeFile(
        musicName,
        await fetchFile(music)
      );

      await ffmpeg.exec([
        "-f", "concat",
        "-safe", "0",
        "-i", "list.txt",
        "-stream_loop", "-1",
        "-i", musicName,
        "-map", "0:v:0",
        "-map", "1:a:0",
        "-c:v", "copy",
        "-c:a", "aac",
        "-b:a", "160k",
        "-shortest",
        "-movflags", "+faststart",
        "final.mp4"
      ]);

    } else {
      await ffmpeg.exec([
        "-f", "concat",
        "-safe", "0",
        "-i", "list.txt",
        "-c", "copy",
        "-movflags", "+faststart",
        "final.mp4"
      ]);
    }

    setProgress(96, "ডাউনলোড ফাইল তৈরি হচ্ছে...");

    const data = await ffmpeg.readFile("final.mp4");

    const blob = new Blob([data], {
      type: "video/mp4"
    });

    outputUrl = URL.createObjectURL(blob);

    downloadBtn.href = outputUrl;
    downloadBtn.download = `cutline-${Date.now()}.mp4`;
    downloadBtn.hidden = false;

    setProgress(100, "সম্পন্ন!");
    setStatus("ভিডিও তৈরি হয়েছে। এখন ডাউনলোড বাটনে চাপ দাও।");

  } catch (error) {
    console.error("Cutline export error:", error);

    $("progressWrap").hidden = true;

    setStatus(
      "ভিডিও তৈরি হয়নি। ছোট MP4 ভিডিও দিয়ে আবার চেষ্টা করো। " +
      (error?.message || "অজানা সমস্যা")
    );

  } finally {
    busy = false;
    exportBtn.disabled = clips.length === 0;
  }
}

if (exportBtn) {
  exportBtn.addEventListener("click", exportVideo);
}

/* Hook Studio */

const makeHookBtn = $("makeHookBtn");

function createHooks(topic, type) {
  const templates = {
    story: [
      `একটা সময় ছিল, যখন ${topic} আমার জীবনের সবচেয়ে বড় শিক্ষা হয়ে দাঁড়িয়েছিল।`,
      `এই গল্পটা হয়তো তোমার জীবনের সঙ্গেও মিলে যাবে—${topic}`,
      `জীবনের একটা সত্য কথা বলি, ${topic}`
    ],

    motivation: [
      `হাল ছেড়ো না! কারণ ${topic}`,
      `তোমার জীবনে পরিবর্তন আনতে এই কথাটা মনে রেখো: ${topic}`,
      `সফল হতে চাইলে আজ থেকেই ${topic}`
    ],

    education: [
      `তুমি কি জানো, ${topic}`,
      `এই বিষয়টি না জানলে তোমার অনেক কিছু অজানা থেকে যাবে: ${topic}`,
      `চলো সহজভাবে বুঝে নিই, ${topic}`
    ],

    comedy: [
      `এমন ঘটনা ঘটলে হাসি থামানো কঠিন! ${topic}`,
      `শেষ পর্যন্ত না দেখলে মজাটা বুঝবে না—${topic}`,
      `আজকে এমন একটা কাণ্ড হয়েছে, ${topic}`
    ],

    relationship: [
      `ভালোবাসার মানুষকে বোঝার আগে এই কথাটা জানো: ${topic}`,
      `সম্পর্ক টিকিয়ে রাখতে সবচেয়ে জরুরি বিষয় হলো—${topic}`,
      `কখনো কখনো নীরবতাও অনেক কিছু বলে, ${topic}`
    ],

    facts: [
      `এই তথ্যটা জানলে তুমি অবাক হবে! ${topic}`,
      `বেশিরভাগ মানুষ জানে না যে, ${topic}`,
      `আজ তোমাকে এমন একটা তথ্য জানাব, ${topic}`
    ]
  };

  return templates[type] || templates.story;
}

if (makeHookBtn) {
  makeHookBtn.addEventListener("click", () => {
    const topic = $("hookTopic").value.trim();
    const type = $("hookType").value;
    const results = $("hookResults");

    if (!topic) {
      results.textContent = "আগে তোমার ভিডিওর বিষয়টি লিখো।";
      return;
    }

    results.replaceChildren();

    createHooks(topic, type).forEach((hook) => {
      const card = document.createElement("div");
      card.className = "hook-card";

      const paragraph = document.createElement("p");
      paragraph.textContent = hook;

      const button = document.createElement("button");
      button.className = "copy-button";
      button.textContent = "কপি করো";

      button.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(hook);
          button.textContent = "কপি হয়েছে ✓";
        } catch {
          const field = document.createElement("textarea");
          field.value = hook;
          document.body.append(field);
          field.select();
          document.execCommand("copy");
          field.remove();
          button.textContent = "কপি হয়েছে ✓";
        }
      });

      card.append(paragraph, button);
      results.append(card);
    });
  });
}

/* প্রথমবার চালু */

if (clipList) {
  renderClips();
  updateSummary();
}
