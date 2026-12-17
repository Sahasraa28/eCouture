let current = 0;
let age = "";
let gender = "";
let quizAnswers = [];

const questions = document.querySelectorAll(".question");

const scores = {
  y2k: 0,
  coquette: 0,
  grunge: 0,
  streetwear: 0,
  oldmoney: 0,
  cottagecore: 0,
  darkacademia: 0,
  boho: 0,
  minimalist: 0,
  preppy: 0,
  sporty: 0
};

const names = {
  y2k: "Y2K",
  coquette: "Coquette",
  grunge: "Grunge",
  streetwear: "Streetwear",
  oldmoney: "Old Money",
  cottagecore: "Cottagecore",
  darkacademia: "Dark Academia",
  boho: "Boho",
  minimalist: "Minimalist",
  preppy: "Preppy",
  sporty: "Sporty"
};

const descriptions = {
  y2k: "You love playful 2000s fashion: low-rise denim, baby tees, bright colours, a bit of sparkle and fun accessories.",
  coquette: "You love soft, romantic outfits: bows, lace, pastel pinks, pearls and delicate details.",
  grunge: "You love a moody, undone look: flannel, ripped denim, band tees, combat boots and dark colours.",
  streetwear: "You love relaxed silhouettes, oversized layers, cargos, sneakers and outfits that feel effortlessly cool.",
  oldmoney: "You love quiet luxury: tailored pieces, soft knitwear, loafers and timeless colours like camel, navy and cream.",
  cottagecore: "You love dreamy, countryside-inspired outfits: florals, linen, cosy cardigans and soft earthy colours.",
  darkacademia: "You love a bookish, moody look: tweed blazers, turtlenecks, plaid and rich browns and burgundies.",
  boho: "You love free-spirited outfits: flowy fabrics, earthy tones, prints and layered jewellery.",
  minimalist: "You love simple outfits, clean lines, neutral colours and pieces that all work well together.",
  preppy: "You love neat, classic outfits: polos, knit vests, varsity jackets and coordinated colours.",
  sporty: "You love comfortable, active pieces: tracksuits, leggings, trainers and easy athleisure looks."
};


/* A second style is shown when it scores at least this much (in %).
   Set it to 101 to always show just one style. */
const SECOND_STYLE_MIN = 20;

/* Hide the questions until "Start Quiz" is pressed */
document.getElementById("quizQuestions").style.display = "none";


/* START */

function startQuiz() {
  document.getElementById("intro").style.display = "none";
  document.getElementById("quizQuestions").style.display = "block";
  showQuestion();
}


/* ANSWER SELECTION */

document.addEventListener("click", e => {
  const answer = e.target.closest(".answer");
  if (!answer) return;

  answer.parentElement.querySelectorAll(".answer")
    .forEach(a => a.classList.remove("selected"));

  answer.classList.add("selected");

  if (current === 0) {
    age = answer.dataset.value;
    createQuestions();
  }

  if (current === 1) {
    gender = answer.dataset.value;
    createQuestions();   // outfit answers depend on the collection
  }
});


/* QUESTION DATA */

