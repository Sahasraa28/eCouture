/* =========================================
   ECOTAG — E-COUTURE CARE LABEL SCANNER
   Photo of a care label → AI care guide
========================================= */

const $ = id => document.getElementById(id);

const careKey = "ecoutureCareLabels";   // saved care labels
const closetKey = "ecoutureWardrobe";   // same Digital Closet that EcoStreak reads

const input = $("labelInput");
const uploadArea = $("uploadArea");
const preview = $("labelPreview");
const previewImage = $("labelImage");
const statusLine = $("scanStatus");
const resultSection = $("careResultSection");
const result = $("careResult");
const readButton = $("readLabelButton");

const cameraSection = $("cameraSection");
const cameraVideo = $("cameraVideo");
const cameraCanvas = $("cameraCanvas");

let photo = null;
let guide = null;
let cameraStream = null;


/* =========================================
   SMALL HELPERS
========================================= */

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function setStatus(message, isError = false) {
  statusLine.textContent = message;
  statusLine.classList.toggle("error", isError);
}

function read(key, fallback) {
  try {
    const value = JSON.parse(localStorage.getItem(key));
    return value ?? fallback;
  } catch (error) {
    console.error("Storage read error:", error);
    return fallback;
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (error) {
    console.error("Storage write error:", error);
    return false;
  }
}

/* Same ids as EcoStreak, so both pages agree on which garment is which */
function wardrobe() {
  const saved = read(closetKey, []);
  if (!Array.isArray(saved)) return [];

  return saved
    .filter(item => item && item.name)
    .map((item, index) => ({
      ...item,
      id: item.id ?? "garment-" + index,
      category: item.category || "Clothing"
    }));
}

function savedLabels() {
  const saved = read(careKey, []);
  return Array.isArray(saved) ? saved : [];
}

/* Phone photos can be 5MB+. Shrink to 1600px so uploads are quick. */
function shrinkImage(dataUrl, maxSize = 1600) {
  return new Promise(resolve => {
    const img = new Image();

    img.onload = () => {
      const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);

      const context = canvas.getContext("2d");
      if (!context) return resolve(dataUrl);

      context.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL("image/jpeg", 0.85));
    };

    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}


/* =========================================
   PHOTO PREVIEW
========================================= */

function showPreview() {
  if (!photo) return;

  previewImage.src = photo;
  uploadArea.hidden = true;
  preview.hidden = false;
  resultSection.hidden = true;
  setStatus("");
}

function resetScanner() {
  stopCamera();
  photo = null;
  guide = null;
  input.value = "";
  previewImage.removeAttribute("src");
  preview.hidden = true;
  uploadArea.hidden = false;
  resultSection.hidden = true;
  result.replaceChildren();
  setStatus("");
}


/* =========================================
   CHOOSE PHOTO FROM DEVICE
========================================= */

$("chooseLabelButton").addEventListener("click", () => input.click());

input.addEventListener("change", () => {
  const file = input.files && input.files[0];
  if (!file) return;

  if (!file.type.startsWith("image/")) {
    setStatus("Please choose an image file.", true);
    return;
  }

  const reader = new FileReader();

  reader.onload = async () => {
    stopCamera();
    photo = await shrinkImage(reader.result);
    guide = null;
    showPreview();
  };

  reader.onerror = () => setStatus("Could not read this image. Please try another one.", true);

  reader.readAsDataURL(file);
});


/* =========================================
   LIVE CAMERA (uses the back camera on phones)
========================================= */

function stopCamera() {
  if (cameraStream) {
    cameraStream.getTracks().forEach(track => track.stop());
    cameraStream = null;
  }

  cameraVideo.pause();
  cameraVideo.srcObject = null;
  cameraSection.hidden = true;
}

$("openCameraButton").addEventListener("click", async () => {
  if (!navigator.mediaDevices?.getUserMedia) {
    setStatus("The camera only works on the live E-couture website (https). You can still choose a photo.", true);
    return;
  }

  try {
    stopCamera();
    setStatus("");

    cameraStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: "environment" } },
      audio: false
    });

    cameraVideo.srcObject = cameraStream;
    cameraSection.hidden = false;
    await cameraVideo.play();

  } catch (error) {
    console.error("EcoTag camera error:", error);
    stopCamera();
    setStatus("Could not open the camera. Check that you allowed camera access, or choose a photo instead.", true);
  }
});

