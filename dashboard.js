let state = {
  inventaris: [],
  peminjaman: [],
  batch_obat: [],
  buang_barang: []
};

document.addEventListener("DOMContentLoaded", () => {
  refreshAllData();
});

// 1. Ambil semua data dari Google Sheets
async function refreshAllData() {
  const loader = document.getElementById("global-loading");
  if (loader) loader.classList.remove("hidden");

  try {
    const [inv, pinjam, obat, buang] = await Promise.all([
      getData("inventaris"),
      getData("peminjaman"),
      getData("batch_obat"),
      getData("buang_barang")
    ]);

    state.inventaris = inv;
    state.peminjaman = pinjam;
    state.batch_obat = obat;
    state.buang_barang = buang;

    renderOverview();
    renderPeminjaman();
    renderInventaris();
    renderBMHP();
    renderBuang();
  } catch (err) {
    console.error("Gagal memuat data dashboard:", err);
  } finally {
    if (loader) loader.classList.add("hidden");
  }
}

// 2. Render Ringkasan & Alert
function renderOverview() {
  document.getElementById("stat-inventaris").textContent = state.inventaris.length;
  document.getElementById("stat-pending").textContent = state.peminjaman.filter(p => p.status === "Pending").length;
  document.getElementById("stat-borrowed").textContent = state.peminjaman.filter(p => p.status === "Dipinjam").length;

  // Cek obat hampir expired (< 90 hari)
  const today = new Date();
  const expiredAlerts = state.batch_obat.filter(b => {
    if (!b.expired_date || Number(b.balance) <= 0) return false;
    const expDate = new Date(b.expired_date);
    const diffDays = (expDate - today) / (1000 * 60 * 60 * 24);
    return diffDays <= 90;
  });

  document.getElementById("stat-expired").textContent = expiredAlerts.length;

  // List Pengajuan Terbaru (Pending)
  const recentEl = document.getElementById("recent-requests");
  const pendingList = state.peminjaman.filter(p => p.status === "Pending").slice(0, 5);
  if (pendingList.length === 0) {
    recentEl.innerHTML = `<p class="italic text-gray-400">Tidak ada pengajuan yang menunggu persetujuan.</p>`;
  } else {
    recentEl.innerHTML = pendingList.map(p => `
      <div class="flex justify-between items-center p-2.5 bg-yellow-50 border border-yellow-200 rounded-lg">
        <div>
          <p class="font-bold text-gray-800">${p.peminjam} <span class="text-xs font-normal text-gray-500">(${p.jenis})</span></p>
          <p class="text-xs text-gray-600 truncate max-w-xs">${p.nama_barang}</p>
        </div>
        <button onclick="switchTab('peminjaman')" class="text-xs bg-yellow-500 text-white px-2.5 py-1 rounded font-semibold hover:bg-yellow-600">
          Cek
        </button>
      </div>
    `).join("");
  }

  // List Peringatan Expired Obat
  const expEl = document.getElementById("alert-expired-list");
  if (expiredAlerts.length === 0) {
    expEl.innerHTML = `<p class="italic text-gray-400">Semua obat dalam kondisi aman.</p>`;
  } else {
    expEl.innerHTML = expiredAlerts.map(b => `
      <div class="flex justify-between items-center p-2.5 bg-red-50 border border-red-200 rounded-lg">
        <div>
          <p class="font-bold text-red-800">${b.nama_obat} <span class="text-xs font-normal text-red-600">(Sisa: ${b.balance})</span></p>
          <p class="text-xs text-red-600">Expired: ${b.expired_date}</p>
        </div>
        <span class="text-xs font-bold bg-red-600 text-white px-2 py-0.5 rounded">Perlu Cek</span>
      </div>
    `).join("");
  }
}

// 3. Render Tabel Peminjaman + Tombol Aksi
function renderPeminjaman() {
  const filter = document.getElementById("filter-status-pinjam").value;
  const tbody = document.getElementById("table-peminjaman");

  let rows = state.peminjaman;
  if (filter !== "ALL") {
    rows = rows.filter(p => p.status === filter);
  }

  if (rows.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" class="text-center py-6 text-gray-400">Belum ada data peminjaman.</td></tr>`;
    return;
  }

  tbody.innerHTML = rows.map(p => {
    const badgeColors = {
      "Pending": "bg-yellow-100 text-yellow-800",
      "Dipinjam": "bg-blue-100 text-blue-800",
      "Selesai": "bg-green-100 text-green-800",
      "Ditolak": "bg-red-100 text-red-800"
    };
    const badge = badgeColors[p.status] || "bg-gray-100 text-gray-700";

    // Bersihkan nomor WA untuk link wa.me
    let waClean = String(p.wa_pj || "").replace(/[^0-9]/g, "");
    if (waClean.startsWith("0")) waClean = "62" + waClean.slice(1);

    let actionBtns = "";
    if (p.status === "Pending") {
      actionBtns = `
        <button onclick="updateStatusPinjam('${p.kode_trx}', 'Dipinjam')" class="bg-green-600 hover:bg-green-700 text-white px-2 py-1 rounded text-xs font-semibold">Setujui</button>
        <button onclick="updateStatusPinjam('${p.kode_trx}', 'Ditolak')" class="bg-red-600 hover:bg-red-700 text-white px-2 py-1 rounded text-xs font-semibold">Tolak</button>
      `;
    } else if (p.status === "Dipinjam") {
      actionBtns = `
        <button onclick="updateStatusPinjam('${p.kode_trx}', 'Selesai')" class="bg-blue-600 hover:bg-blue-700 text-white px-2 py-1 rounded text-xs font-semibold">Tandai Kembali</button>
      `;
    }

    const waBtn = waClean ? `<a href="https://wa.me/${waClean}" target="_blank" class="bg-emerald-500 hover:bg-emerald-600 text-white px-2 py-1 rounded text-xs font-semibold" title="Chat WA"><i class="fa-brands fa-whatsapp"></i></a>` : "";

    return `
      <tr class="hover:bg-gray-50">
        <td class="px-4 py-3 font-mono text-xs">${p.kode_trx}</td>
        <td class="px-4 py-3">
          <div class="font-bold text-gray-800">${p.peminjam}</div>
          <div class="text-xs text-gray-500">${p.jenis} • ${p.kegiatan || '-'}</div>
          ${p.link_surat && p.link_surat !== '-' ? `<a href="${p.link_surat}" target="_blank" class="text-xs text-blue-600 hover:underline"><i class="fa-solid fa-file-pdf"></i> Lihat Surat</a>` : ''}
        </td>
        <td class="px-4 py-3 text-xs whitespace-pre-line">${p.nama_barang}</td>
        <td class="px-4 py-3 text-xs">
          <div>Pinjam: <strong>${p.tgl_pinjam}</strong></div>
          <div>Kembali: <strong>${p.tgl_kembali}</strong></div>
        </td>
        <td class="px-4 py-3"><span class="px-2 py-1 rounded-full text-xs font-bold ${badge}">${p.status}</span></td>
        <td class="px-4 py-3 text-center">
          <div class="flex items-center justify-center gap-1 flex-wrap">${actionBtns} ${waBtn}</div>
        </td>
      </tr>
    `;
  }).join("");
}

