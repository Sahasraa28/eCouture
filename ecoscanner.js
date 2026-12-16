/* =========================================
   ECOSCANNER — E-COUTURE
   EcoTag:   photo of a care label (+ optional price tag) → sustainability, value and care guide
   EcoCheck: photo of a piece you might buy → "do I need this?"
========================================= */

const $ = id => document.getElementById(id);

const careKey = "ecoutureCareLabels";        // saved care labels (EcoTag)
const checkKey = "ecoutureEcoCheckHistory";  // shopping decisions (EcoCheck)
const closetKey = "ecoutureWardrobe";        // same Digital Closet that EcoStreak reads

const MODES = {
  ecotag: {
    endpoint: "/api/ecotag-analyse",
    button: "READ MY LABEL",
    busyButton: "READING LABEL...",
    busyStatus: "EcoTag is reading your label. This takes a few seconds."
  },
  ecocheck: {
    endpoint: "/api/ecocheck-analyse",
    button: "CHECK THIS PIECE",
    busyButton: "CHECKING...",
    busyStatus: "EcoCheck is comparing it with your Digital Closet. This takes a few seconds."
  }
};

const input = $("photoInput");
const uploadArea = $("uploadArea");
const preview = $("photoPreview");
const previewImage = $("previewImage");
const statusLine = $("scanStatus");
const resultSection = $("resultSection");
const result = $("result");
const analyseButton = $("analyseButton");

const cameraSection = $("cameraSection");
const cameraVideo = $("cameraVideo");
const cameraCanvas = $("cameraCanvas");

let mode = "ecotag";
let photo = null;
let pricePhoto = null;   // EcoTag only, optional
let cameraStream = null;
let careGuide = null;
let check = null;