function createQuestions() {

  const female = {
    outfitAnswers: [
      ["y2k", "Low jeans and a tiny tee", "Flared jeans and a fitted top"],
      ["coquette", "Skirt with bows and flat shoes", "Lace top and a soft skirt"],
      ["grunge", "Ripped jeans and a checked shirt", "Black jeans, band tee and boots"],
      ["streetwear", "Big hoodie and cargo pants", "Big jacket, cargos and sneakers"],
      ["oldmoney", "Knit sweater and neat pants", "Smart trousers and loafers"],
      ["darkacademia", "Turtleneck and plaid skirt", "Turtleneck and a blazer"],
      ["cottagecore", "Flowery dress and cardigan", "Long flowery dress"],
      ["sporty", "Tracksuit and sneakers", "Leggings, zip top and sneakers"]
    ],
    accessoryAnswers: [
      ["y2k", "Butterfly clips", "Coloured sunglasses"],
      ["coquette", "Hair bows", "Pearl earrings"],
      ["grunge", "Chunky rings", "Silver chains"],
      ["streetwear", "A cap", "A crossbody bag"],
      ["oldmoney", "A simple headband", "A classic watch"],
      ["boho", "Friendship bracelets", "Layered necklaces"],
      ["minimalist", "Small stud earrings", "One thin chain"],
      ["preppy", "A neat backpack", "A smart tote bag"]
    ],
    fitAnswers: [
      ["y2k", "Small top, wide pants", "Fitted top, flared pants"],
      ["coquette", "Cute and girly", "Soft and pretty"],
      ["grunge", "Loose and a bit messy", "Relaxed layers"],
      ["streetwear", "Everything oversized", "Roomy but put together"],
      ["oldmoney", "Neat and tidy", "Well fitted and smart"],
      ["boho", "Loose and swishy", "Flowy and relaxed"],
      ["minimalist", "Plain and simple", "Clean and simple"],
      ["sporty", "Stretchy and comfy", "Easy to move in"]
    ],
    jacketAnswers: [
      ["y2k", "Short denim jacket", "Short fluffy jacket"],
      ["grunge", "Big checked shirt", "Leather jacket"],
      ["streetwear", "Puffer jacket", "Bomber jacket"],
      ["oldmoney", "Neat buttoned cardigan", "Long beige coat"],
      ["darkacademia", "Checked blazer", "Wool blazer"],
      ["cottagecore", "Soft knit cardigan", "Long knit cardigan"],
      ["preppy", "College-style jacket", "Short trench coat"],
      ["sporty", "Zip-up hoodie", "Track jacket"]
    ],
    colourAnswers: [
      ["y2k", "Bright pink and baby blue", "Pink and silver"],
      ["coquette", "Light pink and white", "Soft pink and cream"],
      ["grunge", "Black and red", "Black and dark grey"],
      ["oldmoney", "Navy and white", "Navy, beige and cream"],
      ["darkacademia", "Brown and dark green", "Brown and wine red"],
      ["cottagecore", "Light green and yellow", "Sage green and cream"],
      ["boho", "Orange and yellow", "Warm earthy colours"],
      ["minimalist", "White and grey", "White, black and beige"]
    ],
    priorityAnswers: [
      ["y2k", "Having fun with it", "Standing out"],
      ["coquette", "Feeling cute", "Feeling pretty"],
      ["grunge", "Looking cool", "Not looking like I tried too hard"],
      ["streetwear", "Showing my personality", "Being on trend"],
      ["oldmoney", "Looking neat", "Looking classy"],
      ["minimalist", "Getting ready fast", "Keeping it simple"],
      ["sporty", "Being comfy all day", "Comfort on busy days"],
      ["preppy", "Looking good for school", "Looking put together"]
    ]
  };

  const male = {
    outfitAnswers: [
      ["y2k", "Baggy jeans and a printed tee", "Loose jeans and a retro tee"],
      ["grunge", "Ripped jeans and a checked shirt", "Black jeans, band tee and boots"],
      ["streetwear", "Big hoodie and cargo pants", "Loose tee, cargos and sneakers"],
      ["oldmoney", "Sweater and neat pants", "Shirt, chinos and loafers"],
      ["darkacademia", "Turtleneck and dark pants", "Turtleneck and a blazer"],
      ["boho", "Loose shirt and sandals", "Linen shirt and relaxed pants"],
      ["preppy", "Polo shirt and white sneakers", "Polo shirt and chinos"],
      ["sporty", "Tracksuit and sneakers", "Gym top and joggers"]
    ],
    accessoryAnswers: [
      ["y2k", "A bucket hat", "Coloured sunglasses"],
      ["grunge", "A chain on your jeans", "Silver rings"],
      ["streetwear", "A cap", "A crossbody bag"],
      ["oldmoney", "A simple belt", "A classic watch"],
      ["darkacademia", "Round glasses", "A leather bag"],
      ["boho", "Friendship bracelets", "Beaded bracelets"],
      ["minimalist", "A plain watch", "One thin chain"],
      ["sporty", "A sports watch", "A gym bag"]
    ],
    fitAnswers: [
      ["y2k", "Baggy pants, small tee", "Wide pants, fitted tee"],
      ["grunge", "Loose and a bit messy", "Relaxed layers"],
      ["streetwear", "Everything oversized", "Roomy but put together"],
      ["oldmoney", "Neat and tidy", "Well fitted and smart"],
      ["darkacademia", "Shirt under a sweater", "Smart layers"],
      ["boho", "Loose and airy", "Relaxed and flowy"],
      ["minimalist", "Plain and simple", "Clean and simple"],
      ["sporty", "Stretchy and comfy", "Easy to move in"]
    ],
    jacketAnswers: [
      ["y2k", "Racing-style jacket", "Retro leather jacket"],
      ["grunge", "Big checked shirt", "Worn leather jacket"],
      ["streetwear", "Puffer jacket", "Bomber jacket"],
      ["oldmoney", "Neat zip sweater", "Long beige coat"],
      ["darkacademia", "Checked blazer", "Wool blazer"],
      ["cottagecore", "Soft knit cardigan", "Thick wool cardigan"],
      ["preppy", "College-style jacket", "Light smart jacket"],
      ["sporty", "Zip-up hoodie", "Track jacket"]
    ],
    colourAnswers: [
      ["y2k", "Bright blue and silver", "Blue with bold prints"],
      ["grunge", "Black and red", "Black and dark grey"],
      ["streetwear", "Black and white", "Black, grey and olive"],
      ["oldmoney", "Navy and white", "Navy, beige and cream"],
      ["darkacademia", "Brown and dark green", "Brown and wine red"],
      ["cottagecore", "Light green and cream", "Sage green and brown"],
      ["boho", "Orange and yellow", "Warm earthy colours"],
      ["minimalist", "White and grey", "White, black and beige"]
    ],
    priorityAnswers: [
      ["y2k", "Having fun with it", "Standing out"],
      ["grunge", "Looking cool", "Not looking like I tried too hard"],
      ["streetwear", "Showing my personality", "Being on trend"],
      ["oldmoney", "Looking neat", "Looking classy"],
      ["darkacademia", "Looking smart", "Looking thoughtful and sharp"],
      ["minimalist", "Getting ready fast", "Keeping it simple"],
      ["sporty", "Being comfy all day", "Comfort on busy days"],
      ["preppy", "Looking good for school", "Looking put together"]
    ]
  };

  const neutral = {
    outfitAnswers: [
      ["y2k", "Baggy jeans and a small tee", "Loose jeans and a retro tee"],
      ["coquette", "Pastel sweater with ribbons", "Soft knit and light pants"],
      ["grunge", "Ripped jeans and a checked shirt", "Black jeans and boots"],
      ["streetwear", "Big hoodie and cargo pants", "Loose tee and cargos"],
      ["oldmoney", "Knit sweater and neat pants", "Smart trousers and loafers"],
      ["darkacademia", "Turtleneck and dark pants", "Turtleneck and a blazer"],
      ["cottagecore", "Cardigan and wide pants", "Linen shirt and wide pants"],
      ["sporty", "Tracksuit and sneakers", "Joggers and a zip top"]
    ],
    accessoryAnswers: [
      ["y2k", "Coloured sunglasses", "A mini shoulder bag"],
      ["coquette", "A ribbon clip", "A pearl necklace"],
      ["grunge", "Chunky rings", "Silver chains"],
      ["streetwear", "A cap", "A crossbody bag"],
      ["oldmoney", "A simple belt", "A classic watch"],
      ["boho", "Friendship bracelets", "Beaded jewellery"],
      ["minimalist", "A plain watch", "One thin chain"],
      ["preppy", "A neat backpack", "A smart tote bag"]
    ],
    fitAnswers: female.fitAnswers,
    jacketAnswers: male.jacketAnswers,
    colourAnswers: female.colourAnswers,
    priorityAnswers: female.priorityAnswers
  };

  const sets = { female, male, neutral };
  const data = sets[gender] || neutral;
  const words = age === "adult" ? 2 : 1;

  Object.entries(data).forEach(([id, options]) => {
    addAnswers(id, options.map(option => [option[0], option[words]]));
  });
}

