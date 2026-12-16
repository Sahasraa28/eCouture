import express from "express";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();

app.use(express.json({ limit: "10mb" }));
app.use(express.static("."));

/* Old page names now open the EcoScanner page */
app.get(["/ecotag.html", "/carelabel.html"], (req, res) => {
  res.redirect(301, "/ecoscanner.html");
});

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY
});

async function generateWithRetry(request) {
  return await ai.models.generateContent(request);
}

app.post("/api/style-me", async (req, res) => {             

  try {

    const {
      mainStyle,
      secondStyle,
      mainPercent,
      secondPercent,
      occasion,
      wardrobe
    } = req.body;

    const wardrobeText = wardrobe
      .map(item =>
        `${item.name} (${item.category}) - ${item.condition}`
      )
      .join("\n");

    const prompt = `
You are the eCouture AI Personal Stylist.

The user's personal fashion style has been determined by the eCouture Style Quiz.

Their style profile is:
Primary style: ${mainStyle} (${mainPercent}%)
Secondary style: ${secondStyle} (${secondPercent}%)

The user's Style Quiz profile MUST be the main influence when creating the outfit.

Prioritise clothing and styling choices that match the primary style.
Use the secondary style as an additional influence where appropriate.

The user is dressing for:
${occasion}

Their Digital Wardrobe contains:
${wardrobeText}

Create ONE personalised outfit using ONLY items that exist in the user's wardrobe.

The outfit should match:
1. The user's Style Quiz profile.
2. The selected occasion.
3. The condition of the clothes available in their Digital Wardrobe.
Do not recommend buying new clothing.

Consider the condition of each clothing item and avoid items that need repair if suitable alternatives exist.

Explain briefly why the outfit matches the user's style profile and occasion.

Give one styling tip.

Finish with a short sustainability message encouraging the user to reuse clothes they already own.

Keep the response short, friendly and suitable for a fashion website.

Do not use Markdown formatting.
Do not use hashtags, asterisks, bullet symbols or backslashes.
Do not introduce yourself.
Do not say "As your eCouture AI Personal Stylist".

Use this simple structure:

OUTFIT
State the selected clothing items.

WHY IT WORKS
Briefly explain how the outfit matches the user's Style Quiz profile and occasion.

STYLING TIP
Give one short styling suggestion using only items available in the wardrobe.

SUSTAINABILITY
Give one short sentence about reusing clothes they already own.

Keep the entire response concise and clean.
`;

    const response = await generateWithRetry({
      model: "gemini-3.5-flash-lite",
      contents: prompt
    });

    let cleanResponse = response.text
  .replace(/#{1,6}\s*/g, "")   // removes #, ##, ###
  .replace(/\*\*/g, "")        // removes **
  .replace(/\*/g, "")          // removes *
  .replace(/\\/g, "")          // removes \
  .trim();

res.json({
  recommendation: cleanResponse
});

  } catch (error) {

    console.error("========== GEMINI ERROR ==========");
    console.error(error);
    console.error("==================================");

    res.status(500).json({
      error: error.message || "The AI stylist could not create an outfit."
    });

  }

});

/* =========================
   AI STYLE QUIZ ANALYSER
========================= */

app.post("/api/analyse-style", async (req, res) => {

  /* Every aesthetic the quiz can give, with a short description for the AI */
  const aesthetics = {
    y2k: "Y2K: playful 2000s fashion, low-rise denim, baby tees, bright colours, metallics and fun accessories",
    coquette: "Coquette: soft and romantic, bows, lace, pastel pinks, pearls and ballet flats",
    grunge: "Grunge: moody and undone, flannel, ripped denim, band tees, combat boots and dark colours",
    streetwear: "Streetwear: oversized hoodies, cargos, sneakers, caps and bold layering",
    oldmoney: "Old Money: quiet luxury, tailoring, knitwear, loafers, camel, navy and cream",
    cottagecore: "Cottagecore: countryside and dreamy, florals, linen, cardigans and soft earthy colours",
    darkacademia: "Dark Academia: bookish and moody, tweed, turtlenecks, plaid, brown and burgundy",
    boho: "Boho: free-spirited, flowy fabrics, earthy tones, prints and layered jewellery",
    minimalist: "Minimalist: simple pieces, clean lines and neutral colours",
    preppy: "Preppy: neat and classic, polos, knit vests, varsity jackets, pleated skirts and chinos",
    sporty: "Sporty: athleisure, tracksuits, leggings, trainers and comfortable active pieces"
  };

  /* Styles that suit younger children */
  const childStyles = [
    "y2k", "streetwear", "cottagecore", "boho",
    "minimalist", "preppy", "sporty"
  ];

  try {

    const {
      age,
      collection,
      answers,
      description
    } = req.body;

    const allowed = age === "child"
      ? childStyles
      : Object.keys(aesthetics);

    const answersText = (Array.isArray(answers) ? answers : [])
      .map((answer, index) =>
        `Answer ${index + 1}: ${String(answer ?? "").slice(0, 200)}`
      )
      .join("\n");

    const prompt = `
You are the eCouture AI Style Analyst.

Analyse the user's fashion quiz and decide which fashion aesthetics
fit them best.

The ONLY aesthetics you may use are:

${allowed.map(key => `${key} = ${aesthetics[key]}`).join("\n")}

USER INFORMATION:

Age group:
${age || "Not given"}

Preferred collection:
${collection || "Not given"}

QUIZ ANSWERS
(the aesthetic each answer was written for is shown in brackets as a hint):

${answersText}

USER'S OWN STYLE DESCRIPTION:

${description || "No description provided."}

Look at the answers as a whole: outfits, accessories, fit, jacket,
colours, priorities and their own description. If their description
clearly names or describes an aesthetic, give it extra weight.

Choose ONE clear main aesthetic. Do not spread the scores evenly.
Give a percentage to AT MOST 3 aesthetics and 0 to all the others.
The percentages MUST add up to exactly 100.

Return ONLY valid JSON with exactly these keys:

${JSON.stringify(Object.fromEntries(allowed.map(key => [key, 0])), null, 2)}

Do not include markdown.
Do not include an explanation.
`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash-lite",
      contents: prompt,
      config: {
        responseMimeType: "application/json"   // asks Gemini for pure JSON
      }
    });

    let text = response.text
      .replace(/```json/gi, "")
      .replace(/```/g, "")
      .trim();

    // keep only the { ... } part, in case Gemini adds words around it
    text = text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1);

    const parsed = JSON.parse(text);

    // read the scores even if Gemini writes "Old Money" or "Dark_Academia"
    const found = {};
    for (const [key, value] of Object.entries(parsed)) {
      found[key.toLowerCase().replace(/[^a-z0-9]/g, "")] = Number(value) || 0;
    }

    // keep the top 3 allowed aesthetics only
    const top = allowed
      .map(style => [style, Math.max(0, found[style] || 0)])
      .filter(([, score]) => score > 0)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3);

    if (!top.length) {
      throw new Error("Gemini returned no style scores.");
    }

    // make sure the (up to 3) percentages add up to exactly 100
    const total = top.reduce((sum, [, score]) => sum + score, 0);
    const scores = Object.fromEntries(Object.keys(aesthetics).map(style => [style, 0]));

    let sum = 0;
    for (const [style, score] of top) {
      scores[style] = Math.round((score / total) * 100);
      sum += scores[style];
    }
    scores[top[0][0]] += 100 - sum;

    res.json(scores);

  } catch (error) {

    console.error("========== STYLE ANALYSIS ERROR ==========");
    console.error(error);
    console.error("==========================================");

    // Gemini's free plan has a limit on how many requests you can send
    const busy =
      error?.status === 429 ||
      /RESOURCE_EXHAUSTED|quota|rate limit/i.test(String(error?.message));

    res.status(busy ? 429 : 500).json({
      error: busy
        ? "The AI is busy right now. Please try again in a minute."
        : "The AI could not analyse your style."
    });

  }

});