$("takePhotoButton").addEventListener("click", () => {
  if (!cameraStream || !cameraVideo.videoWidth) {
    setStatus("The camera isn't ready yet. Wait a moment and try again.", true);
    return;
  }

  cameraCanvas.width = cameraVideo.videoWidth;
  cameraCanvas.height = cameraVideo.videoHeight;

  const context = cameraCanvas.getContext("2d");
  if (!context) {
    setStatus("Taking photos isn't supported in this browser. Choose a photo instead.", true);
    return;
  }

  context.drawImage(cameraVideo, 0, 0, cameraCanvas.width, cameraCanvas.height);
  photo = cameraCanvas.toDataURL("image/jpeg", 0.85);
  guide = null;

  stopCamera();
  showPreview();
});

$("closeCameraButton").addEventListener("click", stopCamera);
window.addEventListener("pagehide", stopCamera);

$("changeLabelButton").addEventListener("click", resetScanner);


/* =========================================
   SEND THE PHOTO TO THE AI
========================================= */

readButton.addEventListener("click", async () => {
  if (!photo) {
    setStatus("Add a photo of the label first.", true);
    return;
  }

  readButton.disabled = true;
  readButton.textContent = "READING LABEL...";
  setStatus("EcoTag is reading your label. This takes a few seconds.");

  try {
    const response = await fetch("/api/ecotag-analyse", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ image: photo })
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(data.error || "Care label analysis failed");
    }

    guide = cleanGuide(data);
    setStatus("");
    renderGuide();

    resultSection.hidden = false;
    resultSection.scrollIntoView({ behavior: "smooth", block: "start" });

  } catch (error) {
    console.error("EcoTag AI error:", error);
    setStatus("AI couldn't read this photo. Please try again in a moment.", true);

  } finally {
    readButton.disabled = false;
    readButton.textContent = "READ MY LABEL";
  }
});


/* =========================================
   MAKE THE AI ANSWER SAFE TO USE
   (missing parts are filled in, numbers are kept between 0 and 100)
========================================= */

function cleanGuide(data) {
  const text = value => (typeof value === "string" ? value.trim() : "");
  const list = value => (Array.isArray(value) ? value.map(text).filter(Boolean) : []);

  const fabrics = (Array.isArray(data.fabrics) ? data.fabrics : [])
    .map(f => ({
      material: text(f && f.material),
      percent: Math.max(0, Math.min(100, Math.round(Number(f && f.percent)) || 0))
    }))
    .filter(f => f.material);

  const care = data.care && typeof data.care === "object" ? data.care : {};
  const end = data.endOfLife && typeof data.endOfLife === "object" ? data.endOfLife : {};
  const recyclability = ["easy", "mixed", "hard"].includes(end.recyclability)
    ? end.recyclability
    : "mixed";

  return {
    readable: data.readable !== false && (fabrics.length > 0 || Object.keys(care).length > 0),
    message: text(data.message),
    fabrics,
    fabricSummary: text(data.fabricSummary),
    care: {
      washing: text(care.washing),
      drying: text(care.drying),
      ironing: text(care.ironing),
      bleach: text(care.bleach),
      dryCleaning: text(care.dryCleaning)
    },
    tips: list(data.tips),
    endOfLife: {
      recyclability,
      explanation: text(end.explanation),
      upcycleIdeas: list(end.upcycleIdeas)
    }
  };
}


/* =========================================
   SHOW THE CARE GUIDE
========================================= */

