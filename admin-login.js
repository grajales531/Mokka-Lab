document.getElementById("loginForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const usuario = document.getElementById("usuario").value;
  const contrasena = document.getElementById("contrasena").value;
  const codigoMfa = document.getElementById("codigoMfa").value.trim();
  const errorMsg = document.getElementById("errorMsg");
  errorMsg.style.display = "none";
  try {
    const response = await fetch("/api/admin/login", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ usuario, contrasena, codigoMfa: codigoMfa || null }),
    });
    const data = await response.json();
    if (response.status === 202 && data.configuracionMfaRequerida) return window.location.replace("/admin/mfa");
    if (response.status === 202 && data.mfaRequerido) {
      document.getElementById("mfaField").hidden = false;
      document.getElementById("codigoMfa").required = true;
      document.getElementById("codigoMfa").focus();
      errorMsg.textContent = data.mensaje;
      errorMsg.style.display = "block";
      return;
    }
    if (!response.ok) throw new Error(data.error || "Error al iniciar sesión.");
    const sessionCheck = await fetch("/api/admin/sesion", { credentials: "same-origin", cache: "no-store" });
    if (!sessionCheck.ok) throw new Error("La sesión no pudo guardarse. Intenta nuevamente.");
    window.location.replace("/admin");
  } catch (error) {
    errorMsg.textContent = error.message || "Error al conectar con el servidor.";
    errorMsg.style.display = "block";
  }
});