const PORT = process.env.PORT || 3000;

/* =========================
   AI IMPACT ANALYSIS
========================= */

app.post("/api/impact-analysis", async (req, res) => {

  try {

    const {
      period,
      amount
    } = req.body;

    const prompt = `
You are the eCouture AI Sustainability Analyst.

The eCouture Impact Monitor is showing an estimated
${amount} tonnes of global textile waste for ${period}.

Explain what this amount means in a simple and engaging way
for someone visiting a sustainable fashion website.

Connect the explanation to eCouture's goal of encouraging
people to reuse, restyle and repair clothes they already own
instead of constantly buying new clothing.

IMPORTANT:
Do not invent any new statistics.
Do not change the waste figure provided.
Do not recommend buying products.
Keep the response to 2 or 3 short sentences.
Use plain text only.
Do not use Markdown, hashtags, bullet points or asterisks.
`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash-lite",
      contents: prompt
    });

    let cleanResponse = response.text
      .replace(/#{1,6}\s*/g, "")
      .replace(/\*\*/g, "")
      .replace(/\*/g, "")
      .replace(/\\/g, "")
      .trim();

    res.json({
      analysis: cleanResponse
    });

  } catch (error) {

    console.error("========== IMPACT ANALYSIS ERROR ==========");
    console.error(error);
    console.error("==========================================");

    res.status(500).json({
      error: "The AI could not analyse the environmental impact."
    });

  }

});