/* =========================================
   SMALL HELPERS
========================================= */

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function button(className, text, onClick) {
  const b = el("button", className, text);
  b.type = "button";
  if (onClick) b.addEventListener("click", onClick);
  return b;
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

/* Same ids as EcoStreak, so every page agrees on which garment is which */
function wardrobe() {
  const saved = read(closetKey, []);
  if (!Array.isArray(saved)) return [];

  return saved
    .filter(item => item && item.name)
    .map((item, index) => ({
      ...item,
      id: String(item.id ?? "garment-" + index),
      category: item.category || "Clothing"
    }));
}

function savedLabels() {
  const saved = read(careKey, []);
  return Array.isArray(saved) ? saved : [];
}

function checkHistory() {
  const saved = read(checkKey, []);
  return Array.isArray(saved) ? saved : [];
}

function formatDate(iso) {
  const date = new Date(iso);
  return isNaN(date)
    ? ""
    : date.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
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
   SWITCHING BETWEEN ECOTAG AND ECOCHECK
========================================= */

const tabs = [...document.querySelectorAll("[data-mode-button]")];

function setMode(newMode, moveFocus = false) {
  if (!MODES[newMode]) newMode = "ecotag";
  mode = newMode;

  document.body.dataset.mode = mode;

  tabs.forEach(tab => {
    const active = tab.dataset.modeButton === mode;
    tab.setAttribute("aria-selected", String(active));
    tab.tabIndex = active ? 0 : -1;
    if (active) {
      $("scannerPanel").setAttribute("aria-labelledby", tab.id);
      if (moveFocus) tab.focus();
    }
  });

  analyseButton.textContent = MODES[mode].button;
  resultSection.hidden = true;
  result.replaceChildren();
  setStatus("");
  updateClosetNote();

  try {
    history.replaceState(null, "", "#" + mode);
  } catch (error) {
    /* some browsers block this on local files; the page still works */
  }
}

tabs.forEach((tab, index) => {
  tab.addEventListener("click", () => setMode(tab.dataset.modeButton));

  /* arrow keys move between the two tabs */
  tab.addEventListener("keydown", event => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    const next = tabs[(index + (event.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length];
    setMode(next.dataset.modeButton, true);
  });
});

function updateClosetNote() {
  const note = $("closetNote");
  note.replaceChildren();

  const count = wardrobe().length;

  if (count === 0) {
    note.append(
      "Your Digital Closet is empty, so EcoCheck has nothing to compare with yet. ",
      Object.assign(el("a", null, "Add a few pieces first"), { href: "closet3.html" }),
      "."
    );
  } else {
    note.textContent = `EcoCheck will compare your photo with the ${count} piece${count === 1 ? "" : "s"} in your Digital Closet.`;
  }
}


/* =========================================
   PHOTO: CHOOSE, CAMERA, PREVIEW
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
  clearPricePhoto();
  input.value = "";
  previewImage.removeAttribute("src");
  preview.hidden = true;
  uploadArea.hidden = false;
  resultSection.hidden = true;
  result.replaceChildren();
  setStatus("");
}

$("choosePhotoButton").addEventListener("click", () => input.click());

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
    showPreview();
  };

  reader.onerror = () => setStatus("Could not read this image. Please try another one.", true);

  reader.readAsDataURL(file);
});

function stopCamera() {
  if (cameraStream) {
    cameraStream.getTracks().forEach(track => track.stop());
    cameraStream = null;
  }

  cameraVideo.pause();
  cameraVideo.srcObject = null;
  cameraSection.hidden = true;
}

/* uses the back camera on phones */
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
    console.error("EcoScanner camera error:", error);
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

  stopCamera();
  showPreview();
});

$("closeCameraButton").addEventListener("click", stopCamera);
window.addEventListener("pagehide", stopCamera);

$("changePhotoButton").addEventListener("click", resetScanner);


/* =========================================
   ECOTAG: OPTIONAL PRICE TAG PHOTO
   (on phones the picker also offers the camera)
========================================= */

const priceInput = $("priceInput");

function clearPricePhoto() {
  pricePhoto = null;
  priceInput.value = "";
  $("priceImage").removeAttribute("src");
  $("priceFilled").hidden = true;
  $("priceEmpty").hidden = false;
}

$("addPriceButton").addEventListener("click", () => priceInput.click());

priceInput.addEventListener("change", () => {
  const file = priceInput.files && priceInput.files[0];
  if (!file) return;

  if (!file.type.startsWith("image/")) {
    setStatus("Please choose an image file for the price tag.", true);
    return;
  }

  const reader = new FileReader();

  reader.onload = async () => {
    pricePhoto = await shrinkImage(reader.result);
    $("priceImage").src = pricePhoto;
    $("priceEmpty").hidden = true;
    $("priceFilled").hidden = false;
    setStatus("");
  };

  reader.onerror = () => setStatus("Could not read the price tag photo. Please try another one.", true);

  reader.readAsDataURL(file);
});

$("removePriceButton").addEventListener("click", () => {
  clearPricePhoto();
  $("addPriceButton").focus();
});


/* =========================================
   SEND THE PHOTO TO THE AI
========================================= */

analyseButton.addEventListener("click", async () => {
  if (!photo) {
    setStatus("Add a photo first.", true);
    return;
  }

  const current = mode;
  const settings = MODES[current];

  const withPrice = current === "ecotag" && Boolean(pricePhoto);

  analyseButton.disabled = true;
  analyseButton.textContent = settings.busyButton;
  setStatus(withPrice
    ? "EcoTag is reading your label and price tag. This takes a few seconds."
    : settings.busyStatus);

  const body = current === "ecocheck"
    ? {
        image: photo,
        wardrobe: wardrobe().map(({ id, name, category, condition }) => ({
          id, name, category, condition: condition || ""
        }))
      }
    : withPrice
      ? { image: photo, priceImage: pricePhoto }
      : { image: photo };

  try {
    const response = await fetch(settings.endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(data.error || "Analysis failed");
    }

    /* the person may have switched modes while waiting */
    if (mode !== current) return;

    setStatus("");

    if (current === "ecotag") {
      careGuide = cleanCareGuide(data);
      renderCareGuide();
    } else {
      check = cleanCheck(data);
      renderCheck();
    }

    resultSection.hidden = false;
    resultSection.scrollIntoView({ behavior: "smooth", block: "start" });

  } catch (error) {
    console.error("EcoScanner AI error:", error);
    if (mode === current) {
      setStatus("AI couldn't read this photo. Please try again in a moment.", true);
    }

  } finally {
    analyseButton.disabled = false;
    analyseButton.textContent = MODES[mode].button;
  }
});

/* shown when the photo can't be used, in either mode */
function renderUnreadable(title, message, fallback) {
  const box = el("div", "unreadable");
  box.append(el("h3", null, title), el("p", null, message || fallback));

  const retry = el("div", "scan-buttons");
  retry.style.justifyContent = "flex-start";
  retry.style.marginTop = "18px";
  retry.append(button("primary", "TRY ANOTHER PHOTO", () => {
    resetScanner();
    uploadArea.scrollIntoView({ behavior: "smooth", block: "center" });
  }));
  box.append(retry);

  result.append(box);
}

const text = value => (typeof value === "string" ? value.trim() : "");
const list = value => (Array.isArray(value) ? value.map(text).filter(Boolean) : []);


/* =========================================
   ECOTAG — CARE GUIDE
========================================= */

function cleanCareGuide(data) {
  const fabrics = (Array.isArray(data.fabrics) ? data.fabrics : [])
    .map(f => ({
      material: text(f && f.material),
      percent: Math.max(0, Math.min(100, Math.round(Number(f && f.percent)) || 0))
    }))
    .filter(f => f.material);

  const care = data.care && typeof data.care === "object" ? data.care : {};
  const end = data.endOfLife && typeof data.endOfLife === "object" ? data.endOfLife : {};

  const v = data.value && typeof data.value === "object" ? data.value : {};
  const num = value => (Number.isFinite(Number(value)) ? Number(value) : 0);

  return {
    value: {
      sustainability: ["good", "okay", "poor"].includes(v.sustainability) ? v.sustainability : "okay",
      sustainabilityReason: text(v.sustainabilityReason),
      garmentType: text(v.garmentType),
      expectedWears: Math.round(num(v.expectedWears)),
      priceChecked: v.priceChecked === true,
      priceFound: v.priceFound === true && num(v.price) > 0,
      price: num(v.price),
      currency: text(v.currency) || "AED",
      priceMessage: text(v.priceMessage),
      costPerWear: num(v.costPerWear),
      valueVerdict: ["worth", "fair", "not-worth"].includes(v.valueVerdict) ? v.valueVerdict : "",
      valueReason: text(v.valueReason),
      buyBetterTip: text(v.buyBetterTip)
    },
    readable: data.readable !== false && (fabrics.length > 0 || Object.values(care).some(text)),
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
      recyclability: ["easy", "mixed", "hard"].includes(end.recyclability) ? end.recyclability : "mixed",
      explanation: text(end.explanation),
      upcycleIdeas: list(end.upcycleIdeas)
    }
  };
}