/* ADD ANSWERS */

function addAnswers(id, options) {

  const box = document.getElementById(id);
  box.innerHTML = "";

  options.forEach(([style, text]) => {

    const div = document.createElement("div");

    div.className = "answer";
    div.dataset.style = style;
    div.textContent = text;

    box.appendChild(div);
  });
}


/* SHOW QUESTION */

function showQuestion() {

  questions.forEach((q, i) => {
    q.classList.toggle("active", i === current);
  });

  document.getElementById("progress").style.width =
    ((current + 1) / questions.length) * 100 + "%";

  document.getElementById("nextButton").textContent =
    current === questions.length - 1
      ? "See My Style ✨"
      : "Next →";
}


/* NEXT */

function nextQuestion() {

  const selected =
    questions[current].querySelector(".selected");

  if (current < questions.length - 1) {

    if (!selected) {
      alert("Please choose an answer first! 💗");
      return;
    }

    // send the answer with the aesthetic it was written for, e.g. "Tweed blazer (darkacademia)"
    quizAnswers[current] = selected.dataset.style
      ? `${selected.textContent.trim()} (${selected.dataset.style})`
      : selected.textContent.trim();

    current++;
    showQuestion();

  } else {
    showResult();
  }
}


function previousQuestion() {

  if (current > 0) {
    current--;
    showQuestion();
  }
}