/* =========================
   AI TAILOR
========================= */

app.post("/api/garment-doctor", async (req, res) => {

  try {

    const {
      image,
      name,
      category,
      condition,
    } = req.body;

    if (!image) {
      return res.status(400).json({
        error: "No garment image was provided."
      });
    }


    /* =========================
       READ IMAGE DATA
    ========================= */

    const match = image.match(
      /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/
    );

    if (!match) {
      return res.status(400).json({
        error: "The garment image format is not supported."
      });
    }

    const mimeType = match[1];
    const imageData = match[2];


    /* =========================
       AI INSTRUCTIONS
    ========================= */

    const prompt = `
You are the eCouture AI Tailor.

Carefully examine the garment photograph for visible
damage, including holes, tears, stains, fading,
discolouration and worn fabric.

GARMENT INFORMATION:
Name: ${name || "Unknown"}
Category: ${category || "Unknown"}
User-reported condition: ${condition || "Not provided"}

IMPORTANT INSTRUCTIONS:

1. Examine the entire garment image carefully,
including small details and damaged areas.

2. Pay special attention to unusual patches,
holes, tears, stains and colour differences.

3. Use the image as your main visual evidence.

4. Consider the user's reported condition as
additional information.

5. If the user reports a hole or stain but it
cannot be clearly confirmed in the image,
acknowledge the reported issue and explain
the visual uncertainty.

6. Never automatically describe the garment
as being in good condition.

7. Do not invent damage that is not visible
or reported by the user.

8. If damage is visible or reported, suggest
repairing or upcycling before discarding.

Return ONLY valid JSON:

{
  "garment": "",
  "colour": "",
  "condition": "",
  "observation": "",
  "verdict": ""
}

The verdict must be one of:
"KEEP & REWEAR"
"REPAIR & REWEAR"
"UPCYCLE & REWEAR"

No Markdown or additional text.
`;


    /* =========================
       SEND IMAGE TO GEMINI
    ========================= */

    const response = await ai.models.generateContent({

      model: "gemini-3.5-flash-lite",

      contents: [
        {
          role: "user",

          parts: [

            {
              text: prompt
            },

            {
              inlineData: {
                mimeType: mimeType,
                data: imageData
              }
            }

          ]
        }
      ]

    });


    /* =========================
       CLEAN AI RESPONSE
    ========================= */

    let text = response.text
      .replace(/```json/g, "")
      .replace(/```/g, "")
      .trim();

    const analysis = JSON.parse(text);

    res.json(analysis);


  } catch (error) {

    console.error(
      "========== AI TAILOR ERROR =========="
    );

    console.error(error);

    console.error(
      "=========================================="
    );

    res.status(500).json({
      error:
        "The AI Tailor could not analyse this garment."
    });

  }

});

/* =========================
   AI TAILOR ACTIONS
========================= */

