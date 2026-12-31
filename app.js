/**
 * APP.JS - HALAMAN UTAMA (PUBLIK & KATALOG)
 * Logistik KSR PMI Unit UNY
 */

let catalogState = {
  activeTab: "inventaris", // 'inventaris' atau 'bmhp'
  inventaris: [],
  batch_obat: []
};

document.addEventListener("DOMContentLoaded", async () => {
  await loadCatalogData();
  setupEventListeners();
});

// 1. Muat data katalog dari Google Sheets
async function loadCatalogData() {
  const loadingEl = document.getElementById("loading");
  const containerEl = document.getElementById("katalog-container");

  try {
    const [invData, bmhpData] = await Promise.all([
      getData("inventaris"),
      getData("batch_obat")
    ]);

    // Filter hanya inventaris yang BISA DIPINJAMKAN
    catalogState.inventaris = invData.filter(item =>
      String(item.bisa_dipinjam).toUpperCase() === "TRUE"
    );

    // Filter hanya batch obat/BMHP yang masih memiliki sisa stok (balance > 0)
    catalogState.batch_obat = bmhpData.filter(item =>
      Number(item.balance) > 0
    );

    if (loadingEl) loadingEl.classList.add("hidden");
    renderCatalog();
  } catch (error) {
    console.error("Gagal memuat katalog:", error);
    if (loadingEl) {
      loadingEl.innerHTML = `<p class="text-red-600 text-sm">Gagal memuat data dari Google Sheets. Coba muat ulang halaman.</p>`;
    }
    if (containerEl) containerEl.innerHTML = "";
  }
}

// 2. Render kartu katalog sesuai Tab aktif, Pencarian, & Filter
function renderCatalog() {
  const container = document.getElementById("katalog-container");
  const searchQuery = (document.getElementById("search-input")?.value || "").toLowerCase().trim();
  const filterKlasifikasi = document.getElementById("filter-klasifikasi")?.value || "ALL";

  if (!container) return;

  if (catalogState.activeTab === "inventaris") {
    let items = catalogState.inventaris;

    // Filter klasifikasi
    if (filterKlasifikasi !== "ALL") {
      items = items.filter(i => i.klasifikasi === filterKlasifikasi);
    }

    // Filter pencarian nama / kode
    if (searchQuery) {
      items = items.filter(i =>
        String(i.nama_barang || "").toLowerCase().includes(searchQuery) ||
        String(i.kode_inventaris || "").toLowerCase().includes(searchQuery)
      );
    }

    if (items.length === 0) {
      container.innerHTML = `
        <div class="col-span-full text-center py-10 bg-white rounded-xl border border-dashed border-gray-300 text-gray-500 text-sm">
          Tidak ada alat inventaris yang cocok dengan pencarian/filter.
        </div>`;
      return;
    }

    container.innerHTML = items.map(item => {
      const status = item.status || "Tersedia";
      const badgeClass = status === "Tersedia"
        ? "bg-green-100 text-green-700"
        : status === "Dipinjam"
          ? "bg-yellow-100 text-yellow-700"
          : "bg-red-100 text-red-700";

      return `
        <div class="bg-white p-4 rounded-xl shadow-sm border border-gray-200 hover:shadow-md transition flex flex-col justify-between">
          <div>
            <div class="flex justify-between items-start gap-2 mb-2">
              <span class="text-[11px] font-mono bg-gray-100 text-gray-600 px-2 py-0.5 rounded truncate max-w-[160px]" title="${item.kode_inventaris}">
                ${item.kode_inventaris || "-"}
              </span>
              <span class="text-[11px] font-bold px-2 py-0.5 rounded-full whitespace-nowrap ${badgeClass}">
                ${status}
              </span>
            </div>
            <h4 class="font-bold text-gray-800 text-base">${item.nama_barang || "-"}</h4>
            <p class="text-xs text-gray-500 mt-1">
              <i class="fa-solid fa-tag mr-1 text-gray-400"></i> ${item.klasifikasi || "-"}
            </p>
            <p class="text-xs text-gray-500 mt-0.5">
              <i class="fa-solid fa-circle-info mr-1 text-gray-400"></i> Kondisi: ${item.kondisi_akhir || item.kondisi_awal || "Baik"}
            </p>
          </div>
          <div class="mt-4 pt-3 border-t border-gray-100 flex justify-between items-center text-xs">
            <span class="text-gray-600 font-medium">Jml: <strong>${item.jml_akhir || item.jml_awal || 1}</strong></span>
            <a href="#form-pinjam" onclick="pilihBarangCepat('${String(item.nama_barang || "").replace(/'/g, "\\'")}')" 
               class="text-red-700 font-bold hover:underline">
              Pinjam +
            </a>
          </div>
        </div>`;
    }).join("");

  } else {
    // Tab Habis Pakai & Obat
    let items = catalogState.batch_obat;

    if (searchQuery) {
      items = items.filter(b =>
        String(b.nama_obat || "").toLowerCase().includes(searchQuery) ||
        String(b.id_batch || "").toLowerCase().includes(searchQuery)
      );
    }

    if (items.length === 0) {
      container.innerHTML = `
        <div class="col-span-full text-center py-10 bg-white rounded-xl border border-dashed border-gray-300 text-gray-500 text-sm">
          Belum ada stok obat / BMHP yang tersedia.
        </div>`;
      return;
    }

    container.innerHTML = items.map(b => `
      <div class="bg-white p-4 rounded-xl shadow-sm border border-gray-200 hover:shadow-md transition flex flex-col justify-between">
        <div>
          <div class="flex justify-between items-start gap-2 mb-2">
            <span class="text-[11px] font-mono bg-red-50 text-red-700 px-2 py-0.5 rounded">
              ${b.id_batch || "OBAT"}
            </span>
            <span class="text-[11px] font-bold px-2 py-0.5 rounded-full bg-blue-100 text-blue-700">
              Stok: ${b.balance}
            </span>
          </div>
          <h4 class="font-bold text-gray-800 text-base">${b.nama_obat || "-"}</h4>
          <p class="text-xs text-gray-500 mt-1">
            <i class="fa-regular fa-calendar mr-1 text-gray-400"></i> Expired: ${b.expired_date || "-"}
          </p>
        </div>
        <div class="mt-4 pt-3 border-t border-gray-100 flex justify-end text-xs">
          <a href="#form-pinjam" onclick="pilihBarangCepat('${String(b.nama_obat || "").replace(/'/g, "\\'")}')" 
             class="text-red-700 font-bold hover:underline">
            Minta Barang +
          </a>
        </div>
      </div>`).join("");
  }
}