const sustainLabels = {
  good: { pill: "Sustainable", headline: "A sustainable choice." },
  okay: { pill: "Okay", headline: "An okay choice for the planet." },
  poor: { pill: "Not very sustainable", headline: "Not a very sustainable fabric." }
};

const valueLabels = {
  worth: { pill: "Worth it", headline: "Worth the price." },
  fair: { pill: "Fair value", headline: "Fair value, but you can do better." },
  "not-worth": { pill: "Not worth it", headline: "Not worth the price." }
};

function money(amount, currency) {
  const digits = amount < 10 ? 2 : 0;
  return currency + " " + amount.toLocaleString("en", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits
  });
}

/* the verdict at the top: sustainability, plus value for money when a price was read */
function buildValueCard(v) {
  const hasValue = v.priceFound && v.valueVerdict;
  const card = el("div", "verdict value-card");

  const pills = el("div", "value-pills");
  pills.append(el("span", "pill " + v.sustainability, sustainLabels[v.sustainability].pill));
  if (hasValue) pills.append(el("span", "pill " + v.valueVerdict, valueLabels[v.valueVerdict].pill));
  card.append(pills);

  card.append(el("h3", null, hasValue
    ? valueLabels[v.valueVerdict].headline
    : sustainLabels[v.sustainability].headline));

  const stats = el("dl", "value-stats");
  const stat = (label, value) => {
    const box = el("div");
    box.append(el("dt", null, label), el("dd", null, value));
    stats.append(box);
  };

  if (v.priceFound) stat("Price", money(v.price, v.currency));
  if (v.expectedWears) stat("Should last about", v.expectedWears + " wears");
  if (v.priceFound && v.costPerWear) stat("Cost per wear", money(v.costPerWear, v.currency));
  if (stats.children.length) card.append(stats);

  if (v.sustainabilityReason) card.append(el("p", null, v.sustainabilityReason));
  if (hasValue && v.valueReason) card.append(el("p", null, v.valueReason));

  if (v.priceChecked && !v.priceFound) {
    card.append(el("p", "value-note", v.priceMessage ||
      "We couldn't read a price on the price tag photo, so there's no value verdict this time. Try a closer, brighter photo of the price."));
  } else if (!v.priceChecked) {
    card.append(el("p", "value-note", "Add the price tag next time to see the cost per wear and whether it's worth its price."));
  }

  if (v.buyBetterTip) {
    const tip = el("p", "value-tip");
    tip.append(el("b", null, "Next time: "), document.createTextNode(v.buyBetterTip));
    card.append(tip);
  }

  return card;
}