app.post("/api/ai-tailor", async (req, res) => {

  try {

    const {
      action,
      image,
      name,
      category,
      condition,
      mainStyle,
      secondStyle
    } = req.body;


    if (!image || !action) {

      return res.status(400).json({
        error: "Garment information is missing."
      });

    }


    /* =========================
       READ IMAGE
    ========================= */

    const match = image.match(
      /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/
    );

    if (!match) {

      return res.status(400).json({
        error: "The garment image format is not supported."
      });

    }


    const mimeType = match[1];
    const imageData = match[2];


    /* =========================
       ACTION INSTRUCTIONS
    ========================= */

    let task = "";


    if (action === "repair") {

      task = `
Examine the visible garment and suggest a realistic
way the user could repair or refresh it.

If there is visible damage, explain how that specific
issue could be repaired.

If no obvious damage is visible, do NOT invent damage.
Instead explain that repair may not currently be
necessary and suggest one simple maintenance or
refresh idea.

Give 3 short practical steps.
`;

    }


    else if (action === "restyle") {

      task = `
Create a new outfit using this garment.

The user's main personal style is:
${mainStyle || "Not available"}

Their secondary style is:
${secondStyle || "Not available"}

Make the outfit reflect their personal style.

Suggest:
- what to pair with this garment
- suitable shoes
- one accessory or finishing detail

Do not recommend purchasing specific brands.
Keep the suggestion practical and concise.
`;

    }


    else if (action === "upcycle") {

      task = `
Create ONE creative but realistic upcycling idea
for this exact garment.

The user's main personal style is:
${mainStyle || "Not available"}

Their secondary style is:
${secondStyle || "Not available"}

The transformation should suit their style while
keeping as much of the original garment as possible.

Explain:
1. The transformation idea.
2. What should physically be changed.
3. What the finished garment would look like.

Do not suggest throwing the garment away.
`;

    }


    else {

      return res.status(400).json({
        error: "Unknown AI Tailor action."
      });

    }


    /* =========================
       FULL PROMPT
    ========================= */

    const prompt = `
You are the eCouture AI Tailor.

You help people extend the life of clothes they
already own rather than encouraging unnecessary
fashion purchases.

GARMENT INFORMATION

Name: ${name || "Unknown"}
Category: ${category || "Unknown"}
User-listed condition: ${condition || "Unknown"}

Use the supplied garment IMAGE as your main visual
reference.

${task}

IMPORTANT:

Only make visual claims that can reasonably be
supported by the photograph.

Do not invent stains, holes, tears or other damage
that cannot clearly be seen.

Keep the response short, engaging and suitable for
display inside a fashion website.

Use plain text only.
Do not use Markdown.
Do not use hashtags.
Do not use asterisks.
`;


    /* =========================
       ASK GEMINI
    ========================= */

    const response = await ai.models.generateContent({

      model: "gemini-3.5-flash-lite",

      contents: [
        {
          role: "user",

          parts: [

            {
              text: prompt
            },

            {
              inlineData: {
                mimeType: mimeType,
                data: imageData
              }
            }

          ]

        }
      ]

    });


    let cleanResponse = response.text
      .replace(/#{1,6}\s*/g, "")
      .replace(/\*\*/g, "")
      .replace(/\*/g, "")
      .replace(/\\/g, "")
      .trim();


    res.json({
      recommendation: cleanResponse
    });


  } catch (error) {

    console.error(
      "========== AI TAILOR ERROR =========="
    );

    console.error(error);

    console.error(
      "====================================="
    );


    res.status(500).json({
      error:
        "The AI Tailor could not create a suggestion."
    });

  }

});

/* =========================================
   ECOSTREAK — AI OUTFIT MATCHING
========================================= */

app.post("/api/ecostreak-analyse", async (req, res) => {
  try {
    const { image, wardrobe } = req.body;

    if (!image || !Array.isArray(wardrobe)) {
      return res.status(400).json({
        error: "Outfit photo or wardrobe is missing."
      });
    }

    const match = image.match(
      /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/
    );

    if (!match) {
      return res.status(400).json({
        error: "Unsupported outfit image."
      });
    }

    const wardrobeList = wardrobe.map(item => ({
      id: String(item.id),
      name: String(item.name),
      category: String(item.category)
    }));

    const prompt = `
You are the E-Couture EcoStreak AI Vision Assistant.

Examine the uploaded outfit photograph and identify
the clothing items that are clearly visible.

The user's Digital Closet inventory is:
${JSON.stringify(wardrobeList)}

Suggest possible matches ONLY from that inventory.

The inventory contains item names and categories, not
reference photographs. Therefore, matches are tentative,
not visually verified garment identities.

Do not invent clothing items or IDs.
Do not claim that a match is certain.
If there is insufficient evidence, return no matches.

Return ONLY valid JSON:
{
  "description": "Short description of visible outfit",
  "matches": [
    {
      "id": "exact inventory ID",
      "reason": "Why this may be a match"
    }
  ],
  "tip": "One short idea for rewearing this outfit"
}

Use a maximum of 5 matches.
No markdown or extra explanation.
`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash-lite",
      contents: [{
        role: "user",
        parts: [
          { text: prompt },
          {
            inlineData: {
              mimeType: match[1],
              data: match[2]
            }
          }
        ]
      }]
    });

    const raw = response.text
      .replace(/```json/gi, "")
      .replace(/```/g, "")
      .trim();

    const result = JSON.parse(raw);
    const allowed = new Set(wardrobeList.map(i => i.id));

    const matches = Array.isArray(result.matches)
      ? result.matches.filter(
          item => allowed.has(String(item.id))
        ).map(item => ({
          id: String(item.id),
          reason: String(item.reason || "Possible match")
        }))
      : [];

    res.json({
      description: String(result.description || ""),
      matches,
      tip: String(result.tip || "")
    });

  } catch (error) {
    console.error("ECOSTREAK AI ERROR:", error);

    res.status(500).json({
      error: "EcoStreak AI could not analyse the outfit."
    });
  }
});