// 3. Helper: Menambahkan nama barang ke textarea form saat klik "Pinjam +"
function pilihBarangCepat(namaBarang) {
  const textarea = document.getElementById("nama_barang");
  if (!textarea) return;
  const barisBaru = `- ${namaBarang} (1)`;
  textarea.value = textarea.value.trim()
    ? `${textarea.value.trim()}\n${barisBaru}`
    : barisBaru;
  textarea.focus();
}

// 4. Daftarkan semua event listener (Tab, Search, Form, Cek Status)
function setupEventListeners() {
  const tabInv = document.getElementById("tab-inventaris");
  const tabBmhp = document.getElementById("tab-bmhp");
  const filterKlasifikasi = document.getElementById("filter-klasifikasi");
  const searchInput = document.getElementById("search-input");

  // Switch Tab Inventaris
  tabInv?.addEventListener("click", () => {
    catalogState.activeTab = "inventaris";
    tabInv.className = "px-5 py-2.5 text-sm font-bold border-b-2 border-red-700 text-red-700 whitespace-nowrap";
    tabBmhp.className = "px-5 py-2.5 text-sm font-semibold border-b-2 border-transparent text-gray-500 hover:text-gray-700 whitespace-nowrap";
    filterKlasifikasi?.classList.remove("hidden");
    renderCatalog();
  });

  // Switch Tab Habis Pakai & Obat
  tabBmhp?.addEventListener("click", () => {
    catalogState.activeTab = "bmhp";
    tabBmhp.className = "px-5 py-2.5 text-sm font-bold border-b-2 border-red-700 text-red-700 whitespace-nowrap";
    tabInv.className = "px-5 py-2.5 text-sm font-semibold border-b-2 border-transparent text-gray-500 hover:text-gray-700 whitespace-nowrap";
    filterKlasifikasi?.classList.add("hidden");
    renderCatalog();
  });

  // Pencarian & Filter real-time
  searchInput?.addEventListener("input", renderCatalog);
  filterKlasifikasi?.addEventListener("change", renderCatalog);

  // Handle Submit Form Pengajuan Peminjaman
  document.getElementById("borrowForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const btnSubmit = document.getElementById("btn-submit");
    const statusEl = document.getElementById("form-status");

    btnSubmit.disabled = true;
    btnSubmit.innerHTML = `<i class="fa-solid fa-circle-notch fa-spin mr-1"></i> Mengirim Pengajuan...`;
    statusEl.classList.add("hidden");

    const payload = {
      jenis: document.getElementById("jenis").value,
      peminjam: document.getElementById("peminjam").value.trim(),
      wa_pj: document.getElementById("wa_pj").value.trim(),
      kegiatan: document.getElementById("kegiatan").value.trim(),
      nama_barang: document.getElementById("nama_barang").value.trim(),
      tgl_pinjam: document.getElementById("tgl_pinjam").value,
      tgl_kembali: document.getElementById("tgl_kembali").value,
      link_surat: document.getElementById("link_surat")?.value.trim() || "-"
    };

    const res = await postData("add_peminjaman", payload);

    if (res.status === "success") {
      statusEl.innerHTML = `✅ Pengajuan berhasil dikirim! Simpan Kode Transaksi kamu untuk cek status: <strong class="font-mono bg-white px-2 py-0.5 rounded border border-green-300">${res.kode_trx}</strong>`;
      statusEl.className = "mt-4 text-sm text-center font-medium p-3 rounded-lg bg-green-100 text-green-800 border border-green-200";
      statusEl.classList.remove("hidden");
      e.target.reset();
      // Sembunyikan kembali input surat eksternal setelah reset
      document.getElementById("surat-wrapper")?.classList.add("hidden");
    } else {
      statusEl.textContent = `❌ Gagal mengirim pengajuan: ${res.message || "Coba lagi."}`;
      statusEl.className = "mt-4 text-sm text-center font-medium p-3 rounded-lg bg-red-100 text-red-700 border border-red-200";
      statusEl.classList.remove("hidden");
    }

    btnSubmit.disabled = false;
    btnSubmit.innerHTML = `<i class="fa-solid fa-paper-plane mr-1"></i> Kirim Pengajuan Peminjaman`;
  });

  // Handle Cek Status Pengajuan
  document.getElementById("btn-cek-status")?.addEventListener("click", async () => {
    const kodeInput = document.getElementById("input-kode-trx").value.trim();
    const hasilEl = document.getElementById("hasil-cek-status");

    if (!kodeInput) {
      hasilEl.innerHTML = `<span class="text-red-600">Masukkan kode transaksi terlebih dahulu.</span>`;
      return;
    }

    hasilEl.innerHTML = `<span class="text-gray-600"><i class="fa-solid fa-circle-notch fa-spin"></i> Mencari data...</span>`;
    const res = await checkTransactionStatus(kodeInput);

    if (res.status === "success" && res.data) {
      const d = res.data;
      const warnaStatus = {
        "Pending": "text-yellow-700 bg-yellow-100",
        "Dipinjam": "text-blue-700 bg-blue-100",
        "Selesai": "text-green-700 bg-green-100",
        "Ditolak": "text-red-700 bg-red-100"
      }[d.status] || "text-gray-700 bg-gray-100";

      hasilEl.innerHTML = `
        <div class="inline-block text-left bg-white border border-red-200 rounded-lg p-4 shadow-sm mt-2 max-w-md w-full">
          <div class="flex justify-between items-center mb-2">
            <span class="font-mono text-xs font-bold text-gray-500">${d.kode_trx}</span>
            <span class="text-xs font-bold px-2.5 py-0.5 rounded-full ${warnaStatus}">${d.status}</span>
          </div>
          <p class="text-sm font-bold text-gray-800">${d.peminjam} (${d.jenis})</p>
          <p class="text-xs text-gray-600 mt-1"><strong>Barang:</strong> ${d.nama_barang}</p>
          <p class="text-xs text-gray-600 mt-0.5"><strong>Tanggal:</strong> ${d.tgl_pinjam} s.d. ${d.tgl_kembali}</p>
        </div>`;
    } else {
      hasilEl.innerHTML = `<span class="text-red-600">❌ ${res.message || "Kode transaksi tidak ditemukan."}</span>`;
    }
  });
}