const recycleLabels = {
  easy: "Easy to recycle",
  mixed: "Harder to recycle",
  hard: "Hard to recycle"
};

function renderGuide() {
  result.replaceChildren();

  if (!guide.readable) {
    const box = el("div", "care-unreadable");
    box.append(
      el("h3", null, "We couldn't read this label"),
      el("p", null, guide.message ||
        "The text or symbols weren't clear enough. Flatten the tag, move somewhere brighter and take the photo a little closer.")
    );

    const retry = el("div", "scan-buttons");
    retry.style.justifyContent = "flex-start";
    retry.style.marginTop = "18px";
    const again = el("button", "primary", "TRY ANOTHER PHOTO");
    again.type = "button";
    again.addEventListener("click", () => {
      resetScanner();
      uploadArea.scrollIntoView({ behavior: "smooth", block: "center" });
    });
    retry.append(again);
    box.append(retry);

    result.append(box);
    return;
  }

  const grid = el("div", "care-grid");

  /* 1. FABRIC */
  const fabricBlock = el("div", "care-block");
  fabricBlock.append(el("h3", null, "What it's made of"));

  if (guide.fabrics.length) {
    guide.fabrics.forEach(fabric => {
      const row = el("div", "fabric");
      const top = el("div", "fabric-row");
      top.append(el("span", null, fabric.material));
      top.append(el("span", null, fabric.percent ? fabric.percent + "%" : ""));

      const bar = el("div", "fabric-bar");
      const fill = el("span");
      fill.style.width = (fabric.percent || 100) + "%";
      bar.append(fill);

      row.append(top, bar);
      fabricBlock.append(row);
    });
  } else {
    fabricBlock.append(el("p", null, "The fabric wasn't listed on this label."));
  }

  if (guide.fabricSummary) {
    fabricBlock.append(el("p", "fabric-summary", guide.fabricSummary));
  }

  /* 2. WASHING */
  const washBlock = el("div", "care-block");
  washBlock.append(el("h3", null, "How to wash it"));

  const rows = [
    ["Washing", guide.care.washing],
    ["Drying", guide.care.drying],
    ["Ironing", guide.care.ironing],
    ["Bleach", guide.care.bleach],
    ["Dry cleaning", guide.care.dryCleaning]
  ].filter(([, value]) => value);

  if (rows.length) {
    const dl = el("dl", "care-list");
    rows.forEach(([label, value]) => {
      const line = el("div");
      line.append(el("dt", null, label), el("dd", null, value));
      dl.append(line);
    });
    washBlock.append(dl);
  } else {
    washBlock.append(el("p", null, "No washing symbols could be read on this label."));
  }

  /* 3. MAKE IT LAST */
  const tipsBlock = el("div", "care-block");
  tipsBlock.append(el("h3", null, "Make it last"));
  if (guide.tips.length) {
    const ul = el("ul");
    guide.tips.forEach(tip => ul.append(el("li", null, tip)));
    tipsBlock.append(ul);
  } else {
    tipsBlock.append(el("p", null, "Wash cold, air-dry and fix small damage early. These help almost any fabric last longer."));
  }

  /* 4. WHEN IT'S WORN OUT */
  const endBlock = el("div", "care-block");
  endBlock.append(el("h3", null, "When it's worn out"));
  endBlock.append(el("span", "recycle-pill " + guide.endOfLife.recyclability,
    recycleLabels[guide.endOfLife.recyclability]));
  if (guide.endOfLife.explanation) {
    endBlock.append(el("p", null, guide.endOfLife.explanation));
  }
  if (guide.endOfLife.upcycleIdeas.length) {
    endBlock.append(el("h4", null, "UPCYCLE IDEAS"));
    const ul = el("ul");
    guide.endOfLife.upcycleIdeas.forEach(idea => ul.append(el("li", null, idea)));
    endBlock.append(ul);
  }

  grid.append(fabricBlock, washBlock, tipsBlock, endBlock);
  result.append(grid, buildSaveBlock());
}


