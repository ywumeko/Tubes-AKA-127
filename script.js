let packagesData = [];
let placesByName = new Map();
let ratingStatsByPlaceId = new Map();
let timeChartInstance = null;
let stepsChartInstance = null;
let projectionChartInstance = null;

// 1. Algoritma Fibonacci Rekursif Naif — O(2^n)
function fibRecursive(n, counter) {
  counter.steps += 1;
  if (n <= 1) return n;
  return fibRecursive(n - 1, counter) + fibRecursive(n - 2, counter);
}

// 2. Algoritma Fibonacci Iteratif — O(n)
// Menggunakan BigInt agar saat n besar (misal n = 10.000 di mode iteratif) tidak overflow!
function fibIterative(n) {
  let steps = 0;
  if (n <= 1) return { value: BigInt(n), steps: 1 };

  let prev2 = 0n;
  let prev1 = 1n;
  for (let i = 2; i <= n; i++) {
    steps += 1;
    const next = prev1 + prev2;
    prev2 = prev1;
    prev1 = next;
  }
  return { value: prev1, steps };
}

function formatBigNumber(val) {
  const str = val.toString();
  if (str.length <= 18) return Number(str).toLocaleString("id-ID");
  return `${str.slice(0, 8)}... (${str.length} digit)`;
}

function buildRatingStats(ratingRows) {
  const temp = new Map();
  for (const r of ratingRows) {
    const id = String(r.Place_Id || "").trim();
    const val = Number(r.Place_Ratings);
    if (!id || Number.isNaN(val)) continue;
    if (!temp.has(id)) temp.set(id, { sum: 0, count: 0 });
    const entry = temp.get(id);
    entry.sum += val;
    entry.count += 1;
  }
  for (const [id, v] of temp.entries()) {
    ratingStatsByPlaceId.set(id, {
      avgRating: Number((v.sum / v.count).toFixed(2)),
      totalReviews: v.count
    });
  }
}

function getPackagePlaceMetrics(pkg) {
  const names = [
    pkg.Place_Tourism1,
    pkg.Place_Tourism2,
    pkg.Place_Tourism3,
    pkg.Place_Tourism4,
    pkg.Place_Tourism5
  ]
    .map((s) => (s || "").trim())
    .filter(Boolean);

  return names.map((name, idx) => {
    const place = placesByName.get(name.toLowerCase());
    const stats = place ? ratingStatsByPlaceId.get(String(place.Place_Id)) : null;
    const rating = place ? Number(place.Rating) || stats?.avgRating || 0 : stats?.avgRating || 0;
    const reviews = stats ? stats.totalReviews : 0;
    return {
      step: idx + 1,
      name,
      rating,
      reviews,
      price: place ? Number(place.Price) || 0 : 0
    };
  });
}

function renderPackageDetail(pkg) {
  const items = getPackagePlaceMetrics(pkg);
  const listHtml = items
    .map(
      (it) => `
        <li>
          <strong>${it.step}. ${it.name}</strong>
          <div class="dest-meta">
            Rating: ${it.rating || "-"} ⭐ • Ulasan: ${it.reviews} • Tiket: Rp${it.price.toLocaleString("id-ID")}
          </div>
        </li>`
    )
    .join("");

  document.getElementById("packageInfo").innerHTML = `
    <h3>Paket Wisata Terpilih: Paket ${pkg.Package || "-"} — Kota ${pkg.City || "-"}</h3>
    <ul class="dest-list">${listHtml || "<li>Tidak ada data destinasi</li>"}</ul>
  `;

  return items;
}

function renderLineChart(canvasId, instanceRef, labels, datasets, yLabel) {
  const ctx = document.getElementById(canvasId).getContext("2d");
  if (instanceRef) instanceRef.destroy();

  return new Chart(ctx, {
    type: "line",
    data: { labels, datasets },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: "index", intersect: false },
      plugins: {
        legend: {
          labels: { color: "#e2dde3" } // Alabaster Grey
        }
      },
      scales: {
        x: {
          ticks: { color: "#95929c" }, // Rosy Granite
          grid: { color: "rgba(149, 146, 156, 0.12)" }
        },
        y: {
          beginAtZero: true,
          ticks: { color: "#95929c" },
          grid: { color: "rgba(149, 146, 156, 0.12)" },
          title: { display: true, text: yLabel, color: "#e2dde3" }
        }
      }
    }
  });
}