/* =========================================
   ECOTAG — AI CARE LABEL READER
========================================= */

/* EcoTag: sustainability rating, plus value for money when a price tag was added.
   Cost per wear is worked out here, not by the AI, so the maths is always right. */
function ecoTagValue(result, hasPrice, text) {
  const wears = Math.round(Number(result.expectedWears));
  const expectedWears = Number.isFinite(wears) && wears > 0 ? Math.max(5, Math.min(500, wears)) : 0;

  const price = Number(result.price);
  const priceFound = hasPrice && result.priceFound === true && Number.isFinite(price) && price > 0;
  const currency = text(result.currency).toUpperCase().replace(/[^A-Z]/g, "").slice(0, 3) || "AED";

  return {
    sustainability: ["good", "okay", "poor"].includes(result.sustainability)
      ? result.sustainability
      : "okay",
    sustainabilityReason: text(result.sustainabilityReason),
    garmentType: text(result.garmentType).slice(0, 40),
    expectedWears,
    priceChecked: hasPrice,
    priceFound,
    price: priceFound ? Math.round(price * 100) / 100 : 0,
    currency: priceFound ? currency : "",
    priceMessage: hasPrice && !priceFound ? text(result.priceMessage) : "",
    costPerWear: priceFound && expectedWears
      ? Math.round((price / expectedWears) * 100) / 100
      : 0,
    valueVerdict: priceFound && ["worth", "fair", "not-worth"].includes(result.valueVerdict)
      ? result.valueVerdict
      : "",
    valueReason: priceFound ? text(result.valueReason) : "",
    buyBetterTip: text(result.buyBetterTip)
  };
}