// Aksi Update Status Peminjaman ke Google Sheets
async function updateStatusPinjam(kodeTrx, newStatus) {
  if (!confirm(`Ubah status transaksi ${kodeTrx} menjadi "${newStatus}"?`)) return;

  const res = await postData("update_status_peminjaman", {
    kode_trx: kodeTrx,
    status: newStatus
  });

  if (res.status === "success") {
    alert("✅ " + res.message);
    refreshAllData();
  } else {
    alert("❌ Gagal: " + (res.message || "Terjadi kesalahan"));
  }
}

// 4. Render Tabel Inventaris
function renderInventaris() {
  const filter = document.getElementById("filter-bisa-pinjam").value;
  const tbody = document.getElementById("table-inventaris");

  let rows = state.inventaris;
  if (filter !== "ALL") {
    rows = rows.filter(i => String(i.bisa_dipinjam).toUpperCase() === filter);
  }

  if (rows.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5" class="text-center py-6 text-gray-400">Belum ada data inventaris.</td></tr>`;
    return;
  }

  tbody.innerHTML = rows.map(i => `
    <tr class="hover:bg-gray-50">
      <td class="px-4 py-3 font-mono text-xs">${i.kode_inventaris}</td>
      <td class="px-4 py-3 font-semibold text-gray-800">${i.nama_barang}</td>
      <td class="px-4 py-3 text-xs">${i.klasifikasi}</td>
      <td class="px-4 py-3 text-xs">
        ${String(i.bisa_dipinjam).toUpperCase() === "TRUE"
          ? `<span class="bg-green-100 text-green-700 px-2 py-0.5 rounded font-semibold">Ya</span>`
          : `<span class="bg-gray-200 text-gray-700 px-2 py-0.5 rounded font-semibold">Tidak</span>`}
      </td>
      <td class="px-4 py-3 text-xs">${i.jml_akhir || i.jml_awal || 0} unit • ${i.kondisi_akhir || i.kondisi_awal || '-'}</td>
    </tr>
  `).join("");
}

// 5. Render Tabel Batch Obat & BMHP
function renderBMHP() {
  const tbody = document.getElementById("table-bmhp");
  if (state.batch_obat.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" class="text-center py-6 text-gray-400">Belum ada data batch obat/BMHP.</td></tr>`;
    return;
  }

  tbody.innerHTML = state.batch_obat.map(b => `
    <tr class="hover:bg-gray-50 text-xs">
      <td class="px-4 py-3 font-mono">${b.id_batch || '-'}</td>
      <td class="px-4 py-3 font-semibold text-gray-800">${b.nama_obat}</td>
      <td class="px-4 py-3">${b.expired_date || '-'}</td>
      <td class="px-4 py-3">${b.dari || '-'}</td>
      <td class="px-4 py-3">${b.qty_masuk || 0}</td>
      <td class="px-4 py-3">${b.qty_keluar || 0}</td>
      <td class="px-4 py-3 font-bold">${b.balance || 0}</td>
    </tr>
  `).join("");
}

// 6. Render Tabel Buang Barang
function renderBuang() {
  const tbody = document.getElementById("table-buang");
  if (state.buang_barang.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5" class="text-center py-6 text-gray-400">Belum ada data barang yang dibuang.</td></tr>`;
    return;
  }

  tbody.innerHTML = state.buang_barang.map(d => `
    <tr class="hover:bg-gray-50 text-xs">
      <td class="px-4 py-3 font-semibold text-gray-800">${d.nama_barang}</td>
      <td class="px-4 py-3 font-mono">${d.no_inventaris}</td>
      <td class="px-4 py-3">${d.jumlah}</td>
      <td class="px-4 py-3">${d.alasan}</td>
      <td class="px-4 py-3">
        ${d.link_foto ? `<a href="${d.link_foto}" target="_blank" class="text-blue-600 hover:underline"><i class="fa-solid fa-image"></i> Lihat Foto</a>` : '-'}
      </td>
    </tr>
  `).join("");
}