function renderProjectionChart(items) {
  const canvas = document.getElementById("projectionChart");
  if (!canvas || !items.length) return;

  const labels = items.map((d, i) => `Destinasi ${i + 1}: ${d.name}`);
  const actualRatings = items.map((d) => d.rating);

  const rawFibs = items.map((_, i) => Number(fibIterative(i + 2).value));
  const maxFib = Math.max(...rawFibs, 1);
  const scaledFibProjection = rawFibs.map((f) => Number(((f / maxFib) * 5).toFixed(2)));

  const ctx = canvas.getContext("2d");
  if (projectionChartInstance) projectionChartInstance.destroy();

  projectionChartInstance = new Chart(ctx, {
    type: "bar",
    data: {
      labels,
      datasets: [
        {
          label: "Rating Aktual Destinasi (Skala 0–5)",
          data: actualRatings,
          backgroundColor: "#95929c", // Rosy Granite
          borderRadius: 8
        },
        {
          label: "Proyeksi Fibonacci Ter-normalisasi (0–5)",
          data: scaledFibProjection,
          backgroundColor: "#9e2a3e", // Night Bordeaux terang agar kontras
          borderRadius: 8
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          labels: { color: "#e2dde3" }
        }
      },
      scales: {
        x: {
          ticks: { color: "#95929c" },
          grid: { color: "rgba(149, 146, 156, 0.12)" }
        },
        y: {
          beginAtZero: true,
          max: 5,
          ticks: { color: "#95929c" },
          grid: { color: "rgba(149, 146, 156, 0.12)" }
        }
      }
    }
  });
}

function updateModeConstraints() {
  const mode = document.getElementById("algoMode").value;
  const nInput = document.getElementById("nInput");
  const hint = document.getElementById("nLimitHint");
  const note = document.getElementById("modeNote");

  if (mode === "iterative") {
    nInput.max = 10000;
    hint.textContent = "Max 10.000";
    note.textContent =
      "Mode Hanya Iteratif O(n) aktif: Anda dapat menguji ukuran input besar hingga n = 10.000 dengan waktu eksekusi sangat cepat.";
  } else {
    nInput.max = 38;
    if (Number(nInput.value) > 38) nInput.value = 35;
    hint.textContent = "Max 38";
    note.textContent =
      "Mode Rekursif Naif O(2ⁿ) aktif: nilai n dibatasi hingga 38 agar browser tidak mengalami freeze akibat pertumbuhan eksponensial.";
  }
}