app.post("/api/ecotag-analyse", async (req, res) => {
  try {
    const { image, priceImage } = req.body;

    if (!image) {
      return res.status(400).json({
        error: "No care label photo was provided."
      });
    }

    const match = String(image).match(
      /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/
    );

    if (!match) {
      return res.status(400).json({
        error: "The care label image format is not supported."
      });
    }

    /* the price tag photo is optional */
    const priceMatch = priceImage
      ? String(priceImage).match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/)
      : null;

    if (priceImage && !priceMatch) {
      return res.status(400).json({
        error: "The price tag image format is not supported."
      });
    }

    const hasPrice = Boolean(priceMatch);

    const prompt = `
You are E-Couture EcoTag, an assistant that reads clothing care labels
and helps people judge whether a piece of clothing is sustainable and worth its price.

PHOTO 1 is a clothing care label. Read:
1. The fabric composition (materials and percentages).
2. The care symbols and any written care instructions.
${hasPrice
  ? "PHOTO 2 is the price tag of the same piece. Read the price and its currency from it."
  : "There is no price tag photo, so set every price field to its empty value."}

HOW TO READ THE STANDARD CARE SYMBOLS:

Washtub = washing.
Dots inside show the maximum temperature: 1 dot = 30°C, 2 dots = 40°C,
3 dots = 50°C, 4 dots = 60°C. A number inside means that temperature.
A hand in the tub means hand wash only. A cross through it means do not wash.
One line under the tub means a gentle cycle, two lines means very gentle.

Square with a circle inside = tumble drying.
1 dot = low heat, 2 dots = normal heat. A cross through it means do not tumble dry.
A square with no circle (with lines inside) means line dry or dry flat.

Triangle = bleach.
An empty triangle means any bleach is fine. Two diagonal lines inside means
non-chlorine bleach only. A cross through it means do not bleach.

Iron = ironing.
1 dot = low heat, 2 dots = medium heat, 3 dots = high heat.
A cross through it means do not iron.

Circle = professional dry cleaning.
A letter inside (P, F or A) means it can be dry cleaned.
A cross through it means do not dry clean.

RULES:
- Only report what you can actually see on the label. Do not guess.
- If a symbol is unclear, say that it is unclear instead of guessing.
- If an instruction is not on the label, use an empty string for that field.
- If the photo is not a care label, or it is too blurry to read, set "readable"
  to false and use "message" to explain how to take a better photo.
- Write in simple, friendly English. Each care field is one short sentence.
- Give 3 tips that suit this specific fabric and help the garment last longer.
- recyclability must be one of:
  "easy"  = a single natural fibre, such as 100% cotton, wool or linen
  "mixed" = a blend of two fibres, or a single synthetic such as 100% polyester
  "hard"  = contains elastane, spandex or Lycra, or three or more fibres
- Give 2 realistic upcycling ideas for this fabric.
- Do not recommend buying anything.
- Do not use Markdown.

SUSTAINABILITY AND VALUE:
- "sustainability" judges the fabric only, and must be one of:
  "good" = mostly natural, recycled or long-lasting fibres such as organic cotton,
           linen, hemp, wool, recycled polyester, Tencel or lyocell
  "okay" = regular cotton, viscose, or a blend that is half natural
  "poor" = mostly virgin polyester, nylon, acrylic, or any fabric with elastane
- "sustainabilityReason" is one or two sentences explaining that rating in simple words.
- "expectedWears" is a realistic whole number of times this piece can be worn
  before it wears out, if it is cared for as the label says. Base it on the fabric
  and on what kind of garment it looks like (for example a thin polyester top
  about 30, a cotton T-shirt about 50, denim jeans about 150, a wool coat about 300).
- "garmentType" is what kind of piece this probably is (for example "T-shirt"),
  or an empty string if you cannot tell.
- Price fields:
  "priceFound" is true only if you can clearly read a price on PHOTO 2.
  "price" is the number only, for example 120. Use 0 if no price was found.
  "currency" is the official 3-letter ISO currency code, for example "AED" for
  UAE dirham, "USD" for US dollar, "THB" for Thai baht, "INR" for Indian rupee,
  "BHD" for Bahraini dinar or "GBP" for British pound. Never shorten a currency
  name into your own code. If the tag shows a price with no currency, use "AED".
  If there is a price tag photo but no readable price, set "priceFound" to false
  and use "priceMessage" to say how to take a better photo.
- "valueVerdict" is only for when a price was found, and must be one of:
  "worth"     = good value: it should last many wears for its price, and the fabric is decent
  "fair"      = acceptable value, but there are better options
  "not-worth" = poor value: it will wear out quickly for what it costs, or the fabric is poor
  Use an empty string if no price was found.
- "valueReason" is one or two sentences explaining the value verdict, based on how
  many wears the piece should last for its price. Do not write any cost-per-wear
  number, because the page works that out and shows it. Use an empty string if no
  price was found.
- You do not know real shop prices, so judge value from the fabric quality and how
  long the piece should last, not by comparing it with other brands.
- "buyBetterTip" is one short sentence on what to look for next time to buy
  something more sustainable, based on this fabric.

Return ONLY valid JSON in exactly this format:
{
  "readable": true,
  "message": "",
  "fabrics": [{ "material": "Cotton", "percent": 100 }],
  "fabricSummary": "One or two sentences about what this fabric is like to wear and care for.",
  "care": {
    "washing": "",
    "drying": "",
    "ironing": "",
    "bleach": "",
    "dryCleaning": ""
  },
  "tips": ["", "", ""],
  "endOfLife": {
    "recyclability": "easy",
    "explanation": "One or two sentences about recycling this fabric.",
    "upcycleIdeas": ["", ""]
  },
  "sustainability": "okay",
  "sustainabilityReason": "",
  "garmentType": "",
  "expectedWears": 50,
  "priceFound": false,
  "price": 0,
  "currency": "",
  "priceMessage": "",
  "valueVerdict": "",
  "valueReason": "",
  "buyBetterTip": ""
}
`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash-lite",
      contents: [{
        role: "user",
        parts: [
          { text: prompt },
          { text: "PHOTO 1: care label" },
          {
            inlineData: {
              mimeType: match[1],
              data: match[2]
            }
          },
          ...(hasPrice
            ? [
                { text: "PHOTO 2: price tag" },
                { inlineData: { mimeType: priceMatch[1], data: priceMatch[2] } }
              ]
            : [])
        ]
      }],
      config: {
        responseMimeType: "application/json"   // asks Gemini for pure JSON
      }
    });

    const raw = response.text
      .replace(/```json/gi, "")
      .replace(/```/g, "")
      .trim();

    const result = JSON.parse(raw);

    /* Keep only the fields the page expects, in safe sizes */
    const text = value =>
      typeof value === "string" ? value.trim().slice(0, 400) : "";

    const list = value =>
      Array.isArray(value)
        ? value.map(text).filter(Boolean).slice(0, 5)
        : [];

    const care = result.care && typeof result.care === "object" ? result.care : {};
    const end = result.endOfLife && typeof result.endOfLife === "object" ? result.endOfLife : {};

    const fabrics = (Array.isArray(result.fabrics) ? result.fabrics : [])
      .slice(0, 6)
      .map(fabric => ({
        material: text(fabric && fabric.material),
        percent: Math.max(0, Math.min(100, Math.round(Number(fabric && fabric.percent)) || 0))
      }))
      .filter(fabric => fabric.material);

    res.json({
      readable: result.readable !== false,
      message: text(result.message),
      fabrics,
      fabricSummary: text(result.fabricSummary),
      care: {
        washing: text(care.washing),
        drying: text(care.drying),
        ironing: text(care.ironing),
        bleach: text(care.bleach),
        dryCleaning: text(care.dryCleaning)
      },
      tips: list(result.tips),
      endOfLife: {
        recyclability: ["easy", "mixed", "hard"].includes(end.recyclability)
          ? end.recyclability
          : "mixed",
        explanation: text(end.explanation),
        upcycleIdeas: list(end.upcycleIdeas)
      },
      value: ecoTagValue(result, hasPrice, text)
    });

  } catch (error) {
    console.error("========== ECOTAG ERROR ==========");
    console.error(error);
    console.error("==================================");

    res.status(500).json({
      error: "EcoTag could not read this care label."
    });
  }
});

