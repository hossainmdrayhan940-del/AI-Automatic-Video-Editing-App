import { FFmpeg } from "https://cdn.jsdelivr.net/npm/@ffmpeg/ffmpeg@0.12.10/dist/esm/index.js";
import { fetchFile, toBlobURL } from "https://cdn.jsdelivr.net/npm/@ffmpeg/util@0.12.1/dist/esm/index.js";

const $ = (id) => document.getElementById(id);

const videoInput = $("videoInput");
const musicInput = $("musicInput");
const clipList = $("clipList");
const previewVideo = $("previewVideo");
const previewEmpty = $("previewEmpty");
const exportBtn = $("exportBtn");
const statusEl = $("status");

const ffmpeg = new FFmpeg();

let clips = [];
let outputUrl = null;
let ffmpegLoaded = false;
let busy = false;

function fmt(seconds) {
  if (!Number.isFinite(seconds)) return "সময় পাওয়া যায়নি";
  const s = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

function setStatus(message) {
  statusEl.textContent = message;
}

function updateSummary() {
  $("clipCount").textContent = `${clips.length}টি ক্লিপ`;

  const total = clips.reduce(
    (sum, clip) => sum + (Number.isFinite(clip.duration) ? clip.duration : 0),
    0
  );

  $("totalDuration").textContent = `মোট সময়: ${fmt(total)}`;
  exportBtn.disabled = clips.length === 0 || busy;

  if (!clips.length) {
    previewVideo.removeAttribute("src");
    previewVideo.load();
    previewEmpty.hidden = false;
    $("previewName").textContent = "কোনো ভিডিও নির্বাচন করা হয়নি";
  }
}

function showPreview(clip) {
  previewVideo.src = clip.url;
  previewVideo.load();
  previewEmpty.hidden = true;
  $("previewName").textContent = clip.file.name;
}

function renderClips() {
  clipList.replaceChildren();

  clips.forEach((clip, index) => {
    const item = document.createElement("div");
    item.className = "clip-item";

    const thumb = document.createElement("video");
    thumb.className = "clip-thumb";
    thumb.src = clip.url;
    thumb.muted = true;
    thumb.playsInline = true;

    const info = document.createElement("div");
    info.className = "clip-info";

    const name = document.createElement("div");
    name.className = "clip-name";
    name.textContent = `${index + 1}. ${clip.file.name}`;

    const sub = document.createElement("div");
    sub.className = "clip-sub";
    sub.textContent =
      `${fmt(clip.duration)} · ${(clip.file.size / 1024 / 1024).toFixed(1)} MB`;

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
      updateSummary();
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
      updateSummary();
    });

    const remove = document.createElement("button");
    remove.className = "icon-btn remove";
    remove.textContent = "×";
    remove.title = "মুছুন";

    remove.addEventListener("click", () => {
      URL.revokeObjectURL(clip.url);
      clips.splice(index, 1);

      renderClips();
      updateSummary();

      if (clips.length) showPreview(clips[0]);

      setStatus("ক্লিপটি সরানো হয়েছে।");
    });

    actions.append(up, down, remove);
    item.append(thumb, info, actions);
    clipList.append(item);
  });

  if (clips.length) showPreview(clips[0]);
}

async function addFiles(files) {
  const accepted = [...files].filter(file =>
    file.type.startsWith("video/")
  );

  if (!accepted.length) {
    setStatus("একটি ভিডিও ফাইল নির্বাচন করুন।");
    return;
  }

  for (const file of accepted) {
    const url = URL.createObjectURL(file);

    const duration = await new Promise(resolve => {
      const video = document.createElement("video");
      video.preload = "metadata";

      video.onloadedmetadata = () => {
        resolve(video.duration);
      };

      video.onerror = () => resolve(0);
      video.src = url;
    });

    clips.push({ file, url, duration });
  }

  renderClips();
  updateSummary();

  setStatus(`${accepted.length}টি ভিডিও যোগ হয়েছে।`);
}

videoInput.addEventListener("change", async event => {
  await addFiles(event.target.files);
  videoInput.value = "";
});

const dropzone = $("dropzone");

dropzone.addEventListener("dragover", event => {
  event.preventDefault();
  dropzone.classList.add("dragover");
});