const recycleLabels = {
  easy: "Easy to recycle",
  mixed: "Harder to recycle",
  hard: "Hard to recycle"
};

function renderCareGuide() {
  const guide = careGuide;
  result.replaceChildren();

  if (!guide.readable) {
    renderUnreadable(
      "We couldn't read this label",
      guide.message,
      "The text or symbols weren't clear enough. Flatten the tag, move somewhere brighter and take the photo a little closer."
    );
    return;
  }

  const grid = el("div", "result-grid");

  /* 1. FABRIC */
  const fabricBlock = el("div", "result-block");
  fabricBlock.append(el("h3", null, "What it's made of"));

  if (guide.fabrics.length) {
    guide.fabrics.forEach(fabric => {
      const row = el("div", "fabric");
      const top = el("div", "fabric-row");
      top.append(el("span", null, fabric.material), el("span", null, fabric.percent ? fabric.percent + "%" : ""));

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

  if (guide.fabricSummary) fabricBlock.append(el("p", "fabric-summary", guide.fabricSummary));

  /* 2. WASHING */
  const washBlock = el("div", "result-block");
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
  const tipsBlock = el("div", "result-block");
  tipsBlock.append(el("h3", null, "Make it last"));
  if (guide.tips.length) {
    const ul = el("ul");
    guide.tips.forEach(tip => ul.append(el("li", null, tip)));
    tipsBlock.append(ul);
  } else {
    tipsBlock.append(el("p", null, "Wash cold, air-dry and fix small damage early. These help almost any fabric last longer."));
  }

  /* 4. WHEN IT'S WORN OUT */
  const endBlock = el("div", "result-block");
  endBlock.append(el("h3", null, "When it's worn out"));
  endBlock.append(el("span", "pill " + guide.endOfLife.recyclability, recycleLabels[guide.endOfLife.recyclability]));
  if (guide.endOfLife.explanation) endBlock.append(el("p", null, guide.endOfLife.explanation));
  if (guide.endOfLife.upcycleIdeas.length) {
    endBlock.append(el("h4", null, "UPCYCLE IDEAS"));
    const ul = el("ul");
    guide.endOfLife.upcycleIdeas.forEach(idea => ul.append(el("li", null, idea)));
    endBlock.append(ul);
  }

  grid.append(fabricBlock, washBlock, tipsBlock, endBlock);
  result.append(buildValueCard(guide.value), grid, buildSaveBlock(guide));
}

function buildSaveBlock(guide) {
  const block = el("div", "save-block");
  block.append(
    el("h3", null, "Save this care label"),
    el("p", null, "Link it to a piece in your Digital Closet, or give it a name, so you can find it again.")
  );

  const fields = el("div", "save-fields");

  const pickLabel = el("label", null, "Which piece is this?");
  const select = el("select");
  select.append(new Option("Not in my Digital Closet", ""));
  wardrobe().forEach(item => select.append(new Option(`${item.name} (${item.category})`, item.id)));
  pickLabel.append(select);

  const nameLabel = el("label", null, "Name it");
  const nameInput = el("input");
  nameInput.type = "text";
  nameInput.maxLength = 60;
  nameInput.placeholder = "e.g. Blue linen shirt";
  nameLabel.append(nameInput);

  const toggleName = () => { nameLabel.hidden = select.value !== ""; };
  select.addEventListener("change", toggleName);
  toggleName();

  const message = el("p", "form-message");
  message.setAttribute("aria-live", "polite");

  const saveButton = button("dark-button", "SAVE CARE LABEL", () => {
    const garment = wardrobe().find(item => item.id === select.value);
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
      garmentId: garment ? garment.id : null,
      savedOn: new Date().toISOString(),
      fabrics: guide.fabrics,
      care: guide.care,
      tips: guide.tips,
      recyclability: guide.endOfLife.recyclability,
      sustainability: guide.value.sustainability,
      price: guide.value.priceFound ? money(guide.value.price, guide.value.currency) : "",
      costPerWear: guide.value.priceFound && guide.value.costPerWear
        ? money(guide.value.costPerWear, guide.value.currency)
        : "",
      guide   // the full result, for the "More" view
    });

    if (!write(careKey, labels)) {
      message.textContent = "Couldn't save on this device. Your browser storage may be full.";
      return;
    }

    message.textContent = `Saved "${name}" to your care library.`;
    saveButton.disabled = true;
    saveButton.textContent = "SAVED";
    renderSavedLabels();
  });

  fields.append(pickLabel, nameLabel, saveButton);
  block.append(fields, message);
  return block;
}

function fabricLine(fabrics) {
  if (!Array.isArray(fabrics) || !fabrics.length) return "Fabric not listed";
  return fabrics.map(f => (f.percent ? f.percent + "% " : "") + f.material).join(", ");
}

/* "More" on a saved care label: the full EcoTag result.
   Labels saved before this was added only have the basics, so show what they have. */
function buildLabelMore(label) {
  const g = label.guide && typeof label.guide === "object" ? label.guide : {};
  const v = g.value && typeof g.value === "object" ? g.value : null;
  const care = g.care || label.care || {};
  const tips = list(g.tips || label.tips);
  const end = g.endOfLife || { recyclability: label.recyclability };

  const details = el("details", "label-more");
  const summary = el("summary");
  summary.append(el("span", "when-closed", "More"), el("span", "when-open", "Less"));
  details.append(summary);

  const body = el("div", "label-more-body");
  const section = (title, ...children) => {
    const parts = children.filter(Boolean);
    if (!parts.length) return;
    const box = el("section");
    box.append(el("h4", null, title), ...parts);
    body.append(box);
  };
  const bullets = items => {
    if (!items.length) return null;
    const ul = el("ul");
    items.forEach(item => ul.append(el("li", null, item)));
    return ul;
  };
  const para = value => (text(value) ? el("p", null, text(value)) : null);

  if (v) {
    section("Sustainability", para(v.sustainabilityReason));

    if (v.priceFound) {
      const facts = [
        v.price ? "Price: " + money(v.price, v.currency) : "",
        v.expectedWears ? "Should last about " + v.expectedWears + " wears" : "",
        v.costPerWear ? "Cost per wear: " + money(v.costPerWear, v.currency) : ""
      ].filter(Boolean).join(" · ");
      section(
        "Value for money",
        valueLabels[v.valueVerdict] ? el("span", "pill " + v.valueVerdict, valueLabels[v.valueVerdict].pill) : null,
        para(facts),
        para(v.valueReason)
      );
    } else if (v.expectedWears) {
      section("How long it lasts", para("Should last about " + v.expectedWears + " wears."));
    }
  }

  section("What it's made of", para(g.fabricSummary));

  const careRows = [
    ["Washing", care.washing],
    ["Drying", care.drying],
    ["Ironing", care.ironing],
    ["Bleach", care.bleach],
    ["Dry cleaning", care.dryCleaning]
  ].filter(([, value]) => text(value));
  if (careRows.length) {
    const dl = el("dl", "care-list");
    careRows.forEach(([name, value]) => {
      const line = el("div");
      line.append(el("dt", null, name), el("dd", null, text(value)));
      dl.append(line);
    });
    section("How to wash it", dl);
  }

  section("Make it last", bullets(tips));

  const recycle = recycleLabels[end.recyclability];
  const ideas = list(end.upcycleIdeas);
  let ideasBox = null;
  if (ideas.length) {
    ideasBox = el("div");
    ideasBox.append(el("p", "strong", "Upcycle ideas"), bullets(ideas));
  }
  section(
    "When it's worn out",
    recycle ? el("span", "pill " + end.recyclability, recycle) : null,
    para(end.explanation),
    ideasBox
  );

  if (v && v.buyBetterTip) section("Next time", para(v.buyBetterTip));

  if (!label.guide) {
    body.append(el("p", "date", "This label was saved before EcoTag showed the full guide. Scan it again to see everything."));
  }

  details.append(body);
  return details;
}

function renderSavedLabels() {
  const labels = savedLabels();
  const listEl = $("savedList");
  $("savedCount").textContent = String(labels.length);
  listEl.replaceChildren();

  if (!labels.length) {
    listEl.append(el("p", "library-empty", "Nothing saved yet. Scan a label with EcoTag and save it, and it will appear here."));
    return;
  }

  labels.forEach(label => {
    const card = el("article", "library-item");
    card.append(el("h3", null, label.name || "Unnamed piece"));
    card.append(el("p", "strong", fabricLine(label.fabrics)));
    if (sustainLabels[label.sustainability]) {
      card.append(el("span", "pill " + label.sustainability, sustainLabels[label.sustainability].pill));
    }
    if (label.price) {
      card.append(el("p", null, "Price: " + label.price + (label.costPerWear ? " · " + label.costPerWear + " per wear" : "")));
    }
    if (label.care?.washing) card.append(el("p", null, "Washing: " + label.care.washing));
    if (label.care?.drying) card.append(el("p", null, "Drying: " + label.care.drying));

    const date = formatDate(label.savedOn);
    if (date) card.append(el("p", "date", "Saved " + date));

    card.append(buildLabelMore(label));

    const remove = button("remove", "Remove", () => {
      write(careKey, savedLabels().filter(item => item.id !== label.id));
      renderSavedLabels();
    });
    remove.setAttribute("aria-label", "Remove " + (label.name || "this label"));
    card.append(remove);

    listEl.append(card);
  });
}


/* =========================================
   ECOCHECK — DO I NEED THIS?
========================================= */

const verdicts = {
  similar: {
    pill: "Similar piece in your closet",
    headline: "You already own something like this."
  },
  think: {
    pill: "Think it over",
    headline: "Think it over before you buy."
  },
  gap: {
    pill: "Could fill a gap",
    headline: "This could fill a real gap."
  }
};

function cleanCheck(data) {
  const closet = new Map(wardrobe().map(item => [item.id, item]));

  const similar = (Array.isArray(data.similar) ? data.similar : [])
    .filter(match => match && closet.has(String(match.id)))
    .map(match => ({
      item: closet.get(String(match.id)),
      reason: text(match.reason)
    }));

  return {
    readable: data.readable !== false,
    message: text(data.message),
    item: text(data.item),
    verdict: verdicts[data.verdict] ? data.verdict : "think",
    summary: text(data.summary),
    similar,
    recreate: {
      looks: list(data.recreate && data.recreate.looks),
      diy: {
        from: text(data.recreate && data.recreate.diy && data.recreate.diy.from),
        steps: list(data.recreate && data.recreate.diy && data.recreate.diy.steps),
        difficulty: data.recreate && data.recreate.diy && data.recreate.diy.difficulty === "medium" ? "medium" : "easy"
      }
    },
    tips: list(data.tips),
    closetSize: closet.size
  };
}

function renderCheck() {
  const c = check;
  result.replaceChildren();

  if (!c.readable) {
    renderUnreadable(
      "We couldn't check this photo",
      c.message,
      "We couldn't see a clothing item clearly. Show the whole piece in good light and try again."
    );
    return;
  }

  /* VERDICT */
  const verdict = el("div", "verdict");
  verdict.append(el("span", "pill " + c.verdict, verdicts[c.verdict].pill));
  if (c.item) verdict.append(el("p", "item-name", "Looks like: " + c.item));
  verdict.append(el("h3", null, verdicts[c.verdict].headline));
  if (c.summary) verdict.append(el("p", null, c.summary));
  result.append(verdict);

  const grid = el("div", "result-grid");

  /* ALREADY IN YOUR CLOSET */
  const owned = el("div", "result-block");
  owned.append(el("h3", null, "Already in your closet"));

  if (c.closetSize === 0) {
    const p = el("p", "muted");
    p.append(
      "Your Digital Closet is empty, so there's nothing to compare with yet. ",
      Object.assign(el("a", null, "Add your clothes"), { href: "closet3.html", style: "color:#efc1bc;font-weight:700" }),
      " to get better EcoChecks."
    );
    owned.append(p);
  } else if (c.similar.length) {
    const ul = el("ul", "match-list");
    c.similar.forEach(match => {
      const li = el("li");
      li.append(el("strong", null, `${match.item.name} (${match.item.category})`));
      if (match.reason) li.append(el("span", "muted", match.reason));
      ul.append(li);
    });
    owned.append(ul);
  } else {
    owned.append(el("p", "muted", "Nothing very similar in your Digital Closet."));
  }

  /* RECREATE IT: GET THE LOOK FROM YOUR CLOSET */
  const looks = el("div", "result-block");
  looks.append(el("h3", null, "Get the look from your closet"));
  if (c.recreate.looks.length) {
    const ul = el("ul");
    c.recreate.looks.forEach(look => ul.append(el("li", null, look)));
    looks.append(ul);
  } else if (c.closetSize === 0) {
    looks.append(el("p", "muted", "Add your clothes to your Digital Closet and EcoCheck will show you how to recreate looks like this from them."));
  } else {
    looks.append(el("p", "muted", "Nothing in your Digital Closet gives this look yet. Try the DIY idea below."));
  }

  grid.append(owned, looks);

  /* RECREATE IT: MAKE IT YOURSELF */
  const diy = c.recreate.diy;
  if (diy.from && diy.steps.length) {
    const make = el("div", "result-block wide diy-block");
    const head = el("div", "diy-head");
    head.append(
      el("h3", null, "Make it yourself"),
      el("span", "pill " + (diy.difficulty === "medium" ? "mixed" : "easy"), diy.difficulty === "medium" ? "Medium" : "Easy")
    );
    make.append(head);
    const start = el("p");
    start.append(el("b", null, "Start with: "), document.createTextNode(diy.from));
    make.append(start);
    const ol = el("ol");
    diy.steps.forEach(step => ol.append(el("li", null, step)));
    make.append(ol);
    grid.append(make);
  }

  /* QUESTIONS / TIPS */
  if (c.tips.length) {
    const tips = el("div", "result-block wide");
    tips.append(el("h3", null, "Before you buy, ask yourself"));
    const ul = el("ul");
    c.tips.forEach(tip => ul.append(el("li", null, tip)));
    tips.append(ul);
    grid.append(tips);
  }

  result.append(grid, buildDecisionBlock(c));
}

function buildDecisionBlock(c) {
  const block = el("div", "decision-block");
  block.append(
    el("h3", null, "What will you do?"),
    el("p", null, "Your choice is saved to your EcoCheck history, so you can see how many purchases you've skipped.")
  );

  const buttons = el("div", "decision-buttons");
  const message = el("p", "form-message");
  message.setAttribute("aria-live", "polite");

  const decide = decision => {
    const entries = checkHistory();
    entries.unshift({
      id: "check-" + Date.now(),
      item: c.item || "Clothing item",
      verdict: c.verdict,
      decision,
      date: new Date().toISOString()
    });

    if (!write(checkKey, entries)) {
      message.textContent = "Couldn't save on this device. Your browser storage may be full.";
      return;
    }

    skip.disabled = true;
    buy.disabled = true;
    const chosen = decision === "skipped" ? skip : buy;
    chosen.classList.add("chosen");
    chosen.textContent = decision === "skipped" ? "✓ SKIPPED" : "✓ BUYING IT";
    renderHistory();

    if (decision === "skipped") {
      const total = checkHistory().filter(entry => entry.decision === "skipped").length;
      message.textContent = `Nice choice! That's ${total} purchase${total === 1 ? "" : "s"} skipped so far.`;
    } else {
      message.textContent = "That's okay! Try to wear it at least 30 times, and check if you can find it second-hand first.";
    }
  };

  const skip = button("dark-button", "I'LL SKIP IT", () => decide("skipped"));
  const buy = button("light-button", "I'LL STILL BUY IT", () => decide("bought"));

  buttons.append(skip, buy);
  block.append(buttons, message);
  return block;
}

function renderHistory() {
  const entries = checkHistory();
  const listEl = $("historyList");

  $("skippedCount").textContent =
    String(entries.filter(entry => entry.decision === "skipped").length);

  listEl.replaceChildren();

  if (!entries.length) {
    listEl.append(el("p", "library-empty", "No EcoChecks yet. Next time you're about to buy something, check it here first."));
    return;
  }

  entries.forEach(entry => {
    const card = el("article", "library-item");
    card.append(el("h3", null, entry.item));
    if (verdicts[entry.verdict]) {
      card.append(el("span", "pill " + entry.verdict, verdicts[entry.verdict].pill));
    }
    card.append(el("p", "strong", entry.decision === "skipped" ? "You skipped it" : "You bought it"));

    const date = formatDate(entry.date);
    if (date) card.append(el("p", "date", date));

    const remove = button("remove", "Remove", () => {
      write(checkKey, checkHistory().filter(item => item.id !== entry.id));
      renderHistory();
    });
    remove.setAttribute("aria-label", "Remove " + entry.item);
    card.append(remove);

    listEl.append(card);
  });
}


/* =========================================
   START
========================================= */

renderSavedLabels();
renderHistory();
setMode(location.hash === "#ecocheck" ? "ecocheck" : "ecotag");