/* =========================================
   SAVE THE LABEL TO THE CARE LIBRARY
========================================= */

function buildSaveBlock() {
  const block = el("div", "save-block");
  block.append(
    el("h3", null, "Save this care label"),
    el("p", null, "Link it to a piece in your Digital Closet, or give it a name, so you can find it again.")
  );

  const fields = el("div", "save-fields");

  /* which garment is it? */
  const pickLabel = el("label", null, "Which piece is this?");
  const select = el("select");
  select.append(new Option("Not in my Digital Closet", ""));
  wardrobe().forEach(item => {
    select.append(new Option(`${item.name} (${item.category})`, String(item.id)));
  });
  pickLabel.append(select);

  /* or give it a name */
  const nameLabel = el("label", null, "Name it");
  const nameInput = el("input");
  nameInput.type = "text";
  nameInput.maxLength = 60;
  nameInput.placeholder = "e.g. Blue linen shirt";
  nameLabel.append(nameInput);

  const toggleName = () => { nameLabel.hidden = select.value !== ""; };
  select.addEventListener("change", toggleName);
  toggleName();

  const saveButton = el("button", "save-button", "SAVE CARE LABEL");
  saveButton.type = "button";

  const message = el("p", "save-message");
  message.setAttribute("aria-live", "polite");

  saveButton.addEventListener("click", () => {
    const garment = wardrobe().find(item => String(item.id) === select.value);
    const name = garment ? garment.name : nameInput.value.trim();

    if (!name) {
      message.textContent = "Pick a piece from your closet or type a name first.";
      nameInput.focus();
      return;
    }

    const labels = savedLabels();
    labels.unshift({
      id: "care-" + Date.now(),
      name,
      garmentId: garment ? String(garment.id) : null,
      savedOn: new Date().toISOString(),
      fabrics: guide.fabrics,
      care: guide.care,
      tips: guide.tips,
      recyclability: guide.endOfLife.recyclability
    });

    if (!write(careKey, labels)) {
      message.textContent = "Couldn't save on this device. Your browser storage may be full.";
      return;
    }

    message.textContent = `Saved "${name}" to your care library.`;
    saveButton.disabled = true;
    saveButton.textContent = "SAVED";
    renderSaved();
  });

  fields.append(pickLabel, nameLabel, saveButton);
  block.append(fields, message);
  return block;
}


/* =========================================
   SAVED LABELS LIST
========================================= */

function fabricLine(fabrics) {
  if (!Array.isArray(fabrics) || !fabrics.length) return "Fabric not listed";
  return fabrics
    .map(f => (f.percent ? f.percent + "% " : "") + f.material)
    .join(", ");
}

function renderSaved() {
  const labels = savedLabels();
  const list = $("savedList");
  $("savedCount").textContent = String(labels.length);
  list.replaceChildren();

  if (!labels.length) {
    list.append(el("p", "saved-empty",
      "Nothing saved yet. Scan a label above and save it, and it will appear here."));
    return;
  }

  labels.forEach(label => {
    const card = el("article", "saved-item");
    card.append(el("h3", null, label.name || "Unnamed piece"));
    card.append(el("p", "saved-fabric", fabricLine(label.fabrics)));

    if (label.care && label.care.washing) {
      card.append(el("p", null, "Washing: " + label.care.washing));
    }
    if (label.care && label.care.drying) {
      card.append(el("p", null, "Drying: " + label.care.drying));
    }

    const date = new Date(label.savedOn);
    if (!isNaN(date)) {
      card.append(el("p", "saved-date",
        "Saved " + date.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })));
    }

    const remove = el("button", null, "Remove");
    remove.type = "button";
    remove.setAttribute("aria-label", "Remove " + (label.name || "this label"));
    remove.addEventListener("click", () => {
      write(careKey, savedLabels().filter(item => item.id !== label.id));
      renderSaved();
    });
    card.append(remove);

    list.append(card);
  });
}

renderSaved();
