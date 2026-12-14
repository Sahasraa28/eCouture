/* =========================================
   E-COUTURE IMPACT FORECAST
   Predicts the textile waste E-couture users could keep out of landfill.

   tonnes = users × waste per person × share who change habits × waste cut
========================================= */

(function () {

  const regions = {
    uae: {
      name: "the UAE",
      population: 12060000,       // FCSC, 2025
      wasteTonnes: 220000,        // Naseej, 2026
      presets: [
        { label: "1% of UAE", users: 120600 },
        { label: "10% of UAE", users: 1206000 },
        { label: "Everyone in the UAE", users: 12060000 }
      ]
    },
    world: {
      name: "the world",
      population: 8200000000,     // UN World Population Prospects 2024
      wasteTonnes: 92000000,      // UN-Habitat, 2025
      maxUsers: 1000000000,
      presets: [
        { label: "10 million", users: 10000000 },
        { label: "100 million", users: 100000000 },
        { label: "500 million", users: 500000000 }
      ]
    }
  };

  const MIN_USERS = 100;

  const $ = id => document.getElementById(id);
  const usersInput = $("usersInput");
  const adoptInput = $("adoptInput");
  const cutInput = $("cutInput");
  const growthInput = $("growthInput");

  if (!usersInput) return;   // forecast section not on this page

  let region = "uae";

  const maxUsers = () => regions[region].maxUsers || regions[region].population;

  /* The users slider moves on a log scale, so it covers 100 to millions */
  function sliderToUsers(position) {
    const low = Math.log10(MIN_USERS);
    const high = Math.log10(maxUsers());
    const users = Math.pow(10, low + (position / 1000) * (high - low));
    return roundNicely(users);
  }

  function usersToSlider(users) {
    const low = Math.log10(MIN_USERS);
    const high = Math.log10(maxUsers());
    return Math.round(((Math.log10(users) - low) / (high - low)) * 1000);
  }

  function roundNicely(n) {
    const digits = Math.pow(10, Math.max(0, Math.floor(Math.log10(n)) - 1));
    return Math.round(n / digits) * digits;
  }

  function formatPeople(n) {
    if (n >= 1e9) return (n / 1e9).toFixed(n % 1e9 ? 1 : 0) + " billion";
    if (n >= 1e6) return (n / 1e6).toFixed(n >= 1e7 ? 0 : 1).replace(/\.0$/, "") + " million";
    return n.toLocaleString("en-US");
  }

  function formatTonnes(t) {
    if (t < 10) return t.toFixed(1);
    return Math.round(t).toLocaleString("en-US");
  }

  function formatShare(share) {
    if (share < 0.01) return "less than 0.01%";
    if (share < 1) return share.toFixed(2) + "%";
    return share.toFixed(1) + "%";
  }

  /* ---------- presets for the selected region ---------- */

  function renderPresets() {
    const box = $("presets");
    box.replaceChildren();

    regions[region].presets.forEach(preset => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = preset.label;
      button.addEventListener("click", () => {
        usersInput.value = usersToSlider(preset.users);
        update(preset.users);
      });
      box.append(button);
    });
  }

  /* ---------- the forecast ---------- */

  function update(exactUsers) {
    const r = regions[region];
    const users = exactUsers || sliderToUsers(Number(usersInput.value));
    const adopt = Number(adoptInput.value) / 100;
    const cut = Number(cutInput.value) / 100;
    const growth = Number(growthInput.value) / 100;

    const kgPerPerson = (r.wasteTonnes * 1000) / r.population;

    $("usersOut").textContent = formatPeople(users);
    $("adoptOut").textContent = Math.round(adopt * 100) + "%";
    $("cutOut").textContent = Math.round(cut * 100) + "%";
    $("growthOut").textContent = Math.round(growth * 100) + "%";

    /* five years, with users growing each year (never more than the population) */
    const years = [];
    let yearUsers = users;
    for (let year = 1; year <= 5; year++) {
      const capped = Math.min(yearUsers, maxUsers());
      years.push({
        year,
        users: capped,
        tonnes: (capped * kgPerPerson * adopt * cut) / 1000
      });
      yearUsers = yearUsers * (1 + growth);
    }

    const first = years[0];
    $("tonnesYear").textContent = formatTonnes(first.tonnes);

    $("shareText").textContent =
      `That's ${formatShare((first.tonnes / r.wasteTonnes) * 100)} of ${r.name}'s yearly textile waste, ` +
      `from ${formatPeople(first.users)} users.`;

    /* bars */
    const bars = $("forecastBars");
    bars.replaceChildren();
    const biggest = Math.max(...years.map(y => y.tonnes)) || 1;

    years.forEach(y => {
      const column = document.createElement("div");
      column.className = "forecast-bar";

      const value = document.createElement("span");
      value.className = "bar-value";
      value.textContent = formatTonnes(y.tonnes) + " t";

      const track = document.createElement("div");
      track.className = "bar-track";
      const fill = document.createElement("div");
      fill.className = "bar-fill";
      fill.style.height = Math.max(3, (y.tonnes / biggest) * 100) + "%";
      track.append(fill);

      const label = document.createElement("span");
      label.className = "bar-label";
      label.textContent = "Year " + y.year;

      column.append(value, track, label);
      column.setAttribute("aria-label",
        `Year ${y.year}: ${formatPeople(y.users)} users, ${formatTonnes(y.tonnes)} tonnes`);
      bars.append(column);
    });

    const total = years.reduce((sum, y) => sum + y.tonnes, 0);
    $("totalText").textContent =
      `Over 5 years: about ${formatTonnes(total)} tonnes of textile waste kept out of landfill.`;
  }

  /* ---------- region switch ---------- */

  document.querySelectorAll("[data-region]").forEach(button => {
    button.addEventListener("click", () => {
      const users = sliderToUsers(Number(usersInput.value));
      region = button.dataset.region;

      document.querySelectorAll("[data-region]").forEach(b =>
        b.setAttribute("aria-pressed", String(b === button)));

      renderPresets();
      const keep = Math.min(Math.max(users, MIN_USERS), maxUsers());
      usersInput.value = usersToSlider(keep);
      update();
    });
  });

  [usersInput, adoptInput, cutInput, growthInput].forEach(input =>
    input.addEventListener("input", () => update()));

  /* start at 1% of UAE residents */
  renderPresets();
  usersInput.value = usersToSlider(regions.uae.presets[0].users);
  update(regions.uae.presets[0].users);

})();
