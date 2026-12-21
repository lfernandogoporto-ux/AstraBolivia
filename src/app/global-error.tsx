"use client";

// Último recurso: si falla hasta la base de la página, no hay estilos ni fuentes cargadas, así que todo va aquí mismo.
export default function FallaGeneral({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="es">
      <body style={{ margin: 0, minHeight: "100dvh", display: "grid", placeContent: "center", gap: 14, padding: 24, textAlign: "center", background: "radial-gradient(ellipse at 50% 20%, #14295e, #050b1f 70%)", color: "#eaf2ff", fontFamily: "system-ui, sans-serif" }}>
        <title>Algo falló | ASTRA Inventario</title>
        <h1 style={{ margin: 0, fontSize: "clamp(28px, 5vw, 44px)" }}>Algo se salió de órbita</h1>
        <p style={{ margin: 0, color: "rgba(234, 242, 255, .78)", fontSize: 17 }}>No se perdió nada de lo que guardaste. Prueba otra vez en un momento.</p>
        <button type="button" onClick={() => retry()} style={{ justifySelf: "center", marginTop: 8, minHeight: 52, padding: "0 24px", border: 0, borderRadius: 14, background: "#2a63f0", color: "#fff", font: "700 16px system-ui, sans-serif", cursor: "pointer" }}>Probar de nuevo</button>
      </body>
    </html>
  );
}
