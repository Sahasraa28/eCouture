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

  // Answers depend on the style collection chosen in question 2
  const female = {
    outfitAnswers: [
      ["y2k", "Low-rise jeans, baby tee & butterfly clips"],
      ["coquette", "Lace top, skirt with bows & ballet flats"],
      ["grunge", "Flannel shirt, ripped jeans & combat boots"],
      ["streetwear", "Oversized hoodie, cargos & chunky sneakers"],
      ["oldmoney", "Cable-knit jumper, tailored trousers & loafers"],
      ["darkacademia", "Turtleneck, plaid trousers & tweed blazer"],
      ["cottagecore", "Floral dress or linen shirt with a cardigan"],
      ["sporty", "Matching tracksuit & running shoes"]
    ],

    accessoryAnswers: [
      ["y2k", "Tinted sunglasses & a mini shoulder bag"],
      ["coquette", "Hair bows & pearl earrings"],
      ["grunge", "Chunky silver rings & a chain"],
      ["streetwear", "Crossbody bag & a cap"],
      ["oldmoney", "Leather belt & a classic watch"],
      ["boho", "Layered beaded necklaces & a woven bag"],
      ["minimalist", "One simple watch, nothing else"],
      ["preppy", "Headband or a smart tote bag"]
    ],

    fitAnswers: [
      ["y2k", "Fitted top + low-rise flared bottoms"],
      ["coquette", "Soft, delicate and dainty"],
      ["grunge", "Layered, loose and a bit undone"],
      ["streetwear", "Oversized everything"],
      ["oldmoney", "Tailored and polished"],
      ["boho", "Flowy and relaxed"],
      ["minimalist", "Clean lines, nothing extra"],
      ["sporty", "Stretchy and easy to move in"]
    ],

    jacketAnswers: [
      ["y2k", "Cropped faux-fur or denim jacket"],
      ["grunge", "Worn leather jacket or flannel overshirt"],
      ["streetwear", "Puffer or oversized bomber"],
      ["oldmoney", "Camel wool coat"],
      ["darkacademia", "Tweed blazer"],
      ["cottagecore", "Chunky knitted cardigan"],
      ["preppy", "Varsity jacket"],
      ["sporty", "Zip-up track jacket"]
    ],

    colourAnswers: [
      ["y2k", "Hot pink, baby blue & silver"],
      ["coquette", "Blush pink, cream & white"],
      ["grunge", "Black, charcoal & deep red"],
      ["oldmoney", "Navy, camel, cream & white"],
      ["darkacademia", "Brown, burgundy & forest green"],
      ["cottagecore", "Sage green, butter yellow & florals"],
      ["boho", "Rust, mustard & earthy tones"],
      ["minimalist", "White, beige & grey"]
    ],

    priorityAnswers: [
      ["y2k", "Being bold and fun"],
      ["coquette", "Feeling pretty and romantic"],
      ["grunge", "Looking effortlessly cool"],
      ["streetwear", "Making a statement"],
      ["oldmoney", "Looking timeless and elegant"],
      ["minimalist", "Keeping things simple"],
      ["sporty", "Comfort and moving freely"],
      ["preppy", "Looking neat and put-together"]
    ]
  };

  const male = {
    outfitAnswers: [
      ["y2k", "Baggy jeans, graphic tee & chunky trainers"],
      ["grunge", "Flannel shirt, ripped jeans & combat boots"],
      ["streetwear", "Oversized hoodie, cargos & chunky sneakers"],
      ["oldmoney", "Cable-knit jumper, chinos & loafers"],
      ["darkacademia", "Turtleneck, wool trousers & tweed blazer"],
      ["boho", "Linen shirt, relaxed trousers & sandals"],
      ["preppy", "Polo shirt, chinos & white sneakers"],
      ["sporty", "Matching tracksuit & running shoes"]
    ],

    accessoryAnswers: [
      ["y2k", "Tinted sunglasses & a bucket hat"],
      ["grunge", "Chunky silver rings & a wallet chain"],
      ["streetwear", "Crossbody bag & a cap"],
      ["oldmoney", "Leather belt & a classic watch"],
      ["darkacademia", "Leather satchel & round glasses"],
      ["boho", "Beaded bracelets & a woven bag"],
      ["minimalist", "One simple watch, nothing else"],
      ["sporty", "Sports watch & a gym bag"]
    ],

    fitAnswers: [
      ["y2k", "Baggy bottoms + fitted tee"],
      ["grunge", "Layered, loose and a bit undone"],
      ["streetwear", "Oversized everything"],
      ["oldmoney", "Tailored and polished"],
      ["darkacademia", "Smart layers: shirt, knit & blazer"],
      ["boho", "Flowy and relaxed"],
      ["minimalist", "Clean lines, nothing extra"],
      ["sporty", "Stretchy and easy to move in"]
    ],

    jacketAnswers: [
      ["y2k", "Retro racing jacket"],
      ["grunge", "Worn leather jacket or flannel overshirt"],
      ["streetwear", "Puffer or oversized bomber"],
      ["oldmoney", "Camel wool overcoat"],
      ["darkacademia", "Tweed blazer"],
      ["cottagecore", "Chunky knitted cardigan"],
      ["preppy", "Varsity jacket"],
      ["sporty", "Zip-up track jacket"]
    ],

    colourAnswers: [
      ["y2k", "Bright blue, silver & bold graphics"],
      ["grunge", "Black, charcoal & deep red"],
      ["streetwear", "Black, grey & olive"],
      ["oldmoney", "Navy, camel, cream & white"],
      ["darkacademia", "Brown, burgundy & forest green"],
      ["cottagecore", "Sage green, cream & earthy browns"],
      ["boho", "Rust, mustard & earthy tones"],
      ["minimalist", "White, beige & grey"]
    ],

    priorityAnswers: [
      ["y2k", "Being bold and fun"],
      ["grunge", "Looking effortlessly cool"],
      ["streetwear", "Making a statement"],
      ["oldmoney", "Looking timeless and classy"],
      ["darkacademia", "Looking smart and thoughtful"],
      ["minimalist", "Keeping things simple"],
      ["sporty", "Comfort and moving freely"],
      ["preppy", "Looking neat and put-together"]
    ]
  };

  // Gender-neutral: its own outfits, accessories and priorities;
  // fit, jackets and colours are the same as the female collection
  const neutral = {
    outfitAnswers: [
      ["y2k", "Baggy jeans, baby tee & chunky trainers"],
      ["coquette", "Soft pastel knit with ribbon details & loafers"],
      ["grunge", "Flannel shirt, ripped jeans & combat boots"],
      ["streetwear", "Oversized hoodie, cargos & chunky sneakers"],
      ["oldmoney", "Cable-knit jumper, tailored trousers & loafers"],
      ["darkacademia", "Turtleneck, plaid trousers & tweed blazer"],
      ["cottagecore", "Linen shirt, cardigan & wide-leg trousers"],
      ["sporty", "Matching tracksuit & running shoes"]
    ],

    accessoryAnswers: [
      ["y2k", "Tinted sunglasses & a mini shoulder bag"],
      ["coquette", "Ribbon hair clip & pearl details"],
      ["grunge", "Chunky silver rings & a chain"],
      ["streetwear", "Crossbody bag & a cap"],
      ["oldmoney", "Leather belt & a classic watch"],
      ["boho", "Layered beaded jewellery & a woven bag"],
      ["minimalist", "One simple watch, nothing else"],
      ["preppy", "Smart tote bag or a headband"]
    ],

    fitAnswers: female.fitAnswers,

    jacketAnswers: female.jacketAnswers,

    colourAnswers: female.colourAnswers,

    priorityAnswers: [
      ["y2k", "Being bold and fun"],
      ["coquette", "Feeling soft and romantic"],
      ["grunge", "Looking effortlessly cool"],
      ["streetwear", "Making a statement"],
      ["oldmoney", "Looking timeless and elegant"],
      ["minimalist", "Keeping things simple"],
      ["sporty", "Comfort and moving freely"],
      ["preppy", "Looking neat and put-together"]
    ]
  };

  const sets = { female, male, neutral };
  const data = sets[gender] || neutral;

  Object.entries(data).forEach(([id, options]) => {
    addAnswers(id, options);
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