dropzone.addEventListener("dragleave", () => {
  dropzone.classList.remove("dragover");
});

dropzone.addEventListener("drop", async event => {
  event.preventDefault();
  dropzone.classList.remove("dragover");
  await addFiles(event.dataTransfer.files);
});

function setProgress(percent, label) {
  $("progressWrap").hidden = false;
  $("progressBar").style.width = `${percent}%`;
  $("progressPercent").textContent = `${Math.round(percent)}%`;
  $("progressLabel").textContent = label;
}

ffmpeg.on("progress", ({ progress }) => {
  if (busy) {
    setProgress(12 + progress * 78, "ভিডিও প্রসেস হচ্ছে...");
  }
});

async function loadEngine() {
  if (ffmpegLoaded) return;

  setProgress(3, "ভিডিও ইঞ্জিন লোড হচ্ছে...");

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

function videoFilters(ratio) {
  if (ratio === "original") {
    return "scale=trunc(iw/2)*2:trunc(ih/2)*2";
  }

  const [width, height] =
    ratio === "9:16" ? [720, 1280] :
    ratio === "16:9" ? [1280, 720] :
    [1080, 1080];

  return `scale=${width}:${height}:force_original_aspect_ratio=decrease,pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2,setsar=1`;
}

async function exportVideo() {
  if (!clips.length || busy) return;

  busy = true;
  exportBtn.disabled = true;
  $("downloadBtn").hidden = true;

  if (outputUrl) {
    URL.revokeObjectURL(outputUrl);
    outputUrl = null;
  }

  try {
    setStatus("ভিডিও তৈরি হচ্ছে। ব্রাউজার বন্ধ করবেন না।");

    await loadEngine();

    const inputs = [];

    for (let i = 0; i < clips.length; i++) {
      const ext = (
        clips[i].file.name.split(".").pop() || "mp4"
      ).toLowerCase().replace(/[^a-z0-9]/g, "");

      const input = `input_${i}.${ext}`;
      const output = `part_${i}.mp4`;

      await ffmpeg.writeFile(
        input,
        await fetchFile(clips[i].file)
      );

      inputs.push({ input, output });
    }

    const crf = $("quality").value;
    const vf = videoFilters($("ratio").value);

    for (let i = 0; i < inputs.length; i++) {
      setProgress(
        5 + (i / inputs.length) * 12,
        `ক্লিপ ${i + 1}/${inputs.length} প্রস্তুত হচ্ছে...`
      );

      await ffmpeg.exec([
        "-i", inputs[i].input,
        "-vf", vf,
        "-r", "30",
        "-c:v", "libx264",
        "-preset", "ultrafast",
        "-crf", crf,
        "-pix_fmt", "yuv420p",
        "-c:a", "aac",
        "-b:a", "128k",
        "-ar", "44100",
        "-ac", "2",
        "-movflags", "+faststart",
        inputs[i].output
      ]);
    }

    const concatText = inputs
      .map(item => `file '${item.output}'`)
      .join("\n");

    await ffmpeg.writeFile(
      "list.txt",
      new TextEncoder().encode(concatText)
    );

    const music = musicInput.files[0];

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

    setProgress(96, "ফাইল তৈরি হচ্ছে...");

    const data = await ffmpeg.readFile("final.mp4");

    const blob = new Blob([data], {
      type: "video/mp4"
    });

    outputUrl = URL.createObjectURL(blob);

    const link = $("downloadBtn");
    link.href = outputUrl;
    link.download = `cutline-${Date.now()}.mp4`;
    link.hidden = false;

    setProgress(100, "সম্পন্ন!");
    setStatus("ভিডিও তৈরি হয়েছে। ডাউনলোড বাটনে চাপ দিন।");

  } catch (error) {
    console.error(error);

    $("progressWrap").hidden = true;

    setStatus(
      "ভিডিও তৈরি করা যায়নি। ছোট MP4 ফাইল দিয়ে আবার চেষ্টা করুন। " +
      (error?.message || "অজানা সমস্যা")
    );

  } finally {
    busy = false;
    exportBtn.disabled = clips.length === 0;
  }
}

exportBtn.addEventListener("click", exportVideo);

updateSummary();
