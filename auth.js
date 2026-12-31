// Cek sesi login di localStorage
function checkAuth() {
  const userRaw = localStorage.getItem("ksr_user");
  const isLoginPage = window.location.pathname.includes("login.html");

  if (!userRaw && !isLoginPage) {
    window.location.href = "login.html";
    return null;
  }

  if (userRaw) {
    try {
      const user = JSON.parse(userRaw);
      // Tampilkan nama & role di sidebar dashboard jika elemennya ada
      const nameEl = document.getElementById("user-name");
      const roleEl = document.getElementById("user-role");
      if (nameEl) nameEl.textContent = user.nama || "Admin";
      if (roleEl) roleEl.textContent = (user.role || "USER").replace("_", " ");
      return user;
    } catch (e) {
      localStorage.removeItem("ksr_user");
      if (!isLoginPage) window.location.href = "login.html";
    }
  }
  return null;
}

// Jalankan otomatis saat halaman dimuat
const currentUser = checkAuth();