function runSimulation() {
  const idx = Number(document.getElementById("packageSelect").value);
  const mode = document.getElementById("algoMode").value;
  const maxAllowed = mode === "iterative" ? 10000 : 38;

  const rawN = Number(document.getElementById("nInput").value);
  const n = Math.max(1, Math.min(maxAllowed, Number.isNaN(rawN) ? 15 : rawN));
  document.getElementById("nInput").value = n;

  const pkg = packagesData[idx];
  const items = pkg ? renderPackageDetail(pkg) : [];
  renderProjectionChart(items);

  const runIter = mode === "both" || mode === "iterative";
  const runRec = mode === "both" || mode === "recursive";

  document.getElementById("iterCard").classList.toggle("hidden", !runIter);
  document.getElementById("recCard").classList.toggle("hidden", !runRec);

  // Eksekusi utama untuk nilai n terpilih
  if (runIter) {
    const t0 = performance.now();
    const iterRes = fibIterative(n);
    const t1 = performance.now();
    document.getElementById("iterResult").textContent = formatBigNumber(iterRes.value);
    document.getElementById("iterSteps").textContent = iterRes.steps.toLocaleString("id-ID");
    document.getElementById("iterTime").textContent = `${(t1 - t0).toFixed(4)} ms`;
  }

  if (runRec) {
    const counter = { steps: 0 };
    const t0 = performance.now();
    const recVal = fibRecursive(n, counter);
    const t1 = performance.now();
    document.getElementById("recResult").textContent = recVal.toLocaleString("id-ID");
    document.getElementById("recSteps").textContent = counter.steps.toLocaleString("id-ID");
    document.getElementById("recTime").textContent = `${(t1 - t0).toFixed(4)} ms`;
  }

  // Sampling titik uji i = 1 .. n (jika n > 50, ambil ~40 titik sampel merata)
  const stepSize = n <= 50 ? 1 : Math.ceil(n / 40);
  const samplePoints = [];
  for (let i = 1; i <= n; i += stepSize) samplePoints.push(i);
  if (samplePoints[samplePoints.length - 1] !== n) samplePoints.push(n);

  const labels = [];
  const iterTimes = [];
  const recTimes = [];
  const iterStepsArr = [];
  const recStepsArr = [];
  const rowsHtml = [];

  for (const i of samplePoints) {
    labels.push(`n=${i}`);

    let fibDisplay = "-";
    let iterStepText = "-";
    let iterTimeText = "-";
    let recStepText = "-";
    let recTimeText = "-";

    if (runIter) {
      const t0I = performance.now();
      const resI = fibIterative(i);
      const t1I = performance.now();
      const dtI = Number((t1I - t0I).toFixed(4));

      fibDisplay = formatBigNumber(resI.value);
      iterStepsArr.push(resI.steps);
      iterTimes.push(dtI);
      iterStepText = resI.steps.toLocaleString("id-ID");
      iterTimeText = `${dtI.toFixed(4)} ms`;
    }

    if (runRec) {
      const c = { steps: 0 };
      const t0R = performance.now();
      const valR = fibRecursive(i, c);
      const t1R = performance.now();
      const dtR = Number((t1R - t0R).toFixed(4));

      if (!runIter) fibDisplay = valR.toLocaleString("id-ID");
      recStepsArr.push(c.steps);
      recTimes.push(dtR);
      recStepText = c.steps.toLocaleString("id-ID");
      recTimeText = `${dtR.toFixed(4)} ms`;
    }

    rowsHtml.push(`
      <tr>
        <td>${i}</td>
        <td>${fibDisplay}</td>
        <td>${iterStepText}</td>
        <td>${iterTimeText}</td>
        <td>${recStepText}</td>
        <td>${recTimeText}</td>
      </tr>
    `);
  }

  document.getElementById("tableBody").innerHTML = rowsHtml.join("");

  // Siapkan dataset grafik
  const timeDatasets = [];
  const stepDatasets = [];

  if (runIter) {
    timeDatasets.push({
      label: "Iteratif O(n) — Waktu (ms)",
      data: iterTimes,
      borderColor: "#e2dde3", // Alabaster Grey
      backgroundColor: "rgba(226, 221, 227, 0.14)",
      tension: 0.25,
      fill: true
    });
    stepDatasets.push({
      label: "Iteratif O(n) — Jumlah Loop",
      data: iterStepsArr,
      borderColor: "#e2dde3",
      backgroundColor: "rgba(226, 221, 227, 0.14)",
      tension: 0.25,
      fill: true
    });
  }

  if (runRec) {
    timeDatasets.push({
      label: "Rekursif Naif O(2ⁿ) — Waktu (ms)",
      data: recTimes,
      borderColor: "#b8334a", // Night Bordeaux cerah
      backgroundColor: "rgba(101, 25, 38, 0.35)",
      tension: 0.25,
      fill: true
    });
    stepDatasets.push({
      label: "Rekursif Naif O(2ⁿ) — Jumlah Calls",
      data: recStepsArr,
      borderColor: "#b8334a",
      backgroundColor: "rgba(101, 25, 38, 0.35)",
      tension: 0.25,
      fill: true
    });
  }

  timeChartInstance = renderLineChart(
    "timeChart",
    timeChartInstance,
    labels,
    timeDatasets,
    "Running Time (milidetik)"
  );

  stepsChartInstance = renderLineChart(
    "stepsChart",
    stepsChartInstance,
    labels,
    stepDatasets,
    "Jumlah Langkah Operasi"
  );
}

function parseCsv(path) {
  return new Promise((resolve) => {
    Papa.parse(path, {
      download: true,
      header: true,
      skipEmptyLines: true,
      complete: (res) => resolve(res.data || []),
      error: () => resolve([])
    });
  });
}

Promise.all([
  parseCsv("./data/package_tourism.csv"),
  parseCsv("./data/tourism_with_id.csv"),
  parseCsv("./data/tourism_rating.csv")
]).then(([pkgRows, placeRows, ratingRows]) => {
  placeRows.forEach((p) => {
    if (p.Place_Name) placesByName.set(String(p.Place_Name).trim().toLowerCase(), p);
  });
  buildRatingStats(ratingRows);

  packagesData = pkgRows.filter((row) => row.Package);
  const select = document.getElementById("packageSelect");

  packagesData.forEach((row, index) => {
    const opt = document.createElement("option");
    opt.value = index;
    opt.textContent = `Paket ${row.Package} (${row.City || "Tanpa Kota"})`;
    select.appendChild(opt);
  });

  select.addEventListener("change", () => {
    if (packagesData[select.value]) {
      const items = renderPackageDetail(packagesData[select.value]);
      renderProjectionChart(items);
    }
  });

  document.getElementById("algoMode").addEventListener("change", updateModeConstraints);
  document.getElementById("runBtn").addEventListener("click", runSimulation);

  updateModeConstraints();
  runSimulation();
});