/* =========================================
   ECOCHECK — "DO I NEED THIS?" SCANNER
========================================= */

app.post("/api/ecocheck-analyse", async (req, res) => {
  try {
    const { image, wardrobe } = req.body;

    if (!image) {
      return res.status(400).json({
        error: "No photo was provided."
      });
    }

    const match = String(image).match(
      /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/
    );

    if (!match) {
      return res.status(400).json({
        error: "The image format is not supported."
      });
    }

    const wardrobeList = (Array.isArray(wardrobe) ? wardrobe : [])
      .slice(0, 200)
      .map(item => ({
        id: String(item.id),
        name: String(item.name || "").slice(0, 80),
        category: String(item.category || "").slice(0, 40),
        condition: String(item.condition || "").slice(0, 80)
      }));

    const prompt = `
You are E-Couture EcoCheck, a friendly assistant that helps people
avoid buying clothes they don't really need.

The user is thinking about BUYING the clothing item in the photo.
The photo may be taken in a shop or be a screenshot from a shopping website.

The user's Digital Closet inventory is:
${JSON.stringify(wardrobeList)}

The inventory has item names, categories and conditions, not photos,
so any match is a suggestion, not a certainty.

YOUR TASK:
1. Identify the item in the photo in a few words
   (for example "Black cropped denim jacket").
2. Find up to 3 items in the inventory that do the same job or give a
   similar look. Only use IDs that exist in the inventory.
3. RECREATE IT WITH WHAT THEY OWN, so they can get the look without buying:
   a) "looks": up to 2 ways to recreate the look of the new item by
      combining or styling pieces from the inventory. Name the inventory
      pieces in each one and say how to wear them (for example tucked in,
      layered, belted, sleeves rolled). Never include the new item.
   b) "diy": one simple do-it-yourself idea to turn something they own into
      something similar to the new item.
      "from" is the piece to start with: an inventory item if one fits,
      otherwise a common piece most people have, such as "an old T-shirt".
      "steps" are 2 to 4 short steps using simple methods anyone can do at
      home: cutting, knotting, tying, folding, cuffing, simple hand sewing,
      fabric paint or patches. Nothing that needs special machines.
      "difficulty" is "easy" or "medium".
      If nothing sensible can be made from clothes, set "from" to an empty
      string and "steps" to an empty list.
4. Choose a verdict:
   "similar" = the user already owns something that does the same job
   "think"   = they own something partly similar, or it's hard to tell
   "gap"     = nothing in their closet does this job
   If the inventory is empty, the verdict must be "think", and
   "similar" and "looks" must be empty lists (the DIY idea still applies).
5. Write a summary of one or two sentences explaining the verdict.
6. Give 3 short questions or tips to think about before buying, for example
   whether they will wear it at least 30 times, whether it goes with
   what they own, or whether they could find it second-hand.

RULES:
- If the photo does not show a clothing item, shoes or an accessory, or it is
  too unclear to tell, set "readable" to false and explain in "message".
- Be friendly and never make the user feel guilty.
- Do not recommend specific shops or brands.
- Do not use Markdown.

Return ONLY valid JSON in exactly this format:
{
  "readable": true,
  "message": "",
  "item": "",
  "verdict": "think",
  "summary": "",
  "similar": [
    { "id": "exact inventory ID", "reason": "Why it is similar" }
  ],
  "looks": ["", ""],
  "diy": { "from": "", "steps": ["", "", ""], "difficulty": "easy" },
  "tips": ["", "", ""]
}
`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash-lite",
      contents: [{
        role: "user",
        parts: [
          { text: prompt },
          {
            inlineData: {
              mimeType: match[1],
              data: match[2]
            }
          }
        ]
      }],
      config: {
        responseMimeType: "application/json"   // asks Gemini for pure JSON
      }
    });

    const raw = response.text
      .replace(/```json/gi, "")
      .replace(/```/g, "")
      .trim();

    const result = JSON.parse(raw);

    /* Keep only the fields the page expects, in safe sizes */
    const text = value =>
      typeof value === "string" ? value.trim().slice(0, 400) : "";

    const list = (value, max) =>
      Array.isArray(value)
        ? value.map(text).filter(Boolean).slice(0, max)
        : [];

    const allowed = new Set(wardrobeList.map(item => item.id));
    const emptyCloset = wardrobeList.length === 0;

    const similar = emptyCloset ? [] : (Array.isArray(result.similar) ? result.similar : [])
      .filter(item => item && allowed.has(String(item.id)))
      .slice(0, 3)
      .map(item => ({
        id: String(item.id),
        reason: text(item.reason)
      }));

    let verdict = ["similar", "think", "gap"].includes(result.verdict)
      ? result.verdict
      : "think";

    if (emptyCloset) verdict = "think";

    res.json({
      readable: result.readable !== false,
      message: text(result.message),
      item: text(result.item).slice(0, 80),
      verdict,
      summary: text(result.summary),
      similar,
      recreate: {
        looks: emptyCloset ? [] : list(result.looks, 2),
        diy: {
          from: text(result.diy && result.diy.from).slice(0, 80),
          steps: list(result.diy && result.diy.steps, 4),
          difficulty: result.diy && result.diy.difficulty === "medium" ? "medium" : "easy"
        }
      },
      tips: list(result.tips, 3)
    });

  } catch (error) {
    console.error("========== ECOCHECK ERROR ==========");
    console.error(error);
    console.error("====================================");

    res.status(500).json({
      error: "EcoCheck could not check this item."
    });
  }
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`eCouture is running on port ${PORT}`);
});