async function showResult() {

  const description =
    document.getElementById("styleDescription").value.trim();

  // Save the final written answer
  quizAnswers[current] =
    description || "No personal description provided";

  // Show loading screen
  document.getElementById("intro").style.display = "none";
  document.getElementById("quizQuestions").style.display = "none";
  document.getElementById("result").style.display = "block";

  document.getElementById("styleName").textContent =
    "✨ AI is analysing your style...";

  document.getElementById("styleDescriptionResult").textContent =
    "Looking at your outfit choices, colours, fit and fashion preferences.";

  document.getElementById("styleCards").innerHTML = "";

  document.getElementById("userWords").textContent =
    description || "No description provided.";

  try {

    const response = await fetch("/api/analyse-style", {

      method: "POST",

      headers: {
        "Content-Type": "application/json"
      },

      body: JSON.stringify({
        age: age,
        collection: gender,
        answers: quizAnswers,
        description: description
      })

    });

    const profile = await response.json();

    if (!response.ok) {
      throw new Error(profile.error || "Style analysis failed");
    }

    // Sort styles from highest percentage to lowest
    // (only the 8 known styles, in case the AI sends anything extra)
    const sorted = Object.entries(profile)
      .filter(([style, percent]) => names[style] && Number(percent) > 0)
      .map(([style, percent]) => [style, Number(percent)])
      .sort((a, b) => b[1] - a[1]);

    if (!sorted.length) {
      throw new Error("No style scores were returned");
    }

    const first = sorted[0];
    const second = sorted[1];

    // Show a second style only if it's a real influence
    const hasSecondStyle = Boolean(second) && second[1] >= SECOND_STYLE_MIN;

    // Save the style profile for the Digital Closet and AI Stylist
    localStorage.setItem("userStyle", first[0]);
    localStorage.setItem("userStylePercent", first[1]);
    localStorage.setItem("userStyleDescription", description);

    if (hasSecondStyle) {
      localStorage.setItem("userSecondStyle", second[0]);
      localStorage.setItem("userSecondStylePercent", second[1]);
    } else {
      localStorage.removeItem("userSecondStyle");
      localStorage.setItem("userSecondStylePercent", "0");
    }

    // Display the style result
    if (hasSecondStyle) {
      document.getElementById("styleName").textContent =
        `${names[first[0]]} × ${names[second[0]]}`;

      document.getElementById("styleDescriptionResult").textContent =
        `${descriptions[first[0]]} Your AI analysis also found an influence of ${names[second[0]]}.`;
    } else {
      document.getElementById("styleName").textContent = names[first[0]];

      document.getElementById("styleDescriptionResult").textContent =
        descriptions[first[0]];
    }

    // Percentage cards
    const cards = document.getElementById("styleCards");
    cards.innerHTML = "";

    // show the top 3 styles at most
    sorted.slice(0, 3).forEach(([style, percent]) => {
      const card = document.createElement("div");
      card.className = "style-card";

      const number = document.createElement("strong");
      number.textContent = percent + "%";

      card.append(number, document.createElement("br"), names[style]);
      cards.appendChild(card);
    });

  } catch (error) {

    console.error("Style Quiz AI Error:", error);

    document.getElementById("styleName").textContent =
      "Oops!";

    document.getElementById("styleDescriptionResult").textContent =
      "The AI couldn't analyse your style. Please try the quiz again.";

  }

}


function restartQuiz() {

  current = 0;
  age = "";
  gender = "";
  quizAnswers = [];

  Object.keys(scores).forEach(style => {
    scores[style] = 0;
  });

  document.querySelectorAll(".answer")
    .forEach(a => a.classList.remove("selected"));

  document.getElementById("styleDescription").value = "";
  document.getElementById("styleCards").innerHTML = "";

  document.getElementById("result").style.display = "none";
  document.getElementById("intro").style.display = "block";
  document.getElementById("quizQuestions").style.display = "none";

  document.getElementById("progress").style.width = "0%";
}
