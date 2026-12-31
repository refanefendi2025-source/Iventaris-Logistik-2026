/**
 * API BRIDGE - LOGISTIK KSR PMI UNIT UNY
 * Menghubungkan GitHub Pages dengan Google Apps Script (Code.gs)
 */

// 1. MENGAMBIL DATA TABEL DARI GOOGLE SHEETS (GET)
async function getData(sheetName) {
  try {
    const url = `${CONFIG.API_URL}?action=get&sheet=${encodeURIComponent(sheetName)}`;
    const response = await fetch(url, {
      method: "GET",
      redirect: "follow" // Wajib karena Google Apps Script selalu melakukan redirect 302
    });

    if (!response.ok) {
      throw new Error(`HTTP Error: ${response.status}`);
    }

    const result = await response.json();
    if (result.status === "success") {
      return result.data || [];
    } else {
      console.warn(`Peringatan dari API (${sheetName}):`, result.message);
      return [];
    }
  } catch (error) {
    console.error(`Gagal mengambil data dari sheet "${sheetName}":`, error);
    return [];
  }
}

// 2. CEK STATUS PENGAJUAN BERDASARKAN KODE TRANSAKSI (GET)
async function checkTransactionStatus(kodeTrx) {
  try {
    const url = `${CONFIG.API_URL}?action=check_status&kode=${encodeURIComponent(kodeTrx.trim())}`;
    const response = await fetch(url, {
      method: "GET",
      redirect: "follow"
    });
    return await response.json();
  } catch (error) {
    console.error("Gagal mengecek status transaksi:", error);
    return { status: "error", message: "Tidak dapat terhubung ke server Google Sheets." };
  }
}

// 3. MENGIRIM / UPDATE DATA KE GOOGLE SHEETS (POST)
async function postData(action, payload = {}) {
  try {
    const response = await fetch(CONFIG.API_URL, {
      method: "POST",
      redirect: "follow",
      headers: {
        // Menggunakan text/plain agar browser tidak mengirim preflight OPTIONS (anti-CORS)
        "Content-Type": "text/plain;charset=utf-8"
      },
      body: JSON.stringify({
        action: action,
        ...payload
      })
    });

    if (!response.ok) {
      throw new Error(`HTTP Error: ${response.status}`);
    }

    return await response.json();
  } catch (error) {
    console.error(`Gagal menjalankan aksi "${action}":`, error);
    return {
      status: "error",
      message: "Koneksi ke Google Apps Script gagal. Pastikan URL API benar dan akses Web App diset ke 'Anyone'."
    };
  }
}