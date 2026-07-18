let setup;
let recoveryCodes = [];

async function begin() {
  const response = await fetch("/api/admin/mfa/iniciar", { method: "POST" });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "No fue posible iniciar MFA.");
  setup = data;
  document.getElementById("mfaSecret").textContent = data.secreto;
}

document.getElementById("copySecret").addEventListener("click", async () => {
  if (!setup) return;
  await navigator.clipboard.writeText(setup.secreto);
  document.getElementById("message").textContent = "Clave copiada.";
});

document.getElementById("mfaForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const message = document.getElementById("message");
  message.textContent = "Verificando…";
  try {
    const response = await fetch("/api/admin/mfa/confirmar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ codigo: document.getElementById("mfaCode").value }),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "No fue posible confirmar MFA.");
    recoveryCodes = data.codigosRecuperacion || [];
    document.getElementById("mfaForm").hidden = true;
    const list = document.getElementById("recoveryCodes");
    list.replaceChildren(...recoveryCodes.map((value) => {
      const item = document.createElement("li");
      const code = document.createElement("code");
      code.textContent = value;
      item.append(code);
      return item;
    }));
    document.getElementById("recovery").hidden = false;
    message.textContent = "MFA habilitado. Guarda los códigos antes de continuar.";
  } catch (error) {
    message.textContent = error.message;
  }
});

document.getElementById("copyRecovery").addEventListener("click", async () => {
  await navigator.clipboard.writeText(recoveryCodes.join("\n"));
  document.getElementById("message").textContent = "Códigos de recuperación copiados.";
});
document.getElementById("continueAdmin").addEventListener("click", () => window.location.replace("/admin"));
begin().catch((error) => { document.getElementById("message").textContent = error.message; });
